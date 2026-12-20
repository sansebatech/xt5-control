import { useEffect, useMemo, useRef, useState } from 'react';
import * as maplibregl from 'maplibre-gl';
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import type { GeoJSONSource } from 'maplibre-gl';
import { buildOfflineStyle, styleUrlForTheme } from './MapView';
import { isOfflineRequested } from '../lib/offlineMode';
import { t } from '../lib/i18n';
import { Icon } from './Icons';

maplibregl.setWorkerUrl(maplibreWorkerUrl);

interface TrackMapProps {
  /** Coordenadas [lon, lat] del recorrido grabado. */
  points: Array<[number, number]>;
  /** Coordenadas [lon, lat] del trayecto planificado (opcional). */
  plannedPoints?: Array<[number, number]>;
  ariaLabel: string;
  recordedLabel?: string;
  plannedLabel?: string;
  className?: string;
  /** Permite arrastrar, hacer zoom y muestra controles (+ / − / encuadrar). */
  interactive?: boolean;
  /** Si se entrega, tocar el mapa (sin ser interactivo) llama esta función (p. ej. abrir ampliado). */
  onActivate?: () => void;
  openMapAria?: string;
}

function lineData(points: Array<[number, number]>) {
  return {
    type: 'Feature' as const,
    properties: {},
    geometry: { type: 'LineString' as const, coordinates: points },
  };
}

function pointData(point: [number, number] | null) {
  return {
    type: 'FeatureCollection' as const,
    features: point
      ? [{ type: 'Feature' as const, properties: {}, geometry: { type: 'Point' as const, coordinates: point } }]
      : [],
  };
}

function boundsOf(points: Array<[number, number]>) {
  let minLat = Infinity;
  let maxLat = -Infinity;
  let minLon = Infinity;
  let maxLon = -Infinity;
  for (const [lon, lat] of points) {
    minLat = Math.min(minLat, lat);
    maxLat = Math.max(maxLat, lat);
    minLon = Math.min(minLon, lon);
    maxLon = Math.max(maxLon, lon);
  }
  if (!Number.isFinite(minLat) || !Number.isFinite(minLon)) return null;
  const padLat = Math.max(0.00035, (maxLat - minLat) * 0.18);
  const padLon = Math.max(0.00035, (maxLon - minLon) * 0.18);
  return [
    [minLon - padLon, minLat - padLat],
    [maxLon + padLon, maxLat + padLat],
  ] as [[number, number], [number, number]];
}

