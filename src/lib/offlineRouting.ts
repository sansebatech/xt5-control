import type { LngLatEle, PreferredPreference, Waypoint } from '../types';
import { PlannerError } from '../types';
import type { RawRoute, RawSegment } from './brouter';
import { loadOfflineGraph, type OfflineGraphData } from './offlineData';
import { offlineCoverageErrorMessage } from './offlineMode';

export interface PreparedEdge {
  a: number;
  b: number;
  distM: number;
  road: string;
  name: string;
  surface: string;
  oneway: -1 | 0 | 1;
  bike: boolean;
  /** Coordenadas [lon, lat] desde a hasta b. */
  coords: Array<[number, number]>;
  /** Distancia acumulada desde a en cada vértice de coords. */
  cum: number[];
}

interface Arc {
  to: number;
  len: number;
  edgeIdx: number;
  dir: 1 | -1;
  /** Geometría parcial [lon,lat] para arcos virtuales (snap dentro de una cuadra). */
  geom?: Array<[number, number]>;
}

export interface PreparedGraph {
  data: OfflineGraphData;
  edges: PreparedEdge[];
  adj: Arc[][];
  lon: number[];
  lat: number[];
  factorCache: Partial<Record<PreferredPreference, Float64Array>>;
}

export interface SnapResult {
  nodeId: number;
  lon: number;
  lat: number;
  residualM: number;
  edgeIdx: number;
  alongM: number;
  segIndex: number;
  t: number;
  virtual: boolean;
}

const COVERAGE_MARGIN_DEG = 0.006;
const MAX_SNAP_RESIDUAL_M = 800;

