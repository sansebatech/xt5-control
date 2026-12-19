#!/usr/bin/env node
// Genera un pack de mapas offline para una ciudad/zona cualquiera:
//   - packs/<id>/tiles/{z}/{x}/{y}.png (tiles raster OSM)
//   - packs/<id>/graph.json  (grafo vial compacto para ruteo A*)
//   - packs/<id>/places.json (índice de calles y lugares para búsqueda offline)
//   - packs/<id>/meta.json   (metadatos de cobertura y tamaños)
//   - packs/<id>/pack.json   (metadatos del catálogo)
// Después correr `node scripts/build-map-pack.mjs` para generar site/packs/<id>.zip y el catálogo.
// El pack NO se embebe en el APK: se descarga desde la app (Ajustes → Mapas offline).
//
// Uso:
//   node scripts/build-offline-pack.mjs --id <slug> --name "Ciudad y alrededores" \
//     --region "Provincia, Argentina" --bbox minLon,minLat,maxLon,maxLat \
//     [--urban-bbox minLon,minLat,maxLon,maxLat] [--full-zooms 11,12,13,14,15] \
//     [--urban-zooms 16] [--budget-mb 30] [--skip-tiles] [--skip-graph] [--force-tiles]
//   node scripts/build-offline-tandil.mjs   (atajo con los parámetros de Tandil)
//
// Datos © OpenStreetMap contributors (ODbL). Tiles © OpenStreetMap contributors.
// Script reproducible con User-Agent identificatorio, reintentos y rate limit.

