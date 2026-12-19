import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PlanResult, PreferredPreference, Waypoint } from '../types';
import { PlannerError } from '../types';
import type { OfflineGraphData } from './offlineData';
import { resetOfflineDataCache } from './offlineData';
import { resetMapPackCacheForTests, setMapPackTestOverrides, type MapPackCatalog } from './mapPacks';
import { setActiveCoverage } from './offlineMode';
import {
  optimizeOfflineOrder,
  prepareOfflineGraph,
  resetPreparedOfflineGraphCache,
  routeOfflineGraph,
  routeOfflineGraphWithAccess,
  snapToGraph,
} from './offlineRouting';
import { planTrip } from './planner';
import { searchOfflinePlaces, prepareOfflinePlaces, normalizeText } from './offlineSearch';
import { searchPlaces, reverseGeocode } from './geocoding';
import { resetOfflineSearchIndex } from './offlineSearch';

const realGraph = JSON.parse(readFileSync('packs/tandil/graph.json', 'utf8')) as OfflineGraphData;
const realPlaces = JSON.parse(readFileSync('packs/tandil/places.json', 'utf8'));

/** Grafo chico dentro del bbox de Tandil: 0 y 2 unidos por avenida primaria (oneway), y por una calle residencial más larga vía 1. */
const tinyGraph: OfflineGraphData = {
  version: 1,
  attribution: '© OpenStreetMap contributors',
  bbox: { minLon: -59.25, minLat: -37.4, maxLon: -59.02, maxLat: -37.25 },
  roads: ['residential', 'primary'],
  names: ['', 'Calle A', 'Av Principal'],
  surfaces: [''],
  nodes: [
    [0, -37.32, -59.14],
    [1, -37.3215, -59.138],
    [2, -37.32, -59.136],
  ],
  edges: [
    [0, 1, 0, 0, 1, 0, 0, 0, []],
    [1, 2, 0, 0, 1, 0, 0, 0, []],
    [0, 2, 0, 1, 2, 0, 1, 0, []],
  ],
};

const SETTINGS = {
  batteryPct: 85,
  speedCapKmh: 25,
  riderKg: 75,
  cargoKg: 5,
  batteryHealthPct: 100,
  useWeather: false,
};

const TEST_PACK_CATALOG: MapPackCatalog = {
  version: 1,
  updatedAt: '2026-12-19',
  packs: [
    {
      id: 'tandil',
      name: 'Tandil y alrededores',
      region: 'Buenos Aires, Argentina',
      bbox: { minLon: -59.25, minLat: -37.4, maxLon: -59.02, maxLat: -37.25 },
      version: 1,
      updatedAt: '2026-12-19',
      sizeBytes: 12251539,
      attribution: '© OpenStreetMap contributors',
      url: 'packs/tandil.zip',
      routingUrl: 'packs/tandil/graph.json',
      placesUrl: 'packs/tandil/places.json',
    },
  ],
};

beforeEach(() => {
  setMapPackTestOverrides({ catalog: TEST_PACK_CATALOG, activeId: 'tandil' });
  setActiveCoverage({ title: 'Tandil', bbox: TEST_PACK_CATALOG.packs[0].bbox });
});