function withinGraphCoverage(graph: PreparedGraph, lon: number, lat: number, marginDeg: number): boolean {
  const bbox = graph.data.bbox;
  if (!bbox) return true;
  return (
    lon >= bbox.minLon - marginDeg &&
    lon <= bbox.maxLon + marginDeg &&
    lat >= bbox.minLat - marginDeg &&
    lat <= bbox.maxLat + marginDeg
  );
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

export function prepareOfflineGraph(data: OfflineGraphData): PreparedGraph {
  if (!data || !Array.isArray(data.nodes) || !Array.isArray(data.edges)) {
    throw new Error('Grafo offline inválido');
  }
  const lon: number[] = new Array(data.nodes.length);
  const lat: number[] = new Array(data.nodes.length);
  data.nodes.forEach((node, index) => {
    lat[index] = node[1];
    lon[index] = node[2];
  });

  const edges: PreparedEdge[] = [];
  const adj: Arc[][] = Array.from({ length: data.nodes.length }, () => []);

  for (const raw of data.edges) {
    const [a, b, distM, roadIdx, nameIdx, surfaceIdx, onewayRaw, bikeRaw, inner] = raw;
    if (a < 0 || b < 0 || a >= lon.length || b >= lon.length || a === b) continue;
    const coords: Array<[number, number]> = [[lon[a], lat[a]]];
    if (Array.isArray(inner)) {
      for (let i = 0; i + 1 < inner.length; i += 2) {
        coords.push([inner[i], inner[i + 1]]);
      }
    }
    coords.push([lon[b], lat[b]]);
    const cum = [0];
    for (let i = 1; i < coords.length; i += 1) {
      cum.push(cum[i - 1] + haversineM(coords[i - 1][0], coords[i - 1][1], coords[i][0], coords[i][1]));
    }
    const computed = cum[cum.length - 1];
    if (!(computed > 0.05)) continue;
    const oneway: -1 | 0 | 1 = onewayRaw === 1 ? 1 : onewayRaw === -1 ? -1 : 0;
    const edge: PreparedEdge = {
      a,
      b,
      distM: distM > 0 ? distM : computed,
      road: data.roads[roadIdx] || 'other',
      name: data.names[nameIdx] || '',
      surface: data.surfaces[surfaceIdx] || '',
      oneway,
      bike: Boolean(bikeRaw),
      coords,
      cum,
    };
    const edgeIdx = edges.length;
    edges.push(edge);
    // Usamos la distancia geométrica real para costos y segmentos (coherente con el trazado).
    edge.distM = computed;
    if (oneway !== -1) adj[a].push({ to: b, len: computed, edgeIdx, dir: 1 });
    if (oneway !== 1) adj[b].push({ to: a, len: computed, edgeIdx, dir: -1 });
  }

  return { data, edges, adj, lon, lat, factorCache: {} };
}

// ---------------------------------------------------------------- Costos

function normalizedRoad(road: string): string {
  return road.toLowerCase().replace(/_link$/, '');
}

const ROAD_FACTORS: Record<PreferredPreference, Record<string, number>> = {
  balanced: {
    cycleway: 0.78,
    living_street: 0.94,
    residential: 1,
    pedestrian: 1.06,
    footway: 1.12,
    path: 1,
    service: 1.16,
    unclassified: 1.08,
    tertiary: 1.02,
    secondary: 1.12,
    primary: 1.36,
    track: 1.2,
    road: 1.1,
    other: 1.15,
  },
  fast: {
    cycleway: 0.95,
    living_street: 1,
    residential: 0.92,
    tertiary: 0.88,
    secondary: 0.86,
    primary: 0.9,
    service: 1.24,
    unclassified: 0.94,
    track: 1.35,
    path: 1.25,
    footway: 1.55,
    pedestrian: 1.7,
    road: 1,
    other: 1.1,
  },
  safe: {
    cycleway: 0.55,
    living_street: 0.85,
    residential: 0.88,
    footway: 0.74,
    path: 0.8,
    pedestrian: 0.88,
    service: 1.04,
    unclassified: 1.2,
    tertiary: 1.36,
    secondary: 1.9,
    primary: 2.8,
    track: 1.26,
    road: 1.3,
    other: 1.25,
  },
  eco: {
    cycleway: 0.85,
    living_street: 1,
    residential: 0.95,
    tertiary: 1.04,
    secondary: 1.08,
    primary: 1.24,
    service: 1.18,
    unclassified: 1.12,
    footway: 1.24,
    path: 1.08,
    track: 1.36,
    pedestrian: 1.2,
    road: 1.08,
    other: 1.12,
  },
};

const SURFACE_FACTORS: Record<PreferredPreference, Record<string, number>> = {
  balanced: {
    cobblestone: 1.28,
    unpaved: 1.55,
    rough: 2.1,
    paving: 1.06,
    concrete: 1.02,
    asphalt: 1,
  },
  fast: {
    cobblestone: 1.2,
    unpaved: 1.4,
    rough: 1.9,
    paving: 1.04,
    concrete: 1.01,
    asphalt: 1,
  },
  safe: {
    cobblestone: 1.22,
    unpaved: 1.45,
    rough: 1.9,
    paving: 1.05,
    concrete: 1.02,
    asphalt: 1,
  },
  eco: {
    cobblestone: 1.48,
    unpaved: 1.95,
    rough: 2.8,
    paving: 1.08,
    concrete: 1.04,
    asphalt: 1,
  },
};

function surfaceBucket(surface: string): string {
  const s = surface.toLowerCase();
  if (['asphalt', 'chipseal', 'bitmac', 'tarmac'].includes(s)) return 'asphalt';
  if (s === 'concrete' || s.startsWith('concrete:')) return 'concrete';
  if (['paving_stones', 'paved', 'metal', 'wood', 'unhewn_cobblestone'].includes(s)) return 'paving';
  if (['sett', 'cobblestone', 'cobblestone:flattened', 'rock'].includes(s)) return 'cobblestone';
  if (['compacted', 'fine_gravel', 'gravel', 'pebblestone', 'unpaved'].includes(s)) return 'unpaved';
  if (['dirt', 'earth', 'ground', 'mud', 'grass', 'grass_paver', 'sand', 'soil'].includes(s)) return 'rough';
  return 'unknown';
}

function edgeFactor(edge: PreparedEdge, preference: PreferredPreference): number {
  const road = normalizedRoad(edge.road);
  let factor = ROAD_FACTORS[preference][road] ?? 1.15;
  if (edge.bike && ['primary', 'secondary', 'tertiary'].includes(road)) {
    factor *= preference === 'fast' || preference === 'eco' ? 0.9 : 0.72;
  } else if (edge.bike && road === 'residential') {
    factor *= 0.9;
  }
  if (edge.surface) {
    const bucket = surfaceBucket(edge.surface);
    if (bucket !== 'unknown') factor *= SURFACE_FACTORS[preference][bucket] ?? 1;
  } else if (['track', 'path', 'footway'].includes(road)) {
    factor *= 1.08;
  }
  return Math.max(0.3, factor);
}

function getFactors(graph: PreparedGraph, preference: PreferredPreference): Float64Array {
  let factors = graph.factorCache[preference];
  if (!factors) {
    factors = new Float64Array(graph.edges.length);
    for (let i = 0; i < graph.edges.length; i += 1) {
      factors[i] = edgeFactor(graph.edges[i], preference);
    }
    graph.factorCache[preference] = factors;
  }
  return factors;
}

// ---------------------------------------------------------------- Snap

function projectOnEdge(
  edge: PreparedEdge,
  lon: number,
  lat: number,
): { residualM: number; segIndex: number; t: number; alongM: number; snapLon: number; snapLat: number } | null {
  const cosLat = Math.cos((lat * Math.PI) / 180);
  const kx = 111320 * cosLat;
  const ky = 110540;
  let best: { residualM: number; segIndex: number; t: number; alongM: number; snapLon: number; snapLat: number } | null =
    null;
  for (let i = 0; i + 1 < edge.coords.length; i += 1) {
    const a = edge.coords[i];
    const b = edge.coords[i + 1];
    const ax = (a[0] - lon) * kx;
    const ay = (a[1] - lat) * ky;
    const bx = (b[0] - lon) * kx;
    const by = (b[1] - lat) * ky;
    const dx = bx - ax;
    const dy = by - ay;
    const len2 = dx * dx + dy * dy;
    let t = len2 > 0 ? -(ax * dx + ay * dy) / len2 : 0;
    t = Math.max(0, Math.min(1, t));
    const px = ax + dx * t;
    const py = ay + dy * t;
    const residualM = Math.hypot(px, py);
    if (!best || residualM < best.residualM) {
      const segLen = edge.cum[i + 1] - edge.cum[i];
      best = {
        residualM,
        segIndex: i,
        t,
        alongM: edge.cum[i] + segLen * t,
        snapLon: a[0] + (b[0] - a[0]) * t,
        snapLat: a[1] + (b[1] - a[1]) * t,
      };
    }
  }
  return best;
}

export function snapToGraph(
  graph: PreparedGraph,
  lon: number,
  lat: number,
  virtualId: number,
  maxResidualM = MAX_SNAP_RESIDUAL_M,
): SnapResult {
  if (!withinGraphCoverage(graph, lon, lat, COVERAGE_MARGIN_DEG)) {
    throw new PlannerError(offlineCoverageErrorMessage(), 'offline_coverage');
  }
  let best: {
    edgeIdx: number;
    residualM: number;
    segIndex: number;
    t: number;
    alongM: number;
    snapLon: number;
    snapLat: number;
  } | null = null;
  for (let edgeIdx = 0; edgeIdx < graph.edges.length; edgeIdx += 1) {
    const edge = graph.edges[edgeIdx];
    // Descarte rápido por caja del edge (con margen amplio) para no proyectar todo.
    const first = edge.coords[0];
    const last = edge.coords[edge.coords.length - 1];
    const minLon = Math.min(first[0], last[0]);
    const maxLon = Math.max(first[0], last[0]);
    const minLat = Math.min(first[1], last[1]);
    const maxLat = Math.max(first[1], last[1]);
    if (lon < minLon - 0.02 || lon > maxLon + 0.02 || lat < minLat - 0.02 || lat > maxLat + 0.02) {
      // La caja solo usa extremos: con coordenadas intermedias puede quedar chica. Igual proyectamos
      // si el edge es largo; el chequeo se omite cuando el edge tiene geometría intermedia.
      if (edge.coords.length === 2) continue;
    }
    const proj = projectOnEdge(edge, lon, lat);
    if (proj && (!best || proj.residualM < best.residualM)) {
      best = { edgeIdx, ...proj };
    }
  }
  if (!best) throw new PlannerError(offlineCoverageErrorMessage(), 'offline_coverage');
  if (best.residualM > maxResidualM) {
    throw new PlannerError(offlineCoverageErrorMessage(), 'offline_coverage');
  }

  const edge = graph.edges[best.edgeIdx];
  const remaining = edge.distM - best.alongM;
  if (best.alongM <= 0.5) {
    return {
      nodeId: edge.a,
      lon: graph.lon[edge.a],
      lat: graph.lat[edge.a],
      residualM: best.residualM,
      edgeIdx: best.edgeIdx,
      alongM: 0,
      segIndex: best.segIndex,
      t: best.t,
      virtual: false,
    };
  }
  if (remaining <= 0.5) {
    return {
      nodeId: edge.b,
      lon: graph.lon[edge.b],
      lat: graph.lat[edge.b],
      residualM: best.residualM,
      edgeIdx: best.edgeIdx,
      alongM: edge.distM,
      segIndex: best.segIndex,
      t: best.t,
      virtual: false,
    };
  }
  return {
    nodeId: virtualId,
    lon: best.snapLon,
    lat: best.snapLat,
    residualM: best.residualM,
    edgeIdx: best.edgeIdx,
    alongM: best.alongM,
    segIndex: best.segIndex,
    t: best.t,
    virtual: true,
  };
}

function addVirtualArcs(
  graph: PreparedGraph,
  snap: SnapResult,
  extra: Map<number, Arc[]>,
): [number, number] | null {
  if (!snap.virtual) return [snap.lon, snap.lat];
  const edge = graph.edges[snap.edgeIdx];
  const v = snap.nodeId;
  const push = (from: number, arc: Arc) => {
    const list = extra.get(from);
    if (list) list.push(arc);
    else extra.set(from, [arc]);
  };
  const snapPoint: [number, number] = [snap.lon, snap.lat];
  const geomAtoSnap: Array<[number, number]> = [...edge.coords.slice(0, snap.segIndex + 1), snapPoint];
  const geomSnapToB: Array<[number, number]> = [snapPoint, ...edge.coords.slice(snap.segIndex + 1)];
  const remaining = edge.distM - snap.alongM;
  if (edge.oneway !== -1) {
    push(edge.a, { to: v, len: snap.alongM, edgeIdx: snap.edgeIdx, dir: 1, geom: geomAtoSnap });
    push(v, { to: edge.b, len: remaining, edgeIdx: snap.edgeIdx, dir: 1, geom: geomSnapToB });
  }
  if (edge.oneway !== 1) {
    push(edge.b, {
      to: v,
      len: remaining,
      edgeIdx: snap.edgeIdx,
      dir: -1,
      geom: [...geomSnapToB].reverse(),
    });
    push(v, {
      to: edge.a,
      len: snap.alongM,
      edgeIdx: snap.edgeIdx,
      dir: -1,
      geom: [...geomAtoSnap].reverse(),
    });
  }
  return [snap.lon, snap.lat];
}

// ---------------------------------------------------------------- A*

class MinHeap {
  private ids: number[] = [];
  private costs: number[] = [];

  get size(): number {
    return this.ids.length;
  }

  push(id: number, cost: number): void {
    this.ids.push(id);
    this.costs.push(cost);
    let i = this.ids.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (this.costs[p] <= this.costs[i]) break;
      [this.ids[p], this.ids[i]] = [this.ids[i], this.ids[p]];
      [this.costs[p], this.costs[i]] = [this.costs[i], this.costs[p]];
      i = p;
    }
  }

  pop(): { id: number; cost: number } | null {
    if (this.ids.length === 0) return null;
    const id = this.ids[0];
    const cost = this.costs[0];
    const lastId = this.ids.pop() as number;
    const lastCost = this.costs.pop() as number;
    if (this.ids.length > 0) {
      this.ids[0] = lastId;
      this.costs[0] = lastCost;
      let i = 0;
      const n = this.ids.length;
      for (;;) {
        const l = i * 2 + 1;
        const r = l + 1;
        let smallest = i;
        if (l < n && this.costs[l] < this.costs[smallest]) smallest = l;
        if (r < n && this.costs[r] < this.costs[smallest]) smallest = r;
        if (smallest === i) break;
        [this.ids[smallest], this.ids[i]] = [this.ids[i], this.ids[smallest]];
        [this.costs[smallest], this.costs[i]] = [this.costs[i], this.costs[smallest]];
        i = smallest;
      }
    }
    return { id, cost };
  }
}

