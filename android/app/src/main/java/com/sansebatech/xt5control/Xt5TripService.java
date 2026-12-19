package com.sansebatech.xt5control;

import android.Manifest;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ServiceInfo;
import android.location.Location;
import android.location.LocationListener;
import android.location.LocationManager;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;
import android.os.SystemClock;
import androidx.core.app.NotificationCompat;
import androidx.core.content.ContextCompat;
import java.io.File;
import java.io.FileOutputStream;
import java.nio.charset.StandardCharsets;
import java.util.Locale;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * Servicio en primer plano que graba un viaje aunque la pantalla esté apagada:
 * GPS (1 Hz adaptativo), telemetría BLE y notificación fija con batería y avance.
 */
public class Xt5TripService extends Service {
    public static final String ACTION_START = "com.sansebatech.xt5control.action.START_TRIP";
    public static final String ACTION_STOP = "com.sansebatech.xt5control.action.STOP_TRIP";
    public static final String EXTRA_PLANNED_DISTANCE = "plannedDistanceM";
    public static final String EXTRA_PLANNED_DURATION = "plannedDurationS";
    public static final String EXTRA_PLANNED_END_BATTERY = "plannedEndBatteryPct";
    public static final String EXTRA_ROUTE_NAME = "routeName";
    public static final String EXTRA_TURNS = "turns";
    public static final String EXTRA_SELF_TEST = "selfTest";

    private static final String CHANNEL_ID = "xt5_trip";
    private static final int NOTIFICATION_ID = 4101;
    private static final double USABLE_WH = 648.0;

    // Estado vivo compartido con el plugin (proceso único).
    public static volatile boolean running = false;
    public static volatile long startedAt = 0;
    public static volatile long finishedAt = 0;
    public static volatile long startedElapsed = 0;
    public static volatile double plannedDistanceM = 0;
    public static volatile double plannedDurationS = 0;
    public static volatile double plannedEndBatteryPct = -1;
    public static volatile String routeName = "";
    public static volatile double distanceM = 0;
    public static volatile double maxSpeedKmh = 0;
    public static volatile double currentSpeedKmh = 0;
    public static volatile double currentLat = 0;
    public static volatile double currentLon = 0;
    public static volatile long movingMs = 0;
    public static volatile long stoppedMs = 0;
    public static volatile double startBatteryPct = -1;
    public static volatile double currentBatteryPct = -1;
    public static volatile double startVoltageV = -1;
    public static volatile double currentVoltageV = -1;
    public static volatile double minVoltageV = -1;
    public static volatile int stopsCount = 0;
    public static volatile int trackCount = 0;
    public static volatile long lastLocationAt = 0;
    public static volatile boolean gpsStarted = false;
    public static volatile boolean selfTest = false;
    public static final JSONArray track = new JSONArray();
    public static volatile String lastSavedSummary = null;

    private LocationManager locationManager;
    private PowerManager.WakeLock wakeLock;
    private Handler handler;
    private Runnable tickRunnable;
    private long lastTickElapsed = 0;
    private long lastAcceptedLocationAt = 0;
    private double lastAcceptedLat = Double.NaN;
    private double lastAcceptedLon = Double.NaN;
    private double lastGpsSpeedKmh = 0;
    private boolean isStopped = false;
    private boolean inStop = false;
    private boolean finishing = false;
    private int notificationCounter = 0;
    private JSONArray turnCues = new JSONArray();
    private boolean[] turnFired = new boolean[0];
    private boolean arrivedCue = false;
    private android.os.Vibrator vibrator = null;

