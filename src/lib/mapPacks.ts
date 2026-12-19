import { Xt5Native, isNativeAndroid } from './native';
import { PACKS_CATALOG_URL, resolvePublicUrl } from './site';
import type { OfflineBbox } from './offlineData';

export interface MapPackInfo {
  id: string;
  name: string;
  region: string;
  country?: string;
  bbox: OfflineBbox;
  urbanBbox?: OfflineBbox;
  zooms?: [number, number];
  version: number;
  updatedAt: string;
  sizeBytes: number;
  tileCount?: number;
  graphNodes?: number;
  graphEdges?: number;
  places?: number;
  attribution: string;
  /** ZIP con tiles + graph.json + places.json + meta.json (descarga en APK). */
  url: string;
  /** JSON de ruteo para caché en navegador/web. */
  routingUrl?: string;
  placesUrl?: string;
  metaUrl?: string;
  notes?: string;
}

export interface MapPackCatalog {
  version: number;
  updatedAt: string;
  packs: MapPackInfo[];
}

export interface InstalledMapPack {
  id: string;
  version: string;
  installedAt: number;
  sizeBytes: number;
  hasGraph: boolean;
  hasTiles: boolean;
  hasPlaces: boolean;
  active: boolean;
}

export interface MapPackView extends MapPackInfo {
  installed: boolean;
  installedVersion: string | null;
  installedAt: number | null;
  installedSizeBytes: number | null;
  hasTiles: boolean;
  active: boolean;
  updateAvailable: boolean;
}

const CATALOG_CACHE_KEY = 'xt5.mapPacks.catalog.v1';
const INSTALLED_KEY = 'xt5.mapPacks.installed.v1';
const ACTIVE_KEY = 'xt5.mapPacks.active.v1';
const PACK_CACHE_PREFIX = 'xt5.packCache.';

/** Catálogo embebido vacío: los packs se consultan online y nunca vienen con mapas precargados. */
export const FALLBACK_CATALOG: MapPackCatalog = {
  version: 1,
  updatedAt: '',
  packs: [],
};

// Overrides solo para tests unitarios (no afectan la app).
let testCatalogOverride: MapPackCatalog | null = null;
let testActiveOverride: string | null = null;

export function setMapPackTestOverrides(next: { catalog: MapPackCatalog; activeId: string } | null): void {
  testCatalogOverride = next ? next.catalog : null;
  testActiveOverride = next ? next.activeId : null;
}

function readJson<T>(key: string): T | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function writeJson(key: string, value: unknown): boolean {
  try {
    if (typeof localStorage === 'undefined') return false;
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function getCachedCatalog(): MapPackCatalog | null {
  if (testCatalogOverride) return testCatalogOverride;
  return readJson<MapPackCatalog>(CATALOG_CACHE_KEY);
}

export async function fetchMapCatalog(options: { force?: boolean } = {}): Promise<MapPackCatalog> {
  if (testCatalogOverride) return testCatalogOverride;
  if (!options.force) {
    const cached = getCachedCatalog();
    if (cached && Array.isArray(cached.packs) && cached.packs.length > 0) return cached;
  }
  try {
    const res = await fetch(PACKS_CATALOG_URL, { cache: 'no-store' });
    if (res.ok) {
      const data = (await res.json()) as MapPackCatalog;
      if (data && Array.isArray(data.packs) && data.packs.length > 0) {
        writeJson(CATALOG_CACHE_KEY, data);
        return data;
      }
    }
  } catch {
    // Sin red: usamos caché local o catálogo embebido.
  }
  return getCachedCatalog() ?? FALLBACK_CATALOG;
}

function getLocalInstalled(): Record<string, Omit<InstalledMapPack, 'active'>> {
  return readJson<Record<string, Omit<InstalledMapPack, 'active'>>>(INSTALLED_KEY) ?? {};
}

function setLocalInstalled(data: Record<string, Omit<InstalledMapPack, 'active'>>): void {
  writeJson(INSTALLED_KEY, data);
}

export function getActivePackIdSync(): string {
  if (testActiveOverride !== null) return testActiveOverride;
  try {
    if (typeof localStorage === 'undefined') return '';
    return localStorage.getItem(ACTIVE_KEY) ?? '';
  } catch {
    return '';
  }
}

export function setActivePackIdLocal(id: string): void {
  try {
    if (typeof localStorage === 'undefined') return;
    if (id) localStorage.setItem(ACTIVE_KEY, id);
    else localStorage.removeItem(ACTIVE_KEY);
  } catch {
    // ignorar
  }
}

export function notifyPackChange(): void {
  try {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('xt5-pack-change'));
    }
  } catch {
    // ignorar
  }
}

