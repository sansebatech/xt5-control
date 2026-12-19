import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PlanResult, RouteOption, RouteSegment } from '../types';
import {
  ACTIVE_PLAN_KEY,
  buildActivePlan,
  clearActivePlan,
  computeStopEtas,
  estimateEtaRemaining,
  estimateStopArrivalsFromTrack,
  formatEtaClock,
  loadActivePlan,
  saveActivePlan,
  stopArrivalStatus,
  type ActivePlan,
} from './eta';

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

function makeResultAndOption(): { result: PlanResult; option: RouteOption } {
  const seg = (id: number, legIndex: number, startM: number, endM: number, geometry: RouteSegment['geometry']): RouteSegment => ({
    id,
    legIndex,
    startM,
    endM,
    distanceM: endM - startM,
    timeS: endM - startM > 0 ? (endM - startM) / 5 : 0,
    movingTimeS: 0,
    delayS: 0,
    energyWh: 0,
    speedKmh: 18,
    slopePct: 0,
    road: 'residential',
    surface: 'asphalt',
    infra: 'quiet',
    band: 'slow',
    label: 'Calle residencial',
    geometry,
    signals: 0,
    flags: [],
  });
  const option = {
    id: 'balanced-0',
    preference: 'balanced',
    alternativeIdx: 0,
    badge: 'Recomendada',
    isRecommended: true,
    feasible: true,
    geometry: [
      [-59.14, -37.32],
      [-59.139, -37.32],
      [-59.138, -37.32],
      [-59.137, -37.32],
    ],
    segments: [
      seg(0, 0, 0, 1000, [
        [-59.14, -37.32],
        [-59.139, -37.32],
      ]),
      seg(1, 1, 1000, 3000, [
        [-59.139, -37.32],
        [-59.138, -37.32],
        [-59.137, -37.32],
      ]),
    ],
    legs: [
      { index: 0, fromMarkerId: 'm-start', toMarkerId: 'm-1', fromName: 'Plaza', toName: 'Lago', distanceM: 1000, timeS: 200, energyWh: 20, batteryStartPct: 90, batteryEndPct: 88, startM: 0, endM: 1000, groups: [] },
      { index: 1, fromMarkerId: 'm-1', toMarkerId: 'm-end', fromName: 'Lago', toName: 'Parque', distanceM: 2000, timeS: 400, energyWh: 40, batteryStartPct: 88, batteryEndPct: 84, startM: 1000, endM: 3000, groups: [] },
    ],
    profile: [],
    terrain: [],
    distanceM: 3000,
    timeS: 600,
    movingTimeS: 600,
    delayS: 0,
    avgSpeedKmh: 18,
    avgMovingSpeedKmh: 18,
    maxSpeedKmh: 20,
    elevationGainM: 0,
    elevationLossM: 0,
    maxSlopePct: 0,
    minSlopePct: 0,
    energyWh: 60,
    batteryStartPct: 90,
    batteryEndPct: 84,
    batteryUsedPct: 6,
    usableWh: 648,
    chargeNeededWh: 0,
    chargeMinutes: 0,
    bikeInfraShare: 0,
    quietShare: 1,
    avenueShare: 0,
    roughShare: 0,
    signalCount: 0,
    totalStops: 0,
    warnings: [],
  } satisfies RouteOption;
  const result = {
    id: 'plan-1',
    createdAt: 1,
    title: 'Plaza a Parque',
    plan: { waypoints: [], roundTrip: false, optimizeOrder: false, preference: 'balanced' },
    settings: { batteryPct: 90, speedCapKmh: 25, riderKg: 75, cargoKg: 5, batteryHealthPct: 100, useWeather: false },
    weather: null,
    weatherUsed: { temperatureC: 20, windSpeedKmh: 0, windDirectionDeg: 0, source: 'assumed' },
    options: [option],
    selectedOptionId: option.id,
    markers: [
      { id: 'm-start', text: 'A', name: 'Plaza', lon: -59.14, lat: -37.32, kind: 'start' },
      { id: 'm-1', text: '1', name: 'Lago', lon: -59.139, lat: -37.32, kind: 'stop' },
      { id: 'm-end', text: 'B', name: 'Parque', lon: -59.137, lat: -37.32, kind: 'end' },
    ],
    optimization: { applied: false, reordered: false, savedSeconds: 0, method: null },
    finalOrderIds: [],
  } satisfies PlanResult;
  return { result, option };
}

