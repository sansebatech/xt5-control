import type { LngLatEle, PreferredPreference } from '../types';
import { PlannerError } from '../types';

const BROUTER_URL = 'https://brouter.de/brouter';

export interface PreferenceConfig {
  profile: string;
  params: Record<string, string>;
  label: string;
  hint: string;
  longHint: string;
}

export const PREFERENCE_CONFIG: Record<PreferredPreference, PreferenceConfig> = {
  balanced: {
    profile: 'trekking',
    params: { uphillcost: '140', downhillcost: '50', uphillcutoff: '1.0', downhillcutoff: '1.0' },
    label: 'Equilibrada',
    hint: 'Menos tráfico, sin vueltas',
    longHint: 'Combina calles tranquilas y ciclovías con un desvío razonable.',
  },
  fast: {
    profile: 'fastbike',
    params: { uphillcost: '80', downhillcost: '30', uphillcutoff: '1.0', downhillcutoff: '1.0' },
    label: 'Rápida',
    hint: 'Avenidas y tramos directos',
    longHint: 'Prioriza vías más directas, aunque tengan más tráfico.',
  },
  safe: {
    profile: 'safety',
    params: { uphillcost: '140', downhillcost: '50' },
    label: 'Segura',
    hint: 'Ciclovías y calles tranquilas',
    longHint: 'Evita avenidas principales y prefiere infraestructura ciclista.',
  },
  eco: {
    profile: 'trekking',
    params: { uphillcost: '500', downhillcost: '200', uphillcutoff: '0.5', downhillcutoff: '0.5' },
    label: 'Autonomía',
    hint: 'Evita pendientes que gastan batería',
    longHint: 'Puede dar una vuelta más larga para esquivar subidas y ahorrar batería.',
  },
};

export const PREFERENCE_ORDER: PreferredPreference[] = ['balanced', 'fast', 'safe', 'eco'];

export interface RawSegment {
  distanceM: number;
  wayTags: Record<string, string>;
  nodeTags: Record<string, string>;
  geometry: LngLatEle[];
  elevationEndM: number;
}

export interface RawRoute {
  segments: RawSegment[];
  geometry: LngLatEle[];
  distanceM: number;
}

function parseTagString(value: unknown): Record<string, string> {
  const tags: Record<string, string> = {};
  if (typeof value !== 'string' || !value.trim()) return tags;
  for (const token of value.trim().split(/\s+/)) {
    const eq = token.indexOf('=');
    if (eq <= 0) continue;
    tags[token.slice(0, eq)] = token.slice(eq + 1);
  }
  return tags;
}

function toCoord(raw: unknown): LngLatEle | null {
  if (!Array.isArray(raw) || raw.length < 2) return null;
  const lon = Number(raw[0]);
  const lat = Number(raw[1]);
  if (!Number.isFinite(lon) || !Number.isFinite(lat)) return null;
  const ele = raw.length > 2 && Number.isFinite(Number(raw[2])) ? Number(raw[2]) : undefined;
  return [lon, lat, ele];
}

function coordKey(lon: number, lat: number): string {
  return `${Math.round(lon * 1e6)},${Math.round(lat * 1e6)}`;
}

