package com.sansebatech.xt5control;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.PriorityQueue;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * Motor de ruteo offline nativo (Java puro) para el grafo vial descargado como pack de ciudad.
 * Replica el comportamiento del ruteo offline de la app: snap sobre la cuadra, A* con costos por
 * preferencia y respeto de sentidos únicos. Corre dentro del servicio en primer plano para
 * recalcular durante un viaje aunque la pantalla esté apagada y sin internet.
 */
public class Xt5OfflineRouter {
    public static class Point {
        public final double lon;
        public final double lat;

        public Point(double lon, double lat) {
            this.lon = lon;
            this.lat = lat;
        }
    }

    public static class Stop {
        public final String name;
        public final String kind;
        public final double lat;
        public final double lon;

        public Stop(String name, String kind, double lat, double lon) {
            this.name = name != null ? name : "";
            this.kind = "end".equals(kind) ? "end" : "stop";
            this.lat = lat;
            this.lon = lon;
        }
    }

    public static class StopAt {
        public final String name;
        public final String kind;
        public final double lat;
        public final double lon;
        public final double atM;

        StopAt(String name, String kind, double lat, double lon, double atM) {
            this.name = name;
            this.kind = kind;
            this.lat = lat;
            this.lon = lon;
            this.atM = atM;
        }
    }

    public static class TurnCue {
        public final double atM;
        public final String dir;
        public final String name;

        TurnCue(double atM, String dir, String name) {
            this.atM = atM;
            this.dir = dir;
            this.name = name != null ? name : "";
        }
    }

    public static class RouteResult {
        public double distanceM;
        public final List<double[]> geometry = new ArrayList<>(); // [lon, lat]
        public final List<StopAt> stops = new ArrayList<>();
        public final List<TurnCue> cues = new ArrayList<>();
    }

    public static class RouteException extends Exception {
        public final String code;

        public RouteException(String code, String message) {
            super(message);
            this.code = code;
        }
    }

    private static class Edge {
        int a;
        int b;
        double distM;
        String road = "";
        String name = "";
        String surface = "";
        int oneway; // -1: solo b->a, 0: ambos, 1: solo a->b
        boolean bike;
        double[] lon;
        double[] lat;
        double[] cum;
    }

    private static class Arc {
        int to;
        int edgeIdx;
        int dir; // 1 recorre a->b (along creciente), -1 recorre b->a
        double len;
        double[] geomLon; // solo para arcos parciales (snap)
        double[] geomLat;
    }

    private static class Snap {
        int edgeIdx;
        double lon;
        double lat;
        double alongM;
        double residualM;
        int segIndex;
    }

    private static class QueueItem implements Comparable<QueueItem> {
        int id;
        double cost;

        QueueItem(int id, double cost) {
            this.id = id;
            this.cost = cost;
        }

        @Override
        public int compareTo(QueueItem other) {
            return Double.compare(this.cost, other.cost);
        }
    }

    private final double[] nodeLon;
    private final double[] nodeLat;
    private final Edge[] edges;
    private final List<List<Arc>> adj;
    private final double[] bbox = new double[] { Double.NaN, Double.NaN, Double.NaN, Double.NaN };

    private static int normalizedRoadIndex(String[] roads) {
        return -1;
    }