function astar(
  graph: PreparedGraph,
  startSnap: SnapResult,
  endSnap: SnapResult,
  preference: PreferredPreference,
  extra: Map<number, Arc[]>,
  extraCoords: Map<number, [number, number]>,
): Arc[] | null {
  if (startSnap.nodeId === endSnap.nodeId) return [];
  const n = graph.lon.length;
  const total = n + 2;
  const factors = getFactors(graph, preference);
  const coord = (id: number): [number, number] => extraCoords.get(id) ?? [graph.lon[id], graph.lat[id]];

  const dist = new Float64Array(total);
  dist.fill(Infinity);
  const parentNode = new Int32Array(total);
  parentNode.fill(-1);
  const parentArc: Array<Arc | null> = new Array(total).fill(null);
  const heap = new MinHeap();

  const goalCoord: [number, number] = [endSnap.lon, endSnap.lat];
  const heuristic = (id: number): number => {
    const c = coord(id);
    return haversineM(c[0], c[1], goalCoord[0], goalCoord[1]) * 0.3;
  };

  dist[startSnap.nodeId] = 0;
  heap.push(startSnap.nodeId, heuristic(startSnap.nodeId));

  let found = false;
  while (heap.size > 0) {
    const top = heap.pop();
    if (!top) break;
    const current = top.id;
    if (current === endSnap.nodeId) {
      found = true;
      break;
    }
    const currentDist = dist[current];
    if (top.cost > currentDist + heuristic(current) + 1e-6) continue;

    const neighbors: Arc[] = [];
    if (current < n) {
      for (const arc of graph.adj[current]) neighbors.push(arc);
    }
    const extras = extra.get(current);
    if (extras) for (const arc of extras) neighbors.push(arc);

    for (const arc of neighbors) {
      const stepCost = arc.len * factors[arc.edgeIdx];
      const nextDist = currentDist + stepCost;
      if (nextDist < dist[arc.to] - 1e-6) {
        dist[arc.to] = nextDist;
        parentNode[arc.to] = current;
        parentArc[arc.to] = arc;
        heap.push(arc.to, nextDist + heuristic(arc.to));
      }
    }
  }
  if (!found) return null;

  const arcs: Arc[] = [];
  let cursor = endSnap.nodeId;
  let guard = 0;
  while (cursor !== startSnap.nodeId && guard < 200000) {
    const arc = parentArc[cursor];
    if (!arc) return null;
    arcs.push(arc);
    cursor = parentNode[cursor];
    guard += 1;
  }
  arcs.reverse();
  return arcs;
}

