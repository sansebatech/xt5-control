package com.sansebatech.xt5control;

import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.location.Location;
import android.location.LocationManager;
import java.io.BufferedReader;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.NetworkInterface;
import java.net.ServerSocket;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Enumeration;
import java.util.List;
import java.util.Locale;
import java.util.Random;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Modo PC experimental: servidor HTTP local en el teléfono para abrir el panel
 * desde el navegador de la PC en la misma red Wi-Fi, sin instalar nada en Windows.
 * Lo mantiene activo {@link Xt5PcService} en primer plano; requiere token para /api/*.
 * API: /api/info, /api/status, /api/trips, /api/trips/&lt;id&gt; y /api/planned (GET/POST/DELETE).
 */
public final class Xt5PcServer {
    private static final String PREFS = "xt5_pc_mode";
    private static final String KEY_TOKEN = "token";
    private static final int PORT_START = 4175;
    private static final int PORT_END = 4184;
    private static final Object LOCK = new Object();

    private static ServerSocket server;
    private static Thread acceptThread;
    private static volatile boolean running = false;
    private static int port = PORT_START;
    private static String token = "";
    private static String lastError = null;
    private static byte[] cachedHtml;
    private static byte[] cachedHtmlGzip;

    private Xt5PcServer() {}

    private static SharedPreferences prefs(Context ctx) {
        return ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    private static String randomToken(int len) {
        String chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
        Random r = new Random();
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < len; i += 1) sb.append(chars.charAt(r.nextInt(chars.length())));
        return sb.toString();
    }

    public static String ensureToken(Context ctx) {
        String saved = prefs(ctx).getString(KEY_TOKEN, "");
        if (saved == null || saved.length() < 4) {
            saved = randomToken(6);
            prefs(ctx).edit().putString(KEY_TOKEN, saved).apply();
        }
        token = saved.toUpperCase(Locale.US);
        return token;
    }

    private static boolean isCellularOrVirtual(String name) {
        if (name == null) return true;
        String n = name.toLowerCase(Locale.US);
        return n.startsWith("rmnet") || n.startsWith("ccmni") || n.startsWith("pdp")
            || n.startsWith("tun") || n.startsWith("ppp") || n.startsWith("wg")
            || n.startsWith("clat") || n.startsWith("dummy") || n.startsWith("sit")
            || n.startsWith("ip6tnl") || n.startsWith("v4-") || n.startsWith("p2p");
    }

    private static boolean isWifiLike(String name) {
        if (name == null) return false;
        String n = name.toLowerCase(Locale.US);
        return n.startsWith("wlan") || n.startsWith("swlan") || n.startsWith("ap")
            || n.startsWith("eth") || n.startsWith("rndis") || n.startsWith("softap");
    }

    public static List<String> localAddresses() {
        List<String> wifi = new ArrayList<>();
        List<String> other = new ArrayList<>();
        try {
            Enumeration<NetworkInterface> ifs = NetworkInterface.getNetworkInterfaces();
            while (ifs != null && ifs.hasMoreElements()) {
                NetworkInterface nif = ifs.nextElement();
                if (nif == null || !nif.isUp() || nif.isLoopback()) continue;
                String ifName = nif.getName();
                if (isCellularOrVirtual(ifName)) continue;
                boolean preferred = isWifiLike(ifName);
                Enumeration<InetAddress> addrs = nif.getInetAddresses();
                while (addrs.hasMoreElements()) {
                    InetAddress addr = addrs.nextElement();
                    if (addr instanceof Inet4Address && !addr.isLoopbackAddress() && addr.isSiteLocalAddress()) {
                        String host = addr.getHostAddress();
                        List<String> target = preferred ? wifi : other;
                        if (host != null && !host.isEmpty() && !wifi.contains(host) && !other.contains(host)) {
                            target.add(host);
                        }
                    }
                }
            }
        } catch (Exception ignored) {}
        List<String> out = new ArrayList<>(wifi);
        out.addAll(other);
        return out;
    }

