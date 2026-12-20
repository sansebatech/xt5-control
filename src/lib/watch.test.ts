import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_WATCH_PREFS, WATCH_EVENT_KEYS, loadWatchPrefs, saveWatchPrefs } from './watch';

const store = new Map<string, string>();

beforeEach(() => {
  store.clear();
  (globalThis as unknown as { localStorage: Storage }).localStorage = {
    getItem: (key: string) => (store.has(key) ? store.get(key)! : null),
    setItem: (key: string, value: string) => {
      store.set(key, String(value));
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
    clear: () => store.clear(),
    key: (index: number) => Array.from(store.keys())[index] ?? null,
    get length() {
      return store.size;
    },
  } as Storage;
});

afterEach(() => {
  delete (globalThis as unknown as { localStorage?: Storage }).localStorage;
});

describe('watch prefs', () => {
  it('has sensible defaults', () => {
    expect(DEFAULT_WATCH_PREFS).toEqual({
      notifyUnlock: true,
      notifyDisconnect: true,
      notifyVoltage: true,
      notifyRssi: false,
    });
  });

  it('loads defaults when storage is empty or broken', () => {
    expect(loadWatchPrefs()).toEqual(DEFAULT_WATCH_PREFS);
    localStorage.setItem('xt5.watchPrefs.v1', '{broken');
    expect(loadWatchPrefs()).toEqual(DEFAULT_WATCH_PREFS);
  });

  it('saves and normalizes preferences', () => {
    saveWatchPrefs({ notifyUnlock: false, notifyDisconnect: true, notifyVoltage: false, notifyRssi: true });
    expect(loadWatchPrefs()).toEqual({
      notifyUnlock: false,
      notifyDisconnect: true,
      notifyVoltage: false,
      notifyRssi: true,
    });
  });

  it('maps every event type to a translation key', () => {
    for (const type of ['unlocked', 'disconnected', 'voltage', 'rssi', 'test']) {
      expect(WATCH_EVENT_KEYS[type]).toMatch(/^watch\.event/);
    }
  });
});