/** Mapa estático con el recorrido grabado y, si existe, el trayecto planificado. */
export function TrackMap({
  points,
  plannedPoints,
  ariaLabel,
  recordedLabel,
  plannedLabel,
  className = '',
  interactive = false,
  onActivate,
  openMapAria,
}: TrackMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const pointsRef = useRef(points);
  const plannedRef = useRef(plannedPoints ?? []);
  const showRecordedRef = useRef(true);
  const showPlannedRef = useRef(true);
  const [ready, setReady] = useState(false);
  const [showRecorded, setShowRecorded] = useState(true);
  const [showPlanned, setShowPlanned] = useState(true);
  const hasPlanned = Boolean(plannedPoints && plannedPoints.length >= 2);
  const key = useMemo(
    () =>
      `${points.length}:${points[0]?.[0] ?? ''},${points[0]?.[1] ?? ''}:${points[points.length - 1]?.[0] ?? ''},${points[points.length - 1]?.[1] ?? ''}|${plannedPoints?.length ?? 0}:${plannedPoints?.[0]?.[0] ?? ''}:${plannedPoints?.[plannedPoints.length - 1]?.[0] ?? ''}`,
    [points, plannedPoints],
  );
  pointsRef.current = points;
  plannedRef.current = plannedPoints ?? [];
  showRecordedRef.current = showRecorded;
  showPlannedRef.current = showPlanned;

  const applyPoints = () => {
    const map = mapRef.current;
    if (!map) return;
    const pts = pointsRef.current;
    const planned = plannedRef.current;
    const lineSource = map.getSource('xt5-track-line') as GeoJSONSource | undefined;
    const startSource = map.getSource('xt5-track-start') as GeoJSONSource | undefined;
    const endSource = map.getSource('xt5-track-end') as GeoJSONSource | undefined;
    const plannedSource = map.getSource('xt5-planned-line') as GeoJSONSource | undefined;
    if (lineSource && startSource && endSource) {
      lineSource.setData(lineData(pts) as never);
      startSource.setData(pointData(pts[0] ?? null) as never);
      endSource.setData(pointData(pts[pts.length - 1] ?? null) as never);
    }
    if (plannedSource) plannedSource.setData(lineData(planned) as never);
    const visibleRecorded = showRecordedRef.current ? pts : [];
    const visiblePlanned = showPlannedRef.current ? planned : [];
    const all = [...visibleRecorded, ...visiblePlanned];
    const bounds = boundsOf(all.length >= 2 ? all : all.length === 1 ? [all[0], all[0]] : []);
    if (bounds) {
      try {
        map.fitBounds(bounds, { padding: 24, duration: 0, maxZoom: 15 });
      } catch {
        // El contenedor puede no tener tamaño todavía.
      }
    }
    if (map.getLayer('xt5-track-line-layer')) {
      map.setLayoutProperty('xt5-track-line-layer', 'visibility', showRecordedRef.current ? 'visible' : 'none');
      map.setLayoutProperty('xt5-track-start-layer', 'visibility', showRecordedRef.current ? 'visible' : 'none');
      map.setLayoutProperty('xt5-track-end-layer', 'visibility', showRecordedRef.current ? 'visible' : 'none');
    }
    if (map.getLayer('xt5-planned-line-layer')) {
      map.setLayoutProperty('xt5-planned-line-layer', 'visibility', showPlannedRef.current ? 'visible' : 'none');
    }
  };

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return undefined;
    let disposed = false;
    let styleRetries = 0;
    let styleReady = false;
    const offlineStart = isOfflineRequested();
    const map = new maplibregl.Map({
      container,
      style: offlineStart ? buildOfflineStyle() : styleUrlForTheme(),
      center: [-64.5, -34.5],
      zoom: 3.6,
      interactive,
      attributionControl: false,
      dragRotate: false,
      pitchWithRotate: false,
      touchZoomRotate: true,
    });
    if (interactive) {
      try {
        map.touchZoomRotate.disableRotation();
      } catch {
        // ignorar
      }
    }
    mapRef.current = map;

    const addLayers = () => {
      if (disposed) return;
      styleReady = true;
      const pts = pointsRef.current;
      const planned = plannedRef.current;
      if (!map.getSource('xt5-planned-line')) {
        map.addSource('xt5-planned-line', { type: 'geojson', data: lineData(planned) as never });
      }
      if (!map.getLayer('xt5-planned-line-layer')) {
        map.addLayer({
          id: 'xt5-planned-line-layer',
          type: 'line',
          source: 'xt5-planned-line',
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: { 'line-color': '#7FD7FF', 'line-width': 3, 'line-dasharray': [2, 2], 'line-opacity': 0.95 },
        });
      }
      if (!map.getSource('xt5-track-line')) {
        map.addSource('xt5-track-line', { type: 'geojson', data: lineData(pts) as never });
      }
      if (!map.getSource('xt5-track-start')) {
        map.addSource('xt5-track-start', { type: 'geojson', data: pointData(pts[0] ?? null) as never });
      }
      if (!map.getSource('xt5-track-end')) {
        map.addSource('xt5-track-end', { type: 'geojson', data: pointData(pts[pts.length - 1] ?? null) as never });
      }
      if (!map.getLayer('xt5-track-line-layer')) {
        map.addLayer({
          id: 'xt5-track-line-layer',
          type: 'line',
          source: 'xt5-track-line',
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: { 'line-color': '#FF6A1A', 'line-width': 4 },
        });
      }
      if (!map.getLayer('xt5-track-start-layer')) {
        map.addLayer({
          id: 'xt5-track-start-layer',
          type: 'circle',
          source: 'xt5-track-start',
          paint: {
            'circle-radius': 6,
            'circle-color': '#F4EFE6',
            'circle-stroke-color': '#0B0C0E',
            'circle-stroke-width': 2,
          },
        });
      }
      if (!map.getLayer('xt5-track-end-layer')) {
        map.addLayer({
          id: 'xt5-track-end-layer',
          type: 'circle',
          source: 'xt5-track-end',
          paint: {
            'circle-radius': 6,
            'circle-color': '#FF6A1A',
            'circle-stroke-color': '#0B0C0E',
            'circle-stroke-width': 2,
          },
        });
      }
      // El plan (celeste punteado) va por encima del recorrido para que ambos se vean juntos.
      try {
        if (map.getLayer('xt5-planned-line-layer') && map.getLayer('xt5-track-start-layer')) {
          map.moveLayer('xt5-planned-line-layer', 'xt5-track-start-layer');
        }
      } catch {
        // ignorar
      }
      setReady(true);
      applyPoints();
    };

    const fallback = () => {
      if (disposed || styleRetries > 0) return;
      styleRetries += 1;
      try {
        map.setStyle(buildOfflineStyle());
      } catch {
        // Sin pack offline: queda el fondo del mapa.
      }
    };

    const failTimer = window.setTimeout(() => {
      if (!styleReady) fallback();
    }, 5500);

    map.on('style.load', addLayers);
    map.on('error', () => {
      if (!styleReady) fallback();
    });

    return () => {
      disposed = true;
      window.clearTimeout(failTimer);
      mapRef.current = null;
      try {
        map.remove();
      } catch {
        // ignorar
      }
    };
  }, []);

  useEffect(() => {
    if (ready) applyPoints();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, ready, showRecorded, showPlanned]);

  return (
    <div className={`track-map-wrap ${className}`.trim()}>
      <div
        ref={containerRef}
        className={`track-map ${ready ? 'is-ready' : ''} ${onActivate && !interactive ? 'is-clickable' : ''}`.trim()}
        role={interactive ? 'region' : onActivate ? 'button' : 'img'}
        tabIndex={onActivate && !interactive ? 0 : undefined}
        aria-label={onActivate && !interactive ? openMapAria || ariaLabel : ariaLabel}
        onClick={() => {
          if (onActivate && !interactive) onActivate();
        }}
        onKeyDown={(event) => {
          if (!onActivate || interactive) return;
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            onActivate();
          }
        }}
      />
      {hasPlanned ? (
        <div className="track-map__toggles">
          <button
            type="button"
            className={`track-map__toggle ${showRecorded ? 'is-on' : ''}`.trim()}
            onClick={() => setShowRecorded((v) => !v)}
            aria-pressed={showRecorded}
          >
            {recordedLabel || 'Recorrido'}
          </button>
          <button
            type="button"
            className={`track-map__toggle track-map__toggle--plan ${showPlanned ? 'is-on' : ''}`.trim()}
            onClick={() => setShowPlanned((v) => !v)}
            aria-pressed={showPlanned}
          >
            {plannedLabel || 'Plan'}
          </button>
        </div>
      ) : null}
      {interactive ? (
        <div className="track-map__zoom" role="group" aria-label={t('map.controlsAria')}>
          <button
            type="button"
            className="track-map__zoom-btn"
            onClick={() => mapRef.current?.zoomIn({ duration: 220 })}
            disabled={!ready}
            aria-label={t('map.zoomIn')}
            title={t('map.zoomInTitle')}
          >
            <Icon name="plus" size={20} />
          </button>
          <button
            type="button"
            className="track-map__zoom-btn"
            onClick={() => mapRef.current?.zoomOut({ duration: 220 })}
            disabled={!ready}
            aria-label={t('map.zoomOut')}
            title={t('map.zoomOutTitle')}
          >
            <Icon name="minus" size={20} />
          </button>
          <button
            type="button"
            className="track-map__zoom-btn"
            onClick={() => applyPoints()}
            disabled={!ready}
            aria-label={t('map.fit')}
            title={t('map.fitTitle')}
          >
            <Icon name="fit" size={19} />
          </button>
        </div>
      ) : null}
    </div>
  );
}
