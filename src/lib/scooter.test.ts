import { describe, expect, it } from 'vitest';
import type { RawRoute, RawSegment } from './brouter';
import { buildRouteOption } from './scooter';
import type { ScooterSettings, WeatherUsed } from '../types';

const baseSettings: ScooterSettings = {
  batteryPct: 85,
  speedCapKmh: 25,
  riderKg: 75,
  cargoKg: 5,
  batteryHealthPct: 100,
  useWeather: true,
};

const stillWeather: WeatherUsed = { temperatureC: 20, windSpeedKmh: 0, windDirectionDeg: 0, source: 'assumed' };

function makeRoute(
  specs: Array<{ dist: number; highway: string; surface?: string; node?: string; riseM?: number }>,
  startLon = -58.4,
  startLat = -34.6,
  startElev = 20,
): RawRoute {
  let lon = startLon;
  let ele = startElev;
  const segments: RawSegment[] = [];
  const geometry: [number, number, number][] = [[lon, startLat, ele]];
  for (const spec of specs) {
    ele += spec.riseM ?? 0;
    lon += 0.001;
    segments.push({
      distanceM: spec.dist,
      wayTags: { highway: spec.highway, surface: spec.surface ?? 'asphalt' },
      nodeTags: spec.node ? Object.fromEntries(spec.node.split(' ').map((t) => t.split('='))) : {},
      geometry: [[lon - 0.001, startLat, ele - (spec.riseM ?? 0)], [lon, startLat, ele]],
      elevationEndM: ele,
    });
    geometry.push([lon, startLat, ele]);
  }
  return { segments, geometry, distanceM: specs.reduce((s, x) => s + x.dist, 0) };
}

const meta = [{ fromMarkerId: 'm-start', toMarkerId: 'm-end', fromName: 'Inicio', toName: 'Fin' }];