function arcGeometry(graph: PreparedGraph, arc: Arc): Array<[number, number]> {
  if (arc.geom && arc.geom.length >= 2) return arc.geom;
  const edge = graph.edges[arc.edgeIdx];
  return arc.dir === 1 ? edge.coords : [...edge.coords].reverse();
}

function appendGeometry(target: LngLatEle[], geom: LngLatEle[]): void {
  for (const [lon, lat] of geom) {
    const last = target[target.length - 1];
    if (last && last[0] === lon && last[1] === lat) continue;
    target.push([lon, lat]);
  }
}

function buildRawRoute(graph: PreparedGraph, arcs: Arc[]): RawRoute {
  if (arcs.length === 0) {
    throw new PlannerError('No encontramos un camino transitable para ese tramo en el mapa offline.', 'offline_no_route');
  }
  const segments: RawSegment[] = [];
  const geometry: LngLatEle[] = [];
  let totalDistance = 0;

  for (const arc of arcs) {
    const edge = graph.edges[arc.edgeIdx];
    const geom = arcGeometry(graph, arc).map(([lon, lat]) => [lon, lat] as LngLatEle);
    if (geom.length < 2 || arc.len < 0.01) continue;
    appendGeometry(geometry, geom);
    const wayTags: Record<string, string> = { highway: edge.road };
    if (edge.name) wayTags.name = edge.name;
    if (edge.surface) wayTags.surface = edge.surface;
    if (edge.bike && normalizedRoad(edge.road) !== 'cycleway') wayTags.cycleway = 'lane';
    segments.push({
      distanceM: arc.len,
      wayTags,
      nodeTags: {},
      geometry: geom,
      elevationEndM: 0,
    });
    totalDistance += arc.len;
  }
  if (segments.length === 0) {
    throw new PlannerError('No encontramos un camino transitable para ese tramo en el mapa offline.', 'offline_no_route');
  }
  return { segments, geometry, distanceM: totalDistance };
}

