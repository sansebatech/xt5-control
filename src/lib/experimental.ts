/** Preferencias de funciones experimentales (solo se activan a mano). */

export const EXPERIMENTAL_KEY = 'xt5.experimental.v1';

export interface ExperimentalPrefs {
  /** Modo PC: servidor local experimental en el teléfono y acceso PC en la barra inferior. */
  pcMode: boolean;
}

export const DEFAULT_EXPERIMENTAL_PREFS: ExperimentalPrefs = { pcMode: false };

export function loadExperimentalPrefs(): ExperimentalPrefs {
  try {
    if (typeof localStorage === 'undefined') return { ...DEFAULT_EXPERIMENTAL_PREFS };
    const raw = localStorage.getItem(EXPERIMENTAL_KEY);
    if (!raw) return { ...DEFAULT_EXPERIMENTAL_PREFS };
    const parsed = JSON.parse(raw) as Partial<ExperimentalPrefs>;
    return { pcMode: parsed?.pcMode === true };
  } catch {
    return { ...DEFAULT_EXPERIMENTAL_PREFS };
  }
}

export function saveExperimentalPrefs(prefs: ExperimentalPrefs): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(EXPERIMENTAL_KEY, JSON.stringify({ pcMode: prefs.pcMode === true }));
  } catch {
    // ignorar
  }
}