    public static JSONObject status(Context ctx) {
        if (ctx != null && (token == null || token.isEmpty())) ensureToken(ctx);
        JSONObject o = new JSONObject();
        try {
            o.put("running", running);
            o.put("port", port);
            o.put("token", token != null ? token : "");
            JSONArray addresses = new JSONArray();
            JSONArray urls = new JSONArray();
            for (String host : localAddresses()) {
                addresses.put(host);
                urls.put("http://" + host + ":" + port + "/?token=" + (token != null ? token : ""));
            }
            o.put("addresses", addresses);
            o.put("urls", urls);
            o.put("foreground", Xt5PcService.running);
            o.put("error", lastError != null ? lastError : JSONObject.NULL);
        } catch (Exception ignored) {}
        return o;
    }

    public static JSONObject start(Context ctx) {
        synchronized (LOCK) {
            Context app = ctx.getApplicationContext();
            ensureToken(app);
            if (running) return status(app);
            lastError = null;
            ServerSocket ss = null;
            int chosen = 0;
            for (int p = PORT_START; p <= PORT_END; p += 1) {
                try {
                    ServerSocket candidate = new ServerSocket();
                    candidate.setReuseAddress(true);
                    candidate.bind(new InetSocketAddress(p));
                    ss = candidate;
                    chosen = p;
                    break;
                } catch (Exception ignored) {}
            }
            if (ss == null) {
                lastError = "No se pudo abrir un puerto local";
                return status(app);
            }
            server = ss;
            port = chosen;
            running = true;
            acceptThread = new Thread(() -> acceptLoop(app), "xt5-pc-server");
            acceptThread.setDaemon(true);
            acceptThread.start();
            return status(app);
        }
    }

    public static JSONObject stop(Context ctx) {
        synchronized (LOCK) {
            running = false;
            try {
                if (server != null) server.close();
            } catch (Exception ignored) {}
            server = null;
            acceptThread = null;
            lastError = null;
            return status(ctx);
        }
    }

    private static void acceptLoop(Context ctx) {
        while (running) {
            try {
                ServerSocket current = server;
                if (current == null) break;
                Socket socket = current.accept();
                Thread t = new Thread(() -> handleClient(ctx, socket), "xt5-pc-client");
                t.setDaemon(true);
                t.start();
            } catch (Exception ex) {
                if (!running) break;
                try { Thread.sleep(120); } catch (InterruptedException ignored) {}
            }
        }
    }