    public static Xt5OfflineRouter fromJson(String json) throws JSONException {
        JSONObject root = new JSONObject(json);
        JSONArray roadsArr = root.optJSONArray("roads");
        JSONArray namesArr = root.optJSONArray("names");
        JSONArray surfacesArr = root.optJSONArray("surfaces");
        String[] roads = new String[roadsArr != null ? roadsArr.length() : 0];
        String[] names = new String[namesArr != null ? namesArr.length() : 0];
        String[] surfaces = new String[surfacesArr != null ? surfacesArr.length() : 0];
        for (int i = 0; i < roads.length; i += 1) roads[i] = roadsArr.optString(i, "");
        for (int i = 0; i < names.length; i += 1) names[i] = namesArr.optString(i, "");
        for (int i = 0; i < surfaces.length; i += 1) surfaces[i] = surfacesArr.optString(i, "");

        JSONArray nodesArr = root.optJSONArray("nodes");
        if (nodesArr == null) throw new JSONException("Grafo sin nodos");
        double[] lat = new double[nodesArr.length()];
        double[] lon = new double[nodesArr.length()];
        for (int i = 0; i < nodesArr.length(); i += 1) {
            JSONArray node = nodesArr.optJSONArray(i);
            if (node == null || node.length() < 3) continue;
            lat[i] = node.optDouble(1, 0);
            lon[i] = node.optDouble(2, 0);
        }

        JSONArray edgesArr = root.optJSONArray("edges");
        List<Edge> edgeList = new ArrayList<>();
        if (edgesArr != null) {
            for (int i = 0; i < edgesArr.length(); i += 1) {
                JSONArray raw = edgesArr.optJSONArray(i);
                if (raw == null || raw.length() < 8) continue;
                int a = raw.optInt(0, -1);
                int b = raw.optInt(1, -1);
                if (a < 0 || b < 0 || a >= lon.length || b >= lon.length || a == b) continue;
                JSONArray inner = raw.optJSONArray(8);
                int innerPairs = inner != null ? inner.length() / 2 : 0;
                int count = 2 + innerPairs;
                double[] elon = new double[count];
                double[] elat = new double[count];
                elon[0] = lon[a];
                elat[0] = lat[a];
                for (int k = 0; k < innerPairs; k += 1) {
                    elon[k + 1] = inner.optDouble(k * 2, 0);
                    elat[k + 1] = inner.optDouble(k * 2 + 1, 0);
                }
                elon[count - 1] = lon[b];
                elat[count - 1] = lat[b];
                double[] cum = new double[count];
                for (int k = 1; k < count; k += 1) {
                    cum[k] = cum[k - 1] + haversineM(elon[k - 1], elat[k - 1], elon[k], elat[k]);
                }
                if (!(cum[count - 1] > 0.05)) continue;
                Edge edge = new Edge();
                edge.a = a;
                edge.b = b;
                edge.distM = cum[count - 1];
                edge.road = roads.length > 0 ? roads[Math.max(0, Math.min(roads.length - 1, raw.optInt(3, 0)))] : "";
                edge.name = names.length > 0 ? names[Math.max(0, Math.min(names.length - 1, raw.optInt(4, 0)))] : "";
                edge.surface = surfaces.length > 0 ? surfaces[Math.max(0, Math.min(surfaces.length - 1, raw.optInt(5, 0)))] : "";
                int ow = raw.optInt(6, 0);
                edge.oneway = ow == 1 ? 1 : (ow == -1 ? -1 : 0);
                edge.bike = raw.optInt(7, 0) != 0;
                edge.lon = elon;
                edge.lat = elat;
                edge.cum = cum;
                edgeList.add(edge);
            }
        }
        return new Xt5OfflineRouter(lon, lat, edgeList.toArray(new Edge[0]));
    }

    private Xt5OfflineRouter(double[] lon, double[] lat, Edge[] edges) {
        this.nodeLon = lon;
        this.nodeLat = lat;
        this.edges = edges;
        this.adj = new ArrayList<>(lon.length);
        for (int i = 0; i < lon.length; i += 1) adj.add(new ArrayList<Arc>());
        for (int i = 0; i < edges.length; i += 1) {
            Edge e = edges[i];
            if (e.oneway != -1) {
                Arc arc = new Arc();
                arc.to = e.b;
                arc.edgeIdx = i;
                arc.dir = 1;
                arc.len = e.distM;
                adj.get(e.a).add(arc);
            }
            if (e.oneway != 1) {
                Arc arc = new Arc();
                arc.to = e.a;
                arc.edgeIdx = i;
                arc.dir = -1;
                arc.len = e.distM;
                adj.get(e.b).add(arc);
            }
        }
    }

    public int nodeCount() {
        return nodeLon.length;
    }

    public int edgeCount() {
        return edges.length;
    }

    // ------------------------------------------------------------ Geometría

