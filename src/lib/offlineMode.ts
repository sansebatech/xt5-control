export const OFFLINE_STORAGE_KEY = 'xt5.offlineMaps';
export const HOME_STORAGE_KEY = 'xt5.home';

export const OFFLINE_COVERAGE_TITLE = 'Pack de mapas offline';
export const OFFLINE_COVERAGE_DETAIL =
  'Pack de mapas descargable por ciudad: calles, lugares y tiles del pack activo. El APK base no trae mapas embebidos; descargalos desde Ajustes → Mapas offline.';
export const OFFLINE_NO_SIMS_NOTE =
  'Con un pack descargado no necesita SIM ni datos: el mapa, las calles y el cálculo de rutas viajan en el teléfono.';

interface ActiveCoverage {
  title: string;
  bbox: { minLon: number; minLat: number; maxLon: number; maxLat: number };
}

let activeCoverage: ActiveCoverage = {
  title: '',
  bbox: { minLon: -180, minLat: -90, maxLon: 180, maxLat: 90 },
};

/** Actualiza la cobertura del pack activo (la usa el pack descargado, nunca una ciudad fija). */
export function setActiveCoverage(next: ActiveCoverage): void {
  activeCoverage = {
    title: next.title.trim(),
    bbox: next.bbox,
  };
}

export function getActiveCoverage(): ActiveCoverage {
  return activeCoverage;
}

export interface HomeLocation {
  label: string;
  name: string;
  lon: number;
  lat: number;
}

export function isOfflineForced(): boolean {
  try {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('offline') === '1') return true;
    }
    if (typeof localStorage !== 'undefined' && localStorage.getItem(OFFLINE_STORAGE_KEY) === '1') return true;
  } catch {
    // Sin localStorage: seguimos con detección automática.
  }
  return false;
}

export function setOfflineForced(value: boolean): void {
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(OFFLINE_STORAGE_KEY, value ? '1' : '0');
  } catch {
    // Persistir es opcional.
  }
  if (!value && typeof window !== 'undefined' && window.location?.search) {
    // Si se activó con ?offline=1, apagar el interruptor lo quita de la URL.
    try {
      const url = new URL(window.location.href);
      if (url.searchParams.has('offline')) {
        url.searchParams.delete('offline');
        window.history.replaceState(null, '', url.toString());
      }
    } catch {
      // ignorar
    }
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('xt5-offline-change', { detail: { forced: value } }));
  }
}

export function isNetworkOffline(): boolean {
  if (typeof navigator === 'undefined') return false;
  return navigator.onLine === false;
}

let runtimeOffline = false;

/** El mapa online falló (sin red real aunque el sistema diga "online"): forzamos el pack local. */
export function setRuntimeOffline(value: boolean): void {
  if (runtimeOffline === value) return;
  runtimeOffline = value;
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('xt5-offline-change', { detail: { runtime: value } }));
  }
}

export function getRuntimeOffline(): boolean {
  return runtimeOffline;
}

/** Modo offline activo para saltar la red sin esperar timeouts. */
export function isOfflineRequested(): boolean {
  return isOfflineForced() || isNetworkOffline() || runtimeOffline;
}

export function isWithinActiveCoverage(lon: number, lat: number, marginDeg = 0.008): boolean {
  if (!Number.isFinite(lon) || !Number.isFinite(lat)) return false;
  const b = activeCoverage.bbox;
  return (
    lon >= b.minLon - marginDeg &&
    lon <= b.maxLon + marginDeg &&
    lat >= b.minLat - marginDeg &&
    lat <= b.maxLat + marginDeg
  );
}

export function offlineCoverageErrorMessage(): string {
  const title = activeCoverage.title;
  if (title) {
    return `Fuera de cobertura offline de ${title}. El pack descargado cubre esa zona; elegí puntos dentro de la cobertura, descargá otro pack o conectate a internet.`;
  }
  return 'Fuera de cobertura del pack de mapas descargado. Elegí puntos dentro de la zona cubierta, descargá otro pack o conectate a internet.';
}

export function loadHome(): HomeLocation | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(HOME_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<HomeLocation>;
    if (
      typeof parsed.lon !== 'number' ||
      typeof parsed.lat !== 'number' ||
      !Number.isFinite(parsed.lon) ||
      !Number.isFinite(parsed.lat)
    ) {
      return null;
    }
    const label = typeof parsed.label === 'string' && parsed.label.trim() ? parsed.label : 'Casa';
    const name = typeof parsed.name === 'string' && parsed.name.trim() ? parsed.name : 'Casa';
    return { label, name, lon: parsed.lon, lat: parsed.lat };
  } catch {
    return null;
  }
}

export function saveHome(home: HomeLocation): boolean {
  try {
    if (typeof localStorage === 'undefined') return false;
    localStorage.setItem(HOME_STORAGE_KEY, JSON.stringify(home));
    return true;
  } catch {
    return false;
  }
}

export function clearHome(): void {
  try {
    if (typeof localStorage !== 'undefined') localStorage.removeItem(HOME_STORAGE_KEY);
  } catch {
    // ignorar
  }
}
