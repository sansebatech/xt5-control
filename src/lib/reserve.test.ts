import { describe, expect, it } from 'vitest';
import type { ScooterSettings } from '../types';
import { DEFAULT_RESERVE_PCT, clampReservePct, computeSavingsComparison, evaluateReserve, reservePctOf } from './reserve';

const base: ScooterSettings = {
  batteryPct: 85,
  speedCapKmh: 25,
  riderKg: 75,
  cargoKg: 5,
  batteryHealthPct: 100,
  useWeather: false,
};

describe('reserva mínima de batería', () => {
  it('normaliza la reserva entre 5 y 40 % con default 15 %', () => {
    expect(DEFAULT_RESERVE_PCT).toBe(15);
    expect(clampReservePct(undefined)).toBe(15);
    expect(clampReservePct(2)).toBe(5);
    expect(clampReservePct(80)).toBe(40);
    expect(clampReservePct(22.4)).toBe(22);
    expect(reservePctOf({})).toBe(15);
    expect(reservePctOf({ reservePct: 25 })).toBe(25);
  });

  it('evalúa si la batería final queda por debajo de la reserva', () => {
    const ok = evaluateReserve(30, 15);
    expect(ok.feasible).toBe(true);
    expect(ok.belowReserve).toBe(false);
    expect(ok.shortfallPct).toBe(0);

    const below = evaluateReserve(12, 15);
    expect(below.feasible).toBe(true);
    expect(below.belowReserve).toBe(true);
    expect(below.shortfallPct).toBe(3);

    const empty = evaluateReserve(-4, 20);
    expect(empty.feasible).toBe(false);
    expect(empty.belowReserve).toBe(true);
    expect(empty.shortfallPct).toBe(24);
  });

  it('compara modos y recomienda bajar velocidad si no se cumple la reserva', () => {
    // Con 85 % y 25 km/h un viaje de 40 km queda por debajo de la reserva; a 15 km/h aguanta más.
    const tight = computeSavingsComparison({
      distanceM: 40_000,
      settings: { ...base, speedCapKmh: 25 },
    });
    const m15 = tight.modes.find((m) => m.speedKmh === 15)!;
    const m25 = tight.modes.find((m) => m.speedKmh === 25)!;
    expect(m15.consumptionWhPerKm).toBeLessThan(m25.consumptionWhPerKm);
    expect(m15.rangeKm).toBeGreaterThan(m25.rangeKm);
    expect(tight.modes.map((m) => m.speedKmh)).toEqual([15, 25]);
    expect(tight.reservePct).toBe(15);
    expect(tight.recommendation).toBe('slow-down');
    expect(tight.currentSpeedCapKmh).toBe(25);
    expect(m25.endBatteryPct).toBeLessThan(15);
    expect(m15.endBatteryPct).toBeGreaterThan(m25.endBatteryPct);

    // Viaje corto con batería holgada: no hace falta bajar velocidad.
    const easy = computeSavingsComparison({ distanceM: 2000, settings: { ...base, speedCapKmh: 25 } });
    expect(easy.recommendation).toBe('ok');

    // Incluye el tope actual cuando es distinto (ej. 50 km/h).
    const fast = computeSavingsComparison({ distanceM: 3000, settings: { ...base, speedCapKmh: 50 } });
    expect(fast.modes.map((m) => m.speedKmh)).toEqual([15, 25, 50]);
    expect(fast.modes.find((m) => m.speedKmh === 50)!.consumptionWhPerKm).toBeGreaterThan(
      fast.modes.find((m) => m.speedKmh === 15)!.consumptionWhPerKm,
    );
  });
});
