import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { NativeTripSummary } from './native';
import { tripsCalibrationCsv } from './fieldTests';
import {
  analyzeRangeCalibration,
  calibrateModelRange,
  clearImportedCalibrationRows,
  loadImportedCalibrationRows,
  parseCalibrationCsv,
  saveImportedCalibrationRows,
} from './rangeCalibration';

function trip(id: number, distanceM: number, whKm: number | null, startedAt = id * 1000): NativeTripSummary {
  return {
    id,
    routeName: `Viaje ${id}`,
    startedAt,
    endedAt: startedAt + 600000,
    durationS: 600,
    movingS: 500,
    stoppedS: 100,
    distanceM,
    avgSpeedKmh: 20,
    maxSpeedKmh: 35,
    stops: 1,
    startBatteryPct: 80,
    endBatteryPct: 60,
    batteryUsedPct: 20,
    startVoltageV: 48,
    endVoltageV: 46,
    minVoltageV: 44,
    consumptionWhKm: whKm,
    plannedDistanceM: 0,
    plannedDurationS: 0,
    plannedEndBatteryPct: null,
    trackPoints: 100,
  };
}

beforeEach(() => {
  const map = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => (map.has(k) ? (map.get(k) as string) : null),
    setItem: (k: string, v: string) => void map.set(k, String(v)),
    removeItem: (k: string) => void map.delete(k),
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('rangeCalibration', () => {
  it('promedia Wh/km ponderado por distancia con incertidumbre', () => {
    const trips = [trip(1, 10_000, 20), trip(2, 30_000, 28), trip(3, 5_000, null)];
    const report = analyzeRangeCalibration(trips, [], { modelWhKm: 24, modelRangeKm: 40 });
    expect(report.samples).toBe(2);
    expect(report.totalKm).toBe(40);
    expect(report.observedWhKm).toBe(26); // (10*20 + 30*28) / 40
    expect(report.minWhKm).toBe(20);
    expect(report.maxWhKm).toBe(28);
    expect(report.stdDevWhKm).toBeGreaterThan(3);
    expect(report.uncertaintyPct).toBeGreaterThan(0);
    expect(report.consumptionFactor).toBeCloseTo(26 / 24, 5);
    expect(report.rangeFactor).toBeCloseTo(24 / 26, 5);
    expect(report.equivalentRangeKm).toBeCloseTo(648 / 26, 1);
    expect(report.calibratedRangeKm).toBeCloseTo(40 * (24 / 26), 1);
    expect(report.rangeLowKm).toBeLessThan(report.calibratedRangeKm!);
    expect(report.rangeHighKm).toBeGreaterThan(report.calibratedRangeKm!);
  });

  it('sin datos no inventa valores y deja la autonomía del modelo intacta', () => {
    const report = analyzeRangeCalibration([], [], { modelWhKm: 24, modelRangeKm: 40 });
    expect(report.samples).toBe(0);
    expect(report.observedWhKm).toBeNull();
    expect(report.calibratedRangeKm).toBeNull();
    const calibrated = calibrateModelRange(40, report);
    expect(calibrated).toEqual({ rangeKm: 40, lowKm: 40, highKm: 40, calibrated: false });
  });

  it('acota el factor de corrección a 0,5–2,0', () => {
    const report = analyzeRangeCalibration([trip(1, 10_000, 100)], [], { modelWhKm: 20, modelRangeKm: 50 });
    expect(report.consumptionFactor).toBe(2);
    expect(report.rangeFactor).toBe(0.5);
    expect(report.calibratedRangeKm).toBe(25);
  });

  it('parsea el CSV de Pruebas de campo y no duplica viajes ya presentes', () => {
    const trips = [trip(1, 12_000, 22, 1_700_000_000_000), trip(2, 8_000, 26, 1_700_001_000_000)];
    const csv = tripsCalibrationCsv(trips);
    const parsed = parseCalibrationCsv(csv);
    expect(parsed).toHaveLength(2);
    expect(parsed[0]).toMatchObject({ distanceM: 12_000, consumptionWhKm: 22, startedAt: 1_700_000_000_000 });
    const merged = analyzeRangeCalibration(trips, parsed);
    expect(merged.samples).toBe(2);
    expect(merged.observedWhKm).toBeCloseTo((12 * 22 + 8 * 26) / 20, 2);

    const rowOnly = parseCalibrationCsv('distance_m,consumption_wh_km\n5000,30\n20,99\n');
    expect(rowOnly).toEqual([{ distanceM: 5000, consumptionWhKm: 30 }]);
    const withImported = analyzeRangeCalibration(trips, rowOnly);
    expect(withImported.samples).toBe(3);
  });

  it('guarda y limpia las filas CSV importadas', () => {
    expect(loadImportedCalibrationRows()).toEqual([]);
    saveImportedCalibrationRows([{ distanceM: 4000, consumptionWhKm: 25 }]);
    expect(loadImportedCalibrationRows()).toEqual([{ distanceM: 4000, consumptionWhKm: 25 }]);
    clearImportedCalibrationRows();
    expect(loadImportedCalibrationRows()).toEqual([]);
  });

  it('calibrateModelRange aplica factor y banda', () => {
    const report = analyzeRangeCalibration([trip(1, 10_000, 30), trip(2, 10_000, 30)], [], {
      modelWhKm: 24,
    });
    const res = calibrateModelRange(40, report);
    expect(res.calibrated).toBe(true);
    expect(res.rangeKm).toBeCloseTo(32, 5);
    expect(res.lowKm).toBeCloseTo(32 * (1 - Math.max(0.05, report.uncertaintyPct! / 100)), 5);
  });
});
