import { describe, expect, it } from 'vitest';
import { buildBrouterUrl, parseBrouterFeature } from './brouter';

describe('lectura de rutas de BRouter', () => {
  it('arma la URL con perfil y parámetros de elevación', () => {
    const url = buildBrouterUrl({ lon: -58.38, lat: -34.6 }, { lon: -58.42, lat: -34.58 }, 'balanced', 1);
    expect(url).toContain('profile=trekking');
    expect(url).toContain('alternativeidx=1');
    expect(url).toContain('profile%3Auphillcost=140');
    expect(url).toContain('format=geojson');
  });

  it('convierte mensajes y geometría en tramos con etiquetas', () => {
    const headers = ['Longitude', 'Latitude', 'Elevation', 'Distance', 'WayTags', 'NodeTags', 'Time'];
    const feature = {
      type: 'Feature',
      geometry: {
        type: 'LineString',
        coordinates: [
          [-58.38, -34.6, 20],
          [-58.379, -34.6, 22],
          [-58.378, -34.6, 25],
        ],
      },
      properties: {
        'track-length': '200',
        messages: [
          headers,
          [-58379000, -34600000, 22, 100, 'highway=residential surface=asphalt', 'highway=traffic_signals', 30],
          [-58378000, -34600000, 25, 100, 'highway=cycleway surface=asphalt', '', 50],
        ],
      },
    };
    const parsed = parseBrouterFeature(feature);
    expect(parsed.distanceM).toBe(200);
    expect(parsed.segments).toHaveLength(2);
    expect(parsed.segments[0].wayTags.highway).toBe('residential');
    expect(parsed.segments[0].nodeTags.highway).toBe('traffic_signals');
    expect(parsed.segments[0].geometry).toHaveLength(2);
    expect(parsed.segments[1].geometry).toHaveLength(2);
    expect(parsed.segments[1].geometry[0][0]).toBeCloseTo(-58.379, 5);
    expect(parsed.geometry).toHaveLength(3);
  });

  it('falla con un mensaje claro si no hay trazado', () => {
    expect(() => parseBrouterFeature({ geometry: { coordinates: [] }, properties: {} })).toThrow(/trazado vacío/);
  });
});
