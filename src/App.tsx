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
import { SavedTripsModal } from './components/SavedTripsModal';
import { SaveTripModal } from './components/SaveTripModal';
import { EstadoSection } from './components/EstadoSection';
import { AutonomiaSection } from './components/AutonomiaSection';
import { AtajosSection } from './components/AtajosSection';
import { AjustesSection } from './components/AjustesSection';
import { ApkGarage } from './components/apk/ApkGarage';
import { ApkTrip } from './components/apk/ApkTrip';
import { ApkSettings } from './components/apk/ApkSettings';
import { AppFooter } from './components/AppFooter';
import { HomeModal } from './components/HomeModal';
import { BrandMark, Icon, type IconName } from './components/Icons';
import { useTelemetry } from './hooks/useTelemetry';
import { useAmbientTheme, useNativeTrip } from './hooks/useNative';
import { isApkUi, isNativeAndroid, Xt5Native } from './lib/native';
import { loadPcSyncConfig, syncTripsToPc } from './lib/pcSync';
import {
  clearHome,
  isNetworkOffline,
  isOfflineForced,
  loadHome,
  saveHome,
  setOfflineForced,
  setRuntimeOffline,
  type HomeLocation,
} from './lib/offlineMode';
import { SECTIONS, type SectionKey } from './navigation';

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

type ModalState = null | 'saved' | 'save';

const NAV_ICONS: Record<SectionKey, IconName> = {
  estado: 'gauge',
  ruta: 'route',
  viaje: 'clock',
  autonomia: 'battery',
  atajos: 'controls',
  ajustes: 'settings',
};

const APK_SECTIONS: ReadonlyArray<{ key: SectionKey; label: string }> = [
  { key: 'estado', label: 'Garaje' },
  { key: 'ruta', label: 'Ruta' },
  { key: 'viaje', label: 'Viaje' },
  { key: 'ajustes', label: 'Ajustes' },
];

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

function getCurrentGps(): Promise<{ lon: number; lat: number }> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      reject(new PlannerError('Este dispositivo no permite obtener la ubicación. Elegí el punto en el mapa.', 'gps_unavailable'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) => {
        resolve({
          lon: Number(position.coords.longitude.toFixed(6)),
          lat: Number(position.coords.latitude.toFixed(6)),
        });
      },
      (error) => {
        if (error.code === 1) {
          reject(new PlannerError('No diste permiso de ubicación. Podés elegir el punto en el mapa.', 'gps_denied'));
        } else if (error.code === 2) {
          reject(new PlannerError('Sin señal GPS. Salí a un lugar despejado y probá de nuevo, o elegí el punto en el mapa.', 'gps_unavailable'));
        } else {
          reject(new PlannerError('El GPS tardó demasiado. Probá de nuevo o elegí el punto en el mapa.', 'gps_timeout'));
        }
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 15000 },
    );
  });
}

