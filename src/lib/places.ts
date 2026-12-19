import { clearHome, loadHome, saveHome, type HomeLocation } from './offlineMode';

export const FAVORITES_KEY = 'xt5.favorites.v1';

export type FavoriteKind = 'home' | 'work' | 'custom';

export interface FavoritePlace {
  id: string;
  /** Nombre corto visible en chips y listas: "Casa", "Trabajo", "Gimnasio". */
  label: string;
  /** Dirección o etiqueta larga (resultado de búsqueda o geocodificación inversa). */
  address: string;
  lon: number;
  lat: number;
  kind: FavoriteKind;
  createdAt: number;
}

export interface FavoriteInput {
  label: string;
  address?: string;
  lon: number;
  lat: number;
  kind: FavoriteKind;
}

function isFiniteCoord(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function normalizeKind(value: unknown): FavoriteKind {
  return value === 'home' || value === 'work' || value === 'custom' ? value : 'custom';
}

function newFavoriteId(): string {
  return `fav-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function normalizeFavorite(raw: unknown): FavoritePlace | null {
  if (!raw || typeof raw !== 'object') return null;
  const item = raw as Partial<FavoritePlace>;
  if (!isFiniteCoord(item.lon) || !isFiniteCoord(item.lat)) return null;
  const label = typeof item.label === 'string' && item.label.trim() ? item.label.trim() : 'Lugar';
  const address = typeof item.address === 'string' && item.address.trim() ? item.address.trim() : label;
  const kind = normalizeKind(item.kind);
  return {
    id: typeof item.id === 'string' && item.id.trim() ? item.id : newFavoriteId(),
    label: kind === 'home' && /^casa$/i.test(label) ? 'Casa' : label,
    address,
    lon: item.lon,
    lat: item.lat,
    kind,
    createdAt: typeof item.createdAt === 'number' && Number.isFinite(item.createdAt) ? item.createdAt : Date.now(),
  };
}

function uniqueHome(list: FavoritePlace[]): FavoritePlace[] {
  let seenHome = false;
  return list.map((fav) => {
    if (fav.kind !== 'home') return fav;
    if (!seenHome) {
      seenHome = true;
      return fav;
    }
    return { ...fav, kind: 'custom' as const };
  });
}

function legacyHomeToFavorite(home: HomeLocation): FavoritePlace {
  const short = home.name && home.name.trim() && home.name.trim().toLowerCase() !== 'casa' ? home.name.trim() : 'Casa';
  return {
    id: 'home',
    label: short,
    address: home.label || short,
    lon: home.lon,
    lat: home.lat,
    kind: 'home',
    createdAt: Date.now(),
  };
}

export function favoriteToHome(fav: FavoritePlace): HomeLocation {
  return {
    label: fav.address || fav.label || 'Casa',
    name: fav.label || 'Casa',
    lon: fav.lon,
    lat: fav.lat,
  };
}

export function homeToFavorite(home: HomeLocation): FavoritePlace {
  return legacyHomeToFavorite(home);
}

export function loadFavorites(): FavoritePlace[] {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(FAVORITES_KEY);
    if (raw !== null) {
      const parsed = JSON.parse(raw) as unknown;
      if (Array.isArray(parsed)) {
        const list = uniqueHome(parsed.map(normalizeFavorite).filter((item): item is FavoritePlace => item !== null));
        return list;
      }
    }
  } catch {
    // JSON roto o storage no disponible: intentamos migrar la Casa heredada.
  }
  // Migración única desde la Casa guardada por versiones anteriores (xt5.home).
  const legacy = loadHome();
  if (!legacy) return [];
  const migrated = [legacyHomeToFavorite(legacy)];
  saveFavorites(migrated);
  return migrated;
}

export function saveFavorites(list: FavoritePlace[]): boolean {
  try {
    if (typeof localStorage === 'undefined') return false;
    localStorage.setItem(FAVORITES_KEY, JSON.stringify(uniqueHome(list)));
    return true;
  } catch {
    return false;
  }
}

export function getHomeFavorite(list: FavoritePlace[]): FavoritePlace | null {
  return list.find((fav) => fav.kind === 'home') ?? null;
}

export function findFavorite(list: FavoritePlace[], id: string): FavoritePlace | null {
  return list.find((fav) => fav.id === id) ?? null;
}

export function addFavorite(list: FavoritePlace[], input: FavoriteInput): { list: FavoritePlace[]; favorite: FavoritePlace } {
  const favorite: FavoritePlace = {
    id: input.kind === 'home' ? 'home' : newFavoriteId(),
    label: input.label.trim() || (input.kind === 'home' ? 'Casa' : input.kind === 'work' ? 'Trabajo' : 'Lugar'),
    address: (input.address ?? '').trim() || input.label.trim() || 'Lugar',
    lon: input.lon,
    lat: input.lat,
    kind: input.kind,
    createdAt: Date.now(),
  };

  if (input.kind === 'home') {
    const previousHome = list.find((fav) => fav.kind === 'home');
    const next = list.filter((fav) => fav.kind !== 'home');
    // Reemplazamos la Casa existente; si había una con id propio conservamos su id.
    const home: FavoritePlace = {
      ...favorite,
      id: previousHome?.id ?? favorite.id,
      createdAt: previousHome?.createdAt ?? favorite.createdAt,
    };
    return { list: [home, ...next], favorite: home };
  }

  // Evitar duplicados exactos de trabajo personalizado con mismo nombre y coordenadas.
  const duplicate = list.find(
    (fav) =>
      fav.kind === favorite.kind &&
      fav.label.toLowerCase() === favorite.label.toLowerCase() &&
      Math.abs(fav.lon - favorite.lon) < 1e-5 &&
      Math.abs(fav.lat - favorite.lat) < 1e-5,
  );
  if (duplicate) {
    const updated: FavoritePlace = { ...duplicate, address: favorite.address, lon: favorite.lon, lat: favorite.lat };
    return { list: list.map((fav) => (fav.id === duplicate.id ? updated : fav)), favorite: updated };
  }
  return { list: [...list, favorite], favorite };
}

export function updateFavorite(
  list: FavoritePlace[],
  id: string,
  patch: Partial<Pick<FavoritePlace, 'label' | 'address' | 'kind' | 'lon' | 'lat'>>,
): FavoritePlace[] {
  const current = list.find((fav) => fav.id === id);
  if (!current) return list;
  const nextKind = patch.kind ? normalizeKind(patch.kind) : current.kind;
  const updated: FavoritePlace = {
    ...current,
    ...patch,
    kind: nextKind,
    label: (patch.label ?? current.label).trim() || current.label,
    address: (patch.address ?? current.address).trim() || current.address,
  };
  return uniqueHome(
    list.map((fav) => {
      if (fav.id === id) return updated;
      if (nextKind === 'home' && fav.kind === 'home') return { ...fav, kind: 'custom' as const };
      return fav;
    }),
  );
}

export function removeFavorite(list: FavoritePlace[], id: string): FavoritePlace[] {
  return list.filter((fav) => fav.id !== id);
}

/** Mantiene sincronizada la clave heredada xt5.home para que el código viejo siga funcionando. */
export function syncLegacyHome(list: FavoritePlace[]): void {
  const home = getHomeFavorite(list);
  if (home) saveHome(favoriteToHome(home));
  else clearHome();
}
