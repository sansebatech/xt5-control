package com.sansebatech.xt5control;

import android.content.Context;
import android.content.SharedPreferences;
import java.io.File;

/** Almacenamiento de packs de mapas descargados (files/maps/<id>/) y pack activo. */
public final class Xt5MapPackStore {
    private static final String PREFS = "xt5_map_packs";
    private static final String KEY_ACTIVE = "active_id";

    private Xt5MapPackStore() {}

    public static File mapsDir(Context ctx) {
        File dir = new File(ctx.getFilesDir(), "maps");
        if (!dir.exists()) dir.mkdirs();
        return dir;
    }

    public static File packDir(Context ctx, String id) {
        if (id == null || !id.matches("[a-z0-9][a-z0-9_-]{0,40}")) return null;
        return new File(mapsDir(ctx), id);
    }

    public static String activePackId(Context ctx) {
        try {
            SharedPreferences prefs = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
            return prefs.getString(KEY_ACTIVE, "");
        } catch (Exception ex) {
            return "";
        }
    }

    public static void setActivePackId(Context ctx, String id) {
        try {
            SharedPreferences prefs = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
            if (id == null || id.isEmpty()) prefs.edit().remove(KEY_ACTIVE).apply();
            else prefs.edit().putString(KEY_ACTIVE, id).apply();
        } catch (Exception ignored) {}
    }

    /** Grafo del pack activo, o null si no hay pack descargado. */
    public static File activeGraphFile(Context ctx) {
        String active = activePackId(ctx);
        if (!active.isEmpty()) {
            File f = graphFile(ctx, active);
            if (f != null && f.exists()) return f;
        }
        // Compatibilidad: si hay un único pack instalado, lo usamos aunque no esté marcado.
        File dir = mapsDir(ctx);
        File[] dirs = dir.listFiles();
        if (dirs != null) {
            File only = null;
            int count = 0;
            for (File d : dirs) {
                if (d.isDirectory() && graphFile(ctx, d.getName()) != null && graphFile(ctx, d.getName()).exists()) {
                    only = graphFile(ctx, d.getName());
                    count += 1;
                }
            }
            if (count == 1) return only;
        }
        return null;
    }

    public static File graphFile(Context ctx, String id) {
        File dir = packDir(ctx, id);
        if (dir == null) return null;
        return new File(dir, "graph.json");
    }
}
