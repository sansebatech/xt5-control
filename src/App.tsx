import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  MarkerSpec,
  PlaceSuggestion,
  PlanDraft,
  PlanResult,
  PreferredPreference,
  RouteOption,
  SavedTrip,
  ScooterSettings,
  Waypoint,
} from './types';
import { PlannerError } from './types';
import { fetchWeather } from './lib/weather';
import { reverseGeocode, searchPlaces } from './lib/geocoding';
import { planTrip } from './lib/planner';
import { downloadGpx } from './lib/gpx';
import { shortPlaceName } from './lib/format';
import { loadDraft, loadSettings, loadTrips, persistTrips, saveDraft, saveSettings } from './lib/storage';
import { MapView, type MapRoute } from './components/MapView';
import { PlanningPanel } from './components/PlanningPanel';
import { ResultsPanel } from './components/ResultsPanel';
import { SettingsModal } from './components/SettingsModal';
import { SavedTripsModal } from './components/SavedTripsModal';
import { SaveTripModal } from './components/SaveTripModal';
import { TelemetryModal } from './components/TelemetryModal';
import { ScooterStatusStrip } from './components/ScooterStatusStrip';
import { BrandMark, Icon } from './components/Icons';
import { useTelemetry } from './hooks/useTelemetry';

const MAX_WAYPOINTS = 10;
const DEFAULT_CENTER = { lon: -59.1332, lat: -37.3217 };

const EXAMPLE_WAYPOINTS: Waypoint[] = [
  {
    id: 'ex-start',
    label: 'Plaza Independencia, Tandil',
    name: 'Plaza Independencia',
    lon: -59.1368971,
    lat: -37.3286797,
  },
  {
    id: 'ex-1',
    label: 'Lago del Fuerte, Tandil',
    name: 'Lago del Fuerte',
    lon: -59.1299263,
    lat: -37.3456714,
  },
  {
    id: 'ex-2',
    label: 'Parque Independencia, Tandil',
    name: 'Parque Independencia',
    lon: -59.1365627,
    lat: -37.3411139,
  },
];

type ModalState = null | 'settings' | 'saved' | 'save' | 'telemetry';

interface ToastState {
  id: number;
  message: string;
  tone: 'success' | 'info' | 'error';
}

function newId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function isResolved(w: Waypoint): w is Waypoint & { lon: number; lat: number } {
  return typeof w.lon === 'number' && typeof w.lat === 'number' && Number.isFinite(w.lon) && Number.isFinite(w.lat);
}