    static double haversineM(double lon1, double lat1, double lon2, double lat2) {
        double r = 6371000.0;
        double dLat = Math.toRadians(lat2 - lat1);
        double dLon = Math.toRadians(lon2 - lon1);
        double a = Math.sin(dLat / 2) * Math.sin(dLat / 2)
            + Math.cos(Math.toRadians(lat1)) * Math.cos(Math.toRadians(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
        return 2 * r * Math.asin(Math.min(1, Math.sqrt(a)));
    }

    private static double edgeFactor(Edge edge, String preference) {
        String road = edge.road == null ? "" : edge.road.toLowerCase();
        if (road.endsWith("_link")) road = road.substring(0, road.length() - 5);
        String pref = preference != null ? preference : "balanced";
        double factor;
        switch (pref) {
            case "fast":
                switch (road) {
                    case "cycleway": factor = 0.95; break;
                    case "residential": factor = 0.92; break;
                    case "tertiary": factor = 0.88; break;
                    case "secondary": factor = 0.86; break;
                    case "primary": factor = 0.90; break;
                    case "service": factor = 1.24; break;
                    case "footway": factor = 1.55; break;
                    case "pedestrian": factor = 1.7; break;
                    case "path": factor = 1.25; break;
                    case "track": factor = 1.35; break;
                    case "unclassified": factor = 0.94; break;
                    default: factor = 1.05;
                }
                break;
            case "safe":
                switch (road) {
                    case "cycleway": factor = 0.55; break;
                    case "residential": factor = 0.88; break;
                    case "living_street": factor = 0.85; break;
                    case "footway": factor = 0.74; break;
                    case "path": factor = 0.80; break;
                    case "pedestrian": factor = 0.88; break;
                    case "tertiary": factor = 1.36; break;
                    case "secondary": factor = 1.9; break;
                    case "primary": factor = 2.8; break;
                    default: factor = 1.25;
                }
                break;
            case "eco":
                switch (road) {
                    case "cycleway": factor = 0.85; break;
                    case "residential": factor = 0.95; break;
                    case "tertiary": factor = 1.04; break;
                    case "secondary": factor = 1.08; break;
                    case "primary": factor = 1.24; break;
                    case "service": factor = 1.18; break;
                    case "footway": factor = 1.24; break;
                    case "path": factor = 1.08; break;
                    case "track": factor = 1.36; break;
                    default: factor = 1.12;
                }
                break;
            default:
                switch (road) {
                    case "cycleway": factor = 0.78; break;
                    case "living_street": factor = 0.94; break;
                    case "residential": factor = 1.0; break;
                    case "tertiary": factor = 1.02; break;
                    case "secondary": factor = 1.12; break;
                    case "primary": factor = 1.36; break;
                    case "service": factor = 1.16; break;
                    case "track": factor = 1.2; break;
                    case "footway": factor = 1.12; break;
                    case "path": factor = 1.0; break;
                    default: factor = 1.15;
                }
        }
        if (edge.bike && ("primary".equals(road) || "secondary".equals(road) || "tertiary".equals(road))) {
            factor *= ("fast".equals(pref) || "eco".equals(pref)) ? 0.9 : 0.72;
        } else if (edge.bike && "residential".equals(road)) {
            factor *= 0.9;
        }
        String surface = edge.surface == null ? "" : edge.surface.toLowerCase();
        if (!surface.isEmpty()) {
            if ("cobblestone".equals(surface) || "sett".equals(surface) || surface.startsWith("cobblestone:")) factor *= 1.28;
            else if ("unpaved".equals(surface) || "compacted".equals(surface) || "fine_gravel".equals(surface) || "gravel".equals(surface)) factor *= 1.55;
            else if ("dirt".equals(surface) || "earth".equals(surface) || "ground".equals(surface) || "grass".equals(surface) || "sand".equals(surface)) factor *= 2.1;
            else if ("paving_stones".equals(surface) || "paved".equals(surface)) factor *= 1.06;
            else if ("concrete".equals(surface)) factor *= 1.02;
        }
        return Math.max(0.3, factor);
    }

    private Snap snap(double lon, double lat) throws RouteException {
        double cosLat = Math.cos(Math.toRadians(lat));
        double kx = 111320.0 * cosLat;
        double ky = 110540.0;
        double snapLonBest = Double.NaN, snapLatBest = Double.NaN, alongBest = 0, residualBest = 1e18;
        int edgeBest = -1, segBest = 0;
        for (int ei = 0; ei < edges.length; ei += 1) {
            Edge e = edges[ei];
            for (int i = 0; i + 1 < e.lon.length; i += 1) {
                double ax = (e.lon[i] - lon) * kx;
                double ay = (e.lat[i] - lat) * ky;
                double bx = (e.lon[i + 1] - lon) * kx;
                double by = (e.lat[i + 1] - lat) * ky;
                double dx = bx - ax;
                double dy = by - ay;
                double len2 = dx * dx + dy * dy;
                double t = len2 > 0 ? -(ax * dx + ay * dy) / len2 : 0;
                if (t < 0) t = 0;
                if (t > 1) t = 1;
                double px = ax + dx * t;
                double py = ay + dy * t;
                double residual = Math.hypot(px, py);
                if (residual < residualBest) {
                    residualBest = residual;
                    edgeBest = ei;
                    segBest = i;
                    snapLonBest = e.lon[i] + (e.lon[i + 1] - e.lon[i]) * t;
                    snapLatBest = e.lat[i] + (e.lat[i + 1] - e.lat[i]) * t;
                    alongBest = e.cum[i] + (e.cum[i + 1] - e.cum[i]) * t;
                }
            }
        }
        if (edgeBest < 0) throw new RouteException("offline_coverage", "El pack no tiene calles cerca de ese punto.");
        if (residualBest > 800) {
            throw new RouteException("offline_coverage", "Fuera de cobertura del pack offline (más de 800 m de la calle más cercana).");
        }
        Snap s = new Snap();
        s.edgeIdx = edgeBest;
        s.lon = snapLonBest;
        s.lat = snapLatBest;
        s.alongM = alongBest;
        s.residualM = residualBest;
        s.segIndex = segBest;
        return s;
    }

    private static void addGeom(List<double[]> geometry, double lon, double lat) {
        if (!geometry.isEmpty()) {
            double[] last = geometry.get(geometry.size() - 1);
            if (Math.abs(last[0] - lon) < 1e-9 && Math.abs(last[1] - lat) < 1e-9) return;
        }
        geometry.add(new double[] { lon, lat });
    }

    private double[] edgeSlice(Edge e, double fromAlong, double toAlong, boolean forward) {
        // Devuelve [lon0,lat0,lon1,lat1,...] desde fromAlong hasta toAlong en el sentido indicado.
        List<Double> out = new ArrayList<>();
        out.add(pointAt(e, fromAlong)[0]);
        out.add(pointAt(e, fromAlong)[1]);
        if (forward) {
            for (int i = 0; i < e.lon.length; i += 1) {
                if (e.cum[i] > fromAlong + 1e-6 && e.cum[i] < toAlong - 1e-6) {
                    out.add(e.lon[i]);
                    out.add(e.lat[i]);
                }
            }
        } else {
            for (int i = e.lon.length - 1; i >= 0; i -= 1) {
                if (e.cum[i] < fromAlong - 1e-6 && e.cum[i] > toAlong + 1e-6) {
                    out.add(e.lon[i]);
                    out.add(e.lat[i]);
                }
            }
        }
        double[] dest = pointAt(e, toAlong);
        out.add(dest[0]);
        out.add(dest[1]);
        double[] flat = new double[out.size()];
        for (int i = 0; i < flat.length; i += 1) flat[i] = out.get(i);
        return flat;
    }

    private double[] pointAt(Edge e, double alongM) {
        if (alongM <= 0) return new double[] { e.lon[0], e.lat[0] };
        if (alongM >= e.distM) return new double[] { e.lon[e.lon.length - 1], e.lat[e.lat.length - 1] };
        for (int i = 0; i + 1 < e.lon.length; i += 1) {
            if (alongM >= e.cum[i] && alongM <= e.cum[i + 1]) {
                double segLen = e.cum[i + 1] - e.cum[i];
                double t = segLen > 0 ? (alongM - e.cum[i]) / segLen : 0;
                return new double[] { e.lon[i] + (e.lon[i + 1] - e.lon[i]) * t, e.lat[i] + (e.lat[i + 1] - e.lat[i]) * t };
            }
        }
        return new double[] { e.lon[e.lon.length - 1], e.lat[e.lat.length - 1] };
    }

    private double[] pointOnSnap(Snap snap) {
        Edge e = edges[snap.edgeIdx];
        double[] a = pointAt(e, snap.alongM);
        if (Math.abs(a[0] - snap.lon) < 1e-7 && Math.abs(a[1] - snap.lat) < 1e-7) return a;
        return new double[] { snap.lon, snap.lat };
    }

    private Arc partialArc(int to, int edgeIdx, int dir, double fromAlong, double toAlong, Snap snap) {
        Edge e = edges[edgeIdx];
        Arc arc = new Arc();
        arc.to = to;
        arc.edgeIdx = edgeIdx;
        arc.dir = dir;
        arc.len = Math.abs(toAlong - fromAlong);
        boolean forward = dir == 1;
        double[] mid = edgeSlice(e, fromAlong, toAlong, forward);
        // Reemplazamos los extremos por el punto exacto del snap cuando corresponde.
        arc.geomLon = new double[mid.length / 2];
        arc.geomLat = new double[mid.length / 2];
        for (int i = 0; i < arc.geomLon.length; i += 1) {
            arc.geomLon[i] = mid[i * 2];
            arc.geomLat[i] = mid[i * 2 + 1];
        }
        if (snap != null) {
            double[] p = pointOnSnap(snap);
            if (forward) {
                if (Math.abs(toAlong - snap.alongM) < 1e-3) {
                    arc.geomLon[arc.geomLon.length - 1] = p[0];
                    arc.geomLat[arc.geomLat.length - 1] = p[1];
                } else if (Math.abs(fromAlong - snap.alongM) < 1e-3) {
                    arc.geomLon[0] = p[0];
                    arc.geomLat[0] = p[1];
                }
            } else {
                if (Math.abs(toAlong - snap.alongM) < 1e-3) {
                    arc.geomLon[arc.geomLon.length - 1] = p[0];
                    arc.geomLat[arc.geomLat.length - 1] = p[1];
                } else if (Math.abs(fromAlong - snap.alongM) < 1e-3) {
                    arc.geomLon[0] = p[0];
                    arc.geomLat[0] = p[1];
                }
            }
        }
        return arc;
    }

    // ------------------------------------------------------------ A*

    private List<Arc> routeArcs(Snap start, Snap end, String preference) throws RouteException {
        int n = nodeLon.length;
        Edge se = edges[start.edgeIdx];
        Edge ee = edges[end.edgeIdx];

        // Caso directo: ambos puntos sobre la misma cuadra en sentido permitido.
        if (start.edgeIdx == end.edgeIdx) {
            double delta = end.alongM - start.alongM;
            if (Math.abs(delta) <= 0.05) return new ArrayList<>();
            if (delta > 0 && se.oneway != -1) {
                Arc arc = partialArc(n + 1, start.edgeIdx, 1, start.alongM, end.alongM, null);
                List<Arc> single = new ArrayList<>();
                single.add(arc);
                return single;
            }
            if (delta < 0 && se.oneway != 1) {
                Arc arc = partialArc(n + 1, start.edgeIdx, -1, start.alongM, end.alongM, null);
                List<Arc> single = new ArrayList<>();
                single.add(arc);
                return single;
            }
        }

        int vStart = n;
        int vEnd = n + 1;
        int total = n + 2;
        double[] dist = new double[total];
        Arrays.fill(dist, Double.POSITIVE_INFINITY);
        int[] parentNode = new int[total];
        Arrays.fill(parentNode, -1);
        Arc[] parentArc = new Arc[total];
        PriorityQueue<QueueItem> open = new PriorityQueue<>();
        double[] endPoint = pointOnSnap(end);

        List<Arc> startArcs = new ArrayList<>();
        double startRemaining = se.distM - start.alongM;
        if (startRemaining > 0.05 && se.oneway != -1) {
            if (startRemaining < se.distM - 0.05) {
                startArcs.add(partialArc(se.b, start.edgeIdx, 1, start.alongM, se.distM, start));
            } else {
                Arc full = new Arc();
                full.to = se.b;
                full.edgeIdx = start.edgeIdx;
                full.dir = 1;
                full.len = se.distM;
                startArcs.add(full);
            }
        }
        if (start.alongM > 0.05 && se.oneway != 1) {
            if (start.alongM < se.distM - 0.05) {
                startArcs.add(partialArc(se.a, start.edgeIdx, -1, start.alongM, 0, start));
            } else {
                Arc full = new Arc();
                full.to = se.a;
                full.edgeIdx = start.edgeIdx;
                full.dir = -1;
                full.len = se.distM;
                startArcs.add(full);
            }
        }
        if (start.alongM <= 0.05 && se.oneway != 1) {
            Arc zero = new Arc();
            zero.to = se.a;
            zero.edgeIdx = start.edgeIdx;
            zero.dir = -1;
            zero.len = 0;
            startArcs.add(zero);
        }
        if (startRemaining <= 0.05 && se.oneway != -1) {
            Arc zero = new Arc();
            zero.to = se.b;
            zero.edgeIdx = start.edgeIdx;
            zero.dir = 1;
            zero.len = 0;
            startArcs.add(zero);
        }

        List<Arc> endArcs = new ArrayList<>();
        double endRemaining = ee.distM - end.alongM;
        if (end.alongM > 0.05 && ee.oneway != -1) {
            endArcs.add(partialArc(vEnd, end.edgeIdx, 1, 0, end.alongM, end));
        } else if (ee.oneway != -1) {
            Arc zero = new Arc();
            zero.to = vEnd;
            zero.edgeIdx = end.edgeIdx;
            zero.dir = 1;
            zero.len = 0;
            endArcs.add(zero);
        }
        if (endRemaining > 0.05 && ee.oneway != 1) {
            endArcs.add(partialArc(vEnd, end.edgeIdx, -1, ee.distM, end.alongM, end));
        } else if (ee.oneway != 1) {
            Arc zero = new Arc();
            zero.to = vEnd;
            zero.edgeIdx = end.edgeIdx;
            zero.dir = -1;
            zero.len = 0;
            endArcs.add(zero);
        }

        dist[vStart] = 0;
        open.add(new QueueItem(vStart, 0));
        boolean found = false;
        while (!open.isEmpty()) {
            QueueItem item = open.poll();
            int current = item.id;
            if (current == vEnd) {
                found = true;
                break;
            }
            if (item.cost > dist[current] + 1e-6 + heuristicAt(current, n, endPoint) && current != vStart) {
                // Stale entry check (conservador).
            }
            double base = dist[current];
            if (current == vStart) {
                relaxArcs(open, dist, parentNode, parentArc, current, base, startArcs, preference);
                continue;
            }
            if (current >= n) continue;
            for (Arc arc : adj.get(current)) {
                // Los arcos hacia vEnd se manejan abajo; los normales ya están en adj.
                double nd = base + arc.len * edgeFactor(edges[arc.edgeIdx], preference);
                if (nd < dist[arc.to] - 1e-6) {
                    dist[arc.to] = nd;
                    parentNode[arc.to] = current;
                    parentArc[arc.to] = arc;
                    open.add(new QueueItem(arc.to, nd + heuristicAt(arc.to, n, endPoint)));
                }
            }
            for (Arc arc : endArcs) {
                int from = arc.dir == 1 ? ee.a : ee.b;
                if (from == current) {
                    double nd = base + arc.len * edgeFactor(edges[arc.edgeIdx], preference);
                    if (nd < dist[vEnd] - 1e-6) {
                        dist[vEnd] = nd;
                        parentNode[vEnd] = current;
                        parentArc[vEnd] = arc;
                        open.add(new QueueItem(vEnd, nd));
                    }
                }
            }
        }
        if (!found) {
            throw new RouteException("offline_no_route", "No hay un camino transitable en el pack offline para ese tramo.");
        }
        List<Arc> arcs = new ArrayList<>();
        int cursor = vEnd;
        int guard = 0;
        while (cursor != vStart && guard < 200000) {
            Arc arc = parentArc[cursor];
            if (arc == null) throw new RouteException("offline_no_route", "Camino inválido en el grafo offline.");
            arcs.add(arc);
            cursor = parentNode[cursor];
            guard += 1;
        }
        java.util.Collections.reverse(arcs);
        return arcs;
    }

    private double heuristicAt(int id, int n, double[] endPoint) {
        if (id >= n) return 0;
        return haversineM(nodeLon[id], nodeLat[id], endPoint[0], endPoint[1]) * 0.3;
    }

    private void relaxArcs(
        PriorityQueue<QueueItem> open,
        double[] dist,
        int[] parentNode,
        Arc[] parentArc,
        int current,
        double base,
        List<Arc> arcs,
        String preference
    ) {
        for (Arc arc : arcs) {
            double nd = base + arc.len * edgeFactor(edges[arc.edgeIdx], preference);
            if (nd < dist[arc.to] - 1e-6) {
                dist[arc.to] = nd;
                parentNode[arc.to] = current;
                parentArc[arc.to] = arc;
                open.add(new QueueItem(arc.to, nd));
            }
        }
    }

    // ------------------------------------------------------------ Armado de ruta

    private static class GeomRun {
        double startM;
        double endM;
        String name;
    }

    private static void appendArcGeometry(List<double[]> out, List<GeomRun> runs, Edge[] edges, Arc arc, double baseM) {
        Edge e = edges[arc.edgeIdx];
        List<double[]> pts = new ArrayList<>();
        if (arc.geomLon != null) {
            for (int i = 0; i < arc.geomLon.length; i += 1) {
                pts.add(new double[] { arc.geomLon[i], arc.geomLat[i] });
            }
        } else if (arc.dir == 1) {
            for (int i = 0; i < e.lon.length; i += 1) pts.add(new double[] { e.lon[i], e.lat[i] });
        } else {
            for (int i = e.lon.length - 1; i >= 0; i -= 1) pts.add(new double[] { e.lon[i], e.lat[i] });
        }
        if (pts.isEmpty()) return;
        GeomRun run = new GeomRun();
        run.startM = baseM;
        run.endM = baseM + arc.len;
        run.name = e.name != null ? e.name.trim() : "";
        runs.add(run);
        for (double[] p : pts) addGeom(out, p[0], p[1]);
    }

    static double bearing(double lon1, double lat1, double lon2, double lat2) {
        double latMid = Math.toRadians((lat1 + lat2) / 2);
        return Math.atan2(lat2 - lat1, (lon2 - lon1) * Math.cos(latMid));
    }

    private static double normAngle(double a) {
        while (a > Math.PI) a -= 2 * Math.PI;
        while (a < -Math.PI) a += 2 * Math.PI;
        return a;
    }

    private static String streetAt(List<GeomRun> runs, double distM) {
        for (GeomRun run : runs) {
            if (distM >= run.startM - 1 && distM <= run.endM + 1 && !run.name.isEmpty()) return run.name;
        }
        for (int i = runs.size() - 1; i >= 0; i -= 1) {
            if (runs.get(i).startM <= distM + 1) {
                for (int j = i; j < runs.size(); j += 1) {
                    if (!runs.get(j).name.isEmpty()) return runs.get(j).name;
                }
            }
        }
        return "";
    }

    private static List<TurnCue> cuesFromGeometry(List<double[]> geometry, List<GeomRun> runs, double offsetM) {
        List<TurnCue> cues = new ArrayList<>();
        if (geometry.size() < 3) return cues;
        double cumulative = 0;
        double lastCue = -999;
        for (int i = 1; i < geometry.size() - 1; i += 1) {
            double[] a = geometry.get(i - 1);
            double[] b = geometry.get(i);
            double[] c = geometry.get(i + 1);
            cumulative += haversineM(a[0], a[1], b[0], b[1]);
            double b1 = bearing(a[0], a[1], b[0], b[1]);
            double b2 = bearing(b[0], b[1], c[0], c[1]);
            double delta = normAngle(b2 - b1);
            if (Math.abs(delta) > 0.62 && cumulative - lastCue > 25) {
                String dir = delta > 0 ? "L" : "R";
                String name = streetAt(runs, cumulative + 1);
                cues.add(new TurnCue(Math.round((offsetM + cumulative) * 10) / 10.0, dir, name));
                lastCue = cumulative;
                if (cues.size() >= 120) break;
            }
        }
        return cues;
    }

    private RouteResult routeLeg(Point from, Point to, String preference) throws RouteException {
        Snap start = snap(from.lon, from.lat);
        Snap end = snap(to.lon, to.lat);
        List<Arc> arcs = routeArcs(start, end, preference);
        RouteResult result = new RouteResult();
        List<GeomRun> runs = new ArrayList<>();
        double dist = 0;
        if (arcs.isEmpty()) {
            double[] p = pointOnSnap(start);
            addGeom(result.geometry, p[0], p[1]);
            double[] q = pointOnSnap(end);
            addGeom(result.geometry, q[0], q[1]);
            GeomRun run = new GeomRun();
            run.startM = 0;
            run.endM = haversineM(p[0], p[1], q[0], q[1]);
            run.name = edges[start.edgeIdx].name;
            runs.add(run);
            result.distanceM = run.endM;
            return result;
        }
        for (Arc arc : arcs) {
            appendArcGeometry(result.geometry, runs, edges, arc, dist);
            dist += arc.len;
        }
        result.distanceM = dist;
        result.cues.addAll(cuesFromGeometry(result.geometry, runs, 0));
        // Accesos peatonales cortos (≤ 120 m) desde el punto exacto hasta la calle más cercana,
        // igual que el ruteo offline de la app, para que el trazado llegue a la posición y destino.
        double startResidual = haversineM(from.lon, from.lat, result.geometry.get(0)[0], result.geometry.get(0)[1]);
        if (startResidual > 1.0 && startResidual <= 120.0) {
            result.geometry.add(0, new double[] { from.lon, from.lat });
            result.distanceM += startResidual;
            List<TurnCue> shifted = new ArrayList<>();
            for (TurnCue c : result.cues) shifted.add(new TurnCue(c.atM + startResidual, c.dir, c.name));
            result.cues.clear();
            result.cues.addAll(shifted);
        }
        double endResidual = haversineM(to.lon, to.lat, result.geometry.get(result.geometry.size() - 1)[0], result.geometry.get(result.geometry.size() - 1)[1]);
        if (endResidual > 1.0 && endResidual <= 120.0) {
            result.geometry.add(new double[] { to.lon, to.lat });
            result.distanceM += endResidual;
        }
        return result;
    }

    /**
     * Rutea desde `from` pasando por cada parada en orden hasta la última.
     * Devuelve geometría continua, distancia total, atM acumulado de cada parada y giros.
     */
    public RouteResult route(Point from, List<Stop> stops, String preference) throws RouteException {
        if (stops == null || stops.isEmpty()) throw new RouteException("no_stops", "No hay paradas restantes.");
        RouteResult total = new RouteResult();
        List<Double> stopAt = new ArrayList<>();
        List<Stop> stopList = new ArrayList<>(stops);
        double accum = 0;
        Point cursor = from;
        double lastCueAt = -999;
        for (int i = 0; i < stopList.size(); i += 1) {
            Stop stop = stopList.get(i);
            Point target = new Point(stop.lon, stop.lat);
            double direct = haversineM(cursor.lon, cursor.lat, target.lon, target.lat);
            RouteResult leg;
            if (direct < 1.0) {
                leg = new RouteResult();
                addGeom(leg.geometry, cursor.lon, cursor.lat);
                addGeom(leg.geometry, target.lon, target.lat);
                leg.distanceM = direct;
            } else {
                leg = routeLeg(cursor, target, preference);
            }
            // Anexar geometría y giros con offset.
            for (double[] p : leg.geometry) addGeom(total.geometry, p[0], p[1]);
            for (TurnCue cue : leg.cues) {
                double at = Math.round((accum + cue.atM) * 10) / 10.0;
                if (at - lastCueAt > 20) {
                    total.cues.add(new TurnCue(at, cue.dir, cue.name));
                    lastCueAt = at;
                    if (total.cues.size() >= 160) break;
                }
            }
            accum += leg.distanceM;
            total.stops.add(new StopAt(stop.name, stop.kind, stop.lat, stop.lon, Math.round(accum * 10) / 10.0));
            stopAt.add(accum);
            cursor = target;
        }
        total.distanceM = accum;
        return total;
    }

    /** Serializa el resultado para el plugin/servicio (geometría [lon,lat], paradas y giros). */
    public static JSONObject resultToJson(RouteResult route) throws JSONException {
        JSONObject o = new JSONObject();
        o.put("distanceM", route.distanceM);
        JSONArray geom = new JSONArray();
        for (double[] p : route.geometry) {
            JSONArray pair = new JSONArray();
            pair.put(Math.round(p[0] * 1e6) / 1e6);
            pair.put(Math.round(p[1] * 1e6) / 1e6);
            geom.put(pair);
        }
        o.put("geometry", geom);
        JSONArray stops = new JSONArray();
        for (StopAt s : route.stops) {
            JSONObject st = new JSONObject();
            st.put("name", s.name);
            st.put("kind", s.kind);
            st.put("lat", s.lat);
            st.put("lon", s.lon);
            st.put("atM", s.atM);
            stops.put(st);
        }
        o.put("stops", stops);
        JSONArray cues = new JSONArray();
        for (TurnCue c : route.cues) {
            JSONObject cue = new JSONObject();
            cue.put("atM", c.atM);
            cue.put("dir", c.dir);
            if (!c.name.isEmpty()) cue.put("name", c.name);
            cues.put(cue);
        }
        o.put("cues", cues);
        return o;
    }
}