import { mkdir, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PACKS_DIR = path.join(ROOT, 'packs');

export const ATTRIBUTION = '© OpenStreetMap contributors';
export const DEFAULT_FULL_ZOOMS = [11, 12, 13, 14, 15];
export const DEFAULT_URBAN_ZOOMS = [16];
export const DEFAULT_BUDGET_MB = 30;
export const DEFAULT_TILE_URL = 'https://tile.openstreetmap.de/{z}/{x}/{y}.png';

const OVERPASS_ENDPOINTS = [
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
  'https://lz4.overpass-api.de/api/interpreter',
  'https://overpass-api.de/api/interpreter',
];

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function round(n, digits = 6) {
  const p = 10 ** digits;
  return Math.round(n * p) / p;
}

export function haversineM(lon1, lat1, lon2, lat2) {
  const R = 6371000;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

// ---------------------------------------------------------------- CLI / parámetros

/** Parsea una bbox desde "minLon,minLat,maxLon,maxLat" u objeto { minLon, minLat, maxLon, maxLat }. */
export function parseBbox(value, label = 'bbox') {
  let raw;
  if (typeof value === 'string') {
    const parts = value.split(',').map((part) => part.trim());
    if (parts.length !== 4 || parts.some((part) => part === '')) {
      throw new Error(`${label}: usá el formato "minLon,minLat,maxLon,maxLat"`);
    }
    raw = { minLon: Number(parts[0]), minLat: Number(parts[1]), maxLon: Number(parts[2]), maxLat: Number(parts[3]) };
  } else if (value && typeof value === 'object') {
    raw = {
      minLon: Number(value.minLon),
      minLat: Number(value.minLat),
      maxLon: Number(value.maxLon),
      maxLat: Number(value.maxLat),
    };
  } else {
    throw new Error(`${label}: falta la bbox (minLon,minLat,maxLon,maxLat)`);
  }
  const { minLon, minLat, maxLon, maxLat } = raw;
  if (![minLon, minLat, maxLon, maxLat].every(Number.isFinite)) {
    throw new Error(`${label}: contiene valores no numéricos`);
  }
  if (minLon < -180 || maxLon > 180 || minLat < -90 || maxLat > 90) {
    throw new Error(`${label}: coordenadas fuera de rango (-180..180, -90..90)`);
  }
  if (minLon >= maxLon || minLat >= maxLat) {
    throw new Error(`${label}: minLon/minLat deben ser menores que maxLon/maxLat`);
  }
  return raw;
}

/** Parsea una lista de zooms ("11,12,13" o [11, 12, 13]) a enteros ordenados sin repetir. */
export function parseZooms(value, label = 'zooms') {
  const parts = Array.isArray(value)
    ? value
    : String(value)
        .split(',')
        .map((part) => part.trim())
        .filter(Boolean);
  if (parts.length === 0) throw new Error(`${label}: indicá al menos un zoom`);
  const zooms = [];
  for (const part of parts) {
    const zoom = Number(part);
    if (!Number.isInteger(zoom) || zoom < 0 || zoom > 19) {
      throw new Error(`${label}: zoom inválido "${part}" (enteros 0..19)`);
    }
    if (!zooms.includes(zoom)) zooms.push(zoom);
  }
  return zooms.sort((a, b) => a - b);
}

function normalizeId(value) {
  const id = String(value || '').trim().toLowerCase();
  if (!id) throw new Error('Falta --id <slug> (por ejemplo: tandil, mar-del-plata)');
  if (!/^[a-z0-9][a-z0-9-]*$/.test(id)) {
    throw new Error(`id inválido "${value}": usá minúsculas, números y guiones (sin espacios ni acentos)`);
  }
  return id;
}

function validateTileUrl(value) {
  const template = String(value);
  if (!template.includes('{z}') || !template.includes('{x}') || !template.includes('{y}')) {
    throw new Error('--tile-url debe incluir {z}, {x} e {y}');
  }
  return template;
}

export const HELP_TEXT = `Genera un pack de mapas offline por ciudad (packs/<id>/).

Uso:
  node scripts/build-offline-pack.mjs --id <slug> --name "Ciudad y alrededores" \\
    --region "Provincia, Argentina" --bbox minLon,minLat,maxLon,maxLat [opciones]

Opciones:
  --id <slug>               Identificador del pack (obligatorio; minúsculas, números y guiones)
  --name <texto>            Nombre visible en el catálogo y la app
  --region <texto>          Región/provincia para el catálogo
  --country <código>        Código de país (por defecto AR)
  --bbox <4 números>        Cobertura del pack: minLon,minLat,maxLon,maxLat (obligatoria)
  --urban-bbox <4 números>  Bbox del casco urbano para los zooms de detalle (opcional)
  --no-urban                No descarga zooms de casco urbano
  --full-zooms <lista>      Zooms de toda la bbox (por defecto 11,12,13,14,15)
  --urban-zooms <lista>     Zooms del casco urbano (por defecto 16)
  --budget-mb <n>           Presupuesto máximo de tiles en MB (por defecto 30)
  --tile-url <plantilla>    Servidor de tiles con {z}/{x}/{y} (por defecto tile.openstreetmap.de)
  --attribution <texto>     Atribución de los datos
  --notes <texto>           Nota para el catálogo
  --version <n>             Versión del pack (por defecto 1)
  --skip-tiles              No descarga tiles faltantes (reutiliza los existentes)
  --skip-graph              No regenera grafo, lugares ni metadatos
  --force-tiles             Vuelve a descargar todos los tiles
  --help, -h                Muestra esta ayuda

Ejemplo:
  node scripts/build-offline-pack.mjs --id mar-del-plata --name "Mar del Plata y alrededores" \\
    --region "Buenos Aires, Argentina" --bbox -57.75,-38.25,-57.45,-37.85 \\
    --urban-bbox -57.65,-38.12,-57.50,-37.95

Después: node scripts/build-map-pack.mjs <id>
`;

/**
 * Parsea los argumentos del CLI. `defaults` permite a los atajos (por ejemplo Tandil)
 * fijar ciudad/bbox y seguir aceptando flags para sobrescribirlos.
 */
export function parseOfflinePackArgs(argv, defaults = {}) {
  const raw = { ...defaults };
  let help = false;
  for (let i = 0; i < argv.length; i += 1) {
    const arg = String(argv[i]);
    if (arg === '--help' || arg === '-h') {
      help = true;
      continue;
    }
    if (!arg.startsWith('--')) {
      if (!raw.id) {
        raw.id = arg;
        continue;
      }
      throw new Error(`Argumento no reconocido: ${arg}`);
    }
    const eq = arg.indexOf('=');
    const flag = eq >= 0 ? arg.slice(0, eq) : arg;
    const inline = eq >= 0 ? arg.slice(eq + 1) : undefined;
    const takeValue = () => {
      if (inline !== undefined) return inline;
      i += 1;
      if (i >= argv.length) throw new Error(`Falta el valor para ${flag}`);
      return String(argv[i]);
    };
    switch (flag) {
      case '--id':
      case '--city':
        raw.id = takeValue();
        break;
      case '--name':
        raw.name = takeValue();
        break;
      case '--region':
        raw.region = takeValue();
        break;
      case '--country':
        raw.country = takeValue();
        break;
      case '--bbox':
        raw.bbox = takeValue();
        break;
      case '--urban-bbox':
        raw.urbanBbox = takeValue();
        break;
      case '--no-urban':
        raw.urbanBbox = null;
        break;
      case '--full-zooms':
        raw.fullZooms = takeValue();
        break;
      case '--urban-zooms':
        raw.urbanZooms = takeValue();
        break;
      case '--budget-mb':
        raw.budgetMb = Number(takeValue());
        break;
      case '--tile-url':
        raw.tileUrlTemplate = takeValue();
        break;
      case '--attribution':
        raw.attribution = takeValue();
        break;
      case '--notes':
        raw.notes = takeValue();
        break;
      case '--version':
        raw.version = Number(takeValue());
        break;
      case '--skip-tiles':
        raw.skipTiles = true;
        break;
      case '--skip-graph':
        raw.skipGraph = true;
        break;
      case '--force-tiles':
        raw.forceTiles = true;
        break;
      default:
        throw new Error(`Opción desconocida: ${flag} (usá --help)`);
    }
  }
  if (help) return { help: true };

  const id = normalizeId(raw.id);
  if (raw.bbox === undefined || raw.bbox === null || raw.bbox === '') {
    throw new Error('Falta --bbox minLon,minLat,maxLon,maxLat');
  }
  const bbox = parseBbox(raw.bbox, '--bbox');
  const urbanBbox =
    raw.urbanBbox === null || raw.urbanBbox === undefined || raw.urbanBbox === ''
      ? null
      : parseBbox(raw.urbanBbox, '--urban-bbox');
  const fullZooms = parseZooms(raw.fullZooms ?? DEFAULT_FULL_ZOOMS, '--full-zooms');
  const urbanZooms = parseZooms(raw.urbanZooms ?? DEFAULT_URBAN_ZOOMS, '--urban-zooms');
  const budgetMb = raw.budgetMb === undefined ? DEFAULT_BUDGET_MB : Number(raw.budgetMb);
  if (!Number.isFinite(budgetMb) || budgetMb <= 0) throw new Error('--budget-mb debe ser un número positivo');
  const version = raw.version === undefined ? undefined : Number(raw.version);
  if (version !== undefined && (!Number.isInteger(version) || version < 1)) {
    throw new Error('--version debe ser un entero positivo');
  }
  return {
    help: false,
    id,
    name: raw.name !== undefined ? String(raw.name).trim() || undefined : undefined,
    region: raw.region !== undefined ? String(raw.region).trim() : undefined,
    country: raw.country !== undefined ? String(raw.country).trim() : undefined,
    bbox,
    urbanBbox,
    fullZooms,
    urbanZooms,
    budgetBytes: Math.round(budgetMb * 1024 * 1024),
    tileUrlTemplate: validateTileUrl(raw.tileUrlTemplate ?? DEFAULT_TILE_URL),
    attribution: raw.attribution !== undefined ? String(raw.attribution).trim() : undefined,
    notes: raw.notes !== undefined ? String(raw.notes).trim() : undefined,
    version,
    skipTiles: Boolean(raw.skipTiles),
    skipGraph: Boolean(raw.skipGraph),
    forceTiles: Boolean(raw.forceTiles),
  };
}

// ---------------------------------------------------------------- Tiles (geometría)

export function lon2tileX(lon, z) {
  return Math.floor(((lon + 180) / 360) * 2 ** z);
}
export function lat2tileY(lat, z) {
  const rad = (lat * Math.PI) / 180;
  return Math.floor(((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * 2 ** z);
}

/** Devuelve todos los tiles {z,x,y} a descargar para los zooms de cobertura y del casco urbano. */
export function computeTileJobs({ bbox, urbanBbox = null, fullZooms = DEFAULT_FULL_ZOOMS, urbanZooms = DEFAULT_URBAN_ZOOMS }) {
  const jobs = [];
  const seen = new Set();
  const pushRange = (box, zooms) => {
    if (!box) return;
    for (const z of zooms) {
      const x0 = lon2tileX(box.minLon, z);
      const x1 = lon2tileX(box.maxLon, z);
      const y0 = lat2tileY(box.maxLat, z);
      const y1 = lat2tileY(box.minLat, z);
      for (let x = x0; x <= x1; x += 1) {
        for (let y = y0; y <= y1; y += 1) {
          const key = `${z}/${x}/${y}`;
          if (seen.has(key)) continue;
          seen.add(key);
          jobs.push({ z, x, y });
        }
      }
    }
  };
  pushRange(bbox, fullZooms);
  pushRange(urbanBbox, urbanZooms);
  return jobs;
}

// ---------------------------------------------------------------- Overpass

async function overpass(query, userAgent) {
  let lastError = null;
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const endpoint = OVERPASS_ENDPOINTS[attempt % OVERPASS_ENDPOINTS.length];
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 240000);
    try {
      process.stdout.write(`  Overpass ${endpoint} (intento ${attempt + 1})... `);
      const started = Date.now();
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'User-Agent': userAgent,
          'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
          Accept: 'application/json',
        },
        body: new URLSearchParams({ data: query }).toString(),
        signal: controller.signal,
      });
      const text = await response.text();
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${text.slice(0, 120).replace(/\s+/g, ' ')}`);
      }
      let data;
      try {
        data = JSON.parse(text);
      } catch {
        throw new Error(`respuesta no JSON: ${text.slice(0, 120).replace(/\s+/g, ' ')}`);
      }
      if (!Array.isArray(data.elements)) throw new Error('respuesta sin elements');
      console.log(`OK (${data.elements.length} elementos, ${((Date.now() - started) / 1000).toFixed(1)} s)`);
      return data;
    } catch (error) {
      lastError = error;
      console.log(`falló: ${error instanceof Error ? error.message : String(error)}`);
      await sleep(1500 * (attempt + 1));
    } finally {
      clearTimeout(timer);
    }
  }
  throw new Error(`Overpass no respondió: ${lastError instanceof Error ? lastError.message : String(lastError)}`);
}

// ---------------------------------------------------------------- Grafo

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

function wayAllowed(tags) {
  const highway = String(tags.highway || '').toLowerCase();
  if (!highway || EXCLUDED_HIGHWAYS.has(highway) || !ALLOWED_HIGHWAYS.has(highway)) return false;
  const access = String(tags.access || '').toLowerCase();
  if (access === 'no' || access === 'private') return false;
  const vehicle = String(tags.vehicle || '').toLowerCase();
  if (vehicle === 'no') return false;
  if (tags.area === 'yes' && highway !== 'pedestrian') return false;
  // Los caminos de tierra muy rotos o privados quedan fuera; track y path siguen con penalidad.
  if (tags.ford === 'yes') return false;
  return true;
}

function wayBikeLane(tags) {
  for (const key of ['cycleway', 'cycleway:left', 'cycleway:right', 'cycleway:both']) {
    if (BIKE_LANE_VALUES.has(String(tags[key] || '').toLowerCase())) return true;
  }
  return false;
}

function wayOneway(tags, highway) {
  const raw = String(tags.oneway || '').toLowerCase();
  if (['yes', 'true', '1'].includes(raw)) return 1;
  if (['-1', 'reverse'].includes(raw)) return -1;
  if (raw === 'no' || raw === 'false' || raw === '0') return 0;
  if (tags.junction === 'roundabout' || highway === 'motorway' || highway === 'motorway_link') return 1;
  return 0;
}

export function buildGraph(osm, bbox) {
  const nodes = new Map();
  const ways = [];
  for (const el of osm.elements) {
    if (el.type === 'node' && typeof el.lat === 'number' && typeof el.lon === 'number') {
      nodes.set(el.id, { lat: el.lat, lon: el.lon });
    } else if (el.type === 'way' && Array.isArray(el.nodes) && el.tags && wayAllowed(el.tags)) {
      if (el.nodes.length >= 2) ways.push(el);
    }
  }

  // Un nodo interno de un way aparece 1 vez; uno compartido por 2 ways aparece 2 veces.
  // Un nodo repetido dentro del mismo way también se marca como ruptura (99).
  const refCount = new Map();
  for (const way of ways) {
    const localCount = new Map();
    for (const nodeId of way.nodes) {
      localCount.set(nodeId, (localCount.get(nodeId) || 0) + 1);
      refCount.set(nodeId, (refCount.get(nodeId) || 0) + 1);
    }
    for (const [nodeId, count] of localCount) {
      if (count > 1) refCount.set(nodeId, 99);
    }
  }
  const isBreak = (nodeId) => (refCount.get(nodeId) || 0) > 1;

  const nodeIndex = new Map();
  const outNodes = [];
  const getIndex = (nodeId) => {
    let idx = nodeIndex.get(nodeId);
    if (idx !== undefined) return idx;
    const coord = nodes.get(nodeId);
    if (!coord) return -1;
    idx = outNodes.length;
    outNodes.push([idx, round(coord.lat, 6), round(coord.lon, 6)]);
    nodeIndex.set(nodeId, idx);
    return idx;
  };

  const roadDict = [];
  const roadIdx = new Map();
  const nameDict = [''];
  const nameIdx = new Map([['', 0]]);
  const surfaceDict = [''];
  const surfaceIdx = new Map([['', 0]]);
  const intern = (dict, map, value) => {
    if (!map.has(value)) {
      map.set(value, dict.length);
      dict.push(value);
    }
    return map.get(value);
  };

  const edges = [];
  const streetCandidates = new Map(); // nombre normalizado -> { name, length, midpoint }

  for (const way of ways) {
    const tags = way.tags || {};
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
      const coords = [];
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
            // Geometría intermedia aplanada [lon,lat,...] sin repetir extremos.
            const inner = [];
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

  return {
    graph: {
      version: 1,
      generatedAt: new Date().toISOString(),
      attribution: ATTRIBUTION,
      source: 'OpenStreetMap vía Overpass API',
      bbox,
      format:
        'nodes=[[id,lat,lon]]; edges=[[a,b,distM,roadIdx,nameIdx,surfaceIdx,oneway(-1|0|1),bikeLane,intermediateCoordsFlat]]; a/b son índices de nodes',
      roads: roadDict,
      names: nameDict,
      surfaces: surfaceDict,
      nodes: outNodes,
      edges,
    },
    streetCandidates,
    nodeCount: nodes.size,
    wayCount: ways.length,
  };
}

// ---------------------------------------------------------------- Lugares

async function fetchPois(bbox, userAgent) {
  const bboxParam = `${bbox.minLat},${bbox.minLon},${bbox.maxLat},${bbox.maxLon}`;
  const query = `[out:json][timeout:180];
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
  return overpass(query, userAgent);
}

export function buildPlaces(streetCandidates, poiData, bbox) {
  const entries = [];
  for (const street of streetCandidates.values()) {
    entries.push({
      name: street.name,
      kind: 'street',
      lon: round(street.midpoint[0], 6),
      lat: round(street.midpoint[1], 6),
    });
  }

  const poiNameCount = new Map();
  const rawPois = [];
  for (const el of poiData.elements) {
    const tags = el.tags || {};
    const name = String(tags.name || '').trim();
    if (!name) continue;
    let lon;
    let lat;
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

  const seenPoi = new Set();
  for (const poi of rawPois) {
    // Descartamos nombres genéricos duplicados (varias escuelas "Escuela N°..." no aportan búsqueda).
    const key = `${poi.name.toLowerCase()}|${poi.kind}`;
    if (seenPoi.has(key)) continue;
    if (poiNameCount.get(poi.name) > 3 && !/plaza|parque|lago|unicen|terminal|hospital|club|estadio/i.test(poi.name)) continue;
    seenPoi.add(key);
    entries.push(poi);
  }

  entries.sort((a, b) => a.name.localeCompare(b.name, 'es'));
  return {
    version: 1,
    generatedAt: new Date().toISOString(),
    attribution: ATTRIBUTION,
    bbox,
    format: 'places=[name,kind,lon,lat]',
    places: entries.map((e) => [e.name, e.kind, e.lon, e.lat]),
  };
}

// ---------------------------------------------------------------- Tiles (descarga)

function isPng(buf) {
  return buf.length > 8 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
}

async function exists(file) {
  try {
    const s = await stat(file);
    return s.isFile() && s.size > 0;
  } catch {
    return false;
  }
}

function tileUrl(template, job) {
  return template
    .replaceAll('{z}', String(job.z))
    .replaceAll('{x}', String(job.x))
    .replaceAll('{y}', String(job.y));
}

async function downloadTile(job, options) {
  const { tilesDir, forceTiles, userAgent, tileUrlTemplate } = options;
  const dir = path.join(tilesDir, String(job.z), String(job.x));
  const file = path.join(dir, `${job.y}.png`);
  if (!forceTiles && (await exists(file))) return { skipped: true, bytes: 0 };
  await mkdir(dir, { recursive: true });
  let lastError = null;
  for (let attempt = 0; attempt < 4; attempt += 1) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 30000);
      const started = Date.now();
      const response = await fetch(tileUrl(tileUrlTemplate, job), {
        headers: { 'User-Agent': userAgent, Accept: 'image/png,image/*;q=0.8' },
        signal: controller.signal,
      });
      clearTimeout(timer);
      if (response.status === 429 || response.status === 503) {
        const retryAfter = Number(response.headers.get('retry-after') || 0);
        await sleep(Math.max(1500, Math.min(15000, retryAfter * 1000 || 2000 * (attempt + 1))));
        lastError = new Error(`HTTP ${response.status}`);
        continue;
      }
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const buf = Buffer.from(await response.arrayBuffer());
      if (!isPng(buf)) throw new Error('respuesta no PNG');
      await writeFile(file, buf);
      // Rate limit razonable: ~4 req/s por worker como máximo.
      const elapsed = Date.now() - started;
      if (elapsed < 220) await sleep(220 - elapsed);
      return { skipped: false, bytes: buf.length };
    } catch (error) {
      lastError = error;
      await sleep(600 * (attempt + 1));
    }
  }
  throw new Error(`No se pudo descargar tile ${job.z}/${job.x}/${job.y}: ${lastError?.message || lastError}`);
}

