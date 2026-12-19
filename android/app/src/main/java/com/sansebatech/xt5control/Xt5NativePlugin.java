package com.sansebatech.xt5control;

import android.Manifest;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
import android.net.Uri;
import android.os.Build;
import android.os.PowerManager;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.provider.Settings;
import android.view.Window;
import android.view.WindowManager;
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
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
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
    private Xt5BleClient ble;
    private SensorManager sensorManager;
    private Sensor lightSensor;
    private boolean lightMonitorWanted = false;
    private boolean lightRegistered = false;
    private long lastLightEmit = 0;
    private float lastLightValue = -1;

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
        Context ctx = getContext();
        ble = Xt5BleClient.get(ctx);
        ble.addListener(this);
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
        ble.connect(scanAll);
        call.resolve(bleJson());
    }

    @PluginMethod
    public void disconnect(PluginCall call) {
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
    }

    @Override
    public void onStatus(String status, String deviceName, String error) {
        try {
            JSObject data = new JSObject();
            data.put("status", status);
            data.put("deviceName", deviceName != null ? deviceName : JSONObject.NULL);
            data.put("error", error != null ? error : JSONObject.NULL);
            notifyListeners("bleStatus", data);
        } catch (Exception ignored) {}
    }
}