describe('plan activo y ETA de paradas', () => {
  it('arma las paradas con distancia acumulada y nombres de marcadores', () => {
    const { result, option } = makeResultAndOption();
    const plan = buildActivePlan(result, option, 1000);
    expect(plan.routeName).toBe('Plaza a Parque');
    expect(plan.plannedDistanceM).toBe(3000);
    expect(plan.stops).toEqual([
      { name: 'Lago', atM: 1000, kind: 'stop' },
      { name: 'Parque', atM: 3000, kind: 'end' },
    ]);
  });

  it('persiste y recupera el plan activo', () => {
    const { result, option } = makeResultAndOption();
    const plan = buildActivePlan(result, option, 1000);
    expect(saveActivePlan(plan)).toBe(true);
    expect(JSON.parse(storage.getItem(ACTIVE_PLAN_KEY) as string).routeName).toBe('Plaza a Parque');
    expect(loadActivePlan()).toEqual(plan);
    clearActivePlan();
    expect(loadActivePlan()).toBeNull();
  });

  it('usa la velocidad reciente (> 2 km/h) primero y recalcula al cambiar', () => {
    // 1800 m a 18 km/h (5 m/s) = 360 s.
    const a = estimateEtaRemaining({ remainingM: 1800, speedKmh: 10, recentAvgSpeedKmh: 18, avgSpeedKmh: 12 });
    expect(a.source).toBe('recent');
    expect(a.speedUsedKmh).toBe(18);
    expect(a.etaS).toBeCloseTo(360, 5);

    // Si la velocidad reciente sube a 36 km/h la ETA baja a la mitad.
    const b = estimateEtaRemaining({ remainingM: 1800, speedKmh: 36, recentAvgSpeedKmh: 36, avgSpeedKmh: 12 });
    expect(b.source).toBe('recent');
    expect(b.etaS).toBeCloseTo(180, 5);

    // recentAvg <= 2 → usa velocidad actual si está moviendo.
    const c = estimateEtaRemaining({ remainingM: 1000, speedKmh: 12, recentAvgSpeedKmh: 1.5, avgSpeedKmh: 10 });
    expect(c.source).toBe('current');
    expect(c.etaS).toBeCloseTo(300, 5);

    // Detenido y sin recentAvg (> 2) → null para conservar la última ETA conocida.
    const stopped = estimateEtaRemaining({ remainingM: 1000, speedKmh: 0, recentAvgSpeedKmh: 1, avgSpeedKmh: 10 });
    expect(stopped.etaS).toBeNull();
    expect(stopped.source).toBe('none');

    // Sin velocidad actual disponible, usa el promedio como respaldo.
    const noSpeed = estimateEtaRemaining({ remainingM: 1000, speedKmh: Number.NaN, recentAvgSpeedKmh: 0, avgSpeedKmh: 10 });
    expect(noSpeed.source).toBe('avg');
    expect(noSpeed.etaS).toBeCloseTo(360, 5);

    // Llegada.
    expect(estimateEtaRemaining({ remainingM: 0, speedKmh: 10 }).etaS).toBe(0);
  });

  it('calcula ETA por parada, conserva la última cuando se detiene y marca pasada', () => {
    const plan: ActivePlan = {
      planId: 'p',
      routeName: 'Ruta',
      startedAt: 1,
      plannedDistanceM: 3000,
      plannedDurationS: 600,
      plannedEndBatteryPct: 80,
      stops: [
        { name: 'Lago', atM: 1000, kind: 'stop' },
        { name: 'Parque', atM: 3000, kind: 'end' },
      ],
    };
    const now = 10_000;
    const live = computeStopEtas(plan, 400, { speedKmh: 18, recentAvgSpeedKmh: 18 }, now);
    // Lago: faltan 600 m a 5 m/s → 120 s.
    expect(live.stops[0].remainingM).toBe(600);
    expect(live.stops[0].etaS).toBeCloseTo(120, 5);
    expect(live.stops[0].status).toBe('far');
    // Parque: faltan 2600 m a 5 m/s → 520 s.
    expect(live.stops[1].etaS).toBeCloseTo(520, 5);
    expect(live.stops[1].etaAtMs).toBeCloseTo(now + 520_000, 5);

    // Detenido sin recentAvg: mantiene la última ETA conocida.
    const stopped = computeStopEtas(plan, 400, { speedKmh: 0, recentAvgSpeedKmh: 0, avgSpeedKmh: 0 }, now + 5000, live.etaAtMs);
    expect(stopped.stops[0].source).toBe('kept');
    expect(stopped.stops[0].etaAtMs).toBeCloseTo(now + 120_000, 5);
    expect(stopped.stops[1].etaAtMs).toBeCloseTo(now + 520_000, 5);

    // Pasada la parada intermedia.
    const passed = computeStopEtas(plan, 1200, { speedKmh: 18, recentAvgSpeedKmh: 18 }, now);
    expect(passed.stops[0].status).toBe('passed');
    expect(passed.stops[1].remainingM).toBe(1800);

    // Cerca y llegada.
    expect(stopArrivalStatus(150)).toBe('near');
    expect(stopArrivalStatus(20)).toBe('arrived');
    expect(stopArrivalStatus(300)).toBe('far');
    expect(stopArrivalStatus(-120)).toBe('passed');
    expect(computeStopEtas(plan, 980, { speedKmh: 10 }, now).stops[0].status).toBe('arrived');
  });

  it('formatea la hora de llegada HH:MM', () => {
    const date = new Date(2026, 11, 19, 9, 5, 0);
    expect(formatEtaClock(date.getTime())).toBe('09:05');
    const late = new Date(2026, 11, 19, 23, 59, 0);
    expect(formatEtaClock(late.getTime())).toBe('23:59');
  });

  it('estima horas reales de paso desde el track para el resumen', () => {
    const stops = [
      { name: 'Lago', atM: 1000, kind: 'stop' as const },
      { name: 'Parque', atM: 3000, kind: 'end' as const },
    ];
    // ~0.001° de longitud a lat -37.32 ≈ 88 m por paso; 12 pasos ≈ 1056 m.
    const track = Array.from({ length: 40 }, (_, i) => ({
      t: i * 10,
      lat: -37.32,
      lon: -59.14 + i * 0.001,
    }));
    const arrivals = estimateStopArrivalsFromTrack(track, stops, 1_000_000);
    // 1000 m se alcanzan en el índice 12 (1056 m) → t = 120 s.
    expect(arrivals[0].passS).toBe(120);
    expect(arrivals[0].passAtMs).toBe(1_000_000 + 120_000);
    expect(arrivals[1].passS).toBe(390);
    expect(arrivals[1].passAtMs).toBe(1_000_000 + 390_000);

    const empty = estimateStopArrivalsFromTrack([], stops, 1_000_000);
    expect(empty.every((a) => a.passS === null)).toBe(true);
  });
});