async function dirSizeBytes(dir) {
  let total = 0;
  let files = 0;
  try {
    const level1 = await readdir(dir, { withFileTypes: true });
    for (const a of level1) {
      if (!a.isDirectory()) continue;
      const level2 = await readdir(path.join(dir, a.name), { withFileTypes: true });
      for (const b of level2) {
        if (!b.isDirectory()) continue;
        const level3 = await readdir(path.join(dir, a.name, b.name));
        for (const f of level3) {
          const st = await stat(path.join(dir, a.name, b.name, f));
          total += st.size;
          files += 1;
        }
      }
    }
  } catch {
    return { total: 0, files: 0 };
  }
  return { total, files };
}

async function removeZoom(tilesDir, z) {
  await rm(path.join(tilesDir, String(z)), { recursive: true, force: true });
}

async function buildTiles(config, dirs) {
  console.log(`Tiles OSM de ${config.name}...`);
  const jobs = computeTileJobs(config);
  const zoomSummary = `z${config.fullZooms.join('/')} bbox${config.urbanBbox ? ` + z${config.urbanZooms.join('/')} casco urbano` : ''}`;
  console.log(`  ${jobs.length} tiles a verificar (${zoomSummary})`);
  let done = 0;
  let downloaded = 0;
  let bytes = 0;
  const workers = Array.from({ length: 2 }, async () => {
    while (true) {
      const index = done;
      done += 1;
      if (index >= jobs.length) break;
      try {
        const res = await downloadTile(jobs[index], {
          tilesDir: dirs.tilesDir,
          forceTiles: config.forceTiles,
          userAgent: dirs.userAgent,
          tileUrlTemplate: config.tileUrlTemplate,
        });
        if (!res.skipped) {
          downloaded += 1;
          bytes += res.bytes;
        }
      } catch (error) {
        console.error(`\n  ${error.message}`);
      }
      if (index + 1 < jobs.length && (index + 1) % 50 === 0) {
        console.log(`  ${index + 1}/${jobs.length} (${downloaded} nuevas)`);
      }
    }
  });
  await Promise.all(workers);
  await sleep(50);

  let size = await dirSizeBytes(dirs.tilesDir);
  console.log(`  Tiles: ${size.files} archivos, ${(size.total / 1024 / 1024).toFixed(2)} MB (${downloaded} descargados en esta corrida)`);
  if (size.total > config.budgetBytes) {
    // Primero se quitan los zooms más altos del casco urbano y luego los más altos de la bbox,
    // conservando siempre el zoom más bajo de la cobertura general.
    const pruneOrder = [
      ...(config.urbanBbox ? [...config.urbanZooms].sort((a, b) => b - a) : []),
      ...[...config.fullZooms].sort((a, b) => b - a).slice(0, -1),
    ];
    for (const z of pruneOrder) {
      if (size.total <= config.budgetBytes) break;
      console.log(`  Supera el presupuesto de ${(config.budgetBytes / 1024 / 1024).toFixed(0)} MB: se quita zoom ${z}.`);
      await removeZoom(dirs.tilesDir, z);
      size = await dirSizeBytes(dirs.tilesDir);
    }
    console.log(`  Tiles finales: ${size.files} archivos, ${(size.total / 1024 / 1024).toFixed(2)} MB`);
  }
  return size;
}

