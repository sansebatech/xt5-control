/** Preferencia de orientación de pantalla elegida por el usuario en la app. */

export type OrientationMode = 'portrait' | 'landscape' | 'auto';

export const ORIENTATION_MODES: readonly OrientationMode[] = ['portrait', 'landscape', 'auto'];

export const ORIENTATION_KEY = 'xt5.orientation.v1';

/** Por defecto la app queda vertical: el usuario decide si quiere girar o no. */
export const DEFAULT_ORIENTATION: OrientationMode = 'portrait';

export function isOrientationMode(value: unknown): value is OrientationMode {
  return value === 'portrait' || value === 'landscape' || value === 'auto';
}

export function normalizeOrientation(value: unknown): OrientationMode {
  return isOrientationMode(value) ? value : DEFAULT_ORIENTATION;
}

export function loadOrientation(): OrientationMode {
  try {
    const raw = localStorage.getItem(ORIENTATION_KEY);
    if (!raw) return DEFAULT_ORIENTATION;
    try {
      return normalizeOrientation(JSON.parse(raw));
    } catch {
      return normalizeOrientation(raw);
    }
  } catch {
    return DEFAULT_ORIENTATION;
  }
}

export function saveOrientation(mode: OrientationMode): OrientationMode {
  const next = normalizeOrientation(mode);
  try {
    localStorage.setItem(ORIENTATION_KEY, JSON.stringify(next));
  } catch {
    // ignorar
  }
  return next;
}
