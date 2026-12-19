import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  FAVORITES_KEY,
  addFavorite,
  favoriteToHome,
  getHomeFavorite,
  loadFavorites,
  removeFavorite,
  saveFavorites,
  syncLegacyHome,
  updateFavorite,
} from './places';
import { HOME_STORAGE_KEY, loadHome } from './offlineMode';

function makeStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (key: string) => (map.has(key) ? (map.get(key) as string) : null),
    setItem: (key: string, value: string) => {
      map.set(key, String(value));
    },
    removeItem: (key: string) => {
      map.delete(key);
    },
    clear: () => map.clear(),
  };
}

let storage: ReturnType<typeof makeStorage>;

beforeEach(() => {
  storage = makeStorage();
  vi.stubGlobal('localStorage', storage);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('lugares frecuentes', () => {
  it('migra la Casa vieja (xt5.home) sin perderla', () => {
    storage.setItem(
      HOME_STORAGE_KEY,
      JSON.stringify({ label: 'Casa · Av. España 123, Tandil', name: 'Casa', lon: -59.13, lat: -37.32 }),
    );
    const favorites = loadFavorites();
    expect(favorites).toHaveLength(1);
    expect(favorites[0].kind).toBe('home');
    expect(favorites[0].label).toBe('Casa');
    expect(favorites[0].address).toBe('Casa · Av. España 123, Tandil');
    expect(favorites[0].lon).toBe(-59.13);
    expect(JSON.parse(storage.getItem(FAVORITES_KEY) as string)).toHaveLength(1);
  });

  it('sin Casa vieja arranca vacío', () => {
    expect(loadFavorites()).toEqual([]);
  });

  it('agrega, reemplaza Casa, renombra y elimina', () => {
    let list = loadFavorites();
    ({ list } = addFavorite(list, { label: 'Casa', address: 'Calle A 100, Tandil', lon: -59.14, lat: -37.32, kind: 'home' }));
    ({ list } = addFavorite(list, { label: 'Trabajo', address: 'Av. B 500, Tandil', lon: -59.13, lat: -37.33, kind: 'work' }));
    ({ list } = addFavorite(list, { label: 'Gym', lon: -59.135, lat: -37.325, kind: 'custom' }));
    expect(list).toHaveLength(3);
    expect(getHomeFavorite(list)?.label).toBe('Casa');

    // Reemplazar Casa no duplica ni pierde otras paradas.
    const replaced = addFavorite(list, { label: 'Casa', address: 'Calle C 200, Tandil', lon: -59.12, lat: -37.31, kind: 'home' });
    list = replaced.list;
    expect(list).toHaveLength(3);
    expect(getHomeFavorite(list)?.address).toBe('Calle C 200, Tandil');
    expect(replaced.favorite.id).toBe('home');

    const work = list.find((fav) => fav.kind === 'work');
    expect(work).toBeTruthy();
    list = updateFavorite(list, work!.id, { label: 'Oficina' });
    expect(list.find((fav) => fav.id === work!.id)?.label).toBe('Oficina');

    // Pasar un favorito a Casa convierte la Casa anterior en personalizada.
    list = updateFavorite(list, work!.id, { kind: 'home' });
    expect(list.filter((fav) => fav.kind === 'home')).toHaveLength(1);
    expect(getHomeFavorite(list)?.id).toBe(work!.id);

    list = removeFavorite(list, work!.id);
    expect(list).toHaveLength(2);
    expect(getHomeFavorite(list)).toBeNull();
  });

  it('persiste y sincroniza la clave heredada xt5.home', () => {
    let list: ReturnType<typeof loadFavorites> = [];
    ({ list } = addFavorite(list, { label: 'Casa', address: 'Calle A 100, Tandil', lon: -59.14, lat: -37.32, kind: 'home' }));
    expect(saveFavorites(list)).toBe(true);
    syncLegacyHome(list);
    const home = loadHome();
    expect(home).not.toBeNull();
    expect(home?.lon).toBe(-59.14);
    expect(favoriteToHome(list[0]).label).toBe('Calle A 100, Tandil');
    expect(loadFavorites()).toHaveLength(1);

    syncLegacyHome([]);
    expect(loadHome()).toBeNull();
  });

  it('tolera JSON roto en favoritos', () => {
    storage.setItem(FAVORITES_KEY, '{no-json');
    storage.setItem(HOME_STORAGE_KEY, JSON.stringify({ label: 'Casa', name: 'Casa', lon: -59.1, lat: -37.3 }));
    const list = loadFavorites();
    expect(list).toHaveLength(1);
    expect(list[0].kind).toBe('home');
  });
});