afterEach(() => {
  resetMapPackCacheForTests();
  resetOfflineDataCache();
  resetOfflineSearchIndex();
  resetPreparedOfflineGraphCache();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('ruteo offline en Tandil', () => {
  it('une dos puntos del grafo y respeta la prioridad (segura evita la avenida, rápida la usa)', () => {
    const graph = prepareOfflineGraph(tinyGraph);
    const from = { lon: -59.14, lat: -37.32 };
    const to = { lon: -59.136, lat: -37.32 };

    const safe = routeOfflineGraph(graph, from, to, 'safe');
    expect(safe.segments.length).toBeGreaterThan(0);
    expect(safe.distanceM).toBeGreaterThan(400);
    expect(safe.segments.every((s) => s.wayTags.highway === 'residential')).toBe(true);
    expect(safe.geometry.length).toBeGreaterThanOrEqual(3);

    const fast = routeOfflineGraph(graph, from, to, 'fast');
    expect(fast.segments.some((s) => s.wayTags.highway === 'primary')).toBe(true);
    expect(fast.distanceM).toBeLessThan(safe.distanceM);
  });

  it('respeta el sentido único al volver', () => {
    const graph = prepareOfflineGraph(tinyGraph);
    const back = routeOfflineGraph(graph, { lon: -59.136, lat: -37.32 }, { lon: -59.14, lat: -37.32 }, 'fast');
    expect(back.segments.every((s) => s.wayTags.highway === 'residential')).toBe(true);
    expect(back.distanceM).toBeGreaterThan(400);
  });

  it('hace snap dentro de una cuadra (nodo virtual) y devuelve un trazado continuo', () => {
    const graph = prepareOfflineGraph(tinyGraph);
    const route = routeOfflineGraphWithAccess(
      graph,
      { lon: -59.1385, lat: -37.3212 },
      { lon: -59.1361, lat: -37.3201 },
      'balanced',
    );
    expect(route.geometry.length).toBeGreaterThan(2);
    expect(route.distanceM).toBeGreaterThan(150);
    for (const coord of route.geometry) {
      expect(Number.isFinite(coord[0])).toBe(true);
      expect(Number.isFinite(coord[1])).toBe(true);
    }
  });

  it('avisa fuera de cobertura si el punto está fuera del bbox de Tandil', () => {
    const graph = prepareOfflineGraph(tinyGraph);
    expect(() => snapToGraph(graph, -58.38, -34.6, 99)).toThrowError(PlannerError);
    try {
      snapToGraph(graph, -58.38, -34.6, 99);
    } catch (error) {
      expect((error as PlannerError).code).toBe('offline_coverage');
      expect((error as Error).message).toContain('Fuera de cobertura');
    }
  });

  it('ordena paradas offline (fuerza bruta) y soporta ida y vuelta', () => {
    const openWaypoints: Waypoint[] = [
      { id: 'a', label: 'Inicio', name: 'Inicio', lon: -59.14, lat: -37.32 },
      { id: 'lejos', label: 'Lejos', name: 'Lejos', lon: -59.136, lat: -37.32 },
      { id: 'cerca', label: 'Cerca', name: 'Cerca', lon: -59.138, lat: -37.32 },
      { id: 'fin', label: 'Fin', name: 'Fin', lon: -59.135, lat: -37.32 },
    ];
    const result = optimizeOfflineOrder(openWaypoints, false);
    expect(result.method).toBe('offline');
    expect(result.reordered).toBe(true);
    expect(result.orderedWaypoints[1].id).toBe('cerca');
    expect(result.orderedWaypoints[2].id).toBe('lejos');

    const roundWaypoints: Waypoint[] = [
      { id: 'a', label: 'Inicio', name: 'Inicio', lon: -59.14, lat: -37.32 },
      { id: 'lejos', label: 'Lejos', name: 'Lejos', lon: -59.136, lat: -37.32 },
      { id: 'cerca', label: 'Cerca', name: 'Cerca', lon: -59.138, lat: -37.32 },
    ];
    const round = optimizeOfflineOrder(roundWaypoints, true);
    expect(round.method).toBe('offline');
    expect(round.orderedWaypoints[0].id).toBe('a');
    expect(round.orderedWaypoints.map((w) => w.id).sort()).toEqual(['a', 'cerca', 'lejos']);
    expect(round.savedSeconds).toBeGreaterThanOrEqual(0);
  });

  it('rutea sobre el pack real de Tandil entre Plaza Independencia y el Lago del Fuerte', () => {
    const graph = prepareOfflineGraph(realGraph);
    const route = routeOfflineGraphWithAccess(
      graph,
      { lon: -59.1368971, lat: -37.3286797 },
      { lon: -59.1299263, lat: -37.3456714 },
      'balanced',
    );
    expect(route.distanceM).toBeGreaterThan(1200);
    expect(route.distanceM).toBeLessThan(6000);
    expect(route.segments.length).toBeGreaterThan(2);
    expect(route.geometry.length).toBeGreaterThan(5);
    const roads = new Set(route.segments.map((s) => s.wayTags.highway));
    expect(roads.has('motorway')).toBe(false);
    expect(roads.has('steps')).toBe(false);
  });

  it('planTrip offline arma un PlanResult completo para una vuelta con paradas', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('graph.json')) {
        return new Response(JSON.stringify(realGraph), { status: 200, headers: { 'Content-Type': 'application/json' } });
      }
      throw new Error(`fetch inesperado en modo offline: ${url}`);
    });
    vi.stubGlobal('fetch', fetchMock);
    const waypoints: Waypoint[] = [
      { id: 'a', label: 'Plaza Independencia', name: 'Plaza Independencia', lon: -59.1368971, lat: -37.3286797 },
      { id: 'b', label: 'Parque Independencia', name: 'Parque Independencia', lon: -59.1365627, lat: -37.3411139 },
      { id: 'c', label: 'Lago del Fuerte', name: 'Lago del Fuerte', lon: -59.1299263, lat: -37.3456714 },
    ];
    const plan: PlanResult = await planTrip({
      waypoints,
      roundTrip: true,
      optimizeOrder: true,
      preference: 'balanced' as PreferredPreference,
      settings: SETTINGS,
      weather: null,
      forceOffline: true,
    });
    expect(plan.source).toBe('offline');
    expect(plan.options.length).toBe(1);
    const option = plan.options[0];
    expect(option.feasible).toBe(true);
    expect(option.segments.length).toBeGreaterThan(3);
    expect(option.legs.length).toBe(3);
    expect(option.geometry.length).toBeGreaterThan(5);
    expect(option.batteryEndPct).toBeLessThan(SETTINGS.batteryPct);
    expect(option.elevationGainM).toBe(0);
    expect(option.maxSlopePct).toBe(0);
    const urls = fetchMock.mock.calls.map(([input]) => String(input));
    expect(urls.every((u) => u.includes('graph.json'))).toBe(true);
  });
});

