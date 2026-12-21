import { describe, expect, it } from 'vitest';
import {
  DEFAULT_ORIENTATION,
  isOrientationMode,
  loadOrientation,
  normalizeOrientation,
  ORIENTATION_KEY,
  saveOrientation,
} from './orientation';

function makeStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (key: string) => (map.has(key) ? map.get(key)! : null),
    setItem: (key: string, value: string) => {
      map.set(key, value);
    },
    removeItem: (key: string) => {
      map.delete(key);
    },
  };
}

describe('orientation', () => {
  it('defaults to portrait so the app only rotates when the user chooses', () => {
    expect(DEFAULT_ORIENTATION).toBe('portrait');
    expect(loadOrientation()).toBe('portrait');
  });

  it('validates and normalizes modes', () => {
    expect(isOrientationMode('auto')).toBe(true);
    expect(isOrientationMode('landscape')).toBe(true);
    expect(isOrientationMode('portrait')).toBe(true);
    expect(isOrientationMode('sideways')).toBe(false);
    expect(normalizeOrientation('sideways')).toBe('portrait');
    expect(normalizeOrientation(null)).toBe('portrait');
  });

  it('saves and loads the selected mode', () => {
    const original = globalThis.localStorage;
    const storage = makeStorage();
    Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true });
    try {
      expect(saveOrientation('landscape')).toBe('landscape');
      expect(loadOrientation()).toBe('landscape');
      expect(storage.getItem(ORIENTATION_KEY)).toBe('"landscape"');
      saveOrientation('auto');
      expect(loadOrientation()).toBe('auto');
    } finally {
      Object.defineProperty(globalThis, 'localStorage', { value: original, configurable: true });
    }
  });
});
