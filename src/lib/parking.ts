/**
 * Modo estacionamiento: guarda la ubicación exacta donde quedó el scooter
 * (lat, lon, precisión GPS y hora) en localStorage `xt5.parking.v1`.
 * No usa backend: todo queda en el teléfono.
 */

export const PARKING_KEY = 'xt5.parking.v1';
export const PARKING_PREFS_KEY = 'xt5.parkingPrefs.v1';

export interface ParkingState {
  lat: number;
  lon: number;
  /** Precisión horizontal informada por el GPS, en metros. */
  accuracyM: number;
  /** Epoch ms del momento en que se estacionó. */
  savedAt: number;
  name?: string;
  address?: string;
  /** Batería del scooter al estacionar (0–100), si había lectura. */
  batteryPct?: number | null;
}

export interface ParkingPrefs {
  /** Armar la vigilancia experimental automáticamente al guardar el estacionamiento. */
  armWatch: boolean;
}

export const DEFAULT_PARKING_PREFS: ParkingPrefs = { armWatch: false };

/** Batería por debajo de la cual conviene avisar al estacionar. */
export const PARKING_LOW_BATTERY_PCT = 20;

export type ParkingInput = Omit<ParkingState, 'savedAt'> & { savedAt?: number };

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function validCoord(lat: unknown, lon: unknown): boolean {
  return (
    typeof lat === 'number' &&
    typeof lon === 'number' &&
    Number.isFinite(lat) &&
    Number.isFinite(lon) &&
    lat >= -90 &&
    lat <= 90 &&
    lon >= -180 &&
    lon <= 180 &&
    !(lat === 0 && lon === 0)
  );
}

export function normalizeParking(raw: unknown): ParkingState | null {
  if (!raw || typeof raw !== 'object') return null;
  const item = raw as Partial<ParkingState>;
  if (!validCoord(item.lat, item.lon)) return null;
  const savedAt = Number(item.savedAt);
  if (!Number.isFinite(savedAt) || savedAt <= 0) return null;
  const accuracyRaw = Number(item.accuracyM);
  const accuracyM = Number.isFinite(accuracyRaw) && accuracyRaw >= 0 ? Math.round(accuracyRaw * 10) / 10 : 0;
  const name = typeof item.name === 'string' ? item.name.trim().slice(0, 80) : '';
  const address = typeof item.address === 'string' ? item.address.trim().slice(0, 160) : '';
  const batteryRaw = item.batteryPct;
  const batteryPct =
    typeof batteryRaw === 'number' && Number.isFinite(batteryRaw) ? clamp(Math.round(batteryRaw), 0, 100) : null;
  const out: ParkingState = {
    lat: Math.round((item.lat as number) * 1e6) / 1e6,
    lon: Math.round((item.lon as number) * 1e6) / 1e6,
    accuracyM,
    savedAt,
  };
  if (name) out.name = name;
  if (address) out.address = address;
  if (batteryPct !== null) out.batteryPct = batteryPct;
  return out;
}

export function loadParking(): ParkingState | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(PARKING_KEY);
    if (!raw) return null;
    return normalizeParking(JSON.parse(raw) as unknown);
  } catch {
    return null;
  }
}

export function saveParking(input: ParkingInput): ParkingState | null {
  const normalized = normalizeParking({ ...input, savedAt: input.savedAt ?? Date.now() });
  if (!normalized) return null;
  try {
    if (typeof localStorage === 'undefined') return normalized;
    localStorage.setItem(PARKING_KEY, JSON.stringify(normalized));
  } catch {
    // Sin almacenamiento: igual devolvemos el estado para uso en memoria.
  }
  return normalized;
}

export function clearParking(): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.removeItem(PARKING_KEY);
  } catch {
    // ignorar
  }
}

export function loadParkingPrefs(): ParkingPrefs {
  try {
    if (typeof localStorage === 'undefined') return { ...DEFAULT_PARKING_PREFS };
    const raw = localStorage.getItem(PARKING_PREFS_KEY);
    if (!raw) return { ...DEFAULT_PARKING_PREFS };
    const parsed = JSON.parse(raw) as Partial<ParkingPrefs>;
    return { armWatch: parsed?.armWatch === true };
  } catch {
    return { ...DEFAULT_PARKING_PREFS };
  }
}