    private static void handleClient(Context ctx, Socket socket) {
        try {
            socket.setSoTimeout(8000);
            socket.setTcpNoDelay(true);
            InputStream in = socket.getInputStream();
            ByteArrayOutputStream headBuf = new ByteArrayOutputStream();
            int matched = 0;
            int b;
            while ((b = in.read()) != -1) {
                headBuf.write(b);
                if ((matched == 0 && b == '\r') || (matched == 1 && b == '\n') || (matched == 2 && b == '\r') || (matched == 3 && b == '\n')) {
                    matched += 1;
                } else {
                    matched = b == '\r' ? 1 : 0;
                }
                if (matched == 4) break;
                if (headBuf.size() > 16384) {
                    send(socket, 400, "application/json", "{\"error\":\"headers too large\"}".getBytes(StandardCharsets.UTF_8));
                    return;
                }
            }
            if (headBuf.size() == 0) return;
            String head = new String(headBuf.toByteArray(), StandardCharsets.UTF_8);
            String[] lines = head.split("\r\n");
            if (lines.length == 0 || lines[0].isEmpty()) return;
            String requestLine = lines[0];
            String headerToken = "";
            boolean acceptGzip = false;
            int contentLength = 0;
            for (int i = 1; i < lines.length; i += 1) {
                String line = lines[i];
                int idx = line.indexOf(':');
                if (idx <= 0) continue;
                String key = line.substring(0, idx).trim();
                String value = line.substring(idx + 1).trim();
                if (key.equalsIgnoreCase("X-Xt5-Token")) headerToken = value;
                else if (key.equalsIgnoreCase("Accept-Encoding")) acceptGzip = value.toLowerCase(Locale.US).contains("gzip");
                else if (key.equalsIgnoreCase("Content-Length")) {
                    try { contentLength = Integer.parseInt(value); } catch (Exception ignored) {}
                }
            }
            String[] tokens = requestLine.split(" ");
            if (tokens.length < 2) { send(socket, 400, "application/json", "{\"error\":\"bad request\"}".getBytes(StandardCharsets.UTF_8)); return; }
            String method = tokens[0].toUpperCase(Locale.US);
            String target = tokens[1];
            if (!"GET".equals(method) && !"HEAD".equals(method) && !"POST".equals(method)
                && !"DELETE".equals(method) && !"OPTIONS".equals(method)) {
                send(socket, 405, "application/json", "{\"error\":\"method not allowed\"}".getBytes(StandardCharsets.UTF_8));
                return;
            }
            if (contentLength < 0 || contentLength > 65536) {
                send(socket, 400, "application/json", "{\"error\":\"body too large\"}".getBytes(StandardCharsets.UTF_8));
                return;
            }
            String body = "";
            if (contentLength > 0) {
                byte[] bodyBytes = new byte[contentLength];
                int off = 0;
                while (off < contentLength) {
                    int n = in.read(bodyBytes, off, contentLength - off);
                    if (n < 0) break;
                    off += n;
                }
                body = new String(bodyBytes, 0, off, StandardCharsets.UTF_8);
            }
            String path = target;
            String query = "";
            int q = target.indexOf('?');
            if (q >= 0) {
                path = target.substring(0, q);
                query = target.substring(q + 1);
            }
            if ("OPTIONS".equals(method)) {
                send(socket, 204, "text/plain; charset=utf-8", new byte[0]);
                return;
            }
            if (path.equals("/") || path.equals("/index.html")) {
                byte[] html = htmlBytes(ctx, false);
                byte[] gz = acceptGzip ? htmlBytes(ctx, true) : null;
                if (gz != null) send(socket, 200, "text/html; charset=utf-8", gz, true);
                else send(socket, 200, "text/html; charset=utf-8", html);
                return;
            }
            if (path.equals("/favicon.ico")) {
                send(socket, 204, "image/x-icon", new byte[0]);
                return;
            }
            if (path.startsWith("/api/")) {
                String provided = headerToken;
                String qtoken = queryParam(query, "token");
                if ((provided == null || provided.isEmpty()) && qtoken != null) provided = qtoken;
                if (provided == null || !provided.trim().equalsIgnoreCase(token)) {
                    send(socket, 401, "application/json; charset=utf-8", "{\"error\":\"unauthorized\"}".getBytes(StandardCharsets.UTF_8));
                    return;
                }
                handleApi(ctx, socket, method, path, body);
                return;
            }
            send(socket, 404, "text/plain; charset=utf-8", "Not found".getBytes(StandardCharsets.UTF_8));
        } catch (Exception ignored) {
        } finally {
            try { socket.close(); } catch (Exception ignored) {}
        }
    }

