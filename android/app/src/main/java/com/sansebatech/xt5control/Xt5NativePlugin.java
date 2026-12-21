package com.sansebatech.xt5control;

import android.Manifest;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
import android.media.AudioAttributes;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.os.PowerManager;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.provider.MediaStore;
import android.provider.Settings;
import android.speech.tts.TextToSpeech;
import android.view.Window;
import android.view.WindowManager;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.content.ContextCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.io.BufferedReader;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;
import org.json.JSONArray;
import org.json.JSONObject;

@CapacitorPlugin(
    name = "Xt5Native",
    permissions = {
        @Permission(
            alias = "xt5",
            strings = {
                Manifest.permission.BLUETOOTH_SCAN,
                Manifest.permission.BLUETOOTH_CONNECT,
                Manifest.permission.ACCESS_FINE_LOCATION,
                Manifest.permission.ACCESS_COARSE_LOCATION,
                Manifest.permission.POST_NOTIFICATIONS
            }
        )
    }
)
public class Xt5NativePlugin extends Plugin implements Xt5BleClient.Listener {
    private static volatile Xt5NativePlugin instance = null;
    private static volatile boolean backHandlerEnabled = false;
    private Xt5BleClient ble;
    private SensorManager sensorManager;
    private Sensor lightSensor;
    private boolean lightMonitorWanted = false;
    private boolean lightRegistered = false;
    private long lastLightEmit = 0;
    private float lastLightValue = -1;
    private static final long ALARM_HOLD_MS = 8000L;
    private static final long ALARM_COOLDOWN_MS = 30000L;
    private static final int DEFAULT_SIREN_DURATION_S = 120;
    private boolean scooterAlarmActive = false;
    private long scooterAlarmLastSignalAt = 0L;
    private long scooterAlarmLastNotifyAt = 0L;
    private boolean bleWasConnected = false;
    private boolean manualDisconnect = false;

    // TTS local (offline). Se inicializa de forma perezosa al primer speak().
    private TextToSpeech tts = null;
    private boolean ttsReady = false;
    private boolean ttsInitializing = false;
    private String ttsCurrentLang = null;
    private final List<SpeakRequest> pendingSpeak = new ArrayList<>();

    // Progreso de la descarga de una zona offline personalizada (lo consulta la UI).
    private static volatile String customPackId = "";
    private static volatile int customPackDone = 0;
    private static volatile int customPackTotal = 0;
    private static volatile int customPackFailures = 0;
    private static volatile boolean customPackActive = false;

    private static class SpeakRequest {
        final PluginCall call;
        final String text;
        final String lang;
        SpeakRequest(PluginCall call, String text, String lang) {
            this.call = call;
            this.text = text;
            this.lang = lang;
        }
    }

    private final SensorEventListener lightListener = new SensorEventListener() {
        @Override
        public void onSensorChanged(SensorEvent event) {
            if (event.sensor.getType() != Sensor.TYPE_LIGHT) return;
            float lux = event.values[0];
            long now = System.currentTimeMillis();
            if (lastLightValue >= 0 && Math.abs(lux - lastLightValue) < 2 && now - lastLightEmit < 900) return;
            lastLightEmit = now;
            lastLightValue = lux;
            try {
                JSObject data = new JSObject();
                data.put("lux", lux);
                data.put("at", now);
                notifyListeners("light", data);
            } catch (Exception ignored) {}
        }

        @Override
        public void onAccuracyChanged(Sensor sensor, int accuracy) {}
    };

    @Override
    public void load() {
        instance = this;
        Context ctx = getContext();
        ble = Xt5BleClient.get(ctx);
        ble.addListener(this);
        ble.setLowPower(ctx.getSharedPreferences("xt5_low_power", Context.MODE_PRIVATE).getBoolean("enabled", false));
        sensorManager = (SensorManager) ctx.getSystemService(Context.SENSOR_SERVICE);
        if (sensorManager != null) {
            lightSensor = sensorManager.getDefaultSensor(Sensor.TYPE_LIGHT);
        }
    }

    @Override
    public void handleOnResume() {
        super.handleOnResume();
        if (lightMonitorWanted) registerLight();
    }

    @Override
    public void handleOnPause() {
        unregisterLight();
        super.handleOnPause();
    }

    private void registerLight() {
        if (lightRegistered || sensorManager == null || lightSensor == null) return;
        try {
            sensorManager.registerListener(lightListener, lightSensor, SensorManager.SENSOR_DELAY_NORMAL);
            lightRegistered = true;
        } catch (Exception ignored) {}
    }

    private void unregisterLight() {
        if (!lightRegistered || sensorManager == null) return;
        try {
            sensorManager.unregisterListener(lightListener);
        } catch (Exception ignored) {}
        lightRegistered = false;
    }

