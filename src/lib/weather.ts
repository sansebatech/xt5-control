import type { WeatherSnapshot } from '../types';

interface OpenMeteoResponse {
  current?: {
    temperature_2m?: number;
    wind_speed_10m?: number;
    wind_direction_10m?: number;
    precipitation?: number;
    weather_code?: number;
  };
  hourly?: {
    time?: string[];
    temperature_2m?: number[];
    wind_speed_10m?: number[];
    wind_direction_10m?: number[];
    precipitation?: number[];
    precipitation_probability?: number[];
    weather_code?: number[];
  };
}

/** Una salida más lejana que esto se consulta como pronóstico por hora. */
const FORECAST_THRESHOLD_MS = 15 * 60 * 1000;
const MAX_FORECAST_DAYS = 16;
export const MAX_DEPARTURE_DAYS = 7;

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

/** true si la hora de salida está lo bastante lejos como para pedir pronóstico horario. */
export function departureIsFuture(whenMs: number | null | undefined, nowMs = Date.now()): boolean {
  return typeof whenMs === 'number' && Number.isFinite(whenMs) && whenMs > nowMs + FORECAST_THRESHOLD_MS;
}

/**
 * Intensidad de lluvia normalizada (0–1) a partir de mm/h, probabilidad y código
 * WMO. La usa el modelo para penalizar consumo y velocidad cuando llueve.
 */
export function wetnessFromWeather(input: {
  precipitationMm?: number;
  precipitationProbabilityPct?: number;
  weatherCode?: number;
}): number {
  const mm = Math.max(0, Number(input.precipitationMm) || 0);
  const prob = Math.min(100, Math.max(0, Number(input.precipitationProbabilityPct) || 0));
  const code = Number(input.weatherCode) || 0;
  let codeWet = 0;
  if (code >= 95) codeWet = 1;
  else if (code >= 80 && code <= 82) codeWet = 0.8;
  else if (code >= 61 && code <= 67) codeWet = 0.7;
  else if (code >= 71 && code <= 77) codeWet = 0.5;
  else if (code >= 51 && code <= 57) codeWet = 0.35;

  const amountWet = clamp01(mm / 4);
  if (codeWet === 0 && amountWet === 0) return 0;
  const confidence = 0.5 + 0.5 * (prob / 100);
  return Math.round(clamp01(Math.max(amountWet, codeWet * confidence)) * 100) / 100;
}

function parseUtcSlot(time: string): number {
  // Con timezone=utc Open-Meteo devuelve "YYYY-MM-DDTHH:MM" sin sufijo Z.
  const ms = Date.parse(/[zZ]|[+-]\d\d:?\d\d$/.test(time) ? time : `${time}Z`);
  return Number.isFinite(ms) ? ms : NaN;
}

function nearestHourIndex(times: string[], targetMs: number): number {
  let best = -1;
  let bestDiff = Infinity;
  for (let i = 0; i < times.length; i += 1) {
    const slot = parseUtcSlot(times[i]);
    if (!Number.isFinite(slot)) continue;
    const diff = Math.abs(slot - targetMs);
    if (diff < bestDiff) {
      bestDiff = diff;
      best = i;
    }
  }
  return best;
}

/**
 * Consulta Open-Meteo. Sin `whenMs` (o si la salida es inminente) usa las
 * condiciones actuales; si la salida es futura toma la hora más cercana del
 * pronóstico horario. Todo en UTC para no depender de la zona del teléfono.
 */
