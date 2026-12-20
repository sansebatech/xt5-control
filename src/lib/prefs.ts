export const VOICE_ENABLED_KEY = 'xt5.voiceEnabled';
export const VIBRATE_TURNS_KEY = 'xt5.vibrateTurns';
export const VOICE_UNAVAILABLE_KEY = 'xt5.voiceUnavailable';
export const LAST_ERRORS_KEY = 'xt5.lastErrors.v1';
export const LAST_ODOMETER_KEY = 'xt5.lastOdometer.v2';
const LEGACY_LAST_ODOMETER_KEY = 'xt5.lastOdometer';

export interface StoredError {
  at: number;
  context: string;
  message: string;
}

function readFlag(key: string, fallback: boolean): boolean {
  try {
    if (typeof localStorage === 'undefined') return fallback;
    const raw = localStorage.getItem(key);
    if (raw === null) return fallback;
    return raw !== '0' && raw !== 'false';
  } catch {
    return fallback;
  }
}

function writeFlag(key: string, value: boolean): boolean {
  try {
    if (typeof localStorage === 'undefined') return false;
    localStorage.setItem(key, value ? '1' : '0');
    return true;
  } catch {
    return false;
  }
}

export function loadVoiceEnabled(): boolean {
  return readFlag(VOICE_ENABLED_KEY, true);
}
export function setVoiceEnabled(value: boolean): boolean {
  return writeFlag(VOICE_ENABLED_KEY, value);
}

export function loadVibrateTurns(): boolean {
  return readFlag(VIBRATE_TURNS_KEY, true);
}
export function setVibrateTurns(value: boolean): boolean {
  return writeFlag(VIBRATE_TURNS_KEY, value);
}

/** Marca que el motor TTS no respondió al iniciar un viaje con voz activada. */
export function loadVoiceUnavailable(): boolean {
  return readFlag(VOICE_UNAVAILABLE_KEY, false);
}
export function setVoiceUnavailable(value: boolean): boolean {
  return writeFlag(VOICE_UNAVAILABLE_KEY, value);
}

function sanitizeErrorText(text: string): string {
  return String(text || '')
    .replace(/(token|code|código|codigo)\s*[=:]\s*\S+/gi, '$1=***')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 240);
}

export function loadStoredErrors(): StoredError[] {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(LAST_ERRORS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is StoredError => Boolean(item) && typeof (item as StoredError).message === 'string')
      .map((item) => ({
        at: typeof item.at === 'number' ? item.at : 0,
        context: typeof item.context === 'string' ? item.context : 'app',
        message: sanitizeErrorText(item.message),
      }))
      .slice(-6);
  } catch {
    return [];
  }
}

/** Guarda el último error (sync/conexión/app) para el informe de diagnóstico. */
export function recordAppError(context: string, message: unknown): void {
  const text = sanitizeErrorText(message instanceof Error ? message.message : String(message ?? ''));
  if (!text) return;
  try {
    if (typeof localStorage === 'undefined') return;
    const list = loadStoredErrors();
    const next: StoredError[] = [...list, { at: Date.now(), context: context.slice(0, 40), message: text }].slice(-6);
    localStorage.setItem(LAST_ERRORS_KEY, JSON.stringify(next));
  } catch {
    // ignorar
  }
}

export function clearStoredErrors(): void {
  try {
    if (typeof localStorage !== 'undefined') localStorage.removeItem(LAST_ERRORS_KEY);
  } catch {
    // ignorar
  }
}

export function loadLastOdometerKm(): number | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    // La clave vieja pudo quedar con el odómetro de la demo (42 km): se descarta.
    try {
      localStorage.removeItem(LEGACY_LAST_ODOMETER_KEY);
    } catch {
      // ignorar
    }
    const raw = localStorage.getItem(LAST_ODOMETER_KEY);
    if (raw === null) return null;
    const value = Number(raw);
    return Number.isFinite(value) && value >= 0 ? value : null;
  } catch {
    return null;
  }
}

export function saveLastOdometerKm(km: number): void {
  if (!Number.isFinite(km) || km < 0) return;
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(LEGACY_LAST_ODOMETER_KEY);
      localStorage.setItem(LAST_ODOMETER_KEY, String(km));
    }
  } catch {
    // ignorar
  }
}
