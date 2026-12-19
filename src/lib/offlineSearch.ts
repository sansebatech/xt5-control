import type { PlaceSuggestion } from '../types';
import { loadOfflinePlaces, type OfflinePlacesData } from './offlineData';
import { getActiveCoverage } from './offlineMode';

export interface PreparedPlace {
  name: string;
  kind: string;
  lon: number;
  lat: number;
  norm: string;
  label: string;
  shortLabel: string;
}

function haversineM(lon1: number, lat1: number, lon2: number, lat2: number): number {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function normalizeText(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function displayLabel(name: string): string {
  const clean = name.trim();
  const title = getActiveCoverage().title.trim();
  if (!title) return clean;
  if (clean.toLowerCase().endsWith(`, ${title.toLowerCase()}`) || clean.toLowerCase() === title.toLowerCase()) return clean;
  return `${clean}, ${title}`;
}

export function prepareOfflinePlaces(data: OfflinePlacesData | PreparedPlace[]): PreparedPlace[] {
  const raw = Array.isArray(data) ? data : data.places.map(([name, kind, lon, lat]) => ({ name, kind, lon, lat }));
  const out: PreparedPlace[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    const name = String(item.name || '').trim();
    if (!name || name.length < 2) continue;
    const lon = Number(item.lon);
    const lat = Number(item.lat);
    if (!Number.isFinite(lon) || !Number.isFinite(lat)) continue;
    const norm = normalizeText(name);
    if (!norm) continue;
    const kind = String(item.kind || 'lugar');
    const key = `${norm}|${kind}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({
      name,
      kind,
      lon,
      lat,
      norm,
      label: displayLabel(name),
      shortLabel: name,
    });
  }
  return out;
}

const QUERY_ALIASES: Record<string, string> = {
  av: 'avenida',
  avda: 'avenida',
  gral: 'general',
  cnel: 'coronel',
  pje: 'pasaje',
  bv: 'boulevard',
  blvd: 'boulevard',
  dr: 'doctor',
  ing: 'ingeniero',
};

function queryTokens(query: string): string[] {
  return normalizeText(query)
    .split(' ')
    .filter(Boolean)
    .map((token) => QUERY_ALIASES[token] || token);
}

export function searchOfflinePlaces(
  places: PreparedPlace[],
  query: string,
  bias: { lon: number; lat: number },
  limit = 6,
): PlaceSuggestion[] {
  const qNorm = normalizeText(query);
  if (qNorm.length < 2) return [];
  const tokens = queryTokens(query);
  const joinedQuery = tokens.join(' ');

  interface Scored {
    place: PreparedPlace;
    score: number;
    distanceM: number;
  }
  const scored: Scored[] = [];

  for (const place of places) {
    const nameNorm = place.norm;
    const words = nameNorm.split(' ');
    const joined = words.join(' ');

    let base = 0;
    if (nameNorm === joinedQuery) {
      base = 1200;
    } else if (nameNorm.startsWith(joinedQuery)) {
      base = 900 - Math.min(80, nameNorm.length - joinedQuery.length);
    } else if (words.some((word) => word.startsWith(tokens[0]))) {
      base = 700 - Math.min(100, Math.abs(nameNorm.length - joinedQuery.length));
    } else if (tokens.every((token) => words.some((word) => word.startsWith(token)))) {
      base = 620 - Math.min(100, nameNorm.length - joinedQuery.length);
    } else if (nameNorm.includes(joinedQuery)) {
      base = 500 - nameNorm.indexOf(joinedQuery);
    } else if (joined.includes(joinedQuery)) {
      base = 420;
    } else {
      continue;
    }

    // Si hay varios tokens, exigimos que todos aparezcan (aunque sea como prefijo).
    if (tokens.length > 1 && !tokens.every((token) => joined.includes(token))) continue;

    // Un poco de preferencia por calles cuando se escribe "calle ..." o "avenida ...".
    const firstToken = tokens[0] || '';
    if ((firstToken === 'calle' || firstToken === 'avenida' || firstToken === 'pasaje') && place.kind === 'street') {
      base += 30;
    }

    const distanceM = haversineM(bias.lon, bias.lat, place.lon, place.lat);
    const biasScore = Math.max(0, 60 - distanceM / 120);
    scored.push({ place, score: base + biasScore, distanceM });
  }

  scored.sort((a, b) => {
    if (Math.abs(b.score - a.score) > 1) return b.score - a.score;
    if (a.distanceM !== b.distanceM) return a.distanceM - b.distanceM;
    return a.place.name.localeCompare(b.place.name, 'es');
  });

  return scored.slice(0, limit).map(({ place }, index) => ({
    id: `offline-${index}-${place.lon.toFixed(5)}-${place.lat.toFixed(5)}`,
    label: place.label,
    shortLabel: place.shortLabel,
    lon: place.lon,
    lat: place.lat,
    kind: place.kind,
  }));
}

let indexPromise: Promise<PreparedPlace[]> | null = null;

export function getOfflineSearchIndex(): Promise<PreparedPlace[]> {
  if (!indexPromise) {
    indexPromise = loadOfflinePlaces()
      .then((data) => prepareOfflinePlaces(data))
      .catch((error) => {
        indexPromise = null;
        throw error;
      });
  }
  return indexPromise;
}

export function resetOfflineSearchIndex(): void {
  indexPromise = null;
}

export async function searchPlacesOffline(
  query: string,
  bias: { lon: number; lat: number },
  limit = 6,
): Promise<PlaceSuggestion[]> {
  const index = await getOfflineSearchIndex();
  return searchOfflinePlaces(index, query, bias, limit);
}