    private boolean hasAllRuntimePermissions() {
        Context ctx = getContext();
        boolean scan;
        boolean connect;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            scan = ContextCompat.checkSelfPermission(ctx, Manifest.permission.BLUETOOTH_SCAN) == PackageManager.PERMISSION_GRANTED;
            connect = ContextCompat.checkSelfPermission(ctx, Manifest.permission.BLUETOOTH_CONNECT) == PackageManager.PERMISSION_GRANTED;
        } else {
            scan = ContextCompat.checkSelfPermission(ctx, Manifest.permission.BLUETOOTH) == PackageManager.PERMISSION_GRANTED;
            connect = true;
        }
        boolean fine = ContextCompat.checkSelfPermission(ctx, Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED;
        boolean notif = true;
        if (Build.VERSION.SDK_INT >= 33) {
            notif = ContextCompat.checkSelfPermission(ctx, Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED;
        }
        return scan && connect && fine && notif;
    }

    private JSObject permissionJson() {
        JSObject o = new JSObject();
        o.put("granted", hasAllRuntimePermissions());
        o.put("fineLocation", ContextCompat.checkSelfPermission(getContext(), Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED);
        o.put("bluetooth", ble.hasBluetooth());
        o.put("bluetoothEnabled", ble.isBluetoothEnabled());
        o.put("notificationsEnabled", NotificationManagerCompat.from(getContext()).areNotificationsEnabled());
        o.put("sdkInt", Build.VERSION.SDK_INT);
        return o;
    }

    @PluginMethod
    public void ensurePermissions(PluginCall call) {
        if (hasAllRuntimePermissions()) {
            call.resolve(permissionJson());
            return;
        }
        requestPermissionForAlias("xt5", call, "permissionsCallback");
    }

    @PermissionCallback
    private void permissionsCallback(PluginCall call) {
        call.resolve(permissionJson());
    }

    @PluginMethod
    public void getStatus(PluginCall call) {
        JSObject res = new JSObject();
        try {
            JSObject p = permissionJson();
            PowerManager pm = (PowerManager) getContext().getSystemService(Context.POWER_SERVICE);
            boolean ignoringBattery = pm != null && pm.isIgnoringBatteryOptimizations(getContext().getPackageName());
            p.put("batteryUnrestricted", ignoringBattery);
            res.put("permissions", p);
            res.put("ble", bleJson());
            res.put("telemetry", new JSObject(Xt5Telemetry.snapshot().toString()));
            res.put("trip", new JSObject(Xt5TripService.liveSnapshot().toString()));
            res.put("lastTrip", readLastSummary());
            res.put("lightSensor", lightSensor != null);
            try {
                android.content.pm.PackageInfo info = getContext().getPackageManager().getPackageInfo(getContext().getPackageName(), 0);
                res.put("appVersion", info.versionName);
                res.put("appVersionCode", Build.VERSION.SDK_INT >= 28 ? info.getLongVersionCode() : info.versionCode);
            } catch (Exception ignored) {}
        } catch (Exception ignored) {}
        call.resolve(res);
    }

    private JSObject bleJson() {
        JSObject b = new JSObject();
        b.put("status", ble.getStatus());
        b.put("deviceName", ble.getDeviceName() != null ? ble.getDeviceName() : JSONObject.NULL);
        b.put("hasBluetooth", ble.hasBluetooth());
        b.put("bluetoothEnabled", ble.isBluetoothEnabled());
        return b;
    }

    private JSObject readLastSummary() {
        try {
            File f = new File(getContext().getFilesDir(), "last_trip_summary.json");
            if (!f.exists()) return null;
            String content = readFile(f);
            if (content == null || content.isEmpty()) return null;
            return new JSObject(content);
        } catch (Exception ex) {
            return null;
        }
    }

    private static String readFile(File file) {
        try (FileInputStream in = new FileInputStream(file);
             BufferedReader reader = new BufferedReader(new InputStreamReader(in, StandardCharsets.UTF_8))) {
            StringBuilder sb = new StringBuilder();
            String line;
            while ((line = reader.readLine()) != null) sb.append(line);
            return sb.toString();
        } catch (Exception ex) {
            return null;
        }
    }

    @PluginMethod
    public void connect(PluginCall call) {
        if (!hasAllRuntimePermissions()) {
            call.reject("Permisos pendientes", "PERMISSIONS");
            return;
        }
        boolean scanAll = Boolean.TRUE.equals(call.getBoolean("scanAll", false));
        manualDisconnect = false;
        ble.connect(scanAll);
        call.resolve(bleJson());
    }

    @PluginMethod
    public void disconnect(PluginCall call) {
        manualDisconnect = true;
        bleWasConnected = false;
        ble.disconnect();
        call.resolve();
    }

    @PluginMethod
    public void startTrip(PluginCall call) {
        if (ContextCompat.checkSelfPermission(getContext(), Manifest.permission.ACCESS_FINE_LOCATION) != PackageManager.PERMISSION_GRANTED) {
            call.reject("Falta permiso de ubicación", "PERMISSION_LOCATION");
            return;
        }
        Intent intent = new Intent(getContext(), Xt5TripService.class);
        intent.setAction(Xt5TripService.ACTION_START);
        intent.putExtra(Xt5TripService.EXTRA_PLANNED_DISTANCE, call.getDouble("plannedDistanceM", 0.0));
        intent.putExtra(Xt5TripService.EXTRA_PLANNED_DURATION, call.getDouble("plannedDurationS", 0.0));
        intent.putExtra(Xt5TripService.EXTRA_PLANNED_END_BATTERY, call.getDouble("plannedEndBatteryPct", -1.0));
        String route = call.getString("routeName", "");
        intent.putExtra(Xt5TripService.EXTRA_ROUTE_NAME, route != null ? route : "");
        String turns = call.getString("turns", "[]");
        intent.putExtra(Xt5TripService.EXTRA_TURNS, turns != null ? turns : "[]");
        intent.putExtra(Xt5TripService.EXTRA_SELF_TEST, Boolean.TRUE.equals(call.getBoolean("selfTest", false)));
        intent.putExtra(Xt5TripService.EXTRA_VOICE_ENABLED, Boolean.TRUE.equals(call.getBoolean("voiceEnabled", false)));
        intent.putExtra(Xt5TripService.EXTRA_VIBRATE_TURNS, !Boolean.FALSE.equals(call.getBoolean("vibrateTurns", true)));
        String lang = call.getString("lang", "es");
        intent.putExtra(Xt5TripService.EXTRA_LANG, "en".equalsIgnoreCase(lang) ? "en" : "es");
        try {
            JSONArray geometry = call.getArray("routeGeometry");
            if (geometry != null) intent.putExtra(Xt5TripService.EXTRA_ROUTE_GEOMETRY, geometry.toString());
            else {
                String geometryRaw = call.getString("routeGeometry", null);
                if (geometryRaw != null) intent.putExtra(Xt5TripService.EXTRA_ROUTE_GEOMETRY, geometryRaw);
            }
            JSONArray stops = call.getArray("stops");
            if (stops != null) intent.putExtra(Xt5TripService.EXTRA_STOPS, stops.toString());
            else {
                String stopsRaw = call.getString("stops", null);
                if (stopsRaw != null) intent.putExtra(Xt5TripService.EXTRA_STOPS, stopsRaw);
            }
        } catch (Exception ignored) {}
        String preference = call.getString("preference", "balanced");
        intent.putExtra(Xt5TripService.EXTRA_PREFERENCE, preference != null ? preference : "balanced");
        intent.putExtra(Xt5TripService.EXTRA_PLANNED_SPEED, call.getDouble("plannedAvgSpeedKmh", 0.0));
        boolean lowPowerStored = getContext().getSharedPreferences("xt5_low_power", Context.MODE_PRIVATE).getBoolean("enabled", false);
        boolean lowPower = call.getBoolean("lowPower", null) != null
            ? Boolean.TRUE.equals(call.getBoolean("lowPower"))
            : lowPowerStored;
        intent.putExtra(Xt5TripService.EXTRA_LOW_POWER, lowPower);
        try {
            ContextCompat.startForegroundService(getContext(), intent);
            call.resolve(new JSObject().put("started", true));
        } catch (Exception ex) {
            call.reject("No se pudo iniciar el viaje: " + ex.getMessage(), "START_FAILED", ex);
        }
    }

    @PluginMethod
    public void stopTrip(PluginCall call) {
        Intent intent = new Intent(getContext(), Xt5TripService.class);
        intent.setAction(Xt5TripService.ACTION_STOP);
        intent.putExtra(Xt5TripService.EXTRA_DISCARD, Boolean.TRUE.equals(call.getBoolean("discard", false)));
        try {
            getContext().startService(intent);
            call.resolve(new JSObject().put("stopping", true));
        } catch (Exception ex) {
            call.reject("No se pudo terminar el viaje: " + ex.getMessage(), "STOP_FAILED", ex);
        }
    }

    @PluginMethod
    public void getTrip(PluginCall call) {
        JSObject res = new JSObject();
        try {
            res.put("trip", new JSObject(Xt5TripService.liveSnapshot().toString()));
            res.put("lastTrip", readLastSummary());
            res.put("ble", bleJson());
            res.put("telemetry", new JSObject(Xt5Telemetry.snapshot().toString()));
        } catch (Exception ignored) {}
        call.resolve(res);
    }

    // ---------- Vigilancia experimental al estacionar ----------

    @PluginMethod
    public void startWatch(PluginCall call) {
        Intent intent = new Intent(getContext(), Xt5WatchService.class);
        intent.setAction(Xt5WatchService.ACTION_START);
        String lang = call.getString("lang", "es");
        intent.putExtra(Xt5WatchService.EXTRA_LANG, "en".equalsIgnoreCase(lang) ? "en" : "es");
        intent.putExtra(Xt5WatchService.EXTRA_NOTIFY_UNLOCK, Boolean.TRUE.equals(call.getBoolean("notifyUnlock", true)));
        intent.putExtra(Xt5WatchService.EXTRA_NOTIFY_DISCONNECT, Boolean.TRUE.equals(call.getBoolean("notifyDisconnect", true)));
        intent.putExtra(Xt5WatchService.EXTRA_NOTIFY_VOLTAGE, Boolean.TRUE.equals(call.getBoolean("notifyVoltage", true)));
        intent.putExtra(Xt5WatchService.EXTRA_NOTIFY_RSSI, Boolean.TRUE.equals(call.getBoolean("notifyRssi", false)));
        intent.putExtra(Xt5WatchService.EXTRA_DISCONNECT_DELAY_S, call.getDouble("disconnectDelayS", 12.0));
        intent.putExtra(Xt5WatchService.EXTRA_VOLTAGE_DROP_V, call.getDouble("voltageDropV", 0.3));
        intent.putExtra(Xt5WatchService.EXTRA_RSSI_THRESHOLD_DBM, call.getDouble("rssiThresholdDbm", -88.0).intValue());
        try {
            ContextCompat.startForegroundService(getContext(), intent);
            call.resolve(watchSnapshot());
        } catch (Exception ex) {
            call.reject("No se pudo activar la vigilancia: " + ex.getMessage(), "WATCH_START_FAILED", ex);
        }
    }

    private JSObject watchSnapshot() {
        try {
            return new JSObject(Xt5WatchService.liveSnapshot(getContext()).toString());
        } catch (Exception ex) {
            return new JSObject();
        }
    }

    @PluginMethod
    public void stopWatch(PluginCall call) {
        Intent intent = new Intent(getContext(), Xt5WatchService.class);
        intent.setAction(Xt5WatchService.ACTION_STOP);
        try {
            Xt5WatchService.running = false;
            getContext().startService(intent);
            call.resolve(watchSnapshot());
        } catch (Exception ex) {
            call.reject("No se pudo desactivar la vigilancia: " + ex.getMessage(), "WATCH_STOP_FAILED", ex);
        }
    }

    @PluginMethod
    public void getWatch(PluginCall call) {
        call.resolve(watchSnapshot());
    }

    @PluginMethod
    public void testWatchAlert(PluginCall call) {
        boolean active = Xt5WatchService.running;
        try {
            if (active) {
                Intent intent = new Intent(getContext(), Xt5WatchService.class);
                intent.setAction(Xt5WatchService.ACTION_TEST);
                getContext().startService(intent);
            }
        } catch (Exception ignored) {}
        call.resolve(new JSObject().put("triggered", active));
    }

    @PluginMethod
    public void clearWatchEvents(PluginCall call) {
        Xt5WatchService.clearEvents(getContext());
        call.resolve(watchSnapshot());
    }

    @PluginMethod
    public void setLowPower(PluginCall call) {
        boolean enabled = Boolean.TRUE.equals(call.getBoolean("enabled", false));
        getContext().getSharedPreferences("xt5_low_power", Context.MODE_PRIVATE)
            .edit().putBoolean("enabled", enabled).apply();
        if (ble != null) ble.setLowPower(enabled);
        JSObject res = new JSObject();
        res.put("enabled", enabled);
        call.resolve(res);
    }

    @PluginMethod
    public void importTrip(PluginCall call) {
        String filename = call.getString("filename", "");
        String content = call.getString("content", "");
        if (filename == null || !filename.matches("trip-\\d+\\.json")) {
            call.reject("Nombre de viaje inválido", "BAD_NAME");
            return;
        }
        if (content == null || content.isEmpty() || content.length() > 4 * 1024 * 1024) {
            call.reject("Viaje vacío o demasiado grande", "BAD_CONTENT");
            return;
        }
        try {
            JSONObject trip = new JSONObject(content);
            long startedAt = trip.optLong("startedAt", -1L);
            if (startedAt <= 0 || !filename.equals("trip-" + startedAt + ".json")) {
                call.reject("Id de viaje inválido", "BAD_ID");
                return;
            }
            JSONArray track = trip.optJSONArray("track");
            if (track == null || track.length() > 200000) {
                call.reject("Track de viaje inválido", "BAD_TRACK");
                return;
            }
            String routeName = trip.optString("routeName", "");
            if (routeName.length() > 120) {
                call.reject("Nombre de viaje demasiado largo", "BAD_NAME_LENGTH");
                return;
            }
            File dir = new File(getContext().getFilesDir(), "trips");
            if (!dir.exists()) dir.mkdirs();
            File f = new File(dir, filename);
            if (f.exists()) {
                JSObject res = new JSObject();
                res.put("imported", false);
                res.put("filename", filename);
                res.put("reason", "exists");
                call.resolve(res);
                return;
            }
            writeTextFile(f, trip.toString());
            JSObject res = new JSObject();
            res.put("imported", true);
            res.put("filename", filename);
            call.resolve(res);
        } catch (Exception ex) {
            call.reject("Viaje inválido: " + ex.getMessage(), "BAD_TRIP", ex);
        }
    }

    @PluginMethod
    public void renameMapPack(PluginCall call) {
        String id = call.getString("id", "");
        String rawName = call.getString("name", "");
        File dir = Xt5MapPackStore.packDir(getContext(), id);
        if (dir == null || !dir.isDirectory()) {
            call.reject("Zona no encontrada", "NOT_FOUND");
            return;
        }
        String clean = rawName == null ? "" : rawName.trim().replaceAll("\\s+", " ");
        if (clean.isEmpty() || clean.length() > 70) {
            call.reject("Nombre inválido", "BAD_NAME");
            return;
        }
        File packFile = new File(dir, "pack.json");
        if (!packFile.exists()) {
            call.reject("Metadatos no encontrados", "NOT_FOUND");
            return;
        }
        try {
            JSONObject pack = new JSONObject(readFile(packFile));
            pack.put("name", clean);
            writeTextFile(packFile, pack.toString());
            JSObject res = new JSObject();
            res.put("id", id);
            res.put("name", clean);
            call.resolve(res);
        } catch (Exception ex) {
            call.reject("No se pudo renombrar la zona", "RENAME_FAILED", ex);
        }
    }

    @PluginMethod
    public void getLastTrip(PluginCall call) {
        JSObject last = readLastSummary();
        if (last == null) {
            call.resolve(new JSObject().put("trip", JSONObject.NULL));
        } else {
            call.resolve(new JSObject().put("trip", last));
        }
    }

    @PluginMethod
    public void listTrips(PluginCall call) {
        JSONArray list = new JSONArray();
        try {
            File dir = new File(getContext().getFilesDir(), "trips");
            File[] files = dir.listFiles((d, name) -> name.startsWith("trip-") && name.endsWith(".json"));
            if (files != null) {
                java.util.Arrays.sort(files, (a, b) -> Long.compare(b.lastModified(), a.lastModified()));
                for (File f : files) {
                    String content = readFile(f);
                    if (content == null) continue;
                    JSONObject full = new JSONObject(content);
                    full.remove("track");
                    list.put(full);
                    if (list.length() >= 100) break;
                }
            }
        } catch (Exception ignored) {}
        call.resolve(new JSObject().put("trips", list));
    }

    /**
     * Borra un viaje nativo del teléfono. Si era el último resumen guardado, lo reemplaza
     * por el viaje más reciente que quede (sin track) o quita el resumen si no queda ninguno.
     */
    static boolean deleteNativeTrip(Context ctx, long id) {
        File dir = new File(ctx.getFilesDir(), "trips");
        File target = new File(dir, "trip-" + id + ".json");
        if (!target.exists()) return false;
        if (!target.delete()) return false;
        File lastFile = new File(ctx.getFilesDir(), "last_trip_summary.json");
        if (lastFile.exists()) {
            String content = readFile(lastFile);
            boolean wasLast = false;
            if (content != null) {
                try {
                    wasLast = new JSONObject(content).optLong("id", -1L) == id;
                } catch (Exception ignored) {}
            }
            if (wasLast) {
                String replacement = null;
                File[] remaining = dir.listFiles((d, name) -> name.startsWith("trip-") && name.endsWith(".json"));
                if (remaining != null && remaining.length > 0) {
                    java.util.Arrays.sort(remaining, (a, b) -> Long.compare(b.lastModified(), a.lastModified()));
                    String newest = readFile(remaining[0]);
                    if (newest != null) {
                        try {
                            JSONObject o = new JSONObject(newest);
                            o.remove("track");
                            replacement = o.toString();
                        } catch (Exception ignored) {}
                    }
                }
                try {
                    if (replacement != null) writeTextFile(lastFile, replacement);
                    else lastFile.delete();
                } catch (Exception ignored) {}
            }
        }
        return true;
    }

    @PluginMethod
    public void deleteTrip(PluginCall call) {
        String raw = call.getString("id");
        long id;
        try {
            id = Long.parseLong(raw != null ? raw.trim() : "");
        } catch (Exception ex) {
            call.reject("Id inválido", "BAD_ID");
            return;
        }
        if (!deleteNativeTrip(getContext(), id)) {
            call.reject("Viaje no encontrado", "NOT_FOUND");
            return;
        }
        call.resolve(new JSObject().put("deleted", true));
    }

    @PluginMethod
    public void getTripFile(PluginCall call) {
        String name = call.getString("name");
        if (name == null || !name.matches("trip-\\d+\\.json")) {
            call.reject("Nombre inválido", "BAD_NAME");
            return;
        }
        File f = new File(new File(getContext().getFilesDir(), "trips"), name);
        if (!f.exists()) {
            call.reject("Viaje no encontrado", "NOT_FOUND");
            return;
        }
        String content = readFile(f);
        try {
            call.resolve(new JSObject().put("trip", new JSObject(content)));
        } catch (Exception ex) {
            call.reject("No se pudo leer el viaje", "READ_FAILED", ex);
        }
    }

    @PluginMethod
    public void openBatterySettings(PluginCall call) {
        Context ctx = getContext();
        PowerManager pm = (PowerManager) ctx.getSystemService(Context.POWER_SERVICE);
        boolean ignoring = pm != null && pm.isIgnoringBatteryOptimizations(ctx.getPackageName());
        if (!ignoring) {
            try {
                Intent intent = new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS);
                intent.setData(Uri.parse("package:" + ctx.getPackageName()));
                intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                ctx.startActivity(intent);
                call.resolve(new JSObject().put("opened", true));
                return;
            } catch (Exception ignored) {}
        }
        try {
            Intent intent = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS);
            intent.setData(Uri.parse("package:" + ctx.getPackageName()));
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            ctx.startActivity(intent);
            call.resolve(new JSObject().put("opened", true));
        } catch (Exception ex) {
            call.reject("No se pudo abrir los ajustes", "SETTINGS_FAILED", ex);
        }
    }