function metersBetween(aLon: number, aLat: number, bLon: number, bLat: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371000;
  const dLat = toRad(bLat - aLat);
  const dLon = toRad(bLon - aLon);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(toRad(aLat)) * Math.cos(toRad(bLat)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

function buildPlanningMarkers(waypoints: Waypoint[], roundTrip: boolean): MarkerSpec[] {
  const markers: MarkerSpec[] = [];
  let stopNumber = 0;
  const lastIndex = waypoints.length - 1;
  waypoints.forEach((waypoint, index) => {
    if (!isResolved(waypoint)) return;
    const isStart = index === 0;
    const isEnd = !roundTrip && index === lastIndex && !isStart;
    let kind: MarkerSpec['kind'] = 'stop';
    let text: string;
    if (isStart) {
      kind = 'start';
      text = 'A';
    } else if (isEnd) {
      kind = 'end';
      text = 'B';
    } else {
      stopNumber += 1;
      text = String(stopNumber);
    }
    markers.push({
      id: `plan-${waypoint.id}`,
      text,
      name: waypoint.label || shortPlaceName(waypoint.name || 'Punto'),
      lon: waypoint.lon,
      lat: waypoint.lat,
      kind,
    });
  });
  return markers;
}

export default function App() {
  const [draft, setDraft] = useState<PlanDraft>(() => loadDraft());
  const [settings, setSettings] = useState<ScooterSettings>(() => loadSettings());
  const [trips, setTrips] = useState<SavedTrip[]>(() => loadTrips());
  const [result, setResult] = useState<PlanResult | null>(null);
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(null);
  const [view, setView] = useState<'plan' | 'result'>('plan');
  const [phase, setPhase] = useState<'idle' | 'loading'>('idle');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [pickIndex, setPickIndex] = useState<number | null>(null);
  const [activeModal, setActiveModal] = useState<ModalState>(null);
  const [toast, setToast] = useState<ToastState | null>(null);
  const panelScrollRef = useRef<HTMLDivElement>(null);
  const telemetry = useTelemetry();

  const loading = phase === 'loading';

  useEffect(() => {
    saveDraft(draft);
  }, [draft]);

  useEffect(() => {
    saveSettings(settings);
  }, [settings]);

  useEffect(() => {
    panelScrollRef.current?.scrollTo({ top: 0, behavior: 'auto' });
  }, [view, result?.id]);

  const showToast = useCallback((message: string, tone: ToastState['tone'] = 'info') => {
    setToast({ id: Date.now() + Math.random(), message, tone });
  }, []);

  const applyLiveBattery = useCallback(
    (pct: number) => {
      const rounded = Math.min(100, Math.max(5, Math.round(pct)));
      setSettings((prev) => ({ ...prev, batteryPct: rounded }));
      setFormError(null);
      setActiveModal(null);
      showToast(`Batería actualizada a ${rounded} % con la lectura del XT5.`, 'success');
    },
    [showToast],
  );

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), toast.tone === 'error' ? 6000 : 4200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const bias = useMemo(() => {
    const first = draft.waypoints.find(isResolved);
    return first ? { lon: first.lon, lat: first.lat } : DEFAULT_CENTER;
  }, [draft.waypoints]);

  const planningMarkers = useMemo(() => buildPlanningMarkers(draft.waypoints, draft.roundTrip), [draft.waypoints, draft.roundTrip]);

  const selectedOption = useMemo<RouteOption | null>(() => {
    if (!result) return null;
    return result.options.find((option) => option.id === selectedOptionId) || result.options[0] || null;
  }, [result, selectedOptionId]);

  const isResultView = view === 'result' && result !== null && selectedOption !== null;
  const markers = isResultView && result ? result.markers : planningMarkers;
  const mapRoutes = useMemo<MapRoute[]>(() => {
    if (!isResultView || !result) return [];
    return result.options.map((option) => ({
      optionId: option.id,
      geometry: option.geometry,
      segments: option.segments.map((segment) => ({ geometry: segment.geometry, band: segment.band })),
    }));
  }, [isResultView, result]);

  const fitKey = isResultView && result && selectedOption
    ? `result:${result.id}:${selectedOption.id}`
    : `plan:${draft.roundTrip ? 'rt' : 'ow'}:${planningMarkers
        .map((marker) => `${marker.id}:${marker.lon.toFixed(5)},${marker.lat.toFixed(5)}:${marker.text}`)
        .join('|')}`;

  const pickMode = useMemo(() => {
    if (pickIndex === null) return null;
    const waypoint = draft.waypoints[pickIndex];
    if (!waypoint) return null;
    const label =
      pickIndex === 0
        ? 'el punto de partida'
        : !draft.roundTrip && pickIndex === draft.waypoints.length - 1
          ? 'el destino'
          : `la parada ${pickIndex}`;
    return { index: pickIndex, label };
  }, [pickIndex, draft.waypoints, draft.roundTrip]);

  const clearError = (id: string) => {
    setErrors((prev) => {
      if (!(id in prev)) return prev;
      const next = { ...prev };
      delete next[id];
      return next;
    });
  };

  const setWaypointError = (id: string, message: string) => {
    setErrors((prev) => ({ ...prev, [id]: message }));
  };

  const handleTextChange = (index: number, text: string) => {
    const waypoint = draft.waypoints[index];
    if (!waypoint) return;
    setPickIndex(null);
    setFormError(null);
    clearError(waypoint.id);
    setDraft((prev) => ({
      ...prev,
      waypoints: prev.waypoints.map((w) => (w.id === waypoint.id ? { ...w, label: text, name: '', lon: null, lat: null } : w)),
    }));
  };

  const handleResolve = (index: number, suggestion: PlaceSuggestion) => {
    const waypoint = draft.waypoints[index];
    if (!waypoint) return;
    setPickIndex(null);
    setFormError(null);
    clearError(waypoint.id);
    setDraft((prev) => ({
      ...prev,
      waypoints: prev.waypoints.map((w) =>
        w.id === waypoint.id
          ? { ...w, label: suggestion.label, name: suggestion.shortLabel, lon: suggestion.lon, lat: suggestion.lat }
          : w,
      ),
    }));
  };

  const handleMove = (index: number, direction: -1 | 1) => {
    setPickIndex(null);
    setFormError(null);
    setDraft((prev) => {
      const target = index + direction;
      if (target <= 0 || target >= prev.waypoints.length) return prev;
      if (!prev.roundTrip && target >= prev.waypoints.length - 1) return prev;
      const next = [...prev.waypoints];
      const temp = next[index];
      next[index] = next[target];
      next[target] = temp;
      return { ...prev, waypoints: next };
    });
  };

  const handleRemove = (index: number) => {
    if (draft.waypoints.length <= 2) return;
    const removed = draft.waypoints[index];
    if (removed) clearError(removed.id);
    setPickIndex(null);
    setFormError(null);
    setDraft((prev) => {
      if (prev.waypoints.length <= 2) return prev;
      return { ...prev, waypoints: prev.waypoints.filter((_, i) => i !== index) };
    });
  };

  const handleAddStop = () => {
    setPickIndex(null);
    setFormError(null);
    setDraft((prev) => {
      if (prev.waypoints.length >= MAX_WAYPOINTS) return prev;
      const newWaypoint: Waypoint = { id: newId('wp'), label: '', name: '', lon: null, lat: null };
      const next = [...prev.waypoints];
      if (prev.roundTrip) {
        next.push(newWaypoint);
      } else {
        next.splice(next.length - 1, 0, newWaypoint);
      }
      return { ...prev, waypoints: next };
    });
  };

  const handlePickOnMap = (index: number) => {
    if (loading) return;
    const waypoint = draft.waypoints[index];
    if (!waypoint) return;
    setPickIndex(index);
  };

  const handleMapClick = async (clickedLon: number, clickedLat: number) => {
    if (pickIndex === null) return;
    const waypoint = draft.waypoints[pickIndex];
    setPickIndex(null);
    if (!waypoint) return;

    const lon = Number(clickedLon.toFixed(6));
    const lat = Number(clickedLat.toFixed(6));
    const fallbackLabel = `Punto en el mapa (${lat.toFixed(4)}, ${lon.toFixed(4)})`;
    const targetId = waypoint.id;
    setFormError(null);
    clearError(targetId);
    setDraft((prev) => ({
      ...prev,
      waypoints: prev.waypoints.map((w) =>
        w.id === targetId ? { ...w, label: fallbackLabel, name: 'Punto en el mapa', lon, lat } : w,
      ),
    }));

    try {
      const resolved = await reverseGeocode(lon, lat);
      if (resolved) {
        setDraft((prev) => ({
          ...prev,
          waypoints: prev.waypoints.map((w) =>
            w.id === targetId ? { ...w, label: resolved, name: shortPlaceName(resolved) } : w,
          ),
        }));
      }
    } catch {
      // Si falla la geocodificación inversa, queda la etiqueta con coordenadas.
    }
  };

  const handleLocate = async (index: number) => {
    const waypoint = draft.waypoints[index];
    if (!waypoint) return;
    const targetId = waypoint.id;
    setFormError(null);
    clearError(targetId);
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setWaypointError(targetId, 'Tu navegador no permite obtener la ubicación. Elegí el punto en el mapa.');
      return;
    }
    await new Promise<void>((resolve) => {
      navigator.geolocation.getCurrentPosition(
        async (position) => {
          const lon = Number(position.coords.longitude.toFixed(6));
          const lat = Number(position.coords.latitude.toFixed(6));
          const fallbackLabel = `Mi ubicación (${lat.toFixed(4)}, ${lon.toFixed(4)})`;
          setDraft((prev) => ({
            ...prev,
            waypoints: prev.waypoints.map((w) =>
              w.id === targetId ? { ...w, label: fallbackLabel, name: 'Mi ubicación', lon, lat } : w,
            ),
          }));
          try {
            const resolved = await reverseGeocode(lon, lat);
            if (resolved) {
              setDraft((prev) => ({
                ...prev,
                waypoints: prev.waypoints.map((w) =>
                  w.id === targetId ? { ...w, label: resolved, name: shortPlaceName(resolved) } : w,
                ),
              }));
            }
          } catch {
            // Queda la etiqueta con coordenadas.
          }
          resolve();
        },
        (error) => {
          setWaypointError(
            targetId,
            error.code === 1
              ? 'No diste permiso de ubicación. Podés elegir el punto en el mapa.'
              : 'No pudimos obtener tu ubicación. Probá de nuevo o elegilo en el mapa.',
          );
          resolve();
        },
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
      );
    });
  };

  const handleSettingsChange = (patch: Partial<ScooterSettings>) => {
    setFormError(null);
    setSettings((prev) => ({ ...prev, ...patch }));
  };

  const handleToggleRoundTrip = (value: boolean) => {
    setPickIndex(null);
    setErrors({});
    setFormError(null);
    setDraft((prev) => ({ ...prev, roundTrip: value }));
  };

  const handleToggleOptimize = (value: boolean) => {
    setPickIndex(null);
    setFormError(null);
    setDraft((prev) => ({ ...prev, optimizeOrder: value }));
  };

  const handlePreferenceChange = (preference: PreferredPreference) => {
    setFormError(null);
    setDraft((prev) => ({ ...prev, preference }));
  };

  type CalcOverrides = { draft?: PlanDraft; settings?: ScooterSettings };

  const handleCalculate = async (overrides?: CalcOverrides) => {
    if (loading) return;
    const snapshot = overrides?.draft ?? draft;
    const currentSettings = overrides?.settings ?? settings;
    setFormError(null);
    setErrors({});
    setPickIndex(null);

    if (snapshot.waypoints.length < 2) {
      setFormError('Necesitás al menos un punto de partida y un destino.');
      return;
    }

    setPhase('loading');
    try {
      const firstResolved = snapshot.waypoints.find(isResolved);
      const searchBias = firstResolved ? { lon: firstResolved.lon, lat: firstResolved.lat } : DEFAULT_CENTER;
      const working = snapshot.waypoints.map((w) => ({ ...w }));
      const nextErrors: Record<string, string> = {};

      await Promise.all(
        working.map(async (waypoint, index) => {
          if (isResolved(waypoint)) return;
          const query = waypoint.label.trim();
          if (query.length < 2) {
            nextErrors[waypoint.id] = 'Elegí una dirección de la lista o marcalo en el mapa.';
            return;
          }
          try {
            const results = await searchPlaces(query, searchBias);
            const hit = results[0];
            if (!hit) {
              nextErrors[waypoint.id] = 'No encontramos ese lugar. Probá con calle y localidad, o marcalo en el mapa.';
              return;
            }
            working[index] = {
              ...waypoint,
              label: hit.label,
              name: hit.shortLabel,
              lon: hit.lon,
              lat: hit.lat,
            };
          } catch {
            nextErrors[waypoint.id] = 'No pudimos buscar ese lugar. Probá de nuevo o marcalo en el mapa.';
          }
        }),
      );

      // Conservamos las direcciones que sí se resolvieron, aunque otras hayan fallado.
      const resolvedById = new Map(working.map((w) => [w.id, w]));
      setDraft((prev) => ({
        ...prev,
        waypoints: prev.waypoints.map((w) => resolvedById.get(w.id) ?? w),
      }));

      if (Object.keys(nextErrors).length > 0) {
        setErrors(nextErrors);
        setFormError('Revisá los puntos marcados para poder calcular el recorrido.');
        return;
      }

      // Dos puntos en la misma ubicación producen tramos vacíos.
      for (let i = 0; i < working.length; i += 1) {
        const a = working[i];
        if (!isResolved(a)) continue;
        for (let j = i + 1; j < working.length; j += 1) {
          const b = working[j];
          if (!isResolved(b)) continue;
          if (metersBetween(a.lon, a.lat, b.lon, b.lat) < 12) {
            setFormError('Hay dos puntos en la misma ubicación. Mové uno o quitalo para seguir.');
            return;
          }
        }
      }

      const start = working[0];
      if (!isResolved(start)) {
        setFormError('Elegí el punto de partida.');
        return;
      }

      let weather = null;
      if (currentSettings.useWeather) {
        try {
          weather = await fetchWeather(start.lon, start.lat);
        } catch {
          weather = null;
        }
      }

      const plan = await planTrip({
        waypoints: working,
        roundTrip: snapshot.roundTrip,
        optimizeOrder: snapshot.optimizeOrder,
        preference: snapshot.preference,
        settings: currentSettings,
        weather,
      });

      setDraft((prev) => ({
        ...prev,
        waypoints: plan.plan.waypoints,
        roundTrip: snapshot.roundTrip,
        optimizeOrder: snapshot.optimizeOrder,
        preference: snapshot.preference,
      }));
      setResult(plan);
      setSelectedOptionId(plan.selectedOptionId);
      setView('result');
      if (currentSettings.useWeather && !weather) {
        showToast('No pudimos consultar el clima. Calculamos con 20 °C y sin viento.', 'info');
      }
    } catch (error) {
      const message =
        error instanceof PlannerError
          ? error.message
          : 'No pudimos calcular el recorrido. Probá de nuevo en unos segundos.';
      setFormError(message);
      if (isResultView) showToast(message, 'error');
    } finally {
      setPhase('idle');
    }
  };

  const handleRecalculateWithLive = () => {
    const pct = telemetry.liveBatteryPct;
    if (pct === null || loading || !result) return;
    const rounded = Math.min(100, Math.max(5, Math.round(pct)));
    const nextSettings: ScooterSettings = { ...result.settings, batteryPct: rounded };
    setSettings(nextSettings);
    void handleCalculate({ draft: result.plan, settings: nextSettings });
  };

  const handleLoadExample = () => {
    if (loading) return;
    const exampleDraft: PlanDraft = {
      waypoints: EXAMPLE_WAYPOINTS.map((w) => ({ ...w })),
      roundTrip: true,
      optimizeOrder: true,
      preference: 'balanced',
    };
    setDraft(exampleDraft);
    setErrors({});
    setFormError(null);
    setPickIndex(null);
    void handleCalculate({ draft: exampleDraft });
  };

  const handleEdit = () => {
    setView('plan');
    setResult(null);
    setSelectedOptionId(null);
    setFormError(null);
    setErrors({});
    setPickIndex(null);
  };

  const handleSaveSettings = (next: ScooterSettings) => {
    const changed = JSON.stringify(next) !== JSON.stringify(settings);
    setSettings(next);
    setActiveModal(null);
    if (!changed) return;
    if (isResultView) {
      setView('plan');
      setResult(null);
      setSelectedOptionId(null);
      setFormError(null);
      showToast('Ajustes guardados. Recalculá el recorrido para actualizar tiempos y batería.', 'info');
    } else {
      showToast('Ajustes guardados.', 'success');
    }
  };

  const handleSelectOption = (id: string) => {
    setSelectedOptionId(id);
  };

  const handleOpenSave = () => {
    if (!selectedOption) return;
    setActiveModal('save');
  };

  const handleSaveTrip = (name: string): boolean => {
    if (!result || !selectedOption) return false;
    const savedOption: RouteOption = { ...selectedOption };
    const savedResult: PlanResult = {
      ...result,
      title: name,
      options: [savedOption],
      selectedOptionId: savedOption.id,
    };
    const trip: SavedTrip = {
      id: newId('trip'),
      name,
      savedAt: Date.now(),
      result: savedResult,
    };
    const combined = [trip, ...trips];
    const stored = combined.slice(0, 20);
    const ok = persistTrips(stored);
    if (!ok) return false;
    setTrips(stored);
    setActiveModal(null);
    showToast(
      stored.length < combined.length
        ? 'Recorrido guardado. Se quitó el más antiguo para mantener 20.'
        : 'Recorrido guardado. Lo encontrás en Guardados.',
      'success',
    );
    return true;
  };

  const handleOpenTrip = (trip: SavedTrip) => {
    setDraft({ ...trip.result.plan, waypoints: trip.result.plan.waypoints.map((w) => ({ ...w })) });
    setSettings({ ...trip.result.settings });
    setResult(trip.result);
    setSelectedOptionId(trip.result.selectedOptionId);
    setView('result');
    setErrors({});
    setFormError(null);
    setPickIndex(null);
    setActiveModal(null);
  };

  const handleDeleteTrip = (id: string) => {
    const next = trips.filter((trip) => trip.id !== id);
    const ok = persistTrips(next);
    if (!ok) {
      showToast('No pudimos actualizar Guardados. Probá de nuevo.', 'error');
      return;
    }
    setTrips(next);
    showToast('Recorrido eliminado.', 'info');
  };

  const handleExport = () => {
    if (!result || !selectedOption) return;
    try {
      const filename = downloadGpx(selectedOption, result.markers, result.title);
      showToast(`GPX listo: ${filename}`, 'success');
    } catch {
      showToast('No pudimos generar el archivo GPX. Probá de nuevo.', 'error');
    }
  };

  const toastIcon = toast?.tone === 'success' ? 'check' : toast?.tone === 'error' ? 'warning' : 'info';

  return (
    <div className="app">
      <aside className="panel" aria-label="Planificador de recorridos">
        <header className="topbar">
          <div className="brand">
            <BrandMark size={36} />
            <div className="brand__text">
              <span className="brand__name">ScooterMaps</span>
              <span className="brand__sub">Planificador para Vortex XT5</span>
            </div>
          </div>
          <div className="topbar__actions">
            <button
              type="button"
              className="topbar-btn"
              onClick={() => setActiveModal('saved')}
              aria-label={`Abrir recorridos guardados (${trips.length})`}
            >
              <Icon name="bookmark" size={18} />
              <span>Guardados</span>
              {trips.length > 0 ? <span className="topbar-btn__count">{trips.length}</span> : null}
            </button>
            <button
              type="button"
              className="icon-btn icon-btn--bordered"
              onClick={() => setActiveModal('settings')}
              aria-label="Abrir ajustes del XT5"
              title="Ajustes del XT5"
            >
              <Icon name="settings" size={19} />
            </button>
          </div>
        </header>

        {telemetry.status === 'connected' ? (
          <ScooterStatusStrip
            demo={telemetry.demo}
            batteryPct={telemetry.liveBatteryPct ?? telemetry.store.latest.battery}
            speedKmh={telemetry.store.latest.speedKmh}
            voltageV={telemetry.store.latest.voltageV}
            mode={telemetry.store.latest.mode}
            onOpen={() => setActiveModal('telemetry')}
          />
        ) : null}

        <div className="panel-scroll" id="panel-main" ref={panelScrollRef} role="region" aria-label="Contenido del planificador">
          {isResultView && result && selectedOption ? (
            <ResultsPanel
              result={result}
              option={selectedOption}
              onSelectOption={handleSelectOption}
              onEdit={handleEdit}
              onSave={handleOpenSave}
              onExport={handleExport}
              onOpenSettings={() => setActiveModal('settings')}
              liveBatteryPct={telemetry.liveBatteryPct}
              recalculating={loading}
              onRecalculateWithLive={handleRecalculateWithLive}
            />
          ) : (
            <PlanningPanel
              draft={draft}
              settings={settings}
              bias={bias}
              errors={errors}
              formError={formError}
              loading={loading}
              onTextChange={handleTextChange}
              onResolve={handleResolve}
              onMove={handleMove}
              onRemove={handleRemove}
              onAddStop={handleAddStop}
              onPickOnMap={handlePickOnMap}
              onLocate={handleLocate}
              onToggleRoundTrip={handleToggleRoundTrip}
              onToggleOptimize={handleToggleOptimize}
              onPreferenceChange={handlePreferenceChange}
              onSettingsChange={handleSettingsChange}
              onOpenSettings={() => setActiveModal('settings')}
              onCalculate={() => void handleCalculate()}
              onLoadExample={handleLoadExample}
              liveBatteryPct={telemetry.liveBatteryPct}
              telemetryConnected={telemetry.status === 'connected'}
              onUseLiveBattery={() => {
                if (telemetry.liveBatteryPct !== null) applyLiveBattery(telemetry.liveBatteryPct);
              }}
              onOpenTelemetry={() => setActiveModal('telemetry')}
            />
          )}

          <footer className="panel-footer">
            <span>Datos de OpenStreetMap, BRouter y Open-Meteo</span>
            <span className="panel-footer__sep" aria-hidden="true">
              ·
            </span>
            <a href="https://ar.sansebatech.com" target="_blank" rel="noopener">
              Diseñado por SansebaTech AR
            </a>
          </footer>
        </div>
      </aside>

      <div className="map-region" aria-label="Mapa del recorrido">
        <MapView
          markers={markers}
          routes={mapRoutes}
          selectedRouteId={isResultView && selectedOption ? selectedOption.id : null}
          pickMode={pickMode}
          onMapClick={(lon, lat) => void handleMapClick(lon, lat)}
          onCancelPick={() => setPickIndex(null)}
          fitKey={fitKey}
          legendVisible={isResultView}
          telemetryStatus={telemetry.status}
          telemetryDemo={telemetry.demo}
          liveBatteryPct={telemetry.liveBatteryPct}
          onOpenTelemetry={() => setActiveModal('telemetry')}
        />
      </div>

      {activeModal === 'telemetry' ? (
        <TelemetryModal
          telemetry={telemetry}
          batteryHealthPct={settings.batteryHealthPct}
          riderKg={settings.riderKg}
          cargoKg={settings.cargoKg}
          defaultBatteryPct={settings.batteryPct}
          canApplyToPlan={!isResultView}
          onApplyBattery={applyLiveBattery}
          onClose={() => setActiveModal(null)}
        />
      ) : null}

      {activeModal === 'settings' ? (
        <SettingsModal settings={settings} onSave={handleSaveSettings} onClose={() => setActiveModal(null)} />
      ) : null}

      {activeModal === 'saved' ? (
        <SavedTripsModal
          trips={trips}
          onOpen={handleOpenTrip}
          onDelete={handleDeleteTrip}
          onClose={() => setActiveModal(null)}
        />
      ) : null}

      {activeModal === 'save' && result && selectedOption ? (
        <SaveTripModal
          defaultName={result.title}
          summary={{
            timeS: selectedOption.timeS,
            distanceM: selectedOption.distanceM,
            batteryEndPct: selectedOption.batteryEndPct,
            feasible: selectedOption.feasible,
          }}
          onSave={handleSaveTrip}
          onClose={() => setActiveModal(null)}
        />
      ) : null}

      <div className="toast-region" aria-live="polite" aria-atomic="true">
        {toast ? (
          <div className={`toast toast--${toast.tone}`} key={toast.id}>
            <span className="toast__icon" aria-hidden="true">
              <Icon name={toastIcon} size={18} strokeWidth={2.3} />
            </span>
            <span className="toast__text">{toast.message}</span>
            <button type="button" className="toast__close" onClick={() => setToast(null)} aria-label="Cerrar aviso">
              <Icon name="close" size={16} />
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
