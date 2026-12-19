import { PlannerError } from '../types';
import { FALLBACK_CATALOG, cacheMapPackText, clearPackMemoryCache, getActivePackIdSync, getCachedCatalog, getPackCachedTextSync, readMapPackText, type MapPackInfo } from './mapPacks';
import { isNativeAndroid } from './native';
import { resolvePublicUrl } from './site';
import { setActiveCoverage } from './offlineMode';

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

function findPack(id: string): MapPackInfo | undefined {
  const catalog = getCachedCatalog() ?? FALLBACK_CATALOG;
  return catalog.packs.find((pack) => pack.id === id) ?? FALLBACK_CATALOG.packs.find((pack) => pack.id === id);
}

function activePack(): MapPackInfo {
  const id = getActivePackIdSync();
  if (id) {
    const found = findPack(id);
    if (found) return found;
  }
  return (getCachedCatalog() ?? FALLBACK_CATALOG).packs[0] ?? FALLBACK_CATALOG.packs[0];
}

async function loadPackResource<T>(pack: MapPackInfo, fileName: 'graph.json' | 'places.json', urlField: 'routingUrl' | 'placesUrl'): Promise<T> {
  setActiveCoverage({ title: pack.name.replace(/ y alrededores$/i, '') || pack.name, bbox: pack.bbox });

  // 1) Pack descargado (APK nativo o caché del navegador).
  if (isNativeAndroid()) {
    const text = await readMapPackText(pack.id, fileName);
    if (text) {
      try {
        return JSON.parse(text) as T;
      } catch {
        // archivo corrupto: seguimos al error de abajo
      }
    }
    throw new PlannerError(
      `No hay un pack de mapas descargado para ${pack.name}. Abrí Ajustes → Mapas offline y descargalo (funciona sin internet después).`,
      'offline_asset',
    );
  }
  const cached = getPackCachedTextSync(pack.id, fileName);
  if (cached) {
    try {
      return JSON.parse(cached) as T;
    } catch {
      // ignorar caché corrupta
    }
  }

  // 2) Navegador sin caché: descargamos el JSON del pack (y lo guardamos para la próxima).
  const relative = (pack[urlField] || `packs/${pack.id}/${fileName}`).replace(/^\//, '');
  const url = resolvePublicUrl(relative);
  let response: Response;
  try {
    response = await fetch(url);
  } catch {
    throw new PlannerError(
      `No pudimos descargar el mapa offline de ${pack.name}. Descargá el pack desde Ajustes → Mapas offline o conectate a internet.`,
      'offline_asset',
    );
  }
  if (!response.ok) {
    throw new PlannerError(
      `No pudimos descargar el mapa offline de ${pack.name} (${response.status}). Reintentá desde Ajustes → Mapas offline.`,
      'offline_asset',
    );
  }
  const text = await response.text();
  cacheMapPackText(pack.id, fileName, text);
  return JSON.parse(text) as T;
}

export function loadOfflineGraph(): Promise<OfflineGraphData> {
  if (!graphPromise) {
    const pack = activePack();
    graphPromise = loadPackResource<OfflineGraphData>(pack, 'graph.json', 'routingUrl').catch((error) => {
      graphPromise = null;
      throw error;
    });
  }
  return graphPromise;
}

export function loadOfflinePlaces(): Promise<OfflinePlacesData> {
  if (!placesPromise) {
    const pack = activePack();
    placesPromise = loadPackResource<OfflinePlacesData>(pack, 'places.json', 'placesUrl').catch((error) => {
      placesPromise = null;
      throw error;
    });
  }
  return placesPromise;
}

export function resetOfflineDataCache(): void {
  graphPromise = null;
  placesPromise = null;
  clearPackMemoryCache();
}

export function offlineAssetUrl(relativePath: string): string {
  return assetUrl(relativePath);
}
