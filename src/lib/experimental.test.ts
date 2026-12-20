import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EXPERIMENTAL_KEY, loadExperimentalPrefs, saveExperimentalPrefs } from './experimental';

function makeStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => (map.has(k) ? (map.get(k) as string) : null),
    setItem: (k: string, v: string) => void map.set(k, String(v)),
    removeItem: (k: string) => void map.delete(k),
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

describe('experimental prefs', () => {
  it('por defecto el modo PC está apagado', () => {
    expect(loadExperimentalPrefs()).toEqual({ pcMode: false });
  });
  it('guarda y carga el modo PC', () => {
    saveExperimentalPrefs({ pcMode: true });
    expect(loadExperimentalPrefs()).toEqual({ pcMode: true });
    expect(JSON.parse(storage.getItem(EXPERIMENTAL_KEY) as string)).toEqual({ pcMode: true });
    saveExperimentalPrefs({ pcMode: false });
    expect(loadExperimentalPrefs()).toEqual({ pcMode: false });
  });
  it('ignora valores inválidos', () => {
    storage.setItem(EXPERIMENTAL_KEY, '{"pcMode":"yes"}');
    expect(loadExperimentalPrefs()).toEqual({ pcMode: false });
  });
});
