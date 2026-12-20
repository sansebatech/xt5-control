import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  MAINTENANCE_KEY,
  addMaintenanceEntry,
  computeMaintenanceReminders,
  loadMaintenanceEntries,
  removeMaintenanceEntry,
  saveMaintenanceEntries,
} from './maintenance';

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

describe('mantenimiento', () => {
  it('valida y agrega servicios, persiste y elimina', () => {
    expect(addMaintenanceEntry([], { title: '  ', type: 'general', odometerKm: 10 })).toEqual({ error: 'title' });
    expect(addMaintenanceEntry([], { title: 'Cambio', type: 'brakes', odometerKm: -1 })).toEqual({ error: 'km' });

    const added = addMaintenanceEntry([], {
      title: 'Inflado de cubiertas',
      type: 'tires',
      odometerKm: 50,
      date: '2026-12-01',
      note: '28 psi',
    });
    expect('entries' in added).toBe(true);
    if (!('entries' in added)) return;
    expect(added.entry.type).toBe('tires');
    expect(added.entry.odometerKm).toBe(50);
    expect(saveMaintenanceEntries(added.entries)).toBe(true);
    expect(JSON.parse(storage.getItem(MAINTENANCE_KEY) as string)).toHaveLength(1);
    expect(loadMaintenanceEntries()).toHaveLength(1);

    const second = addMaintenanceEntry(added.entries, { title: 'Pastillas', type: 'brakes', odometerKm: 120 });
    if (!('entries' in second)) throw new Error('no agregó');
    expect(second.entries[0].odometerKm).toBe(120);
    expect(second.entries).toHaveLength(2);

    const removed = removeMaintenanceEntry(second.entries, added.entry.id);
    expect(removed).toHaveLength(1);
  });

  it('calcula recordatorios por km: ok, cerca y vencido', () => {
    const entries = [
      { id: 'a', title: 'Cubiertas', type: 'tires' as const, odometerKm: 100, date: '2026-12-01', note: '' },
    ];
    const atOk = computeMaintenanceReminders(entries, 120);
    const tires = atOk.find((r) => r.type === 'tires')!;
    // 100 + 150 = 250; a los 120 km faltan 130.
    expect(tires.dueAtKm).toBe(250);
    expect(tires.remainingKm).toBe(130);
    expect(tires.status).toBe('ok');

    const soon = computeMaintenanceReminders(entries, 235).find((r) => r.type === 'tires')!;
    expect(soon.remainingKm).toBe(15);
    expect(soon.status).toBe('soon');

    const overdue = computeMaintenanceReminders(entries, 260).find((r) => r.type === 'tires')!;
    expect(overdue.remainingKm).toBe(-10);
    expect(overdue.status).toBe('overdue');

    // Frenos sin registro: no hay historial, aunque la referencia base sea 300 km.
    const brakes = computeMaintenanceReminders(entries, 260).find((r) => r.type === 'brakes')!;
    expect(brakes.hasEntry).toBe(false);
    expect(brakes.dueAtKm).toBe(300);
    expect(brakes.remainingKm).toBe(40);
    expect(brakes.status).toBe('ok');
    expect(tires.hasEntry).toBe(true);
  });

  it('tolera almacenamiento con basura', () => {
    storage.setItem(MAINTENANCE_KEY, 'no-json');
    expect(loadMaintenanceEntries()).toEqual([]);
    storage.setItem(MAINTENANCE_KEY, JSON.stringify([{ title: '' }, { title: 'Ok', type: 'raro', odometerKm: '12' }]));
    const loaded = loadMaintenanceEntries();
    expect(loaded).toHaveLength(1);
    expect(loaded[0].type).toBe('general');
    expect(loaded[0].odometerKm).toBe(12);
  });
});
