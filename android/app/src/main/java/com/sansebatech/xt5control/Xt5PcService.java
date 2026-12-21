package com.sansebatech.xt5control;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.net.wifi.WifiManager;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;
import androidx.core.app.NotificationCompat;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Modo PC en primer plano: mantiene el servidor HTTP local activo aunque la pantalla
 * se apague o la app quede en segundo plano, con una notificacion fija y un boton
 * para detenerlo. El servidor en si vive en {@link Xt5PcServer}.
 */
public class Xt5PcService extends Service {
    public static final String ACTION_START = "com.sansebatech.xt5control.action.PC_START";
    public static final String ACTION_STOP = "com.sansebatech.xt5control.action.PC_STOP";
    public static final String EXTRA_LANG = "lang";

    private static final String CHANNEL_ID = "xt5_pc";
    private static final int NOTIFICATION_ID = 4105;

    public static volatile boolean running = false;

    private String lang = "es";
    private Handler handler;
    private Runnable tickRunnable;
    private PowerManager.WakeLock wakeLock;
    private WifiManager.WifiLock wifiLock;
    private String lastNotificationText = "";

    @Override
    public void onCreate() {
        super.onCreate();
        handler = new Handler(Looper.getMainLooper());
        ensureChannel();
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        String action = intent != null ? intent.getAction() : null;
        if (ACTION_STOP.equals(action)) {
            stopPc();
            return START_NOT_STICKY;
        }
        if (ACTION_START.equals(action)) {
            String rawLang = intent.getStringExtra(EXTRA_LANG);
            lang = "en".equalsIgnoreCase(rawLang) ? "en" : "es";
            JSONObject st = Xt5PcServer.start(this);
            if (!st.optBoolean("running", false)) {
                running = false;
                stopSelf();
                return START_NOT_STICKY;
            }
            try {
                Notification n = buildNotification();
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
                    startForeground(NOTIFICATION_ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE);
                } else {
                    startForeground(NOTIFICATION_ID, n);
                }
            } catch (Exception ex) {
                running = false;
                try { Xt5PcServer.stop(this); } catch (Exception ignored) {}
                try { stopSelf(); } catch (Exception ignored) {}
                return START_NOT_STICKY;
            }
            running = true;
            acquireLocks();
            lastNotificationText = "";
            scheduleTick();
            return START_NOT_STICKY;
        }
        if (!running) stopSelf();
        return START_NOT_STICKY;
    }

    private void scheduleTick() {
        if (handler != null && tickRunnable != null) handler.removeCallbacks(tickRunnable);
        tickRunnable = new Runnable() {
            @Override
            public void run() {
                if (!running) return;
                Xt5Telemetry.saveLast(Xt5PcService.this);
                JSONObject st = Xt5PcServer.status(Xt5PcService.this);
                if (!st.optBoolean("running", false)) {
                    stopPc();
                    return;
                }
                updateNotification(st);
                if (handler != null) handler.postDelayed(this, 4000);
            }
        };
        handler.post(tickRunnable);
    }

    private void acquireLocks() {
        try {
            PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
            if (pm != null) {
                wakeLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "xt5:pc-mode");
                wakeLock.setReferenceCounted(false);
                wakeLock.acquire();
            }
        } catch (Exception ignored) {}
        try {
            WifiManager wm = (WifiManager) getApplicationContext().getSystemService(Context.WIFI_SERVICE);
            if (wm != null) {
                int mode = Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q
                    ? WifiManager.WIFI_MODE_FULL_LOW_LATENCY
                    : WifiManager.WIFI_MODE_FULL_HIGH_PERF;
                wifiLock = wm.createWifiLock(mode, "xt5:pc-mode");
                wifiLock.setReferenceCounted(false);
                wifiLock.acquire();
            }
        } catch (Exception ignored) {}
    }

    private void releaseLocks() {
        try {
            if (wakeLock != null && wakeLock.isHeld()) wakeLock.release();
        } catch (Exception ignored) {}
        wakeLock = null;
        try {
            if (wifiLock != null && wifiLock.isHeld()) wifiLock.release();
        } catch (Exception ignored) {}
        wifiLock = null;
    }

    private void stopPc() {
        running = false;
        if (handler != null && tickRunnable != null) handler.removeCallbacks(tickRunnable);
        try { Xt5PcServer.stop(this); } catch (Exception ignored) {}
        releaseLocks();
        try {
            NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null) nm.cancel(NOTIFICATION_ID);
        } catch (Exception ignored) {}
        try {
            stopForeground(STOP_FOREGROUND_REMOVE);
        } catch (Exception ex) {
            try { stopForeground(true); } catch (Exception ignored) {}
        }
        stopSelf();
    }

    private String notificationText(JSONObject st) {
        boolean en = "en".equals(lang);
        String primary = "";
        try {
            JSONArray urls = st.optJSONArray("urls");
            if (urls != null && urls.length() > 0) primary = urls.optString(0, "");
        } catch (Exception ignored) {}
        String token = st.optString("token", "");
        if (!primary.isEmpty()) {
            return (en ? "Open on your PC: " : "Abrí en la PC: ") + primary;
        }
        return (en ? "No local Wi-Fi yet" : "Sin Wi-Fi local todavía") + (token.isEmpty() ? "" : " · " + (en ? "Code " : "Código ") + token);
    }

    private Notification buildNotification() {
        JSONObject st = Xt5PcServer.status(this);
        String text = notificationText(st);
        return buildNotification(text);
    }

    private Notification buildNotification(String text) {
        boolean en = "en".equals(lang);
        Intent openIntent = new Intent(this, MainActivity.class);
        openIntent.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE;
        PendingIntent openPi = PendingIntent.getActivity(this, 41, openIntent, flags);
        Intent stopIntent = new Intent(this, Xt5PcService.class);
        stopIntent.setAction(ACTION_STOP);
        PendingIntent stopPi = PendingIntent.getService(this, 42, stopIntent, flags);
        return new NotificationCompat.Builder(this, CHANNEL_ID)
            .setSmallIcon(android.R.drawable.ic_menu_share)
            .setContentTitle(en ? "PC mode active" : "Modo PC activo")
            .setContentText(text)
            .setStyle(new NotificationCompat.BigTextStyle().bigText(text))
            .setContentIntent(openPi)
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setCategory(NotificationCompat.CATEGORY_SERVICE)
            .setPriority(NotificationCompat.PRIORITY_LOW)
            .addAction(0, en ? "Stop PC mode" : "Detener modo PC", stopPi)
            .build();
    }

    private void updateNotification(JSONObject st) {
        try {
            String text = notificationText(st);
            if (text.equals(lastNotificationText)) return;
            lastNotificationText = text;
            NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null) nm.notify(NOTIFICATION_ID, buildNotification(text));
        } catch (Exception ignored) {}
    }

    private void ensureChannel() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        try {
            NotificationManager nm = getSystemService(NotificationManager.class);
            if (nm == null) return;
            if (nm.getNotificationChannel(CHANNEL_ID) == null) {
                NotificationChannel channel = new NotificationChannel(CHANNEL_ID, "Modo PC", NotificationManager.IMPORTANCE_LOW);
                channel.setDescription("Mantiene el servidor local del Modo PC activo en segundo plano.");
                channel.setShowBadge(false);
                nm.createNotificationChannel(channel);
            }
        } catch (Exception ignored) {}
    }

    @Override
    public void onDestroy() {
        running = false;
        if (handler != null && tickRunnable != null) handler.removeCallbacks(tickRunnable);
        try { Xt5PcServer.stop(this); } catch (Exception ignored) {}
        releaseLocks();
        try {
            NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null) nm.cancel(NOTIFICATION_ID);
        } catch (Exception ignored) {}
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}
