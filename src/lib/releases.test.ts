import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  APP_RELEASES,
  SEEN_VERSION_KEY,
  getAppRelease,
  getReleaseChanges,
  loadSeenVersion,
  releaseChangesFromNotes,
  saveSeenVersion,
  shouldShowWhatsNew,
} from './releases';

function makeStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (key: string) => (map.has(key) ? (map.get(key) as string) : null),
    setItem: (key: string, value: string) => void map.set(key, String(value)),
    removeItem: (key: string) => void map.delete(key),
  };
}

let storage: ReturnType<typeof makeStorage>;

beforeEach(() => {
  storage = makeStorage();
  vi.stubGlobal('localStorage', storage);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('releases / what’s new', () => {
  it('tiene fichas ES y EN completas para cada versión', () => {
    expect(APP_RELEASES.length).toBeGreaterThanOrEqual(10);
    for (const release of APP_RELEASES) {
      expect(release.es.title.trim().length).toBeGreaterThan(0);
      expect(release.en.title.trim().length).toBeGreaterThan(0);
      expect(release.es.changes.length).toBeGreaterThan(0);
      expect(release.en.changes.length).toBe(release.es.changes.length);
    }
  });

  it('encuentra versiones con o sin prefijo v', () => {
    expect(getAppRelease('v1.1.7')?.version).toBe('1.1.7');
    expect(getAppRelease('1.1.5')?.version).toBe('1.1.5');
    expect(getAppRelease('9.9.9')).toBeNull();
    expect(getReleaseChanges('1.1.8', 'es').join(' ')).toContain('Icono');
    expect(getReleaseChanges('1.1.8', 'en').join(' ')).toContain('icon');
  });

  it('convierte notas del manifiesto en lista cuando no hay ficha local', () => {
    const list = releaseChangesFromNotes('Nuevo icono; Modo estacionamiento. Ajustes varios.');
    expect(list.length).toBeGreaterThanOrEqual(2);
    expect(releaseChangesFromNotes('')).toEqual([]);
    expect(releaseChangesFromNotes(null)).toEqual([]);
  });

  it('muestra novedades si la versión vista es distinta y guarda la nueva', () => {
    expect(shouldShowWhatsNew(null, '1.1.9')).toBe(true);
    expect(shouldShowWhatsNew('1.1.8', '1.1.9')).toBe(true);
    expect(shouldShowWhatsNew('v1.1.9', '1.1.9')).toBe(false);
    expect(loadSeenVersion()).toBeNull();
    saveSeenVersion('1.1.9');
    expect(loadSeenVersion()).toBe('1.1.9');
    expect(storage.getItem(SEEN_VERSION_KEY)).toBe('1.1.9');
    expect(shouldShowWhatsNew(loadSeenVersion(), '1.1.9')).toBe(false);
  });
});
