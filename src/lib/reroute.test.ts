import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { OfflineGraphData } from './offlineData';
import { prepareOfflineGraph } from './offlineRouting';
import {
  createDeviationState,
  prepareRouteGeometry,
  projectOnRoute,
  remainingStopsFrom,
  routeRemainingStops,
  updateDeviation,
} from './reroute';

const graphData = JSON.parse(readFileSync('packs/tandil/graph.json', 'utf8')) as OfflineGraphData;

/**
 * Ruta en L: sale al este por una avenida y dobla al norte en la esquina.
 * Cada grado de latitud ≈ 111 m, cada grado de longitud a -37° ≈ 88,7 m.
 */
const route = prepareRouteGeometry([
  [-59.14, -37.32],
  [-59.1385, -37.32], // ~133 m al este
  [-59.1385, -37.3185], // dobla al norte ~167 m
]);

function simulate(
  startLat: number,
  startLon: number,
  stepLat: number,
  stepLon: number,
  seconds: number,
  speedKmh = 20,
  accuracyM = 8,
) {
  let state = createDeviationState();
  const events: Array<{ t: number; deviated: boolean; distanceM: number | null; offRoute: boolean }> = [];
  const start = 1_000_000;
  for (let i = 0; i <= seconds; i += 1) {
    const res = updateDeviation(
      state,
      route,
      {
        lat: startLat + stepLat * i,
        lon: startLon + stepLon * i,
        timestampMs: start + i * 1000,
        speedKmh,
        accuracyM,
      },
      { graceUntilMs: start + 1000 },
    );
    state = res.state;
    events.push({ t: i, deviated: res.deviated, distanceM: res.distanceM, offRoute: res.offRoute });
  }
  return { state, events };
}

describe('detección de desvío en viaje', () => {
  it('no marca desvío cuando el GPS sigue la ruta con ruido normal', () => {
    let state = createDeviationState();
    let deviations = 0;
    for (let i = 0; i <= 25; i += 1) {
      // Avanza por la avenida (0–15 s) y luego dobla al norte (16–25 s).
      const alongEast = Math.min(i, 15) * (133 / 15);
      const alongNorth = Math.max(0, i - 15) * (167 / 10);
      const lon = -59.14 + (alongEast / 88700) + (i % 2 === 0 ? 0.00003 : -0.00002);
      const lat = -37.32 + alongNorth / 110540 + (i % 3 === 0 ? 0.00002 : -0.00002);
      const res = updateDeviation(state, route, {
        lat,
        lon,
        timestampMs: 1_000_000 + i * 1000,
        speedKmh: 18,
        accuracyM: 10,
      });
      state = res.state;
      if (res.deviated) deviations += 1;
    }
    expect(deviations).toBe(0);
    expect(state.offRoute).toBe(false);
  });

  it('detecta que el conductor se pasa la calle y sigue de largo (giro omitido)', () => {
    // Va al este a 20 km/h y no dobla al norte: se aleja ~5,5 m/s de la ruta.
    const { state, events } = simulate(-37.32, -59.1385, 0, 0.000065, 14, 20);
    const detected = events.find((event) => event.deviated);
    expect(detected).toBeTruthy();
    expect(detected!.t).toBeGreaterThan(4);
    expect(detected!.distanceM).toBeGreaterThanOrEqual(28);
    expect(state.offRoute).toBe(true);
    // Un solo aviso por episodio.
    expect(events.filter((event) => event.deviated)).toHaveLength(1);
  });

  it('detecta un desvío en contramano al doblar en la calle equivocada', () => {
    // Al llegar a la esquina dobla al sur (al revés de la ruta).
    const { events } = simulate(-37.32, -59.1385, -0.00006, 0, 14, 18);
    const detected = events.find((event) => event.deviated);
    expect(detected).toBeTruthy();
    expect(detected!.t).toBeGreaterThan(4);
  });

  it('no avisa si el conductor está detenido fuera de la línea (semáforo, deriva GPS)', () => {
    let state = createDeviationState();
    let deviations = 0;
    for (let i = 0; i <= 15; i += 1) {
      const res = updateDeviation(state, route, {
        lat: -37.3195,
        lon: -59.1375,
        timestampMs: 1_000_000 + i * 1000,
        speedKmh: 0,
        accuracyM: 12,
      });
      state = res.state;
      if (res.deviated) deviations += 1;
    }
    expect(deviations).toBe(0);
    expect(state.offRoute).toBe(false);
  });

  it('ignora muestras con mala precisión y se rearma al volver a la ruta', () => {
    let state = createDeviationState();
    const bad = updateDeviation(state, route, {
      lat: -37.31,
      lon: -59.13,
      timestampMs: 1_000_000,
      speedKmh: 20,
      accuracyM: 120,
    });
    expect(bad.deviated).toBe(false);
    expect(bad.distanceM).toBeNull();

    let t = 1_010_000;
    let triggered = false;
    for (let i = 0; i < 8; i += 1) {
      const res = updateDeviation(state, route, {
        lat: -37.32,
        lon: -59.1365,
        timestampMs: t + i * 1000,
        speedKmh: 20,
        accuracyM: 8,
      });
      state = res.state;
      triggered = triggered || res.deviated;
    }
    expect(triggered).toBe(true);
    // Vuelve a la ruta: se resetea y puede avisar un desvío nuevo más adelante.
    const back = updateDeviation(state, route, {
      lat: -37.32,
      lon: -59.1385,
      timestampMs: t + 20_000,
      speedKmh: 18,
      accuracyM: 8,
    });
    state = back.state;
    expect(back.offRoute).toBe(false);
    expect(state.offRouteSinceMs).toBeNull();
    let second = false;
    for (let i = 0; i < 10; i += 1) {
      const res = updateDeviation(state, route, {
        lat: -37.32,
        lon: -59.1365,
        timestampMs: t + 30_000 + i * 1000,
        speedKmh: 20,
        accuracyM: 8,
      });
      state = res.state;
      second = second || res.deviated;
    }
    expect(second).toBe(true);
  });

  it('proyecta correctamente el avance sobre la ruta', () => {
    const projection = projectOnRoute(route, -59.139, -37.3203);
    expect(projection).not.toBeNull();
    expect(projection!.alongM).toBeGreaterThan(70);
    expect(projection!.alongM).toBeLessThan(110);
    expect(projection!.distanceM).toBeLessThan(40);
  });
});