export interface LatLonPoint {
  lon: number;
  lat: number;
}

/** Rutea una pierna entre dos puntos usando el grafo ya preparado (función pura, testeable). */
export function routeOfflineGraph(
  graph: PreparedGraph,
  from: LatLonPoint,
  to: LatLonPoint,
  preference: PreferredPreference,
): RawRoute {
  const baseVirtual = graph.lon.length;
  const startSnap = snapToGraph(graph, from.lon, from.lat, baseVirtual);
  const endSnap = snapToGraph(graph, to.lon, to.lat, baseVirtual + 1);
  const extra = new Map<number, Arc[]>();
  const extraCoords = new Map<number, [number, number]>();
  const startCoord = addVirtualArcs(graph, startSnap, extra);
  if (startCoord) extraCoords.set(startSnap.nodeId, startCoord);
  const endCoord = addVirtualArcs(graph, endSnap, extra);
  if (endCoord) extraCoords.set(endSnap.nodeId, endCoord);

  const arcs = astar(graph, startSnap, endSnap, preference, extra, extraCoords);
  if (!arcs || arcs.length === 0) {
    throw new PlannerError(
      'No hay un camino transitable entre esos puntos en el pack de mapas offline.',
      'offline_no_route',
    );
  }
  return buildRawRoute(graph, arcs);
}

