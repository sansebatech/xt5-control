import type { PreferredPreference } from '../types';
import { routeOfflineGraphWithAccess, type LatLonPoint, type PreparedGraph } from './offlineRouting';
import type { RawRoute } from './brouter';

/** Distancia lateral a la ruta que se considera desvío (metros). */
export const DEVIATION_THRESHOLD_M = 28;
/** Tiempo continuo fuera de ruta para confirmar el desvío (milisegundos). */
export const DEVIATION_CONFIRM_MS = 3000;
/** Velocidad mínima (km/h) para considerar que el usuario se está moviendo. */
export const DEVIATION_MIN_SPEED_KMH = 2.5;

export interface RoutePoint {
  lon: number;
  lat: number;
}

export interface PreparedRouteGeometry {
  points: RoutePoint[];
  /** Distancia acumulada (m) en cada punto. */
  cumM: number[];
  totalM: number;
}

export interface RouteProjection {
  /** Distancia perpendicular a la ruta (m). */
  distanceM: number;
  /** Distancia recorrida sobre la ruta hasta el punto proyectado (m). */
  alongM: number;
  segIndex: number;
  t: number;
  snapLon: number;
  snapLat: number;
}

export function haversineMeters(lon1: number, lat1: number, lon2: number, lat2: number): number {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Prepara una polilínea [[lon,lat], ...] con distancias acumuladas para proyección rápida. */
export function prepareRouteGeometry(points: Array<[number, number] | RoutePoint>): PreparedRouteGeometry {
  const normalized: RoutePoint[] = [];
  for (const raw of points) {
    const lon = Array.isArray(raw) ? raw[0] : raw.lon;
    const lat = Array.isArray(raw) ? raw[1] : raw.lat;
    if (!Number.isFinite(lon) || !Number.isFinite(lat)) continue;
    const last = normalized[normalized.length - 1];
    if (last && last.lon === lon && last.lat === lat) continue;
    normalized.push({ lon, lat });
  }
  const cumM: number[] = [0];
  for (let i = 1; i < normalized.length; i += 1) {
    cumM.push(cumM[i - 1] + haversineMeters(normalized[i - 1].lon, normalized[i - 1].lat, normalized[i].lon, normalized[i].lat));
  }
  return { points: normalized, cumM, totalM: cumM[cumM.length - 1] ?? 0 };
}

/**
 * Proyecta un punto sobre la polilínea y devuelve el punto más cercano,
 * la distancia lateral y el avance sobre la ruta. `minAlongM` permite
 * ignorar tramos ya recorridos (evita saltar hacia atrás en rutas con lazos).
 */
export function projectOnRoute(
  route: PreparedRouteGeometry,
  lon: number,
  lat: number,
  minAlongM = 0,
): RouteProjection | null {
  if (route.points.length === 0) return null;
  if (route.points.length === 1) {
    const p = route.points[0];
    return {
      distanceM: haversineMeters(lon, lat, p.lon, p.lat),
      alongM: 0,
      segIndex: 0,
      t: 0,
      snapLon: p.lon,
      snapLat: p.lat,
    };
  }
  const cosLat = Math.cos((lat * Math.PI) / 180);
  const kx = 111320 * cosLat;
  const ky = 110540;
  let best: RouteProjection | null = null;
  for (let i = 0; i + 1 < route.points.length; i += 1) {
    const segStartM = route.cumM[i];
    const segEndM = route.cumM[i + 1];
    if (segEndM < minAlongM - 5) continue;
    const a = route.points[i];
    const b = route.points[i + 1];
    const ax = (a.lon - lon) * kx;
    const ay = (a.lat - lat) * ky;
    const bx = (b.lon - lon) * kx;
    const by = (b.lat - lat) * ky;
    const dx = bx - ax;
    const dy = by - ay;
    const len2 = dx * dx + dy * dy;
    let t = len2 > 0 ? -(ax * dx + ay * dy) / len2 : 0;
    t = Math.max(0, Math.min(1, t));
    const px = ax + dx * t;
    const py = ay + dy * t;
    const distanceM = Math.hypot(px, py);
    const alongM = segStartM + (segEndM - segStartM) * t;
    if (alongM < minAlongM - 1) continue;
    if (!best || distanceM < best.distanceM) {
      best = {
        distanceM,
        alongM,
        segIndex: i,
        t,
        snapLon: a.lon + (b.lon - a.lon) * t,
        snapLat: a.lat + (b.lat - a.lat) * t,
      };
    }
  }
  return best;
}

export interface DeviationState {
  offRouteSinceMs: number | null;
  lastSampleAtMs: number | null;
  lastLat: number | null;
  lastLon: number | null;
  lastMovedAtMs: number | null;
  offRoute: boolean;
  deviationDetectedAt: number | null;
  lastDeviationAt: number | null;
}

export function createDeviationState(): DeviationState {
  return {
    offRouteSinceMs: null,
    lastSampleAtMs: null,
    lastLat: null,
    lastLon: null,
    lastMovedAtMs: null,
    offRoute: false,
    deviationDetectedAt: null,
    lastDeviationAt: null,
  };
}

export interface DeviationSample {
  lat: number;
  lon: number;
  timestampMs: number;
  speedKmh?: number;
  accuracyM?: number;
}

export interface DeviationOptions {
  thresholdM?: number;
  confirmMs?: number;
  minSpeedKmh?: number;
  /** Ignora muestras con precisión peor que este valor (m). */
  maxAccuracyM?: number;
  /** No detecta desvíos antes de este timestamp (gracia al iniciar o recalcular). */
  graceUntilMs?: number;
  /** El sensor informó movimiento aunque la velocidad no sea confiable. */
  moving?: boolean;
}

export interface DeviationUpdate {
  state: DeviationState;
  /** true en la muestra exacta en que se confirma un desvío nuevo. */
  deviated: boolean;
  offRoute: boolean;
  distanceM: number | null;
  alongM: number | null;
  moving: boolean;
}

/**
 * Detección de desvío con histéresis: fuera de ruta más de `thresholdM`
 * durante `confirmMs` seguidos y en movimiento. Devuelve `deviated: true`
 * una sola vez por episodio; se rearma al volver a la ruta.
 */
export function updateDeviation(
  previous: DeviationState,
  route: PreparedRouteGeometry,
  sample: DeviationSample,
  options: DeviationOptions = {},
): DeviationUpdate {
  const thresholdM = options.thresholdM ?? DEVIATION_THRESHOLD_M;
  const confirmMs = options.confirmMs ?? DEVIATION_CONFIRM_MS;
  const minSpeedKmh = options.minSpeedKmh ?? DEVIATION_MIN_SPEED_KMH;
  const maxAccuracyM = options.maxAccuracyM ?? 40;

  if (!Number.isFinite(sample.lat) || !Number.isFinite(sample.lon) || !Number.isFinite(sample.timestampMs)) {
    return { state: previous, deviated: false, offRoute: previous.offRoute, distanceM: null, alongM: null, moving: false };
  }
  if (typeof sample.accuracyM === 'number' && sample.accuracyM > maxAccuracyM) {
    return { state: previous, deviated: false, offRoute: previous.offRoute, distanceM: null, alongM: null, moving: false };
  }

  const projection = projectOnRoute(route, sample.lon, sample.lat);
  if (!projection) {
    return { state: previous, deviated: false, offRoute: false, distanceM: null, alongM: null, moving: false };
  }

  const state: DeviationState = { ...previous };
  const lastAt = state.lastSampleAtMs;
  const dtS = lastAt !== null ? Math.max(0, (sample.timestampMs - lastAt) / 1000) : 0;
  let moved = false;
  if (state.lastLat !== null && state.lastLon !== null) {
    const stepM = haversineMeters(sample.lon, sample.lat, state.lastLon, state.lastLat);
    if (stepM > 1.5 && (dtS <= 0 || stepM / Math.max(0.2, dtS) > (minSpeedKmh / 3.6) * 0.5)) moved = true;
  }
  const speedOk = typeof sample.speedKmh === 'number' && sample.speedKmh >= minSpeedKmh;
  const moving = Boolean(options.moving) || speedOk || moved;
  if (moving) state.lastMovedAtMs = sample.timestampMs;
  state.lastSampleAtMs = sample.timestampMs;
  state.lastLat = sample.lat;
  state.lastLon = sample.lon;

  const inGrace = options.graceUntilMs !== undefined && sample.timestampMs < options.graceUntilMs;
  const isOffRoute = projection.distanceM > thresholdM && moving && !inGrace;

  let deviated = false;
  if (!isOffRoute) {
    state.offRouteSinceMs = null;
    state.offRoute = false;
    state.deviationDetectedAt = null;
    return {
      state,
      deviated: false,
      offRoute: false,
      distanceM: projection.distanceM,
      alongM: projection.alongM,
      moving,
    };
  }

  if (state.offRouteSinceMs === null) state.offRouteSinceMs = sample.timestampMs;
  state.offRoute = true;
  const sustained = sample.timestampMs - state.offRouteSinceMs >= confirmMs;
  const recentlyDetected = state.deviationDetectedAt !== null;
  if (sustained && !recentlyDetected) {
    state.deviationDetectedAt = sample.timestampMs;
    let cooldownOk = true;
    if (state.lastDeviationAt !== null) {
      cooldownOk = sample.timestampMs - state.lastDeviationAt >= confirmMs;
    }
    if (cooldownOk) {
      state.lastDeviationAt = sample.timestampMs;
      deviated = true;
    }
  }
  return {
    state,
    deviated,
    offRoute: true,
    distanceM: projection.distanceM,
    alongM: projection.alongM,
    moving,
  };
}

export interface RemainingStop extends LatLonPoint {
  name: string;
  kind: 'stop' | 'end';
  /** Distancia acumulada desde el inicio del viaje si ya se conoce. */
  atM?: number;
}

export interface ReroutedRoute {
  geometry: Array<[number, number]>;
  distanceM: number;
  stops: Array<{ name: string; kind: 'stop' | 'end'; atM: number; lat: number; lon: number }>;
  legs: Array<{ from: LatLonPoint; to: RemainingStop; distanceM: number; route: RawRoute }>;
}

/**
 * Referencia en TypeScript del reruteo que también corre nativo en Android:
 * encadena la posición actual con las paradas restantes usando el grafo vial
 * offline (respeta sentidos únicos y preferencia). Devuelve la geometría
 * completa y la distancia acumulada absoluta de cada parada.
 */
export function routeRemainingStops(
  graph: PreparedGraph,
  from: LatLonPoint,
  stops: RemainingStop[],
  preference: PreferredPreference,
): ReroutedRoute {
  if (stops.length === 0) throw new Error('No hay paradas restantes para recalcular');
  const geometry: Array<[number, number]> = [];
  const outStops: ReroutedRoute['stops'] = [];
  const legs: ReroutedRoute['legs'] = [];
  let distanceM = 0;
  let cursor: LatLonPoint = from;
  for (const stop of stops) {
    const leg = routeOfflineGraphWithAccess(graph, cursor, stop, preference);
    for (const [lon, lat] of leg.geometry) {
      const last = geometry[geometry.length - 1];
      if (last && last[0] === lon && last[1] === lat) continue;
      geometry.push([lon, lat]);
    }
    distanceM += leg.distanceM;
    outStops.push({ name: stop.name, kind: stop.kind, atM: distanceM, lat: stop.lat, lon: stop.lon });
    legs.push({ from: cursor, to: stop, distanceM: leg.distanceM, route: leg });
    cursor = stop;
  }
  return { geometry, distanceM, stops: outStops, legs };
}

/**
 * Elige las paradas que faltan visitar: descarta las que ya quedaron atrás
 * (cerca de la posición o pasadas en la ruta activa).
 */
export function remainingStopsFrom(
  stops: Array<{ name: string; kind: 'stop' | 'end'; lat: number; lon: number; atM?: number }>,
  current: LatLonPoint,
  routeAlongM?: number | null,
  arrivalRadiusM = 45,
): Array<{ name: string; kind: 'stop' | 'end'; lat: number; lon: number; atM?: number }> {
  let first = 0;
  for (let i = 0; i < stops.length; i += 1) {
    const stop = stops[i];
    const near = haversineMeters(current.lon, current.lat, stop.lon, stop.lat) <= arrivalRadiusM;
    const passedByRoute = typeof routeAlongM === 'number' && typeof stop.atM === 'number' && routeAlongM > stop.atM + 35;
    if (near || passedByRoute) first = i + 1;
  }
  if (first >= stops.length) {
    // Si no queda ninguna, conservamos al menos el destino final si no estamos encima.
    const last = stops[stops.length - 1];
    if (!last) return [];
    const atLast = haversineMeters(current.lon, current.lat, last.lon, last.lat) <= arrivalRadiusM;
    return atLast ? [] : [last];
  }
  return stops.slice(first);
}