describe('reruteo offline desde la posición actual hasta las paradas restantes', () => {
  it('recalcula desde un desvío pasando por las paradas que faltan y respeta el orden', () => {
    const graph = prepareOfflineGraph(graphData);
    const stops = [
      { name: 'Parada 1', kind: 'stop' as const, lat: -37.3271, lon: -59.1332, atM: 500 },
      { name: 'Destino', kind: 'end' as const, lat: -37.3124, lon: -59.1206, atM: 1500 },
    ];
    // Posición desviada al sur de la ruta original.
    const from = { lat: -37.3365, lon: -59.1445 };
    const remaining = remainingStopsFrom(stops, from, 200);
    expect(remaining).toHaveLength(2);

    const rerouted = routeRemainingStops(graph, from, remaining, 'balanced');
    expect(rerouted.geometry.length).toBeGreaterThan(5);
    expect(rerouted.distanceM).toBeGreaterThan(500);
    expect(rerouted.stops).toHaveLength(2);
    expect(rerouted.stops[0].atM).toBeGreaterThan(0);
    expect(rerouted.stops[1].atM).toBeGreaterThan(rerouted.stops[0].atM);
    expect(rerouted.stops[1].kind).toBe('end');
    const last = rerouted.geometry[rerouted.geometry.length - 1];
    expect(last[0]).toBeCloseTo(stops[1].lon, 3);
    expect(last[1]).toBeCloseTo(stops[1].lat, 3);
    // La geometría nueva es continua (sin saltos enormes entre puntos).
    for (let i = 1; i < rerouted.geometry.length; i += 1) {
      const [lon1, lat1] = rerouted.geometry[i - 1];
      const [lon2, lat2] = rerouted.geometry[i];
      expect(Math.hypot(lon2 - lon1, lat2 - lat1)).toBeLessThan(0.004);
    }
  });

  it('descarta paradas ya pasadas y conserva solo las restantes', () => {
    const stops = [
      { name: 'Uno', kind: 'stop' as const, lat: -37.33, lon: -59.14, atM: 300 },
      { name: 'Dos', kind: 'stop' as const, lat: -37.327, lon: -59.135, atM: 800 },
      { name: 'Tres', kind: 'end' as const, lat: -37.32, lon: -59.13, atM: 1500 },
    ];
    const remaining = remainingStopsFrom(stops, { lat: -37.3272, lon: -59.1352 }, 810);
    expect(remaining.map((stop) => stop.name)).toEqual(['Tres']);
    // Si ya está sobre la última parada no queda nada para recalcular.
    expect(remainingStopsFrom(stops, { lat: -37.32, lon: -59.13 }, 1600)).toEqual([]);
  });
});