describe('búsqueda geocodificación offline', () => {
  it('encuentra calles y lugares de Tandil sin distinguir mayúsculas ni acentos', () => {
    const places = prepareOfflinePlaces(realPlaces);
    const plaza = searchOfflinePlaces(places, 'plaza independencia', { lon: -59.1368, lat: -37.3286 });
    expect(plaza.length).toBeGreaterThan(0);
    expect(plaza[0].label.toLowerCase()).toContain('plaza independencia');
    expect(plaza[0].label).toContain('Tandil');

    const lago = searchOfflinePlaces(places, 'lago del fuerte', { lon: -59.13, lat: -37.33 });
    expect(lago.some((p) => p.label.toLowerCase().includes('lago del fuerte'))).toBe(true);

    const espana = searchOfflinePlaces(places, 'AV ESPANA', { lon: -59.13, lat: -37.33 });
    expect(espana.some((p) => normalizeText(p.shortLabel).includes('avenida espana'))).toBe(true);
  });

  it('searchPlaces cae al índice local si Photon falla (sin red real)', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('photon.komoot.io')) throw new TypeError('Failed to fetch');
      if (url.includes('places.json')) {
        return new Response(JSON.stringify(realPlaces), { status: 200, headers: { 'Content-Type': 'application/json' } });
      }
      throw new Error(`fetch inesperado: ${url}`);
    });
    vi.stubGlobal('fetch', fetchMock);
    const results = await searchPlaces('unicen', { lon: -59.1368, lat: -37.3286 });
    expect(results.length).toBeGreaterThan(0);
    expect(results.some((r) => r.label.toLowerCase().includes('unicen'))).toBe(true);
    expect(fetchMock.mock.calls.some(([input]) => String(input).includes('photon.komoot.io'))).toBe(true);
  });

  it('reverseGeocode cae a la calle más cercana del grafo local si Photon falla', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('photon.komoot.io')) throw new TypeError('Failed to fetch');
      if (url.includes('graph.json')) {
        return new Response(JSON.stringify(tinyGraph), { status: 200, headers: { 'Content-Type': 'application/json' } });
      }
      throw new Error(`fetch inesperado: ${url}`);
    });
    vi.stubGlobal('fetch', fetchMock);
    const place = await reverseGeocode(-59.138, -37.3208);
    expect(place).toBe('Calle A, Tandil');
  });
});
