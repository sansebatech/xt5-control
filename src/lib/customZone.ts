import type { OfflineBbox, OfflineGraphData } from './offlineData';
import { resetOfflineDataCache } from './offlineData';
import { setActivePackIdLocal, notifyPackChange } from './mapPacks';
import { Xt5Native, isNativeAndroid } from './native';

export const CUSTOM_ZONE_ZOOMS = [11, 12, 13, 14, 15, 16] as const;
export const CUSTOM_ZONE_MAX_TILES = 1200;
/** ~1200 km² (por ejemplo 35 × 35 km): cubre una salida larga; para zonas grandes se guardan menos niveles de zoom. */
export const CUSTOM_ZONE_MAX_AREA_DEG2 = 0.12;
export const CUSTOM_ZONE_EST_BYTES_PER_TILE = 13000;
export const CUSTOM_ZONE_ATTRIBUTION = '© OpenStreetMap contributors';

const OVERPASS_ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
];
const OVERPASS_TIMEOUT_MS = 180000;

export interface CustomZoneTile {
  z: number;
  x: number;
  y: number;
}

export interface CustomZonePlan {
  ok: boolean;
  bbox: OfflineBbox;
  zooms: number[];
  tiles: CustomZoneTile[];
  tileCount: number;
  estimatedBytes: number;
  areaDeg2: number;
  areaKm2: number;
  tooManyTiles: boolean;
  tooLargeArea: boolean;
}

export interface OsmElement {
  type?: string;
  id?: number;
  lat?: number;
  lon?: number;
  nodes?: number[];
  tags?: Record<string, string | undefined>;
  center?: { lon?: number; lat?: number };
}

export interface OsmResponse {
  elements?: OsmElement[];
}

export interface StreetCandidate {
  name: string;
  length: number;
  midpoint: [number, number];
}

export interface BuiltGraph {
  graph: OfflineGraphData & { generatedAt?: string; source?: string; format?: string };
  streetCandidates: Map<string, StreetCandidate>;
  nodeCount: number;
  wayCount: number;
}

export interface BuiltPlaces {
  version: number;
  generatedAt: string;
  attribution: string;
  bbox: OfflineBbox;
  format: string;
  places: Array<[string, string, number, number]>;
}

export type CustomZoneStage = 'graph' | 'places' | 'tiles';

export interface CustomZoneProgress {
  stage: CustomZoneStage;
  done?: number;
  total?: number;
  failed?: number;
}

export interface CreateCustomZoneOptions {
  bbox: OfflineBbox;
  name?: string;
  signal?: AbortSignal;
  onProgress?: (progress: CustomZoneProgress) => void;
}

export interface CustomZoneResult {
  id: string;
  name: string;
  sizeBytes: number;
  tileCount: number;
  tileFailures: number;
  graphNodes: number;
  graphEdges: number;
  places: number;
}

function round(n: number, digits = 6): number {
  const p = 10 ** digits;
  return Math.round(n * p) / p;
}