/** Convierte la respuesta GeoJSON de BRouter en segmentos con etiquetas OSM y geometría completa. */
export function parseBrouterFeature(feature: unknown): RawRoute {
  const f = feature as {
    geometry?: { coordinates?: unknown[] };
    properties?: { messages?: unknown[][]; 'track-length'?: string };
  };
  const coordsRaw = f?.geometry?.coordinates;
  const messages = f?.properties?.messages;
  if (!Array.isArray(coordsRaw) || coordsRaw.length < 2) {
    throw new PlannerError('El motor de rutas devolvió un trazado vacío.', 'empty_geometry');
  }
  if (!Array.isArray(messages) || messages.length < 2 || !Array.isArray(messages[0])) {
    throw new PlannerError('El motor de rutas no devolvió el detalle del recorrido.', 'missing_messages');
  }

  const geometry = coordsRaw.map(toCoord).filter((c): c is LngLatEle => Boolean(c));
  const keys = geometry.map(([lon, lat]) => coordKey(lon, lat));
  const headers = messages[0].map((h) => String(h));
  const idx = (name: string) => headers.indexOf(name);
  const iLon = idx('Longitude');
  const iLat = idx('Latitude');
  const iElev = idx('Elevation');
  const iDist = idx('Distance');
  const iWay = idx('WayTags');
  const iNode = idx('NodeTags');

  const segments: RawSegment[] = [];
  let pointer = 0;
  let lastGeoIdx = 0;
  let totalDistance = 0;

  for (let r = 1; r < messages.length; r += 1) {
    const row = messages[r];
    if (!Array.isArray(row)) continue;
    const mLon = Number(row[iLon]) / 1e6;
    const mLat = Number(row[iLat]) / 1e6;
    if (!Number.isFinite(mLon) || !Number.isFinite(mLat)) continue;

    let found = -1;
    const targetKey = coordKey(mLon, mLat);
    for (let g = pointer; g < geometry.length; g += 1) {
      if (keys[g] === targetKey) {
        found = g;
        break;
      }
    }
    if (found < 0) {
      // Si BRouter redondeó distinto, buscamos el punto más cercano hacia adelante.
      let best = pointer;
      let bestD = Infinity;
      for (let g = pointer; g < Math.min(geometry.length, pointer + 60); g += 1) {
        const d = (geometry[g][0] - mLon) ** 2 + (geometry[g][1] - mLat) ** 2;
        if (d < bestD) {
          bestD = d;
          best = g;
        }
      }
      found = best;
    }

    const startIdx = lastGeoIdx;
    const slice = geometry.slice(startIdx, found + 1);
    if (slice.length === 0) slice.push(geometry[found]);
    if (slice.length === 1 && startIdx > 0 && geometry[startIdx - 1]) slice.unshift(geometry[startIdx - 1]);

    const distanceM = Number(row[iDist]);
    const elevationEndM = Number(row[iElev]);
    if (Number.isFinite(distanceM) && distanceM > 0) totalDistance += distanceM;
    segments.push({
      distanceM: Number.isFinite(distanceM) && distanceM > 0 ? distanceM : 0,
      wayTags: parseTagString(row[iWay]),
      nodeTags: parseTagString(row[iNode]),
      geometry: slice,
      elevationEndM: Number.isFinite(elevationEndM) ? elevationEndM : (geometry[found][2] ?? 0),
    });

    lastGeoIdx = found;
    pointer = found;
  }

  if (segments.length === 0) {
    throw new PlannerError('El motor de rutas devolvió un recorrido sin tramos.', 'empty_segments');
  }

  return {
    segments,
    geometry,
    distanceM: totalDistance || Number(f?.properties?.['track-length']) || 0,
  };
}

async function fetchOnce(url: string, timeoutMs: number): Promise<Response> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { signal: controller.signal });
  } finally {
    window.clearTimeout(timer);
  }
}

export function buildBrouterUrl(
  from: { lon: number; lat: number },
  to: { lon: number; lat: number },
  preference: PreferredPreference,
  alternativeIdx: number,
): string {
  const cfg = PREFERENCE_CONFIG[preference];
  const params = new URLSearchParams();
  params.set('lonlats', `${from.lon.toFixed(6)},${from.lat.toFixed(6)}|${to.lon.toFixed(6)},${to.lat.toFixed(6)}`);
  params.set('profile', cfg.profile);
  params.set('alternativeidx', String(alternativeIdx));
  params.set('format', 'geojson');
  for (const [key, value] of Object.entries(cfg.params)) {
    params.set(`profile:${key}`, value);
  }
  return `${BROUTER_URL}?${params.toString()}`;
}

export async function fetchBrouterLeg(
  from: { lon: number; lat: number },
  to: { lon: number; lat: number },
  preference: PreferredPreference,
  alternativeIdx = 0,
): Promise<RawRoute> {
  const url = buildBrouterUrl(from, to, preference, alternativeIdx);
  let lastError: unknown = null;

  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const response = await fetchOnce(url, 22000);
      const text = await response.text();
      let data: { features?: unknown[]; error?: string } | null = null;
      try {
        data = JSON.parse(text) as { features?: unknown[]; error?: string };
      } catch {
        data = null;
      }
      if (!response.ok || !data) {
        throw new PlannerError('El servicio de rutas no respondió bien. Probá de nuevo en unos segundos.', 'brouter_http');
      }
      if (data.error) {
        throw new PlannerError(`El motor de rutas rechazó el tramo: ${data.error}`, 'brouter_rejected');
      }
      const feature = data.features?.[0];
      if (!feature) {
        throw new PlannerError('No encontramos un camino transitable para ese tramo.', 'brouter_no_route');
      }
      return parseBrouterFeature(feature);
    } catch (error) {
      lastError = error;
      if (error instanceof PlannerError && (error.code === 'brouter_rejected' || error.code === 'empty_geometry')) {
        break;
      }
      if (attempt === 0) await new Promise((resolve) => window.setTimeout(resolve, 450));
    }
  }

  if (lastError instanceof PlannerError) throw lastError;
  throw new PlannerError(
    'No pudimos conectar con el servicio de rutas. Revisá tu conexión o probá de nuevo en unos segundos.',
    'brouter_network',
  );
}