    private static void handleApi(Context ctx, Socket socket, String method, String path, String body) throws Exception {
        if ("HEAD".equals(method)) method = "GET";
        if (path.equals("/api/planned")) {
            if ("GET".equals(method)) {
                JSONObject o = new JSONObject();
                o.put("trips", Xt5PlannedTrips.load(ctx));
                send(socket, 200, "application/json; charset=utf-8", o.toString().getBytes(StandardCharsets.UTF_8));
                return;
            }
            if ("POST".equals(method)) {
                JSONObject parsed;
                try {
                    parsed = new JSONObject(body != null && !body.isEmpty() ? body : "{}");
                } catch (Exception ex) {
                    send(socket, 400, "application/json", "{\"error\":\"invalid json\"}".getBytes(StandardCharsets.UTF_8));
                    return;
                }
                JSONObject trip = Xt5PlannedTrips.add(ctx, parsed);
                if (trip == null) {
                    send(socket, 400, "application/json", "{\"error\":\"invalid trip\"}".getBytes(StandardCharsets.UTF_8));
                    return;
                }
                JSONObject o = new JSONObject();
                o.put("trip", trip);
                send(socket, 201, "application/json; charset=utf-8", o.toString().getBytes(StandardCharsets.UTF_8));
                return;
            }
            send(socket, 405, "application/json", "{\"error\":\"method not allowed\"}".getBytes(StandardCharsets.UTF_8));
            return;
        }
        if (path.startsWith("/api/planned/")) {
            if (!"DELETE".equals(method)) {
                send(socket, 405, "application/json", "{\"error\":\"method not allowed\"}".getBytes(StandardCharsets.UTF_8));
                return;
            }
            String id = path.substring("/api/planned/".length());
            if (!id.matches("[A-Za-z0-9_-]{1,64}")) {
                send(socket, 400, "application/json", "{\"error\":\"bad id\"}".getBytes(StandardCharsets.UTF_8));
                return;
            }
            boolean deleted = Xt5PlannedTrips.delete(ctx, id);
            if (!deleted) {
                send(socket, 404, "application/json", "{\"error\":\"not found\"}".getBytes(StandardCharsets.UTF_8));
                return;
            }
            JSONObject o = new JSONObject();
            o.put("deleted", true);
            o.put("trips", Xt5PlannedTrips.load(ctx));
            send(socket, 200, "application/json; charset=utf-8", o.toString().getBytes(StandardCharsets.UTF_8));
            return;
        }
        if (path.equals("/api/info")) {
            JSONObject o = new JSONObject();
            String version = "";
            try {
                PackageInfo info = ctx.getPackageManager().getPackageInfo(ctx.getPackageName(), 0);
                version = info.versionName != null ? info.versionName : "";
            } catch (Exception ignored) {}
            o.put("app", "xt5-control-phone");
            o.put("version", version);
            o.put("port", port);
            o.put("addresses", new JSONArray(localAddresses()));
            send(socket, 200, "application/json; charset=utf-8", o.toString().getBytes(StandardCharsets.UTF_8));
            return;
        }
        if (path.equals("/api/location")) {
            send(socket, 200, "application/json; charset=utf-8", phoneLocation(ctx).toString().getBytes(StandardCharsets.UTF_8));
            return;
        }
        if (path.equals("/api/status")) {
            JSONObject telemetry = Xt5Telemetry.snapshot();
            long liveAt = telemetry.optLong("updatedAt", 0);
            if (liveAt <= 0 || telemetry.optDouble("batteryPct", -1) < 0) {
                JSONObject saved = Xt5Telemetry.lastSnapshot(ctx);
                if (saved != null) telemetry = saved;
            }
            long lastSeenAt = telemetry.optLong("updatedAt", 0);
            String bleStatus = Xt5BleClient.get(ctx).getStatus();
            boolean fresh = "connected".equals(bleStatus) && liveAt > 0
                && System.currentTimeMillis() - liveAt < 12000;
            JSONObject o = new JSONObject();
            o.put("telemetry", telemetry);
            o.put("trip", Xt5TripService.liveSnapshot());
            o.put("bleConnected", fresh);
            o.put("bleStatus", bleStatus);
            o.put("lastSeenAt", lastSeenAt);
            o.put("now", System.currentTimeMillis());
            send(socket, 200, "application/json; charset=utf-8", o.toString().getBytes(StandardCharsets.UTF_8));
            return;
        }
        if (path.equals("/api/trips")) {
            JSONArray list = new JSONArray();
            File dir = new File(ctx.getFilesDir(), "trips");
            File[] files = dir.listFiles((d, name) -> name.startsWith("trip-") && name.endsWith(".json"));
            if (files != null) {
                java.util.Arrays.sort(files, (a, b) -> Long.compare(b.lastModified(), a.lastModified()));
                for (File f : files) {
                    String content = readText(f);
                    if (content == null) continue;
                    try {
                        JSONObject full = new JSONObject(content);
                        full.remove("track");
                        list.put(full);
                    } catch (Exception ignored) {}
                    if (list.length() >= 100) break;
                }
            }
            JSONObject o = new JSONObject();
            o.put("trips", list);
            send(socket, 200, "application/json; charset=utf-8", o.toString().getBytes(StandardCharsets.UTF_8));
            return;
        }
        if (path.startsWith("/api/trips/")) {
            String rest = path.substring("/api/trips/".length());
            if (!rest.matches("\\d+")) {
                send(socket, 400, "application/json", "{\"error\":\"bad id\"}".getBytes(StandardCharsets.UTF_8));
                return;
            }
            if ("DELETE".equals(method)) {
                boolean deleted = false;
                try {
                    deleted = Xt5NativePlugin.deleteNativeTrip(ctx, Long.parseLong(rest));
                } catch (Exception ignored) {}
                if (!deleted) {
                    send(socket, 404, "application/json", "{\"error\":\"not found\"}".getBytes(StandardCharsets.UTF_8));
                    return;
                }
                send(socket, 200, "application/json; charset=utf-8", "{\"deleted\":true}".getBytes(StandardCharsets.UTF_8));
                return;
            }
            File f = new File(new File(ctx.getFilesDir(), "trips"), "trip-" + rest + ".json");
            if (!f.exists()) {
                send(socket, 404, "application/json", "{\"error\":\"not found\"}".getBytes(StandardCharsets.UTF_8));
                return;
            }
            String content = readText(f);
            if (content == null) {
                send(socket, 500, "application/json", "{\"error\":\"read failed\"}".getBytes(StandardCharsets.UTF_8));
                return;
            }
            JSONObject o = new JSONObject();
            o.put("trip", new JSONObject(content));
            send(socket, 200, "application/json; charset=utf-8", o.toString().getBytes(StandardCharsets.UTF_8));
            return;
        }
        send(socket, 404, "application/json", "{\"error\":\"not found\"}".getBytes(StandardCharsets.UTF_8));
    }