    @PluginMethod
    public void setOrientation(PluginCall call) {
        String mode = call.getString("mode", "portrait");
        final int requested;
        if ("landscape".equalsIgnoreCase(mode)) requested = android.content.pm.ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE;
        else if ("auto".equalsIgnoreCase(mode)) requested = android.content.pm.ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED;
        else requested = android.content.pm.ActivityInfo.SCREEN_ORIENTATION_PORTRAIT;
        try {
            if (getActivity() != null) {
                getActivity().runOnUiThread(() -> {
                    try {
                        getActivity().setRequestedOrientation(requested);
                    } catch (Exception ignored) {}
                });
            }
        } catch (Exception ignored) {}
        call.resolve();
    }

    @PluginMethod
    public void setAppLang(PluginCall call) {
        String lang = call.getString("lang", "es");
        try {
            getContext().getSharedPreferences("xt5_alarm", Context.MODE_PRIVATE)
                .edit()
                .putString("lang", "en".equalsIgnoreCase(lang) ? "en" : "es")
                .apply();
        } catch (Exception ignored) {}
        call.resolve();
    }

    @PluginMethod
    public void setAlarmAlertPrefs(PluginCall call) {
        boolean siren = Boolean.TRUE.equals(call.getBoolean("siren", false));
        boolean sirenSound = !Boolean.FALSE.equals(call.getBoolean("sirenSound", true));
        boolean sirenVibrate = !Boolean.FALSE.equals(call.getBoolean("sirenVibrate", true));
        boolean bandTurns = Boolean.TRUE.equals(call.getBoolean("bandTurns", false));
        boolean notifyLost = !Boolean.FALSE.equals(call.getBoolean("notifyLost", true));
        int durationS = DEFAULT_SIREN_DURATION_S;
        try {
            Integer raw = call.getInt("sirenDurationS", DEFAULT_SIREN_DURATION_S);
            if (raw != null) durationS = raw;
        } catch (Exception ignored) {}
        if (durationS < 5) durationS = DEFAULT_SIREN_DURATION_S;
        if (durationS > 300) durationS = 300;
        try {
            getContext().getSharedPreferences("xt5_alarm", Context.MODE_PRIVATE)
                .edit()
                .putBoolean("siren", siren)
                .putBoolean("siren_sound", sirenSound)
                .putBoolean("siren_vibrate", sirenVibrate)
                .putInt("siren_duration_s", durationS)
                .putBoolean("band_turns", bandTurns)
                .putBoolean("notify_lost", notifyLost)
                .apply();
        } catch (Exception ignored) {}
        if (!siren) {
            try {
                Xt5AlarmController.stop(getContext());
            } catch (Exception ignored) {}
        }
        call.resolve();
    }

