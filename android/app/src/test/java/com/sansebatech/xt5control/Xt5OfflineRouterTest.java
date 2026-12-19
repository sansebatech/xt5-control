package com.sansebatech.xt5control;

import java.io.File;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import org.json.JSONArray;
import org.json.JSONObject;
import org.junit.Test;
import static org.junit.Assert.*;

public class Xt5OfflineRouterTest {
    // Grilla chica: 0(-59.1400,-37.3200) 1(-59.1385,-37.3200) 2(-59.1385,-37.3185)
    // 3(-59.1370,-37.3200) 4(-59.1400,-37.3185)
    private static String gridJson() throws Exception {
        JSONObject root = new JSONObject();
        root.put("roads", new JSONArray(Arrays.asList("residential", "primary")));
        root.put("names", new JSONArray(Arrays.asList("Calle Este", "Calle Norte", "Calle Este 2", "Calle Oeste")));
        root.put("surfaces", new JSONArray(Arrays.asList("asphalt")));
        JSONArray nodes = new JSONArray();
        nodes.put(new JSONArray(Arrays.asList(0, -37.3200, -59.1400)));
        nodes.put(new JSONArray(Arrays.asList(1, -37.3200, -59.1385)));
        nodes.put(new JSONArray(Arrays.asList(2, -37.3185, -59.1385)));
        nodes.put(new JSONArray(Arrays.asList(3, -37.3200, -59.1370)));
        nodes.put(new JSONArray(Arrays.asList(4, -37.3185, -59.1400)));
        root.put("nodes", nodes);
        JSONArray edges = new JSONArray();
        edges.put(edge(0, 1, 0, 0, 0));
        edges.put(edge(1, 2, 0, 1, 0));
        edges.put(edge(1, 3, 0, 2, 0));
        edges.put(edge(0, 4, 0, 3, 0));
        edges.put(edge(4, 2, 0, 1, 0));
        root.put("edges", edges);
        return root.toString();
    }

    private static JSONArray edge(int a, int b, int road, int name, int oneway) {
        JSONArray e = new JSONArray();
        e.put(a);
        e.put(b);
        e.put(0);
        e.put(road);
        e.put(name);
        e.put(0);
        e.put(oneway);
        e.put(0);
        e.put(new JSONArray());
        return e;
    }

    @Test
    public void routesThroughRemainingStopsAndBuildsCues() throws Exception {
        Xt5OfflineRouter router = Xt5OfflineRouter.fromJson(gridJson());
        List<Xt5OfflineRouter.Stop> stops = new ArrayList<>();
        stops.add(new Xt5OfflineRouter.Stop("Parada", "stop", -37.3185, -59.1385));
        stops.add(new Xt5OfflineRouter.Stop("Destino", "end", -37.3200, -59.1370));
        Xt5OfflineRouter.Point from = new Xt5OfflineRouter.Point(-59.1395, -37.3200);
        Xt5OfflineRouter.RouteResult res = router.route(from, stops, "balanced");
        assertEquals(2, res.stops.size());
        assertTrue(res.stops.get(0).atM > 100);
        assertTrue(res.stops.get(1).atM > res.stops.get(0).atM);
        assertEquals("end", res.stops.get(1).kind);
        assertTrue(res.distanceM > 400);
        assertTrue(res.geometry.size() >= 4);
        double[] last = res.geometry.get(res.geometry.size() - 1);
        assertEquals(-59.1370, last[0], 0.001);
        assertEquals(-37.3200, last[1], 0.001);
        assertFalse("Debe generar indicaciones de giro", res.cues.isEmpty());
        assertTrue(res.cues.get(0).atM > 0);
        // JSON serializable para el puente nativo.
        JSONObject json = Xt5OfflineRouter.resultToJson(res);
        assertTrue(json.getJSONArray("geometry").length() >= 4);
    }

    @Test
    public void reroutesFromOffRoutePositionRespectingOneWays() throws Exception {
        // Convertimos la calle 0-1 en mano única hacia el este (0 -> 1).
        JSONObject root = new JSONObject(gridJson());
        JSONArray edges = root.getJSONArray("edges");
        JSONArray first = edges.getJSONArray(0);
        first.put(6, 1); // oneway 0 -> 1
        Xt5OfflineRouter router = Xt5OfflineRouter.fromJson(root.toString());
        // Desde un desvío al sureste (cerca de la calle 1-3) hasta el nodo 0: no puede ir 1 -> 0 directo.
        List<Xt5OfflineRouter.Stop> stops = new ArrayList<>();
        stops.add(new Xt5OfflineRouter.Stop("Casa", "end", -37.3200, -59.1400));
        Xt5OfflineRouter.RouteResult res = router.route(
            new Xt5OfflineRouter.Point(-59.1372, -37.3201),
            stops,
            "fast"
        );
        assertTrue(res.distanceM > 350);
        // Debe rodear por 1 -> 2 -> 4 -> 0 (o 1->... según sentido), nunca cruzar 1 -> 0.
        boolean usesForbidden = false;
        for (int i = 0; i + 1 < res.geometry.size(); i += 1) {
            double[] p = res.geometry.get(i);
            double[] q = res.geometry.get(i + 1);
            // Tramo directo sobre la calle 0-1 en sentido oeste (lon creciente -> decreciente a lat -37.32).
            boolean nearStreet = Math.abs(p[1] + 37.3200) < 0.0002 && Math.abs(q[1] + 37.3200) < 0.0002;
            if (nearStreet && q[0] < p[0] - 0.0003 && p[0] > -59.1390 && p[0] < -59.1383 && q[0] > -59.1398 && q[0] < -59.1386) {
                usesForbidden = true;
            }
        }
        assertFalse("No debe recorrer la mano única en contramano", usesForbidden);
    }

    @Test
    public void parsesRealTandilPackAndRoutes() throws Exception {
        File graph = findPackGraph();
        if (graph == null) return; // el test no falla si se corre aislado sin el pack fuente
        String json = new String(Files.readAllBytes(graph.toPath()), StandardCharsets.UTF_8);
        Xt5OfflineRouter router = Xt5OfflineRouter.fromJson(json);
        assertTrue(router.nodeCount() > 5000);
        assertTrue(router.edgeCount() > 8000);
        List<Xt5OfflineRouter.Stop> stops = new ArrayList<>();
        stops.add(new Xt5OfflineRouter.Stop("Lago del Fuerte", "end", -37.3284, -59.1289));
        Xt5OfflineRouter.RouteResult res = router.route(
            new Xt5OfflineRouter.Point(-59.1332, -37.3271),
            stops,
            "balanced"
        );
        assertTrue(res.distanceM > 500 && res.distanceM < 8000);
        assertTrue(res.geometry.size() > 10);
    }

    private static File findPackGraph() {
        String[] candidates = {
            "../../packs/tandil/graph.json",
            "../packs/tandil/graph.json",
            "packs/tandil/graph.json",
            "C:/Users/Nacho Sanse/Desktop/ScooterMaps/packs/tandil/graph.json",
        };
        for (String c : candidates) {
            File f = new File(System.getProperty("user.dir"), c);
            if (f.exists()) return f;
        }
        return null;
    }
}