export async function fetchWeather(
  lon: number,
  lat: number,
  whenMs?: number | null,
  signal?: AbortSignal,
): Promise<WeatherSnapshot> {
  const now = Date.now();
  const future = departureIsFuture(whenMs, now);
  const targetMs = future && typeof whenMs === 'number' ? whenMs : now;
  const days = future
    ? Math.min(MAX_FORECAST_DAYS, Math.max(2, Math.ceil((targetMs - now) / 86_400_000) + 1))
    : 2;
  const params = new URLSearchParams({
    latitude: lat.toFixed(5),
    longitude: lon.toFixed(5),
    current: 'temperature_2m,wind_speed_10m,wind_direction_10m,precipitation,weather_code',
    hourly:
      'temperature_2m,wind_speed_10m,wind_direction_10m,precipitation,precipitation_probability,weather_code',
    wind_speed_unit: 'kmh',
    timezone: 'UTC',
    forecast_days: String(days),
  });
  const response = await fetch(`https://api.open-meteo.com/v1/forecast?${params.toString()}`, { signal });
  if (!response.ok) throw new Error(`Clima no disponible (${response.status})`);
  const data = (await response.json()) as OpenMeteoResponse;

  const hourly = data.hourly;
  const times = Array.isArray(hourly?.time) ? hourly.time : [];
  const hourIndex = nearestHourIndex(times, targetMs);
  const hourlyNumber = (list: number[] | undefined, index: number): number | null => {
    if (!Array.isArray(list) || index < 0 || index >= list.length) return null;
    const value = list[index];
    return typeof value === 'number' && Number.isFinite(value) ? value : null;
  };

  if (future) {
    const temperatureC = hourlyNumber(hourly?.temperature_2m, hourIndex);
    const windSpeedKmh = hourlyNumber(hourly?.wind_speed_10m, hourIndex);
    if (temperatureC === null || windSpeedKmh === null) {
      throw new Error('El servicio de clima no devolvió el pronóstico pedido.');
    }
    const slotMs = hourIndex >= 0 ? parseUtcSlot(times[hourIndex]) : targetMs;
    return {
      temperatureC,
      windSpeedKmh,
      windDirectionDeg: hourlyNumber(hourly?.wind_direction_10m, hourIndex) ?? 0,
      precipitationMm: hourlyNumber(hourly?.precipitation, hourIndex) ?? 0,
      precipitationProbabilityPct: hourlyNumber(hourly?.precipitation_probability, hourIndex) ?? 0,
      weatherCode: hourlyNumber(hourly?.weather_code, hourIndex) ?? 0,
      fetchedAt: now,
      forecastFor: Number.isFinite(slotMs) ? slotMs : targetMs,
      isForecast: true,
    };
  }

  const c = data.current;
  if (!c || typeof c.temperature_2m !== 'number' || typeof c.wind_speed_10m !== 'number') {
    throw new Error('El servicio de clima no devolvió datos actuales.');
  }
  const precipitationMm = typeof c.precipitation === 'number' ? c.precipitation : 0;
  return {
    temperatureC: c.temperature_2m,
    windSpeedKmh: c.wind_speed_10m,
    windDirectionDeg: typeof c.wind_direction_10m === 'number' ? c.wind_direction_10m : 0,
    precipitationMm,
    precipitationProbabilityPct: hourlyNumber(hourly?.precipitation_probability, hourIndex) ?? 0,
    weatherCode: typeof c.weather_code === 'number' ? c.weather_code : 0,
    fetchedAt: now,
    forecastFor: now,
    isForecast: false,
  };
}

/** Valor para <input type="datetime-local"> en hora local del dispositivo. */
export function toDateTimeLocalValue(ms: number): string {
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** Lee un <input type="datetime-local"> como epoch ms (o null si está vacío/ inválido). */
export function parseDateTimeLocalValue(value: string): number | null {
  if (!value) return null;
  const ms = new Date(value).getTime();
  return Number.isFinite(ms) ? ms : null;
}

/** Limita una hora de salida al rango [ahora - 1 min, ahora + 7 días]; null si no sirve. */
export function sanitizeDepartureAt(value: unknown, nowMs = Date.now()): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  if (value < nowMs - 60_000) return null;
  if (value > nowMs + MAX_DEPARTURE_DAYS * 86_400_000) return null;
  return value;
}

/** Próxima media hora redondeada hacia arriba, para el valor inicial al programar. */
export function defaultDepartureAt(nowMs = Date.now()): number {
  const step = 15 * 60_000;
  return Math.ceil((nowMs + 5 * 60_000) / step) * step;
}

export function weatherLabel(code: number): string {
  if (code === 0) return 'Despejado';
  if (code <= 2) return 'Parcialmente nublado';
  if (code === 3) return 'Nublado';
  if (code === 45 || code === 48) return 'Niebla';
  if (code >= 51 && code <= 57) return 'Llovizna';
  if (code >= 61 && code <= 67) return 'Lluvia';
  if (code >= 71 && code <= 77) return 'Nieve';
  if (code >= 80 && code <= 82) return 'Chaparrones';
  if (code >= 95) return 'Tormenta';
  return 'Variable';
}
