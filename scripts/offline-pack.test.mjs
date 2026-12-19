import { describe, expect, it } from 'vitest';
import {
  buildPlaces,
  buildGraph,
  computeTileJobs,
  parseBbox,
  parseOfflinePackArgs,
  parseZooms,
} from './build-offline-pack.mjs';

describe('generador de packs offline por ciudad', () => {
  it('parsea bbox desde texto y objeto y rechaza valores inválidos', () => {
    expect(parseBbox('-59.25,-37.4,-59.02,-37.25')).toEqual({
      minLon: -59.25,
      minLat: -37.4,
      maxLon: -59.02,
      maxLat: -37.25,
    });
    expect(parseBbox({ minLon: -58, minLat: -38, maxLon: -57, maxLat: -37 })).toEqual({
      minLon: -58,
      minLat: -38,
      maxLon: -57,
      maxLat: -37,
    });
    expect(() => parseBbox('-59,-37,-60,-36')).toThrow(/menores/);
    expect(() => parseBbox('-59,-37,-59.5')).toThrow(/formato/);
    expect(() => parseBbox('a,b,c,d')).toThrow(/no numéricos/);
    expect(() => parseBbox('-190,-37,-59,-36')).toThrow(/fuera de rango/);
  });

  it('parsea zooms, ordena y elimina duplicados', () => {
    expect(parseZooms('16, 11,12,11,15')).toEqual([11, 12, 15, 16]);
    expect(parseZooms([14, 13])).toEqual([13, 14]);
    expect(() => parseZooms('')).toThrow(/al menos un zoom/);
    expect(() => parseZooms('11,25')).toThrow(/zoom inválido/);
  });

  it('requiere id y bbox para una ciudad nueva y acepta parámetros por CLI', () => {
    expect(() => parseOfflinePackArgs([])).toThrow(/Falta --id/);
    expect(() => parseOfflinePackArgs(['--id', 'tandil'])).toThrow(/Falta --bbox/);
    const cfg = parseOfflinePackArgs([
      '--city',
      'Mar-Del-Plata',
      '--name',
      'Mar del Plata y alrededores',
      '--region',
      'Buenos Aires, Argentina',
      '--bbox=-57.75,-38.25,-57.45,-37.85',
      '--urban-bbox',
      '-57.65,-38.12,-57.50,-37.95',
      '--full-zooms',
      '11,12,13',
      '--urban-zooms',
      '14,15',
      '--budget-mb',
      '12',
      '--skip-tiles',
    ]);
    expect(cfg).toMatchObject({
      help: false,
      id: 'mar-del-plata',
      name: 'Mar del Plata y alrededores',
      region: 'Buenos Aires, Argentina',
      country: undefined,
      bbox: { minLon: -57.75, minLat: -38.25, maxLon: -57.45, maxLat: -37.85 },
      urbanBbox: { minLon: -57.65, minLat: -38.12, maxLon: -57.5, maxLat: -37.95 },
      fullZooms: [11, 12, 13],
      urbanZooms: [14, 15],
      budgetBytes: 12 * 1024 * 1024,
      skipTiles: true,
    });
    expect(() => parseOfflinePackArgs(['--id', 'tandil', '--bbox', '-59,-37,-59.1,-37.1', '--raro'])).toThrow(/desconocida/);
    expect(parseOfflinePackArgs(['--help'])).toEqual({ help: true });
  });

  it('permite defaults (atajo Tandil) y desactiva el casco urbano con --no-urban', () => {
    const defaults = {
      id: 'tandil',
      name: 'Tandil y alrededores',
      bbox: { minLon: -59.25, minLat: -37.4, maxLon: -59.02, maxLat: -37.25 },
      urbanBbox: { minLon: -59.19, minLat: -37.36, maxLon: -59.075, maxLat: -37.285 },
      fullZooms: [11, 12, 13, 14, 15],
      urbanZooms: [16],
    };
    const cfg = parseOfflinePackArgs([], defaults);
    expect(cfg.id).toBe('tandil');
    expect(cfg.urbanBbox).not.toBeNull();
    expect(cfg.fullZooms).toEqual([11, 12, 13, 14, 15]);
    expect(cfg.urbanZooms).toEqual([16]);
    const noUrban = parseOfflinePackArgs(['--no-urban', '--skip-graph'], defaults);
    expect(noUrban.urbanBbox).toBeNull();
    expect(noUrban.skipGraph).toBe(true);
  });

  it('calcula los tiles de la bbox general y del casco urbano sin duplicados', () => {
    const bbox = { minLon: -0.5, minLat: -0.5, maxLon: 0.5, maxLat: 0.5 };
    const jobs = computeTileJobs({ bbox, urbanBbox: null, fullZooms: [2, 3], urbanZooms: [4] });
    expect(jobs.length).toBeGreaterThan(0);
    expect(new Set(jobs.map((j) => `${j.z}/${j.x}/${j.y}`)).size).toBe(jobs.length);
    expect(jobs.every((j) => j.z === 2 || j.z === 3)).toBe(true);

    const urban = { minLon: -0.05, minLat: -0.05, maxLon: 0.05, maxLat: 0.05 };
    const withUrban = computeTileJobs({ bbox, urbanBbox: urban, fullZooms: [3], urbanZooms: [4] });
    expect(withUrban.some((j) => j.z === 4)).toBe(true);
    expect(withUrban.some((j) => j.z === 3)).toBe(true);
    expect(new Set(withUrban.map((j) => `${j.z}/${j.x}/${j.y}`)).size).toBe(withUrban.length);
  });

  it('arma grafo y lugares con la bbox y atribución recibidas (sin ciudad fija)', () => {
    const bbox = { minLon: -58.1, minLat: -38.1, maxLon: -58, maxLat: -38 };
    const osm = {
      elements: [
        { type: 'node', id: 1, lat: -38.05, lon: -58.05 },
        { type: 'node', id: 2, lat: -38.05, lon: -58.02 },
        { type: 'node', id: 3, lat: -38.03, lon: -58.02 },
        {
          type: 'way',
          id: 10,
          nodes: [1, 2, 3],
          tags: { highway: 'residential', name: 'Calle Falsa', oneway: 'yes' },
        },
      ],
    };
    const built = buildGraph(osm, bbox);
    expect(built.graph.bbox).toEqual(bbox);
    // El nodo intermedio no es cruce: queda como geometría interna de una sola arista.
    expect(built.graph.nodes.length).toBe(2);
    expect(built.graph.edges.length).toBe(1);
    expect(built.graph.edges[0][3]).toBe(0);
    expect(built.graph.edges[0][6]).toBe(1);
    expect(built.graph.edges[0][8]).toEqual([-58.02, -38.05]);
    expect(built.streetCandidates.has('calle falsa')).toBe(true);

    const places = buildPlaces(
      built.streetCandidates,
      { elements: [{ type: 'node', id: 4, lat: -38.04, lon: -58.03, tags: { name: 'Plaza Nueva', place: 'square' } }] },
      bbox,
    );
    expect(places.bbox).toEqual(bbox);
    expect(places.places.map((p) => p[0])).toEqual(['Calle Falsa', 'Plaza Nueva']);
  });
});
