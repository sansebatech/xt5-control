package com.sansebatech.xt5control;

import java.util.ArrayList;
import java.util.List;

/**
 * Logica pura de la vigilancia experimental al estacionar (sin Android) para poder testearla.
 * El XT5 no manda un evento oficial de alarma: se usan cambios observables por BLE.
 */
public class Xt5WatchLogic {
    public static final String EVENT_UNLOCKED = "unlocked";
    public static final String EVENT_DISCONNECTED = "disconnected";
    public static final String EVENT_VOLTAGE = "voltage";
    public static final String EVENT_RSSI = "rssi";

    public static final long VOLTAGE_COOLDOWN_MS = 25000;
    public static final long RSSI_COOLDOWN_MS = 30000;
    public static final long RSSI_HOLD_MS = 12000;
    public static final long RSSI_STALE_MS = 15000;
    public static final double BATTERY_DROP_PCT = 3.0;

    private Boolean lastLocked = null;
    private double voltageBaseline = -1;
    private double prevBattery = -1;
    private long missingSinceMs = 0;
    private boolean disconnectFired = false;
    private long weakSinceMs = 0;
    private boolean rssiFired = false;
    private long lastVoltageAlertMs = 0;
    private long lastRssiAlertMs = 0;

    public void reset() {
        lastLocked = null;
        voltageBaseline = -1;
        prevBattery = -1;
        missingSinceMs = 0;
        disconnectFired = false;
        weakSinceMs = 0;
        rssiFired = false;
        lastVoltageAlertMs = 0;
        lastRssiAlertMs = 0;
    }

    public List<String> onSample(
        long nowMs,
        boolean connected,
        boolean fresh,
        boolean locked,
        double voltageV,
        double batteryPct,
        int rssiDbm,
        long rssiAtMs,
        boolean enabledUnlock,
        boolean enabledDisconnect,
        boolean enabledVoltage,
        boolean enabledRssi,
        double disconnectDelayS,
        double voltageDropV,
        int rssiThresholdDbm
    ) {
        List<String> events = new ArrayList<>();

        // 1) Desbloqueo: el XT5 cambia el bit de bloqueo en la trama 0x20.
        if (fresh) {
            if (lastLocked != null && lastLocked && !locked && enabledUnlock) {
                events.add(EVENT_UNLOCKED);
            }
            lastLocked = locked;
        }

        // 2) Perdida de conexion / alejamiento sostenido.
        if (!connected) {
            if (missingSinceMs == 0) missingSinceMs = nowMs;
            long delayMs = (long) (Math.max(2.0, disconnectDelayS) * 1000);
            if (enabledDisconnect && !disconnectFired && nowMs - missingSinceMs >= delayMs) {
                events.add(EVENT_DISCONNECTED);
                disconnectFired = true;
            }
        } else {
            missingSinceMs = 0;
            disconnectFired = false;
        }

        // 3) Posible alarma: caida brusca de tension o de bateria mientras esta bloqueado.
        if (fresh && locked && enabledVoltage) {
            boolean fired = false;
            if (voltageV > 0) {
                if (voltageBaseline <= 0) {
                    voltageBaseline = voltageV;
                } else {
                    double drop = voltageBaseline - voltageV;
                    if (drop >= voltageDropV && (lastVoltageAlertMs == 0 || nowMs - lastVoltageAlertMs >= VOLTAGE_COOLDOWN_MS)) {
                        events.add(EVENT_VOLTAGE);
                        lastVoltageAlertMs = nowMs;
                        fired = true;
                    }
                    if (fired) {
                        voltageBaseline = voltageV;
                    } else if (voltageV > voltageBaseline) {
                        voltageBaseline = voltageBaseline * 0.7 + voltageV * 0.3;
                    } else {
                        voltageBaseline = voltageBaseline * 0.9 + voltageV * 0.1;
                    }
                }
            }
            if (!fired && batteryPct > 0 && prevBattery > 0
                && prevBattery - batteryPct >= BATTERY_DROP_PCT
                && (lastVoltageAlertMs == 0 || nowMs - lastVoltageAlertMs >= VOLTAGE_COOLDOWN_MS)) {
                events.add(EVENT_VOLTAGE);
                lastVoltageAlertMs = nowMs;
            }
            if (batteryPct > 0) prevBattery = batteryPct;
        } else if (!locked) {
            voltageBaseline = -1;
            prevBattery = -1;
        }

        // 4) Senal BLE muy debil sostenida (opcional, experimental).
        if (enabledRssi && fresh && rssiAtMs > 0 && nowMs - rssiAtMs <= RSSI_STALE_MS && rssiDbm <= rssiThresholdDbm) {
            if (weakSinceMs == 0) weakSinceMs = nowMs;
            if (!rssiFired && nowMs - weakSinceMs >= RSSI_HOLD_MS && (lastRssiAlertMs == 0 || nowMs - lastRssiAlertMs >= RSSI_COOLDOWN_MS)) {
                events.add(EVENT_RSSI);
                lastRssiAlertMs = nowMs;
                rssiFired = true;
            }
        } else if (
            (rssiAtMs > 0 && nowMs - rssiAtMs <= RSSI_STALE_MS && rssiDbm > rssiThresholdDbm + 3)
                || rssiAtMs <= 0
                || nowMs - rssiAtMs > RSSI_STALE_MS
        ) {
            weakSinceMs = 0;
            rssiFired = false;
        }

        return events;
    }
}
