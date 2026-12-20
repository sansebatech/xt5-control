package com.sansebatech.xt5control;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.ServiceInfo;
import android.media.AudioAttributes;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.provider.Settings;
import androidx.core.app.NotificationCompat;
import java.util.List;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Vigilancia experimental al estacionar: mantiene el BLE conectado con la pantalla apagada
 * y avisa al telefono si el XT5 se desbloquea, se aleja/pierde conexion o si detecta una
 * posible alarma por caida brusca de tension/bateria. El XT5 no envia un evento oficial de alarma.
 */
public class Xt5WatchService extends Service {
    public static final String ACTION_START = "com.sansebatech.xt5control.action.WATCH_START";
    public static final String ACTION_STOP = "com.sansebatech.xt5control.action.WATCH_STOP";
    public static final String ACTION_TEST = "com.sansebatech.xt5control.action.WATCH_TEST";

    public static final String EXTRA_LANG = "lang";
    public static final String EXTRA_NOTIFY_UNLOCK = "notifyUnlock";
    public static final String EXTRA_NOTIFY_DISCONNECT = "notifyDisconnect";
    public static final String EXTRA_NOTIFY_VOLTAGE = "notifyVoltage";
    public static final String EXTRA_NOTIFY_RSSI = "notifyRssi";
    public static final String EXTRA_DISCONNECT_DELAY_S = "disconnectDelayS";
    public static final String EXTRA_VOLTAGE_DROP_V = "voltageDropV";
    public static final String EXTRA_RSSI_THRESHOLD_DBM = "rssiThresholdDbm";

    private static final String CHANNEL_ID = "xt5_watch";
    private static final String ALERT_CHANNEL_ID = "xt5_watch_alerts";
    private static final int NOTIFICATION_ID = 4103;
    private static final int ALERT_NOTIFICATION_ID = 4104;

    private static final String PREFS = "xt5_watch";
    private static final String KEY_EVENTS = "events";
    private static final int MAX_EVENTS = 30;

    public static volatile boolean running = false;
    public static volatile long armedAt = 0;
    public static volatile int alertCount = 0;
    public static volatile long lastAlertAt = 0;
    public static volatile String lastAlertType = null;

    private final Xt5WatchLogic logic = new Xt5WatchLogic();
    private Handler handler;
    private Runnable tickRunnable;
    private PowerManager.WakeLock wakeLock;
    private Vibrator vibrator;
    private Xt5BleClient ble;

    private String lang = "es";
    private boolean notifyUnlock = true;
    private boolean notifyDisconnect = true;
    private boolean notifyVoltage = true;
    private boolean notifyRssi = false;
    private double disconnectDelayS = 12.0;
    private double voltageDropV = 0.3;
    private int rssiThresholdDbm = -88;

    private long lastRssiReadAt = 0;
    private String lastOngoingText = "";

    public static JSONObject liveSnapshot(Context context) {
        JSONObject o = new JSONObject();
        try {
            Xt5BleClient client = Xt5BleClient.get(context);
            String status = client.getStatus();
            o.put("active", running);
            o.put("armedAt", armedAt);
            o.put("bleStatus", status);
            o.put("connected", "connected".equals(status));
            o.put("fresh", Xt5Telemetry.isFresh(8000));
            o.put("locked", Xt5Telemetry.locked);
            o.put("voltageV", Xt5Telemetry.voltageV > 0 ? Xt5Telemetry.voltageV : JSONObject.NULL);
            o.put("batteryPct", Xt5Telemetry.batteryPct > 0 ? Xt5Telemetry.batteryPct : JSONObject.NULL);
            o.put("rssiDbm", Xt5Telemetry.rssiDbm != 0 ? Xt5Telemetry.rssiDbm : JSONObject.NULL);
            o.put("lastAlertType", lastAlertType != null ? lastAlertType : JSONObject.NULL);
            o.put("lastAlertAt", lastAlertAt);
            o.put("alertCount", alertCount);
            o.put("events", loadEvents(context));
        } catch (Exception ignored) {}
        return o;
    }

    public static JSONArray loadEvents(Context context) {
        try {
            SharedPreferences prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
            String raw = prefs.getString(KEY_EVENTS, "");
            if (raw == null || raw.isEmpty()) return new JSONArray();
            return new JSONArray(raw);
        } catch (Exception ex) {
            return new JSONArray();
        }
    }

