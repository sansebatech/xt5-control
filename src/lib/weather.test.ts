import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  defaultDepartureAt,
  departureIsFuture,
  fetchWeather,
  parseDateTimeLocalValue,
  sanitizeDepartureAt,
  toDateTimeLocalValue,
  wetnessFromWeather,
} from './weather';

const NOW = Date.UTC(2026, 11, 19, 12, 0, 0);

function mockFetch(payload: unknown, ok = true) {
  const fn = vi.fn().mockResolvedValue({
    ok,
    status: ok ? 200 : 503,
    json: async () => payload,
  });
  vi.stubGlobal('fetch', fn);
  return fn;
}

function hourlyPayload() {
  const times = [
    '2026-12-19T12:00',
    '2026-12-19T13:00',
    '2026-12-19T14:00',
    '2026-12-19T15:00',
    '2026-12-19T16:00',
  ];
  return {
    current: {
      temperature_2m: 24,
      wind_speed_10m: 8,
      wind_direction_10m: 90,
      precipitation: 0,
      weather_code: 1,
    },
    hourly: {
      time: times,
      temperature_2m: [24, 25, 23, 21, 20],
      wind_speed_10m: [8, 10, 14, 16, 18],
      wind_direction_10m: [90, 100, 120, 140, 160],
      precipitation: [0, 0, 2.5, 0.4, 0],
      precipitation_probability: [10, 20, 80, 45, 15],
      weather_code: [1, 2, 61, 51, 3],
    },
  };
}

describe('clima y hora de salida', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it('sin hora futura usa la condición actual con la probabilidad de la hora más cercana', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
    const fetchMock = mockFetch(hourlyPayload());
    const snap = await fetchWeather(-58.4, -34.6);
    expect(snap.temperatureC).toBe(24);
    expect(snap.windSpeedKmh).toBe(8);
    expect(snap.isForecast).toBe(false);
    expect(snap.forecastFor).toBe(NOW);
    expect(snap.precipitationProbabilityPct).toBe(10);
    const url = String(fetchMock.mock.calls[0][0]);
    expect(url).toContain('timezone=UTC');
    expect(url).toContain('forecast_days=2');
  });

  it('con salida futura toma la hora más cercana del pronóstico', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
    mockFetch(hourlyPayload());
    // Salida a las 14:20 UTC → debe elegir la franja de las 14:00 (índice 2).
    const departure = Date.UTC(2026, 11, 19, 14, 20, 0);
    const snap = await fetchWeather(-58.4, -34.6, departure);
    expect(snap.isForecast).toBe(true);
    expect(snap.forecastFor).toBe(Date.UTC(2026, 11, 19, 14, 0, 0));
    expect(snap.temperatureC).toBe(23);
    expect(snap.windSpeedKmh).toBe(14);
    expect(snap.precipitationMm).toBe(2.5);
    expect(snap.precipitationProbabilityPct).toBe(80);
    expect(snap.weatherCode).toBe(61);
  });

  it('propaga el error HTTP y valida pronóstico faltante', async () => {
    mockFetch({}, false);
    await expect(fetchWeather(-58.4, -34.6)).rejects.toThrow(/503/);

    vi.useFakeTimers();
    vi.setSystemTime(NOW);
    mockFetch({ hourly: { time: [] } });
    await expect(fetchWeather(-58.4, -34.6, Date.UTC(2026, 11, 19, 15, 0, 0))).rejects.toThrow(/pronóstico/);
  });

  it('calcula intensidad de lluvia 0–1 desde mm, probabilidad y código WMO', () => {
    expect(wetnessFromWeather({ precipitationMm: 0, precipitationProbabilityPct: 0, weatherCode: 0 })).toBe(0);
    expect(wetnessFromWeather({ precipitationMm: 0, precipitationProbabilityPct: 10, weatherCode: 2 })).toBe(0);
    expect(wetnessFromWeather({ precipitationMm: 2, precipitationProbabilityPct: 80, weatherCode: 61 })).toBe(0.63);
    expect(wetnessFromWeather({ precipitationMm: 3, precipitationProbabilityPct: 0, weatherCode: 0 })).toBe(0.75);
    expect(wetnessFromWeather({ precipitationMm: 5, precipitationProbabilityPct: 100, weatherCode: 95 })).toBe(1);
    expect(wetnessFromWeather({ precipitationMm: 0, precipitationProbabilityPct: 80, weatherCode: 95 })).toBeGreaterThan(0.5);
  });

  it('detecta salidas futuras y sanea la hora programada', () => {
    expect(departureIsFuture(null, NOW)).toBe(false);
    expect(departureIsFuture(NOW + 5 * 60_000, NOW)).toBe(false);
    expect(departureIsFuture(NOW + 60 * 60_000, NOW)).toBe(true);

    expect(sanitizeDepartureAt(NOW - 120_000, NOW)).toBeNull();
    expect(sanitizeDepartureAt(NOW + 60 * 60_000, NOW)).toBe(NOW + 60 * 60_000);
    expect(sanitizeDepartureAt(NOW + 30 * 86_400_000, NOW)).toBeNull();
    expect(sanitizeDepartureAt('mañana', NOW)).toBeNull();
    expect(defaultDepartureAt(NOW)).toBeGreaterThan(NOW);
    expect(defaultDepartureAt(NOW) % (15 * 60_000)).toBe(0);
  });

  it('convierte ida y vuelta el valor de datetime-local', () => {
    const ms = new Date(2026, 11, 19, 18, 45, 0).getTime();
    const value = toDateTimeLocalValue(ms);
    expect(value).toMatch(/^2026-12-19T18:45$/);
    expect(parseDateTimeLocalValue(value)).toBe(ms);
    expect(parseDateTimeLocalValue('')).toBeNull();
  });
});