    /** Ultima ubicacion conocida del telefono (GPS/red) o, si falta, ultimo punto del viaje mas reciente. */
    private static JSONObject phoneLocation(Context ctx) {
        JSONObject o = new JSONObject();
        try {
            Location best = null;
            LocationManager lm = (LocationManager) ctx.getSystemService(Context.LOCATION_SERVICE);
            if (lm != null) {
                try {
                    for (String provider : lm.getProviders(true)) {
                        try {
                            Location loc = lm.getLastKnownLocation(provider);
                            if (loc != null && (best == null || loc.getTime() > best.getTime())) best = loc;
                        } catch (Exception ignored) {}
                    }
                } catch (Exception ignored) {}
            }
            if (best != null) {
                o.put("lat", best.getLatitude());
                o.put("lon", best.getLongitude());
                o.put("accuracy", best.getAccuracy());
                o.put("at", best.getTime());
                o.put("source", "phone");
                return o;
            }
            // Respaldo: ultimo punto GPS valido del viaje guardado mas reciente.
            File dir = new File(ctx.getFilesDir(), "trips");
            File[] files = dir.listFiles((d, name) -> name.startsWith("trip-") && name.endsWith(".json"));
            if (files != null) {
                java.util.Arrays.sort(files, (a, b) -> Long.compare(b.lastModified(), a.lastModified()));
                for (int i = 0; i < files.length && i < 5; i += 1) {
                    String content = readText(files[i]);
                    if (content == null) continue;
                    try {
                        JSONObject trip = new JSONObject(content);
                        JSONArray track = trip.optJSONArray("track");
                        if (track == null) continue;
                        for (int j = track.length() - 1; j >= 0; j -= 1) {
                            JSONObject p = track.optJSONObject(j);
                            if (p == null) continue;
                            double lat = p.optDouble("lat", Double.NaN);
                            double lon = p.optDouble("lon", Double.NaN);
                            if (!Double.isNaN(lat) && !Double.isNaN(lon)) {
                                o.put("lat", lat);
                                o.put("lon", lon);
                                o.put("accuracy", JSONObject.NULL);
                                o.put("at", trip.optLong("endedAt", 0L));
                                o.put("source", "last-trip");
                                return o;
                            }
                        }
                    } catch (Exception ignored) {}
                }
            }
            o.put("lat", JSONObject.NULL);
            o.put("lon", JSONObject.NULL);
        } catch (Exception ignored) {}
        return o;
    }