export async function listInstalledMapPacks(): Promise<InstalledMapPack[]> {
  if (isNativeAndroid()) {
    try {
      const res = await Xt5Native.listMapPacks();
      if (res.activeId !== undefined) setActivePackIdLocal(res.activeId);
      return res.packs;
    } catch {
      return [];
    }
  }
  const local = getLocalInstalled();
  const active = getActivePackIdSync();
  return Object.entries(local).map(([id, info]) => ({ ...info, active: id === active }));
}

export async function getMapPackViews(options: { refresh?: boolean } = {}): Promise<{
  catalog: MapPackCatalog;
  packs: MapPackView[];
  activeId: string;
}> {
  const [catalog, installed] = await Promise.all([
    fetchMapCatalog({ force: options.refresh }),
    listInstalledMapPacks(),
  ]);
  const byId = new Map(installed.map((item) => [item.id, item]));
  const packs: MapPackView[] = catalog.packs.map((pack) => {
    const inst = byId.get(pack.id);
    const installedVersion = inst ? String(inst.version) : null;
    return {
      ...pack,
      installed: Boolean(inst),
      installedVersion,
      installedAt: inst?.installedAt ?? null,
      installedSizeBytes: inst?.sizeBytes ?? null,
      hasTiles: Boolean(inst?.hasTiles),
      active: Boolean(inst?.active),
      updateAvailable: Boolean(inst && Number(inst.version) < Number(pack.version)),
    };
  });
  // Packs instalados que ya no están en el catálogo (p.ej. sin internet): mostrarlos igual para poder borrarlos/activarlos.
  const known = new Set(catalog.packs.map((pack) => pack.id));
  for (const inst of installed) {
    if (known.has(inst.id)) continue;
    let meta: Partial<MapPackInfo> | null = null;
    const raw = await readMapPackText(inst.id, 'pack.json');
    if (raw) {
      try {
        meta = JSON.parse(raw) as Partial<MapPackInfo>;
      } catch {
        meta = null;
      }
    }
    packs.push({
      id: inst.id,
      name: meta?.name || inst.id,
      region: meta?.region || '',
      bbox: meta?.bbox || { minLon: -180, minLat: -90, maxLon: 180, maxLat: 90 },
      version: Number(inst.version) || 1,
      updatedAt: meta?.updatedAt || '',
      sizeBytes: Number(inst.sizeBytes) || 0,
      attribution: meta?.attribution || '© OpenStreetMap contributors',
      url: meta?.url || `packs/${inst.id}.zip`,
      routingUrl: meta?.routingUrl,
      placesUrl: meta?.placesUrl,
      metaUrl: meta?.metaUrl,
      notes: meta?.notes,
      installed: true,
      installedVersion: String(inst.version),
      installedAt: inst.installedAt,
      installedSizeBytes: inst.sizeBytes,
      hasTiles: inst.hasTiles,
      active: inst.active,
      updateAvailable: false,
    });
  }
  const activeId = installed.find((p) => p.active)?.id ?? getActivePackIdSync();
  return { catalog, packs, activeId };
}

export async function downloadMapPack(pack: MapPackInfo): Promise<{
  installed: boolean;
  id: string;
  sizeBytes: number;
  version: string;
}> {
  const url = resolvePublicUrl(pack.url);
  if (isNativeAndroid()) {
    const res = await Xt5Native.downloadMapPack({
      id: pack.id,
      url,
      version: String(pack.version),
      activate: true,
    });
    setActivePackIdLocal(pack.id);
    const local = getLocalInstalled();
    local[pack.id] = {
      id: pack.id,
      version: String(pack.version),
      installedAt: Date.now(),
      sizeBytes: res.sizeBytes,
      hasGraph: true,
      hasTiles: true,
      hasPlaces: true,
    };
    setLocalInstalled(local);
    notifyPackChange();
    return { installed: res.installed, id: pack.id, sizeBytes: res.sizeBytes, version: String(pack.version) };
  }

  // Navegador: guardamos grafo y lugares en localStorage para ruteo offline básico.
  // Los tiles offline completos están disponibles en el APK (protocolo nativo xt5pack://).
  const routingUrl = resolvePublicUrl(pack.routingUrl ?? `packs/${pack.id}/graph.json`);
  const placesUrl = pack.placesUrl ? resolvePublicUrl(pack.placesUrl) : null;
  const res = await fetch(routingUrl);
  if (!res.ok) throw new Error(`No se pudo descargar el pack (${res.status})`);
  const graphText = await res.text();
  let placesText: string | null = null;
  if (placesUrl) {
    try {
      const pres = await fetch(placesUrl);
      if (pres.ok) placesText = await pres.text();
    } catch {
      // opcional
    }
  }
  const storedGraph = writeJson(`${PACK_CACHE_PREFIX}${pack.id}.graph.json`, JSON.parse(graphText));
  if (!storedGraph) {
    // Si no entra en localStorage, lo dejamos en caché de memoria de la sesión.
    memoryPackCache.set(`${pack.id}:graph.json`, graphText);
  }
  if (placesText) {
    const okPlaces = writeJson(`${PACK_CACHE_PREFIX}${pack.id}.places.json`, JSON.parse(placesText));
    if (!okPlaces) memoryPackCache.set(`${pack.id}:places.json`, placesText);
  }
  const local = getLocalInstalled();
  const sizeBytes = graphText.length + (placesText?.length ?? 0);
  local[pack.id] = {
    id: pack.id,
    version: String(pack.version),
    installedAt: Date.now(),
    sizeBytes,
    hasGraph: true,
    hasTiles: false,
    hasPlaces: Boolean(placesText),
  };
  setLocalInstalled(local);
  setActivePackIdLocal(pack.id);
  notifyPackChange();
  return { installed: true, id: pack.id, sizeBytes, version: String(pack.version) };
}