describe('modelo del Vortex XT5', () => {
  it('a 25 km/h por asfalto plano ronda los 47 km de autonomía con batería llena', () => {
    const route = makeRoute([{ dist: 1000, highway: 'residential' }]);
    const option = buildRouteOption({
      rawRoutes: [route],
      legMetas: meta,
      preference: 'balanced',
      alternativeIdx: 0,
      settings: { ...baseSettings, batteryPct: 100 },
      weather: stillWeather,
    });
    expect(option.avgMovingSpeedKmh).toBeCloseTo(25, 0);
    expect(option.timeS).toBeCloseTo(144, 0);
    const rangeKm = 1000 / option.energyWh / 1000 * option.usableWh;
    expect(rangeKm).toBeGreaterThan(44);
    expect(rangeKm).toBeLessThan(51);
    expect(option.batteryEndPct).toBeCloseTo(97.9, 0);
  });

  it('respeta el tope de velocidad y en ciclovía aprovecha los 50 km/h', () => {
    const residential = makeRoute([{ dist: 1000, highway: 'residential' }]);
    const cycleway = makeRoute([{ dist: 1000, highway: 'cycleway' }]);
    const at25 = buildRouteOption({
      rawRoutes: [residential],
      legMetas: meta,
      preference: 'balanced',
      alternativeIdx: 0,
      settings: { ...baseSettings, speedCapKmh: 25 },
      weather: stillWeather,
    });
    const turbo = buildRouteOption({
      rawRoutes: [residential],
      legMetas: meta,
      preference: 'balanced',
      alternativeIdx: 0,
      settings: { ...baseSettings, speedCapKmh: 50 },
      weather: stillWeather,
    });
    const turboCycleway = buildRouteOption({
      rawRoutes: [cycleway],
      legMetas: meta,
      preference: 'balanced',
      alternativeIdx: 0,
      settings: { ...baseSettings, speedCapKmh: 50 },
      weather: stillWeather,
    });
    expect(at25.maxSpeedKmh).toBeCloseTo(25, 0);
    expect(turbo.maxSpeedKmh).toBeCloseTo(30, 0);
    expect(turboCycleway.maxSpeedKmh).toBeCloseTo(50, 0);
    expect(turbo.energyWh).toBeGreaterThan(at25.energyWh);
  });

  it('una subida fuerte reduce la velocidad y gasta más batería', () => {
    const flat = makeRoute([{ dist: 600, highway: 'cycleway' }]);
    const uphill = makeRoute([{ dist: 600, highway: 'cycleway', riseM: 60 }]);
    const opts = { legMetas: meta, preference: 'balanced' as const, alternativeIdx: 0, settings: { ...baseSettings, speedCapKmh: 50 }, weather: stillWeather };
    const flatOption = buildRouteOption({ ...opts, rawRoutes: [flat] });
    const uphillOption = buildRouteOption({ ...opts, rawRoutes: [uphill] });
    expect(uphillOption.maxSpeedKmh).toBeLessThan(flatOption.maxSpeedKmh);
    expect(uphillOption.energyWh).toBeGreaterThan(flatOption.energyWh * 1.5);
    expect(uphillOption.maxSlopePct).toBeGreaterThan(8);
    expect(uphillOption.timeS).toBeGreaterThan(flatOption.timeS);
  });

  it('suma demora y energía de arranque en semáforos', () => {
    const without = makeRoute([{ dist: 500, highway: 'residential' }]);
    const withSignal = makeRoute([{ dist: 500, highway: 'residential', node: 'highway=traffic_signals' }]);
    const opts = { legMetas: meta, preference: 'balanced' as const, alternativeIdx: 0, settings: baseSettings, weather: stillWeather };
    const a = buildRouteOption({ ...opts, rawRoutes: [without] });
    const b = buildRouteOption({ ...opts, rawRoutes: [withSignal] });
    expect(b.timeS - a.timeS).toBeCloseTo(12, 0);
    expect(b.energyWh).toBeGreaterThan(a.energyWh);
    expect(b.signalCount).toBe(1);
  });

  it('no cobra dos esperas por el semáforo y el cruce de la misma esquina', () => {
    const single = makeRoute([{ dist: 500, highway: 'residential', node: 'highway=traffic_signals' }]);
    const duplicated = makeRoute([
      { dist: 480, highway: 'residential', node: 'highway=traffic_signals' },
      { dist: 20, highway: 'residential', node: 'highway=crossing crossing=traffic_signals' },
    ]);
    const opts = { legMetas: meta, preference: 'balanced' as const, alternativeIdx: 0, settings: baseSettings, weather: stillWeather };
    const a = buildRouteOption({ ...opts, rawRoutes: [single] });
    const b = buildRouteOption({ ...opts, rawRoutes: [duplicated] });
    expect(b.signalCount).toBe(1);
    expect(b.delayS).toBeCloseTo(12, 0);
    expect(Math.abs(b.timeS - a.timeS)).toBeLessThan(3);
  });

  it('con batería insuficiente marca error y calcula la carga necesaria', () => {
    const route = makeRoute([{ dist: 20000, highway: 'cycleway' }]);
    const option = buildRouteOption({
      rawRoutes: [route],
      legMetas: meta,
      preference: 'balanced',
      alternativeIdx: 0,
      settings: { ...baseSettings, batteryPct: 25, speedCapKmh: 50 },
      weather: stillWeather,
    });
    expect(option.feasible).toBe(false);
    expect(option.batteryEndPct).toBeLessThan(0);
    expect(option.chargeNeededWh).toBeGreaterThan(0);
    expect(option.chargeMinutes).toBeGreaterThan(0);
    expect(option.warnings.some((w) => w.id === 'battery-insufficient' && w.severity === 'error')).toBe(true);
  });

  it('el frío reduce la capacidad útil y aumenta el consumo', () => {
    const route = makeRoute([{ dist: 2000, highway: 'residential' }]);
    const opts = { rawRoutes: [route], legMetas: meta, preference: 'balanced' as const, alternativeIdx: 0, settings: baseSettings };
    const warm = buildRouteOption({ ...opts, weather: stillWeather });
    const cold = buildRouteOption({ ...opts, weather: { temperatureC: 2, windSpeedKmh: 0, windDirectionDeg: 0, source: 'live' } });
    expect(cold.usableWh).toBeLessThan(warm.usableWh);
    expect(cold.energyWh).toBeGreaterThan(warm.energyWh);
    expect(cold.batteryUsedPct).toBeGreaterThan(warm.batteryUsedPct);
  });

  it('acumula batería entre paradas y arma grupos de tramos', () => {
    const leg1 = makeRoute([{ dist: 500, highway: 'residential' }, { dist: 300, highway: 'cycleway' }]);
    const leg2 = makeRoute([{ dist: 400, highway: 'primary', surface: 'cobblestone' }], -58.39, -34.6, 20);
    const legs = [
      { fromMarkerId: 'm-start', toMarkerId: 'm-1', fromName: 'A', toName: 'Parada 1' },
      { fromMarkerId: 'm-1', toMarkerId: 'm-end', fromName: 'Parada 1', toName: 'B' },
    ];
    const option = buildRouteOption({
      rawRoutes: [leg1, leg2],
      legMetas: legs,
      preference: 'balanced',
      alternativeIdx: 0,
      settings: baseSettings,
      weather: stillWeather,
    });
    expect(option.legs).toHaveLength(2);
    expect(option.legs[0].groups).toHaveLength(2);
    expect(option.legs[1].batteryStartPct).toBeCloseTo(option.legs[0].batteryEndPct, 5);
    expect(option.legs[1].batteryEndPct).toBeCloseTo(option.batteryEndPct, 5);
    expect(option.roughShare).toBeGreaterThan(0.3);
    expect(option.warnings.some((w) => w.id === 'rough-surface')).toBe(true);
  });

  it('con lluvia sube el consumo, baja la velocidad y agrega el aviso de lluvia', () => {
    const route = makeRoute([{ dist: 2000, highway: 'residential' }]);
    const opts = {
      legMetas: meta,
      preference: 'balanced' as const,
      alternativeIdx: 0,
      settings: baseSettings,
      rawRoutes: [route],
    };
    const dry = buildRouteOption({ ...opts, weather: stillWeather });
    const wet = buildRouteOption({
      ...opts,
      weather: {
        temperatureC: 20,
        windSpeedKmh: 0,
        windDirectionDeg: 0,
        source: 'forecast',
        precipitationMm: 3,
        precipitationProbabilityPct: 85,
        wetness: 0.8,
        forecastFor: Date.now() + 3_600_000,
      },
    });
    expect(wet.energyWh).toBeGreaterThan(dry.energyWh * 1.05);
    expect(wet.avgMovingSpeedKmh).toBeLessThan(dry.avgMovingSpeedKmh);
    expect(wet.timeS).toBeGreaterThan(dry.timeS);
    expect(wet.warnings.some((w) => w.id === 'rain')).toBe(true);
    expect(dry.warnings.some((w) => w.id === 'rain')).toBe(false);
  });
});
