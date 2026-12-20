import type { PlanDraft, SavedTrip, ScooterSettings } from '../types';
import { DEFAULT_RESERVE_PCT, clampReservePct } from './reserve';
import { sanitizeDepartureAt } from './weather';

const DRAFT_KEY = 'scootermaps.draft.v1';
const SETTINGS_KEY = 'scootermaps.settings.v1';
const TRIPS_KEY = 'scootermaps.trips.v1';
const TELEMETRY_PREFS_KEY = 'scootermaps.telemetry.v1';

export const DEFAULT_SETTINGS: ScooterSettings = {
  batteryPct: 85,
  speedCapKmh: 25,
  riderKg: 75,
  cargoKg: 5,
  batteryHealthPct: 100,
  useWeather: true,
  reservePct: DEFAULT_RESERVE_PCT,
};

export const DEFAULT_DRAFT: PlanDraft = {
  waypoints: [
    { id: 'wp-start', label: '', name: '', lon: null, lat: null },
    { id: 'wp-end', label: '', name: '', lon: null, lat: null },
  ],
  roundTrip: false,
  optimizeOrder: true,
  preference: 'balanced',
};

function safeParse<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export function loadSettings(): ScooterSettings {
  const stored = safeParse<Partial<ScooterSettings>>(SETTINGS_KEY);
  if (!stored) return { ...DEFAULT_SETTINGS };
  return {
    batteryPct: clampNumber(stored.batteryPct, 5, 100, DEFAULT_SETTINGS.batteryPct),
    speedCapKmh: [25, 35, 50].includes(Number(stored.speedCapKmh)) ? Number(stored.speedCapKmh) : 25,
    riderKg: clampNumber(stored.riderKg, 35, 130, DEFAULT_SETTINGS.riderKg),
    cargoKg: clampNumber(stored.cargoKg, 0, 30, DEFAULT_SETTINGS.cargoKg),
    batteryHealthPct: clampNumber(stored.batteryHealthPct, 60, 100, DEFAULT_SETTINGS.batteryHealthPct),
    useWeather: stored.useWeather !== false,
    reservePct: clampReservePct(stored.reservePct ?? DEFAULT_RESERVE_PCT),
    departureAt: sanitizeDepartureAt(stored.departureAt),
  };
}

export function saveSettings(settings: ScooterSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Persistir ajustes es opcional; la app sigue funcionando en memoria.
  }
}

export function loadDraft(): PlanDraft {
  const stored = safeParse<PlanDraft>(DRAFT_KEY);
  if (!stored || !Array.isArray(stored.waypoints) || stored.waypoints.length < 2) {
    return { ...DEFAULT_DRAFT, waypoints: DEFAULT_DRAFT.waypoints.map((w) => ({ ...w })) };
  }
  const waypoints = stored.waypoints.slice(0, 10).map((w, index) => ({
    id: typeof w.id === 'string' && w.id ? w.id : `wp-${index}-${Math.random().toString(36).slice(2, 7)}`,
    label: typeof w.label === 'string' ? w.label : '',
    name: typeof w.name === 'string' ? w.name : '',
    lon: typeof w.lon === 'number' ? w.lon : null,
    lat: typeof w.lat === 'number' ? w.lat : null,
  }));
  return {
    waypoints,
    roundTrip: Boolean(stored.roundTrip),
    optimizeOrder: stored.optimizeOrder !== false,
    preference: ['balanced', 'fast', 'safe', 'eco'].includes(stored.preference) ? stored.preference : 'balanced',
  };
}

export function saveDraft(draft: PlanDraft): void {
  try {
    localStorage.setItem(
      DRAFT_KEY,
      JSON.stringify({
        waypoints: draft.waypoints.map((w) => ({ id: w.id, label: w.label, name: w.name, lon: w.lon, lat: w.lat })),
        roundTrip: draft.roundTrip,
        optimizeOrder: draft.optimizeOrder,
        preference: draft.preference,
      }),
    );
  } catch {
    // Sin persistencia disponible.
  }
}

export function loadTrips(): SavedTrip[] {
  const stored = safeParse<SavedTrip[]>(TRIPS_KEY);
  if (!Array.isArray(stored)) return [];
  return stored.filter((trip) => trip && typeof trip.id === 'string' && trip.result && Array.isArray(trip.result.options));
}

export function persistTrips(trips: SavedTrip[]): boolean {
  try {
    localStorage.setItem(TRIPS_KEY, JSON.stringify(trips.slice(0, 20)));
    return true;
  } catch {
    return false;
  }
}

export interface TelemetryPrefs {
  motors: 1 | 2;
  cruiseSpeedKmh: number;
  needKm: number;
}

export const DEFAULT_TELEMETRY_PREFS: TelemetryPrefs = {
  motors: 2,
  cruiseSpeedKmh: 25,
  needKm: 10,
};

export function loadTelemetryPrefs(): TelemetryPrefs {
  const stored = safeParse<Partial<TelemetryPrefs>>(TELEMETRY_PREFS_KEY);
  const motors: 1 | 2 = Number(stored?.motors) === 1 ? 1 : 2;
  const speedRaw = clampNumber(
    stored?.cruiseSpeedKmh,
    10,
    50,
    DEFAULT_TELEMETRY_PREFS.cruiseSpeedKmh,
  );
  return {
    motors,
    cruiseSpeedKmh: Math.round(speedRaw / 5) * 5,
    needKm: clampNumber(stored?.needKm, 0, 300, DEFAULT_TELEMETRY_PREFS.needKm),
  };
}

export function saveTelemetryPrefs(prefs: TelemetryPrefs): void {
  try {
    localStorage.setItem(TELEMETRY_PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Persistir las preferencias de telemetría es opcional.
  }
}

function clampNumber(value: unknown, min: number, max: number, fallback: number): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}
