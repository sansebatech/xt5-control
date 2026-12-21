package com.sansebatech.xt5control;

import org.json.JSONObject;

/**
 * Últimos valores decodificados del EROBOT. Lo comparten el cliente BLE (primer plano
 * o servicio) y el servicio de viaje en segundo plano.
 */
public final class Xt5Telemetry {
    public static volatile double batteryPct = -1;
    public static volatile double speedKmh = -1;
    public static volatile double voltageV = -1;
    public static volatile int alarmLoad = 0;
    public static volatile int alarmExtra = 0;
    public static volatile double odometerKm = -1;
    public static volatile int mode = -1;
    public static volatile int speedLimitKmh = -1;
    public static volatile int temp1 = 0;
    public static volatile int temp2 = 0;
    public static volatile boolean lightsOn = false;
    public static volatile boolean locked = false;
    public static volatile boolean brake = false;
    public static volatile boolean frontMotorOn = false;
    public static volatile boolean cruise = false;
    public static volatile boolean kickStart = false;
    public static volatile boolean miles = false;
    public static volatile long updatedAt = 0;
    public static volatile int framesReceived = 0;
    public static volatile int rssiDbm = 0;
    public static volatile long rssiAt = 0;

    private Xt5Telemetry() {}

    public static boolean isFresh(long maxAgeMs) {
        return updatedAt > 0 && System.currentTimeMillis() - updatedAt <= maxAgeMs;
    }

    public static void reset() {
        batteryPct = -1;
        speedKmh = -1;
        voltageV = -1;
        alarmLoad = 0;
        alarmExtra = 0;
        odometerKm = -1;
        mode = -1;
        speedLimitKmh = -1;
        temp1 = 0;
        temp2 = 0;
        lightsOn = false;
        locked = false;
        brake = false;
        frontMotorOn = false;
        cruise = false;
        kickStart = false;
        miles = false;
        updatedAt = 0;
        framesReceived = 0;
        rssiDbm = 0;
        rssiAt = 0;
    }

    public static void ingestFrame(int[] frame) {
        if (frame == null || frame.length < 10 || frame[2] < 0) return;
        int cmd = frame[2] & 0xff;
        int dataLen = frame.length - 9;
        if (dataLen < 0) return;
        int[] data = new int[dataLen];
        for (int i = 0; i < dataLen; i += 1) {
            data[i] = frame[5 + i] & 0xff;
        }

        if (cmd == 0x20 && data.length >= 14) {
            batteryPct = data[3] & 0xff;
            speedKmh = ((((data[8] & 0x03) << 8) | data[4]) & 0x3ff) / 10.0;
            speedLimitKmh = data[7] & 0xff;
            temp1 = data[12];
            temp2 = data[13];
            int modeByte = data[10] & 0xff;
            mode = modeByte & 0x03;
            frontMotorOn = (modeByte & 0x10) != 0;
            miles = (modeByte & 0x08) != 0;
            lightsOn = (data[0] & 0x10) != 0;
            int flagsB = data[1] & 0xff;
            locked = (flagsB & 0x20) != 0;
            brake = (flagsB & 0x08) != 0;
            cruise = (flagsB & 0x40) != 0;
            kickStart = ((data[11] & 0x80) != 0);
            updatedAt = System.currentTimeMillis();
            framesReceived += 1;
        } else if (cmd == 0x21 && data.length >= 16) {
            voltageV = (((data[3] & 0xff) << 8) | (data[2] & 0xff)) / 100.0;
            alarmLoad = data[4] & 0xff;
            alarmExtra = data[11] & 0xff;
            odometerKm = ((data[8] & 0xff) | ((data[9] & 0xff) << 8));
            updatedAt = System.currentTimeMillis();
            framesReceived += 1;
        } else if (cmd == 0x22 && data.length >= 1) {
            updatedAt = System.currentTimeMillis();
            framesReceived += 1;
        }
    }

    private static final String PC_PREFS = "xt5_pc_mode";
    private static final String KEY_LAST_TELEMETRY = "last_telemetry";

    /** Guarda la ultima lectura valida para que el Modo PC muestre datos aunque el scooter este apagado. */
    public static void saveLast(android.content.Context ctx) {
        if (ctx == null || updatedAt <= 0) return;
        try {
            ctx.getSharedPreferences(PC_PREFS, android.content.Context.MODE_PRIVATE)
                .edit()
                .putString(KEY_LAST_TELEMETRY, snapshot().toString())
                .apply();
        } catch (Exception ignored) {}
    }

    /** Devuelve la ultima lectura guardada (o null si todavia no hubo ninguna). */
    public static JSONObject lastSnapshot(android.content.Context ctx) {
        if (ctx == null) return null;
        try {
            String raw = ctx.getSharedPreferences(PC_PREFS, android.content.Context.MODE_PRIVATE)
                .getString(KEY_LAST_TELEMETRY, "");
            if (raw == null || raw.isEmpty()) return null;
            return new JSONObject(raw);
        } catch (Exception ignored) {
            return null;
        }
    }

    public static JSONObject snapshot() {
        JSONObject o = new JSONObject();
        try {
            o.put("batteryPct", batteryPct);
            o.put("speedKmh", speedKmh);
            o.put("voltageV", voltageV);
            o.put("alarmLoad", alarmLoad);
            o.put("alarmExtra", alarmExtra);
            o.put("odometerKm", odometerKm);
            o.put("mode", mode);
            o.put("speedLimitKmh", speedLimitKmh);
            o.put("temp1", temp1);
            o.put("temp2", temp2);
            o.put("lightsOn", lightsOn);
            o.put("locked", locked);
            o.put("brake", brake);
            o.put("frontMotorOn", frontMotorOn);
            o.put("cruise", cruise);
            o.put("kickStart", kickStart);
            o.put("miles", miles);
            o.put("updatedAt", updatedAt);
            o.put("fresh", isFresh(15000));
            o.put("framesReceived", framesReceived);
            o.put("rssiDbm", rssiDbm != 0 ? rssiDbm : JSONObject.NULL);
            o.put("rssiAt", rssiAt);
        } catch (Exception ignored) {}
        return o;
    }
}
