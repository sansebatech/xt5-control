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
import android.media.AudioAttributes;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;
import android.os.SystemClock;
import android.speech.tts.TextToSpeech;
import androidx.core.app.NotificationCompat;
import androidx.core.content.ContextCompat;
import java.io.BufferedReader;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.List;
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
    public static final String EXTRA_VOICE_ENABLED = "voiceEnabled";
    public static final String EXTRA_LANG = "lang";
    public static final String EXTRA_ROUTE_GEOMETRY = "routeGeometry";
    public static final String EXTRA_STOPS = "stops";
    public static final String EXTRA_PREFERENCE = "preference";
    public static final String EXTRA_PLANNED_SPEED = "plannedAvgSpeedKmh";
    public static final String EXTRA_LOW_POWER = "lowPower";
    public static final String EXTRA_VIBRATE_TURNS = "vibrateTurns";
    public static final String EXTRA_DISCARD = "discard";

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
    public static volatile double recentAvgSpeedKmh = 0;
    public static volatile long lockedMoveAlertAt = 0;
    public static volatile int lockedMoveCount = 0;
    public static volatile int rerouteCount = 0;
    public static volatile long lastRerouteAt = 0;
    public static volatile boolean offRoute = false;
    public static volatile boolean rerouting = false;
    public static volatile String lastRerouteError = null;
    public static volatile double remainingDurationS = 0;
    public static volatile String liveRouteGeometryJson = "[]";
    public static volatile String liveRouteStopsJson = "[]";
    /** true cuando ya se alcanzó la última parada de la ruta activa. */
    public static volatile boolean routeCompleted = false;
    /** Geometría original del plan (no se pisa con los recálculos) para el resumen del viaje. */
    private String plannedRouteGeometryJson = "[]";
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
    private boolean discardOnFinish = false;
    private int notificationCounter = 0;
    private JSONArray turnCues = new JSONArray();
    private boolean[] turnFired = new boolean[0];
    private boolean[] turnFarFired = new boolean[0];
    private boolean[] turnNearFired = new boolean[0];
    private boolean arrivedCue = false;
    private android.os.Vibrator vibrator = null;
    private boolean vibrateTurns = true;
    private boolean bandTurns = false;

    // Ventana móvil de velocidades recientes (últimos 30 s, sin ceros) para ETA en vivo.
    private final ArrayDeque<Long> speedWindowTimes = new ArrayDeque<>();
    private final ArrayDeque<Double> speedWindowValues = new ArrayDeque<>();
    // Ventanas cortas para suavizar lecturas de batería/voltaje bajo carga (caídas transitorias del scooter).
    private final ArrayDeque<Double> batterySamples = new ArrayDeque<>();
    private final ArrayDeque<Double> voltageSamples = new ArrayDeque<>();
    private double stableBatteryPct = -1;
    private double stableMinVoltageV = -1;

    // Detección de movimiento con scooter bloqueado (solo log/aviso para la UI).
    private long lockedMovingStartElapsed = 0;
    private boolean lockedMoveLatched = false;

    // Voz offline dentro del servicio (funciona con pantalla apagada).
    private TextToSpeech tts = null;
    private boolean ttsReady = false;
    private boolean ttsInitFailed = false;
    private boolean voiceInitStarted = false;
    private boolean voiceEnabled = false;
    private String voiceLang = "es";
    private final List<String> pendingVoice = new ArrayList<>();

    // Reruteo automático offline (motor nativo).
    private static class RouteStop {
        String name;
        String kind;
        double lat;
        double lon;
        double absAtM;
    }

    private final List<RouteStop> routeStops = new ArrayList<>();
    private int remainingStopIndex = 0;
    // Consumo real registrado por tramo (entre paradas alcanzadas).
    private final List<JSONObject> tripLegs = new ArrayList<>();
    private double legStartM = 0;
    private long legStartAtMs = 0;
    private double legStartBatteryPct = -1;
    private int legNumber = 0;
    private double[] routeLon = new double[0];
    private double[] routeLat = new double[0];
    private double[] routeCum = new double[0];
    private double routeStartDistM = 0;
    private String routePreference = "balanced";
    public static volatile double plannedAvgSpeedKmh = 0;
    private volatile Xt5OfflineRouter router = null;
    private volatile boolean routerLoadFailed = false;
    private volatile boolean routerLoading = false;
    private long routeGraceUntilElapsed = 0;
    private double offRouteSinceElapsed = 0;
    private long lastDeviationElapsed = 0;
    private boolean deviationLatched = false;
    private double lastFixLat = Double.NaN;
    private double lastFixLon = Double.NaN;
    private long lastFixAtMs = 0;
    private long lastMovedAtElapsed = 0;
    private long lastRerouteFailureVoiceAt = 0;
    private double lastRerouteVoiceAt = 0;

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
            double remaining = plannedDistanceM > 0 ? Math.max(0, plannedDistanceM - distanceM) : -1;
            if (routeCompleted) remaining = 0;
            o.put("distanceM", distanceM);
            o.put("remainingM", remaining);
            o.put("routeCompleted", routeCompleted);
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
            o.put("recentAvgSpeedKmh", recentAvgSpeedKmh);
            o.put("lockedMoveAlertAt", lockedMoveAlertAt);
            o.put("lockedMoveCount", lockedMoveCount);
            o.put("lat", lastLocationAt > 0 ? currentLat : JSONObject.NULL);
            o.put("lon", lastLocationAt > 0 ? currentLon : JSONObject.NULL);
            o.put("rerouteCount", rerouteCount);
            o.put("lastRerouteAt", lastRerouteAt);
            o.put("offRoute", offRoute);
            o.put("rerouting", rerouting);
            o.put("remainingDurationS", remainingDurationS);
            o.put("plannedAvgSpeedKmh", plannedAvgSpeedKmh);
            try {
                o.put("routeStops", new JSONArray(liveRouteStopsJson));
                o.put("routeGeometry", new JSONArray(liveRouteGeometryJson));
            } catch (Exception ignored) {}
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
            discardOnFinish = intent != null && intent.getBooleanExtra(EXTRA_DISCARD, false);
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
        discardOnFinish = false;
        shutdownVoice();
        resetState();
        routeName = intent.getStringExtra(EXTRA_ROUTE_NAME) != null ? intent.getStringExtra(EXTRA_ROUTE_NAME) : "";
        plannedDistanceM = intent.getDoubleExtra(EXTRA_PLANNED_DISTANCE, 0);
        plannedDurationS = intent.getDoubleExtra(EXTRA_PLANNED_DURATION, 0);
        plannedEndBatteryPct = intent.getDoubleExtra(EXTRA_PLANNED_END_BATTERY, -1);
        remainingDurationS = plannedDurationS;
        selfTest = intent.getBooleanExtra(EXTRA_SELF_TEST, false);
        boolean storedLowPower = getSharedPreferences("xt5_low_power", MODE_PRIVATE).getBoolean("enabled", false);
        lowPower = intent.hasExtra(EXTRA_LOW_POWER)
            ? intent.getBooleanExtra(EXTRA_LOW_POWER, storedLowPower)
            : storedLowPower;
        appliedGpsIntervalMs = -1;
        appliedGpsDistanceM = -1f;
        appliedNetworkIntervalMs = -1;
        appliedNetworkDistanceM = -1f;
        try {
            String rawTurns = intent.getStringExtra(EXTRA_TURNS);
            turnCues = rawTurns != null && !rawTurns.isEmpty() ? new JSONArray(rawTurns) : new JSONArray();
            turnFired = new boolean[turnCues.length()];
            turnFarFired = new boolean[turnCues.length()];
            turnNearFired = new boolean[turnCues.length()];
            arrivedCue = false;
        } catch (Exception ignored) {
            turnCues = new JSONArray();
            turnFired = new boolean[0];
            turnFarFired = new boolean[0];
            turnNearFired = new boolean[0];
            arrivedCue = false;
        }
        vibrator = (android.os.Vibrator) getSystemService(Context.VIBRATOR_SERVICE);
        vibrateTurns = intent.getBooleanExtra(EXTRA_VIBRATE_TURNS, true);
        try {
            bandTurns = getSharedPreferences("xt5_alarm", MODE_PRIVATE).getBoolean("band_turns", false);
        } catch (Exception ignored) {
            bandTurns = false;
        }
        String rawLang = intent.getStringExtra(EXTRA_LANG);
        voiceLang = "en".equalsIgnoreCase(rawLang) ? "en" : "es";
        voiceEnabled = intent.getBooleanExtra(EXTRA_VOICE_ENABLED, false);
        if (voiceEnabled && !selfTest) initVoice();

        startedAt = System.currentTimeMillis();
        startedElapsed = SystemClock.elapsedRealtime();
        lastTickElapsed = startedElapsed;
        running = true;
        legStartAtMs = startedAt;
        legStartM = 0;
        legNumber = 0;
        legStartBatteryPct = -1;

        try {
            String rawGeometry = intent.getStringExtra(EXTRA_ROUTE_GEOMETRY);
            String rawStops = intent.getStringExtra(EXTRA_STOPS);
            String pref = intent.getStringExtra(EXTRA_PREFERENCE);
            routePreference = pref != null && !pref.isEmpty() ? pref : "balanced";
            double avgSpeed = intent.getDoubleExtra(EXTRA_PLANNED_SPEED, 0);
            if (!(avgSpeed > 0) && plannedDistanceM > 0 && plannedDurationS > 0) {
                avgSpeed = (plannedDistanceM / 1000.0) / (plannedDurationS / 3600.0);
            }
            plannedAvgSpeedKmh = Math.max(6.0, Math.min(35.0, avgSpeed > 0 ? avgSpeed : 15.0));
            initRoute(rawGeometry, rawStops);
            routeGraceUntilElapsed = startedElapsed + 10000;
            if (!selfTest && routeLon.length >= 2 && !routeStops.isEmpty()) preloadRouter();
        } catch (Exception ignored) {}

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
            if (startBatteryPct > 0) legStartBatteryPct = startBatteryPct;
            if (startBatteryPct > 0) {
                batterySamples.addLast(startBatteryPct);
                stableBatteryPct = startBatteryPct;
            }
            if (startVoltageV > 0) {
                voltageSamples.addLast(startVoltageV);
                stableMinVoltageV = startVoltageV;
            }
        }
        try {
            Xt5BleClient.get(this).setTripActive(true);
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
        recentAvgSpeedKmh = 0;
        speedWindowTimes.clear();
        speedWindowValues.clear();
        batterySamples.clear();
        voltageSamples.clear();
        stableBatteryPct = -1;
        stableMinVoltageV = -1;
        lockedMoveAlertAt = 0;
        lockedMoveCount = 0;
        lockedMovingStartElapsed = 0;
        lockedMoveLatched = false;
        pendingVoice.clear();
        rerouteCount = 0;
        lastRerouteAt = 0;
        offRoute = false;
        rerouting = false;
        lastRerouteError = null;
        remainingDurationS = plannedDurationS;
        liveRouteGeometryJson = "[]";
        plannedRouteGeometryJson = "[]";
        liveRouteStopsJson = "[]";
        routeCompleted = false;
        routeLon = new double[0];
        routeLat = new double[0];
        routeCum = new double[0];
        routeStartDistM = 0;
        routeStops.clear();
        remainingStopIndex = 0;
        tripLegs.clear();
        legStartM = 0;
        legStartAtMs = 0;
        legStartBatteryPct = -1;
        legNumber = 0;
        routeGraceUntilElapsed = 0;
        offRouteSinceElapsed = 0;
        lastDeviationElapsed = 0;
        deviationLatched = false;
        lastFixLat = Double.NaN;
        lastFixLon = Double.NaN;
        lastFixAtMs = 0;
        lastMovedAtElapsed = 0;
        lastRerouteFailureVoiceAt = 0;
        lastRerouteVoiceAt = 0;
        router = null;
        routerLoadFailed = false;
        routerLoading = false;
        synchronized (track) {
            while (track.length() > 0) track.remove(0);
        }
    }

    // ------------------------------------------------------------------
    // Reruteo automático offline
    // ------------------------------------------------------------------

    private void initRoute(String geometryJson, String stopsJson) {
        try {
            if (geometryJson != null && !geometryJson.isEmpty()) {
                JSONArray geom = new JSONArray(geometryJson);
                double[] lons = new double[geom.length()];
                double[] lats = new double[geom.length()];
                int count = 0;
                for (int i = 0; i < geom.length(); i += 1) {
                    JSONArray pair = geom.optJSONArray(i);
                    if (pair == null || pair.length() < 2) continue;
                    double lon = pair.optDouble(0);
                    double lat = pair.optDouble(1);
                    if (!Double.isFinite(lon) || !Double.isFinite(lat)) continue;
                    if (count > 0 && Math.abs(lons[count - 1] - lon) < 1e-9 && Math.abs(lats[count - 1] - lat) < 1e-9) continue;
                    lons[count] = lon;
                    lats[count] = lat;
                    count += 1;
                }
                routeLon = new double[count];
                routeLat = new double[count];
                routeCum = new double[count];
                System.arraycopy(lons, 0, routeLon, 0, count);
                System.arraycopy(lats, 0, routeLat, 0, count);
                for (int i = 1; i < count; i += 1) {
                    routeCum[i] = routeCum[i - 1] + Xt5OfflineRouter.haversineM(routeLon[i - 1], routeLat[i - 1], routeLon[i], routeLat[i]);
                }
            }
            routeStops.clear();
            if (stopsJson != null && !stopsJson.isEmpty()) {
                JSONArray arr = new JSONArray(stopsJson);
                for (int i = 0; i < arr.length(); i += 1) {
                    JSONObject s = arr.optJSONObject(i);
                    if (s == null) continue;
                    double lat = s.optDouble("lat", Double.NaN);
                    double lon = s.optDouble("lon", Double.NaN);
                    if (!Double.isFinite(lat) || !Double.isFinite(lon)) continue;
                    RouteStop stop = new RouteStop();
                    stop.name = s.optString("name", i + 1 == arr.length() ? "Destino" : "Parada " + (i + 1));
                    stop.kind = "end".equals(s.optString("kind", "")) ? "end" : "stop";
                    stop.lat = lat;
                    stop.lon = lon;
                    stop.absAtM = s.optDouble("atM", 0);
                    if (!(stop.absAtM > 0)) stop.absAtM = 0;
                    routeStops.add(stop);
                }
                if (!routeStops.isEmpty()) {
                    routeStops.get(routeStops.size() - 1).kind = "end";
                }
            }
            remainingStopIndex = 0;
            publishRouteState();
            plannedRouteGeometryJson = liveRouteGeometryJson;
        } catch (Exception ignored) {}
    }

    private void publishRouteState() {
        try {
            JSONArray geom = new JSONArray();
            for (int i = 0; i < routeLon.length; i += 1) {
                JSONArray pair = new JSONArray();
                pair.put(round6(routeLon[i]));
                pair.put(round6(routeLat[i]));
                geom.put(pair);
            }
            liveRouteGeometryJson = geom.toString();
            JSONArray stops = new JSONArray();
            for (int i = remainingStopIndex; i < routeStops.size(); i += 1) {
                RouteStop stop = routeStops.get(i);
                JSONObject o = new JSONObject();
                o.put("name", stop.name);
                o.put("kind", stop.kind);
                o.put("lat", round6(stop.lat));
                o.put("lon", round6(stop.lon));
                o.put("atM", Math.round(stop.absAtM * 10) / 10.0);
                stops.put(o);
            }
            liveRouteStopsJson = stops.toString();
            routeCompleted = !routeStops.isEmpty() && remainingStopIndex >= routeStops.size();
        } catch (Exception ignored) {}
    }

    private void preloadRouter() {
        if (router != null || routerLoading || routerLoadFailed) return;
        routerLoading = true;
        Thread loader = new Thread(() -> {
            try {
                router = loadRouter();
            } catch (Exception ex) {
                routerLoadFailed = true;
            } finally {
                routerLoading = false;
            }
        }, "xt5-router-load");
        loader.setDaemon(true);
        loader.start();
    }

    private Xt5OfflineRouter loadRouter() throws Exception {
        File graph = Xt5MapPackStore.activeGraphFile(this);
        if (graph == null || !graph.exists()) {
            throw new Xt5OfflineRouter.RouteException("offline_asset", "No hay un pack de mapas descargado para recalcular.");
        }
        StringBuilder sb = new StringBuilder((int) Math.min(graph.length(), 8_000_000));
        try (BufferedReader reader = new BufferedReader(new InputStreamReader(new FileInputStream(graph), StandardCharsets.UTF_8))) {
            char[] buf = new char[8192];
            int n;
            while ((n = reader.read(buf)) > 0) sb.append(buf, 0, n);
        }
        return Xt5OfflineRouter.fromJson(sb.toString());
    }

    /** Proyección del punto sobre la geometría activa; devuelve [distanceM, alongM] o null. */
    private double[] projectOnActiveRoute(double lon, double lat) {
        int n = routeLon.length;
        if (n == 0) return null;
        if (n == 1) {
            return new double[] { Xt5OfflineRouter.haversineM(lon, lat, routeLon[0], routeLat[0]), 0 };
        }
        double cosLat = Math.cos(Math.toRadians(lat));
        double kx = 111320.0 * cosLat;
        double ky = 110540.0;
        double bestDist = 1e18;
        double bestAlong = 0;
        for (int i = 0; i + 1 < n; i += 1) {
            double ax = (routeLon[i] - lon) * kx;
            double ay = (routeLat[i] - lat) * ky;
            double bx = (routeLon[i + 1] - lon) * kx;
            double by = (routeLat[i + 1] - lat) * ky;
            double dx = bx - ax;
            double dy = by - ay;
            double len2 = dx * dx + dy * dy;
            double t = len2 > 0 ? -(ax * dx + ay * dy) / len2 : 0;
            if (t < 0) t = 0;
            if (t > 1) t = 1;
            double px = ax + dx * t;
            double py = ay + dy * t;
            double d = Math.hypot(px, py);
            if (d < bestDist) {
                bestDist = d;
                bestAlong = routeCum[i] + (routeCum[i + 1] - routeCum[i]) * t;
            }
        }
        return new double[] { bestDist, bestAlong };
    }

    private static final double DEVIATION_THRESHOLD_M = 28.0;
    private static final long DEVIATION_CONFIRM_MS = 3000;
    private static final double DEVIATION_MIN_SPEED_KMH = 2.5;

    private void handleRouteOnFix(Location location) {
        if (selfTest || routeLon.length < 2 || routeStops.isEmpty() || remainingStopIndex >= routeStops.size()) return;
        long nowElapsed = SystemClock.elapsedRealtime();
        long nowMs = System.currentTimeMillis();
        double lat = location.getLatitude();
        double lon = location.getLongitude();
        if (location.hasAccuracy() && location.getAccuracy() > 45f) return;

        double[] proj = projectOnActiveRoute(lon, lat);
        if (proj == null) return;

        // Avance sobre la ruta y paso por paradas.
        if (proj[0] <= 80.0) {
            double progressAbs = routeStartDistM + proj[1];
            boolean onRoute = proj[0] <= 60.0;
            while (remainingStopIndex < routeStops.size()) {
                RouteStop stop = routeStops.get(remainingStopIndex);
                double distStop = Xt5OfflineRouter.haversineM(lon, lat, stop.lon, stop.lat);
                boolean reached = distStop <= 35.0 || (onRoute && stop.absAtM > 0 && progressAbs >= stop.absAtM + 30.0 && distStop <= 220.0);
                if (!reached) break;
                recordLeg(stop, nowMs);
                remainingStopIndex += 1;
                publishRouteState();
            }
        }
        if (remainingStopIndex >= routeStops.size()) {
            offRoute = false;
            offRouteSinceElapsed = 0;
            deviationLatched = false;
            return;
        }

        // Movimiento real (GPS o desplazamiento entre fixes) para evitar falsos positivos parado.
        double speedKmh = location.hasSpeed() ? Math.max(0f, location.getSpeed() * 3.6f) : -1;
        boolean moved = false;
        if (!Double.isNaN(lastFixLat)) {
            double step = Xt5OfflineRouter.haversineM(lastFixLon, lastFixLat, lon, lat);
            double dtS = lastFixAtMs > 0 ? Math.max(0.2, (nowMs - lastFixAtMs) / 1000.0) : 0;
            if (step > 1.5 && (speedKmh < 0 ? step / Math.max(0.2, dtS) > (DEVIATION_MIN_SPEED_KMH / 3.6) * 0.5 : true)) {
                moved = true;
            }
        }
        double inferred = -1;
        if (!Double.isNaN(lastFixLat) && lastFixAtMs > 0) {
            double step = Xt5OfflineRouter.haversineM(lastFixLon, lastFixLat, lon, lat);
            inferred = step / Math.max(0.2, (nowMs - lastFixAtMs) / 1000.0) * 3.6;
        }
        boolean moving = moved || (speedKmh >= DEVIATION_MIN_SPEED_KMH) || inferred >= DEVIATION_MIN_SPEED_KMH;
        lastFixLat = lat;
        lastFixLon = lon;
        lastFixAtMs = nowMs;
        if (moving) lastMovedAtElapsed = nowElapsed;

        boolean inGrace = nowElapsed < routeGraceUntilElapsed;
        boolean isOff = proj[0] > DEVIATION_THRESHOLD_M && moving && !inGrace;
        if (!isOff) {
            offRouteSinceElapsed = 0;
            deviationLatched = false;
            offRoute = false;
            return;
        }
        if (offRouteSinceElapsed == 0) offRouteSinceElapsed = nowElapsed;
        offRoute = true;
        if (!deviationLatched && nowElapsed - offRouteSinceElapsed >= DEVIATION_CONFIRM_MS) {
            boolean cooldownOk = lastDeviationElapsed == 0 || nowElapsed - lastDeviationElapsed >= DEVIATION_CONFIRM_MS;
            if (cooldownOk) {
                deviationLatched = true;
                lastDeviationElapsed = nowElapsed;
                triggerReroute();
            }
        }
    }

    private void triggerReroute() {
        if (rerouting) return;
        if (remainingStopIndex >= routeStops.size()) return;
        if (Double.isNaN(currentLat) || Double.isNaN(currentLon) || lastLocationAt == 0) return;
        final double fromLat = currentLat;
        final double fromLon = currentLon;
        final List<Xt5OfflineRouter.Stop> targets = new ArrayList<>();
        for (int i = remainingStopIndex; i < routeStops.size(); i += 1) {
            RouteStop stop = routeStops.get(i);
            targets.add(new Xt5OfflineRouter.Stop(stop.name, stop.kind, stop.lat, stop.lon));
        }
        rerouting = true;
        lastRerouteError = null;
        Thread worker = new Thread(() -> {
            try {
                Xt5OfflineRouter local = router;
                if (local == null) {
                    local = loadRouter();
                    router = local;
                }
                Xt5OfflineRouter.RouteResult result = local.route(
                    new Xt5OfflineRouter.Point(fromLon, fromLat),
                    targets,
                    routePreference
                );
                handler.post(() -> applyReroute(result));
            } catch (Exception ex) {
                String msg = ex.getMessage() != null ? ex.getMessage() : "No se pudo recalcular";
                handler.post(() -> onRerouteFailed(msg));
            }
        }, "xt5-reroute");
        worker.setDaemon(true);
        worker.start();
    }

    private void onRerouteFailed(String message) {
        rerouting = false;
        offRoute = false;
        offRouteSinceElapsed = 0;
        deviationLatched = true;
        lastRerouteError = message;
        long nowElapsed = SystemClock.elapsedRealtime();
        if (nowElapsed - lastRerouteFailureVoiceAt > 15000) {
            lastRerouteFailureVoiceAt = nowElapsed;
            if (voiceEnabled && !selfTest) {
                announceVoice("en".equalsIgnoreCase(voiceLang)
                    ? "No offline route found. Continue carefully"
                    : "No encontré ruta offline. Seguí con cuidado");
            }
        }
        updateNotification();
    }

    private void applyReroute(Xt5OfflineRouter.RouteResult result) {
        rerouting = false;
        if (result == null || result.geometry.size() < 2 || !(result.distanceM > 0.5)) {
            onRerouteFailed("Ruta vacía");
            return;
        }
        long nowElapsed = SystemClock.elapsedRealtime();
        long nowMs = System.currentTimeMillis();
        routeGraceUntilElapsed = nowElapsed + 8000;
        offRouteSinceElapsed = 0;
        deviationLatched = false;
        offRoute = false;

        // Geometría nueva.
        int count = result.geometry.size();
        double[] lons = new double[count];
        double[] lats = new double[count];
        for (int i = 0; i < count; i += 1) {
            lons[i] = result.geometry.get(i)[0];
            lats[i] = result.geometry.get(i)[1];
        }
        routeLon = lons;
        routeLat = lats;
        routeCum = new double[count];
        for (int i = 1; i < count; i += 1) {
            routeCum[i] = routeCum[i - 1] + Xt5OfflineRouter.haversineM(routeLon[i - 1], routeLat[i - 1], routeLon[i], routeLat[i]);
        }
        routeStartDistM = distanceM;

        // Paradas restantes con distancias absolutas nuevas.
        routeStops.clear();
        for (Xt5OfflineRouter.StopAt stop : result.stops) {
            RouteStop rs = new RouteStop();
            rs.name = stop.name;
            rs.kind = stop.kind;
            rs.lat = stop.lat;
            rs.lon = stop.lon;
            rs.absAtM = distanceM + stop.atM;
            routeStops.add(rs);
        }
        remainingStopIndex = 0;

        // Giros nuevos en coordenadas absolutas de distanceM.
        JSONArray newCues = new JSONArray();
        for (Xt5OfflineRouter.TurnCue cue : result.cues) {
            try {
                JSONObject o = new JSONObject();
                o.put("atM", Math.round((distanceM + cue.atM) * 10) / 10.0);
                o.put("dir", cue.dir);
                if (cue.name != null && !cue.name.isEmpty()) o.put("name", cue.name);
                newCues.put(o);
            } catch (Exception ignored) {}
        }
        turnCues = newCues;
        int cueCount = turnCues.length();
        turnFired = new boolean[cueCount];
        turnFarFired = new boolean[cueCount];
        turnNearFired = new boolean[cueCount];
        arrivedCue = false;

        // Distancias y duración estimada.
        double avgMs = (plannedAvgSpeedKmh > 0 ? plannedAvgSpeedKmh : 15.0) / 3.6;
        double newDurationS = result.distanceM / Math.max(1.5, avgMs);
        double elapsedS = Math.max(0, (nowMs - startedAt) / 1000.0);
        plannedDistanceM = distanceM + result.distanceM;
        remainingDurationS = newDurationS;
        plannedDurationS = elapsedS + newDurationS;

        rerouteCount += 1;
        lastRerouteAt = nowMs;
        lastRerouteError = null;
        publishRouteState();

        // Aviso inmediato: vibración + voz + notificación.
        buzz("alert");
        if (voiceEnabled && !selfTest) {
            announceVoice("en".equalsIgnoreCase(voiceLang)
                ? "You're off route, recalculating"
                : "Te desviaste, recalculando");
            lastRerouteVoiceAt = nowElapsed;
        }
        updateNotification();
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

    private boolean lowPower = false;
    private long appliedGpsIntervalMs = -1;
    private float appliedGpsDistanceM = -1f;
    private long appliedNetworkIntervalMs = -1;
    private float appliedNetworkDistanceM = -1f;

    @SuppressWarnings("MissingPermission")
    private void applyLocationPolicy(boolean moving, boolean force) {
        if (locationManager == null || !hasFineLocation()) return;
        long gpsInt = Xt5LowPower.gpsIntervalMs(lowPower, moving);
        float gpsDist = Xt5LowPower.gpsDistanceM(lowPower, moving);
        long netInt = Xt5LowPower.networkIntervalMs(lowPower, moving);
        float netDist = Xt5LowPower.networkDistanceM(lowPower, moving);
        if (!force && gpsInt == appliedGpsIntervalMs && gpsDist == appliedGpsDistanceM
                && netInt == appliedNetworkIntervalMs && netDist == appliedNetworkDistanceM) {
            return;
        }
        try {
            locationManager.removeUpdates(locationListener);
        } catch (Exception ignored) {}
        gpsStarted = false;
        try {
            if (locationManager.isProviderEnabled(LocationManager.GPS_PROVIDER)) {
                locationManager.requestLocationUpdates(LocationManager.GPS_PROVIDER, gpsInt, gpsDist, locationListener, Looper.getMainLooper());
                gpsStarted = true;
            }
            if (locationManager.isProviderEnabled(LocationManager.NETWORK_PROVIDER)) {
                locationManager.requestLocationUpdates(LocationManager.NETWORK_PROVIDER, netInt, netDist, locationListener, Looper.getMainLooper());
                gpsStarted = true;
            }
        } catch (Exception ignored) {}
        appliedGpsIntervalMs = gpsInt;
        appliedGpsDistanceM = gpsDist;
        appliedNetworkIntervalMs = netInt;
        appliedNetworkDistanceM = netDist;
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

        // Arranca con la política de movimiento para no demorar el primer fix.
        applyLocationPolicy(true, true);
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
            // Tope de velocidad realista (el XT5 llega a 50 km/h): un salto mayor es un glitch de GPS
            // y se descarta por completo (distancia, ruta y track) para no dibujar picos ni falsos desvíos.
            double maxReasonable = Math.max(45.0, dtS * 18.0 + 15.0);
            if (d > maxReasonable) {
                return;
            }
            if (d >= 1.2) {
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
        if (running) handleRouteOnFix(location);
    }

    private static double haversine(double lat1, double lon1, double lat2, double lon2) {
        double r = 6371000.0;
        double dLat = Math.toRadians(lat2 - lat1);
        double dLon = Math.toRadians(lon2 - lon1);
        double a = Math.sin(dLat / 2) * Math.sin(dLat / 2)
            + Math.cos(Math.toRadians(lat1)) * Math.cos(Math.toRadians(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
        return 2 * r * Math.asin(Math.min(1, Math.sqrt(a)));
    }

    private static double median(ArrayDeque<Double> values) {
        if (values == null || values.isEmpty()) return -1;
        double[] arr = new double[values.size()];
        int i = 0;
        for (double v : values) arr[i++] = v;
        java.util.Arrays.sort(arr);
        return arr[arr.length / 2];
    }

    private void tick() {
        long nowElapsed = SystemClock.elapsedRealtime();
        long dtMs = Math.min(2500, Math.max(0, nowElapsed - lastTickElapsed));
        lastTickElapsed = nowElapsed;

        boolean bleFresh = Xt5Telemetry.isFresh(6000);
        if (bleFresh) {
            if (Xt5Telemetry.batteryPct >= 0) {
                if (startBatteryPct < 0) startBatteryPct = Xt5Telemetry.batteryPct;
                if (legStartBatteryPct <= 0 && startBatteryPct > 0) legStartBatteryPct = startBatteryPct;
                currentBatteryPct = Xt5Telemetry.batteryPct;
                batterySamples.addLast(currentBatteryPct);
                while (batterySamples.size() > 9) batterySamples.removeFirst();
                // La batería del XT5 baja de golpe bajo aceleración y se recupera: usamos el valor
                // más alto reciente como referencia estable para el resumen/consumo (la pantalla sigue en vivo).
                double maxBattery = 0;
                for (double sample : batterySamples) if (sample > maxBattery) maxBattery = sample;
                if (maxBattery > 0) stableBatteryPct = maxBattery;
            }
            if (Xt5Telemetry.voltageV > 0) {
                if (startVoltageV < 0) startVoltageV = Xt5Telemetry.voltageV;
                currentVoltageV = Xt5Telemetry.voltageV;
                if (minVoltageV < 0 || currentVoltageV < minVoltageV) minVoltageV = currentVoltageV;
                voltageSamples.addLast(currentVoltageV);
                while (voltageSamples.size() > 9) voltageSamples.removeFirst();
                double medianV = median(voltageSamples);
                if (medianV > 0 && (stableMinVoltageV <= 0 || medianV < stableMinVoltageV)) stableMinVoltageV = medianV;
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
        if (lowPower) applyLocationPolicy(!isStopped, false);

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

        // Ventana móvil de velocidades recientes (últimos 30 s, ignorando ceros).
        if (speed > 0.05) {
            speedWindowTimes.addLast(nowElapsed);
            speedWindowValues.addLast(speed);
        }
        long speedCutoff = nowElapsed - 30000L;
        while (!speedWindowTimes.isEmpty() && speedWindowTimes.peekFirst() < speedCutoff) {
            speedWindowTimes.removeFirst();
            speedWindowValues.removeFirst();
        }
        if (speedWindowValues.isEmpty()) {
            recentAvgSpeedKmh = 0;
        } else {
            double sum = 0;
            for (double v : speedWindowValues) sum += v;
            recentAvgSpeedKmh = sum / speedWindowValues.size();
        }

        // Detección de movimiento con scooter bloqueado (solo detección/log para la UI).
        // NOTA: el bit real de alarma del scooter por BLE no está confirmado; esto se basa
        // únicamente en Xt5Telemetry.locked + la velocidad reportada, sin alarmas ni acciones.
        boolean lockedMoving = bleFresh && Xt5Telemetry.locked && speed > 1.2;
        if (lockedMoving) {
            if (lockedMovingStartElapsed == 0) lockedMovingStartElapsed = nowElapsed;
            if (!lockedMoveLatched && nowElapsed - lockedMovingStartElapsed >= 1500) {
                lockedMoveLatched = true;
                lockedMoveAlertAt = System.currentTimeMillis();
                lockedMoveCount += 1;
            }
        } else {
            lockedMovingStartElapsed = 0;
            lockedMoveLatched = false;
        }

        // Tiempo restante estimado (se actualiza al recalcular la ruta).
        if (plannedDurationS > 0) {
            long elapsedNowS = Math.max(0, (nowElapsed - startedElapsed) / 1000);
            remainingDurationS = Math.max(0, plannedDurationS - elapsedNowS);
        }

        // Si se detuvo fuera de ruta, no seguir marcando desvío por deriva del GPS.
        if (offRoute && !rerouting && lastMovedAtElapsed > 0 && nowElapsed - lastMovedAtElapsed > 2500) {
            offRoute = false;
            offRouteSinceElapsed = 0;
            deviationLatched = false;
        }

        // Avisos hápticos y por voz: un pulso por giro (2 = derecha, 1 largo = izquierda) y llegada.
        for (int i = 0; i < turnCues.length() && i < turnFired.length; i += 1) {
            JSONObject cue = turnCues.optJSONObject(i);
            if (cue == null) continue;
            double atM = cue.optDouble("atM", -1);
            if (atM <= 0) continue;
            String dir = cue.optString("dir", "R");
            String name = cue.optString("name", "");
            if ("null".equals(name)) name = "";

            if (i < turnNearFired.length && !turnNearFired[i]
                && distanceM >= atM - 18 && distanceM <= atM + 80) {
                turnNearFired[i] = true;
                if (i < turnFarFired.length) turnFarFired[i] = true;
                announceVoice(turnPhrase(dir, name, true));
            } else if (i < turnFarFired.length && !turnFarFired[i]
                && distanceM >= atM - 90 && distanceM <= atM + 100) {
                turnFarFired[i] = true;
                announceVoice(turnPhrase(dir, name, false));
            }

            if (!turnFired[i]
                && distanceM >= atM - 55 && distanceM <= atM + 120) {
                turnFired[i] = true;
                if (vibrateTurns && vibrator != null && vibrator.hasVibrator()) buzz(dir);
                if (bandTurns && !selfTest) {
                    Xt5AlarmController.showTurnAlert(this, dir, name, "en".equalsIgnoreCase(voiceLang));
                }
            }
        }
        final boolean reachedFinalStop = !routeStops.isEmpty() && remainingStopIndex >= routeStops.size();
        if (!arrivedCue && (reachedFinalStop || (plannedDistanceM > 80 && distanceM >= plannedDistanceM - 35))) {
            arrivedCue = true;
            if (vibrateTurns && vibrator != null && vibrator.hasVibrator()) buzz("arrive");
            if (bandTurns && !selfTest) {
                Xt5AlarmController.showArrivalAlert(this, "en".equalsIgnoreCase(voiceLang));
            }
            if (voiceEnabled && !selfTest) {
                announceVoice("en".equalsIgnoreCase(voiceLang) ? "You have arrived" : "Llegaste al destino");
            }
        }
    }

    private String turnPhrase(String dir, String name, boolean near) {
        boolean right = "R".equalsIgnoreCase(dir);
        boolean en = "en".equalsIgnoreCase(voiceLang);
        String cleanName = name != null ? name.trim() : "";
        if (near) {
            if (en) return right ? "Turn right now" : "Turn left now";
            return right ? "Girá ahora a la derecha" : "Girá ahora a la izquierda";
        }
        if (en) {
            String base = right ? "Turn right" : "Turn left";
            return cleanName.isEmpty() ? base : base + " onto " + cleanName;
        }
        String base = right ? "Girá a la derecha" : "Girá a la izquierda";
        return cleanName.isEmpty() ? base : base + " en " + cleanName;
    }

    private void initVoice() {
        if (!voiceEnabled || selfTest || voiceInitStarted) return;
        voiceInitStarted = true;
        ttsReady = false;
        ttsInitFailed = false;
        try {
            tts = new TextToSpeech(getApplicationContext(), new TextToSpeech.OnInitListener() {
                @Override
                public void onInit(int status) {
                    onVoiceInit(status);
                }
            });
        } catch (Exception ex) {
            tts = null;
            ttsReady = false;
            ttsInitFailed = true;
            pendingVoice.clear();
        }
    }

    private Locale pickVoiceLocale(String lang) {
        if (tts == null) return null;
        Locale[] candidates;
        if ("en".equalsIgnoreCase(lang)) {
            candidates = new Locale[] { Locale.US, Locale.ENGLISH, Locale.UK };
        } else {
            candidates = new Locale[] { new Locale("es", "AR"), new Locale("es", "ES"), new Locale("es") };
        }
        for (Locale l : candidates) {
            try {
                if (tts.isLanguageAvailable(l) >= TextToSpeech.LANG_AVAILABLE) return l;
            } catch (Exception ignored) {}
        }
        try {
            Locale def = Locale.getDefault();
            if (def != null && lang.equalsIgnoreCase(def.getLanguage()) && tts.isLanguageAvailable(def) >= TextToSpeech.LANG_AVAILABLE) {
                return def;
            }
        } catch (Exception ignored) {}
        return null;
    }

    private void onVoiceInit(int status) {
        if (status != TextToSpeech.SUCCESS || tts == null) {
            ttsReady = false;
            ttsInitFailed = true;
            pendingVoice.clear();
            return;
        }
        try {
            AudioAttributes attrs = new AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_ASSISTANCE_NAVIGATION_GUIDANCE)
                .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                .build();
            tts.setAudioAttributes(attrs);
        } catch (Exception ignored) {}
        Locale chosen = pickVoiceLocale(voiceLang);
        if (chosen == null) {
            ttsReady = false;
            ttsInitFailed = true;
            pendingVoice.clear();
            return;
        }
        try {
            int res = tts.setLanguage(chosen);
            if (res < TextToSpeech.LANG_AVAILABLE) {
                ttsReady = false;
                ttsInitFailed = true;
                pendingVoice.clear();
                return;
            }
        } catch (Exception ex) {
            ttsReady = false;
            ttsInitFailed = true;
            pendingVoice.clear();
            return;
        }
        ttsReady = true;
        List<String> queued = new ArrayList<>(pendingVoice);
        pendingVoice.clear();
        for (String s : queued) speakNow(s);
    }

    private void speakNow(String text) {
        if (!voiceEnabled || selfTest || !ttsReady || tts == null || text == null || text.isEmpty()) return;
        try {
            tts.speak(text, TextToSpeech.QUEUE_FLUSH, null, "xt5-trip-" + System.currentTimeMillis());
        } catch (Exception ignored) {}
    }

    private void announceVoice(String text) {
        if (!voiceEnabled || selfTest || text == null || text.isEmpty()) return;
        if (!voiceInitStarted) initVoice();
        if (ttsReady) speakNow(text);
        else if (!ttsInitFailed) pendingVoice.add(text);
    }

    private void shutdownVoice() {
        pendingVoice.clear();
        ttsReady = false;
        ttsInitFailed = false;
        voiceInitStarted = false;
        try {
            if (tts != null) {
                tts.stop();
                tts.shutdown();
            }
        } catch (Exception ignored) {}
        tts = null;
    }

    private void buzz(String pattern) {
        if (vibrator == null || !vibrator.hasVibrator()) return;
        long[] timings;
        if ("right".equals(pattern) || "R".equals(pattern)) timings = new long[] { 0, 70, 70, 70 };
        else if ("left".equals(pattern) || "L".equals(pattern)) timings = new long[] { 0, 240 };
        else if ("arrive".equals(pattern)) timings = new long[] { 0, 120, 90, 120, 90, 240 };
        else if ("alert".equals(pattern)) timings = new long[] { 0, 250, 120, 250, 120, 250 };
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
        long nowWall = System.currentTimeMillis();
        if (rerouting) {
            text.append(" · Recalculando…");
        } else if (lastRerouteAt > 0 && nowWall - lastRerouteAt < 10000) {
            text.append(" · Ruta recalculada");
        } else if (offRoute) {
            text.append(" · Fuera de ruta");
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
            double endBattery = stableBatteryPct > 0
                ? stableBatteryPct
                : (currentBatteryPct > 0 ? currentBatteryPct : Xt5Telemetry.batteryPct);
            o.put("startBatteryPct", startBatteryPct > 0 ? startBatteryPct : JSONObject.NULL);
            o.put("endBatteryPct", endBattery > 0 ? endBattery : JSONObject.NULL);
            double used = startBatteryPct > 0 && endBattery > 0 ? Math.max(0, startBatteryPct - endBattery) : -1;
            o.put("batteryUsedPct", used >= 0 ? used : JSONObject.NULL);
            o.put("startVoltageV", startVoltageV > 0 ? startVoltageV : JSONObject.NULL);
            o.put("endVoltageV", currentVoltageV > 0 ? currentVoltageV : JSONObject.NULL);
            double summaryMinVoltage = stableMinVoltageV > 0 ? stableMinVoltageV : minVoltageV;
            o.put("minVoltageV", summaryMinVoltage > 0 ? summaryMinVoltage : JSONObject.NULL);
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
            o.put("rerouteCount", rerouteCount);
            o.put("lastRerouteAt", lastRerouteAt);
            o.put("plannedDistanceMAtEnd", plannedDistanceM);
            try {
                String planGeom = plannedRouteGeometryJson != null && !plannedRouteGeometryJson.isEmpty()
                    ? plannedRouteGeometryJson
                    : liveRouteGeometryJson;
                o.put("routeGeometry", new JSONArray(planGeom != null ? planGeom : "[]"));
            } catch (Exception ignored) {
                o.put("routeGeometry", new JSONArray());
            }
            JSONArray legsJson = new JSONArray();
            double tailM = Math.max(0, distanceM - legStartM);
            boolean destinationReached = !routeStops.isEmpty() && remainingStopIndex >= routeStops.size();
            if (destinationReached && !tripLegs.isEmpty()) {
                // Se llegó al destino final: el recorrido posterior (acercarse/parking) se suma al último
                // tramo en vez de crear un tramo duplicado con el mismo nombre.
                for (int i = 0; i < tripLegs.size(); i += 1) {
                    JSONObject leg = tripLegs.get(i);
                    if (i == tripLegs.size() - 1) {
                        double prevDist = leg.optDouble("distanceM", 0);
                        double totalDist = Math.round((prevDist + tailM) * 10) / 10.0;
                        double prevDur = leg.optDouble("durationS", 0);
                        double tailDur = legStartAtMs > 0 ? Math.max(0, (now - legStartAtMs) / 1000.0) : 0;
                        double startBat = leg.isNull("startBatteryPct") ? -1 : leg.optDouble("startBatteryPct", -1);
                        leg.put("distanceM", totalDist);
                        leg.put("durationS", Math.round((prevDur + tailDur) * 1000.0) / 1000.0);
                        leg.put("endBatteryPct", endBattery > 0 ? endBattery : JSONObject.NULL);
                        double legUsed = startBat > 0 && endBattery > 0 ? Math.max(0, startBat - endBattery) : -1;
                        leg.put("batteryUsedPct", legUsed >= 0 ? legUsed : JSONObject.NULL);
                        double whKm = -1;
                        if (legUsed > 0 && totalDist >= 50) {
                            whKm = ((legUsed / 100.0) * USABLE_WH) / (totalDist / 1000.0);
                        }
                        leg.put("consumptionWhKm", whKm > 0 ? Math.round(whKm * 100.0) / 100.0 : JSONObject.NULL);
                        leg.put("endedAt", now);
                    }
                    legsJson.put(leg);
                }
            } else {
                for (JSONObject leg : tripLegs) legsJson.put(leg);
                if (tailM >= 30 || tripLegs.isEmpty()) {
                    String tailName;
                    if (!routeStops.isEmpty()) {
                        int idx = Math.min(Math.max(0, remainingStopIndex), routeStops.size() - 1);
                        tailName = routeStops.get(idx).name;
                    } else {
                        tailName = routeName != null && !routeName.isEmpty() ? routeName : "";
                    }
                    legsJson.put(makeLeg(
                        legNumber,
                        tailName,
                        "end",
                        legStartM,
                        distanceM,
                        legStartAtMs > 0 ? legStartAtMs : startedAt,
                        legStartBatteryPct,
                        endBattery > 0 ? endBattery : Xt5Telemetry.batteryPct,
                        now
                    ));
                }
            }
            o.put("legs", legsJson);
        } catch (Exception ignored) {}
        return o;
    }

    /** Guarda el tramo consumido hasta una parada alcanzada (nombre, distancia, batería y Wh/km). */
    private void recordLeg(RouteStop stop, long nowMs) {
        try {
            double endBattery = stableBatteryPct > 0
                ? stableBatteryPct
                : (currentBatteryPct > 0 ? currentBatteryPct : Xt5Telemetry.batteryPct);
            JSONObject leg = makeLeg(
                legNumber,
                stop != null && stop.name != null ? stop.name : "",
                stop != null && stop.kind != null ? stop.kind : "stop",
                legStartM,
                distanceM,
                legStartAtMs > 0 ? legStartAtMs : startedAt,
                legStartBatteryPct,
                endBattery,
                nowMs
            );
            tripLegs.add(leg);
            legNumber += 1;
            legStartM = distanceM;
            legStartAtMs = nowMs;
            if (endBattery > 0) legStartBatteryPct = endBattery;
        } catch (Exception ignored) {}
    }

    private static JSONObject makeLeg(
        int index,
        String name,
        String kind,
        double startM,
        double endM,
        long startAtMs,
        double startBattery,
        double endBattery,
        long endAtMs
    ) {
        JSONObject leg = new JSONObject();
        try {
            double distM = Math.max(0, endM - startM);
            leg.put("index", index);
            leg.put("name", name != null ? name : "");
            leg.put("kind", kind != null ? kind : "stop");
            leg.put("distanceM", Math.round(distM * 10) / 10.0);
            leg.put("durationS", Math.max(0, (endAtMs - startAtMs) / 1000.0));
            leg.put("startBatteryPct", startBattery > 0 ? startBattery : JSONObject.NULL);
            leg.put("endBatteryPct", endBattery > 0 ? endBattery : JSONObject.NULL);
            double used = startBattery > 0 && endBattery > 0 ? Math.max(0, startBattery - endBattery) : -1;
            leg.put("batteryUsedPct", used >= 0 ? used : JSONObject.NULL);
            double whKm = -1;
            if (used > 0 && distM >= 50) {
                whKm = ((used / 100.0) * USABLE_WH) / (distM / 1000.0);
            }
            leg.put("consumptionWhKm", whKm > 0 ? Math.round(whKm * 100) / 100.0 : JSONObject.NULL);
            leg.put("endedAt", endAtMs);
        } catch (Exception ignored) {}
        return leg;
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
        if (!selfTest && !discardOnFinish) saveTripFiles(summary);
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
        shutdownVoice();
        try {
            Xt5AlarmController.cancelTurnNotifications(this);
        } catch (Exception ignored) {}
        releaseWakeLock();
        try {
            Xt5BleClient.get(this).setTripActive(false);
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
