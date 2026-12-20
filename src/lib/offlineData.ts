import { PlannerError } from '../types';
import {
  cacheMapPackText,
  clearPackMemoryCache,
  getActivePackIdSync,
  getPackCachedTextSync,
  getTestMetaOverride,
  listInstalledMapPacks,
  readMapPackText,
  type MapPackInfo,
} from './mapPacks';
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

/** Busca la zona offline activa o, si no hay id guardado, la primera guardada en el teléfono. */
async function resolveActivePack(): Promise<MapPackInfo> {
  const test = getTestMetaOverride();
  if (test) return test;
  let id = getActivePackIdSync();
  if (!id) {
    const installed = await listInstalledMapPacks();
    id = installed.find((p) => p.active)?.id ?? installed[0]?.id ?? '';
  }
  if (!id) {
    throw new PlannerError(
      'No hay un mapa offline guardado. Abrí Ajustes → Mapas y elegí una zona en el mapa para usar sin conexión.',
      'offline_no_pack',
    );
  }
  const raw = await readMapPackText(id, 'pack.json');
  if (raw) {
    try {
      const parsed = JSON.parse(raw) as Partial<MapPackInfo>;
      if (parsed && parsed.bbox) {
        return {
          id,
          name: parsed.name || id,
          region: parsed.region || '',
          bbox: parsed.bbox,
          version: Number(parsed.version) || 1,
          updatedAt: parsed.updatedAt || '',
          sizeBytes: Number(parsed.sizeBytes) || 0,
          attribution: parsed.attribution || '© OpenStreetMap contributors',
          routingUrl: parsed.routingUrl,
          placesUrl: parsed.placesUrl,
          notes: parsed.notes,
        };
      }
    } catch {
      // metadatos inválidos
    }
  }
  throw new PlannerError(
    'No se encontró la información del mapa offline guardado. Volvé a elegir la zona desde Ajustes → Mapas.',
    'offline_asset',
  );
}

async function loadPackResource<T>(pack: MapPackInfo, fileName: 'graph.json' | 'places.json'): Promise<T> {
  setActiveCoverage({ title: pack.name.replace(/ y alrededores$/i, '') || pack.name, bbox: pack.bbox });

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
      `No se encontró el mapa offline de ${pack.name}. Abrí Ajustes → Mapas y elegí la zona de nuevo.`,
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
  // Respaldo web (caché local o pruebas): JSON de la zona activa.
  const relative = ((fileName === 'graph.json' ? pack.routingUrl : pack.placesUrl) || `packs/${pack.id}/${fileName}`).replace(/^\//, '');
  let response: Response;
  try {
    response = await fetch(resolvePublicUrl(relative));
  } catch {
    throw new PlannerError(
      `No se encontró el mapa offline de ${pack.name}. Elegí una zona en Ajustes → Mapas o conectate a internet.`,
      'offline_asset',
    );
  }
  if (!response.ok) {
    throw new PlannerError(
      `No se encontró el mapa offline de ${pack.name}. Elegí la zona de nuevo desde Ajustes → Mapas.`,
      'offline_asset',
    );
  }
  const text = await response.text();
  cacheMapPackText(pack.id, fileName, text);
  return JSON.parse(text) as T;
}

export function loadOfflineGraph(): Promise<OfflineGraphData> {
  if (!graphPromise) {
    graphPromise = resolveActivePack()
      .then((pack) => loadPackResource<OfflineGraphData>(pack, 'graph.json'))
      .catch((error) => {
        graphPromise = null;
        throw error;
      });
  }
  return graphPromise;
}

export function loadOfflinePlaces(): Promise<OfflinePlacesData> {
  if (!placesPromise) {
    placesPromise = resolveActivePack()
      .then((pack) => loadPackResource<OfflinePlacesData>(pack, 'places.json'))
      .catch((error) => {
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

if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
  window.addEventListener('xt5-pack-change', () => resetOfflineDataCache());
}

export function offlineAssetUrl(relativePath: string): string {
  return assetUrl(relativePath);
}
