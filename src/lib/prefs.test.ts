import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LAST_ODOMETER_KEY, loadLastOdometerKm, saveLastOdometerKm } from './prefs';
import { BACKUP_STORAGE_KEYS } from './backup';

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

describe('último odómetro real', () => {
  it('descarta el odómetro viejo que pudo quedar de la demo (42 km)', () => {
    storage.setItem('xt5.lastOdometer', '42');
    expect(loadLastOdometerKm()).toBeNull();
    expect(storage.getItem('xt5.lastOdometer')).toBeNull();
    expect(storage.getItem(LAST_ODOMETER_KEY)).toBeNull();
  });

  it('guarda y recupera el odómetro real en la clave nueva', () => {
    saveLastOdometerKm(123.4);
    expect(storage.getItem(LAST_ODOMETER_KEY)).toBe('123.4');
    expect(loadLastOdometerKm()).toBe(123.4);
    expect(BACKUP_STORAGE_KEYS).toContain(LAST_ODOMETER_KEY);
    expect(BACKUP_STORAGE_KEYS).not.toContain('xt5.lastOdometer');
  });
});
