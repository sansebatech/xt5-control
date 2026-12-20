import { useCallback, useEffect, useRef, useState } from 'react';
import * as maplibregl from 'maplibre-gl';
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import type { GeoJSONSource, LayerSpecification, StyleSpecification } from 'maplibre-gl';
import type { FeatureCollection, LineString } from 'geojson';
import type { LngLat, LngLatEle, MarkerSpec, SpeedBand } from '../types';
import { ROAD_BAND_LABELS } from '../lib/scooter';
import { isOfflineForced, isOfflineRequested, setRuntimeOffline } from '../lib/offlineMode';
import { getActivePackIdSync } from '../lib/mapPacks';
import { Xt5Native, isNativeAndroid } from '../lib/native';
import { t } from '../lib/i18n';
import { GeoError, getBestPosition } from '../lib/geolocation';
import { Icon } from './Icons';

const DARK_STYLE_URL = 'https://tiles.openfreemap.org/styles/dark';
const LIGHT_STYLE_URL = 'https://tiles.openfreemap.org/styles/positron';
export function styleUrlForTheme(): string {
  try {
    const app = typeof document !== 'undefined' ? document.querySelector('.cc-app') : null;
    return app && app.getAttribute('data-theme') === 'light' ? LIGHT_STYLE_URL : DARK_STYLE_URL;
  } catch {
    return DARK_STYLE_URL;
  }
}
const EMPTY_FC: FeatureCollection = { type: 'FeatureCollection', features: [] };
/** PNG transparente 1×1 para el modo offline sin tiles nativos (web). */
const BLANK_PNG_B64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';

function base64ToArrayBuffer(b64: string): ArrayBuffer {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
  return bytes.buffer;
}

let tileProtocolRegistered = false;
function ensurePackTileProtocol(): void {
  if (tileProtocolRegistered) return;
  try {
    if (typeof maplibregl.addProtocol !== 'function') return;
    const register = maplibregl.addProtocol as unknown as (
      name: string,
      handler: (params: { url: string }, abort?: AbortController) => Promise<{ data: ArrayBuffer }>,
    ) => void;
    register('xt5pack', async (params: { url: string }) => {
      const match = /xt5pack:\/\/tiles\/(\d+)\/(\d+)\/(\d+)\.png/.exec(params.url);
      if (!match) throw new Error('Tile offline inválido');
      if (!isNativeAndroid()) return { data: base64ToArrayBuffer(BLANK_PNG_B64) };
      const id = getActivePackIdSync();
      if (!id) throw new Error('No hay pack de mapas activo');
      const res = await Xt5Native.getMapPackTile({
        id,
        z: Number(match[1]),
        x: Number(match[2]),
        y: Number(match[3]),
      });
      return { data: base64ToArrayBuffer(res.base64) };
    });
    tileProtocolRegistered = true;
  } catch {
    // Sin protocolo custom: el estilo queda sin tiles pero dibuja rutas y marcadores.
  }
}

/** Estilo raster del pack descargado (tiles nativos vía xt5pack:// o fondo liso en web). */
export function buildOfflineStyle(): StyleSpecification {
  ensurePackTileProtocol();
  const tileUrl = 'xt5pack://tiles/{z}/{x}/{y}.png';
  return {
    version: 8,
    name: 'XT5 pack offline',
    sources: {
      'xt5-osm-raster': {
        type: 'raster',
        tiles: [tileUrl],
        tileSize: 256,
        minzoom: 1,
        maxzoom: 16,
        attribution: '© OpenStreetMap contributors',
      },
    },
    layers: [
      {
        id: 'xt5-offline-bg',
        type: 'background',
        paint: { 'background-color': '#e9e5dc' },
      },
      {
        id: 'xt5-osm-raster',
        type: 'raster',
        source: 'xt5-osm-raster',
        paint: { 'raster-fade-duration': 0, 'raster-resampling': 'linear' },
      },
    ],
  };
}

// Vite hashea el bundle principal, así que MapLibre no puede deducir la URL del worker por su cuenta.
maplibregl.setWorkerUrl(maplibreWorkerUrl);

export interface MapRoute {
  optionId: string;
  geometry: LngLat[];
  segments: Array<{ geometry: LngLatEle[]; band: SpeedBand }>;
}