/** Igual que routeOfflineGraph pero agrega pequeños tramos de acceso desde el punto exacto al grafo. */
export function routeOfflineGraphWithAccess(
  graph: PreparedGraph,
  from: LatLonPoint,
  to: LatLonPoint,
  preference: PreferredPreference,
): RawRoute {
  const baseVirtual = graph.lon.length;
  const startSnap = snapToGraph(graph, from.lon, from.lat, baseVirtual);
  const endSnap = snapToGraph(graph, to.lon, to.lat, baseVirtual + 1);
  const extra = new Map<number, Arc[]>();
  const extraCoords = new Map<number, [number, number]>();
  const startCoord = addVirtualArcs(graph, startSnap, extra);
  if (startCoord) extraCoords.set(startSnap.nodeId, startCoord);
  const endCoord = addVirtualArcs(graph, endSnap, extra);
  if (endCoord) extraCoords.set(endSnap.nodeId, endCoord);

  const arcs = astar(graph, startSnap, endSnap, preference, extra, extraCoords);
  if (!arcs || arcs.length === 0) {
    throw new PlannerError(
      'No hay un camino transitable entre esos puntos en el pack de mapas offline.',
      'offline_no_route',
    );
  }

  const route = buildRawRoute(graph, arcs);
  // Agregamos la entrada/salida en línea recta desde el punto real hasta la calle más cercana
  // (acotada a ~40 m) para que el trazado llegue al marcador exacto elegido en el mapa.
  const maxAccessM = 120;
  const prependAccess = (point: LatLonPoint, snap: SnapResult, atStart: boolean) => {
    const residual = haversineM(point.lon, point.lat, snap.lon, snap.lat);
    if (residual < 1 || residual > maxAccessM) return;
    const accessSeg: RawSegment = {
      distanceM: residual,
      wayTags: { highway: 'footway' },
      nodeTags: {},
      geometry: [
        [point.lon, point.lat],
        [snap.lon, snap.lat],
      ],
      elevationEndM: 0,
    };
    if (atStart) {
      route.segments.unshift(accessSeg);
      route.geometry = [[point.lon, point.lat], ...route.geometry];
    } else {
      route.segments.push(accessSeg);
      route.geometry = [...route.geometry, [point.lon, point.lat]];
    }
    route.distanceM += residual;
  };
  prependAccess(from, startSnap, true);
  prependAccess(to, endSnap, false);
  return route;
}

// ---------------------------------------------------------------- Carga / caché

let preparedPromise: Promise<PreparedGraph> | null = null;

export function getPreparedOfflineGraph(): Promise<PreparedGraph> {
  if (!preparedPromise) {
    preparedPromise = loadOfflineGraph()
      .then((data) => prepareOfflineGraph(data))
      .catch(() => {
        preparedPromise = null;
        throw new PlannerError(
          'No pudimos cargar el pack de mapas offline descargado. Probá descargarlo de nuevo en Ajustes → Mapas offline.',
          'offline_asset',
        );
      });
    void preparedPromise.catch(() => undefined);
  }
  return preparedPromise;
}

export async function routeOfflineLeg(
  from: LatLonPoint,
  to: LatLonPoint,
  preference: PreferredPreference,
): Promise<RawRoute> {
  const graph = await getPreparedOfflineGraph();
  return routeOfflineGraphWithAccess(graph, from, to, preference);
}