const memoryPackCache = new Map<string, string>();

export async function deleteMapPack(id: string): Promise<void> {
  if (isNativeAndroid()) {
    await Xt5Native.deleteMapPack({ id });
  } else {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.removeItem(`${PACK_CACHE_PREFIX}${id}.graph.json`);
        localStorage.removeItem(`${PACK_CACHE_PREFIX}${id}.places.json`);
      }
    } catch {
      // ignorar
    }
    memoryPackCache.delete(`${id}:graph.json`);
    memoryPackCache.delete(`${id}:places.json`);
  }
  const local = getLocalInstalled();
  delete local[id];
  setLocalInstalled(local);
  if (getActivePackIdSync() === id) setActivePackIdLocal('');
  try {
    if (typeof localStorage !== 'undefined' && localStorage.getItem('xt5.mapPacks.active.v1') === null) {
      const remaining = Object.keys(local)[0];
      if (remaining) {
        setActivePackIdLocal(remaining);
        if (isNativeAndroid()) await Xt5Native.setActiveMapPack({ id: remaining }).catch(() => undefined);
      }
    }
  } catch {
    // ignorar
  }
  notifyPackChange();
}

export async function setActiveMapPack(id: string): Promise<void> {
  if (isNativeAndroid()) {
    await Xt5Native.setActiveMapPack({ id });
  }
  setActivePackIdLocal(id);
  notifyPackChange();
}

export async function readMapPackText(
  id: string,
  name: 'graph.json' | 'places.json' | 'meta.json' | 'pack.json',
): Promise<string | null> {
  if (isNativeAndroid()) {
    try {
      const res = await Xt5Native.readMapPackFile({ id, name });
      return res.content;
    } catch {
      return null;
    }
  }
  const key = `${PACK_CACHE_PREFIX}${id}.${name}`;
  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(key);
      if (raw) return raw;
    }
  } catch {
    // ignorar
  }
  const mem = memoryPackCache.get(`${id}:${name}`);
  if (mem) return mem;
  return null;
}

export function cacheMapPackText(
  id: string,
  name: 'graph.json' | 'places.json',
  text: string,
): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(`${PACK_CACHE_PREFIX}${id}.${name}`, text);
      return;
    }
  } catch {
    // fallback memoria
  }
  memoryPackCache.set(`${id}:${name}`, text);
}

export function getPackCachedTextSync(id: string, name: 'graph.json' | 'places.json'): string | null {
  try {
    if (typeof localStorage !== 'undefined') {
      const direct = localStorage.getItem(`${PACK_CACHE_PREFIX}${id}.${name}`);
      if (direct) return direct;
    }
  } catch {
    // ignorar
  }
  return memoryPackCache.get(`${id}:${name}`) ?? null;
}

export function clearPackMemoryCache(): void {
  memoryPackCache.clear();
}

export function resetMapPackCacheForTests(): void {
  testCatalogOverride = null;
  testActiveOverride = null;
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(CATALOG_CACHE_KEY);
      localStorage.removeItem(INSTALLED_KEY);
      localStorage.removeItem(ACTIVE_KEY);
    }
  } catch {
    // ignorar
  }
  memoryPackCache.clear();
}