interface MapViewProps {
  markers: MarkerSpec[];
  routes: MapRoute[];
  selectedRouteId: string | null;
  pickMode: { index: number; label: string } | null;
  onMapClick: (lon: number, lat: number) => void;
  onCancelPick: () => void;
  fitKey: string;
  legendVisible: boolean;
  telemetryStatus?: 'unsupported' | 'disconnected' | 'connecting' | 'reconnecting' | 'connected' | 'error';
  telemetryDemo?: boolean;
  liveBatteryPct?: number | null;
  onOpenTelemetry?: () => void;
  onOfflineChange?: (offline: boolean) => void;
  onExpandedChange?: (expanded: boolean) => void;
  collapseSignal?: number;
  onUserLocation?: (lon: number, lat: number) => void;
  onCenterChange?: (center: { lon: number; lat: number }) => void;
  focusPoint?: { lon: number; lat: number; key: string } | null;
  /** Ubicación provista por la app (se muestra como punto azul y "Mi ubicación" centra ahí sin volver a pedir GPS). */
  userLocation?: { lon: number; lat: number } | null;
  /** Si false, no intenta ubicar automáticamente al usuario al cargar. */
  autoLocate?: boolean;
  /** Oculta el botón de expandir/achicar (útil en mapas a pantalla completa). */
  hideExpand?: boolean;
}

function telemetryButtonLabel(
  status: MapViewProps['telemetryStatus'],
  demo: boolean,
  batteryPct: number | null | undefined,
): string {
  if (status === 'connected') {
    const suffix = batteryPct != null ? t('map.batterySuffix', { pct: batteryPct }) : '';
    return t('map.telemetryAriaConnected', {
      mode: t(demo ? 'map.modeDemo' : 'map.modeConnected'),
      battery: suffix,
    });
  }
  if (status === 'connecting' || status === 'reconnecting') return t('map.telemetryAriaConnecting');
  return t('map.telemetryAriaDisconnected');
}

interface MarkerEntry {
  marker: maplibregl.Marker;
  el: HTMLDivElement;
  textEl: HTMLSpanElement;
}