    public static void clearEvents(Context context) {
        try {
            context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().remove(KEY_EVENTS).apply();
        } catch (Exception ignored) {}
    }

    private void appendEvent(String type, long at) {
        try {
            JSONArray arr = loadEvents(this);
            JSONObject ev = new JSONObject();
            ev.put("at", at);
            ev.put("type", type);
            arr.put(ev);
            while (arr.length() > MAX_EVENTS) arr.remove(0);
            getSharedPreferences(PREFS, MODE_PRIVATE).edit().putString(KEY_EVENTS, arr.toString()).apply();
        } catch (Exception ignored) {}
    }

    @Override
    public void onCreate() {
        super.onCreate();
        handler = new Handler(Looper.getMainLooper());
        vibrator = (Vibrator) getSystemService(Context.VIBRATOR_SERVICE);
        ble = Xt5BleClient.get(this);
        ensureChannels();
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        String action = intent != null ? intent.getAction() : null;
        if (ACTION_STOP.equals(action)) {
            stopWatch();
            return START_NOT_STICKY;
        }
        if (ACTION_TEST.equals(action)) {
            if (running) triggerAlert("test");
            else stopSelf();
            return START_NOT_STICKY;
        }
        if (ACTION_START.equals(action)) {
            startWatch(intent);
            return START_NOT_STICKY;
        }
        if (!running) stopSelf();
        return START_NOT_STICKY;
    }

    private void startWatch(Intent intent) {
        String rawLang = intent.getStringExtra(EXTRA_LANG);
        lang = "en".equalsIgnoreCase(rawLang) ? "en" : "es";
        notifyUnlock = intent.getBooleanExtra(EXTRA_NOTIFY_UNLOCK, true);
        notifyDisconnect = intent.getBooleanExtra(EXTRA_NOTIFY_DISCONNECT, true);
        notifyVoltage = intent.getBooleanExtra(EXTRA_NOTIFY_VOLTAGE, true);
        notifyRssi = intent.getBooleanExtra(EXTRA_NOTIFY_RSSI, false);
        disconnectDelayS = intent.getDoubleExtra(EXTRA_DISCONNECT_DELAY_S, 12.0);
        voltageDropV = intent.getDoubleExtra(EXTRA_VOLTAGE_DROP_V, 0.3);
        rssiThresholdDbm = intent.getIntExtra(EXTRA_RSSI_THRESHOLD_DBM, -88);

        logic.reset();
        running = true;
        armedAt = System.currentTimeMillis();
        alertCount = 0;
        lastAlertAt = 0;
        lastAlertType = null;
        lastRssiReadAt = 0;
        lastOngoingText = "";

        try {
            Notification n = buildOngoingNotification();
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
                startForeground(NOTIFICATION_ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_CONNECTED_DEVICE);
            } else {
                startForeground(NOTIFICATION_ID, n);
            }
        } catch (Exception ignored) {}

        acquireWakeLock();
        try {
            ble.setKeepAlive(true);
        } catch (Exception ignored) {}

