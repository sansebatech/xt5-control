import { describe, expect, it } from 'vitest';
import { USEFUL_PACK_WH, analyzeBatteryHealth, estimateTripPackHealthPct, packOcvV } from './batteryHealth';

describe('salud de la batería', () => {
  it('calcula consumo ponderado por km y autonomía equivalente sobre 648 Wh', () => {
    const report = analyzeBatteryHealth([
      {
        id: 1,
        startedAt: 1000,
        endedAt: 2000,
        distanceM: 4000,
        consumptionWhKm: 16,
        startVoltageV: 52,
        endVoltageV: 49,
        minVoltageV: 47,
        startBatteryPct: 90,
        endBatteryPct: 80,
      },
      {
        id: 2,
        startedAt: 3000,
        endedAt: 4000,
        distanceM: 1000,
        consumptionWhKm: 20,
        startVoltageV: 50,
        endVoltageV: 48,
        minVoltageV: 47,
        startBatteryPct: 60,
        endBatteryPct: 50,
      },
    ]);
    expect(report.totalTrips).toBe(2);
    expect(report.totalKm).toBeCloseTo(5, 5);
    expect(report.consumptionSamples).toBe(2);
    // (4 km × 16 + 1 km × 20) / 5 km = 16.8 Wh/km
    expect(report.avgConsumptionWhKm).toBeCloseTo(16.8, 5);
    expect(report.equivalentRangeKm).toBeCloseTo(USEFUL_PACK_WH / 16.8, 5);
    expect(report.latestWhKm).toBe(20);
    expect(report.trend.map((p) => p.id)).toEqual([1, 2]);
    expect(report.trend[0].rangeKm).toBeCloseTo(648 / 16, 1);
  });

  it('ignora viajes cortos o sin consumo y devuelve nulls si no hay datos', () => {
    const empty = analyzeBatteryHealth([]);
    expect(empty.avgConsumptionWhKm).toBeNull();
    expect(empty.equivalentRangeKm).toBeNull();
    expect(empty.packHealthPct).toBeNull();
    expect(empty.trend).toEqual([]);

    const report = analyzeBatteryHealth([
      { id: 1, distanceM: 20, consumptionWhKm: 18 },
      { id: 2, distanceM: 2000, consumptionWhKm: null },
    ]);
    expect(report.consumptionSamples).toBe(0);
    expect(report.avgConsumptionWhKm).toBeNull();
    expect(report.totalTrips).toBe(2);
  });

  it('estima salud del pack de forma conservadora según caída de voltaje', () => {
    // A 20 % la OCV esperada es 13 × (3.3 + 0.9×0.2) = 45.24 V.
    expect(packOcvV(20)).toBeCloseTo(45.24, 2);
    expect(estimateTripPackHealthPct({ endBatteryPct: 20, minVoltageV: 44 })).toBe(100);
    const sagging = estimateTripPackHealthPct({ endBatteryPct: 20, minVoltageV: 40 });
    expect(sagging).not.toBeNull();
    expect(sagging!).toBeLessThan(100);
    expect(sagging!).toBeGreaterThanOrEqual(50);
    expect(estimateTripPackHealthPct({ endBatteryPct: 20, minVoltageV: null })).toBeNull();
    expect(estimateTripPackHealthPct({ startBatteryPct: 80, batteryUsedPct: 50, minVoltageV: 42 })).not.toBeNull();

    const report = analyzeBatteryHealth([
      { id: 1, distanceM: 3000, endedAt: 10, endBatteryPct: 20, minVoltageV: 42 },
      { id: 2, distanceM: 1000, endedAt: 20, endBatteryPct: 20, minVoltageV: 45.2 },
    ]);
    expect(report.healthSamples).toBe(2);
    expect(report.packHealthPct).not.toBeNull();
    expect(report.packHealthPct!).toBeGreaterThanOrEqual(50);
    expect(report.packHealthPct!).toBeLessThanOrEqual(100);
  });
});