    private static String queryParam(String query, String key) {
        if (query == null || query.isEmpty()) return null;
        for (String pair : query.split("&")) {
            int eq = pair.indexOf('=');
            String k = eq >= 0 ? pair.substring(0, eq) : pair;
            if (k.equalsIgnoreCase(key)) {
                String v = eq >= 0 ? pair.substring(eq + 1) : "";
                try { return java.net.URLDecoder.decode(v, "UTF-8"); } catch (Exception ignored) { return v; }
            }
        }
        return null;
    }

    private static synchronized byte[] htmlBytes(Context ctx, boolean gzip) {
        if (cachedHtml == null) cachedHtml = readRaw(ctx, R.raw.pc_mode);
        if (!gzip) return cachedHtml;
        if (cachedHtmlGzip == null) {
            try {
                java.io.ByteArrayOutputStream out = new java.io.ByteArrayOutputStream();
                try (java.util.zip.GZIPOutputStream gz = new java.util.zip.GZIPOutputStream(out)) {
                    gz.write(cachedHtml);
                }
                cachedHtmlGzip = out.toByteArray();
            } catch (Exception ex) {
                return null;
            }
        }
        return cachedHtmlGzip;
    }

    private static byte[] readRaw(Context ctx, int resId) {
        try (InputStream in = ctx.getResources().openRawResource(resId)) {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buf = new byte[8192];
            int n;
            while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
            return out.toByteArray();
        } catch (Exception ex) {
            return "<!doctype html><meta charset='utf-8'><body style='background:#0B0C0E;color:#F4EFE6;font-family:sans-serif;padding:24px'><h1>XT5 Control</h1><p>No se pudo cargar el panel.</p></body>".getBytes(StandardCharsets.UTF_8);
        }
    }

    private static String readText(File file) {
        try (BufferedReader reader = new BufferedReader(new InputStreamReader(new FileInputStream(file), StandardCharsets.UTF_8))) {
            StringBuilder sb = new StringBuilder();
            String line;
            while ((line = reader.readLine()) != null) sb.append(line);
            return sb.toString();
        } catch (Exception ex) {
            return null;
        }
    }

    private static void send(Socket socket, int status, String contentType, byte[] body) {
        send(socket, status, contentType, body, false);
    }

    private static void send(Socket socket, int status, String contentType, byte[] body, boolean gzip) {
        try {
            OutputStream out = socket.getOutputStream();
            String reason;
            switch (status) {
                case 200: reason = "OK"; break;
                case 201: reason = "Created"; break;
                case 204: reason = "No Content"; break;
                case 400: reason = "Bad Request"; break;
                case 401: reason = "Unauthorized"; break;
                case 404: reason = "Not Found"; break;
                case 405: reason = "Method Not Allowed"; break;
                case 500: reason = "Internal Server Error"; break;
                default: reason = "OK"; break;
            }
            StringBuilder head = new StringBuilder();
            head.append("HTTP/1.1 ").append(status).append(" ").append(reason).append("\r\n");
            head.append("Content-Type: ").append(contentType).append("\r\n");
            head.append("Content-Length: ").append(body != null ? body.length : 0).append("\r\n");
            head.append("Cache-Control: no-store\r\n");
            if (gzip) head.append("Content-Encoding: gzip\r\nVary: Accept-Encoding\r\n");
            head.append("X-Content-Type-Options: nosniff\r\n");
            head.append("Access-Control-Allow-Origin: *\r\n");
            head.append("Access-Control-Allow-Methods: GET, POST, DELETE, OPTIONS\r\n");
            head.append("Access-Control-Allow-Headers: Content-Type, X-Xt5-Token\r\n");
            head.append("Connection: close\r\n\r\n");
            out.write(head.toString().getBytes(StandardCharsets.UTF_8));
            if (body != null && body.length > 0) out.write(body);
            out.flush();
        } catch (Exception ignored) {}
    }
}
