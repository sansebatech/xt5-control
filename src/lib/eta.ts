import type { PlanResult, RouteOption } from '../types';

export const ACTIVE_PLAN_KEY = 'xt5.activePlan.v1';

export interface ActivePlanStop {
  name: string;
  /** Distancia acumulada desde la salida hasta esta parada (metros). */
  atM: number;
  kind: 'stop' | 'end';
}

export interface ActivePlan {
  planId: string;
  routeName: string;
  startedAt: number;
  plannedDistanceM: number;
  plannedDurationS: number;
  plannedEndBatteryPct: number | null;
  stops: ActivePlanStop[];
}

/**
 * Arma el plan activo (paradas con distancia acumulada) a partir del resultado
 * del planificador y la opción seleccionada. Usa leg.endM (derivado de la
 * geometría de los segmentos) y los nombres de los marcadores.
 */
export function buildActivePlan(result: PlanResult, option: RouteOption, startedAt = Date.now()): ActivePlan {
  const markerById = new Map(result.markers.map((marker) => [marker.id, marker]));
  const stops: ActivePlanStop[] = [];

  if (option.legs.length > 0) {
    option.legs.forEach((leg, index) => {
      const marker = markerById.get(leg.toMarkerId);
      const isLast = index === option.legs.length - 1;
      const fallbackName = isLast ? result.title : `Parada ${index + 1}`;
      const name = (leg.toName || marker?.name || fallbackName).trim() || fallbackName;
      const atM = Number.isFinite(leg.endM) && leg.endM > 0 ? leg.endM : index === option.legs.length - 1 ? option.distanceM : 0;
      if (atM > 0) {
        stops.push({ name, atM, kind: isLast || marker?.kind === 'end' ? 'end' : 'stop' });
      }
    });
  }

  if (stops.length === 0) {
    const lastMarker = result.markers[result.markers.length - 1];
    stops.push({
      name: lastMarker?.name || result.title || 'Destino',
      atM: Math.max(1, option.distanceM),
      kind: 'end',
    });
  } else if (stops[stops.length - 1].kind !== 'end') {
    stops[stops.length - 1] = { ...stops[stops.length - 1], kind: 'end' };
  }

  // Distancias estrictamente crecientes (si alguna parada quedó en 0 la descartamos).
  const cleaned: ActivePlanStop[] = [];
  for (const stop of stops) {
    if (cleaned.length > 0 && stop.atM <= cleaned[cleaned.length - 1].atM + 1) {
      if (stop.kind === 'end') cleaned[cleaned.length - 1] = { ...cleaned[cleaned.length - 1], ...stop };
      continue;
    }
    cleaned.push(stop);
  }
  if (cleaned.length === 0) {
    cleaned.push({ name: result.title || 'Destino', atM: Math.max(1, option.distanceM), kind: 'end' });
  }
  cleaned[cleaned.length - 1] = { ...cleaned[cleaned.length - 1], kind: 'end' };

  return {
    planId: result.id,
    routeName: result.title || 'Recorrido',
    startedAt,
    plannedDistanceM: option.distanceM,
    plannedDurationS: option.timeS,
    plannedEndBatteryPct: Number.isFinite(option.batteryEndPct) ? option.batteryEndPct : null,
    stops: cleaned,
  };
}

/**
 * Arma las paradas con coordenadas para el motor nativo de reruteo: mismo
 * nombre, tipo y distancia acumulada que buildActivePlan, más lat/lon.
 */
export function buildNativeTripStops(result: PlanResult, option: RouteOption): NativeTripStop[] {
  const markerById = new Map(result.markers.map((marker) => [marker.id, marker]));
  const stops: NativeTripStop[] = [];
  if (option.legs.length > 0) {
    option.legs.forEach((leg, index) => {
      const marker = markerById.get(leg.toMarkerId);
      const startMarker = markerById.get(leg.fromMarkerId);
      const isLast = index === option.legs.length - 1;
      const fallbackName = isLast ? result.title : `Parada ${index + 1}`;
      const name = (leg.toName || marker?.name || fallbackName).trim() || fallbackName;
      const lon = marker?.lon ?? (index === option.legs.length - 1 ? (option.geometry[option.geometry.length - 1]?.[0] ?? NaN) : NaN);
      const lat = marker?.lat ?? (index === option.legs.length - 1 ? (option.geometry[option.geometry.length - 1]?.[1] ?? NaN) : NaN);
      const atM = Number.isFinite(leg.endM) && leg.endM > 0 ? leg.endM : index === option.legs.length - 1 ? option.distanceM : 0;
      void startMarker;
      if (!Number.isFinite(lon) || !Number.isFinite(lat) || !(atM > 0)) return;
      stops.push({
        name,
        kind: isLast || marker?.kind === 'end' ? 'end' : 'stop',
        lat,
        lon,
        atM,
      });
    });
  }
  if (stops.length === 0) {
    const last = option.geometry[option.geometry.length - 1];
    const lastMarker = result.markers[result.markers.length - 1];
    if (last) {
      stops.push({
        name: lastMarker?.name || result.title || 'Destino',
        kind: 'end',
        lat: last[1],
        lon: last[0],
        atM: Math.max(1, option.distanceM),
      });
    }
  }
  const cleaned: NativeTripStop[] = [];
  for (const stop of stops) {
    if (cleaned.length > 0 && stop.atM <= cleaned[cleaned.length - 1].atM + 1) {
      if (stop.kind === 'end') cleaned[cleaned.length - 1] = { ...cleaned[cleaned.length - 1], ...stop };
      continue;
    }
    cleaned.push(stop);
  }
  if (cleaned.length > 0) cleaned[cleaned.length - 1] = { ...cleaned[cleaned.length - 1], kind: 'end' };
  return cleaned;
}

