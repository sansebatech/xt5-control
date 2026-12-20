import { Xt5Native, isNativeAndroid } from './native';
import type { OfflineBbox } from './offlineData';

/** Metadatos de una zona offline guardada en el teléfono. */
export interface MapPackInfo {
  id: string;
  name: string;
  region: string;
  bbox: OfflineBbox;
  version: number;
  updatedAt: string;
  sizeBytes: number;
  attribution: string;
  routingUrl?: string;
  placesUrl?: string;
  notes?: string;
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

const INSTALLED_KEY = 'xt5.mapPacks.installed.v1';
const ACTIVE_KEY = 'xt5.mapPacks.active.v1';
const PACK_CACHE_PREFIX = 'xt5.packCache.';

// Overrides solo para tests unitarios (no afectan la app).
let testActiveOverride: string | null = null;
let testMetaOverride: MapPackInfo | null = null;

export function setMapPackTestOverrides(next: { meta: MapPackInfo; activeId: string } | null): void {
  testMetaOverride = next ? next.meta : null;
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

export function getTestMetaOverride(): MapPackInfo | null {
  return testMetaOverride;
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

export async function renameMapPack(id: string, name: string): Promise<string> {
  const clean = String(name || '').trim().replace(/\s+/g, ' ').slice(0, 70);
  if (!clean) throw new Error('empty_name');
  if (isNativeAndroid()) {
    const res = await Xt5Native.renameMapPack({ id, name: clean });
    notifyPackChange();
    return res.name || clean;
  }
  // En el navegador solo actualizamos la caché local del pack si existe.
  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(`${PACK_CACHE_PREFIX}${id}.pack.json`);
      if (raw) {
        const parsed = JSON.parse(raw) as Record<string, unknown>;
        parsed.name = clean;
        localStorage.setItem(`${PACK_CACHE_PREFIX}${id}.pack.json`, JSON.stringify(parsed));
      }
    }
  } catch {
    // ignorar
  }
  notifyPackChange();
  return clean;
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

const memoryPackCache = new Map<string, string>();

export function resetMapPackCacheForTests(): void {
  testActiveOverride = null;
  testMetaOverride = null;
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(INSTALLED_KEY);
      localStorage.removeItem(ACTIVE_KEY);
    }
  } catch {
    // ignorar
  }
  memoryPackCache.clear();
}
