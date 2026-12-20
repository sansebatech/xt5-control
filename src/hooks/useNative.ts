import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Xt5Native,
  isNativeAndroid,
  type NativeBleStatus,
  type NativeStartStop,
  type NativeTripLive,
  type NativeTripSummary,
  type NativeWatchStartOptions,
  type NativeWatchStatus,
} from '../lib/native';

const delay = (ms: number) => new Promise((resolve) => window.setTimeout(resolve, ms));

export interface StartTripParams {
  plannedDistanceM?: number;
  plannedDurationS?: number;
  plannedEndBatteryPct?: number;
  routeName?: string;
  turns?: string;
  voiceEnabled?: boolean;
  vibrateTurns?: boolean;
  lang?: 'es' | 'en';
  routeGeometry?: Array<[number, number]>;
  stops?: NativeStartStop[];
  preference?: string;
  plannedAvgSpeedKmh?: number;
  lowPower?: boolean;
}

export function useNativeTrip() {
  const native = isNativeAndroid();
  const [trip, setTrip] = useState<NativeTripLive | null>(null);
  const [lastTrip, setLastTrip] = useState<NativeTripSummary | null>(null);
  const [trips, setTrips] = useState<NativeTripSummary[]>([]);
  const [ble, setBle] = useState<NativeBleStatus | null>(null);
  const activeRef = useRef(false);

  const refresh = useCallback(async () => {
    if (!isNativeAndroid()) return;
    try {
      const res = await Xt5Native.getTrip();
      setTrip(res.trip);
      setLastTrip(res.lastTrip);
      setBle(res.ble);
      activeRef.current = res.trip.active;
    } catch {
      // Plugin no disponible.
    }
  }, []);

  const refreshTrips = useCallback(async () => {
    if (!isNativeAndroid()) return;
    try {
      const res = await Xt5Native.listTrips();
      setTrips(res.trips);
    } catch {
      // ignorar
    }
  }, []);

  useEffect(() => {
    if (!native) return undefined;
    void refresh();
    void refreshTrips();
    const id = window.setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
      void refresh();
    }, 1000);
    return () => window.clearInterval(id);
  }, [native, refresh, refreshTrips]);

  const startTrip = useCallback(
    async (params: StartTripParams) => {
      if (!isNativeAndroid()) return false;
      try {
        const perm = await Xt5Native.ensurePermissions();
        if (!perm.granted) return false;
        await Xt5Native.startTrip({
          plannedDistanceM: params.plannedDistanceM ?? 0,
          plannedDurationS: params.plannedDurationS ?? 0,
          plannedEndBatteryPct: params.plannedEndBatteryPct ?? -1,
          routeName: params.routeName ?? '',
          turns: params.turns ?? '[]',
          voiceEnabled: params.voiceEnabled,
          vibrateTurns: params.vibrateTurns,
          lang: params.lang,
          routeGeometry: params.routeGeometry,
          stops: params.stops,
          preference: params.preference,
          plannedAvgSpeedKmh: params.plannedAvgSpeedKmh,
          lowPower: params.lowPower,
        });
        await refresh();
        return true;
      } catch {
        return false;
      }
    },
    [refresh],
  );

  const stopTrip = useCallback(async (discard = false) => {
    if (!isNativeAndroid()) return;
    try {
      await Xt5Native.stopTrip({ discard });
      for (let i = 0; i < 24; i += 1) {
        await delay(250);
        const res = await Xt5Native.getTrip();
        setTrip(res.trip);
        if (!res.trip.active) {
          setLastTrip(res.lastTrip);
          break;
        }
      }
      await refreshTrips();
      await refresh();
    } catch {
      // ignorar
    }
  }, [refresh, refreshTrips]);

  const deleteTrip = useCallback(
    async (id: number) => {
      if (!isNativeAndroid()) return false;
      try {
        await Xt5Native.deleteTrip({ id: String(id) });
        await refreshTrips();
        await refresh();
        return true;
      } catch {
        return false;
      }
    },
    [refresh, refreshTrips],
  );

  return { native, trip, lastTrip, trips, ble, refresh, refreshTrips, startTrip, stopTrip, deleteTrip };
}

export type ThemeMode = 'system' | 'light' | 'dark';
const THEME_KEY = 'xt5.themeMode';

