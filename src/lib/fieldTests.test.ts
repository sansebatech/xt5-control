import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { NativeTripSummary } from './native';
import {
  calibrationSummary,
  loadFieldTests,
  saveFieldTests,
  tripsCalibrationCsv,
} from './fieldTests';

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

function trip(partial: Partial<NativeTripSummary>): NativeTripSummary {
  return {
    id: 1,
    routeName: 'Test',
    startedAt: 1700000000000,
    endedAt: 1700000060000,
    durationS: 60,
    movingS: 40,
    stoppedS: 20,
    distanceM: 1000,
    avgSpeedKmh: 12,
    maxSpeedKmh: 20,
    stops: 0,
    startBatteryPct: 90,
    endBatteryPct: 88,
    batteryUsedPct: 2,
    startVoltageV: 53.9,
    endVoltageV: 53.7,
    minVoltageV: 53.6,
    consumptionWhKm: 14,
    plannedDistanceM: 900,
    plannedDurationS: 50,
    plannedEndBatteryPct: 89,
    trackPoints: 30,
    ...partial,
  };
}

describe('field tests', () => {
  it('loads and saves only known checked tests', () => {
    expect(loadFieldTests()).toEqual({});
    saveFieldTests({ tripBle: true, reroute: false, offlineZone: true, unknown: true } as never);
    expect(loadFieldTests()).toEqual({ tripBle: true, offlineZone: true });
    localStorage.setItem('xt5.fieldTests.v1', '{bad');
    expect(loadFieldTests()).toEqual({});
  });

  it('computes weighted average real consumption ignoring invalid trips', () => {
    const summary = calibrationSummary([
      trip({ distanceM: 1000, consumptionWhKm: 10 }),
      trip({ distanceM: 3000, consumptionWhKm: 14 }),
      trip({ distanceM: 2000, consumptionWhKm: null }),
      trip({ distanceM: 0, consumptionWhKm: 20 }),
    ]);
    expect(summary.total).toBe(4);
    expect(summary.withConsumption).toBe(3);
    expect(summary.avgConsumptionWhKm).toBeCloseTo((10 * 1000 + 14 * 3000 + 20 * 1) / 4001, 4);
  });

  it('returns null average when there are no real trips', () => {
    expect(calibrationSummary([])).toEqual({ total: 0, withConsumption: 0, avgConsumptionWhKm: null });
  });

  it('exports a sorted CSV with escaped route names and nulls as empty cells', () => {
    const csv = tripsCalibrationCsv([
      trip({ id: 2, startedAt: 1700000100000, routeName: 'Casa, "plaza"', consumptionWhKm: null }),
      trip({ id: 1, startedAt: 1700000000000, routeName: 'Ida' }),
    ]);
    const lines = csv.trim().split('\n');
    const countCells = (line: string) => {
      let count = 1;
      let inQuotes = false;
      for (let i = 0; i < line.length; i += 1) {
        const ch = line[i];
        if (ch === '"' && line[i + 1] === '"') i += 1;
        else if (ch === '"') inQuotes = !inQuotes;
        else if (ch === ',' && !inQuotes) count += 1;
      }
      return count;
    };
    expect(lines[0]).toContain('consumption_wh_km');
    expect(lines[1]).toContain('Ida');
    expect(lines[2]).toContain('"Casa, ""plaza"""');
    expect(countCells(lines[2])).toBe(countCells(lines[0]));
  });
});
