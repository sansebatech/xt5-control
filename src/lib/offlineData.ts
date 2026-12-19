import { PlannerError } from '../types';
import { cacheMapPackText, clearPackMemoryCache, getActivePackIdSync, getCachedCatalog, getPackCachedTextSync, listInstalledMapPacks, readMapPackText, type MapPackInfo } from './mapPacks';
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
  const catalog = getCachedCatalog();
  return catalog?.packs.find((pack) => pack.id === id);
}

/** Busca el pack activo o, si no hay id guardado, el primer pack instalado. Sin ciudades fijas. */
async function resolveActivePack(): Promise<MapPackInfo> {
  let id = getActivePackIdSync();
  if (!id) {
    const installed = await listInstalledMapPacks();
    id = installed.find((p) => p.active)?.id ?? installed[0]?.id ?? '';
  }
  if (!id) {
    throw new PlannerError(
      'No hay un pack de mapas descargado. Abrí Ajustes → Mapas offline y descargá el de tu ciudad para usar el modo sin conexión.',
      'offline_no_pack',
    );
  }
  const fromCatalog = findPack(id);
  if (fromCatalog) return fromCatalog;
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
          url: parsed.url || `packs/${id}.zip`,
          routingUrl: parsed.routingUrl || `packs/${id}/graph.json`,
          placesUrl: parsed.placesUrl || `packs/${id}/places.json`,
          metaUrl: parsed.metaUrl || `packs/${id}/meta.json`,
          notes: parsed.notes,
        };
      }
    } catch {
      // metadatos inválidos
    }
  }
  throw new PlannerError(
    'No se encontró la información del pack de mapas activo. Volvé a descargarlo desde Ajustes → Mapas offline.',
    'offline_asset',
  );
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
    graphPromise = resolveActivePack()
      .then((pack) => loadPackResource<OfflineGraphData>(pack, 'graph.json', 'routingUrl'))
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
      .then((pack) => loadPackResource<OfflinePlacesData>(pack, 'places.json', 'placesUrl'))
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
