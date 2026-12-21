import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { createPortal } from 'react-dom';
import type { TelemetryController } from '../../hooks/useTelemetry';
import type { MarkerSpec, PlaceSuggestion, ScooterSettings, WeatherSnapshot } from '../../types';
import type { NativeTripLive, NativeTripSummary } from '../../lib/native';
import { modeName } from '../../lib/telemetry';
import { estimateCruiseRange } from '../../lib/range';
import { loadTelemetryPrefs } from '../../lib/storage';
import { XT5_SPECS } from '../../lib/scooter';
import { getLang, t } from '../../lib/i18n';
import { fetchWeather } from '../../lib/weather';
import { Xt5Native, isNativeAndroid } from '../../lib/native';
import {
  COCKPIT_GRID,
  COCKPIT_WIDGET_LABEL_KEYS,
  defaultWidgets,
  isCockpitWidgetId,
  loadCockpitLayout,
  reorderWidget,
  resizeWidget,
  saveCockpitLayout,
  toggleWidgetHidden,
  visibleArea,
  type CockpitLayout,
  type CockpitPreset,
  type CockpitWidgetConfig,
  type CockpitWidgetId,
} from '../../lib/cockpitLayout';
import { Icon } from '../Icons';
import { MapView, type MapRoute } from '../MapView';
import { MapSearchBox } from '../MapSearchBox';

interface ApkCockpitProps {
  telemetry: TelemetryController;
  settings: ScooterSettings;
  trip: NativeTripLive | null;
  lastTrip: NativeTripSummary | null;
  myLocation: { lon: number; lat: number } | null;
  onUserLocation: (lon: number, lat: number) => void;
  searchBias: { lon: number; lat: number };
  onUseDestination: (suggestion: PlaceSuggestion) => void;
  onPlanTrip: () => void;
  onStartFreeTrip: () => void;
  onOpenTrip: () => void;
  onOpenSummary: () => void;
}

const locale = () => (getLang() === 'en' ? 'en-US' : 'es-AR');