export interface NativeTripStop {
  name: string;
  kind: 'stop' | 'end';
  lat: number;
  lon: number;
  atM: number;
}

function isActivePlan(raw: unknown): raw is ActivePlan {
  if (!raw || typeof raw !== 'object') return false;
  const plan = raw as Partial<ActivePlan>;
  return (
    typeof plan.planId === 'string' &&
    typeof plan.routeName === 'string' &&
    typeof plan.startedAt === 'number' &&
    typeof plan.plannedDistanceM === 'number' &&
    Array.isArray(plan.stops) &&
    plan.stops.every(
      (stop) =>
        stop &&
        typeof stop === 'object' &&
        typeof (stop as ActivePlanStop).name === 'string' &&
        typeof (stop as ActivePlanStop).atM === 'number' &&
        Number.isFinite((stop as ActivePlanStop).atM),
    )
  );
}

export function loadActivePlan(): ActivePlan | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(ACTIVE_PLAN_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;
    return isActivePlan(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function saveActivePlan(plan: ActivePlan): boolean {
  try {
    if (typeof localStorage === 'undefined') return false;
    localStorage.setItem(ACTIVE_PLAN_KEY, JSON.stringify(plan));
    return true;
  } catch {
    return false;
  }
}

export function clearActivePlan(): void {
  try {
    if (typeof localStorage !== 'undefined') localStorage.removeItem(ACTIVE_PLAN_KEY);
  } catch {
    // ignorar
  }
}

export interface EtaSpeedInput {
  remainingM: number;
  /** Velocidad actual del viaje (km/h). */
  speedKmh: number;
  /** Promedio reciente del servicio nativo (km/h). */
  recentAvgSpeedKmh?: number;
  /** Promedio del viaje (km/h). */
  avgSpeedKmh?: number;
}

export interface EtaResult {
  etaS: number | null;
  speedUsedKmh: number | null;
  source: 'recent' | 'current' | 'avg' | 'none';
}

/**
 * ETA de lo que falta: usa la velocidad reciente (> 2 km/h), si no la actual
 * (> 1 km/h), y el promedio solo si la velocidad actual no está disponible.
 * Si está detenido y no hay velocidad reciente devuelve etaS null para
 * conservar la última ETA conocida.
 */
export function estimateEtaRemaining(input: EtaSpeedInput): EtaResult {
  const remainingM = Math.max(0, Number.isFinite(input.remainingM) ? input.remainingM : 0);
  if (remainingM <= 1) {
    const speed = input.speedKmh > 0 ? input.speedKmh : null;
    return { etaS: 0, speedUsedKmh: speed, source: speed !== null ? 'current' : 'none' };
  }
  const recent = Number.isFinite(input.recentAvgSpeedKmh) ? (input.recentAvgSpeedKmh as number) : 0;
  const currentValid = Number.isFinite(input.speedKmh);
  const current = currentValid ? input.speedKmh : 0;
  const avg = Number.isFinite(input.avgSpeedKmh) ? (input.avgSpeedKmh as number) : 0;

  let speedUsedKmh: number;
  let source: EtaResult['source'];
  if (recent > 2) {
    speedUsedKmh = recent;
    source = 'recent';
  } else if (current > 1) {
    speedUsedKmh = current;
    source = 'current';
  } else if (!currentValid && avg > 2) {
    // Velocidad actual no disponible: usamos el promedio del viaje.
    speedUsedKmh = avg;
    source = 'avg';
  } else {
    // Detenido y sin velocidad reciente: conservar la última ETA conocida.
    return { etaS: null, speedUsedKmh: null, source: 'none' };
  }
  const etaS = remainingM / (speedUsedKmh / 3.6);
  return { etaS, speedUsedKmh, source };
}

export type StopStatus = 'far' | 'near' | 'arrived' | 'passed';

export function stopArrivalStatus(remainingM: number): StopStatus {
  if (remainingM < -80) return 'passed';
  if (remainingM <= 40) return 'arrived';
  if (remainingM <= 200) return 'near';
  return 'far';
}

export interface StopEtaLive {
  index: number;
  name: string;
  kind: 'stop' | 'end';
  atM: number;
  remainingM: number;
  etaS: number | null;
  etaAtMs: number | null;
  source: EtaResult['source'] | 'kept';
  status: StopStatus;
}

export interface StopSpeedSample {
  speedKmh: number;
  recentAvgSpeedKmh?: number;
  avgSpeedKmh?: number;
}

/**
 * Calcula la ETA de cada parada. Si no hay velocidad (detenido sin promedio
 * reciente) conserva la última ETA conocida pasada en `previousEtaAtMs`.
 */
export function computeStopEtas(
  plan: ActivePlan,
  distanceM: number,
  speed: StopSpeedSample,
  nowMs: number,
  previousEtaAtMs?: Array<number | null> | null,
): { stops: StopEtaLive[]; etaAtMs: Array<number | null> } {
  const distance = Math.max(0, Number.isFinite(distanceM) ? distanceM : 0);
  const etaAtMs: Array<number | null> = [];
  const stops: StopEtaLive[] = plan.stops.map((stop, index) => {
    const remainingM = stop.atM - distance;
    const status = stopArrivalStatus(remainingM);
    if (status === 'arrived' || status === 'passed') {
      const eta = status === 'arrived' ? nowMs : previousEtaAtMs?.[index] ?? null;
      etaAtMs.push(eta);
      return {
        index,
        name: stop.name,
        kind: stop.kind,
        atM: stop.atM,
        remainingM,
        etaS: status === 'arrived' ? 0 : null,
        etaAtMs: eta,
        source: status === 'arrived' ? 'current' : 'kept',
        status,
      };
    }
    const estimate = estimateEtaRemaining({
      remainingM,
      speedKmh: speed.speedKmh,
      recentAvgSpeedKmh: speed.recentAvgSpeedKmh,
      avgSpeedKmh: speed.avgSpeedKmh,
    });
    if (estimate.etaS !== null) {
      const at = nowMs + estimate.etaS * 1000;
      etaAtMs.push(at);
      return {
        index,
        name: stop.name,
        kind: stop.kind,
        atM: stop.atM,
        remainingM,
        etaS: estimate.etaS,
        etaAtMs: at,
        source: estimate.source,
        status,
      };
    }
    const kept = previousEtaAtMs?.[index] ?? null;
    etaAtMs.push(kept);
    return {
      index,
      name: stop.name,
      kind: stop.kind,
      atM: stop.atM,
      remainingM,
      etaS: kept !== null ? Math.max(0, (kept - nowMs) / 1000) : null,
      etaAtMs: kept,
      source: 'kept',
      status,
    };
  });
  return { stops, etaAtMs };
}

/** Hora local HH:MM de un timestamp (sin depender del locale del navegador). */
export function formatEtaClock(timestampMs: number): string {
  const date = new Date(timestampMs);
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

export interface TrackPointLike {
  t?: number;
  lat?: number;
  lon?: number;
  v?: number;
  b?: number;
  u?: number;
}

function haversineM(lon1: number, lat1: number, lon2: number, lat2: number): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

export interface StopRealArrival {
  name: string;
  kind: 'stop' | 'end';
  atM: number;
  /** Segundos desde el inicio del viaje en que se pasó por la parada, o null. */
  passS: number | null;
  passAtMs: number | null;
}

/**
 * Estima la hora real de paso por cada parada recorriendo el track grabado
 * (distancia acumulada por GPS). Sirve para el Resumen del viaje.
 */
export function estimateStopArrivalsFromTrack(
  track: TrackPointLike[],
  stops: ActivePlanStop[],
  startedAtMs: number,
): StopRealArrival[] {
  const points = (Array.isArray(track) ? track : [])
    .filter((p) => typeof p.lat === 'number' && typeof p.lon === 'number')
    .map((p) => ({ t: typeof p.t === 'number' && Number.isFinite(p.t) ? p.t : 0, lat: p.lat as number, lon: p.lon as number }));
  const cumulative: number[] = [];
  let total = 0;
  for (let i = 0; i < points.length; i += 1) {
    if (i > 0) total += haversineM(points[i - 1].lon, points[i - 1].lat, points[i].lon, points[i].lat);
    cumulative.push(total);
  }
  return stops.map((stop) => {
    if (points.length === 0) return { name: stop.name, kind: stop.kind, atM: stop.atM, passS: null, passAtMs: null };
    if (stop.kind === 'end') {
      const last = points[points.length - 1];
      return {
        name: stop.name,
        kind: stop.kind,
        atM: stop.atM,
        passS: last.t,
        passAtMs: startedAtMs + last.t * 1000,
      };
    }
    const index = cumulative.findIndex((dist) => dist >= stop.atM);
    if (index < 0) return { name: stop.name, kind: stop.kind, atM: stop.atM, passS: null, passAtMs: null };
    return {
      name: stop.name,
      kind: stop.kind,
      atM: stop.atM,
      passS: points[index].t,
      passAtMs: startedAtMs + points[index].t * 1000,
    };
  });
}