    private boolean alarmSirenEnabled() {
        try {
            return getContext().getSharedPreferences("xt5_alarm", Context.MODE_PRIVATE)
                .getBoolean("siren", false);
        } catch (Exception ex) {
            return false;
        }
    }

    private boolean lostAlertEnabled() {
        try {
            return getContext().getSharedPreferences("xt5_alarm", Context.MODE_PRIVATE)
                .getBoolean("notify_lost", true);
        } catch (Exception ex) {
            return true;
        }
    }

    @PluginMethod
    public void stopAlarmSiren(PluginCall call) {
        try {
            Xt5AlarmController.stop(getContext());
        } catch (Exception ignored) {}
        call.resolve();
    }

    @PluginMethod
    public void testAlarmAlert(PluginCall call) {
        boolean useSiren = call.getBoolean("siren", null) != null
            ? Boolean.TRUE.equals(call.getBoolean("siren"))
            : alarmSirenEnabled();
        try {
            Xt5AlarmController.showAlarm(getContext(), useSiren, "en".equals(alarmLang()));
        } catch (Exception ignored) {}
        call.resolve();
    }

    @PluginMethod
    public void testLostAlert(PluginCall call) {
        try {
            Xt5AlarmController.notifyConnectionLost(getContext(), "en".equals(alarmLang()));
        } catch (Exception ignored) {}
        call.resolve();
    }

    @PluginMethod
    public void testTurnAlert(PluginCall call) {
        String dir = call.getString("dir", "L");
        try {
            if ("A".equalsIgnoreCase(dir)) {
                Xt5AlarmController.showArrivalAlert(getContext(), "en".equals(alarmLang()));
            } else {
                Xt5AlarmController.showTurnAlert(getContext(), "R".equalsIgnoreCase(dir) ? "R" : "L", "", "en".equals(alarmLang()));
            }
        } catch (Exception ignored) {}
        call.resolve();
    }

    @PluginMethod
    public void setKeepAwake(PluginCall call) {
        boolean enabled = Boolean.TRUE.equals(call.getBoolean("enabled", false));
        if (getActivity() != null) {
            getActivity().runOnUiThread(() -> {
                if (enabled) {
                    getActivity().getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                } else {
                    getActivity().getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                }
            });
        }
        call.resolve();
    }

    @PluginMethod
    public void setSystemBars(PluginCall call) {
        String theme = call.getString("theme", "light");
        boolean lightIconsBackground = !"dark".equals(theme);
        if (getActivity() != null) {
            getActivity().runOnUiThread(() -> {
                try {
                    Window window = getActivity().getWindow();
                    WindowInsetsControllerCompat controller = WindowCompat.getInsetsController(window, window.getDecorView());
                    controller.setAppearanceLightStatusBars(lightIconsBackground);
                    controller.setAppearanceLightNavigationBars(lightIconsBackground);
                    window.setStatusBarColor(Color.TRANSPARENT);
                    window.setNavigationBarColor(Color.TRANSPARENT);
                } catch (Exception ignored) {}
            });
        }
        call.resolve();
    }

    private String currentSystemTheme() {
        int mode = getContext().getResources().getConfiguration().uiMode & android.content.res.Configuration.UI_MODE_NIGHT_MASK;
        return mode == android.content.res.Configuration.UI_MODE_NIGHT_YES ? "dark" : "light";
    }

    @Override
    public void handleOnConfigurationChanged(android.content.res.Configuration newConfig) {
        super.handleOnConfigurationChanged(newConfig);
        try {
            int mode = newConfig.uiMode & android.content.res.Configuration.UI_MODE_NIGHT_MASK;
            JSObject data = new JSObject();
            data.put("theme", mode == android.content.res.Configuration.UI_MODE_NIGHT_YES ? "dark" : "light");
            notifyListeners("systemTheme", data);
        } catch (Exception ignored) {}
    }

    @PluginMethod
    public void getSystemTheme(PluginCall call) {
        call.resolve(new JSObject().put("theme", currentSystemTheme()));
    }

    @PluginMethod
    public void decodeQr(PluginCall call) {
        String dataUrl = call.getString("dataUrl");
        if (dataUrl == null || dataUrl.isEmpty()) {
            call.reject("No se recibió la imagen", "NO_IMAGE");
            return;
        }
        try {
            int comma = dataUrl.indexOf(',');
            String b64 = comma >= 0 ? dataUrl.substring(comma + 1) : dataUrl;
            byte[] bytes = android.util.Base64.decode(b64, android.util.Base64.DEFAULT);
            android.graphics.Bitmap bmp = android.graphics.BitmapFactory.decodeByteArray(bytes, 0, bytes.length);
            if (bmp == null) {
                call.reject("Imagen inválida", "BAD_IMAGE");
                return;
            }
            int w = bmp.getWidth();
            int h = bmp.getHeight();
            int[] pixels = new int[w * h];
            bmp.getPixels(pixels, 0, w, 0, 0, w, h);
            com.google.zxing.RGBLuminanceSource source = new com.google.zxing.RGBLuminanceSource(w, h, pixels);
            com.google.zxing.BinaryBitmap bitmap = new com.google.zxing.BinaryBitmap(new com.google.zxing.common.HybridBinarizer(source));
            java.util.EnumMap<com.google.zxing.DecodeHintType, Object> hints = new java.util.EnumMap<>(com.google.zxing.DecodeHintType.class);
            hints.put(com.google.zxing.DecodeHintType.TRY_HARDER, Boolean.TRUE);
            com.google.zxing.Result result = new com.google.zxing.qrcode.QRCodeReader().decode(bitmap, hints);
            call.resolve(new JSObject().put("text", result.getText()));
        } catch (Exception ex) {
            call.reject("No se encontró un QR legible. Acercate y probá de nuevo.", "QR_NOT_FOUND", ex);
        }
    }

    @PluginMethod
    public void getLaunchAction(PluginCall call) {
        String action = null;
        if (getActivity() != null) {
            Intent intent = getActivity().getIntent();
            if (intent != null) {
                action = intent.getStringExtra("shortcut");
                if (action != null) intent.removeExtra("shortcut");
            }
        }
        JSObject res = new JSObject();
        res.put("action", action != null ? action : JSONObject.NULL);
        call.resolve(res);
    }

    @PluginMethod
    public void startLightSensor(PluginCall call) {
        lightMonitorWanted = true;
        registerLight();
        call.resolve(new JSObject().put("available", lightSensor != null));
    }

    @PluginMethod
    public void stopLightSensor(PluginCall call) {
        lightMonitorWanted = false;
        unregisterLight();
        call.resolve();
    }

    @PluginMethod
    public void vibrate(PluginCall call) {
        String pattern = call.getString("pattern", "short");
        Vibrator vibrator = (Vibrator) getContext().getSystemService(Context.VIBRATOR_SERVICE);
        if (vibrator == null || !vibrator.hasVibrator()) {
            call.resolve();
            return;
        }
        long[] timings;
        switch (pattern) {
            case "right":
                timings = new long[] { 0, 70, 70, 70 };
                break;
            case "left":
                timings = new long[] { 0, 240 };
                break;
            case "arrive":
                timings = new long[] { 0, 120, 90, 120, 90, 240 };
                break;
            case "alert":
                timings = new long[] { 0, 250, 120, 250, 120, 250 };
                break;
            default:
                timings = new long[] { 0, 45 };
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            vibrator.vibrate(VibrationEffect.createWaveform(timings, -1));
        } else {
            vibrator.vibrate(timings, -1);
        }
        call.resolve();
    }

    // ---------------------------------------------------------------------
    // Voz offline (TextToSpeech local, sin red)
    // ---------------------------------------------------------------------

    private void ensureTts(SpeakRequest req) {
        if (ttsReady && tts != null) {
            handleSpeak(req);
            return;
        }
        pendingSpeak.add(req);
        if (ttsInitializing) return;
        if (tts != null) {
            try { tts.shutdown(); } catch (Exception ignored) {}
            tts = null;
        }
        ttsInitializing = true;
        try {
            Context ctx = getContext().getApplicationContext();
            tts = new TextToSpeech(ctx, new TextToSpeech.OnInitListener() {
                @Override
                public void onInit(int status) {
                    onTtsInit(status);
                }
            });
        } catch (Exception ex) {
            ttsInitializing = false;
            tts = null;
            ttsReady = false;
            failPendingSpeak("init_failed");
        }
    }