export function useAmbientTheme() {
  const native = isNativeAndroid();
  const [mode, setModeState] = useState<ThemeMode>(() => {
    try {
      const saved = window.localStorage.getItem(THEME_KEY);
      if (saved === 'auto' || saved === 'system') return 'system';
      if (saved === 'light' || saved === 'dark') return saved;
    } catch {
      // ignorar
    }
    return 'system';
  });
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const dark = typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches;
    return dark ? 'dark' : 'light';
  });

  const setMode = useCallback((next: ThemeMode) => {
    setModeState(next);
    try {
      window.localStorage.setItem(THEME_KEY, next);
    } catch {
      // ignorar
    }
  }, []);

  useEffect(() => {
    if (mode !== 'system') {
      setTheme(mode);
      return undefined;
    }

    if (native) {
      let disposed = false;
      let handle: { remove: () => Promise<void> } | null = null;
      void (async () => {
        try {
          const first = await Xt5Native.getSystemTheme();
          if (!disposed) setTheme(first.theme === 'dark' ? 'dark' : 'light');
          handle = await Xt5Native.addListener('systemTheme', (raw) => {
            if (disposed) return;
            const t = (raw as { theme?: string }).theme;
            if (t === 'dark' || t === 'light') setTheme(t);
          });
          const again = await Xt5Native.getSystemTheme();
          if (!disposed) setTheme(again.theme === 'dark' ? 'dark' : 'light');
        } catch {
          const dark = window.matchMedia?.('(prefers-color-scheme: dark)').matches;
          if (!disposed) setTheme(dark ? 'dark' : 'light');
        }
      })();
      return () => {
        disposed = true;
        void handle?.remove().catch(() => undefined);
      };
    }

    const mq = window.matchMedia?.('(prefers-color-scheme: dark)');
    if (!mq) return undefined;
    setTheme(mq.matches ? 'dark' : 'light');
    const onChange = (event: MediaQueryListEvent) => setTheme(event.matches ? 'dark' : 'light');
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, [mode, native]);

  return { theme, mode, setMode };
}

const EMPTY_WATCH: NativeWatchStatus = {
  active: false,
  armedAt: 0,
  bleStatus: 'disconnected',
  connected: false,
  fresh: false,
  locked: false,
  voltageV: null,
  batteryPct: null,
  rssiDbm: null,
  lastAlertType: null,
  lastAlertAt: 0,
  alertCount: 0,
  events: [],
};

export function useNativeWatch() {
  const native = isNativeAndroid();
  const [watch, setWatch] = useState<NativeWatchStatus>(EMPTY_WATCH);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!isNativeAndroid()) return;
    try {
      const res = await Xt5Native.getWatch();
      setWatch(res);
    } catch {
      // Plugin no disponible.
    }
  }, []);

  useEffect(() => {
    if (!native) return undefined;
    void refresh();
    const id = window.setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
      void refresh();
    }, 1000);
    return () => window.clearInterval(id);
  }, [native, refresh]);

  const start = useCallback(
    async (options: NativeWatchStartOptions) => {
      if (!isNativeAndroid()) return false;
      setBusy(true);
      setError(null);
      try {
        const res = await Xt5Native.startWatch(options);
        setWatch(res);
        window.setTimeout(() => void refresh(), 300);
        return true;
      } catch (err) {
        setError(err instanceof Error ? err.message : String(err));
        return false;
      } finally {
        setBusy(false);
      }
    },
    [refresh],
  );

  const stop = useCallback(async () => {
    if (!isNativeAndroid()) return false;
    setBusy(true);
    setError(null);
    try {
      const res = await Xt5Native.stopWatch();
      setWatch(res);
      window.setTimeout(() => void refresh(), 300);
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      return false;
    } finally {
      setBusy(false);
    }
  }, [refresh]);

  const testAlert = useCallback(async () => {
    if (!isNativeAndroid()) return false;
    try {
      const res = await Xt5Native.testWatchAlert();
      await refresh();
      return res.triggered;
    } catch {
      return false;
    }
  }, [refresh]);

  const clearEvents = useCallback(async () => {
    if (!isNativeAndroid()) return;
    try {
      const res = await Xt5Native.clearWatchEvents();
      setWatch(res);
    } catch {
      // ignorar
    }
  }, []);

  return { native, watch, busy, error, start, stop, testAlert, clearEvents, refresh };
}