    public static JSONObject liveSnapshot() {
        JSONObject o = new JSONObject();
        try {
            long now = System.currentTimeMillis();
            long elapsedMs = running ? Math.max(0, now - startedAt) : (startedAt > 0 && finishedAt > startedAt ? finishedAt - startedAt : 0);
            double elapsedS = elapsedMs / 1000.0;
            double avg = elapsedS > 1 ? (distanceM / 1000.0) / (elapsedS / 3600.0) : 0;
            o.put("active", running);
            o.put("startedAt", startedAt);
            o.put("elapsedS", elapsedS);
            o.put("routeName", routeName);
            o.put("plannedDistanceM", plannedDistanceM);
            o.put("plannedDurationS", plannedDurationS);
            o.put("plannedEndBatteryPct", plannedEndBatteryPct > 0 ? plannedEndBatteryPct : JSONObject.NULL);
            o.put("distanceM", distanceM);
            o.put("remainingM", plannedDistanceM > 0 ? Math.max(0, plannedDistanceM - distanceM) : -1);
            o.put("avgSpeedKmh", avg);
            o.put("maxSpeedKmh", maxSpeedKmh);
            o.put("speedKmh", running ? currentSpeedKmh : 0);
            o.put("movingS", movingMs / 1000.0);
            o.put("stoppedS", stoppedMs / 1000.0);
            o.put("batteryPct", currentBatteryPct > 0 ? currentBatteryPct : JSONObject.NULL);
            o.put("startBatteryPct", startBatteryPct > 0 ? startBatteryPct : JSONObject.NULL);
            o.put("voltageV", currentVoltageV > 0 ? currentVoltageV : JSONObject.NULL);
            o.put("stops", stopsCount);
            o.put("trackPoints", trackCount);
            o.put("hasFix", lastLocationAt > 0);
            o.put("gpsAgeMs", lastLocationAt > 0 ? Math.max(0, now - lastLocationAt) : -1);
            o.put("gpsStarted", gpsStarted);
            o.put("selfTest", selfTest);
            o.put("lat", lastLocationAt > 0 ? currentLat : JSONObject.NULL);
            o.put("lon", lastLocationAt > 0 ? currentLon : JSONObject.NULL);
        } catch (Exception ignored) {}
        return o;
    }

    @Override
    public void onCreate() {
        super.onCreate();
        handler = new Handler(Looper.getMainLooper());
        locationManager = (LocationManager) getSystemService(Context.LOCATION_SERVICE);
        ensureChannel();
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        String action = intent != null ? intent.getAction() : null;
        if (ACTION_STOP.equals(action)) {
            if (running) finishTrip();
            else stopSelf();
            return START_NOT_STICKY;
        }
        if (ACTION_START.equals(action)) {
            startTripFlow(intent);
            return START_NOT_STICKY;
        }
        if (!running) stopSelf();
        return START_NOT_STICKY;
    }

    private void startTripFlow(Intent intent) {
        finishing = false;
        resetState();
        routeName = intent.getStringExtra(EXTRA_ROUTE_NAME) != null ? intent.getStringExtra(EXTRA_ROUTE_NAME) : "";
        plannedDistanceM = intent.getDoubleExtra(EXTRA_PLANNED_DISTANCE, 0);
        plannedDurationS = intent.getDoubleExtra(EXTRA_PLANNED_DURATION, 0);
        plannedEndBatteryPct = intent.getDoubleExtra(EXTRA_PLANNED_END_BATTERY, -1);
        selfTest = intent.getBooleanExtra(EXTRA_SELF_TEST, false);
        try {
            String rawTurns = intent.getStringExtra(EXTRA_TURNS);
            turnCues = rawTurns != null && !rawTurns.isEmpty() ? new JSONArray(rawTurns) : new JSONArray();
            turnFired = new boolean[turnCues.length()];
            arrivedCue = false;
        } catch (Exception ignored) {
            turnCues = new JSONArray();
            turnFired = new boolean[0];
        }
        vibrator = (android.os.Vibrator) getSystemService(Context.VIBRATOR_SERVICE);

        startedAt = System.currentTimeMillis();
        startedElapsed = SystemClock.elapsedRealtime();
        lastTickElapsed = startedElapsed;
        running = true;

        // Primer plano inmediato.
        try {
            Notification n = buildNotification();
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
                startForeground(
                    NOTIFICATION_ID,
                    n,
                    ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION | ServiceInfo.FOREGROUND_SERVICE_TYPE_CONNECTED_DEVICE
                );
            } else {
                startForeground(NOTIFICATION_ID, n);
            }
        } catch (Exception ignored) {}

        acquireWakeLock();
        if (Xt5Telemetry.isFresh(8000)) {
            startBatteryPct = Xt5Telemetry.batteryPct;
            currentBatteryPct = Xt5Telemetry.batteryPct;
            startVoltageV = Xt5Telemetry.voltageV;
            currentVoltageV = Xt5Telemetry.voltageV;
            if (startVoltageV > 0) minVoltageV = startVoltageV;
        }
        try {
            Xt5BleClient.get(this).setKeepAlive(true);
        } catch (Exception ignored) {}
        startLocationUpdates();