    private void onTtsInit(int status) {
        ttsInitializing = false;
        if (status != TextToSpeech.SUCCESS || tts == null) {
            ttsReady = false;
            failPendingSpeak("init_failed");
            return;
        }
        try {
            AudioAttributes attrs = new AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_ASSISTANCE_NAVIGATION_GUIDANCE)
                .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                .build();
            tts.setAudioAttributes(attrs);
        } catch (Exception ignored) {}
        ttsReady = true;
        ttsCurrentLang = null;
        List<SpeakRequest> copy = new ArrayList<>(pendingSpeak);
        pendingSpeak.clear();
        for (SpeakRequest r : copy) handleSpeak(r);
    }

    private void failPendingSpeak(String reason) {
        List<SpeakRequest> copy = new ArrayList<>(pendingSpeak);
        pendingSpeak.clear();
        for (SpeakRequest r : copy) {
            JSObject res = new JSObject();
            res.put("ready", false);
            res.put("reason", reason);
            res.put("available", false);
            r.call.resolve(res);
        }
    }

    private Locale pickTtsLocale(String lang) {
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

    private void handleSpeak(SpeakRequest r) {
        JSObject res = new JSObject();
        if (tts == null || !ttsReady) {
            res.put("ready", false);
            res.put("reason", "init_failed");
            res.put("available", false);
            r.call.resolve(res);
            return;
        }
        String lang = "en".equalsIgnoreCase(r.lang) ? "en" : "es";
        try {
            Locale locale = pickTtsLocale(lang);
            if (locale == null) {
                res.put("ready", false);
                res.put("reason", "language_unavailable");
                res.put("lang", lang);
                res.put("available", false);
                r.call.resolve(res);
                return;
            }
            if (!lang.equals(ttsCurrentLang)) {
                int set = tts.setLanguage(locale);
                if (set < TextToSpeech.LANG_AVAILABLE) {
                    res.put("ready", false);
                    res.put("reason", "language_unavailable");
                    res.put("lang", lang);
                    res.put("available", false);
                    r.call.resolve(res);
                    return;
                }
                ttsCurrentLang = lang;
            }
            int q = tts.speak(r.text, TextToSpeech.QUEUE_FLUSH, null, "xt5-speak-" + System.currentTimeMillis());
            if (q != TextToSpeech.SUCCESS) {
                res.put("ready", false);
                res.put("reason", "speak_failed");
                res.put("available", true);
                r.call.resolve(res);
                return;
            }
            res.put("ready", true);
            res.put("available", true);
            res.put("lang", lang);
            res.put("locale", locale.toLanguageTag());
            r.call.resolve(res);
        } catch (Exception ex) {
            res.put("ready", false);
            res.put("reason", "speak_failed");
            res.put("available", true);
            r.call.resolve(res);
        }
    }

    @PluginMethod
    public void speak(PluginCall call) {
        String text = call.getString("text", "");
        if (text == null) text = "";
        text = text.trim();
        if (text.isEmpty()) {
            JSObject res = new JSObject();
            res.put("ready", false);
            res.put("reason", "empty_text");
            res.put("available", false);
            call.resolve(res);
            return;
        }
        String lang = call.getString("lang", "es");
        lang = "en".equalsIgnoreCase(lang) ? "en" : "es";
        ensureTts(new SpeakRequest(call, text, lang));
    }

    @PluginMethod
    public void stopSpeaking(PluginCall call) {
        List<SpeakRequest> copy = new ArrayList<>(pendingSpeak);
        pendingSpeak.clear();
        for (SpeakRequest r : copy) {
            JSObject res = new JSObject();
            res.put("ready", false);
            res.put("reason", "cancelled");
            res.put("available", false);
            r.call.resolve(res);
        }
        try {
            if (tts != null && ttsReady) tts.stop();
        } catch (Exception ignored) {}
        JSObject res = new JSObject();
        res.put("ok", true);
        call.resolve(res);
    }

    @Override
    protected void handleOnDestroy() {
        if (instance == this) instance = null;
        // Si el Modo PC esta en primer plano, el servidor sigue activo al cerrar la actividad.
        if (!Xt5PcService.running) {
            try { Xt5PcServer.stop(getContext()); } catch (Exception ignored) {}
        }
        failPendingSpeak("destroyed");
        try {
            if (tts != null) {
                tts.stop();
                tts.shutdown();
            }
        } catch (Exception ignored) {}
        tts = null;
        ttsReady = false;
        ttsInitializing = false;
        ttsCurrentLang = null;
        super.handleOnDestroy();
    }

    // ---------------------------------------------------------------------
    // Packs de mapas offline (descarga y extracción nativa + tile para el mapa sin conexión)
    // ---------------------------------------------------------------------

    public static boolean dispatchBackPressed() {
        Xt5NativePlugin inst = instance;
        if (inst == null || !backHandlerEnabled) return false;
        try {
            inst.notifyListeners("backButton", new JSObject(), true);
            return true;
        } catch (Exception ex) {
            return false;
        }
    }

    @PluginMethod
    public void enableBackButton(PluginCall call) {
        backHandlerEnabled = true;
        call.resolve();
    }

    @PluginMethod
    public void exitApp(PluginCall call) {
        try {
            if (getActivity() != null) {
                getActivity().runOnUiThread(() -> {
                    try { getActivity().moveTaskToBack(true); } catch (Exception ignored) {}
                });
            }
        } catch (Exception ignored) {}
        call.resolve();
    }

    @PluginMethod
    public void startPcMode(PluginCall call) {
        try {
            Context ctx = getContext();
            String lang = call.getString("lang", "es");
            JSONObject st = Xt5PcServer.start(ctx);
            if (st.optBoolean("running", false)) {
                Intent intent = new Intent(ctx, Xt5PcService.class);
                intent.setAction(Xt5PcService.ACTION_START);
                intent.putExtra(Xt5PcService.EXTRA_LANG, "en".equalsIgnoreCase(lang) ? "en" : "es");
                try {
                    ContextCompat.startForegroundService(ctx, intent);
                } catch (Exception ex) {
                    Xt5PcServer.stop(ctx);
                    st = Xt5PcServer.status(ctx);
                }
            }
            call.resolve(new JSObject(st.toString()));
        } catch (Exception ex) {
            call.reject("No se pudo iniciar el modo PC", "PC_START_FAILED", ex);
        }
    }

    @PluginMethod
    public void stopPcMode(PluginCall call) {
        try {
            Context ctx = getContext();
            JSONObject st = Xt5PcServer.stop(ctx);
            try { ctx.stopService(new Intent(ctx, Xt5PcService.class)); } catch (Exception ignored) {}
            call.resolve(new JSObject(st.toString()));
        } catch (Exception ex) {
            call.reject("No se pudo detener el modo PC", "PC_STOP_FAILED", ex);
        }
    }

    @PluginMethod
    public void getPcMode(PluginCall call) {
        try {
            call.resolve(new JSObject(Xt5PcServer.status(getContext()).toString()));
        } catch (Exception ex) {
            call.reject("No se pudo leer el modo PC", "PC_STATUS_FAILED", ex);
        }
    }

    @PluginMethod
    public void listPlannedTrips(PluginCall call) {
        try {
            JSObject res = new JSObject();
            res.put("trips", Xt5PlannedTrips.load(getContext()));
            call.resolve(res);
        } catch (Exception ex) {
            call.reject("No se pudieron leer los viajes programados", "PLANNED_LIST_FAILED", ex);
        }
    }

    @PluginMethod
    public void deletePlannedTrip(PluginCall call) {
        try {
            String id = call.getString("id", "");
            boolean deleted = Xt5PlannedTrips.delete(getContext(), id);
            JSObject res = new JSObject();
            res.put("deleted", deleted);
            res.put("trips", Xt5PlannedTrips.load(getContext()));
            call.resolve(res);
        } catch (Exception ex) {
            call.reject("No se pudo eliminar el viaje programado", "PLANNED_DELETE_FAILED", ex);
        }
    }

    @PluginMethod
    public void openUrl(PluginCall call) {
        String url = call.getString("url", "");
        if (url == null || !(url.startsWith("https://") || url.startsWith("http://"))) {
            call.reject("URL inválida", "BAD_URL");
            return;
        }
        try {
            Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);
            call.resolve(new JSObject().put("opened", true));
        } catch (Exception ex) {
            call.reject("No se pudo abrir el enlace", "OPEN_FAILED", ex);
        }
    }

    private static void deleteRecursive(File f) {
        if (f == null || !f.exists()) return;
        if (f.isDirectory()) {
            File[] children = f.listFiles();
            if (children != null) for (File c : children) deleteRecursive(c);
        }
        try { f.delete(); } catch (Exception ignored) {}
    }

    private static long dirSize(File dir) {
        if (dir == null || !dir.exists()) return 0;
        if (dir.isFile()) return dir.length();
        long total = 0;
        File[] children = dir.listFiles();
        if (children != null) for (File c : children) total += dirSize(c);
        return total;
    }

    @PluginMethod
    public void downloadMapPack(PluginCall call) {
        final String id = call.getString("id", "");
        final String url = call.getString("url", "");
        final String version = call.getString("version", "1");
        final boolean activate = !Boolean.FALSE.equals(call.getBoolean("activate", true));
        if (id == null || !id.matches("[a-z0-9][a-z0-9_-]{0,40}")) {
            call.reject("Id de pack inválido", "BAD_ID");
            return;
        }
        if (url == null || !(url.startsWith("https://") || url.startsWith("http://"))) {
            call.reject("URL de pack inválida", "BAD_URL");
            return;
        }
        new Thread(() -> {
            HttpURLConnection conn = null;
            File tmpZip = null;
            File tmpDir = null;
            try {
                Context ctx = getContext();
                File mapsDir = Xt5MapPackStore.mapsDir(ctx);
                tmpZip = new File(ctx.getCacheDir(), "pack-" + id + ".zip");
                conn = (HttpURLConnection) new URL(url).openConnection();
                conn.setConnectTimeout(20000);
                conn.setReadTimeout(60000);
                conn.setInstanceFollowRedirects(true);
                conn.setRequestProperty("User-Agent", "XT5Control/1.1 (map pack download)");
                int code = conn.getResponseCode();
                if (code < 200 || code >= 300) throw new Exception("HTTP " + code);
                long totalBytes = 0;
                try (InputStream in = conn.getInputStream(); FileOutputStream out = new FileOutputStream(tmpZip)) {
                    byte[] buf = new byte[16384];
                    int n;
                    while ((n = in.read(buf)) > 0) {
                        out.write(buf, 0, n);
                        totalBytes += n;
                        if (totalBytes > 150L * 1024 * 1024) throw new Exception("Pack demasiado grande");
                    }
                }
                tmpDir = new File(ctx.getCacheDir(), "pack-" + id + "-extract");
                deleteRecursive(tmpDir);
                if (!tmpDir.mkdirs()) throw new Exception("No se pudo preparar la extracción");
                long extracted = 0;
                try (ZipInputStream zin = new ZipInputStream(new FileInputStream(tmpZip))) {
                    ZipEntry entry;
                    while ((entry = zin.getNextEntry()) != null) {
                        String name = entry.getName();
                        if (name == null) continue;
                        name = name.replace('\\', '/');
                        if (name.startsWith("/") || name.contains("..") || name.startsWith("__MACOSX")) continue;
                        File target = new File(tmpDir, name);
                        String canonicalDir = tmpDir.getCanonicalPath();
                        if (!target.getCanonicalPath().startsWith(canonicalDir)) continue;
                        if (entry.isDirectory()) {
                            target.mkdirs();
                            continue;
                        }
                        File parent = target.getParentFile();
                        if (parent != null && !parent.exists()) parent.mkdirs();
                        try (FileOutputStream fos = new FileOutputStream(target)) {
                            byte[] buf = new byte[16384];
                            int n;
                            while ((n = zin.read(buf)) > 0) {
                                fos.write(buf, 0, n);
                                extracted += n;
                                if (extracted > 200L * 1024 * 1024) throw new Exception("Contenido demasiado grande");
                            }
                        }
                    }
                }
                File graph = new File(tmpDir, "graph.json");
                if (!graph.exists() || graph.length() < 100) throw new Exception("El pack no contiene graph.json");
                JSONObject packMeta = new JSONObject();
                packMeta.put("id", id);
                packMeta.put("version", version != null ? version : "1");
                packMeta.put("installedAt", System.currentTimeMillis());
                packMeta.put("sizeBytes", extracted);
                File metaFile = new File(tmpDir, "pack.json");
                if (!metaFile.exists()) {
                    try (FileOutputStream fos = new FileOutputStream(metaFile)) {
                        fos.write(packMeta.toString().getBytes(StandardCharsets.UTF_8));
                    }
                }
                File finalDir = Xt5MapPackStore.packDir(ctx, id);
                if (finalDir == null) throw new Exception("Id inválido");
                deleteRecursive(finalDir);
                if (!tmpDir.renameTo(finalDir)) {
                    // Si no se puede renombrar entre directorios, copiamos archivo por archivo.
                    copyDirectory(tmpDir, finalDir);
                }
                if (activate) Xt5MapPackStore.setActivePackId(ctx, id);
                long size = dirSize(finalDir);
                JSObject res = new JSObject();
                res.put("installed", true);
                res.put("id", id);
                res.put("version", packMeta.optString("version", "1"));
                res.put("sizeBytes", size);
                res.put("active", activate);
                new android.os.Handler(android.os.Looper.getMainLooper()).post(() -> call.resolve(res));
            } catch (Exception ex) {
                String msg = ex.getMessage() != null ? ex.getMessage() : "Error al descargar";
                new android.os.Handler(android.os.Looper.getMainLooper()).post(() -> call.reject(msg, "DOWNLOAD_FAILED", ex));
            } finally {
                try { if (conn != null) conn.disconnect(); } catch (Exception ignored) {}
                try { if (tmpZip != null) tmpZip.delete(); } catch (Exception ignored) {}
                try { if (tmpDir != null && tmpDir.exists()) deleteRecursive(tmpDir); } catch (Exception ignored) {}
            }
        }, "xt5-pack-download").start();
    }

    private static void writeTextFile(File target, String content) throws Exception {
        File parent = target.getParentFile();
        if (parent != null && !parent.exists()) parent.mkdirs();
        try (FileOutputStream fos = new FileOutputStream(target)) {
            fos.write(content.getBytes(StandardCharsets.UTF_8));
        }
    }

    private static boolean isPngHeader(byte[] data) {
        return data != null && data.length > 8 && (data[0] & 0xff) == 0x89 && data[1] == 0x50 && data[2] == 0x4e && data[3] == 0x47;
    }

    private static String replaceTemplate(String template, String z, String x, String y) {
        return template.replace("{z}", z).replace("{x}", x).replace("{y}", y);
    }

    private static byte[] fetchTileBytes(String urlText, String userAgent) throws Exception {
        HttpURLConnection conn = null;
        try {
            conn = (HttpURLConnection) new URL(urlText).openConnection();
            conn.setConnectTimeout(15000);
            conn.setReadTimeout(30000);
            conn.setInstanceFollowRedirects(true);
            conn.setRequestProperty("User-Agent", userAgent);
            conn.setRequestProperty("Accept", "image/png,image/*;q=0.8");
            int code = conn.getResponseCode();
            if (code == 429 || code == 503) {
                String retry = conn.getHeaderField("Retry-After");
                long waitMs = 2000;
                try {
                    if (retry != null) waitMs = Math.max(1500, Math.min(15000, Long.parseLong(retry.trim()) * 1000L));
                } catch (Exception ignored) {}
                Thread.sleep(waitMs);
                throw new Exception("HTTP " + code);
            }
            if (code < 200 || code >= 300) throw new Exception("HTTP " + code);
            byte[] buf = new byte[16384];
            java.io.ByteArrayOutputStream out = new java.io.ByteArrayOutputStream();
            try (InputStream in = conn.getInputStream()) {
                int n;
                while ((n = in.read(buf)) > 0) {
                    out.write(buf, 0, n);
                    if (out.size() > 1024 * 1024) throw new Exception("Tile demasiado grande");
                }
            }
            byte[] data = out.toByteArray();
            if (!isPngHeader(data)) throw new Exception("El tile no es PNG");
            return data;
        } finally {
            try { if (conn != null) conn.disconnect(); } catch (Exception ignored) {}
        }
    }

    @PluginMethod
    public void getCustomMapPackProgress(PluginCall call) {
        JSObject res = new JSObject();
        res.put("id", customPackId);
        res.put("done", customPackDone);
        res.put("total", customPackTotal);
        res.put("failures", customPackFailures);
        res.put("active", customPackActive);
        call.resolve(res);
    }

    /**
     * Guarda un pack offline generado en el teléfono (zona elegida en el mapa):
     * escribe graph/places/meta/pack JSON y descarga los tiles PNG faltantes.
     */
    @PluginMethod
    public void saveCustomMapPack(PluginCall call) {
        final String id = call.getString("id", "");
        final String packJson = call.getString("packJson", "");
        final String graphJson = call.getString("graphJson", "");
        final String placesJson = call.getString("placesJson", "");
        final String metaJson = call.getString("metaJson", "");
        final boolean activate = !Boolean.FALSE.equals(call.getBoolean("activate", true));
        final String template = call.getString("tileUrlTemplate", "https://tile.openstreetmap.de/{z}/{x}/{y}.png");
        JSONArray tilesArray = call.getArray("tiles");
        if (id == null || !id.matches("[a-z0-9][a-z0-9_-]{0,40}")) {
            call.reject("Id de zona inválido", "BAD_ID");
            return;
        }
        if (packJson == null || graphJson == null || placesJson == null || metaJson == null
                || packJson.isEmpty() || graphJson.isEmpty() || placesJson.isEmpty() || metaJson.isEmpty()) {
            call.reject("Faltan datos del pack", "BAD_PACK");
            return;
        }
        if (graphJson.length() > 60 * 1024 * 1024 || placesJson.length() > 20 * 1024 * 1024) {
            call.reject("La zona es demasiado grande para guardarla", "TOO_LARGE");
            return;
        }
        if (template == null || !template.contains("{z}") || !template.contains("{x}") || !template.contains("{y}")
                || !(template.startsWith("https://") || template.startsWith("http://"))) {
            call.reject("Plantilla de tiles inválida", "BAD_TILE_URL");
            return;
        }
        final List<String> tileKeys = new ArrayList<>();
        if (tilesArray != null) {
            for (int i = 0; i < tilesArray.length(); i++) {
                String key = tilesArray.optString(i, "");
                if (!key.matches("\\d{1,2}/\\d{1,8}/\\d{1,8}")) continue;
                tileKeys.add(key);
            }
        }
        if (tileKeys.isEmpty() || tileKeys.size() > 1600) {
            call.reject("Cantidad de tiles inválida (máximo 1600)", "BAD_TILES");
            return;
        }
        try {
            new JSONObject(packJson);
            new JSONObject(graphJson);
            new JSONObject(placesJson);
            new JSONObject(metaJson);
        } catch (Exception ex) {
            call.reject("JSON del pack inválido", "BAD_JSON");
            return;
        }
        customPackId = id;
        customPackDone = 0;
        customPackTotal = tileKeys.size();
        customPackFailures = 0;
        customPackActive = true;

        new Thread(() -> {
            File tmpDir = null;
            try {
                Context ctx = getContext();
                tmpDir = new File(ctx.getCacheDir(), "custom-" + id + "-" + System.currentTimeMillis());
                deleteRecursive(tmpDir);
                if (!tmpDir.mkdirs()) throw new Exception("No se pudo preparar la carpeta temporal");
                writeTextFile(new File(tmpDir, "graph.json"), graphJson);
                writeTextFile(new File(tmpDir, "places.json"), placesJson);
                writeTextFile(new File(tmpDir, "meta.json"), metaJson);
                writeTextFile(new File(tmpDir, "pack.json"), packJson);

                final String userAgent = "XT5Control/1.1 (custom offline zone)";
                final AtomicInteger next = new AtomicInteger(0);
                final AtomicInteger done = new AtomicInteger(0);
                final AtomicInteger failures = new AtomicInteger(0);
                final File tilesRoot = tmpDir;
                int workers = Math.min(4, tileKeys.size());
                Thread[] threads = new Thread[workers];
                for (int w = 0; w < workers; w++) {
                    threads[w] = new Thread(() -> {
                        while (true) {
                            int index = next.getAndIncrement();
                            if (index >= tileKeys.size()) break;
                            String key = tileKeys.get(index);
                            String[] parts = key.split("/");
                            String z = parts[0];
                            String x = parts[1];
                            String y = parts[2];
                            File tileDir = new File(new File(new File(tilesRoot, "tiles"), z), x);
                            File tileFile = new File(tileDir, y + ".png");
                            boolean ok = false;
                            Exception lastError = null;
                            for (int attempt = 0; attempt < 3 && !ok; attempt++) {
                                try {
                                    String url = replaceTemplate(template, z, x, y);
                                    byte[] bytes = fetchTileBytes(url, userAgent);
                                    if (!tileDir.exists()) tileDir.mkdirs();
                                    try (FileOutputStream fos = new FileOutputStream(tileFile)) {
                                        fos.write(bytes);
                                    }
                                    ok = true;
                                } catch (Exception ex) {
                                    lastError = ex;
                                    try { if (tileFile.exists()) tileFile.delete(); } catch (Exception ignored) {}
                                    try { Thread.sleep(450L * (attempt + 1)); } catch (InterruptedException ie) { Thread.currentThread().interrupt(); break; }
                                }
                            }
                            if (!ok) {
                                failures.incrementAndGet();
                                customPackFailures = failures.get();
                            }
                            done.incrementAndGet();
                            customPackDone = done.get();
                            try { Thread.sleep(45); } catch (InterruptedException ie) { Thread.currentThread().interrupt(); break; }
                        }
                    }, "xt5-zone-tile-" + w);
                    threads[w].start();
                }
                for (Thread thread : threads) thread.join();
                int failed = failures.get();
                int allowedFailures = Math.max(3, tileKeys.size() / 20);
                if (failed > allowedFailures) {
                    throw new Exception("No se pudieron descargar " + failed + " tiles; la zona no se guardó");
                }

                File finalDir = Xt5MapPackStore.packDir(ctx, id);
                if (finalDir == null) throw new Exception("Id de zona inválido");
                deleteRecursive(finalDir);
                if (!tmpDir.renameTo(finalDir)) {
                    copyDirectory(tmpDir, finalDir);
                    deleteRecursive(tmpDir);
                }
                if (activate) Xt5MapPackStore.setActivePackId(ctx, id);
                long size = dirSize(finalDir);
                JSObject res = new JSObject();
                res.put("installed", true);
                res.put("id", id);
                res.put("sizeBytes", size);
                res.put("tileCount", tileKeys.size());
                res.put("tileFailures", failed);
                res.put("active", activate);
                customPackActive = false;
                new android.os.Handler(android.os.Looper.getMainLooper()).post(() -> call.resolve(res));
            } catch (Exception ex) {
                customPackActive = false;
                String msg = ex.getMessage() != null ? ex.getMessage() : "Error al guardar la zona";
                try { if (tmpDir != null && tmpDir.exists()) deleteRecursive(tmpDir); } catch (Exception ignored) {}
                new android.os.Handler(android.os.Looper.getMainLooper()).post(() -> call.reject(msg, "CUSTOM_PACK_FAILED", ex));
            }
        }, "xt5-zone-pack").start();
    }

    private static void copyDirectory(File src, File dst) throws Exception {
        if (!dst.exists() && !dst.mkdirs()) throw new Exception("No se pudo crear la carpeta del pack");
        File[] children = src.listFiles();
        if (children == null) return;
        for (File c : children) {
            File target = new File(dst, c.getName());
            if (c.isDirectory()) copyDirectory(c, target);
            else {
                try (FileInputStream in = new FileInputStream(c); FileOutputStream out = new FileOutputStream(target)) {
                    byte[] buf = new byte[16384];
                    int n;
                    while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
                }
            }
        }
    }

    @PluginMethod
    public void listMapPacks(PluginCall call) {
        JSONArray packs = new JSONArray();
        try {
            Context ctx = getContext();
            File root = Xt5MapPackStore.mapsDir(ctx);
            File[] dirs = root.listFiles();
            String active = Xt5MapPackStore.activePackId(ctx);
            if (dirs != null) {
                for (File dir : dirs) {
                    if (!dir.isDirectory()) continue;
                    File graph = new File(dir, "graph.json");
                    if (!graph.exists()) continue;
                    JSONObject info = new JSONObject();
                    info.put("id", dir.getName());
                    String version = "1";
                    long installedAt = dir.lastModified();
                    try {
                        File metaFile = new File(dir, "pack.json");
                        if (metaFile.exists()) {
                            JSONObject meta = new JSONObject(readFile(metaFile));
                            version = meta.optString("version", "1");
                            installedAt = meta.optLong("installedAt", installedAt);
                        }
                    } catch (Exception ignored) {}
                    info.put("version", version);
                    info.put("installedAt", installedAt);
                    info.put("sizeBytes", dirSize(dir));
                    info.put("hasGraph", graph.exists());
                    info.put("hasTiles", new File(dir, "tiles").isDirectory());
                    info.put("hasPlaces", new File(dir, "places.json").exists());
                    info.put("active", dir.getName().equals(active));
                    packs.put(info);
                }
            }
        } catch (Exception ignored) {}
        JSObject res = new JSObject();
        res.put("packs", packs);
        res.put("activeId", Xt5MapPackStore.activePackId(getContext()));
        call.resolve(res);
    }

    @PluginMethod
    public void deleteMapPack(PluginCall call) {
        String id = call.getString("id", "");
        File dir = Xt5MapPackStore.packDir(getContext(), id);
        if (dir == null) {
            call.reject("Id de pack inválido", "BAD_ID");
            return;
        }
        deleteRecursive(dir);
        if (id.equals(Xt5MapPackStore.activePackId(getContext()))) {
            Xt5MapPackStore.setActivePackId(getContext(), "");
        }
        call.resolve(new JSObject().put("deleted", true));
    }

    @PluginMethod
    public void setActiveMapPack(PluginCall call) {
        String id = call.getString("id", "");
        if (id != null && !id.isEmpty()) {
            File dir = Xt5MapPackStore.packDir(getContext(), id);
            if (dir == null || !dir.isDirectory()) {
                call.reject("Pack no instalado", "NOT_FOUND");
                return;
            }
        }
        Xt5MapPackStore.setActivePackId(getContext(), id != null ? id : "");
        call.resolve(new JSObject().put("activeId", id != null ? id : ""));
    }

    @PluginMethod
    public void readMapPackFile(PluginCall call) {
        String id = call.getString("id", "");
        String name = call.getString("name", "");
        if (name == null || !(name.equals("graph.json") || name.equals("places.json") || name.equals("meta.json") || name.equals("pack.json"))) {
            call.reject("Archivo de pack no permitido", "BAD_FILE");
            return;
        }
        File dir = Xt5MapPackStore.packDir(getContext(), id);
        if (dir == null) {
            call.reject("Id de pack inválido", "BAD_ID");
            return;
        }
        File f = new File(dir, name);
        if (!f.exists()) {
            call.reject("Archivo no encontrado", "NOT_FOUND");
            return;
        }
        String content = readFile(f);
        if (content == null) {
            call.reject("No se pudo leer el archivo", "READ_FAILED");
            return;
        }
        JSObject res = new JSObject();
        res.put("content", content);
        call.resolve(res);
    }

    @PluginMethod
    public void getMapPackTile(PluginCall call) {
        String id = call.getString("id", "");
        int z = call.getInt("z", -1);
        int x = call.getInt("x", -1);
        int y = call.getInt("y", -1);
        if (z < 0 || z > 20 || x < 0 || y < 0) {
            call.reject("Tile inválido", "BAD_TILE");
            return;
        }
        File dir = Xt5MapPackStore.packDir(getContext(), id);
        if (dir == null) {
            call.reject("Id de pack inválido", "BAD_ID");
            return;
        }
        File tile = new File(new File(new File(dir, "tiles"), String.valueOf(z)), String.valueOf(x));
        tile = new File(tile, y + ".png");
        if (!tile.exists()) {
            call.reject("Tile no encontrado", "NOT_FOUND");
            return;
        }
        try (FileInputStream in = new FileInputStream(tile)) {
            byte[] bytes = new byte[(int) Math.min(tile.length(), 4 * 1024 * 1024)];
            int read = 0;
            while (read < bytes.length) {
                int n = in.read(bytes, read, bytes.length - read);
                if (n <= 0) break;
                read += n;
            }
            if (read != bytes.length) bytes = java.util.Arrays.copyOf(bytes, read);
            JSObject res = new JSObject();
            res.put("base64", android.util.Base64.encodeToString(bytes, android.util.Base64.NO_WRAP));
            res.put("mime", "image/png");
            call.resolve(res);
        } catch (Exception ex) {
            call.reject("No se pudo leer el tile", "READ_FAILED", ex);
        }
    }

    // ---------------------------------------------------------------------
    // Archivos / respaldo y compartir
    // ---------------------------------------------------------------------

    private static String sanitizeFilename(String raw) {
        if (raw == null) return null;
        String name = raw.trim();
        if (name.isEmpty() || name.length() > 120) return null;
        if (name.equals(".") || name.equals("..")) return null;
        if (name.contains("/") || name.contains("\\") || name.contains("..")) return null;
        if (name.startsWith(".")) return null;
        if (!name.matches("[A-Za-z0-9._\\- ()]+")) return null;
        return name;
    }

    private static String mimeForFilename(String name, String provided) {
        if (provided != null && !provided.trim().isEmpty()) return provided.trim();
        String lower = name.toLowerCase(Locale.US);
        if (lower.endsWith(".json")) return "application/json";
        if (lower.endsWith(".gpx")) return "application/gpx+xml";
        if (lower.endsWith(".csv")) return "text/csv";
        if (lower.endsWith(".txt")) return "text/plain";
        return "application/octet-stream";
    }

    @PluginMethod
    public void saveTextFile(PluginCall call) {
        String name = sanitizeFilename(call.getString("filename", null));
        if (name == null) {
            call.reject("Nombre de archivo inválido", "BAD_FILENAME");
            return;
        }
        String content = call.getString("content", "");
        if (content == null) content = "";
        String mime = mimeForFilename(name, call.getString("mime", null));
        byte[] bytes = content.getBytes(StandardCharsets.UTF_8);
        saveBytesToDownloads(call, name, mime, bytes);
    }

    @PluginMethod
    public void saveBinaryFile(PluginCall call) {
        String name = sanitizeFilename(call.getString("filename", null));
        if (name == null) {
            call.reject("Nombre de archivo inválido", "BAD_FILENAME");
            return;
        }
        String base64 = call.getString("base64", "");
        if (base64 == null || base64.isEmpty() || base64.length() > 40 * 1024 * 1024) {
            call.reject("Contenido binario inválido", "BAD_CONTENT");
            return;
        }
        byte[] bytes;
        try {
            bytes = android.util.Base64.decode(base64, android.util.Base64.DEFAULT);
        } catch (Exception ex) {
            call.reject("Base64 inválido", "BAD_CONTENT", ex);
            return;
        }
        String mime = mimeForFilename(name, call.getString("mime", null));
        saveBytesToDownloads(call, name, mime, bytes);
    }

    private void saveBytesToDownloads(PluginCall call, String name, String mime, byte[] bytes) {
        Context ctx = getContext();

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            try {
                ContentValues values = new ContentValues();
                values.put(MediaStore.Downloads.DISPLAY_NAME, name);
                values.put(MediaStore.Downloads.MIME_TYPE, mime);
                values.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/");
                values.put(MediaStore.Downloads.IS_PENDING, 1);
                Uri uri = ctx.getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
                if (uri != null) {
                    OutputStream out = ctx.getContentResolver().openOutputStream(uri, "w");
                    if (out != null) {
                        try {
                            out.write(bytes);
                            out.flush();
                        } finally {
                            out.close();
                        }
                        ContentValues done = new ContentValues();
                        done.put(MediaStore.Downloads.IS_PENDING, 0);
                        ctx.getContentResolver().update(uri, done, null, null);
                        JSObject res = new JSObject();
                        res.put("saved", true);
                        res.put("path", Environment.DIRECTORY_DOWNLOADS + "/" + name);
                        res.put("uri", uri.toString());
                        call.resolve(res);
                        return;
                    }
                    try { ctx.getContentResolver().delete(uri, null, null); } catch (Exception ignored) {}
                }
            } catch (Exception ignored) {
                // Fallback abajo a almacenamiento privado de la app.
            }
        }
        try {
            File dir = ctx.getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS);
            if (dir == null) dir = new File(ctx.getFilesDir(), "exports");
            if (!dir.exists() && !dir.mkdirs()) {
                call.reject("No se pudo crear la carpeta de destino", "SAVE_FAILED");
                return;
            }
            File dest = new File(dir, name);
            try (FileOutputStream fos = new FileOutputStream(dest)) {
                fos.write(bytes);
            }
            JSObject res = new JSObject();
            res.put("saved", true);
            res.put("path", dest.getAbsolutePath());
            call.resolve(res);
        } catch (Exception ex) {
            call.reject("No se pudo guardar el archivo: " + ex.getMessage(), "SAVE_FAILED", ex);
        }
    }

    @PluginMethod
    public void shareText(PluginCall call) {
        String text = call.getString("text", null);
        String subject = call.getString("subject", null);
        if (text == null || text.trim().isEmpty()) {
            call.resolve(new JSObject().put("shared", false));
            return;
        }
        JSObject res = new JSObject();
        try {
            Intent send = new Intent(Intent.ACTION_SEND);
            send.setType("text/plain");
            send.putExtra(Intent.EXTRA_TEXT, text);
            if (subject != null && !subject.trim().isEmpty()) {
                send.putExtra(Intent.EXTRA_SUBJECT, subject);
            }
            CharSequence title = subject != null && !subject.trim().isEmpty() ? subject : "Compartir";
            Intent chooser = Intent.createChooser(send, title);
            if (getActivity() != null) {
                getActivity().startActivity(chooser);
            } else {
                chooser.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                getContext().startActivity(chooser);
            }
            res.put("shared", true);
        } catch (Exception ex) {
            res.put("shared", false);
        }
        call.resolve(res);
    }

    private String alarmLang() {
        try {
            String saved = getContext().getSharedPreferences("xt5_alarm", Context.MODE_PRIVATE)
                .getString("lang", "");
            if ("en".equals(saved) || "es".equals(saved)) return saved;
        } catch (Exception ignored) {}
        return Locale.getDefault().getLanguage().toLowerCase(Locale.US).startsWith("en") ? "en" : "es";
    }

    /**
     * La alarma del XT5 bloqueado se ve en la trama 0x21 byte 4 (0 en reposo, 20..220 en las
     * alarmas capturadas). Se avisa una vez por episodio, con retencion y tiempo de espera.
     */
    private void handleScooterAlarmFrames(List<int[]> frames) {
        long now = System.currentTimeMillis();
        boolean signal = false;
        int signalLoad = 0;
        for (int[] frame : frames) {
            if (frame == null || frame.length < 14) continue;
            if ((frame[2] & 0xff) != 0x21) continue;
            int alarmLoad = frame[9] & 0xff; // payload byte 4
            if (alarmLoad <= 0) continue;
            if (!Xt5Telemetry.locked) continue;
            double speed = Xt5Telemetry.speedKmh;
            if (speed < -0.5 || speed >= 1.0) continue;
            signal = true;
            signalLoad = alarmLoad;
        }
        boolean wasActive = scooterAlarmActive && now - scooterAlarmLastSignalAt <= ALARM_HOLD_MS;
        if (signal) {
            scooterAlarmLastSignalAt = now;
            scooterAlarmActive = true;
            if (!wasActive && (scooterAlarmLastNotifyAt == 0 || now - scooterAlarmLastNotifyAt >= ALARM_COOLDOWN_MS)) {
                scooterAlarmLastNotifyAt = now;
                android.util.Log.i("XT5Alarm", "Señal de alarma detectada (0x21 byte 4=" + signalLoad + ")");
                Xt5AlarmController.showAlarm(getContext(), alarmSirenEnabled(), "en".equals(alarmLang()));
            }
        } else if (scooterAlarmActive && now - scooterAlarmLastSignalAt > ALARM_HOLD_MS) {
            scooterAlarmActive = false;
        }
    }

    @Override
    public void onFrames(List<int[]> frames) {
        try {
            JSONArray arr = new JSONArray();
            for (int[] frame : frames) {
                JSONArray f = new JSONArray();
                for (int b : frame) f.put(b & 0xff);
                arr.put(f);
            }
            JSObject data = new JSObject();
            data.put("frames", arr);
            notifyListeners("bleFrames", data);
        } catch (Exception ignored) {}
        try {
            handleScooterAlarmFrames(frames);
        } catch (Exception ignored) {}
    }

    @Override
    public void onStatus(String status, String deviceName, String error) {
        try {
            String st = status != null ? status : "";
            if ("connected".equals(st)) {
                bleWasConnected = true;
            } else if (bleWasConnected && !manualDisconnect &&
                ("disconnected".equals(st) || "reconnecting".equals(st) || "error".equals(st) || "scanning".equals(st))) {
                bleWasConnected = false;
                if (lostAlertEnabled()) {
                    Xt5AlarmController.notifyConnectionLost(getContext(), "en".equals(alarmLang()));
                }
            }
            JSObject data = new JSObject();
            data.put("status", status);
            data.put("deviceName", deviceName != null ? deviceName : JSONObject.NULL);
            data.put("error", error != null ? error : JSONObject.NULL);
            notifyListeners("bleStatus", data);
        } catch (Exception ignored) {}
    }
}
