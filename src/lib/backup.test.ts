import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  BACKUP_APP,
  BACKUP_VERSION,
  backupFilename,
  collectBackupLocalStorage,
  createBackup,
  parseBackup,
  restoreLocalStorage,
  serializeBackup,
  validateBackup,
} from './backup';

function makeStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (key: string) => (map.has(key) ? (map.get(key) as string) : null),
    setItem: (key: string, value: string) => {
      map.set(key, String(value));
    },
    removeItem: (key: string) => {
      map.delete(key);
    },
    map,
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

describe('respaldo JSON', () => {
  it('colecta solo claves permitidas y excluye el token de sync de la PC', () => {
    storage.setItem('xt5.favorites.v1', '[]');
    storage.setItem('xt5.maintenance.v1', '[]');
    storage.setItem('xt5.pcSync', JSON.stringify({ url: 'http://x', token: 'SECRETO' }));
    storage.setItem('otra.cosa', 'x');
    const dump = collectBackupLocalStorage(storage);
    expect(dump['xt5.favorites.v1']).toBe('[]');
    expect(dump['xt5.maintenance.v1']).toBe('[]');
    expect(dump['xt5.pcSync']).toBeUndefined();
    expect(dump['otra.cosa']).toBeUndefined();
  });

  it('crea, serializa y valida un respaldo', () => {
    const now = new Date(2026, 11, 19, 10, 0, 0);
    const backup = createBackup({
      localStorageDump: { 'xt5.favorites.v1': '[{"id":"home"}]', 'xt5.pcSync': '{"token":"X"}' },
      trips: [{ id: 1, routeName: 'Plaza', track: [] }],
      lang: 'en',
      now,
    });
    expect(backup.app).toBe(BACKUP_APP);
    expect(backup.version).toBe(BACKUP_VERSION);
    expect(backup.createdAt).toBe(now.toISOString());

    const text = serializeBackup(backup);
    const parsed = parseBackup(text);
    expect(parsed.ok).toBe(true);
    expect(parsed.backup?.data.trips).toHaveLength(1);
    // Aunque el dump traiga pcSync, validar/restaurar lo elimina.
    expect(parsed.backup?.data.localStorage['xt5.pcSync']).toBeUndefined();
  });

  it('rechaza archivos inválidos y versiones futuras', () => {
    expect(parseBackup('no-json').ok).toBe(false);
    expect(validateBackup(null).ok).toBe(false);
    expect(validateBackup({ app: 'otra', version: 1, data: { localStorage: {}, trips: [] } }).ok).toBe(false);
    expect(validateBackup({ app: 'xt5-control', version: 1, data: { localStorage: [] } }).ok).toBe(false);
    const future = validateBackup({ app: 'xt5-control', version: 99, data: { localStorage: {}, trips: [] } });
    expect(future.ok).toBe(false);
    expect(future.errors.join(',')).toContain('version');
  });

  it('restaura localStorage sin tocar el token de sync y cuenta favoritos y viajes', () => {
    const backup = createBackup({
      localStorageDump: {
        'xt5.favorites.v1': JSON.stringify([{ id: 'home' }, { id: 'work' }]),
        'scootermaps.settings.v1': '{"batteryPct":90}',
      },
      trips: [{ id: 1 }, { id: 2 }],
    });
    const target = makeStorage();
    storage.setItem('xt5.pcSync', '{"url":"http://x","token":"KEEP"}');
    const result = restoreLocalStorage(backup, target);
    expect(result.restoredKeys).toBe(2);
    expect(result.favorites).toBe(2);
    expect(result.trips).toBe(2);
    expect(target.getItem('scootermaps.settings.v1')).toBe('{"batteryPct":90}');
    expect(target.getItem('xt5.pcSync')).toBeNull();
  });

  it('genera nombres de archivo válidos con fecha', () => {
    expect(backupFilename(new Date(2026, 11, 19))).toBe('xt5control-backup-20261219.json');
    expect(backupFilename(new Date(2027, 0, 2))).toBe('xt5control-backup-20270102.json');
  });
});
