import { describe, expect, it } from 'vitest';
import {
  buildCustomZonePlan,
  buildCustomZoneTiles,
  buildGraphFromOsm,
  buildOverpassGraphQuery,
  buildOverpassPlacesQuery,
  buildPlacesFromOsm,
  makeCustomZoneId,
} from './customZone';

const TANDIL_BBOX = { minLon: -59.25, minLat: -37.4, maxLon: -59.02, maxLat: -37.25 };
const TANDIL_URBAN = { minLon: -59.19, minLat: -37.36, maxLon: -59.075, maxLat: -37.285 };
const SMALL_ZONE = { minLon: -59.16, minLat: -37.34, maxLon: -59.11, maxLat: -37.29 };

describe('zona offline personalizada', () => {
  it('calcula los mismos tiles que el generador de packs publicado', () => {
    expect(buildCustomZoneTiles(TANDIL_BBOX, [11, 12, 13, 14, 15]).length).toBe(543);
    expect(buildCustomZoneTiles(TANDIL_URBAN, [16]).length).toBe(396);
    expect(buildCustomZoneTiles(TANDIL_URBAN, [16]).length + buildCustomZoneTiles(TANDIL_BBOX, [11, 12, 13, 14, 15]).length).toBe(939);
  });

  it('acepta una zona chica y rechaza zonas demasiado grandes', () => {
    const small = buildCustomZonePlan(SMALL_ZONE);
    expect(small.ok).toBe(true);
    expect(small.tooLargeArea).toBe(false);
    expect(small.tooManyTiles).toBe(false);
    expect(small.tileCount).toBeGreaterThan(0);
    expect(small.tileCount).toBeLessThanOrEqual(450);
    expect(small.estimatedBytes).toBe(small.tileCount * 13000);

    const huge = buildCustomZonePlan({ minLon: -64, minLat: -36, maxLon: -58, maxLat: -30 });
    expect(huge.ok).toBe(false);
    expect(huge.tooManyTiles).toBe(true);
    expect(huge.tooLargeArea).toBe(true);

    // Zona de salida larga (~250 km²): entra bajando el zoom máximo de tiles pero conserva calles/ruteo.
    const longRide = buildCustomZonePlan({ minLon: -59.23, minLat: -37.42, maxLon: -59.07, maxLat: -37.26 });
    expect(longRide.ok).toBe(true);
    expect(longRide.tileCount).toBeLessThanOrEqual(1200);
    expect(longRide.zooms[longRide.zooms.length - 1]).toBeLessThan(16);
    expect(longRide.zooms[longRide.zooms.length - 1]).toBeGreaterThanOrEqual(14);
    expect(longRide.areaKm2).toBeGreaterThan(150);

    expect(buildCustomZonePlan({ minLon: 1, minLat: 2, maxLon: 1, maxLat: 3 }).ok).toBe(false);
  });

  it('arma las consultas de Overpass con la bbox elegida', () => {
    const graphQuery = buildOverpassGraphQuery(SMALL_ZONE);
    expect(graphQuery).toContain('way["highway"](-37.34,-59.16,-37.29,-59.11)');
    const placesQuery = buildOverpassPlacesQuery(SMALL_ZONE);
    expect(placesQuery).toContain('node["place"](-37.34,-59.16,-37.29,-59.11)');
    expect(placesQuery).toContain('out center tags');
  });

  it('genera el grafo y los lugares con el formato que consume el ruteo offline', () => {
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
        {
          type: 'way',
          id: 11,
          nodes: [4, 5],
          tags: { highway: 'footway', name: 'Pasaje', access: 'private' },
        },
        { type: 'node', id: 4, lat: -38.04, lon: -58.04 },
        { type: 'node', id: 5, lat: -38.03, lon: -58.05 },
      ],
    };
    const built = buildGraphFromOsm(osm, bbox);
    expect(built.graph.bbox).toEqual(bbox);
    expect(built.graph.nodes.length).toBe(2);
    expect(built.graph.edges.length).toBe(1);
    expect(built.graph.edges[0][3]).toBe(0);
    expect(built.graph.edges[0][4]).toBe(1);
    expect(built.graph.edges[0][6]).toBe(1);
    expect(built.graph.edges[0][8]).toEqual([-58.02, -38.05]);
    expect(built.graph.roads[built.graph.edges[0][3]]).toBe('residential');
    expect(built.graph.names[built.graph.edges[0][4]]).toBe('Calle Falsa');
    expect(built.streetCandidates.has('calle falsa')).toBe(true);

    const places = buildPlacesFromOsm(
      built.streetCandidates,
      {
        elements: [
          { type: 'node', id: 9, lat: -38.04, lon: -58.03, tags: { name: 'Plaza Nueva', place: 'square' } },
          { type: 'node', id: 10, lat: -38.03, lon: -58.04, tags: { leisure: 'park' } },
        ],
      },
      bbox,
    );
    expect(places.bbox).toEqual(bbox);
    expect(places.places.map((p) => p[0])).toEqual(['Calle Falsa', 'Plaza Nueva']);
    expect(places.places[1][1]).toBe('square');
  });

  it('genera ids válidos para el almacenamiento nativo de packs', () => {
    const id = makeCustomZoneId(1797669000000);
    expect(id).toMatch(/^[a-z0-9][a-z0-9_-]{0,40}$/);
    expect(id.startsWith('zona-')).toBe(true);
  });
});