export function saveParkingPrefs(prefs: ParkingPrefs): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(PARKING_PREFS_KEY, JSON.stringify({ armWatch: prefs.armWatch === true }));
  } catch {
    // ignorar
  }
}

/** Minutos transcurridos desde que se guardó (nunca negativo). */
export function parkingAgeMinutes(savedAt: number, now: number = Date.now()): number {
  if (!Number.isFinite(savedAt) || !Number.isFinite(now)) return 0;
  return Math.max(0, Math.floor((now - savedAt) / 60000));
}

/** Texto de tiempo transcurrido: "recién", "hace 5 min", "hace 2 h 10 min". */
export function formatParkingElapsed(
  savedAt: number,
  now: number = Date.now(),
  lang: 'es' | 'en' = 'es',
): string {
  const diffMs = Math.max(0, now - savedAt);
  const mins = Math.floor(diffMs / 60000);
  const hours = Math.floor(mins / 60);
  const days = Math.floor(hours / 24);
  const restMin = mins % 60;
  if (lang === 'en') {
    if (mins < 1) return 'just now';
    if (hours < 1) return `${mins} min ago`;
    const hourPart = restMin > 0 ? `${hours} h ${restMin} min` : `${hours} h`;
    if (days >= 1) {
      const restH = hours % 24;
      return restH > 0 ? `${days} d ${restH} h ago` : `${days} d ago`;
    }
    return `${hourPart} ago`;
  }
  if (mins < 1) return 'recién';
  if (hours < 1) return `hace ${mins} min`;
  if (days >= 1) {
    const restH = hours % 24;
    return restH > 0 ? `hace ${days} d ${restH} h` : `hace ${days} d`;
  }
  return restMin > 0 ? `hace ${hours} h ${restMin} min` : `hace ${hours} h`;
}

export function formatParkingCoords(lat: number, lon: number): string {
  return `${lat.toFixed(5)}, ${lon.toFixed(5)}`;
}

/** Enlace para ver el punto en el mapa (Geo URI en APK, Google Maps en web). */
export function parkingMapUrl(parking: Pick<ParkingState, 'lat' | 'lon'>): string {
  return `https://www.google.com/maps/search/?api=1&query=${parking.lat},${parking.lon}`;
}

/** Enlace de "Cómo llegar" desde la ubicación actual hasta el scooter. */
export function parkingDirectionsUrl(parking: Pick<ParkingState, 'lat' | 'lon'>): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${parking.lat},${parking.lon}&travelmode=two-wheeler`;
}

/** URI nativa de Android para abrir la ubicación en cualquier app de mapas. */
export function parkingGeoUri(parking: Pick<ParkingState, 'lat' | 'lon' | 'name'>): string {
  const label = encodeURIComponent(parking.name || 'Scooter estacionado');
  return `geo:${parking.lat},${parking.lon}?q=${parking.lat},${parking.lon}(${label})`;
}

export function isParkingBatteryLow(parking: Pick<ParkingState, 'batteryPct'> | null | undefined): boolean {
  return Boolean(
    parking &&
      typeof parking.batteryPct === 'number' &&
      parking.batteryPct > 0 &&
      parking.batteryPct <= PARKING_LOW_BATTERY_PCT,
  );
}

export interface ParkingWatchStart {
  lang: 'es' | 'en';
  notifyUnlock: boolean;
  notifyDisconnect: boolean;
  notifyVoltage: boolean;
  notifyRssi: boolean;
  disconnectDelayS: number;
  voltageDropV: number;
  rssiThresholdDbm: number;
}

/**
 * Opciones para armar la vigilancia experimental al estacionar. Devuelve null
 * si el usuario no la pidió: nunca se activa sola sin preferencia explícita.
 */
export function parkingWatchOptions(
  prefs: ParkingPrefs,
  watch: Omit<ParkingWatchStart, 'lang'>,
  lang: 'es' | 'en',
): ParkingWatchStart | null {
  if (!prefs.armWatch) return null;
  return {
    lang,
    notifyUnlock: watch.notifyUnlock,
    notifyDisconnect: watch.notifyDisconnect,
    notifyVoltage: watch.notifyVoltage,
    notifyRssi: watch.notifyRssi,
    disconnectDelayS: watch.disconnectDelayS,
    voltageDropV: watch.voltageDropV,
    rssiThresholdDbm: watch.rssiThresholdDbm,
  };
}