        if (tickRunnable != null) handler.removeCallbacks(tickRunnable);
        tickRunnable = new Runnable() {
            @Override
            public void run() {
                if (!running) return;
                tick();
                handler.postDelayed(this, 1000);
            }
        };
        handler.post(tickRunnable);
        updateOngoingNotification(true);
    }

    private void acquireWakeLock() {
        try {
            PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
            if (wakeLock == null && pm != null) {
                wakeLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "xt5:watch");
                wakeLock.setReferenceCounted(false);
            }
            if (wakeLock != null && !wakeLock.isHeld()) wakeLock.acquire();
        } catch (Exception ignored) {}
    }

    private void releaseWakeLock() {
        try {
            if (wakeLock != null && wakeLock.isHeld()) wakeLock.release();
        } catch (Exception ignored) {}
        wakeLock = null;
    }

    private void tick() {
        long now = System.currentTimeMillis();
        String status = ble.getStatus();
        boolean connected = "connected".equals(status);
        if (connected && now - lastRssiReadAt >= 5000) {
            lastRssiReadAt = now;
            try {
                ble.readRemoteRssi();
            } catch (Exception ignored) {}
        }

        // Durante un viaje activo la vigilancia no dispara alertas (el viaje ya tiene su propio servicio).
        if (!Xt5TripService.running) {
            boolean fresh = Xt5Telemetry.isFresh(8000);
            List<String> events = logic.onSample(
                now,
                connected,
                fresh,
                Xt5Telemetry.locked,
                Xt5Telemetry.voltageV,
                Xt5Telemetry.batteryPct,
                Xt5Telemetry.rssiDbm,
                Xt5Telemetry.rssiAt,
                notifyUnlock,
                notifyDisconnect,
                notifyVoltage,
                notifyRssi,
                disconnectDelayS,
                voltageDropV,
                rssiThresholdDbm
            );
            for (String type : events) triggerAlert(type);
        }
        updateOngoingNotification(false);
    }

    private void triggerAlert(String type) {
        long now = System.currentTimeMillis();
        lastAlertType = type;
        lastAlertAt = now;
        alertCount += 1;
        appendEvent(type, now);

        String title = alertTitle(type);
        String text = alertText(type);
        try {
            Intent openIntent = new Intent(this, MainActivity.class);
            openIntent.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
            int flags = PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE;
            PendingIntent openPi = PendingIntent.getActivity(this, 31, openIntent, flags);
            Intent stopIntent = new Intent(this, Xt5WatchService.class);
            stopIntent.setAction(ACTION_STOP);
            PendingIntent stopPi = PendingIntent.getService(this, 32, stopIntent, flags);

            NotificationCompat.Builder builder = new NotificationCompat.Builder(this, ALERT_CHANNEL_ID)
                .setSmallIcon(android.R.drawable.ic_dialog_alert)
                .setContentTitle(title)
                .setContentText(text)
                .setStyle(new NotificationCompat.BigTextStyle().bigText(text))
                .setPriority(NotificationCompat.PRIORITY_MAX)
                .setCategory(NotificationCompat.CATEGORY_ALARM)
                .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
                .setAutoCancel(true)
                .setContentIntent(openPi)
                .setOnlyAlertOnce(false)
                .setVibrate(new long[] { 0, 800, 400, 800, 400, 800, 400, 800 })
                .addAction(0, "en".equals(lang) ? "Stop watch" : "Detener vigilancia", stopPi);
            NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null) nm.notify(ALERT_NOTIFICATION_ID, builder.build());
        } catch (Exception ignored) {}

        try {
            if (vibrator != null && vibrator.hasVibrator()) {
                long[] pattern = new long[] { 0, 800, 400, 800, 400, 800, 400, 800 };
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    vibrator.vibrate(VibrationEffect.createWaveform(pattern, -1));
                } else {
                    vibrator.vibrate(pattern, -1);
                }
            }
        } catch (Exception ignored) {}
    }

    private String alertTitle(String type) {
        boolean en = "en".equals(lang);
        if ("test".equals(type)) return en ? "XT5 watch test alert" : "Prueba de alerta de vigilancia";
        return en ? "XT5 Control alert" : "Alerta de XT5 Control";
    }

    private String alertText(String type) {
        boolean en = "en".equals(lang);
        if ("unlocked".equals(type)) {
            return en ? "The scooter was unlocked while parked watch was active." : "El scooter se desbloqueó con la vigilancia activa.";
        }
        if ("disconnected".equals(type)) {
            return en ? "Lost connection with the scooter (moved away or turned off?)." : "Se perdió la conexión con el scooter (¿se alejó o se apagó?).";
        }
        if ("voltage".equals(type)) {
            return en ? "Possible alarm or movement: sudden voltage/battery drop while locked." : "Posible alarma o movimiento: caída brusca de tensión o batería con el scooter bloqueado.";
        }
        if ("rssi".equals(type)) {
            return en ? "The scooter Bluetooth signal is very weak." : "La señal Bluetooth del scooter está muy débil.";
        }
        if ("test".equals(type)) {
            return en ? "If you hear and feel this, parking watch alerts work." : "Si escuchás y sentís esto, las alertas de vigilancia funcionan.";
        }
        return en ? "Parking watch event." : "Evento de vigilancia.";
    }

    private String statusLine() {
        boolean en = "en".equals(lang);
        boolean connected = "connected".equals(ble.getStatus());
        boolean locked = Xt5Telemetry.locked;
        String lockText = locked ? (en ? "Locked" : "Bloqueado") : (en ? "Unlocked" : "Desbloqueado");
        String connText = connected ? (en ? "BLE connected" : "BLE conectado") : (en ? "No connection" : "Sin conexión");
        String batt = Xt5Telemetry.batteryPct > 0 ? " · " + Math.round(Xt5Telemetry.batteryPct) + "%" : "";
        return (en ? "Watch active" : "Vigilancia activa") + " · " + lockText + " · " + connText + batt;
    }

    private Notification buildOngoingNotification() {
        boolean en = "en".equals(lang);
        Intent openIntent = new Intent(this, MainActivity.class);
        openIntent.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE;
        PendingIntent openPi = PendingIntent.getActivity(this, 33, openIntent, flags);
        Intent stopIntent = new Intent(this, Xt5WatchService.class);
        stopIntent.setAction(ACTION_STOP);
        PendingIntent stopPi = PendingIntent.getService(this, 34, stopIntent, flags);
        return new NotificationCompat.Builder(this, CHANNEL_ID)
            .setSmallIcon(android.R.drawable.ic_lock_lock)
            .setContentTitle(en ? "XT5 watch active (experimental)" : "Vigilancia XT5 activa (experimental)")
            .setContentText(statusLine())
            .setStyle(new NotificationCompat.BigTextStyle().bigText(statusLine()))
            .setContentIntent(openPi)
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setCategory(NotificationCompat.CATEGORY_SERVICE)
            .setPriority(NotificationCompat.PRIORITY_LOW)
            .addAction(0, en ? "Stop watch" : "Detener vigilancia", stopPi)
            .build();
    }

    private void updateOngoingNotification(boolean force) {
        try {
            String text = statusLine();
            if (!force && text.equals(lastOngoingText)) return;
            lastOngoingText = text;
            NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null) nm.notify(NOTIFICATION_ID, buildOngoingNotification());
        } catch (Exception ignored) {}
    }

    private void ensureChannels() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        try {
            NotificationManager nm = getSystemService(NotificationManager.class);
            if (nm == null) return;
            if (nm.getNotificationChannel(CHANNEL_ID) == null) {
                NotificationChannel watch = new NotificationChannel(CHANNEL_ID, "Vigilancia al estacionar", NotificationManager.IMPORTANCE_LOW);
                watch.setDescription("Mantiene la vigilancia Bluetooth activa aunque la pantalla esté apagada.");
                watch.setShowBadge(false);
                nm.createNotificationChannel(watch);
            }
            if (nm.getNotificationChannel(ALERT_CHANNEL_ID) == null) {
                NotificationChannel alert = new NotificationChannel(ALERT_CHANNEL_ID, "Alertas de vigilancia XT5", NotificationManager.IMPORTANCE_HIGH);
                alert.setDescription("Alerta si el scooter se desbloquea, se aleja o se detecta una posible alarma.");
                AudioAttributes attrs = new AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_ALARM)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                    .build();
                alert.setSound(Settings.System.DEFAULT_ALARM_ALERT_URI, attrs);
                alert.enableVibration(true);
                alert.setVibrationPattern(new long[] { 0, 800, 400, 800, 400, 800, 400, 800 });
                alert.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
                nm.createNotificationChannel(alert);
            }
        } catch (Exception ignored) {}
    }

    private void stopWatch() {
        running = false;
        if (handler != null && tickRunnable != null) handler.removeCallbacks(tickRunnable);
        releaseWakeLock();
        try {
            NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null) {
                nm.cancel(NOTIFICATION_ID);
                nm.cancel(ALERT_NOTIFICATION_ID);
            }
        } catch (Exception ignored) {}
        try {
            if (!Xt5TripService.running) {
                ble.setKeepAlive(false);
                ble.stopIdleActivity();
            }
        } catch (Exception ignored) {}
        try {
            stopForeground(true);
        } catch (Exception ignored) {}
        stopSelf();
    }

    @Override
    public void onDestroy() {
        running = false;
        if (handler != null && tickRunnable != null) handler.removeCallbacks(tickRunnable);
        releaseWakeLock();
        try {
            if (!Xt5TripService.running) {
                Xt5BleClient client = Xt5BleClient.get(this);
                client.setKeepAlive(false);
                client.stopIdleActivity();
            }
        } catch (Exception ignored) {}
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}
