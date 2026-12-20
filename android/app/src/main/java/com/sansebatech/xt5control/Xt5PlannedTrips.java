package com.sansebatech.xt5control;

import android.content.Context;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.Locale;
import java.util.Random;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Viajes programados desde el Modo PC (o para repetir un viaje pasado).
 * Se guardan en el almacenamiento interno del teléfono como JSON y la app los
 * lee para abrirlos en el planificador cuando el usuario quiera.
 */
public final class Xt5PlannedTrips {
    private static final String FILE = "planned-trips.json";
    private static final int MAX_TRIPS = 30;
    private static final int MAX_STOPS = 10;
    private static final Object LOCK = new Object();
    private static final String[] PREFERENCES = {"balanced", "fast", "safe", "eco"};

    private Xt5PlannedTrips() {}

    private static File file(Context ctx) {
        return new File(ctx.getApplicationContext().getFilesDir(), FILE);
    }

    public static JSONArray load(Context ctx) {
        synchronized (LOCK) {
            return loadLocked(ctx);
        }
    }

    private static JSONArray loadLocked(Context ctx) {
        JSONArray out = new JSONArray();
        File f = file(ctx);
        if (!f.exists()) return out;
        try (InputStream in = new FileInputStream(f)) {
            ByteArrayOutputStream buf = new ByteArrayOutputStream();
            byte[] chunk = new byte[4096];
            int n;
            while ((n = in.read(chunk)) > 0) buf.write(chunk, 0, n);
            String raw = new String(buf.toByteArray(), StandardCharsets.UTF_8);
            JSONArray arr = new JSONArray(raw);
            for (int i = 0; i < arr.length() && out.length() < MAX_TRIPS; i += 1) {
                JSONObject item = arr.optJSONObject(i);
                if (item != null) out.put(item);
            }
        } catch (Exception ignored) {}
        return out;
    }

    private static boolean persistLocked(Context ctx, JSONArray arr) {
        File f = file(ctx);
        byte[] bytes = arr.toString().getBytes(StandardCharsets.UTF_8);
        File tmp = new File(f.getParentFile(), FILE + ".tmp");
        try (FileOutputStream out = new FileOutputStream(tmp)) {
            out.write(bytes);
            out.flush();
        } catch (Exception ex) {
            return false;
        }
        try {
            if (f.exists() && !f.delete()) {
                // Si no se puede borrar, se intenta escribir directo abajo.
            }
            if (tmp.renameTo(f)) return true;
        } catch (Exception ignored) {}
        try (FileOutputStream out = new FileOutputStream(f)) {
            out.write(bytes);
            out.flush();
            try { tmp.delete(); } catch (Exception ignored) {}
            return true;
        } catch (Exception ex) {
            return false;
        }
    }

    private static String clean(JSONObject obj, String key, int max) {
        try {
            Object value = obj.opt(key);
            if (value == null || value == JSONObject.NULL) return "";
            String text = String.valueOf(value).trim();
            if (text.length() > max) text = text.substring(0, max);
            return text;
        } catch (Exception ex) {
            return "";
        }
    }

    private static String randomSuffix() {
        String chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
        Random r = new Random();
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < 4; i += 1) sb.append(chars.charAt(r.nextInt(chars.length())));
        return sb.toString();
    }

    private static double round6(double value) {
        return Math.round(value * 1_000_000.0) / 1_000_000.0;
    }

    /** Valida y guarda un viaje programado enviado desde la PC. Devuelve el viaje guardado o null. */
    public static JSONObject add(Context ctx, JSONObject raw) {
        if (raw == null) return null;
        try {
            JSONArray stopsRaw = raw.optJSONArray("stops");
            if (stopsRaw == null || stopsRaw.length() < 2) return null;
            JSONArray stops = new JSONArray();
            int count = Math.min(stopsRaw.length(), MAX_STOPS);
            for (int i = 0; i < count; i += 1) {
                JSONObject stopRaw = stopsRaw.optJSONObject(i);
                if (stopRaw == null) return null;
                double lat = stopRaw.optDouble("lat", Double.NaN);
                double lon = stopRaw.optDouble("lon", Double.NaN);
                if (Double.isNaN(lat) || Double.isNaN(lon) || Double.isInfinite(lat) || Double.isInfinite(lon)) return null;
                if (lat < -90.0 || lat > 90.0 || lon < -180.0 || lon > 180.0) return null;
                String name = clean(stopRaw, "name", 80);
                if (name.isEmpty()) {
                    name = i == 0 ? "Origen" : i == 1 ? "Destino" : "Parada " + i;
                }
                JSONObject stop = new JSONObject();
                stop.put("name", name);
                stop.put("lat", round6(lat));
                stop.put("lon", round6(lon));
                stops.put(stop);
            }
            if (stops.length() < 2) return null;
            String name = clean(raw, "name", 80);
            if (name.isEmpty()) name = stops.optJSONObject(stops.length() - 1).optString("name", "Viaje programado");
            String preference = clean(raw, "preference", 16).toLowerCase(Locale.US);
            boolean validPref = false;
            for (String candidate : PREFERENCES) {
                if (candidate.equals(preference)) { validPref = true; break; }
            }
            if (!validPref) preference = "balanced";
            long departureAt = raw.optLong("departureAt", 0L);
            long now = System.currentTimeMillis();
            JSONObject trip = new JSONObject();
            trip.put("id", "pc-" + now + "-" + randomSuffix());
            trip.put("name", name);
            trip.put("createdAt", now);
            trip.put("source", "pc");
            trip.put("preference", preference);
            trip.put("roundTrip", raw.optBoolean("roundTrip", false));
            trip.put("stops", stops);
            trip.put("departureAt", departureAt > 0 ? departureAt : JSONObject.NULL);
            String note = clean(raw, "note", 200);
            if (!note.isEmpty()) trip.put("note", note);
            synchronized (LOCK) {
                JSONArray current = loadLocked(ctx);
                JSONArray next = new JSONArray();
                next.put(trip);
                for (int i = 0; i < current.length() && next.length() < MAX_TRIPS; i += 1) {
                    JSONObject item = current.optJSONObject(i);
                    if (item != null) next.put(item);
                }
                if (!persistLocked(ctx, next)) return null;
            }
            return trip;
        } catch (Exception ex) {
            return null;
        }
    }

    public static boolean delete(Context ctx, String id) {
        if (id == null || !id.matches("[A-Za-z0-9_-]{1,64}")) return false;
        synchronized (LOCK) {
            JSONArray current = loadLocked(ctx);
            JSONArray next = new JSONArray();
            boolean removed = false;
            for (int i = 0; i < current.length(); i += 1) {
                JSONObject item = current.optJSONObject(i);
                if (item == null) continue;
                if (id.equals(item.optString("id", ""))) {
                    removed = true;
                    continue;
                }
                next.put(item);
            }
            if (!removed) return false;
            persistLocked(ctx, next);
            return true;
        }
    }
}
