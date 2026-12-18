import type { PlaceSuggestion } from '../types';

const PHOTON_BASE = 'https://photon.komoot.io';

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

export async function searchPlaces(
  query: string,
  bias: { lon: number; lat: number },
  signal?: AbortSignal,
): Promise<PlaceSuggestion[]> {
  const q = query.trim();
  if (q.length < 2) return [];
  const params = new URLSearchParams({
    q,
    limit: '6',
    lat: String(bias.lat),
    lon: String(bias.lon),
  });
  const response = await fetch(`${PHOTON_BASE}/api/?${params.toString()}`, { signal });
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
}

export async function reverseGeocode(lon: number, lat: number, signal?: AbortSignal): Promise<string | null> {
  const params = new URLSearchParams({
    lon: String(lon),
    lat: String(lat),
    limit: '1',
  });
  const response = await fetch(`${PHOTON_BASE}/reverse?${params.toString()}`, { signal });
  if (!response.ok) throw new Error(`Geocodificación inversa no disponible (${response.status})`);
  const data = (await response.json()) as { features?: PhotonFeature[] };
  const first = (data.features || [])[0];
  if (!first) return null;
  const suggestion = featureToSuggestion(first);
  return suggestion?.label || null;
}
