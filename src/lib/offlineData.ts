export interface OfflineBbox {
  minLon: number;
  minLat: number;
  maxLon: number;
  maxLat: number;
}

export interface OfflineGraphData {
  version: number;
  attribution: string;
  bbox: OfflineBbox;
  roads: string[];
  names: string[];
  surfaces: string[];
  /** [id, lat, lon]; id === índice en el array. */
  nodes: Array<[number, number, number]>;
  /** [a, b, distM, roadIdx, nameIdx, surfaceIdx, oneway(-1|0|1), bikeLane, coordsIntermediasFlat] */
  edges: Array<[number, number, number, number, number, number, number, number, number[]]>;
}

export interface OfflinePlacesData {
  version: number;
  attribution: string;
  bbox: OfflineBbox;
  /** [name, kind, lon, lat] */
  places: Array<[string, string, number, number]>;
}

function assetUrl(relativePath: string): string {
  const base = (import.meta.env?.BASE_URL || '/').replace(/\/?$/, '/');
  return `${base}${relativePath.replace(/^\//, '')}`;
}

let graphPromise: Promise<OfflineGraphData> | null = null;
let placesPromise: Promise<OfflinePlacesData> | null = null;

async function fetchJson<T>(relativePath: string): Promise<T> {
  const response = await fetch(assetUrl(relativePath));
  if (!response.ok) throw new Error(`No se pudo cargar ${relativePath} (${response.status})`);
  return (await response.json()) as T;
}

export function loadOfflineGraph(): Promise<OfflineGraphData> {
  if (!graphPromise) {
    graphPromise = fetchJson<OfflineGraphData>('offline/tandil-graph.json').catch((error) => {
      graphPromise = null;
      throw error;
    });
  }
  return graphPromise;
}

export function loadOfflinePlaces(): Promise<OfflinePlacesData> {
  if (!placesPromise) {
    placesPromise = fetchJson<OfflinePlacesData>('offline/tandil-places.json').catch((error) => {
      placesPromise = null;
      throw error;
    });
  }
  return placesPromise;
}

export function resetOfflineDataCache(): void {
  graphPromise = null;
  placesPromise = null;
}

export function offlineAssetUrl(relativePath: string): string {
  return assetUrl(relativePath);
}
