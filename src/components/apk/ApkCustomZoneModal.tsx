import { useEffect, useMemo, useRef, useState } from 'react';
import * as maplibregl from 'maplibre-gl';
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import type { PlaceSuggestion } from '../../types';
import { searchPlaces } from '../../lib/geocoding';
import { getLang, t } from '../../lib/i18n';
import { getActiveCoverage } from '../../lib/offlineMode';
import { getBestPosition } from '../../lib/geolocation';
import {
  CUSTOM_ZONE_MAX_AREA_DEG2,
  CUSTOM_ZONE_MAX_TILES,
  buildCustomZonePlan,
  createCustomMapPack,
  type CustomZoneProgress,
} from '../../lib/customZone';

maplibregl.setWorkerUrl(maplibreWorkerUrl);

const PICKER_STYLE_URL = 'https://tiles.openfreemap.org/styles/dark';
const PICKER_LIGHT_STYLE_URL = 'https://tiles.openfreemap.org/styles/positron';
function pickerStyleForTheme(): string {
  try {
    const app = typeof document !== 'undefined' ? document.querySelector('.cc-app') : null;
    return app && app.getAttribute('data-theme') === 'light' ? PICKER_LIGHT_STYLE_URL : PICKER_STYLE_URL;
  } catch {
    return PICKER_STYLE_URL;
  }
}
const DEFAULT_CENTER: [number, number] = [-64.5, -34.5];

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 MB';
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.round(bytes / 1024)} KB`;
}

interface ApkCustomZoneModalProps {
  onClose: () => void;
  onCreated: (result: { name: string; sizeBytes: number; tileCount: number; tileFailures: number }) => void;
}

export function ApkCustomZoneModal({ onClose, onCreated }: ApkCustomZoneModalProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const [mapReady, setMapReady] = useState(false);
  const [plan, setPlan] = useState<ReturnType<typeof buildCustomZonePlan> | null>(null);
  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState<PlaceSuggestion[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchTouched, setSearchTouched] = useState(false);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<CustomZoneProgress | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refreshPlan = () => {
    const map = mapRef.current;
    if (!map) return;
    try {
      const bounds = map.getBounds();
      const bbox = {
        minLon: bounds.getWest(),
        minLat: bounds.getSouth(),
        maxLon: bounds.getEast(),
        maxLat: bounds.getNorth(),
      };
      setPlan(buildCustomZonePlan(bbox));
    } catch {
      setPlan(null);
    }
  };

  const flyTo = (lon: number, lat: number, zoom = 15) => {
    const map = mapRef.current;
    if (!map) return;
    map.flyTo({ center: [lon, lat], zoom, duration: 550 });
  };

  useEffect(() => {
    if (!containerRef.current) return undefined;
    const coverage = getActiveCoverage();
    const hasPackCoverage =
      Boolean(coverage.title) &&
      coverage.bbox &&
      (coverage.bbox.maxLon - coverage.bbox.minLon < 20 || coverage.bbox.maxLat - coverage.bbox.minLat < 20);
    const map = new maplibregl.Map({
      container: containerRef.current,
      style: pickerStyleForTheme(),
      center: hasPackCoverage ? [(coverage.bbox.minLon + coverage.bbox.maxLon) / 2, (coverage.bbox.minLat + coverage.bbox.maxLat) / 2] : DEFAULT_CENTER,
      zoom: hasPackCoverage ? 13 : 4.2,
      minZoom: 3,
      maxZoom: 18,
      attributionControl: { compact: true },
    });
    mapRef.current = map;
    try {
      map.dragRotate.disable();
      map.touchZoomRotate.disableRotation();
      map.keyboard.disableRotation();
      map.getCanvas().style.touchAction = 'none';
    } catch {
      // Algunos handlers no existen en todas las versiones; no son críticos.
    }
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');

    const onLoad = () => {
      setMapReady(true);
      if (hasPackCoverage) {
        try {
          map.fitBounds(
            [
              [coverage.bbox.minLon, coverage.bbox.minLat],
              [coverage.bbox.maxLon, coverage.bbox.maxLat],
            ],
            { padding: 24, duration: 0, maxZoom: 14 },
          );
        } catch {
          // ignorar
        }
      }
      refreshPlan();
    };
    let refreshTimer: number | null = null;
    const scheduleRefreshPlan = () => {
      if (refreshTimer !== null) window.clearTimeout(refreshTimer);
      refreshTimer = window.setTimeout(() => {
        refreshTimer = null;
        refreshPlan();
      }, 90);
    };
    map.on('load', onLoad);
    map.on('moveend', scheduleRefreshPlan);

    // Si el GPS está disponible, centramos en la ubicación actual (útil si no hay pack activo).
    if (typeof navigator !== 'undefined' && navigator.geolocation && !hasPackCoverage) {
      void getBestPosition({ targetAccuracyM: 80, maxWaitMs: 7000, timeoutMs: 8000 })
        .then((position) => {
          if (mapRef.current !== map) return;
          const lon = Number(position.coords.longitude.toFixed(6));
          const lat = Number(position.coords.latitude.toFixed(6));
          if (Number.isFinite(lon) && Number.isFinite(lat)) {
            map.flyTo({ center: [lon, lat], zoom: 14, duration: 400 });
          }
        })
        .catch(() => undefined);
    }
    return () => {
      if (refreshTimer !== null) window.clearTimeout(refreshTimer);
      map.off('load', onLoad);
      map.off('moveend', scheduleRefreshPlan);
      mapRef.current = null;
      try {
        map.remove();
      } catch {
        // ignorar
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      setSuggestions([]);
      setSearching(false);
      return undefined;
    }
    let cancelled = false;
    const timer = window.setTimeout(() => {
      setSearching(true);
      const map = mapRef.current;
      const center = map ? map.getCenter() : { lng: DEFAULT_CENTER[0], lat: DEFAULT_CENTER[1] };
      void searchPlaces(q, { lon: center.lng, lat: center.lat })
        .then((list) => {
          if (cancelled) return;
          setSuggestions(list);
          setSearchTouched(true);
        })
        .catch(() => {
          if (!cancelled) {
            setSuggestions([]);
            setSearchTouched(true);
          }
        })
        .finally(() => {
          if (!cancelled) setSearching(false);
        });
    }, 380);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [query]);

  const planText = useMemo(() => {
    if (!plan) return t('packs.zoneInvalid');
    if (plan.ok) {
      return t('packs.zoneReady', {
        tiles: plan.tileCount,
        size: formatBytes(plan.estimatedBytes),
        km: Math.max(1, Math.round(plan.areaKm2)),
        zoom: plan.zooms[plan.zooms.length - 1],
      });
    }
    if (plan.tooManyTiles) {
      return t('packs.zoneTooManyTiles', { tiles: plan.tileCount, max: CUSTOM_ZONE_MAX_TILES });
    }
    if (plan.tooLargeArea) {
      const maxKm = Math.round((CUSTOM_ZONE_MAX_AREA_DEG2 * 111 * 89));
      return t('packs.zoneTooLargeArea', { km: Math.max(1, Math.round(plan.areaKm2)), max: maxKm });
    }
    return t('packs.zoneInvalid');
  }, [plan]);

  const handleLocate = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setError(t('packs.zoneLocatedError'));
      return;
    }
    setError(null);
    void getBestPosition({ targetAccuracyM: 30, maxWaitMs: 10000, timeoutMs: 10000 })
      .then((position) => {
        const lon = Number(position.coords.longitude.toFixed(6));
        const lat = Number(position.coords.latitude.toFixed(6));
        flyTo(lon, lat, 15);
      })
      .catch(() => setError(t('packs.zoneLocatedError')));
  };
  const handleDownload = async () => {
    if (!plan || !plan.ok || busy) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setError(t('packs.zoneError', { detail: t('packs.zoneOfflineError') }));
      return;
    }
    setBusy(true);
    setError(null);
    setProgress({ stage: 'graph' });
    try {
      const res = await createCustomMapPack({
        bbox: plan.bbox,
        name: name.trim() || undefined,
        onProgress: (next) => setProgress(next),
      });
      onCreated({ name: res.name, sizeBytes: res.sizeBytes, tileCount: res.tileCount, tileFailures: res.tileFailures });
    } catch (err) {
      setError(t('packs.zoneError', { detail: err instanceof Error ? err.message : String(err) }));
      setBusy(false);
    }
  };

  const progressText = (() => {
    if (!progress) return t('packs.zoneDownloading');
    if (progress.stage === 'graph') return t('packs.zoneStageGraph');
    if (progress.stage === 'places') return t('packs.zoneStagePlaces');
    const done = progress.done ?? 0;
    const total = progress.total ?? plan?.tileCount ?? 0;
    const pct = total > 0 ? Math.min(100, Math.round((done / total) * 100)) : 0;
    return t('packs.zoneStageTiles', { done, total, pct });
  })();

  return (
    <div className="apk-zone-overlay" role="dialog" aria-modal="true" aria-label={t('packs.zoneTitle')}>
      <div className="apk-zone-modal">
        <div className="apk-zone-head">
          <div>
            <span className="apk-zone-kicker">{getLang() === 'en' ? 'Offline maps' : 'Mapas offline'}</span>
            <h3>{t('packs.zoneTitle')}</h3>
            <p>{t('packs.zoneLead')}</p>
          </div>
          <button type="button" className="apk-zone-close" onClick={onClose} disabled={busy} aria-label={t('packs.zoneClose')}>
            ×
          </button>
        </div>

        <div className="apk-zone-search">
          <input
            type="search"
            inputMode="search"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setSearchTouched(false);
            }}
            placeholder={t('packs.zoneSearchPlaceholder')}
            aria-label={t('packs.zoneSearchPlaceholder')}
          />
          <button type="button" className="apk-btn apk-btn--line apk-btn--small" onClick={handleLocate} disabled={busy}>
            {t('packs.zoneLocate')}
          </button>
          {query.trim().length >= 2 && (suggestions.length > 0 || (searchTouched && !searching)) ? (
            <ul className="apk-zone-results" role="listbox" aria-label={t('packs.zoneSearchPlaceholder')}>
              {suggestions.length === 0 ? (
                <li className="apk-zone-results__empty">{t('packs.zoneSearchEmpty')}</li>
              ) : (
                suggestions.slice(0, 6).map((item) => (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setQuery(item.shortLabel || item.label);
                        setSuggestions([]);
                        setSearchTouched(false);
                        flyTo(item.lon, item.lat, 15);
                      }}
                    >
                      <b>{item.shortLabel || item.label}</b>
                      <small>{item.label}</small>
                    </button>
                  </li>
                ))
              )}
            </ul>
          ) : null}
        </div>

        <div className="apk-zone-map-wrap">
          <div ref={containerRef} className="apk-zone-map" />
          <div className="apk-zone-frame" aria-hidden="true">
            <span>{t('packs.zoneFrame')}</span>
          </div>
          {!mapReady ? <div className="apk-zone-loading">{t('packs.zoneLoadingMap')}</div> : null}
        </div>

        <div className="apk-zone-panel">
          <label className="apk-zone-name">
            <span>{t('packs.zoneNameLabel')}</span>
            <input
              type="text"
              maxLength={70}
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder={t('packs.zoneNamePlaceholder')}
              disabled={busy}
            />
          </label>
          <p className={`apk-zone-status ${plan?.ok ? 'is-ok' : 'is-warn'}`} role="status">
            {planText}
          </p>
          {plan?.ok && plan.zooms[plan.zooms.length - 1] < 16 ? (
            <p className="apk-zone-note">{t('packs.zoneZoomHint')}</p>
          ) : null}
          {busy ? (
            <div className="apk-zone-progress" role="status">
              <span>{progressText}</span>
              <div className="apk-zone-progress__bar">
                <i
                  style={{
                    width:
                      progress?.stage === 'tiles' && progress.total
                        ? `${Math.max(3, Math.round(((progress.done ?? 0) / progress.total) * 100))}%`
                        : '8%',
                  }}
                />
              </div>
            </div>
          ) : null}
          {error ? (
            <p className="apk-form-error" role="alert">
              {error}
            </p>
          ) : null}
          <div className="apk-zone-actions">
            <button type="button" className="apk-btn apk-btn--line apk-btn--small" onClick={onClose} disabled={busy}>
              {t('packs.zoneCancel')}
            </button>
            <button
              type="button"
              className="apk-btn apk-btn--primary apk-btn--small"
              onClick={() => void handleDownload()}
              disabled={!plan?.ok || busy || !mapReady}
            >
              {busy ? t('packs.zoneDownloading') : t('packs.zoneDownload')}
            </button>
          </div>
          <p className="apk-zone-note">{t('packs.zoneAttribution')}</p>
        </div>
      </div>
    </div>
  );
}
