package com.sansebatech.xt5control;

/**
 * Política pura del modo de bajo consumo (sin dependencias de Android) para
 * poder testearla con JUnit: GPS adaptativo según viaje/movimiento y escaneo
 * BLE de bajo consumo cuando no hay viaje activo.
 */
public final class Xt5LowPower {
    private Xt5LowPower() {}

    public static final long NORMAL_GPS_INTERVAL_MS = 1000L;
    public static final float NORMAL_GPS_DISTANCE_M = 1.5f;
    public static final long NORMAL_NETWORK_INTERVAL_MS = 4000L;
    public static final float NORMAL_NETWORK_DISTANCE_M = 8f;

    public static final long LOW_MOVING_GPS_INTERVAL_MS = 1500L;
    public static final float LOW_MOVING_GPS_DISTANCE_M = 2.5f;
    public static final long LOW_STOPPED_GPS_INTERVAL_MS = 5000L;
    public static final float LOW_STOPPED_GPS_DISTANCE_M = 6f;

    public static final long LOW_MOVING_NETWORK_INTERVAL_MS = 8000L;
    public static final float LOW_MOVING_NETWORK_DISTANCE_M = 15f;
    public static final long LOW_STOPPED_NETWORK_INTERVAL_MS = 15000L;
    public static final float LOW_STOPPED_NETWORK_DISTANCE_M = 25f;

    public static long gpsIntervalMs(boolean lowPower, boolean moving) {
        if (!lowPower) return NORMAL_GPS_INTERVAL_MS;
        return moving ? LOW_MOVING_GPS_INTERVAL_MS : LOW_STOPPED_GPS_INTERVAL_MS;
    }

    public static float gpsDistanceM(boolean lowPower, boolean moving) {
        if (!lowPower) return NORMAL_GPS_DISTANCE_M;
        return moving ? LOW_MOVING_GPS_DISTANCE_M : LOW_STOPPED_GPS_DISTANCE_M;
    }

    public static long networkIntervalMs(boolean lowPower, boolean moving) {
        if (!lowPower) return NORMAL_NETWORK_INTERVAL_MS;
        return moving ? LOW_MOVING_NETWORK_INTERVAL_MS : LOW_STOPPED_NETWORK_INTERVAL_MS;
    }

    public static float networkDistanceM(boolean lowPower, boolean moving) {
        if (!lowPower) return NORMAL_NETWORK_DISTANCE_M;
        return moving ? LOW_MOVING_NETWORK_DISTANCE_M : LOW_STOPPED_NETWORK_DISTANCE_M;
    }

    /** true cuando el escaneo BLE debe usar ScanSettings.SCAN_MODE_LOW_POWER. */
    public static boolean useLowPowerBleScan(boolean lowPower, boolean tripActive) {
        return lowPower && !tripActive;
    }
}
