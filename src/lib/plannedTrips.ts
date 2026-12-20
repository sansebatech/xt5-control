import type { PlanDraft, PreferredPreference } from '../types';

/** Viaje programado desde la PC (Modo PC) o preparado para repetir un viaje pasado. */
export interface PlannedStop {
  name: string;
  lat: number;
  lon: number;
}

export interface PlannedTrip {
  id: string;
  name: string;
  createdAt: number;
  source: 'pc' | 'app';
  preference: PreferredPreference;
  roundTrip: boolean;
  stops: PlannedStop[];
  departureAt: number | null;
  note?: string;
}

export const PLANNED_TRIPS_MAX = 30;
export const PLANNED_TRIPS_MAX_STOPS = 10;

const PREFERENCES: PreferredPreference[] = ['balanced', 'fast', 'safe', 'eco'];

function cleanText(value: unknown, max: number): string {
  return String(value ?? '').trim().slice(0, max);
}

function validLatLon(lat: number, lon: number): boolean {
  return Number.isFinite(lat) && Number.isFinite(lon) && lat >= -90 && lat <= 90 && lon >= -180 && lon <= 180;
}

/** Normaliza y valida un viaje programado recibido de la PC o del respaldo. */
export function normalizePlannedTrip(raw: unknown, now = Date.now()): PlannedTrip | null {
  if (!raw || typeof raw !== 'object') return null;
  const src = raw as Record<string, unknown>;
  if (!Array.isArray(src.stops) || src.stops.length < 2) return null;
  const stops: PlannedStop[] = [];
  for (const item of src.stops.slice(0, PLANNED_TRIPS_MAX_STOPS)) {
    if (!item || typeof item !== 'object') return null;
    const stop = item as Record<string, unknown>;
    const lat = Number(stop.lat);
    const lon = Number(stop.lon);
    if (!validLatLon(lat, lon)) return null;
    const fallback = stops.length === 0 ? 'Origen' : stops.length === 1 ? 'Destino' : `Parada ${stops.length}`;
    stops.push({
      name: cleanText(stop.name, 80) || fallback,
      lat: Number(lat.toFixed(6)),
      lon: Number(lon.toFixed(6)),
    });
  }
  if (stops.length < 2) return null;
  const name = cleanText(src.name, 80) || stops[stops.length - 1].name;
  const id = cleanText(src.id, 64) || `planned-${now}`;
  const preference = PREFERENCES.includes(src.preference as PreferredPreference)
    ? (src.preference as PreferredPreference)
    : 'balanced';
  const departureRaw = Number(src.departureAt);
  const departureAt = Number.isFinite(departureRaw) && departureRaw > 0 ? departureRaw : null;
  const createdAtRaw = Number(src.createdAt);
  const createdAt = Number.isFinite(createdAtRaw) && createdAtRaw > 0 ? createdAtRaw : now;
  const note = cleanText(src.note, 200);
  return {
    id,
    name,
    createdAt,
    source: src.source === 'app' ? 'app' : 'pc',
    preference,
    roundTrip: src.roundTrip === true,
    stops,
    departureAt,
    ...(note ? { note } : {}),
  };
}

export interface TripLikeForRepeat {
  routeName?: string;
  track?: Array<{ lat?: number; lon?: number; t?: number; v?: number; b?: number; u?: number }>;
  routeStops?: Array<{ name?: string; lat?: number; lon?: number }>;
}

function validPoint(lat: unknown, lon: unknown): boolean {
  return typeof lat === 'number' && typeof lon === 'number' && validLatLon(lat, lon);
}

/**
 * Arma un viaje programado para repetir un viaje grabado: usa las paradas si
 * existen o, si no, el primer y último punto GPS del track.
 */
export function plannedTripFromTripLike(
  input: TripLikeForRepeat,
  labels: { start?: string; end?: string } = {},
  now = Date.now(),
): PlannedTrip | null {
  const stops: PlannedStop[] = [];
  if (Array.isArray(input.routeStops)) {
    for (const stop of input.routeStops) {
      if (!stop || typeof stop.lat !== 'number' || typeof stop.lon !== 'number') continue;
      if (!validPoint(stop.lat, stop.lon)) continue;
      const name = cleanText(stop.name, 80) || (stops.length === 0 ? 'Origen' : 'Destino');
      stops.push({ name, lat: Number(stop.lat.toFixed(6)), lon: Number(stop.lon.toFixed(6)) });
    }
  }
  if (stops.length < 2 && Array.isArray(input.track)) {
    const points = input.track
      .filter((p): p is { lat: number; lon: number } => Boolean(p) && typeof p.lat === 'number' && typeof p.lon === 'number' && validPoint(p.lat, p.lon))
      .map((p) => ({ lat: p.lat, lon: p.lon }));
    if (points.length >= 2) {
      const first = points[0];
      const last = points[points.length - 1];
      const moved = Math.abs(first.lat - last.lat) > 0.00001 || Math.abs(first.lon - last.lon) > 0.00001;
      if (moved) {
        stops.length = 0;
        stops.push(
          { name: cleanText(labels.start, 80) || 'Origen', lat: Number(first.lat.toFixed(6)), lon: Number(first.lon.toFixed(6)) },
          {
            name: cleanText(input.routeName, 80) || cleanText(labels.end, 80) || 'Destino',
            lat: Number(last.lat.toFixed(6)),
            lon: Number(last.lon.toFixed(6)),
          },
        );
      }
    }
  }
  if (stops.length < 2) return null;
  const name = cleanText(input.routeName, 80) || cleanText(labels.end, 80) || cleanText(labels.start, 80) || stops[1].name;
  return {
    id: `app-${now}`,
    name,
    createdAt: now,
    source: 'app',
    preference: 'balanced',
    roundTrip: false,
    stops,
    departureAt: null,
  };
}

/** Convierte un viaje programado en un borrador listo para el planificador. */
export function plannedTripDraft(trip: PlannedTrip, idPrefix = 'wp-planned'): PlanDraft {
  return {
    waypoints: trip.stops.map((stop, index) => ({
      id: `${idPrefix}-${index}`,
      label: stop.name,
      name: stop.name,
      lon: stop.lon,
      lat: stop.lat,
    })),
    roundTrip: trip.roundTrip,
    optimizeOrder: false,
    preference: trip.preference,
  };
}

/** Etiqueta corta para mostrar el recorrido de un viaje programado. */
export function plannedTripSummary(trip: PlannedTrip): string {
  if (trip.stops.length === 0) return '';
  const first = trip.stops[0].name;
  const last = trip.stops[trip.stops.length - 1].name;
  const extra = trip.stops.length > 2 ? ` +${trip.stops.length - 2}` : '';
  return `${first} → ${last}${extra}`;
}
