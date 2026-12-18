import { describe, expect, it } from 'vitest';
import { XT5_SPECS } from './scooter';
import { estimateCruiseRange, maxSustainableSpeedKmh, motorPeakPowerW } from './range';

const BASE_MASS = XT5_SPECS.scooterMassKg + 75 + 5; // 112 kg

describe('estimador rápido de autonomía', () => {
  it('coincide con la calibración de referencia a 25 km/h y 50 km/h', () => {
    const at25 = estimateCruiseRange({
      speedKmh: 25,
      motors: 2,
      totalMassKg: BASE_MASS,
      batteryPct: 100,
      batteryHealthPct: 100,
    });
    expect(at25.effectiveSpeedKmh).toBe(25);
    expect(at25.limitedByMotor).toBe(false);
    expect(at25.consumptionWhPerKm).toBeGreaterThan(13.2);
    expect(at25.consumptionWhPerKm).toBeLessThan(14.2);
    // La ficha declara 45-50 km de autonomía y el modelo da ≈ 47 km.
    expect(at25.rangeKm).toBeGreaterThan(46);
    expect(at25.rangeKm).toBeLessThan(49);
    expect(at25.durationS).toBeGreaterThan(1.7 * 3600);
    expect(at25.durationS).toBeLessThan(2.1 * 3600);

    const at50 = estimateCruiseRange({
      speedKmh: 50,
      motors: 2,
      totalMassKg: BASE_MASS,
      batteryPct: 100,
      batteryHealthPct: 100,
    });
    expect(at50.effectiveSpeedKmh).toBe(50);
    expect(at50.limitedByMotor).toBe(false);
    expect(at50.rangeKm).toBeGreaterThan(19);
    expect(at50.rangeKm).toBeLessThan(22);
    expect(at50.consumptionWhPerKm).toBeGreaterThan(29);
  });

  it('usa 800 W por motor y limita la velocidad sostenible con un solo motor', () => {
    expect(motorPeakPowerW(1)).toBe(800);
    expect(motorPeakPowerW(2)).toBe(1600);

    const singleMax = maxSustainableSpeedKmh(1, BASE_MASS);
    const dualMax = maxSustainableSpeedKmh(2, BASE_MASS);
    expect(singleMax).toBeGreaterThan(30);
    expect(singleMax).toBeLessThan(42);
    expect(dualMax).toBe(50);

    const singleAt50 = estimateCruiseRange({
      speedKmh: 50,
      motors: 1,
      totalMassKg: BASE_MASS,
      batteryPct: 100,
      batteryHealthPct: 100,
    });
    expect(singleAt50.limitedByMotor).toBe(true);
    expect(singleAt50.effectiveSpeedKmh).toBeCloseTo(singleMax, 5);
    expect(singleAt50.rangeKm).toBeGreaterThan(25);
  });

  it('a velocidad de crucero no limitada, 1 o 2 motores rinden igual', () => {
    const dual = estimateCruiseRange({
      speedKmh: 25,
      motors: 2,
      totalMassKg: BASE_MASS,
      batteryPct: 87,
      batteryHealthPct: 100,
    });
    const single = estimateCruiseRange({
      speedKmh: 25,
      motors: 1,
      totalMassKg: BASE_MASS,
      batteryPct: 87,
      batteryHealthPct: 100,
    });
    expect(single.limitedByMotor).toBe(false);
    expect(single.rangeKm).toBeCloseTo(dual.rangeKm, 5);
  });

  it('con más peso o frío la autonomía baja', () => {
    const base = estimateCruiseRange({
      speedKmh: 25,
      motors: 2,
      totalMassKg: BASE_MASS,
      batteryPct: 87,
      batteryHealthPct: 100,
    });
    const heavy = estimateCruiseRange({
      speedKmh: 25,
      motors: 2,
      totalMassKg: XT5_SPECS.scooterMassKg + 120 + 30,
      batteryPct: 87,
      batteryHealthPct: 100,
    });
    const cold = estimateCruiseRange({
      speedKmh: 25,
      motors: 2,
      totalMassKg: BASE_MASS,
      batteryPct: 87,
      batteryHealthPct: 100,
      temperatureC: 0,
    });
    const degraded = estimateCruiseRange({
      speedKmh: 25,
      motors: 2,
      totalMassKg: BASE_MASS,
      batteryPct: 87,
      batteryHealthPct: 80,
    });
    expect(heavy.rangeKm).toBeLessThan(base.rangeKm);
    expect(cold.rangeKm).toBeLessThan(base.rangeKm);
    expect(degraded.rangeKm).toBeCloseTo(base.rangeKm * 0.8, 5);
  });

  it('calcula la batería restante proporcionalmente al porcentaje', () => {
    const full = estimateCruiseRange({
      speedKmh: 25,
      motors: 2,
      totalMassKg: BASE_MASS,
      batteryPct: 100,
      batteryHealthPct: 100,
    });
    const half = estimateCruiseRange({
      speedKmh: 25,
      motors: 2,
      totalMassKg: BASE_MASS,
      batteryPct: 50,
      batteryHealthPct: 100,
    });
    expect(half.rangeKm).toBeCloseTo(full.rangeKm / 2, 5);
    expect(full.usableWh).toBeCloseTo(XT5_SPECS.nominalWh * 0.9, 5);
  });
});
