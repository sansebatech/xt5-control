import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GeoError, getBestPosition } from './geolocation';

function pos(lat: number, lon: number, accuracy: number): GeolocationPosition {
  return {
    coords: {
      latitude: lat,
      longitude: lon,
      accuracy,
      altitude: null,
      altitudeAccuracy: null,
      heading: null,
      speed: null,
      toJSON: () => ({}),
    } as GeolocationCoordinates,
    timestamp: Date.now(),
    toJSON: () => ({}),
  } as GeolocationPosition;
}

describe('geolocation', () => {
  let successCb: PositionCallback | null;
  let errorCb: PositionErrorCallback | null;
  let clearWatch: ReturnType<typeof vi.fn>;
  let watchPosition: ReturnType<typeof vi.fn>;
  let getCurrentPosition: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    vi.useFakeTimers();
    successCb = null;
    errorCb = null;
    clearWatch = vi.fn();
    watchPosition = vi.fn((success: PositionCallback, error: PositionErrorCallback) => {
      successCb = success;
      errorCb = error;
      return 7;
    });
    getCurrentPosition = vi.fn();
    vi.stubGlobal('navigator', {
      geolocation: {
        watchPosition,
        clearWatch,
        getCurrentPosition,
      },
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('prefiere una lectura precisa y limpia el watch', async () => {
    const promise = getBestPosition({ targetAccuracyM: 30, maxWaitMs: 8000 });
    successCb?.(pos(-37.3, -59.1, 250));
    expect(clearWatch).not.toHaveBeenCalled();
    successCb?.(pos(-37.32, -59.13, 12));
    const result = await promise;
    expect(result.coords.accuracy).toBe(12);
    expect(clearWatch).toHaveBeenCalledWith(7);
  });

  it('si no llega a la precisión objetivo devuelve la mejor al vencer el tiempo', async () => {
    const promise = getBestPosition({ targetAccuracyM: 20, maxWaitMs: 5000 });
    successCb?.(pos(-37.3, -59.1, 120));
    successCb?.(pos(-37.31, -59.11, 55));
    vi.advanceTimersByTime(5000);
    const result = await promise;
    expect(result.coords.accuracy).toBe(55);
  });

  it('rechaza con código 1 si se niega el permiso', async () => {
    const promise = getBestPosition({ maxWaitMs: 4000 });
    errorCb?.({ code: 1, message: 'denied' } as GeolocationPositionError);
    await expect(promise).rejects.toBeInstanceOf(GeoError);
    await expect(promise).rejects.toMatchObject({ code: 1 });
  });

  it('si la alta precisión no responde usa la lectura de respaldo con caché', async () => {
    getCurrentPosition.mockImplementation((success: PositionCallback) => {
      success(pos(-37.31, -59.15, 180));
    });
    const promise = getBestPosition({ targetAccuracyM: 30, maxWaitMs: 3000 });
    vi.advanceTimersByTime(3000);
    const result = await promise;
    expect(result.coords.accuracy).toBe(180);
    expect(clearWatch).toHaveBeenCalledWith(7);
    expect(getCurrentPosition).toHaveBeenCalledWith(
      expect.any(Function),
      expect.any(Function),
      expect.objectContaining({ enableHighAccuracy: false, maximumAge: 600000 }),
    );
  });

  it('rechaza con código 3 si no hay ninguna lectura ni respaldo', async () => {
    const promise = getBestPosition({ maxWaitMs: 3000, fallbackTimeoutMs: 1500 });
    vi.advanceTimersByTime(3000);
    vi.advanceTimersByTime(2000);
    await expect(promise).rejects.toMatchObject({ code: 3 });
  });

  it('no usa el respaldo si se niega el permiso', async () => {
    const promise = getBestPosition({ maxWaitMs: 4000 });
    errorCb?.({ code: 1, message: 'denied' } as GeolocationPositionError);
    await expect(promise).rejects.toMatchObject({ code: 1 });
    expect(getCurrentPosition).not.toHaveBeenCalled();
  });
});
