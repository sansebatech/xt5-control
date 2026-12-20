/**
 * Ubicación más precisa posible: usa watchPosition con alta precisión y espera
 * hasta obtener una precisión razonable (o el tiempo máximo) para evitar quedarse
 * con una primera lectura imprecisa de red/Wi-Fi.
 */

export class GeoError extends Error {
  code: number;
  constructor(code: number, message?: string) {
    super(message || `geo_error_${code}`);
    this.name = 'GeoError';
    this.code = code;
  }
}

export interface AccuratePositionOptions {
  /** Precisión horizontal deseada en metros. */
  targetAccuracyM?: number;
  /** Tiempo máximo total de espera en ms. */
  maxWaitMs?: number;
  /** Timeout para el proveedor de geolocalización. */
  timeoutMs?: number;
  /** Tiempo máximo para la lectura de respaldo (caché/red) si la alta precisión no responde. */
  fallbackTimeoutMs?: number;
  /** Antigüedad máxima aceptada en la lectura de respaldo. */
  fallbackMaxAgeMs?: number;
}

export function getBestPosition(options: AccuratePositionOptions = {}): Promise<GeolocationPosition> {
  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    return Promise.reject(new GeoError(2, 'geolocation unavailable'));
  }
  const geo = navigator.geolocation;
  const target = options.targetAccuracyM ?? 35;
  const maxWait = Math.max(1000, options.maxWaitMs ?? 9000);
  const providerTimeout = Math.max(1000, options.timeoutMs ?? Math.min(maxWait, 10000));
  const fallbackTimeout = Math.max(500, options.fallbackTimeoutMs ?? 2500);
  const fallbackMaxAge = Math.max(0, options.fallbackMaxAgeMs ?? 600000);

  return new Promise((resolve, reject) => {
    let done = false;
    let fallbackStarted = false;
    let watchId: number | null = null;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let fallbackTimer: ReturnType<typeof setTimeout> | null = null;
    let best: GeolocationPosition | null = null;
    let lastErrorCode = 3;

    const cleanup = () => {
      if (watchId !== null) {
        try {
          geo.clearWatch(watchId);
        } catch {
          // ignorar
        }
        watchId = null;
      }
      if (timer !== null) {
        clearTimeout(timer);
        timer = null;
      }
      if (fallbackTimer !== null) {
        clearTimeout(fallbackTimer);
        fallbackTimer = null;
      }
    };
    const finish = (pos: GeolocationPosition | null) => {
      if (done) return;
      done = true;
      cleanup();
      if (pos) resolve(pos);
      else reject(new GeoError(lastErrorCode, 'geolocation failed'));
    };

    const accept = (pos: GeolocationPosition) => {
      if (done) return;
      const accuracy = Number(pos?.coords?.accuracy);
      const valid = Number.isFinite(Number(pos?.coords?.latitude)) && Number.isFinite(Number(pos?.coords?.longitude));
      if (!valid) return;
      if (!best || !Number.isFinite(accuracy)) {
        best = pos;
      } else {
        const bestAcc = Number(best.coords.accuracy);
        if (!Number.isFinite(bestAcc) || accuracy < bestAcc) best = pos;
      }
      if (!Number.isFinite(accuracy) || accuracy <= target) finish(best);
    };
    // Si la lectura GPS de alta precisión no llega (por ejemplo bajo techo),
    // probamos con una lectura de respaldo que acepta caché reciente (red/fused).
    const tryFallback = () => {
      if (done || fallbackStarted) return;
      fallbackStarted = true;
      cleanup();
      // Respaldo por si el proveedor ignora su propio timeout.
      fallbackTimer = setTimeout(() => finish(null), fallbackTimeout + 250);
      try {
        geo.getCurrentPosition(
          (pos) => {
            if (!done) finish(pos);
          },
          (error) => {
            if (done) return;
            const code = error && typeof error.code === 'number' ? error.code : 3;
            if (code === 1) lastErrorCode = 1;
            finish(null);
          },
          {
            enableHighAccuracy: false,
            maximumAge: fallbackMaxAge,
            timeout: fallbackTimeout,
          },
        );
      } catch {
        finish(null);
      }
    };
    const fail = (error: GeolocationPositionError | null) => {
      if (done || fallbackStarted) return;
      const code = error && typeof error.code === 'number' ? error.code : 3;
      lastErrorCode = code;
      if (code === 1) finish(null);
      else tryFallback();
    };

    timer = setTimeout(() => {
      if (best) finish(best);
      else tryFallback();
    }, maxWait);

    try {
      watchId = geo.watchPosition(accept, fail, {
        enableHighAccuracy: true,
        maximumAge: 0,
        timeout: providerTimeout,
      });
    } catch {
      // Fallback a una lectura única si watchPosition no está disponible.
      geo.getCurrentPosition(
        (pos) => finish(pos),
        (error) => {
          lastErrorCode = error && typeof error.code === 'number' ? error.code : 2;
          finish(null);
        },
        { enableHighAccuracy: true, maximumAge: 0, timeout: providerTimeout },
      );
    }
  });
}

/** Lectura única de alta precisión (sin caché) para acciones puntuales. */
export function getFreshPosition(timeoutMs = 10000): Promise<GeolocationPosition> {
  return getBestPosition({ targetAccuracyM: 30, maxWaitMs: timeoutMs, timeoutMs });
}