function buildTurnCues(geometry: Array<[number, number]>): Array<{ atM: number; dir: 'L' | 'R' }> {
  if (geometry.length < 3) return [];
  const cues: Array<{ atM: number; dir: 'L' | 'R' }> = [];
  const bearing = (a: [number, number], b: [number, number]) => {
    const latMid = (((a[1] + b[1]) / 2) * Math.PI) / 180;
    return Math.atan2(b[1] - a[1], (b[0] - a[0]) * Math.cos(latMid));
  };
  const norm = (v: number) => {
    let x = v;
    while (x > Math.PI) x -= 2 * Math.PI;
    while (x < -Math.PI) x += 2 * Math.PI;
    return x;
  };
  let cumulative = 0;
  let lastCue = -999;
  for (let i = 1; i < geometry.length - 1; i += 1) {
    const a = geometry[i - 1];
    const b = geometry[i];
    const c = geometry[i + 1];
    cumulative += metersBetween(a[0], a[1], b[0], b[1]);
    const delta = norm(bearing(b, c) - bearing(a, b));
    if (Math.abs(delta) > 0.62 && cumulative - lastCue > 25) {
      cues.push({ atM: Math.round(cumulative), dir: delta > 0 ? 'L' : 'R' });
      lastCue = cumulative;
      if (cues.length >= 80) break;
    }
  }
  return cues;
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
  const [section, setSection] = useState<SectionKey>('estado');
  const [toast, setToast] = useState<ToastState | null>(null);
  const [offlineForced, setOfflineForcedState] = useState(() => isOfflineForced());
  const [online, setOnline] = useState(() => !isNetworkOffline());
  const [mapOffline, setMapOffline] = useState(false);
  const [home, setHome] = useState<HomeLocation | null>(() => loadHome());
  const [homeModalOpen, setHomeModalOpen] = useState(false);
  const [homePick, setHomePick] = useState(false);
  const [goingHome, setGoingHome] = useState(false);
  const pendingGoHomeRef = useRef(false);
  const panelScrollRef = useRef<HTMLDivElement>(null);
  const mainRef = useRef<HTMLElement>(null);
  const telemetry = useTelemetry();
  const apkMode = isApkUi();
  const apkTrip = useNativeTrip();
  const ambient = useAmbientTheme();
  const [stoppingTrip, setStoppingTrip] = useState(false);
  const previewTheme =
    !apkMode || typeof window === 'undefined'
      ? null
      : new URLSearchParams(window.location.search).get('theme');
  const apkTheme: 'light' | 'dark' = previewTheme === 'dark' || previewTheme === 'light' ? previewTheme : ambient.theme;
  const navItems = apkMode ? APK_SECTIONS : SECTIONS;

  const loading = phase === 'loading';
  const effectiveOffline = offlineForced || !online || mapOffline;

  useEffect(() => {
    saveDraft(draft);
  }, [draft]);

  useEffect(() => {
    const onOnline = () => setOnline(true);
    const onOffline = () => setOnline(false);
    const syncForced = () => setOfflineForcedState(isOfflineForced());
    const onStorage = (event: StorageEvent) => {
      if (event.key === null || event.key === 'xt5.offlineMaps') syncForced();
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    window.addEventListener('xt5-offline-change', syncForced as EventListener);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('xt5-offline-change', syncForced as EventListener);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  useEffect(() => {
    saveSettings(settings);
  }, [settings]);

  useEffect(() => {
    panelScrollRef.current?.scrollTo({ top: 0, behavior: 'auto' });
  }, [view, result?.id, section]);

  useEffect(() => {
    mainRef.current?.scrollTo({ top: 0, behavior: 'auto' });
  }, [section]);

  const showToast = useCallback((message: string, tone: ToastState['tone'] = 'info') => {
    setToast({ id: Date.now() + Math.random(), message, tone });
  }, []);

  const handleToggleOffline = useCallback(
    (value: boolean) => {
      if (!value) setRuntimeOffline(false);
      setOfflineForced(value);
      setOfflineForcedState(value);
      showToast(
        value
          ? 'Mapas offline activados: mapa, búsqueda y ruteo de Tandil sin internet.'
          : 'Mapas offline desactivados. Si no hay conexión se usan igual.',
        'info',
      );
    },
    [showToast],
  );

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
    if (homePick) return { index: -1, label: 'tu Casa' };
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
  }, [homePick, pickIndex, draft.waypoints, draft.roundTrip]);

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
    if (homePick) {
      setHomePick(false);
      const lon = Number(clickedLon.toFixed(6));
      const lat = Number(clickedLat.toFixed(6));
      let label = `Casa (${lat.toFixed(4)}, ${lon.toFixed(4)})`;
      try {
        const resolved = await reverseGeocode(lon, lat);
        if (resolved) label = `Casa · ${resolved}`;
      } catch {
        // Queda la etiqueta con coordenadas.
      }
      saveHomeLocation({ label, name: 'Casa', lon, lat });
      return;
    }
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

  const saveHomeLocation = (location: HomeLocation) => {
    const ok = saveHome(location);
    setHome(location);
    setHomeModalOpen(false);
    setHomePick(false);
    showToast(ok ? 'Casa guardada en este teléfono.' : 'No pudimos guardar Casa en el almacenamiento.', ok ? 'success' : 'error');
    const shouldGoHome = pendingGoHomeRef.current;
    pendingGoHomeRef.current = false;
    if (shouldGoHome) void handleGoHome(location);
  };

  const handleEditHome = () => {
    pendingGoHomeRef.current = false;
    setHomeModalOpen(true);
  };

  const handleClearHome = () => {
    clearHome();
    setHome(null);
    pendingGoHomeRef.current = false;
    showToast('Casa quitada.', 'info');
  };

  const handleGoHome = async (targetHome?: HomeLocation) => {
    const homeLocation = targetHome ?? home;
    if (!homeLocation) {
      pendingGoHomeRef.current = true;
      setHomeModalOpen(true);
      return;
    }
    if (goingHome || loading) return;
    setFormError(null);
    setErrors({});
    setPickIndex(null);
    setHomePick(false);
    setGoingHome(true);
    setPhase('loading');
    try {
      const coords = await getCurrentGps();
      const lon = Number(coords.lon.toFixed(6));
      const lat = Number(coords.lat.toFixed(6));
      if (metersBetween(lon, lat, homeLocation.lon, homeLocation.lat) < 12) {
        setGoingHome(false);
        showToast('Ya estás en Casa. No hace falta calcular recorrido.', 'info');
        return;
      }
      let startLabel = `Mi ubicación (${lat.toFixed(4)}, ${lon.toFixed(4)})`;
      try {
        const resolved = await reverseGeocode(lon, lat);
        if (resolved) startLabel = resolved;
      } catch {
        // Queda la etiqueta con coordenadas.
      }
      const startWaypoint: Waypoint = {
        id: newId('wp'),
        label: startLabel,
        name: shortPlaceName(startLabel) || 'Mi ubicación',
        lon,
        lat,
      };
      const homeWaypoint: Waypoint = {
        id: newId('wp'),
        label: homeLocation.label || 'Casa',
        name: homeLocation.name || 'Casa',
        lon: homeLocation.lon,
        lat: homeLocation.lat,
      };
      const nextDraft: PlanDraft = { ...draft, waypoints: [startWaypoint, homeWaypoint], roundTrip: false, optimizeOrder: false };
      setDraft(nextDraft);
      setSection('ruta');
      const plan = await planTrip({
        waypoints: [startWaypoint, homeWaypoint],
        roundTrip: false,
        optimizeOrder: false,
        preference: draft.preference || 'balanced',
        settings,
        weather: null,
        forceOffline: true,
      });
      setDraft((prev) => ({
        ...prev,
        waypoints: plan.plan.waypoints.map((w) => ({ ...w })),
        roundTrip: false,
        optimizeOrder: false,
      }));
      setResult(plan);
      setSelectedOptionId(plan.selectedOptionId);
      setView('result');
      setSection('ruta');
      showToast('Recorrido a Casa calculado sin conexión. Revisalo y tocá Comenzar viaje.', 'success');
    } catch (error) {
      const message =
        error instanceof PlannerError
          ? error.message
          : error instanceof Error && error.message
            ? error.message
            : 'No pudimos calcular el recorrido a Casa. Probá de nuevo.';
      setFormError(message);
      showToast(message, 'error');
    } finally {
      setPhase('idle');
      setGoingHome(false);
    }
  };

  type CalcOverrides = { draft?: PlanDraft; settings?: ScooterSettings; forceOffline?: boolean };

  const handleCalculate = async (overrides?: CalcOverrides) => {
    if (loading) return;
    const snapshot = overrides?.draft ?? draft;
    const currentSettings = overrides?.settings ?? settings;
    const offlineNow = Boolean(overrides?.forceOffline) || effectiveOffline;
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
      if (!offlineNow && currentSettings.useWeather) {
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
        forceOffline: offlineNow,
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
      if (plan.source === 'offline' && !offlineNow) {
        showToast('No respondió el servicio online. Calculamos con el mapa offline de Tandil.', 'info');
      } else if (!offlineNow && currentSettings.useWeather && !weather) {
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
    if (!changed) {
      showToast('Ajustes guardados.', 'success');
      return;
    }
    if (result) {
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
    setSection('ruta');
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

  // Barras del sistema (estado/navegación) a tono con el tema claro u oscuro.
  useEffect(() => {
    if (!apkMode || !isNativeAndroid()) return;
    void Xt5Native.setSystemBars({ theme: apkTheme }).catch(() => undefined);
  }, [apkMode, apkTheme]);

  // Al volver de una notificación o abrir la app con un viaje activo, mostrar el tablero de parada.
  useEffect(() => {
    if (!apkMode) return;
    if (apkTrip.trip?.active && !apkTrip.trip.selfTest) setSection('viaje');
  }, [apkMode, apkTrip.trip?.active, apkTrip.trip?.selfTest]);

  const handleStartFreeTrip = async () => {
    if (!apkMode) return;
    if (telemetry.demo) telemetry.disconnect();
    const ok = await apkTrip.startTrip({ routeName: 'Viaje libre' });
    if (ok) {
      setSection('viaje');
      if (isNativeAndroid()) void Xt5Native.vibrate({ pattern: 'short' }).catch(() => undefined);
    } else {
      showToast('No se pudo iniciar el viaje. Revisá permisos de ubicación y Bluetooth.', 'error');
    }
  };

  const handleStartPlannedTrip = async () => {
    if (!apkMode || !result || !selectedOption) return;
    if (telemetry.demo) telemetry.disconnect();
    const ok = await apkTrip.startTrip({
      plannedDistanceM: selectedOption.distanceM,
      plannedDurationS: selectedOption.timeS,
      plannedEndBatteryPct: selectedOption.batteryEndPct,
      routeName: result.title || 'Recorrido',
      turns: JSON.stringify(buildTurnCues(selectedOption.geometry)),
    });
    if (ok) {
      setSection('viaje');
      if (isNativeAndroid()) void Xt5Native.vibrate({ pattern: 'right' }).catch(() => undefined);
    } else {
      showToast('No se pudo iniciar el viaje. Revisá permisos de ubicación y Bluetooth.', 'error');
    }
  };

  const handleStopTrip = async () => {
    if (stoppingTrip) return;
    setStoppingTrip(true);
    await apkTrip.stopTrip();
    setStoppingTrip(false);
    if (isNativeAndroid()) void Xt5Native.vibrate({ pattern: 'arrive' }).catch(() => undefined);
    showToast('Viaje guardado en el teléfono.', 'success');
    const pcCfg = loadPcSyncConfig();
    if (pcCfg) {
      void syncTripsToPc(pcCfg)
        .then((res) => {
          if (res.sent > 0) showToast(`Sincronizado con la PC (${res.sent} viaje${res.sent === 1 ? '' : 's'}).`, 'success');
        })
        .catch(() => undefined);
    }
  };

  useEffect(() => {
    if (!apkMode || !isNativeAndroid()) return undefined;
    const checkShortcut = async () => {
      try {
        const res = await Xt5Native.getLaunchAction();
        if (res.action === 'free_trip') {
          await handleStartFreeTrip();
        } else if (res.action === 'open_trip') {
          setSection('viaje');
        }
      } catch {
        // ignorar
      }
    };
    void checkShortcut();
    const onVisible = () => {
      if (document.visibilityState === 'visible') void checkShortcut();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [apkMode]);

  const toastIcon = toast?.tone === 'success' ? 'check' : toast?.tone === 'error' ? 'warning' : 'info';
  const connected = telemetry.status === 'connected';
  const navBattery = telemetry.liveBatteryPct ?? telemetry.store.latest.battery;
  const connectionAria = connected
    ? `Ir a Estado del XT5 (${telemetry.demo ? 'demo' : 'en vivo'}${navBattery !== null ? `, batería ${navBattery} %` : ''})`
    : telemetry.status === 'connecting'
      ? 'Ir a Estado del XT5 (conectando)'
      : 'Ir a Estado del XT5 para conectar el EROBOT';

  return (
    <div className={`cc-app ${apkMode ? 'apk' : ''}`} data-theme={apkMode ? apkTheme : undefined}>
      <header className="cc-header">
        <button
          type="button"
          className="cc-brand"
          onClick={() => setSection('estado')}
          aria-label="XT5 Control, ir a Estado"
        >
          <BrandMark size={38} />
          <span className="cc-brand__text">
            <strong>XT5 Control</strong>
            <small>Vortex XT5 Dual Pro</small>
          </span>
        </button>

        <nav className="cc-nav" aria-label="Secciones principales">
          {navItems.map((item) => {
            const active = section === item.key;
            return (
              <button
                key={item.key}
                type="button"
                className={`cc-nav__tab ${active ? 'is-active' : ''}`}
                aria-current={active ? 'page' : undefined}
                onClick={() => setSection(item.key)}
              >
                <Icon name={NAV_ICONS[item.key]} size={18} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <button
          type="button"
          className={`cc-conn ${connected ? 'is-live' : ''}`}
          onClick={() => setSection('estado')}
          aria-label={connectionAria}
        >
          <span className={`cc-live-dot ${connected ? 'is-on' : ''}`} aria-hidden="true" />
          <span className="cc-conn__label">
            {connected
              ? telemetry.demo
                ? 'Demo'
                : 'En vivo'
              : telemetry.status === 'connecting'
                ? 'Conectando…'
                : 'Conectar XT5'}
          </span>
          {connected && navBattery !== null ? <span className="cc-conn__battery">{navBattery} %</span> : null}
        </button>
      </header>

      <main
        ref={mainRef}
        className={`cc-main ${section === 'ruta' ? 'cc-main--route' : ''} ${apkMode ? 'apk-main' : ''}`}
      >
        {section === 'estado' && !apkMode ? (
          <EstadoSection telemetry={telemetry} settings={settings} onNavigate={setSection} />
        ) : null}

        {section === 'estado' && apkMode ? (
          <ApkGarage
            telemetry={telemetry}
            settings={settings}
            lastTrip={apkTrip.lastTrip}
            tripActive={Boolean(apkTrip.trip?.active)}
            onPlanTrip={() => setSection('ruta')}
            onStartFreeTrip={() => void handleStartFreeTrip()}
            onOpenSummary={() => setSection('viaje')}
            home={home}
            goingHome={goingHome}
            onGoHome={() => void handleGoHome()}
            onEditHome={handleEditHome}
          />
        ) : null}

        {section === 'viaje' && apkMode ? (
          <ApkTrip
            trip={apkTrip.trip}
            lastTrip={apkTrip.lastTrip}
            ble={apkTrip.ble}
            tripsCount={apkTrip.trips.length}
            stopping={stoppingTrip}
            onStop={() => void handleStopTrip()}
            onGoRoute={() => setSection('ruta')}
            onGoHome={() => void handleGoHome()}
            goingHome={goingHome}
            homeLabel={home?.name || null}
          />
        ) : null}

        {section === 'ruta' ? (
          <section className={`cc-route ${apkMode ? 'apk-route' : ''}`} aria-label="Planificar recorrido">
            <div className="panel route-panel" aria-label="Planificador de recorridos">
              <div className="route-panel__bar">
                <span className="route-panel__title">
                  <Icon name="route" size={18} />
                  Planificador
                </span>
                <div className="route-panel__actions">
                  <button
                    type="button"
                    className="btn btn--ghost btn--sm"
                    onClick={() => setActiveModal('saved')}
                    aria-label={`Abrir recorridos guardados (${trips.length})`}
                  >
                    <Icon name="bookmark" size={16} />
                    <span>Guardados</span>
                    {trips.length > 0 ? <span className="route-panel__count">{trips.length}</span> : null}
                  </button>
                  <button
                    type="button"
                    className="icon-btn icon-btn--bordered"
                    onClick={() => setSection('ajustes')}
                    aria-label="Abrir ajustes del XT5"
                    title="Ajustes del XT5"
                  >
                    <Icon name="settings" size={18} />
                  </button>
                </div>
              </div>
              <div
                className="panel-scroll route-panel__scroll"
                id="panel-main"
                ref={panelScrollRef}
                role="region"
                aria-label="Contenido del planificador"
              >
                {isResultView && result && selectedOption ? (
                  <ResultsPanel
                    result={result}
                    option={selectedOption}
                    onSelectOption={handleSelectOption}
                    onEdit={handleEdit}
                    onSave={handleOpenSave}
                    onExport={handleExport}
                    onOpenSettings={() => setSection('ajustes')}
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
                    onOpenSettings={() => setSection('ajustes')}
                    onCalculate={() => void handleCalculate()}
                    onCalculateOffline={() => void handleCalculate({ forceOffline: true })}
                    offlineActive={effectiveOffline}
                    onLoadExample={handleLoadExample}
                    liveBatteryPct={telemetry.liveBatteryPct}
                    telemetryConnected={connected}
                    onUseLiveBattery={() => {
                      if (telemetry.liveBatteryPct !== null) applyLiveBattery(telemetry.liveBatteryPct);
                    }}
                    onOpenTelemetry={() => setSection('estado')}
                  />
                )}
                <AppFooter note="Datos de OpenStreetMap, BRouter y Open-Meteo" />
              </div>
            </div>
            <div className="map-region" aria-label="Mapa del recorrido">
              <MapView
                markers={markers}
                routes={mapRoutes}
                selectedRouteId={isResultView && selectedOption ? selectedOption.id : null}
                pickMode={pickMode}
                onMapClick={(lon, lat) => void handleMapClick(lon, lat)}
                onCancelPick={() => {
                  if (homePick) {
                    setHomePick(false);
                    pendingGoHomeRef.current = false;
                  } else {
                    setPickIndex(null);
                  }
                }}
                fitKey={fitKey}
                legendVisible={isResultView}
                onOfflineChange={setMapOffline}
              />
            </div>
            {apkMode && isResultView && result && selectedOption ? (
              <div className="apk-start-cta">
                <div className="apk-start-cta__info">
                  <span>Plan listo</span>
                  <strong>
                    {(selectedOption.distanceM / 1000).toFixed(1)} km · {Math.round(selectedOption.timeS / 60)} min ·
                    llegás con {Math.round(selectedOption.batteryEndPct)}%
                  </strong>
                </div>
                <button type="button" className="apk-btn apk-btn--primary" onClick={() => void handleStartPlannedTrip()}>
                  Comenzar viaje
                </button>
              </div>
            ) : null}
          </section>
        ) : null}

        {section === 'autonomia' && !apkMode ? (
          <AutonomiaSection telemetry={telemetry} settings={settings} onNavigate={setSection} />
        ) : null}

        {section === 'atajos' && !apkMode ? <AtajosSection /> : null}

        {section === 'ajustes' && !apkMode ? (
          <AjustesSection
            settings={settings}
            telemetry={telemetry}
            onSave={handleSaveSettings}
            offlineForced={offlineForced}
            onToggleOffline={handleToggleOffline}
            offlineActive={effectiveOffline}
          />
        ) : null}

        {section === 'ajustes' && apkMode ? (
          <ApkSettings
            themeMode={ambient.mode}
            setThemeMode={ambient.setMode}
            theme={apkTheme}
            offlineForced={offlineForced}
            onToggleOffline={handleToggleOffline}
            offlineActive={effectiveOffline}
          />
        ) : null}
      </main>

      <nav className="cc-bottom-nav" aria-label="Secciones principales">
        {navItems.map((item) => {
          const active = section === item.key;
          return (
            <button
              key={item.key}
              type="button"
              className={`cc-bottom-nav__tab ${active ? 'is-active' : ''}`}
              aria-current={active ? 'page' : undefined}
              onClick={() => setSection(item.key)}
            >
              <Icon name={NAV_ICONS[item.key]} size={20} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {activeModal === 'saved' ? (
        <SavedTripsModal
          trips={trips}
          onOpen={handleOpenTrip}
          onDelete={handleDeleteTrip}
          onClose={() => setActiveModal(null)}
        />
      ) : null}

      {homeModalOpen ? (
        <HomeModal
          home={home}
          bias={bias}
          onSave={saveHomeLocation}
          onPickOnMap={() => {
            setHomeModalOpen(false);
            setHomePick(true);
            setPickIndex(null);
            setSection('ruta');
            setView('plan');
            setFormError(null);
          }}
          onClear={handleClearHome}
          onClose={() => {
            setHomeModalOpen(false);
            pendingGoHomeRef.current = false;
          }}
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