export function resetPreparedOfflineGraphCache(): void {
  preparedPromise = null;
}

// ---------------------------------------------------------------- Orden de paradas offline

function straightMatrixOffline(points: LatLonPoint[]): number[][] {
  const n = points.length;
  const durations: number[][] = Array.from({ length: n }, () => new Array<number>(n).fill(0));
  for (let i = 0; i < n; i += 1) {
    for (let j = 0; j < n; j += 1) {
      if (i === j) continue;
      durations[i][j] = haversineM(points[i].lon, points[i].lat, points[j].lon, points[j].lat) / 5;
    }
  }
  return durations;
}

/**
 * Optimización básica offline: fuerza bruta para hasta 5 visitas, vecino más cercano para más.
 * Usa distancias en línea recta (sin red) y devuelve el mismo contrato que el optimizador online.
 */
export function optimizeOfflineOrder(
  waypoints: Waypoint[],
  roundTrip: boolean,
): { orderedWaypoints: Waypoint[]; reordered: boolean; savedSeconds: number; method: 'offline' | null } {
  const resolved = waypoints.every((w) => typeof w.lon === 'number' && typeof w.lat === 'number');
  if (!resolved || waypoints.length < 2) {
    return { orderedWaypoints: waypoints, reordered: false, savedSeconds: 0, method: null };
  }
  const visitIndices = roundTrip
    ? waypoints.map((_, index) => index).slice(1)
    : waypoints.map((_, index) => index).slice(1, -1);
  const endIndex = roundTrip ? 0 : waypoints.length - 1;
  if (visitIndices.length < 2) {
    return { orderedWaypoints: waypoints, reordered: false, savedSeconds: 0, method: null };
  }

  const points = waypoints.map((w) => ({ lon: w.lon as number, lat: w.lat as number }));
  const matrix = straightMatrixOffline(points);
  const costOf = (order: number[]): number => {
    let total = 0;
    let current = 0;
    for (const idx of order) {
      total += matrix[current][idx];
      current = idx;
    }
    total += matrix[current][endIndex];
    return total;
  };

  const originalOrder = visitIndices;
  let bestOrder = [...originalOrder];

  if (visitIndices.length <= 5) {
    const permutations = (items: number[]): number[][] => {
      if (items.length <= 1) return [items];
      const out: number[][] = [];
      items.forEach((item, i) => {
        const rest = [...items.slice(0, i), ...items.slice(i + 1)];
        for (const perm of permutations(rest)) out.push([item, ...perm]);
      });
      return out;
    };
    let bestCost = Infinity;
    for (const perm of permutations(visitIndices)) {
      const cost = costOf(perm);
      if (cost < bestCost - 1e-9) {
        bestCost = cost;
        bestOrder = perm;
      }
    }
  } else {
    const remaining = new Set(visitIndices);
    const order: number[] = [];
    let current = 0;
    while (remaining.size > 0) {
      let next = -1;
      let nextCost = Infinity;
      for (const idx of remaining) {
        const cost = matrix[current][idx];
        if (cost < nextCost) {
          nextCost = cost;
          next = idx;
        }
      }
      order.push(next);
      remaining.delete(next);
      current = next;
    }
    bestOrder = order;
  }

  const originalCost = costOf(originalOrder);
  const optimizedCost = costOf(bestOrder);
  const orderedWaypoints = [...waypoints];
  bestOrder.forEach((waypointIndex, position) => {
    orderedWaypoints[position + 1] = waypoints[waypointIndex];
  });
  return {
    orderedWaypoints,
    reordered: bestOrder.some((value, index) => value !== originalOrder[index]),
    savedSeconds: Math.max(0, originalCost - optimizedCost),
    method: 'offline',
  };
}

// ---------------------------------------------------------------- Geocodificación inversa

export function nearestNamedStreet(graph: PreparedGraph, lon: number, lat: number, maxDistanceM = 350): string | null {
  let bestName: string | null = null;
  let bestDistance = maxDistanceM;
  for (const edge of graph.edges) {
    if (!edge.name) continue;
    const proj = projectOnEdge(edge, lon, lat);
    if (proj && proj.residualM < bestDistance) {
      bestDistance = proj.residualM;
      bestName = edge.name;
    }
  }
  return bestName;
}
