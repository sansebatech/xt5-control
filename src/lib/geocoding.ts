import type { PlaceSuggestion } from '../types';
import { getActiveCoverage, isOfflineRequested } from './offlineMode';
import { searchPlacesOffline } from './offlineSearch';
import { getPreparedOfflineGraph, nearestNamedStreet } from './offlineRouting';

const PHOTON_BASE = 'https://photon.komoot.io';
const PHOTON_TIMEOUT_MS = 6500;

interface PhotonFeature {
  geometry?: { coordinates?: [number, number] };
  properties?: {
    osm_id?: number | string;
    osm_type?: string;
    osm_key?: string;
    osm_value?: string;
    name?: string;
    housenumber?: string;
    street?: string;
    locality?: string;
    district?: string;
    city?: string;
    county?: string;
    state?: string;
    country?: string;
    postcode?: string;
    type?: string;
  };
}

function clean(value: string | undefined): string {
  return (value || '').trim();
}

function featureToSuggestion(feature: PhotonFeature): PlaceSuggestion | null {
  const coords = feature.geometry?.coordinates;
  const p = feature.properties || {};
  if (!coords || !Number.isFinite(coords[0]) || !Number.isFinite(coords[1])) return null;

  const name = clean(p.name);
  const streetLine = [clean(p.street), clean(p.housenumber)].filter(Boolean).join(' ');
  const primary = name || streetLine || clean(p.locality) || clean(p.city) || clean(p.district);
  if (!primary) return null;

  const labelParts: string[] = [];
  if (name) labelParts.push(name);
  if (streetLine && streetLine.toLowerCase() !== name.toLowerCase()) labelParts.push(streetLine);
  const city = clean(p.city) || clean(p.locality);
  if (city && city.toLowerCase() !== primary.toLowerCase()) labelParts.push(city);
  let state = clean(p.state);
  if (/^autonomous city of buenos aires$/i.test(state)) state = 'CABA';
  if (state && state.toLowerCase() !== city.toLowerCase() && !(state === 'CABA' && /^buenos aires$/i.test(city))) {
    labelParts.push(state);
  }
  if (p.country && p.country !== 'Argentina') labelParts.push(p.country);

  const uniqueParts = labelParts.filter((part, index) => labelParts.indexOf(part) === index);
  const label = uniqueParts.join(', ');
  if (!label) return null;

  return {
    id: `${p.osm_type || 'p'}-${p.osm_id || `${coords[0].toFixed(5)},${coords[1].toFixed(5)}`}`,
    label,
    shortLabel: primary,
    lon: Number(coords[0].toFixed(6)),
    lat: Number(coords[1].toFixed(6)),
    kind: clean(p.osm_value) || clean(p.type) || clean(p.osm_key) || 'lugar',
  };
}

async function fetchWithTimeout(url: string, signal: AbortSignal | undefined, timeoutMs: number): Promise<Response> {
  const controller = new AbortController();
  let timedOut = false;
  const timer = globalThis.setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);
  const onExternalAbort = () => controller.abort();
  if (signal) {
    if (signal.aborted) controller.abort();
    else signal.addEventListener('abort', onExternalAbort, { once: true });
  }
  try {
    return await fetch(url, { signal: controller.signal });
  } catch (error) {
    if (timedOut && !signal?.aborted) {
      const timeoutError = new Error('Tiempo de espera agotado');
      timeoutError.name = 'TimeoutError';
      throw timeoutError;
    }
    throw error;
  } finally {
    globalThis.clearTimeout(timer);
    signal?.removeEventListener('abort', onExternalAbort);
  }
}

export function buildPhotonSearchParams(
  query: string,
  bias: { lon: number; lat: number },
): URLSearchParams {
  return new URLSearchParams({
    q: query.trim(),
    limit: '6',
    lat: String(bias.lat),
    lon: String(bias.lon),
    zoom: '16',
    location_bias_scale: '0.9',
  });
}

export async function searchPlaces(
  query: string,
  bias: { lon: number; lat: number },
  signal?: AbortSignal,
): Promise<PlaceSuggestion[]> {
  const q = query.trim();
  if (q.length < 2) return [];

  if (isOfflineRequested()) {
    return searchPlacesOffline(q, bias);
  }

  const params = buildPhotonSearchParams(q, bias);
  try {
    const response = await fetchWithTimeout(`${PHOTON_BASE}/api/?${params.toString()}`, signal, PHOTON_TIMEOUT_MS);
    if (!response.ok) throw new Error(`Búsqueda no disponible (${response.status})`);
    const data = (await response.json()) as { features?: PhotonFeature[] };
    const seen = new Set<string>();
    const results: PlaceSuggestion[] = [];
    for (const feature of data.features || []) {
      const suggestion = featureToSuggestion(feature);
      if (!suggestion) continue;
      const dedupeKey = `${suggestion.label}|${suggestion.lon.toFixed(3)}|${suggestion.lat.toFixed(3)}`;
      if (seen.has(dedupeKey)) continue;
      seen.add(dedupeKey);
      results.push(suggestion);
    }
    return results;
  } catch (error) {
    if (signal?.aborted || (error as Error)?.name === 'AbortError') throw error;
    // Sin red o Photon caído: buscamos en el índice local del pack offline activo.
    try {
      return await searchPlacesOffline(q, bias);
    } catch {
      throw error;
    }
  }
}

async function reverseOffline(lon: number, lat: number): Promise<string | null> {
  try {
    const graph = await getPreparedOfflineGraph();
    const street = nearestNamedStreet(graph, lon, lat, 400);
    if (!street) return null;
    const title = getActiveCoverage().title;
    return title ? `${street}, ${title}` : street;
  } catch {
    return null;
  }
}

export async function reverseGeocode(lon: number, lat: number, signal?: AbortSignal): Promise<string | null> {
  if (isOfflineRequested()) {
    return reverseOffline(lon, lat);
  }
  const params = new URLSearchParams({
    lon: String(lon),
    lat: String(lat),
    limit: '1',
  });
  try {
    const response = await fetchWithTimeout(`${PHOTON_BASE}/reverse?${params.toString()}`, signal, PHOTON_TIMEOUT_MS);
    if (!response.ok) throw new Error(`Geocodificación inversa no disponible (${response.status})`);
    const data = (await response.json()) as { features?: PhotonFeature[] };
    const first = (data.features || [])[0];
    if (!first) return null;
    const suggestion = featureToSuggestion(first);
    return suggestion?.label || null;
  } catch (error) {
    if (signal?.aborted || (error as Error)?.name === 'AbortError') throw error;
    return reverseOffline(lon, lat);
  }
}
