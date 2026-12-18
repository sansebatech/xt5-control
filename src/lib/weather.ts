import type { WeatherSnapshot } from '../types';

interface OpenMeteoResponse {
  current?: {
    temperature_2m?: number;
    wind_speed_10m?: number;
    wind_direction_10m?: number;
    precipitation?: number;
    weather_code?: number;
  };
}

export async function fetchWeather(lon: number, lat: number, signal?: AbortSignal): Promise<WeatherSnapshot> {
  const params = new URLSearchParams({
    latitude: lat.toFixed(5),
    longitude: lon.toFixed(5),
    current: 'temperature_2m,wind_speed_10m,wind_direction_10m,precipitation,weather_code',
    wind_speed_unit: 'kmh',
    timezone: 'auto',
  });
  const response = await fetch(`https://api.open-meteo.com/v1/forecast?${params.toString()}`, { signal });
  if (!response.ok) throw new Error(`Clima no disponible (${response.status})`);
  const data = (await response.json()) as OpenMeteoResponse;
  const c = data.current;
  if (!c || typeof c.temperature_2m !== 'number' || typeof c.wind_speed_10m !== 'number') {
    throw new Error('El servicio de clima no devolvió datos actuales.');
  }
  return {
    temperatureC: c.temperature_2m,
    windSpeedKmh: c.wind_speed_10m,
    windDirectionDeg: typeof c.wind_direction_10m === 'number' ? c.wind_direction_10m : 0,
    precipitationMm: typeof c.precipitation === 'number' ? c.precipitation : 0,
    weatherCode: typeof c.weather_code === 'number' ? c.weather_code : 0,
    fetchedAt: Date.now(),
  };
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