function haversineM(lon1: number, lat1: number, lon2: number, lat2: number): number {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function lon2tileX(lon: number, z: number): number {
  return Math.floor(((lon + 180) / 360) * 2 ** z);
}

export function lat2tileY(lat: number, z: number): number {
  const rad = (lat * Math.PI) / 180;
  return Math.floor(((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * 2 ** z);
}

export function isValidBbox(bbox: OfflineBbox): boolean {
  if (!bbox) return false;
  const { minLon, minLat, maxLon, maxLat } = bbox;
  if (![minLon, minLat, maxLon, maxLat].every(Number.isFinite)) return false;
  if (minLon < -180 || maxLon > 180 || minLat < -90 || maxLat > 90) return false;
  return minLon < maxLon && minLat < maxLat;
}

export function buildCustomZoneTiles(bbox: OfflineBbox, zooms: readonly number[] = CUSTOM_ZONE_ZOOMS): CustomZoneTile[] {
  const tiles: CustomZoneTile[] = [];
  for (const z of zooms) {
    const x0 = lon2tileX(bbox.minLon, z);
    const x1 = lon2tileX(bbox.maxLon, z);
    const y0 = lat2tileY(bbox.maxLat, z);
    const y1 = lat2tileY(bbox.minLat, z);
    for (let x = x0; x <= x1; x += 1) {
      for (let y = y0; y <= y1; y += 1) tiles.push({ z, x, y });
    }
  }
  return tiles;
}

/** Calcula el tamaño de la zona visible (tiles, MB estimados y límites). */
export function buildCustomZonePlan(bbox: OfflineBbox): CustomZonePlan {
  if (!isValidBbox(bbox)) {
    return {
      ok: false,
      bbox,
      zooms: [...CUSTOM_ZONE_ZOOMS],
      tiles: [],
      tileCount: 0,
      estimatedBytes: 0,
      areaDeg2: 0,
      areaKm2: 0,
      tooManyTiles: true,
      tooLargeArea: true,
    };
  }
  const zooms = [...CUSTOM_ZONE_ZOOMS];
  let selectedZooms = [...zooms];
  let tiles = buildCustomZoneTiles(bbox, selectedZooms);
  // Zonas grandes: se van quitando los zooms más altos (primero 16, luego 15...) hasta entrar en el presupuesto.
  // El grafo de calles y el ruteo no dependen de los tiles, así que se conserva toda la navegación.
  while (tiles.length > CUSTOM_ZONE_MAX_TILES && selectedZooms.length > 4) {
    selectedZooms = selectedZooms.slice(0, -1);
    tiles = buildCustomZoneTiles(bbox, selectedZooms);
  }
  const tileCount = tiles.length;
  const areaDeg2 = (bbox.maxLon - bbox.minLon) * (bbox.maxLat - bbox.minLat);
  const midLon = (bbox.minLon + bbox.maxLon) / 2;
  const midLat = (bbox.minLat + bbox.maxLat) / 2;
  const widthM = haversineM(bbox.minLon, midLat, bbox.maxLon, midLat);
  const heightM = haversineM(midLon, bbox.minLat, midLon, bbox.maxLat);
  const areaKm2 = (widthM * heightM) / 1_000_000;
  const tooManyTiles = tileCount > CUSTOM_ZONE_MAX_TILES;
  const tooLargeArea = areaDeg2 > CUSTOM_ZONE_MAX_AREA_DEG2;
  return {
    ok: !tooManyTiles && !tooLargeArea && tileCount > 0,
    bbox,
    zooms: selectedZooms,
    tiles,
    tileCount,
    estimatedBytes: tileCount * CUSTOM_ZONE_EST_BYTES_PER_TILE,
    areaDeg2,
    areaKm2,
    tooManyTiles,
    tooLargeArea,
  };
}

export function buildOverpassGraphQuery(bbox: OfflineBbox): string {
  const bboxParam = `${bbox.minLat},${bbox.minLon},${bbox.maxLat},${bbox.maxLon}`;
  return `[out:json][timeout:240];
way["highway"](${bboxParam});
out body;
>;
out skel qt;`;
}

export function buildOverpassPlacesQuery(bbox: OfflineBbox): string {
  const bboxParam = `${bbox.minLat},${bbox.minLon},${bbox.maxLat},${bbox.maxLon}`;
  return `[out:json][timeout:180];
(
  node["place"](${bboxParam});
  node["tourism"~"attraction|museum|viewpoint|information|hotel|guest_house|camp_site|picnic_site|zoo" ](${bboxParam});
  node["leisure"~"park|garden|playground|sports_centre|stadium|pitch|fitness_station"](${bboxParam});
  node["amenity"~"university|college|school|hospital|bus_station|townhall|police|fire_station|library|theatre|cinema|marketplace|fuel|pharmacy|bank|post_office|community_centre|place_of_worship"](${bboxParam});
  node["shop"~"supermarket|mall|department_store|convenience|bakery|butcher|hardware|bicycle|car_repair|electronics"](${bboxParam});
  node["railway"~"station|halt"](${bboxParam});
  node["historic"](${bboxParam});
  way["place"~"square|neighbourhood|suburb|quarter"](${bboxParam});
  way["leisure"~"park|garden|stadium|sports_centre"](${bboxParam});
  way["natural"~"water"](${bboxParam});
  way["amenity"~"university|college|hospital|school|marketplace"](${bboxParam});
  way["tourism"~"attraction|museum|zoo|theme_park"](${bboxParam});
  way["historic"](${bboxParam});
);
out center tags;`;
}

const ALLOWED_HIGHWAYS = new Set([
  'cycleway',
  'residential',
  'living_street',
  'tertiary',
  'tertiary_link',
  'secondary',
  'secondary_link',
  'primary',
  'primary_link',
  'service',
  'unclassified',
  'road',
  'track',
  'path',
  'footway',
  'pedestrian',
]);
const EXCLUDED_HIGHWAYS = new Set([
  'motorway',
  'motorway_link',
  'trunk',
  'trunk_link',
  'steps',
  'construction',
  'proposed',
  'raceway',
  'bus_guideway',
  'corridor',
  'elevator',
  'platform',
  'escape',
]);
const BIKE_LANE_VALUES = new Set(['lane', 'track', 'shared_lane', 'opposite_lane', 'opposite_track']);

function wayAllowed(tags: Record<string, string | undefined>): boolean {
  const highway = String(tags.highway || '').toLowerCase();
  if (!highway || EXCLUDED_HIGHWAYS.has(highway) || !ALLOWED_HIGHWAYS.has(highway)) return false;
  const access = String(tags.access || '').toLowerCase();
  if (access === 'no' || access === 'private') return false;
  const vehicle = String(tags.vehicle || '').toLowerCase();
  if (vehicle === 'no') return false;
  if (tags.area === 'yes' && highway !== 'pedestrian') return false;
  if (tags.ford === 'yes') return false;
  return true;
}

function wayBikeLane(tags: Record<string, string | undefined>): boolean {
  for (const key of ['cycleway', 'cycleway:left', 'cycleway:right', 'cycleway:both']) {
    if (BIKE_LANE_VALUES.has(String(tags[key] || '').toLowerCase())) return true;
  }
  return false;
}

function wayOneway(tags: Record<string, string | undefined>, highway: string): number {
  const raw = String(tags.oneway || '').toLowerCase();
  if (['yes', 'true', '1'].includes(raw)) return 1;
  if (['-1', 'reverse'].includes(raw)) return -1;
  if (raw === 'no' || raw === 'false' || raw === '0') return 0;
  if (tags.junction === 'roundabout' || highway === 'motorway' || highway === 'motorway_link') return 1;
  return 0;
}

/** Arma el mismo graph.json compacto que scripts/build-offline-pack.mjs a partir de Overpass. */
export function buildGraphFromOsm(osm: OsmResponse, bbox: OfflineBbox): BuiltGraph {
  const nodes = new Map<number, { lat: number; lon: number }>();
  const ways: Array<{ nodes: number[]; tags: Record<string, string | undefined> }> = [];
  for (const el of osm.elements || []) {
    if (el.type === 'node' && typeof el.id === 'number' && typeof el.lat === 'number' && typeof el.lon === 'number') {
      nodes.set(el.id, { lat: el.lat, lon: el.lon });
    } else if (el.type === 'way' && Array.isArray(el.nodes) && el.tags && wayAllowed(el.tags)) {
      const seq = el.nodes.filter((n): n is number => typeof n === 'number');
      if (seq.length >= 2) ways.push({ nodes: seq, tags: el.tags });
    }
  }

  const refCount = new Map<number, number>();
  for (const way of ways) {
    const localCount = new Map<number, number>();
    for (const nodeId of way.nodes) {
      localCount.set(nodeId, (localCount.get(nodeId) || 0) + 1);
      refCount.set(nodeId, (refCount.get(nodeId) || 0) + 1);
    }
    for (const [nodeId, count] of localCount) {
      if (count > 1) refCount.set(nodeId, 99);
    }
  }
  const isBreak = (nodeId: number) => (refCount.get(nodeId) || 0) > 1;

  const nodeIndex = new Map<number, number>();
  const outNodes: Array<[number, number, number]> = [];
  const getIndex = (nodeId: number): number => {
    let idx = nodeIndex.get(nodeId);
    if (idx !== undefined) return idx;
    const coord = nodes.get(nodeId);
    if (!coord) return -1;
    idx = outNodes.length;
    outNodes.push([idx, round(coord.lat, 6), round(coord.lon, 6)]);
    nodeIndex.set(nodeId, idx);
    return idx;
  };

  const roadDict: string[] = [];
  const roadIdx = new Map<string, number>();
  const nameDict: string[] = [''];
  const nameIdx = new Map<string, number>([['', 0]]);
  const surfaceDict: string[] = [''];
  const surfaceIdx = new Map<string, number>([['', 0]]);
  const intern = (dict: string[], map: Map<string, number>, value: string): number => {
    if (!map.has(value)) {
      map.set(value, dict.length);
      dict.push(value);
    }
    return map.get(value) as number;
  };

  const edges: OfflineGraphData['edges'] = [];
  const streetCandidates = new Map<string, StreetCandidate>();

  for (const way of ways) {
    const tags = way.tags;
    const highway = String(tags.highway || '').toLowerCase();
    const name = String(tags.name || '').trim();
    const surface = String(tags.surface || '').trim().toLowerCase();
    const oneway = wayOneway(tags, highway);
    const bike = wayBikeLane(tags) ? 1 : 0;
    const rIdx = intern(roadDict, roadIdx, highway);
    const nIdx = intern(nameDict, nameIdx, name);
    const sIdx = intern(surfaceDict, surfaceIdx, surface);

    const seq = way.nodes;
    let segStart = 0;
    const lastPos = seq.length - 1;
    for (let i = 1; i <= lastPos; i += 1) {
      const nodeId = seq[i];
      const isEnd = i === lastPos;
      if (!isEnd && !isBreak(nodeId)) continue;
      const aOsm = seq[segStart];
      const bOsm = nodeId;
      if (aOsm === bOsm) {
        segStart = i;
        continue;
      }
      const coords: Array<[number, number]> = [];
      let complete = true;
      for (let k = segStart; k <= i; k += 1) {
        const c = nodes.get(seq[k]);
        if (!c) {
          complete = false;
          break;
        }
        coords.push([round(c.lon, 6), round(c.lat, 6)]);
      }
      if (complete && coords.length >= 2) {
        let dist = 0;
        for (let k = 1; k < coords.length; k += 1) {
          dist += haversineM(coords[k - 1][0], coords[k - 1][1], coords[k][0], coords[k][1]);
        }
        if (dist >= 0.8) {
          const a = getIndex(aOsm);
          const b = getIndex(bOsm);
          if (a >= 0 && b >= 0 && a !== b) {
            const inner: number[] = [];
            for (let k = 1; k < coords.length - 1; k += 1) inner.push(coords[k][0], coords[k][1]);
            edges.push([a, b, Math.round(dist * 10) / 10, rIdx, nIdx, sIdx, oneway, bike, inner]);
            if (name && name.length >= 3) {
              const key = name
                .normalize('NFD')
                .replace(/[\u0300-\u036f]/g, '')
                .toLowerCase();
              const mid = coords[Math.floor(coords.length / 2)];
              const prev = streetCandidates.get(key);
              if (!prev || dist > prev.length) {
                streetCandidates.set(key, { name, length: dist, midpoint: mid });
              }
            }
          }
        }
      }
      segStart = i;
    }
  }

  const graph: BuiltGraph['graph'] = {
    version: 1,
    generatedAt: new Date().toISOString(),
    attribution: CUSTOM_ZONE_ATTRIBUTION,
    source: 'OpenStreetMap vía Overpass API',
    bbox,
    format:
      'nodes=[[id,lat,lon]]; edges=[[a,b,distM,roadIdx,nameIdx,surfaceIdx,oneway(-1|0|1),bikeLane,intermediateCoordsFlat]]; a/b son índices de nodes',
    roads: roadDict,
    names: nameDict,
    surfaces: surfaceDict,
    nodes: outNodes,
    edges,
  };
  return { graph, streetCandidates, nodeCount: nodes.size, wayCount: ways.length };
}

/** Arma places.json (calles + POIs) con el mismo formato del índice offline. */
export function buildPlacesFromOsm(streetCandidates: Map<string, StreetCandidate>, poiData: OsmResponse, bbox: OfflineBbox): BuiltPlaces {
  const entries: Array<{ name: string; kind: string; lon: number; lat: number }> = [];
  for (const street of streetCandidates.values()) {
    entries.push({
      name: street.name,
      kind: 'street',
      lon: round(street.midpoint[0], 6),
      lat: round(street.midpoint[1], 6),
    });
  }
  const poiNameCount = new Map<string, number>();
  const rawPois: Array<{ name: string; kind: string; lon: number; lat: number }> = [];
  for (const el of poiData.elements || []) {
    const tags = el.tags || {};
    const name = String(tags.name || '').trim();
    if (!name) continue;
    let lon: number | undefined;
    let lat: number | undefined;
    if (el.type === 'node' && typeof el.lon === 'number' && typeof el.lat === 'number') {
      lon = el.lon;
      lat = el.lat;
    } else if (el.type === 'way' && el.center && typeof el.center.lon === 'number' && typeof el.center.lat === 'number') {
      lon = el.center.lon;
      lat = el.center.lat;
    } else {
      continue;
    }
    const kind =
      tags.place ||
      tags.tourism ||
      tags.leisure ||
      tags.amenity ||
      tags.shop ||
      tags.railway ||
      tags.historic ||
      tags.natural ||
      'lugar';
    rawPois.push({ name, kind, lon: round(lon, 6), lat: round(lat, 6) });
    poiNameCount.set(name, (poiNameCount.get(name) || 0) + 1);
  }
  const seenPoi = new Set<string>();
  for (const poi of rawPois) {
    const key = `${poi.name.toLowerCase()}|${poi.kind}`;
    if (seenPoi.has(key)) continue;
    if ((poiNameCount.get(poi.name) || 0) > 3 && !/plaza|parque|lago|unicen|terminal|hospital|club|estadio/i.test(poi.name)) continue;
    seenPoi.add(key);
    entries.push(poi);
  }
  entries.sort((a, b) => a.name.localeCompare(b.name, 'es'));
  return {
    version: 1,
    generatedAt: new Date().toISOString(),
    attribution: CUSTOM_ZONE_ATTRIBUTION,
    bbox,
    format: 'places=[name,kind,lon,lat]',
    places: entries.map((e) => [e.name, e.kind, e.lon, e.lat]),
  };
}

export async function fetchOverpass(query: string, options: { signal?: AbortSignal } = {}): Promise<OsmResponse> {
  let lastError: unknown = null;
  const attempts = Math.max(2, OVERPASS_ENDPOINTS.length);
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    const endpoint = OVERPASS_ENDPOINTS[attempt % OVERPASS_ENDPOINTS.length];
    const controller = new AbortController();
    let timedOut = false;
    const timer = globalThis.setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, OVERPASS_TIMEOUT_MS);
    const onExternalAbort = () => controller.abort();
    if (options.signal) {
      if (options.signal.aborted) controller.abort();
      else options.signal.addEventListener('abort', onExternalAbort, { once: true });
    }
    try {
      if (options.signal?.aborted) throw new Error('Descarga cancelada');
      // GET con ?data= evita problemas de preflight CORS en el WebView de Android.
      const response = await fetch(`${endpoint}?data=${encodeURIComponent(query)}`, {
        method: 'GET',
        signal: controller.signal,
      });
      if (!response.ok) throw new Error(`Overpass respondió HTTP ${response.status}`);
      const data = (await response.json()) as OsmResponse;
      if (!data || !Array.isArray(data.elements)) throw new Error('Respuesta de Overpass inválida');
      return data;
    } catch (error) {
      if (options.signal?.aborted) throw error;
      lastError = timedOut ? new Error('Overpass tardó demasiado en responder') : error;
      if (attempt < attempts - 1) await new Promise((resolve) => globalThis.setTimeout(resolve, 1800));
    } finally {
      globalThis.clearTimeout(timer);
      options.signal?.removeEventListener('abort', onExternalAbort);
    }
  }
  throw new Error(`No se pudieron obtener datos de OpenStreetMap: ${lastError instanceof Error ? lastError.message : String(lastError)}`);
}

export function makeCustomZoneId(now = Date.now()): string {
  const rand = Math.floor(Math.random() * 46_656).toString(36).padStart(3, '0');
  return `zona-${now.toString(36)}${rand}`;
}

function defaultZoneName(now: number): string {
  try {
    const d = new Date(now);
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const hh = String(d.getHours()).padStart(2, '0');
    const min = String(d.getMinutes()).padStart(2, '0');
    return `Zona ${dd}/${mm} ${hh}:${min}`;
  } catch {
    return 'Mi zona';
  }
}

/** Descarga calles/lugares y crea un pack offline en el teléfono con la misma estructura que los del catálogo. */
export async function createCustomMapPack(options: CreateCustomZoneOptions): Promise<CustomZoneResult> {
  if (!isNativeAndroid()) {
    throw new Error('La descarga de zonas personalizadas está disponible en el APK de Android.');
  }
  const plan = buildCustomZonePlan(options.bbox);
  if (!plan.ok) {
    throw new Error('La zona elegida es demasiado grande. Acercate un poco en el mapa.');
  }
  const report = options.onProgress ?? (() => undefined);
  const now = Date.now();
  const id = makeCustomZoneId(now);
  const name = (options.name || '').trim().slice(0, 70) || defaultZoneName(now);
  const bbox = options.bbox;

  report({ stage: 'graph' });
  const placesPromise = fetchOverpass(buildOverpassPlacesQuery(bbox), { signal: options.signal }).catch((error) => {
    if (options.signal?.aborted) throw error;
    return { elements: [] } as OsmResponse;
  });
  const graphOsm = await fetchOverpass(buildOverpassGraphQuery(bbox), { signal: options.signal });
  const built = buildGraphFromOsm(graphOsm, bbox);
  if (!built.graph.nodes.length || !built.graph.edges.length) {
    throw new Error('No se encontraron calles en esa zona. Probá con una zona urbana o más cercana.');
  }

  report({ stage: 'places' });
  let places: BuiltPlaces;
  try {
    const poiData = await placesPromise;
    places = buildPlacesFromOsm(built.streetCandidates, poiData, bbox);
  } catch (error) {
    if (options.signal?.aborted) throw error;
    places = buildPlacesFromOsm(built.streetCandidates, { elements: [] }, bbox);
  }

  const updatedAt = new Date(now).toISOString().slice(0, 10);
  const notes = `Zona personalizada: ${plan.tileCount} tiles, ${built.graph.edges.length} calles y ${places.places.length} lugares.`;
  const packJson = {
    id,
    name,
    region: 'Zona personalizada',
    country: 'AR',
    bbox,
    zooms: [11, 16],
    version: 1,
    updatedAt,
    attribution: CUSTOM_ZONE_ATTRIBUTION,
    notes,
    installedAt: now,
  };
  const metaJson = {
    version: 1,
    generatedAt: new Date(now).toISOString(),
    attribution: CUSTOM_ZONE_ATTRIBUTION,
    bbox,
    urbanBbox: null,
    zooms: { full: [...plan.zooms], urban: [] },
    tileCount: plan.tileCount,
    graphNodes: built.graph.nodes.length,
    graphEdges: built.graph.edges.length,
    places: places.places.length,
  };

  const tiles = plan.tiles.map((tile) => `${tile.z}/${tile.x}/${tile.y}`);
  report({ stage: 'tiles', done: 0, total: tiles.length, failed: 0 });
  let pollTimer: ReturnType<typeof globalThis.setInterval> | null = null;
  let polling = false;
  pollTimer = globalThis.setInterval(() => {
    if (polling) return;
    polling = true;
    void Xt5Native.getCustomMapPackProgress()
      .then((progress) => {
        if (progress.id !== id || !progress.total) return;
        report({ stage: 'tiles', done: progress.done, total: progress.total, failed: progress.failures });
      })
      .catch(() => undefined)
      .finally(() => {
        polling = false;
      });
  }, 600);
  try {
    const res = await Xt5Native.saveCustomMapPack({
      id,
      tiles,
      packJson: JSON.stringify(packJson),
      graphJson: JSON.stringify(built.graph),
      placesJson: JSON.stringify(places),
      metaJson: JSON.stringify(metaJson),
      activate: true,
    });
    setActivePackIdLocal(id);
    resetOfflineDataCache();
    notifyPackChange();
    return {
      id,
      name,
      sizeBytes: res.sizeBytes ?? 0,
      tileCount: res.tileCount ?? tiles.length,
      tileFailures: res.tileFailures ?? 0,
      graphNodes: built.graph.nodes.length,
      graphEdges: built.graph.edges.length,
      places: places.places.length,
    };
  } finally {
    if (pollTimer !== null) globalThis.clearInterval(pollTimer);
  }
}