// ---------------------------------------------------------------- Main

function titleFromId(id) {
  return id
    .split('-')
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

async function readExistingPack(id, root) {
  try {
    const raw = await readFile(path.join(root, 'packs', id, 'pack.json'), 'utf8');
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') return parsed;
  } catch {
    // pack nuevo
  }
  return {};
}

/** Ejecuta la generación completa de un pack con parámetros ya parseados. */
export async function runOfflinePackBuild(config, { root = ROOT } = {}) {
  const offlineDir = path.join(root, 'packs', config.id);
  const tilesDir = path.join(offlineDir, 'tiles');
  await mkdir(offlineDir, { recursive: true });

  if (config.skipGraph && config.skipTiles) {
    console.log('Nada para hacer (--skip-graph y --skip-tiles).');
    return null;
  }

  const existing = await readExistingPack(config.id, root);
  const name = config.name ?? existing.name ?? `${titleFromId(config.id)} y alrededores`;
  const region = config.region ?? existing.region ?? '';
  const country = config.country ?? existing.country ?? 'AR';
  const attribution = config.attribution ?? existing.attribution ?? ATTRIBUTION;
  const version = config.version ?? existing.version ?? 1;
  const resolved = { ...config, name, region, country, attribution, version };
  const userAgent = `XT5Control-OfflinePack/1.0 (${name}; https://ar.sansebatech.com)`;
  const dirs = { tilesDir, userAgent };

  let tileStats = { files: 0, total: 0 };
  if (!config.skipTiles) {
    tileStats = await buildTiles(resolved, dirs);
  } else {
    tileStats = await dirSizeBytes(tilesDir);
  }

  if (config.skipGraph) {
    console.log('Se omite generación de grafo y lugares (--skip-graph).');
    return null;
  }

  console.log(`Datos viales de ${name} (Overpass)...`);
  const bbox = resolved.bbox;
  const bboxParam = `${bbox.minLat},${bbox.minLon},${bbox.maxLat},${bbox.maxLon}`;
  const graphQuery = `[out:json][timeout:240];
way["highway"](${bboxParam});
out body;
>;
out skel qt;`;
  const osm = await overpass(graphQuery, userAgent);
  console.log('  Procesando grafo...');
  const built = buildGraph(osm, bbox);
  built.graph.attribution = attribution;
  const graphText = JSON.stringify(built.graph);
  await writeFile(path.join(offlineDir, 'graph.json'), graphText);
  console.log(
    `  Grafo: ${built.graph.nodes.length} nodos, ${built.graph.edges.length} aristas (${built.wayCount} ways, ${built.nodeCount} nodos OSM), ${(graphText.length / 1024 / 1024).toFixed(2)} MB`,
  );

  console.log(`Lugares y POIs de ${name} (Overpass)...`);
  const poiData = await fetchPois(bbox, userAgent);
  const places = buildPlaces(built.streetCandidates, poiData, bbox);
  places.attribution = attribution;
  const placesText = JSON.stringify(places);
  await writeFile(path.join(offlineDir, 'places.json'), placesText);
  console.log(`  Lugares: ${places.places.length} entradas, ${(placesText.length / 1024).toFixed(0)} KB`);

  const allZooms = [...resolved.fullZooms, ...(resolved.urbanBbox ? resolved.urbanZooms : [])];
  const zoomsRange = [Math.min(...allZooms), Math.max(...allZooms)];
  const updatedAt = new Date().toISOString().slice(0, 10);
  const notes =
    resolved.notes ??
    existing.notes ??
    `Calles, lugares y tiles z${zoomsRange[0]}–${zoomsRange[1]} de ${name}. Ruteo offline y reruteo automático en viaje.`;
  const meta = {
    version: 1,
    generatedAt: new Date().toISOString(),
    attribution,
    bbox,
    urbanBbox: resolved.urbanBbox,
    zooms: { full: resolved.fullZooms, urban: resolved.urbanBbox ? resolved.urbanZooms : [] },
    tileCount: tileStats.files,
    tileBytes: tileStats.total,
    graphNodes: built.graph.nodes.length,
    graphEdges: built.graph.edges.length,
    places: places.places.length,
  };
  await writeFile(path.join(offlineDir, 'meta.json'), JSON.stringify(meta, null, 2));

  const packJson = {
    id: resolved.id,
    name,
    region,
    country,
    bbox,
    ...(resolved.urbanBbox ? { urbanBbox: resolved.urbanBbox } : {}),
    zooms: zoomsRange,
    version,
    updatedAt,
    attribution,
    notes,
  };
  await writeFile(path.join(offlineDir, 'pack.json'), JSON.stringify(packJson, null, 2) + '\n');
  console.log(`Pack "${resolved.id}" generado en packs/${resolved.id}/`);
  console.log(`Siguiente paso: node scripts/build-map-pack.mjs ${resolved.id}`);
  return { ...meta, id: resolved.id, name, packPath: offlineDir };
}

/** Punto de entrada del CLI: parsea argumentos, aplica defaults y corre el build. */
export async function runOfflinePackCli(argv = process.argv.slice(2), defaults = {}, options = {}) {
  let config;
  try {
    config = parseOfflinePackArgs(argv, defaults);
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    console.error('Usá --help para ver las opciones.');
    process.exitCode = 1;
    return null;
  }
  if (config.help) {
    console.log(HELP_TEXT);
    return null;
  }
  return runOfflinePackBuild(config, options);
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  runOfflinePackCli().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}