export function MapView({
  markers,
  routes,
  selectedRouteId,
  pickMode,
  onMapClick,
  onCancelPick,
  fitKey,
  legendVisible,
  telemetryStatus = 'disconnected',
  telemetryDemo = false,
  liveBatteryPct = null,
  onOpenTelemetry,
  onOfflineChange,
  onExpandedChange,
  collapseSignal,
  onUserLocation,
  onCenterChange,
  focusPoint,
  userLocation = null,
  autoLocate = true,
  hideExpand = false,
}: MapViewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markerRefs = useRef<Map<string, MarkerEntry>>(new Map());
  const readyRef = useRef(false);
  const failTimerRef = useRef<number | null>(null);
  const onMapClickRef = useRef(onMapClick);
  onMapClickRef.current = onMapClick;
  const pickModeRef = useRef(pickMode);
  pickModeRef.current = pickMode;
  const onOfflineChangeRef = useRef(onOfflineChange);
  onOfflineChangeRef.current = onOfflineChange;
  const onExpandedChangeRef = useRef(onExpandedChange);
  onExpandedChangeRef.current = onExpandedChange;
  const onUserLocationRef = useRef(onUserLocation);
  onUserLocationRef.current = onUserLocation;
  const onCenterChangeRef = useRef(onCenterChange);
  onCenterChangeRef.current = onCenterChange;
  const userLocationRef = useRef(userLocation);
  userLocationRef.current = userLocation;

  const initialOfflineRef = useRef(isOfflineRequested());
  const [offlineMap, setOfflineMap] = useState(initialOfflineRef.current);
  const offlineMapRef = useRef(offlineMap);
  offlineMapRef.current = offlineMap;
  const appliedOfflineRef = useRef(initialOfflineRef.current);
  const fallbackRef = useRef<() => void>(() => undefined);
  const armTimerRef = useRef<() => void>(() => undefined);
  const [ready, setReady] = useState(false);
  const [styleVersion, setStyleVersion] = useState(0);
  const [loadError, setLoadError] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const expandedRef = useRef(false);
  expandedRef.current = expanded;
  const autoExpandedRef = useRef(false);
  const [locating, setLocating] = useState(false);
  const [locError, setLocError] = useState<string | null>(null);
  const userMarkerRef = useRef<maplibregl.Marker | null>(null);
  const autoLocatedRef = useRef(false);
  const locatingRef = useRef(false);
  const locateMsgTimerRef = useRef<number | null>(null);

  const clearFailTimer = useCallback(() => {
    if (failTimerRef.current !== null) {
      window.clearTimeout(failTimerRef.current);
      failTimerRef.current = null;
    }
  }, []);

  const flashLocMessage = useCallback((message: string) => {
    setLocError(message);
    if (locateMsgTimerRef.current !== null) window.clearTimeout(locateMsgTimerRef.current);
    locateMsgTimerRef.current = window.setTimeout(() => {
      locateMsgTimerRef.current = null;
      setLocError(null);
    }, 5000);
  }, []);

  const placeUserOnMap = useCallback((lon: number, lat: number) => {
    const map = mapRef.current;
    if (!map) return;
    if (!userMarkerRef.current) {
      const el = document.createElement('div');
      el.className = 'map-user-dot';
      el.setAttribute('aria-hidden', 'true');
      userMarkerRef.current = new maplibregl.Marker({ element: el, anchor: 'center' })
        .setLngLat([lon, lat])
        .addTo(map);
    } else {
      userMarkerRef.current.setLngLat([lon, lat]);
    }
    onUserLocationRef.current?.(lon, lat);
  }, []);

  const locateUser = useCallback(
    (options: { auto?: boolean; fly?: boolean } = {}) => {
      const { auto = false, fly = true } = options;
      const external = userLocationRef.current;
      if (external) {
        placeUserOnMap(external.lon, external.lat);
        const map = mapRef.current;
        if (map && fly) {
          const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
          map.flyTo({
            center: [external.lon, external.lat],
            zoom: Math.max(map.getZoom(), 15),
            duration: reducedMotion ? 0 : 650,
          });
        }
        return;
      }
      if (locatingRef.current) return;
      if (typeof navigator === 'undefined' || !navigator.geolocation) {
        if (!auto) flashLocMessage(t('map.locateUnsupported'));
        return;
      }
      locatingRef.current = true;
      setLocating(true);
      void getBestPosition({
        targetAccuracyM: auto ? 80 : 30,
        maxWaitMs: auto ? 8000 : 10000,
        timeoutMs: 10000,
      })
        .then((position) => {
          locatingRef.current = false;
          setLocating(false);
          const lon = position.coords.longitude;
          const lat = position.coords.latitude;
          if (!Number.isFinite(lon) || !Number.isFinite(lat)) {
            if (!auto) flashLocMessage(t('map.locateUnavailable'));
            return;
          }
          if (locateMsgTimerRef.current !== null) {
            window.clearTimeout(locateMsgTimerRef.current);
            locateMsgTimerRef.current = null;
          }
          setLocError(null);
          placeUserOnMap(lon, lat);
          const map = mapRef.current;
          if (map && fly) {
            const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
            map.flyTo({
              center: [lon, lat],
              zoom: Math.max(map.getZoom(), 15),
              duration: reducedMotion ? 0 : 650,
            });
          }
        })
        .catch((error) => {
          locatingRef.current = false;
          setLocating(false);
          if (auto) return;
          const code = error instanceof GeoError ? error.code : 2;
          const key = code === 1 ? 'map.locateDenied' : code === 3 ? 'map.locateTimeout' : 'map.locateUnavailable';
          flashLocMessage(t(key));
        });
    },
    [flashLocMessage, placeUserOnMap],
  );
  // Al abrir el mapa sin un recorrido armado, ubica al usuario automáticamente.
  useEffect(() => {
    if (!ready || autoLocatedRef.current || !autoLocate || userLocationRef.current) return;
    autoLocatedRef.current = true;
    const hasContent = markers.length > 0 || routes.length > 0;
    locateUser({ auto: true, fly: !hasContent });
  }, [ready, markers, routes, locateUser, autoLocate]);

  // Ubicación provista por la app: se dibuja como punto azul y se mantiene actualizada.
  useEffect(() => {
    if (!ready || !userLocation) return;
    placeUserOnMap(userLocation.lon, userLocation.lat);
  }, [ready, userLocation?.lon, userLocation?.lat, placeUserOnMap]);

  useEffect(
    () => () => {
      if (locateMsgTimerRef.current !== null) window.clearTimeout(locateMsgTimerRef.current);
    },
    [],
  );

  // Al cambiar a offline (o volver a online) pasamos el mapa al estilo correspondiente.
  fallbackRef.current = () => {
    if (!offlineMapRef.current) {
      offlineMapRef.current = true;
      setRuntimeOffline(true);
      setOfflineMap(true);
    } else if (!readyRef.current) {
      clearFailTimer();
      setLoadError(true);
    }
  };
  armTimerRef.current = () => {
    clearFailTimer();
    const offline = offlineMapRef.current;
    failTimerRef.current = window.setTimeout(
      () => {
        if (readyRef.current) return;
        if (offline) {
          setLoadError(true);
        } else {
          // Sin red real (o estilo remoto colgado): pasamos al pack local sin esperar 14 s.
          fallbackRef.current();
        }
      },
      offline ? 6000 : 5500,
    );
  };

  useEffect(() => {
    onOfflineChangeRef.current?.(offlineMap);
  }, [offlineMap]);

  // Inicialización única del mapa.
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const initialOffline = initialOfflineRef.current;
    appliedOfflineRef.current = initialOffline;
    const map = new maplibregl.Map({
      container,
      style: initialOffline ? buildOfflineStyle() : styleUrlForTheme(),
      center: [-64.5, -34.5],
      zoom: 4.2,
      minZoom: 3,
      maxZoom: 18,
      attributionControl: false,
      dragRotate: false,
      pitchWithRotate: false,
    });
    mapRef.current = map;

    try {
      map.dragRotate.disable();
      map.touchZoomRotate.disableRotation();
      map.keyboard.disableRotation();
    } catch {
      // Algunos handlers no existen en versiones anteriores; no son críticos.
    }

    map.addControl(
      new maplibregl.AttributionControl({ compact: false }),
      'bottom-right',
    );

    readyRef.current = false;
    armTimerRef.current();

    const handleStyleLoad = () => {
      readyRef.current = true;
      clearFailTimer();
      if (!appliedOfflineRef.current) {
        // El estilo online cargó bien: la red real está disponible otra vez.
        setRuntimeOffline(false);
      }
      setReady(true);
      setLoadError(false);
      setStyleVersion((v) => v + 1);
    };
    map.on('style.load', handleStyleLoad);
    map.once('load', handleStyleLoad);
    map.on('error', (event) => {
      if (readyRef.current) return;
      const message = String((event as unknown as { error?: { message?: string } }).error?.message || '');
      if (/style|fetch|network|load failed|404|failed/i.test(message)) {
        if (!offlineMapRef.current) {
          fallbackRef.current();
        } else {
          clearFailTimer();
          setLoadError(true);
        }
      }
    });

    map.on('click', (event) => {
      onMapClickRef.current(event.lngLat.lng, event.lngLat.lat);
    });
    map.on('moveend', () => {
      try {
        const center = map.getCenter();
        onCenterChangeRef.current?.({ lon: center.lng, lat: center.lat });
      } catch {
        // El mapa puede haberse desmontado.
      }
    });

    const resizeObserver = new ResizeObserver(() => {
      try {
        map.resize();
      } catch {
        // El mapa puede haberse desmontado.
      }
    });
    resizeObserver.observe(container);

    return () => {
      clearFailTimer();
      resizeObserver.disconnect();
      for (const entry of markerRefs.current.values()) entry.marker.remove();
      markerRefs.current.clear();
      if (userMarkerRef.current) {
        userMarkerRef.current.remove();
        userMarkerRef.current = null;
      }
      map.remove();
      mapRef.current = null;
      readyRef.current = false;
    };
  }, [clearFailTimer]);

  // Aplicar cambio de estilo (online ↔ offline) sin recrear el mapa.
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (appliedOfflineRef.current === offlineMap) return;
    appliedOfflineRef.current = offlineMap;
    readyRef.current = false;
    setReady(false);
    setLoadError(false);
    armTimerRef.current();
    try {
      map.setStyle(offlineMap ? buildOfflineStyle() : styleUrlForTheme());
    } catch {
      if (!offlineMap) {
        fallbackRef.current();
      } else {
        setLoadError(true);
      }
    }
  }, [offlineMap]);

  // Detección automática de conectividad y cambios manuales desde Ajustes.
  useEffect(() => {
    const onOffline = () => {
      offlineMapRef.current = true;
      setOfflineMap(true);
    };
    const onOnline = () => {
      if (!isOfflineForced()) {
        // Reintentamos online; si no hay internet real, el error vuelve a caer al pack offline.
        setRuntimeOffline(false);
        offlineMapRef.current = false;
        setOfflineMap(false);
      }
    };
    const syncForced = () => {
      const next = isOfflineRequested();
      offlineMapRef.current = next;
      setOfflineMap(next);
    };
    const onStorage = (event: StorageEvent) => {
      if (event.key === null || event.key === 'xt5.offlineMaps') syncForced();
    };
    window.addEventListener('offline', onOffline);
    window.addEventListener('online', onOnline);
    window.addEventListener('xt5-offline-change', syncForced as EventListener);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('xt5-offline-change', syncForced as EventListener);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  // Capas de ruta.
  useEffect(() => {
    if (!ready) return;
    const map = mapRef.current;
    if (!map) return;

    if (!map.getSource('sm-alt')) {
      map.addSource('sm-alt', { type: 'geojson', data: EMPTY_FC });
    }
    if (!map.getSource('sm-casing')) {
      map.addSource('sm-casing', { type: 'geojson', data: EMPTY_FC });
    }
    if (!map.getSource('sm-core')) {
      map.addSource('sm-core', { type: 'geojson', data: EMPTY_FC });
    }

    const layers: LayerSpecification[] = [
      {
        id: 'sm-alt-line',
        type: 'line',
        source: 'sm-alt',
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: {
          'line-color': '#9AA0A8',
          'line-width': ['interpolate', ['linear'], ['zoom'], 10, 2.5, 14, 4.5, 17, 6.5],
          'line-opacity': 0.55,
        },
      },
      {
        id: 'sm-casing-line',
        type: 'line',
        source: 'sm-casing',
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: {
          'line-color': '#08090B',
          'line-width': ['interpolate', ['linear'], ['zoom'], 10, 6.5, 14, 9.5, 17, 13],
          'line-opacity': 0.95,
        },
      },
      {
        id: 'sm-core-line',
        type: 'line',
        source: 'sm-core',
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: {
          'line-color': [
            'match',
            ['get', 'band'],
            'fast',
            '#FF7A2F',
            'mid',
            '#FFB25C',
            'slow',
            '#D9572B',
            '#FF7A2F',
          ],
          'line-width': ['interpolate', ['linear'], ['zoom'], 10, 3.2, 14, 5.6, 17, 8.5],
        },
      },
    ];
    for (const layer of layers) {
      if (!map.getLayer(layer.id)) map.addLayer(layer);
    }
  }, [ready, styleVersion]);

  // Datos de rutas: alternativa tenue y ruta elegida coloreada por velocidad.
  useEffect(() => {
    if (!ready) return;
    const map = mapRef.current;
    if (!map) return;
    const altSource = map.getSource('sm-alt') as GeoJSONSource | undefined;
    const casingSource = map.getSource('sm-casing') as GeoJSONSource | undefined;
    const coreSource = map.getSource('sm-core') as GeoJSONSource | undefined;
    if (!altSource || !casingSource || !coreSource) return;

    const altFeatures = routes
      .filter((route) => route.optionId !== selectedRouteId)
      .map((route) => ({
        type: 'Feature' as const,
        properties: {},
        geometry: { type: 'LineString' as const, coordinates: route.geometry },
      }));
    const altFc: FeatureCollection<LineString> = { type: 'FeatureCollection', features: altFeatures };
    altSource.setData(altFc);

    const selected = routes.find((route) => route.optionId === selectedRouteId);
    if (!selected) {
      casingSource.setData(EMPTY_FC);
      coreSource.setData(EMPTY_FC);
      return;
    }

    const casingFeatures = selected.segments.map((segment) => ({
      type: 'Feature' as const,
      properties: {},
      geometry: {
        type: 'LineString' as const,
        coordinates: segment.geometry.map(([lon, lat]) => [lon, lat] as [number, number]),
      },
    }));
    const coreFeatures = selected.segments.map((segment) => ({
      type: 'Feature' as const,
      properties: { band: segment.band },
      geometry: {
        type: 'LineString' as const,
        coordinates: segment.geometry.map(([lon, lat]) => [lon, lat] as [number, number]),
      },
    }));
    casingSource.setData({ type: 'FeatureCollection', features: casingFeatures } as FeatureCollection<LineString>);
    coreSource.setData({ type: 'FeatureCollection', features: coreFeatures } as FeatureCollection<LineString>);
  }, [ready, styleVersion, routes, selectedRouteId]);

  // Marcadores.
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const activeIds = new Set(markers.map((m) => m.id));

    for (const [id, entry] of markerRefs.current) {
      if (!activeIds.has(id)) {
        entry.marker.remove();
        markerRefs.current.delete(id);
      }
    }

    for (const marker of markers) {
      let entry = markerRefs.current.get(marker.id);
      if (!entry) {
        const el = document.createElement('div');
        const textEl = document.createElement('span');
        textEl.className = 'map-marker__text';
        el.appendChild(textEl);
        const instance = new maplibregl.Marker({ element: el, anchor: 'center' })
          .setLngLat([marker.lon, marker.lat])
          .addTo(map);
        entry = { marker: instance, el, textEl };
        markerRefs.current.set(marker.id, entry);
      }
      entry.el.classList.add('map-marker');
      entry.el.classList.remove('map-marker--start', 'map-marker--stop', 'map-marker--end', 'map-marker--parking', 'map-marker--search');
      entry.el.classList.add(`map-marker--${marker.kind}`);
      entry.el.title = marker.name;
      entry.el.setAttribute('role', 'img');
      const kindLabel =
        marker.kind === 'start'
          ? t('map.markerStart')
          : marker.kind === 'end'
            ? t('map.markerEnd')
            : marker.kind === 'parking'
              ? t('map.markerParking')
              : marker.kind === 'search'
                ? t('map.markerSearch')
                : t('map.markerStop');
      entry.el.setAttribute('aria-label', `${kindLabel} ${marker.text}: ${marker.name}`);
      entry.textEl.textContent = marker.text;
      entry.marker.setLngLat([marker.lon, marker.lat]);
    }
  }, [markers, ready]);

  // Al elegir un punto en el mapa se agranda solo; al cancelar vuelve si lo abrimos nosotros.
  useEffect(() => {
    if (pickMode && !expandedRef.current) {
      autoExpandedRef.current = true;
      setExpanded(true);
    } else if (!pickMode && autoExpandedRef.current) {
      autoExpandedRef.current = false;
      setExpanded(false);
    }
  }, [pickMode]);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => mapRef.current?.resize());
    return () => window.cancelAnimationFrame(frame);
  }, [expanded]);

  useEffect(() => {
    const app = typeof document !== 'undefined' ? document.querySelector('.cc-app') : null;
    if (!app) return undefined;
    app.classList.toggle('map-expanded', expanded);
    return () => app.classList.remove('map-expanded');
  }, [expanded]);

  useEffect(() => {
    onExpandedChangeRef.current?.(expanded);
  }, [expanded]);

  useEffect(() => {
    return () => {
      onExpandedChangeRef.current?.(false);
    };
  }, []);

  useEffect(() => {
    if (collapseSignal === undefined) return;
    setExpanded(false);
  }, [collapseSignal]);

  useEffect(() => {
    if (!expanded) return undefined;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setExpanded(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [expanded]);

  // Cursor de selección en el mapa.
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    map.getCanvas().style.cursor = pickMode ? 'crosshair' : '';
  }, [pickMode]);

  // El mapa base sigue el tema claro/oscuro elegido en la app.
  useEffect(() => {
    if (typeof document === 'undefined') return undefined;
    const app = document.querySelector('.cc-app');
    if (!app || typeof MutationObserver === 'undefined') return undefined;
    let currentStyle = styleUrlForTheme();
    const observer = new MutationObserver(() => {
      const next = styleUrlForTheme();
      if (next === currentStyle) return;
      currentStyle = next;
      const map = mapRef.current;
      if (!map || offlineMapRef.current) return;
      try {
        setReady(false);
        armTimerRef.current();
        map.setStyle(next);
      } catch {
        // Si falla el cambio de estilo se mantiene el mapa anterior.
      }
    });
    observer.observe(app, { attributes: true, attributeFilter: ['data-theme'] });
    return () => observer.disconnect();
  }, []);

  const fitToContent = useCallback(() => {
    const map = mapRef.current;
    if (!map || !readyRef.current) return;
    const selected = selectedRouteId ? routes.find((route) => route.optionId === selectedRouteId) : null;
    let coords: LngLat[] = selected ? selected.geometry : [];
    if (coords.length === 0) coords = markers.map((marker) => [marker.lon, marker.lat] as LngLat);
    if (coords.length === 0) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (coords.length === 1) {
      map.flyTo({ center: coords[0], zoom: 15, duration: reducedMotion ? 0 : 650 });
      return;
    }
    let minLon = Infinity;
    let maxLon = -Infinity;
    let minLat = Infinity;
    let maxLat = -Infinity;
    for (const [lon, lat] of coords) {
      if (lon < minLon) minLon = lon;
      if (lon > maxLon) maxLon = lon;
      if (lat < minLat) minLat = lat;
      if (lat > maxLat) maxLat = lat;
    }
    const compact = (containerRef.current?.clientWidth ?? window.innerWidth) < 640;
    let padding: { top: number; right: number; bottom: number; left: number };
    if (compact) {
      // Con leyenda y controles arriba, dejamos libre la franja superior del mapa compacto.
      padding = legendVisible
        ? { top: 122, right: 52, bottom: 42, left: 36 }
        : { top: 40, right: 34, bottom: 52, left: 34 };
    } else {
      padding = legendVisible
        ? { top: 84, right: 84, bottom: 84, left: 84 }
        : { top: 56, right: 72, bottom: 56, left: 64 };
    }
    map.fitBounds(
      [
        [minLon, minLat],
        [maxLon, maxLat],
      ],
      { padding, maxZoom: 16, duration: reducedMotion ? 0 : 650 },
    );
  }, [markers, routes, selectedRouteId, legendVisible]);

  const fitRef = useRef(fitToContent);
  fitRef.current = fitToContent;

  useEffect(() => {
    if (!ready) return;
    const frame = window.requestAnimationFrame(() => fitRef.current());
    return () => window.cancelAnimationFrame(frame);
  }, [fitKey, ready]);

  useEffect(() => {
    if (!ready || !focusPoint) return;
    const map = mapRef.current;
    if (!map) return;
    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    map.flyTo({
      center: [focusPoint.lon, focusPoint.lat],
      zoom: Math.max(map.getZoom(), 15),
      duration: reducedMotion ? 0 : 500,
    });
    // Solo cuando cambia el punto elegido (clave única), no en cada render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, focusPoint?.key]);

  const retryLoad = () => {
    const map = mapRef.current;
    if (!map) return;
    readyRef.current = false;
    setLoadError(false);
    setReady(false);
    armTimerRef.current();
    try {
      map.setStyle(offlineMapRef.current ? buildOfflineStyle() : styleUrlForTheme());
    } catch {
      setLoadError(true);
    }
  };

  return (
    <div className={`map-shell ${pickMode ? 'is-picking' : ''} ${offlineMap ? 'is-offline' : ''} ${expanded ? 'is-expanded' : ''}`}>
      <div ref={containerRef} className="map-canvas" role="region" aria-label={t('map.canvasAria')} />

      {offlineMap && !loadError ? (
        <div className="map-offline-badge" role="status" title={t('map.offlineBadgeTitle')}>
          <Icon name="info" size={14} />
          <span>{t('map.offlineBadge')}</span>
        </div>
      ) : null}

      {onOpenTelemetry ? (
        <button
          type="button"
          className={`map-live-btn ${telemetryStatus === 'connected' ? 'is-live' : ''}`}
          onClick={onOpenTelemetry}
          aria-label={telemetryButtonLabel(telemetryStatus, telemetryDemo, liveBatteryPct)}
          title={t('map.telemetryTitle')}
        >
          <span
            className={`live-dot ${telemetryStatus === 'connected' ? 'live-dot--on' : telemetryStatus === 'connecting' ? 'live-dot--connecting' : ''}`}
            aria-hidden="true"
          />
          <span className="map-live-btn__label">
            {telemetryStatus === 'connecting'
              ? t('map.liveConnecting')
              : telemetryStatus === 'connected'
                ? telemetryDemo
                  ? t('map.liveDemo')
                  : t('map.liveOn')
                : t('map.liveTelemetry')}
          </span>
          {telemetryStatus === 'connected' && liveBatteryPct !== null ? (
            <span className="map-live-btn__count">{liveBatteryPct} %</span>
          ) : null}
        </button>
      ) : null}

      {pickMode ? (
        <div className="pick-banner" role="status">
          <Icon name="pin" size={18} />
          <span>
            {t('map.pickBanner')} <strong>{pickMode.label}</strong>
          </span>
          <button type="button" className="pick-banner__cancel" onClick={onCancelPick}>
            {t('common.cancel')}
          </button>
        </div>
      ) : null}

      {legendVisible && !pickMode ? (
        <div className="map-legend" aria-label={t('map.legendAria')}>
          <span className="map-legend__title">{t('map.legendTitle')}</span>
          {(['fast', 'mid', 'slow'] as SpeedBand[]).map((band) => (
            <span className="map-legend__row" key={band}>
              <span className="map-legend__dot" style={{ background: ROAD_BAND_LABELS[band].color }} />
              {t(`band.${band}.label`) || ROAD_BAND_LABELS[band].label}
              <span className="map-legend__range">{t(`band.${band}.range`) || ROAD_BAND_LABELS[band].range}</span>
            </span>
          ))}
        </div>
      ) : null}

      {locError ? (
        <div className="map-locate-msg" role="status">
          {locError}
        </div>
      ) : null}

      <div className="map-controls" role="group" aria-label={t('map.controlsAria')}>
        <button
          type="button"
          className="map-control-btn"
          onClick={() => mapRef.current?.zoomIn({ duration: 220 })}
          disabled={!ready}
          aria-label={t('map.zoomIn')}
          title={t('map.zoomInTitle')}
        >
          <Icon name="plus" size={20} />
        </button>
        <button
          type="button"
          className="map-control-btn"
          onClick={() => mapRef.current?.zoomOut({ duration: 220 })}
          disabled={!ready}
          aria-label={t('map.zoomOut')}
          title={t('map.zoomOutTitle')}
        >
          <Icon name="minus" size={20} />
        </button>
        <button
          type="button"
          className="map-control-btn"
          onClick={() => fitRef.current()}
          disabled={!ready}
          aria-label={t('map.fit')}
          title={t('map.fitTitle')}
        >
          <Icon name="fit" size={19} />
        </button>
        {hideExpand ? null : (
          <button
            type="button"
            className="map-control-btn"
            onClick={() => setExpanded((value) => !value)}
            aria-label={expanded ? t('map.collapse') : t('map.expand')}
            title={expanded ? t('map.collapse') : t('map.expand')}
            aria-pressed={expanded}
          >
            <Icon name={expanded ? 'collapse' : 'expand'} size={19} />
          </button>
        )}
        <button
          type="button"
          className={`map-control-btn map-locate-btn ${locating ? 'is-busy' : ''}`}
          onClick={() => locateUser({ auto: false })}
          disabled={!ready || locating}
          aria-label={t('map.locate')}
          title={t('map.locateTitle')}
          aria-busy={locating}
        >
          <Icon name="gps" size={17} />
          <span className="map-locate-btn__label">{locating ? t('map.locating') : t('map.locateTitle')}</span>
        </button>
      </div>

      {!ready && !loadError ? (
        <div className="map-state" role="status">
          <span className="spinner" aria-hidden="true" />
          <p>{t('map.loading')}</p>
        </div>
      ) : null}

      {loadError ? (
        <div className="map-state map-state--error" role="alert">
          <span className="map-state__icon" aria-hidden="true">
            <Icon name="warning" size={26} />
          </span>
          <h2>{offlineMap ? t('map.loadErrorOffline') : t('map.loadError')}</h2>
          <p>{offlineMap ? t('map.loadErrorOfflineHint') : t('map.loadErrorHint')}</p>
          <button type="button" className="btn btn--secondary btn--sm" onClick={retryLoad}>
            <Icon name="refresh" size={17} />
            {t('map.retry')}
          </button>
        </div>
      ) : null}
    </div>
  );
}
