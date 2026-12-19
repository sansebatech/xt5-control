import { useCallback, useEffect, useRef, useState } from 'react';
import * as maplibregl from 'maplibre-gl';
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import type { GeoJSONSource, LayerSpecification } from 'maplibre-gl';
import type { FeatureCollection, LineString } from 'geojson';
import type { LngLat, LngLatEle, MarkerSpec, SpeedBand } from '../types';
import { ROAD_BAND_LABELS } from '../lib/scooter';
import { Icon } from './Icons';

const STYLE_URL = 'https://tiles.openfreemap.org/styles/dark';
const EMPTY_FC: FeatureCollection = { type: 'FeatureCollection', features: [] };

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
  telemetryStatus?: 'unsupported' | 'disconnected' | 'connecting' | 'connected' | 'error';
  telemetryDemo?: boolean;
  liveBatteryPct?: number | null;
  onOpenTelemetry?: () => void;
}

function telemetryButtonLabel(
  status: MapViewProps['telemetryStatus'],
  demo: boolean,
  batteryPct: number | null | undefined,
): string {
  if (status === 'connected') {
    const suffix = batteryPct != null ? `, batería ${batteryPct} %` : '';
    return `Abrir telemetría en vivo (${demo ? 'demo' : 'conectado'}${suffix})`;
  }
  if (status === 'connecting') return 'Telemetría: conectando con el XT5';
  return 'Abrir telemetría en vivo del XT5 (sin conectar)';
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
}: MapViewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markerRefs = useRef<Map<string, MarkerEntry>>(new Map());
  const readyRef = useRef(false);
  const onMapClickRef = useRef(onMapClick);
  onMapClickRef.current = onMapClick;
  const pickModeRef = useRef(pickMode);
  pickModeRef.current = pickMode;

  const [ready, setReady] = useState(false);
  const [loadError, setLoadError] = useState(false);

  // Inicialización única del mapa.
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const map = new maplibregl.Map({
      container,
      style: STYLE_URL,
      center: [-59.1332, -37.3217],
      zoom: 12.3,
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

    let timedOut = false;
    const failTimer = window.setTimeout(() => {
      if (!readyRef.current) {
        timedOut = true;
        setLoadError(true);
      }
    }, 14000);

    const handleStyleLoad = () => {
      readyRef.current = true;
      window.clearTimeout(failTimer);
      setReady(true);
      setLoadError(false);
    };
    map.on('style.load', handleStyleLoad);
    map.once('load', handleStyleLoad);
    map.on('error', (event) => {
      if (readyRef.current) return;
      const message = String((event as unknown as { error?: { message?: string } }).error?.message || '');
      if (!timedOut && /style|fetch|network|load failed|404|failed/i.test(message)) {
        window.clearTimeout(failTimer);
        setLoadError(true);
      }
    });

    map.on('click', (event) => {
      onMapClickRef.current(event.lngLat.lng, event.lngLat.lat);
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
      window.clearTimeout(failTimer);
      resizeObserver.disconnect();
      for (const entry of markerRefs.current.values()) entry.marker.remove();
      markerRefs.current.clear();
      map.remove();
      mapRef.current = null;
      readyRef.current = false;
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
  }, [ready]);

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
  }, [ready, routes, selectedRouteId]);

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
      entry.el.classList.remove('map-marker--start', 'map-marker--stop', 'map-marker--end');
      entry.el.classList.add(`map-marker--${marker.kind}`);
      entry.el.title = marker.name;
      entry.el.setAttribute('role', 'img');
      entry.el.setAttribute('aria-label', `${marker.kind === 'start' ? 'Inicio' : marker.kind === 'end' ? 'Destino' : 'Parada'} ${marker.text}: ${marker.name}`);
      entry.textEl.textContent = marker.text;
      entry.marker.setLngLat([marker.lon, marker.lat]);
    }
  }, [markers, ready]);

  // Cursor de selección en el mapa.
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    map.getCanvas().style.cursor = pickMode ? 'crosshair' : '';
  }, [pickMode]);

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

  const retryLoad = () => {
    const map = mapRef.current;
    if (!map) return;
    readyRef.current = false;
    setLoadError(false);
    setReady(false);
    try {
      map.setStyle(STYLE_URL);
    } catch {
      setLoadError(true);
    }
  };

  return (
    <div className={`map-shell ${pickMode ? 'is-picking' : ''}`}>
      <div ref={containerRef} className="map-canvas" role="region" aria-label="Mapa interactivo del recorrido" />

      {onOpenTelemetry ? (
        <button
          type="button"
          className={`map-live-btn ${telemetryStatus === 'connected' ? 'is-live' : ''}`}
          onClick={onOpenTelemetry}
          aria-label={telemetryButtonLabel(telemetryStatus, telemetryDemo, liveBatteryPct)}
          title="Abrir telemetría en vivo del XT5"
        >
          <span
            className={`live-dot ${telemetryStatus === 'connected' ? 'live-dot--on' : telemetryStatus === 'connecting' ? 'live-dot--connecting' : ''}`}
            aria-hidden="true"
          />
          <span className="map-live-btn__label">
            {telemetryStatus === 'connecting'
              ? 'Conectando…'
              : telemetryStatus === 'connected'
                ? telemetryDemo
                  ? 'Demo'
                  : 'En vivo'
                : 'Telemetría'}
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
            Tocá el mapa para fijar <strong>{pickMode.label}</strong>
          </span>
          <button type="button" className="pick-banner__cancel" onClick={onCancelPick}>
            Cancelar
          </button>
        </div>
      ) : null}

      {legendVisible && !pickMode ? (
        <div className="map-legend" aria-label="Velocidad estimada por tramo">
          <span className="map-legend__title">Velocidad estimada</span>
          {(['fast', 'mid', 'slow'] as SpeedBand[]).map((band) => (
            <span className="map-legend__row" key={band}>
              <span className="map-legend__dot" style={{ background: ROAD_BAND_LABELS[band].color }} />
              {ROAD_BAND_LABELS[band].label}
              <span className="map-legend__range">{ROAD_BAND_LABELS[band].range}</span>
            </span>
          ))}
        </div>
      ) : null}

      <div className="map-controls" role="group" aria-label="Controles del mapa">
        <button
          type="button"
          className="map-control-btn"
          onClick={() => mapRef.current?.zoomIn({ duration: 220 })}
          disabled={!ready}
          aria-label="Acercar mapa"
          title="Acercar"
        >
          <Icon name="plus" size={20} />
        </button>
        <button
          type="button"
          className="map-control-btn"
          onClick={() => mapRef.current?.zoomOut({ duration: 220 })}
          disabled={!ready}
          aria-label="Alejar mapa"
          title="Alejar"
        >
          <Icon name="minus" size={20} />
        </button>
        <button
          type="button"
          className="map-control-btn"
          onClick={() => fitRef.current()}
          disabled={!ready}
          aria-label="Encuadrar recorrido en el mapa"
          title="Encuadrar recorrido"
        >
          <Icon name="fit" size={19} />
        </button>
      </div>

      {!ready && !loadError ? (
        <div className="map-state" role="status">
          <span className="spinner" aria-hidden="true" />
          <p>Cargando mapa...</p>
        </div>
      ) : null}

      {loadError ? (
        <div className="map-state map-state--error" role="alert">
          <span className="map-state__icon" aria-hidden="true">
            <Icon name="warning" size={26} />
          </span>
          <h2>No pudimos cargar el mapa</h2>
          <p>Podés seguir planificando con el buscador. Revisá tu conexión y probá de nuevo.</p>
          <button type="button" className="btn btn--secondary btn--sm" onClick={retryLoad}>
            <Icon name="refresh" size={17} />
            Reintentar
          </button>
        </div>
      ) : null}
    </div>
  );
}