        tickRunnable = new Runnable() {
            @Override
            public void run() {
                if (!running) return;
                tick();
                handler.postDelayed(this, 1000);
            }
        };
        handler.post(tickRunnable);
        updateNotification();
    }

    private void resetState() {
        distanceM = 0;
        maxSpeedKmh = 0;
        currentSpeedKmh = 0;
        currentLat = 0;
        currentLon = 0;
        movingMs = 0;
        stoppedMs = 0;
        startBatteryPct = -1;
        currentBatteryPct = -1;
        startVoltageV = -1;
        currentVoltageV = -1;
        minVoltageV = -1;
        stopsCount = 0;
        trackCount = 0;
        lastLocationAt = 0;
        lastAcceptedLocationAt = 0;
        lastAcceptedLat = Double.NaN;
        lastAcceptedLon = Double.NaN;
        lastGpsSpeedKmh = 0;
        isStopped = false;
        inStop = false;
        gpsStarted = false;
        selfTest = false;
        finishedAt = 0;
        synchronized (track) {
            while (track.length() > 0) track.remove(0);
        }
    }

    private void acquireWakeLock() {
        try {
            PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
            if (pm != null) {
                wakeLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "Xt5Control:Trip");
                wakeLock.setReferenceCounted(false);
                wakeLock.acquire();
            }
        } catch (Exception ignored) {}
    }

    private void releaseWakeLock() {
        try {
            if (wakeLock != null && wakeLock.isHeld()) wakeLock.release();
        } catch (Exception ignored) {}
        wakeLock = null;
    }

    private boolean hasFineLocation() {
        return ContextCompat.checkSelfPermission(this, Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED;
    }

    @SuppressWarnings("MissingPermission")
    private void startLocationUpdates() {
        if (locationManager == null || !hasFineLocation()) return;
        try {
            Location lastGps = locationManager.getLastKnownLocation(LocationManager.GPS_PROVIDER);
            Location lastNet = locationManager.getLastKnownLocation(LocationManager.NETWORK_PROVIDER);
            Location last = lastGps != null && (lastNet == null || lastGps.getTime() >= lastNet.getTime()) ? lastGps : lastNet;
            if (last != null && System.currentTimeMillis() - last.getTime() < 120000) {
                onLocationUpdate(last, true);
            }
        } catch (Exception ignored) {}

        try {
            if (locationManager.isProviderEnabled(LocationManager.GPS_PROVIDER)) {
                locationManager.requestLocationUpdates(LocationManager.GPS_PROVIDER, 1000L, 1.5f, locationListener, Looper.getMainLooper());
                gpsStarted = true;
            }
            if (locationManager.isProviderEnabled(LocationManager.NETWORK_PROVIDER)) {
                locationManager.requestLocationUpdates(LocationManager.NETWORK_PROVIDER, 4000L, 8f, locationListener, Looper.getMainLooper());
                gpsStarted = true;
            }
        } catch (Exception ignored) {}
    }

    private final LocationListener locationListener = new LocationListener() {
        @Override
        public void onLocationChanged(Location location) {
            onLocationUpdate(location, false);
        }

        @Override
        public void onProviderEnabled(String provider) {}

        @Override
        public void onProviderDisabled(String provider) {}
    };

    private void onLocationUpdate(Location location, boolean initial) {
        if (location == null) return;
        boolean gps = LocationManager.GPS_PROVIDER.equals(location.getProvider());
        if (location.hasAccuracy() && location.getAccuracy() > (gps ? 65f : 180f)) return;
        long nowMs = System.currentTimeMillis();
        double lat = location.getLatitude();
        double lon = location.getLongitude();
        double speedGps = location.hasSpeed() ? Math.max(0, location.getSpeed() * 3.6) : -1;
        if (speedGps >= 0) lastGpsSpeedKmh = speedGps;

        if (!Double.isNaN(lastAcceptedLat)) {
            double d = haversine(lastAcceptedLat, lastAcceptedLon, lat, lon);
            double dtS = lastAcceptedLocationAt > 0 ? Math.max(0.2, (nowMs - lastAcceptedLocationAt) / 1000.0) : 0;
            double maxReasonable = Math.max(90.0, dtS * 22.0 + 25.0);
            if (d >= 1.2 && d <= maxReasonable) {
                distanceM += d;
                if (speedGps < 0) lastGpsSpeedKmh = (d / Math.max(0.5, dtS)) * 3.6;
            }
            if (d > 0.4) {
                lastAcceptedLat = lat;
                lastAcceptedLon = lon;
                lastAcceptedLocationAt = nowMs;
            }
        } else {
            lastAcceptedLat = lat;
            lastAcceptedLon = lon;
            lastAcceptedLocationAt = nowMs;
        }
        currentLat = lat;
        currentLon = lon;
        if (!initial) lastLocationAt = nowMs;
        else if (lastLocationAt == 0) lastLocationAt = nowMs;
    }

    private static double haversine(double lat1, double lon1, double lat2, double lon2) {
        double r = 6371000.0;
        double dLat = Math.toRadians(lat2 - lat1);
        double dLon = Math.toRadians(lon2 - lon1);
        double a = Math.sin(dLat / 2) * Math.sin(dLat / 2)
            + Math.cos(Math.toRadians(lat1)) * Math.cos(Math.toRadians(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
        return 2 * r * Math.asin(Math.min(1, Math.sqrt(a)));
    }

    private void tick() {
        long nowElapsed = SystemClock.elapsedRealtime();
        long dtMs = Math.min(2500, Math.max(0, nowElapsed - lastTickElapsed));
        lastTickElapsed = nowElapsed;

        boolean bleFresh = Xt5Telemetry.isFresh(6000);
        if (bleFresh) {
            if (Xt5Telemetry.batteryPct >= 0) {
                if (startBatteryPct < 0) startBatteryPct = Xt5Telemetry.batteryPct;
                currentBatteryPct = Xt5Telemetry.batteryPct;
            }
            if (Xt5Telemetry.voltageV > 0) {
                if (startVoltageV < 0) startVoltageV = Xt5Telemetry.voltageV;
                currentVoltageV = Xt5Telemetry.voltageV;
                if (minVoltageV < 0 || currentVoltageV < minVoltageV) minVoltageV = currentVoltageV;
            }
        }

        double speed = bleFresh && Xt5Telemetry.speedKmh >= 0 ? Xt5Telemetry.speedKmh : lastGpsSpeedKmh;
        currentSpeedKmh = speed;
        if (speed > maxSpeedKmh) maxSpeedKmh = speed;

        if (speed > 0.8) {
            movingMs += dtMs;
            isStopped = false;
            inStop = false;
        } else {
            stoppedMs += dtMs;
            isStopped = true;
            if (!inStop && (movingMs > 3000 || (nowElapsed - startedElapsed) > 8000)) {
                inStop = true;
                stopsCount += 1;
            }
        }

        // Muestra compacta para el análisis posterior.
        long elapsedS = Math.max(0, (SystemClock.elapsedRealtime() - startedElapsed) / 1000);
        if (speed > 0.8 || elapsedS % 5 == 0) {
            try {
                JSONObject p = new JSONObject();
                p.put("t", elapsedS);
                if (lastLocationAt > 0) {
                    p.put("lat", round6(currentLat));
                    p.put("lon", round6(currentLon));
                }
                p.put("v", Math.round(speed * 10) / 10.0);
                if (currentBatteryPct > 0) p.put("b", (int) Math.round(currentBatteryPct));
                if (currentVoltageV > 0) p.put("u", Math.round(currentVoltageV * 100) / 100.0);
                synchronized (track) {
                    track.put(p);
                    trackCount = track.length();
                }
            } catch (Exception ignored) {}
        }

        notificationCounter += 1;
        if (notificationCounter >= 4) {
            notificationCounter = 0;
            updateNotification();
        }

        // Avisos hápticos: un pulso por giro (2 = derecha, 1 largo = izquierda) y llegada.
        if (vibrator != null) {
            for (int i = 0; i < turnCues.length() && i < turnFired.length; i += 1) {
                if (turnFired[i]) continue;
                JSONObject cue = turnCues.optJSONObject(i);
                if (cue == null) continue;
                double atM = cue.optDouble("atM", -1);
                String dir = cue.optString("dir", "R");
                if (atM > 0 && distanceM >= atM - 55 && distanceM <= atM + 120) {
                    turnFired[i] = true;
                    buzz(dir);
                }
            }
            if (!arrivedCue && plannedDistanceM > 80 && distanceM >= plannedDistanceM - 35) {
                arrivedCue = true;
                buzz("arrive");
            }
        }
    }

    private void buzz(String pattern) {
        if (vibrator == null || !vibrator.hasVibrator()) return;
        long[] timings;
        if ("right".equals(pattern) || "R".equals(pattern)) timings = new long[] { 0, 70, 70, 70 };
        else if ("left".equals(pattern) || "L".equals(pattern)) timings = new long[] { 0, 240 };
        else if ("arrive".equals(pattern)) timings = new long[] { 0, 120, 90, 120, 90, 240 };
        else timings = new long[] { 0, 45 };
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                vibrator.vibrate(android.os.VibrationEffect.createWaveform(timings, -1));
            } else {
                vibrator.vibrate(timings, -1);
            }
        } catch (Exception ignored) {}
    }

    private static double round6(double v) {
        return Math.round(v * 1000000.0) / 1000000.0;
    }

    private void ensureChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationManager nm = getSystemService(NotificationManager.class);
            if (nm != null && nm.getNotificationChannel(CHANNEL_ID) == null) {
                NotificationChannel channel = new NotificationChannel(CHANNEL_ID, "Viaje en curso", NotificationManager.IMPORTANCE_LOW);
                channel.setDescription("Muestra batería real y avance mientras grabás un viaje.");
                channel.setShowBadge(false);
                nm.createNotificationChannel(channel);
            }
        }
    }

    private Notification buildNotification() {
        long elapsedMs = Math.max(0, System.currentTimeMillis() - startedAt);
        long elapsedS = elapsedMs / 1000;
        String batt = currentBatteryPct > 0 ? Math.round(currentBatteryPct) + "%" : "--";
        String km;
        if (distanceM >= 1000) km = String.format(Locale.US, "%.1f km", distanceM / 1000.0);
        else km = String.format(Locale.US, "%.0f m", distanceM);
        StringBuilder text = new StringBuilder();
        text.append("Batería ").append(batt);
        if (plannedDistanceM > 0) {
            double remainingKm = Math.max(0, plannedDistanceM - distanceM) / 1000.0;
            text.append(" · faltan ").append(String.format(Locale.US, "%.1f km", remainingKm));
            if (plannedDurationS > 0) {
                long remainingS = Math.max(0, (long) plannedDurationS - elapsedS);
                if (remainingS > 0) {
                    text.append(" · ").append(remainingS >= 60 ? (remainingS / 60) + " min" : remainingS + " s");
                }
            }
        } else {
            text.append(" · ").append(km);
        }

        Intent open = new Intent(this, MainActivity.class);
        open.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        open.putExtra("openTrip", true);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M ? PendingIntent.FLAG_IMMUTABLE : 0);
        PendingIntent contentIntent = PendingIntent.getActivity(this, 1, open, flags);

        Intent stop = new Intent(this, Xt5TripService.class);
        stop.setAction(ACTION_STOP);
        PendingIntent stopIntent = PendingIntent.getService(this, 2, stop, flags);

        String title = selfTest
            ? "Prueba en segundo plano"
            : plannedDistanceM > 0 && routeName != null && !routeName.isEmpty()
                ? "Viaje en curso · " + routeName
                : "Viaje en curso";
        if (title.length() > 42) title = title.substring(0, 40) + "…";

        return new NotificationCompat.Builder(this, CHANNEL_ID)
            .setSmallIcon(android.R.drawable.ic_menu_mylocation)
            .setContentTitle(title)
            .setContentText(selfTest ? "Grabando GPS y batería de prueba con la pantalla apagada" : text.toString())
            .setSubText("XT5 Control · tocá para abrir")
            .setContentIntent(contentIntent)
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setSilent(true)
            .setCategory(NotificationCompat.CATEGORY_SERVICE)
            .setPriority(NotificationCompat.PRIORITY_LOW)
            .addAction(0, "Terminar viaje", stopIntent)
            .build();
    }

    private void updateNotification() {
        try {
            NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null) nm.notify(NOTIFICATION_ID, buildNotification());
        } catch (Exception ignored) {}
    }

    private JSONObject buildSummary() {
        JSONObject o = new JSONObject();
        try {
            long now = System.currentTimeMillis();
            double elapsedS = Math.max(0, (now - startedAt) / 1000.0);
            o.put("id", startedAt);
            o.put("routeName", routeName != null ? routeName : "");
            o.put("startedAt", startedAt);
            o.put("endedAt", now);
            o.put("durationS", elapsedS);
            o.put("movingS", movingMs / 1000.0);
            o.put("stoppedS", stoppedMs / 1000.0);
            o.put("distanceM", distanceM);
            o.put("avgSpeedKmh", elapsedS > 1 ? (distanceM / 1000.0) / (elapsedS / 3600.0) : 0);
            o.put("maxSpeedKmh", maxSpeedKmh);
            o.put("stops", stopsCount);
            o.put("startBatteryPct", startBatteryPct > 0 ? startBatteryPct : JSONObject.NULL);
            o.put("endBatteryPct", currentBatteryPct > 0 ? currentBatteryPct : JSONObject.NULL);
            double used = startBatteryPct > 0 && currentBatteryPct > 0 ? Math.max(0, startBatteryPct - currentBatteryPct) : -1;
            o.put("batteryUsedPct", used >= 0 ? used : JSONObject.NULL);
            o.put("startVoltageV", startVoltageV > 0 ? startVoltageV : JSONObject.NULL);
            o.put("endVoltageV", currentVoltageV > 0 ? currentVoltageV : JSONObject.NULL);
            o.put("minVoltageV", minVoltageV > 0 ? minVoltageV : JSONObject.NULL);
            double consumption = -1;
            if (used > 0 && distanceM >= 100) {
                double energyWh = (used / 100.0) * USABLE_WH;
                consumption = energyWh / (distanceM / 1000.0);
            }
            o.put("consumptionWhKm", consumption > 0 ? consumption : JSONObject.NULL);
            o.put("plannedDistanceM", plannedDistanceM);
            o.put("plannedDurationS", plannedDurationS);
            o.put("plannedEndBatteryPct", plannedEndBatteryPct > 0 ? plannedEndBatteryPct : JSONObject.NULL);
            o.put("trackPoints", trackCount);
        } catch (Exception ignored) {}
        return o;
    }

    private void saveTripFiles(JSONObject summary) {
        try {
            File dir = new File(getFilesDir(), "trips");
            if (!dir.exists()) dir.mkdirs();
            JSONObject full = new JSONObject(summary.toString());
            synchronized (track) {
                full.put("track", track);
            }
            String fullName = "trip-" + startedAt + ".json";
            try (FileOutputStream out = new FileOutputStream(new File(dir, fullName))) {
                out.write(full.toString().getBytes(StandardCharsets.UTF_8));
            }
            try (FileOutputStream out = new FileOutputStream(new File(getFilesDir(), "last_trip_summary.json"))) {
                out.write(summary.toString().getBytes(StandardCharsets.UTF_8));
            }
            lastSavedSummary = summary.toString();
        } catch (Exception ignored) {}
    }

    private void finishTrip() {
        if (finishing) return;
        finishing = true;
        running = false;
        finishedAt = System.currentTimeMillis();
        JSONObject summary = buildSummary();
        if (!selfTest) saveTripFiles(summary);
        cleanup();
        try {
            stopForeground(true);
        } catch (Exception ignored) {}
        stopSelf();
    }

    private void cleanup() {
        if (handler != null && tickRunnable != null) handler.removeCallbacks(tickRunnable);
        if (locationManager != null) {
            try {
                locationManager.removeUpdates(locationListener);
            } catch (Exception ignored) {}
        }
        gpsStarted = false;
        releaseWakeLock();
        try {
            Xt5BleClient.get(this).setKeepAlive(false);
        } catch (Exception ignored) {}
    }

    @Override
    public void onDestroy() {
        if (running) {
            running = false;
            finishedAt = System.currentTimeMillis();
            if (!selfTest) saveTripFiles(buildSummary());
        }
        cleanup();
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}