function fmt(value: number, digits: number): string {
  return new Intl.NumberFormat(locale(), {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(value);
}

function fmtClock(ms: number): string {
  return new Date(ms).toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit', hour12: false });
}

function fmtClockParts(ms: number): { hh: string; mm: string; date: string } {
  const date = new Date(ms);
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  let dayLabel = '';
  try {
    dayLabel = date.toLocaleDateString(locale(), { weekday: 'short', day: 'numeric', month: 'short' });
  } catch {
    dayLabel = `${date.getDate()}/${date.getMonth() + 1}`;
  }
  return { hh, mm, date: dayLabel };
}

function weatherCodeKey(code: number): string {
  if (code === 0) return 'weather.clear';
  if (code <= 2) return 'weather.partly';
  if (code === 3) return 'weather.cloudy';
  if (code === 45 || code === 48) return 'weather.fog';
  if (code >= 51 && code <= 57) return 'weather.drizzle';
  if (code >= 61 && code <= 67) return 'weather.rain';
  if (code >= 71 && code <= 77) return 'weather.snow';
  if (code >= 80 && code <= 82) return 'weather.showers';
  if (code >= 95) return 'weather.storm';
  return 'weather.variable';
}

function fmtDuration(seconds: number): string {
  const total = Math.max(0, Math.round(seconds));
  const min = Math.floor(total / 60);
  const sec = total % 60;
  return `${min}:${String(sec).padStart(2, '0')}`;
}

const GAUGE_R = 84;
const GAUGE_CIRC = 2 * Math.PI * GAUGE_R;
const GAUGE_ARC = GAUGE_CIRC * (240 / 360);
const GRID_GAP = 8;

function polar(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

function buildPreviewMarker(suggestion: PlaceSuggestion): MarkerSpec[] {
  return [
    {
      id: 'cockpit-search-preview',
      text: '?',
      name: suggestion.shortLabel || suggestion.label,
      lon: suggestion.lon,
      lat: suggestion.lat,
      kind: 'search',
    },
  ];
}

interface ResizeState {
  id: CockpitWidgetId;
  startX: number;
  startY: number;
  startW: number;
  startH: number;
  cellW: number;
  cellH: number;
}

export function ApkCockpit({
  telemetry,
  settings,
  trip,
  lastTrip,
  myLocation,
  onUserLocation,
  searchBias,
  onUseDestination,
  onPlanTrip,
  onStartFreeTrip,
  onOpenTrip,
  onOpenSummary,
}: ApkCockpitProps) {
  const { latest } = telemetry.store;
  const connected = telemetry.status === 'connected';
  const demo = telemetry.demo;
  const prefs = useMemo(() => loadTelemetryPrefs(), []);
  const [now, setNow] = useState(() => Date.now());
  const [mapOpen, setMapOpen] = useState(false);
  const [preview, setPreview] = useState<PlaceSuggestion | null>(null);
  const [previewFocus, setPreviewFocus] = useState<{ lon: number; lat: number; key: string } | null>(null);
  const [layout, setLayout] = useState<CockpitLayout>(() => loadCockpitLayout());
  const [editing, setEditing] = useState(false);
  const [dragId, setDragId] = useState<CockpitWidgetId | null>(null);
  const [dropId, setDropId] = useState<CockpitWidgetId | null>(null);
  const [weather, setWeather] = useState<WeatherSnapshot | null>(null);
  const [weatherState, setWeatherState] = useState<'idle' | 'loading' | 'error'>('idle');
  const gaugeId = useId().replace(/:/g, '');
  const overlayRef = useRef<HTMLDivElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const resizeRef = useRef<ResizeState | null>(null);
  const longPressRef = useRef<{ timer: number; x: number; y: number } | null>(null);
  const longPressFiredRef = useRef(false);

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (!mapOpen) return undefined;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMapOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [mapOpen]);

  const clearLongPress = () => {
    const pending = longPressRef.current;
    if (pending) {
      window.clearTimeout(pending.timer);
      longPressRef.current = null;
    }
  };

  useEffect(() => clearLongPress, []);

  const handleCockpitPointerDown = (event: ReactPointerEvent<HTMLElement>) => {
    if (editing || event.button === 2) return;
    const target = event.target as HTMLElement | null;
    const interactive = target?.closest('button, a, input, select, [role="button"]');
    if (interactive && !interactive.classList.contains('apk-ck-map__hit')) return;
    clearLongPress();
    longPressFiredRef.current = false;
    const timer = window.setTimeout(() => {
      longPressRef.current = null;
      longPressFiredRef.current = true;
      setEditing(true);
      if (isNativeAndroid()) void Xt5Native.vibrate({ pattern: 'short' }).catch(() => undefined);
    }, 520);
    longPressRef.current = { timer, x: event.clientX, y: event.clientY };
  };

  const handleCockpitPointerMove = (event: ReactPointerEvent<HTMLElement>) => {
    const pending = longPressRef.current;
    if (!pending) return;
    if (Math.hypot(event.clientX - pending.x, event.clientY - pending.y) > 12) clearLongPress();
  };

  const handleCockpitPointerUp = () => clearLongPress();

  const handleCockpitClickCapture = (event: ReactMouseEvent<HTMLElement>) => {
    if (longPressFiredRef.current) {
      longPressFiredRef.current = false;
      event.preventDefault();
      event.stopPropagation();
    }
  };

  const applyLayout = (updater: (prev: CockpitLayout) => CockpitLayout) => {
    setLayout((prev) => saveCockpitLayout(updater(prev)));
  };

  const setPreset = (preset: CockpitPreset) => applyLayout((prev) => ({ ...prev, preset }));
  const hideWidget = (id: CockpitWidgetId) =>
    applyLayout((prev) => ({ ...prev, widgets: toggleWidgetHidden(prev.widgets, id, true) }));
  const showWidget = (id: CockpitWidgetId) =>
    applyLayout((prev) => ({ ...prev, widgets: toggleWidgetHidden(prev.widgets, id, false) }));
  const resetWidgets = () => applyLayout((prev) => ({ ...prev, widgets: defaultWidgets() }));

  const handleDragStart = (event: ReactPointerEvent<HTMLButtonElement>, id: CockpitWidgetId) => {
    event.preventDefault();
    event.stopPropagation();
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // ignorar
    }
    setDragId(id);
    setDropId(null);
  };

  const handleDragMove = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (!dragId) return;
    const el = document.elementFromPoint(event.clientX, event.clientY);
    const target = el ? (el as HTMLElement).closest('[data-widget-id]') : null;
    const over = target ? (target as HTMLElement).dataset.widgetId : undefined;
    if (over && over !== dragId && isCockpitWidgetId(over)) setDropId(over);
    else setDropId(null);
  };

  const handleDragEnd = (event: ReactPointerEvent<HTMLButtonElement>) => {
    try {
      event.currentTarget.releasePointerCapture(event.pointerId);
    } catch {
      // ignorar
    }
    const from = dragId;
    const to = dropId;
    setDragId(null);
    setDropId(null);
    if (from && to && from !== to) {
      applyLayout((prev) => ({ ...prev, widgets: reorderWidget(prev.widgets, from, to) }));
    }
  };

  const handleResizeStart = (event: ReactPointerEvent<HTMLButtonElement>, widget: CockpitWidgetConfig) => {
    event.preventDefault();
    event.stopPropagation();
    const gridEl = gridRef.current;
    if (!gridEl) return;
    const rect = gridEl.getBoundingClientRect();
    const cellW = (rect.width - GRID_GAP * (COCKPIT_GRID.cols - 1)) / COCKPIT_GRID.cols;
    const cellH = (rect.height - GRID_GAP * (COCKPIT_GRID.rows - 1)) / COCKPIT_GRID.rows;
    resizeRef.current = {
      id: widget.id,
      startX: event.clientX,
      startY: event.clientY,
      startW: widget.w,
      startH: widget.h,
      cellW: Math.max(10, cellW),
      cellH: Math.max(10, cellH),
    };
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // ignorar
    }
  };

  const handleResizeMove = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const state = resizeRef.current;
    if (!state) return;
    const dw = Math.round((event.clientX - state.startX) / state.cellW);
    const dh = Math.round((event.clientY - state.startY) / state.cellH);
    applyLayout((prev) => ({
      ...prev,
      widgets: resizeWidget(prev.widgets, state.id, state.startW + dw, state.startH + dh),
    }));
  };

  const handleResizeEnd = (event: ReactPointerEvent<HTMLButtonElement>) => {
    try {
      event.currentTarget.releasePointerCapture(event.pointerId);
    } catch {
      // ignorar
    }
    resizeRef.current = null;
  };

  const battery = telemetry.liveBatteryPct ?? latest.battery ?? settings.batteryPct;
  const speed = connected && latest.speedKmh !== null ? latest.speedKmh : null;
  const voltage = latest.voltageV;
  const odometer = latest.odometerKm;
  const mode = latest.mode;
  const limit = latest.speedLimitKmh;
  const active = Boolean(trip?.active);
  const batteryPct = battery !== null ? Math.round(battery) : null;
  const range = estimateCruiseRange({
    speedKmh: prefs.cruiseSpeedKmh,
    motors: prefs.motors,
    totalMassKg: XT5_SPECS.scooterMassKg + settings.riderKg + settings.cargoKg,
    batteryPct: battery,
    batteryHealthPct: settings.batteryHealthPct,
    temperatureC: 20,
  });
  const modeText = mode !== null ? modeName(mode, getLang() === 'en' ? 'en' : 'es') : '--';
  const limitText = limit !== null ? `${limit} km/h` : '--';
  const stateText = connected
    ? demo
      ? t('conn.demo')
      : t('conn.live')
    : telemetry.status === 'reconnecting' || telemetry.status === 'connecting'
      ? t('conn.connecting')
      : t('cockpit.offline');
  const speedPct = speed !== null ? Math.min(1, Math.max(0, speed / 50)) : 0;
  const gaugeOffset = GAUGE_ARC * (1 - speedPct);
  const powerGlow = 0.16 + speedPct * 0.5;
  const tripProgress =
    active && trip && trip.plannedDistanceM > 0
      ? Math.min(1, Math.max(0, trip.distanceM / trip.plannedDistanceM))
      : 0;
  const weatherLat = active && typeof trip?.lat === 'number' ? trip.lat : myLocation?.lat ?? null;
  const weatherLon = active && typeof trip?.lon === 'number' ? trip.lon : myLocation?.lon ?? null;

  useEffect(() => {
    if (weatherLat === null || weatherLon === null) {
      setWeather(null);
      setWeatherState('idle');
      return undefined;
    }
    let cancelled = false;
    const controller = new AbortController();
    const load = () => {
      setWeatherState((prev) => (prev === 'error' ? 'loading' : weather ? prev : 'loading'));
      fetchWeather(weatherLon, weatherLat, null, controller.signal)
        .then((snapshot) => {
          if (cancelled) return;
          setWeather(snapshot);
          setWeatherState('idle');
        })
        .catch((err) => {
          if (cancelled || (err as Error)?.name === 'AbortError') return;
          setWeatherState('error');
        });
    };
    load();
    const timer = window.setInterval(load, 10 * 60 * 1000);
    return () => {
      cancelled = true;
      controller.abort();
      window.clearInterval(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [weatherLat, weatherLon]);

  const toggle = (value: boolean | null, onText: string, offText: string) =>
    value === null ? '--' : value ? onText : offText;

  const systems = [
    {
      key: 'lights',
      label: t('garage.tellLights'),
      value: toggle(latest.lightsOn, t('garage.on'), t('garage.off')),
      tone: latest.lightsOn === null ? 'off' : latest.lightsOn ? 'on' : 'off',
    },
    {
      key: 'lock',
      label: t('garage.tellLock'),
      value: toggle(latest.locked, t('garage.locked'), t('garage.unlocked')),
      tone: latest.locked === null ? 'off' : latest.locked ? 'warn' : 'on',
    },
    {
      key: 'motor',
      label: t('garage.tellMotor'),
      value: toggle(latest.frontMotorOn, t('garage.dual'), t('garage.rear')),
      tone: latest.frontMotorOn === null ? 'off' : latest.frontMotorOn ? 'on' : 'off',
    },
    {
      key: 'brake',
      label: t('garage.tellBrake'),
      value: toggle(latest.brake, t('garage.brakeOn'), t('garage.brakeOff')),
      tone: latest.brake === null ? 'off' : latest.brake ? 'warn' : 'off',
    },
    {
      key: 'cruise',
      label: t('garage.tellCruise'),
      value: toggle(latest.cruise, t('garage.on'), t('garage.off')),
      tone: latest.cruise === null ? 'off' : latest.cruise ? 'on' : 'off',
    },
    {
      key: 'kick',
      label: t('garage.tellKick'),
      value:
        latest.kickStart === null
          ? '--'
          : latest.kickStart
            ? t('garage.kickOn')
            : t('garage.kickOff'),
      tone: latest.kickStart === null ? 'off' : latest.kickStart ? 'warn' : 'on',
    },
  ];

  const ticks = useMemo(() => {
    const out: Array<{ x1: number; y1: number; x2: number; y2: number; major: boolean }> = [];
    for (let i = 0; i <= 24; i += 1) {
      const angle = 150 + (240 / 24) * i;
      const major = i % 4 === 0;
      const p1 = polar(110, 110, major ? 94 : 97, angle);
      const p2 = polar(110, 110, 101, angle);
      out.push({ x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y, major });
    }
    return out;
  }, []);

  const routeGeometry = trip?.routeGeometry ?? [];
  const liveRoutes = useMemo<MapRoute[]>(() => {
    if (!active || routeGeometry.length < 2) return [];
    return [
      {
        optionId: 'cockpit-live-route',
        geometry: routeGeometry,
        segments: [
          {
            geometry: routeGeometry.map(([lon, lat]) => [lon, lat, 0] as [number, number, number]),
            band: 'fast',
          },
        ],
      },
    ];
  }, [active, routeGeometry]);

  const stopMarkers = useMemo<MarkerSpec[]>(() => {
    if (!active || !Array.isArray(trip?.routeStops)) return [];
    return trip.routeStops.map((stop, index) => ({
      id: `cockpit-stop-${index}`,
      text: stop.kind === 'end' ? 'B' : String(index + 1),
      name: stop.name,
      lon: stop.lon,
      lat: stop.lat,
      kind: stop.kind === 'end' ? 'end' : 'stop',
    }));
  }, [active, trip?.routeStops]);

  const mapMarkers = preview ? [...stopMarkers, ...buildPreviewMarker(preview)] : stopMarkers;
  const userLocation =
    active && typeof trip?.lon === 'number' && typeof trip?.lat === 'number'
      ? { lon: trip.lon, lat: trip.lat }
      : myLocation;
  const mapFocus =
    previewFocus ??
    (active && trip?.lat != null && trip?.lon != null
      ? { lon: trip.lon, lat: trip.lat, key: `trip-${trip.startedAt}` }
      : myLocation
        ? { lon: myLocation.lon, lat: myLocation.lat, key: `me-${myLocation.lon.toFixed(3)},${myLocation.lat.toFixed(3)}` }
        : null);
  const hasRoute = active && routeGeometry.length >= 2;
  const mapFitKey = active
    ? `cockpit-trip-${trip?.startedAt ?? 0}-${trip?.rerouteCount ?? 0}-${hasRoute ? 'route' : 'track'}`
    : `cockpit-map-${myLocation ? `${myLocation.lon.toFixed(3)},${myLocation.lat.toFixed(3)}` : 'none'}`;

  const mapViewProps = {
    markers: mapMarkers,
    routes: liveRoutes,
    selectedRouteId: hasRoute ? 'cockpit-live-route' : null,
    pickMode: null,
    onMapClick: () => undefined,
    onCancelPick: () => undefined,
    fitKey: mapFitKey,
    legendVisible: false,
    telemetryStatus: telemetry.status,
    telemetryDemo: demo,
    liveBatteryPct: telemetry.liveBatteryPct,
    userLocation,
    onUserLocation: (lon: number, lat: number) => onUserLocation(lon, lat),
    autoLocate: !active,
    hideExpand: true,
    focusPoint: mapFocus,
  };

  const closeMap = () => {
    setMapOpen(false);
    setPreview(null);
    setPreviewFocus(null);
  };

  const handlePreview = (suggestion: PlaceSuggestion | null) => {
    setPreview(suggestion);
    if (suggestion) {
      setPreviewFocus({ lon: suggestion.lon, lat: suggestion.lat, key: `${suggestion.id}-${Date.now()}` });
    } else {
      setPreviewFocus(null);
    }
  };

  const handleUseDestination = (suggestion: PlaceSuggestion) => {
    setMapOpen(false);
    onUseDestination(suggestion);
  };

  const gaugeSvg = (
    <svg
      viewBox="0 0 220 220"
      role="img"
      aria-label={speed !== null ? `${Math.round(speed)} km/h` : t('cockpit.noSpeed')}
    >
      <defs>
        <linearGradient id={`ck-arc-${gaugeId}`} x1="0%" y1="100%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#ff4d0a" />
          <stop offset="65%" stopColor="#ff7a24" />
          <stop offset="100%" stopColor="#ffd08a" />
        </linearGradient>
        <filter id={`ck-glow-${gaugeId}`} x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="4.5" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      <circle
        cx="110"
        cy="110"
        r={GAUGE_R}
        fill="none"
        stroke="rgba(255,255,255,0.08)"
        strokeWidth="9"
        strokeLinecap="round"
        strokeDasharray={`${GAUGE_ARC} ${GAUGE_CIRC}`}
        transform="rotate(150 110 110)"
      />
      <circle
        className="apk-ck-gauge__arc"
        cx="110"
        cy="110"
        r={GAUGE_R}
        fill="none"
        stroke={`url(#ck-arc-${gaugeId})`}
        strokeWidth="9"
        strokeLinecap="round"
        strokeDasharray={`${GAUGE_ARC} ${GAUGE_CIRC}`}
        strokeDashoffset={gaugeOffset}
        transform="rotate(150 110 110)"
        filter={connected ? `url(#ck-glow-${gaugeId})` : undefined}
      />
      {ticks.map((tick, index) => (
        <line
          key={index}
          x1={tick.x1}
          y1={tick.y1}
          x2={tick.x2}
          y2={tick.y2}
          stroke={tick.major ? 'rgba(245,240,231,0.55)' : 'rgba(245,240,231,0.2)'}
          strokeWidth={tick.major ? 1.6 : 1}
          strokeLinecap="round"
        />
      ))}
    </svg>
  );

  const gaugeBlock = (
    <>
      <div className="apk-ck-gauge">
        {gaugeSvg}
        <div className="apk-ck-gauge__readout">
          <span className={`apk-ck-gauge__speed ${speed === null ? 'is-empty' : ''}`}>
            {speed !== null ? Math.round(speed) : '--'}
          </span>
          <span className="apk-ck-gauge__unit">km/h</span>
        </div>
      </div>
      <div className="apk-ck-modes">
        <span className="apk-ck-chip">
          <small>{t('cockpit.mode')}</small> {modeText}
        </span>
        <span className="apk-ck-chip">
          <small>{t('cockpit.limit')}</small> {limitText}
        </span>
      </div>
      <div className="apk-ck-meta">
        <span className="apk-ck-meta__brand">XT5</span>
        <i className={connected ? 'is-on' : ''} aria-hidden="true" />
        <span className="apk-ck-meta__state">{stateText}</span>
        <b>{fmtClock(now)}</b>
      </div>
    </>
  );

  const energyBlock = (
    <div className="apk-ck-energy">
      <div className="apk-ck-energy__head">
        <span className="apk-ck-energy__batt">
          {batteryPct !== null ? batteryPct : '--'}
          <small>%</small>
        </span>
        <span className="apk-ck-energy__label">{t('cockpit.battery')}</span>
      </div>
      <div className="apk-ck-energy__bar" aria-hidden="true">
        {Array.from({ length: 10 }, (_, index) => {
          const fill = batteryPct === null ? 0 : Math.min(100, Math.max(0, (batteryPct - index * 10) * 10));
          return (
            <span key={index}>
              <i style={{ width: `${fill}%` }} />
            </span>
          );
        })}
      </div>
      <div className="apk-ck-energy__stats">
        <span>
          <small>{t('cockpit.range')}</small>
          <b>{fmt(range.rangeKm, 1)} km</b>
        </span>
        <span>
          <small>{t('cockpit.voltage')}</small>
          <b>{voltage !== null ? `${fmt(voltage, 2)} V` : '--'}</b>
        </span>
      </div>
    </div>
  );

  const systemsList = (
    <div className="apk-ck-systems">
      {systems.map((item) => (
        <div key={item.key} className={`apk-ck-sys is-${item.tone}`}>
          <i aria-hidden="true" />
          <span>
            <small>{item.label}</small>
            <b>{item.value}</b>
          </span>
        </div>
      ))}
    </div>
  );

  const odometerBlock = (
    <div className="apk-ck-odo">
      <small>{t('garage.odometer')}</small>
      <b>
        {odometer !== null ? fmt(odometer, 1) : '--'} <span>km</span>
      </b>
    </div>
  );

  const actionsBlock =
    !active && connected ? (
      <div className="apk-ck-actions">
        <button type="button" className="apk-ck-action is-primary" onClick={onPlanTrip}>
          <Icon name="route" size={15} />
          {t('garage.planTrip')}
        </button>
        <button type="button" className="apk-ck-action" onClick={onStartFreeTrip}>
          <Icon name="clock" size={15} />
          {t('garage.freeTrip')}
        </button>
      </div>
    ) : !connected ? (
      <div className="apk-ck-actions">
        <button type="button" className="apk-ck-action is-primary" onClick={telemetry.connect}>
          {t('garage.connect')}
        </button>
        <button type="button" className="apk-ck-action" onClick={telemetry.startDemo}>
          {t('garage.tryDemo')}
        </button>
      </div>
    ) : null;

  const lastTripBlock = !active && lastTrip ? (
    <button type="button" className="apk-ck-last" onClick={onOpenSummary}>
      <span>
        <small>{t('garage.lastTrip')}</small>
        <b>{lastTrip.routeName || t('garage.freeTrip')}</b>
      </span>
      <em>
        {fmt(lastTrip.distanceM / 1000, 1)} km · {Math.round(lastTrip.durationS / 60)} min
      </em>
      <Icon name="arrowRight" size={13} />
    </button>
  ) : null;

  const tripBlock =
    active && trip ? (
      <div className="apk-ck-tripwidget">
        <div className="apk-ck-tripwidget__head">
          <span className="apk-ck-section-label">{t('cockpit.activeTrip')}</span>
          <button type="button" className="apk-ck-mission__open" onClick={onOpenTrip}>
            {t('cockpit.openTrip')}
          </button>
        </div>
        <b className="apk-ck-tripwidget__name">{trip.routeName || t('garage.freeTrip')}</b>
        <div className="apk-ck-mission__bar" aria-hidden="true">
          <i style={{ width: `${Math.round(tripProgress * 100)}%` }} />
        </div>
        <div className="apk-ck-mission__facts">
          <span>
            <small>{t('cockpit.distance')}</small>
            <b>{fmt(trip.distanceM / 1000, 1)} km</b>
          </span>
          <span>
            <small>{t('cockpit.remaining')}</small>
            <b>{fmt(Math.max(0, trip.remainingM) / 1000, 1)} km</b>
          </span>
          <span>
            <small>ETA</small>
            <b>{fmtDuration(trip.remainingDurationS)}</b>
          </span>
        </div>
      </div>
    ) : lastTrip ? (
      <div className="apk-ck-tripwidget">
        <span className="apk-ck-section-label">{t('cockpit.noActiveTrip')}</span>
        {lastTripBlock}
      </div>
    ) : (
      <div className="apk-ck-tripwidget apk-ck-tripwidget--empty">
        <span className="apk-ck-section-label">{t('cockpit.noActiveTrip')}</span>
      </div>
    );

  const clockParts = fmtClockParts(now);
  const clockBlock = (
    <div className="apk-ck-clockwidget" aria-label={fmtClock(now)}>
      <div className="apk-ck-clockwidget__time" aria-hidden="true">
        <span>{clockParts.hh}</span>
        <i>:</i>
        <span>{clockParts.mm}</span>
      </div>
      <small>{clockParts.date}</small>
    </div>
  );

  const weatherBlock = weather ? (
    <div className="apk-ck-weatherwidget">
      <div className="apk-ck-weatherwidget__main">
        <b>{Math.round(weather.temperatureC)}°</b>
        <span>{t(weatherCodeKey(weather.weatherCode))}</span>
      </div>
      <div className="apk-ck-weatherwidget__meta">
        <span>
          <Icon name="wind" size={12} />
          {t('cockpit.wind')} {Math.round(weather.windSpeedKmh)} km/h
        </span>
        {typeof weather.precipitationProbabilityPct === 'number' ? (
          <span>
            {t('cockpit.rain')} {Math.round(weather.precipitationProbabilityPct)}%
          </span>
        ) : null}
      </div>
    </div>
  ) : (
    <div className="apk-ck-weatherwidget apk-ck-weatherwidget--empty">
      <span className="apk-ck-section-label">{t('widget.weather')}</span>
      <b>
        {t(
          weatherState === 'loading'
            ? 'cockpit.weatherLoading'
            : weatherState === 'error'
              ? 'cockpit.weatherError'
              : 'cockpit.weatherNoLocation',
        )}
      </b>
    </div>
  );

  const mapBlock = (
    <div className="apk-ck-map">
      <div className="apk-ck-map__canvas" aria-hidden="true">
        <MapView {...mapViewProps} />
      </div>
      <button
        type="button"
        className="apk-ck-map__hit"
        onClick={() => setMapOpen(true)}
        aria-label={t('cockpit.openMapAria')}
      >
        <span className="apk-ck-map__tag">
          <i aria-hidden="true" />
          {active ? t('cockpit.liveRoute') : t('cockpit.liveMap')}
        </span>
        {!active ? (
          <span className="apk-ck-map__hint">
            <Icon name="search" size={14} />
            {t('cockpit.searchPlace')}
          </span>
        ) : null}
        <span className="apk-ck-map__expand">
          <Icon name="expand" size={14} />
          {active ? t('cockpit.followRoute') : t('cockpit.tapMap')}
        </span>
      </button>
      {active && trip ? (
        <div className="apk-ck-mission">
          <div className="apk-ck-mission__bar" aria-hidden="true">
            <i style={{ width: `${Math.round(tripProgress * 100)}%` }} />
          </div>
          <div className="apk-ck-mission__facts">
            <span>
              <small>{t('cockpit.distance')}</small>
              <b>{fmt(trip.distanceM / 1000, 1)} km</b>
            </span>
            <span>
              <small>{t('cockpit.remaining')}</small>
              <b>{fmt(Math.max(0, trip.remainingM) / 1000, 1)} km</b>
            </span>
            <span>
              <small>ETA</small>
              <b>{fmtDuration(trip.remainingDurationS)}</b>
            </span>
            <button type="button" className="apk-ck-mission__open" onClick={onOpenTrip}>
              {t('cockpit.openTrip')}
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );

  const renderWidget = (id: CockpitWidgetId) => {
    switch (id) {
      case 'gauge':
        return gaugeBlock;
      case 'energy':
        return energyBlock;
      case 'map':
        return mapBlock;
      case 'systems':
        return (
          <>
            <span className="apk-ck-section-label">{t('cockpit.systems')}</span>
            {systemsList}
          </>
        );
      case 'odometer':
        return odometerBlock;
      case 'actions':
        return actionsBlock ?? <span className="apk-ck-widget-empty">{t('cockpit.noActiveTrip')}</span>;
      case 'trip':
        return tripBlock;
      case 'clock':
        return clockBlock;
      case 'weather':
        return weatherBlock;
      default:
        return null;
    }
  };

  const visibleWidgets = layout.widgets.filter((widget) => !widget.hidden);
  const hiddenWidgets = layout.widgets.filter((widget) => widget.hidden);

  return (
    <>
      <section
        className={`apk-cockpit ${connected ? 'is-live' : 'is-offline'} ${active ? 'is-trip' : ''} ${editing ? 'is-editing' : ''}`}
        style={{ ['--ck-power' as string]: String(powerGlow) }}
        aria-label={t('cockpit.aria')}
        title={editing ? undefined : t('cockpit.editLongPress')}
        onPointerDown={handleCockpitPointerDown}
        onPointerMove={handleCockpitPointerMove}
        onPointerUp={handleCockpitPointerUp}
        onPointerCancel={handleCockpitPointerUp}
        onPointerLeave={handleCockpitPointerUp}
        onClickCapture={handleCockpitClickCapture}
        onContextMenu={(event) => event.preventDefault()}
      >
        <div className="apk-ck-ambient" aria-hidden="true" />
        {editing ? (
          <div className="apk-ck-editbar apk-ck-editbar--floating">
            <div className="apk-ck-editbar__presets" role="group" aria-label={t('cockpit.customize')}>
              <button
                type="button"
                className={layout.preset === 'classic' ? 'is-active' : ''}
                onClick={() => setPreset('classic')}
              >
                {t('cockpit.presetClassic')}
              </button>
              <button
                type="button"
                className={layout.preset === 'widgets' ? 'is-active' : ''}
                onClick={() => setPreset('widgets')}
              >
                {t('cockpit.presetWidgets')}
              </button>
            </div>
            {layout.preset === 'widgets' ? (
              <button type="button" className="apk-ck-editbar__btn" onClick={resetWidgets}>
                {t('cockpit.reset')}
              </button>
            ) : null}
            <button type="button" className="apk-ck-editbar__btn is-primary" onClick={() => setEditing(false)}>
              {t('cockpit.done')}
            </button>
          </div>
        ) : null}

        {layout.preset === 'widgets' ? (
          <div
            ref={gridRef}
            className={`apk-widget-grid ${editing ? 'is-editing' : ''}`}
            aria-label={t('cockpit.widgetsBoardAria')}
          >
            {visibleWidgets.map((widget) => {
              const label = t(COCKPIT_WIDGET_LABEL_KEYS[widget.id]);
              return (
                <div
                  key={widget.id}
                  data-widget-id={widget.id}
                  className={`apk-widget apk-widget--${widget.id} ${editing ? 'is-editing' : ''} ${dragId === widget.id ? 'is-dragging' : ''} ${dropId === widget.id ? 'is-drop' : ''}`}
                  style={{ gridColumn: `span ${widget.w}`, gridRow: `span ${widget.h}` }}
                >
                  <div className="apk-widget__body">{renderWidget(widget.id)}</div>
                  {editing ? (
                    <>
                      <div className="apk-widget__chrome">
                        <button
                          type="button"
                          className="apk-widget__handle"
                          onPointerDown={(event) => handleDragStart(event, widget.id)}
                          onPointerMove={handleDragMove}
                          onPointerUp={handleDragEnd}
                          onPointerCancel={handleDragEnd}
                          aria-label={t('cockpit.dragWidget', { name: label })}
                          title={t('cockpit.dragWidget', { name: label })}
                        >
                          <span aria-hidden="true" />
                          <span aria-hidden="true" />
                          <span aria-hidden="true" />
                          <span aria-hidden="true" />
                          <span aria-hidden="true" />
                          <span aria-hidden="true" />
                        </button>
                        <span className="apk-widget__name">{label}</span>
                        <button
                          type="button"
                          className="apk-widget__hide"
                          onClick={() => hideWidget(widget.id)}
                          aria-label={t('cockpit.hideWidget', { name: label })}
                          title={t('cockpit.hideWidget', { name: label })}
                        >
                          <Icon name="close" size={13} />
                        </button>
                      </div>
                      <button
                        type="button"
                        className="apk-widget__resize"
                        onPointerDown={(event) => handleResizeStart(event, widget)}
                        onPointerMove={handleResizeMove}
                        onPointerUp={handleResizeEnd}
                        onPointerCancel={handleResizeEnd}
                        aria-label={t('cockpit.resizeWidget', { name: label })}
                        title={t('cockpit.resizeWidget', { name: label })}
                      >
                        <span aria-hidden="true" />
                        <span aria-hidden="true" />
                      </button>
                    </>
                  ) : null}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="apk-cockpit__grid">
            <div className="apk-ck-left">
              {gaugeBlock}
              {energyBlock}
            </div>
            {mapBlock}
            <div className="apk-ck-right">
              <span className="apk-ck-section-label">{t('cockpit.systems')}</span>
              {systemsList}
              {odometerBlock}
              {actionsBlock}
              {lastTripBlock}
            </div>
          </div>
        )}

        {layout.preset === 'widgets' && editing ? (
          <div className="apk-ck-edit-hint">{t('cockpit.editHint')}</div>
        ) : null}

        {layout.preset === 'widgets' && editing && hiddenWidgets.length > 0 ? (
          <div className="apk-ck-hidden-tray">
            <span>{t('cockpit.hiddenWidgets')}</span>
            {hiddenWidgets.map((widget) => {
              const label = t(COCKPIT_WIDGET_LABEL_KEYS[widget.id]);
              const others = visibleArea(layout.widgets.filter((item) => item.id !== widget.id));
              const canShow = others + widget.w * widget.h <= COCKPIT_GRID.cells;
              return (
                <button
                  key={widget.id}
                  type="button"
                  disabled={!canShow}
                  onClick={() => showWidget(widget.id)}
                  aria-label={t('cockpit.showWidget', { name: label })}
                  title={canShow ? t('cockpit.showWidget', { name: label }) : t('cockpit.noSpace')}
                >
                  <Icon name="plus" size={12} />
                  {label}
                </button>
              );
            })}
          </div>
        ) : null}
      </section>

      {mapOpen && typeof document !== 'undefined'
        ? createPortal(
            <div
              className="apk-ck-map-overlay"
              ref={overlayRef}
              role="dialog"
              aria-modal="true"
              aria-label={t('cockpit.mapAria')}
            >
              <div className="apk-ck-map-overlay__map">
                <MapView
                  {...mapViewProps}
                  fitKey={mapOpen ? `${mapFitKey}-full` : mapFitKey}
                  hideExpand
                  autoLocate={!active}
                />
              </div>
              <div className="apk-ck-map-overlay__search">
                <MapSearchBox
                  bias={searchBias}
                  onPreview={handlePreview}
                  onUseDestination={handleUseDestination}
                />
              </div>
              <button
                type="button"
                className="apk-ck-map-overlay__close"
                onClick={closeMap}
                aria-label={t('map.collapse')}
              >
                <Icon name="arrowLeft" size={17} />
                <span>{t('common.back')}</span>
              </button>
              {active && trip ? (
                <div className="apk-ck-map-overlay__trip">
                  <b>{trip.routeName || t('garage.freeTrip')}</b>
                  <span>
                    {fmt(trip.distanceM / 1000, 1)} km · {t('cockpit.remaining')} {fmt(Math.max(0, trip.remainingM) / 1000, 1)} km · ETA {fmtDuration(trip.remainingDurationS)}
                  </span>
                </div>
              ) : null}
            </div>,
            document.querySelector('.cc-app') ?? document.body,
          )
        : null}
    </>
  );
}
