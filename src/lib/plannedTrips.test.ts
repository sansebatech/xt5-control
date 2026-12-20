import { describe, expect, it } from 'vitest';
import {
  normalizePlannedTrip,
  plannedTripDraft,
  plannedTripFromTripLike,
  plannedTripSummary,
} from './plannedTrips';

describe('viajes programados desde la PC y repetición de viajes', () => {
  it('normaliza un viaje programado válido con paradas', () => {
    const trip = normalizePlannedTrip({
      id: 'pc-123-ABCD',
      name: '  Al trabajo  ',
      source: 'pc',
      preference: 'fast',
      roundTrip: true,
      stops: [
        { name: 'Casa', lat: -37.32, lon: -59.15 },
        { name: '', lat: -37.33, lon: -59.14 },
        { name: 'Oficina', lat: -37.34, lon: -59.13 },
      ],
      createdAt: 1234,
    });
    expect(trip).not.toBeNull();
    expect(trip?.name).toBe('Al trabajo');
    expect(trip?.preference).toBe('fast');
    expect(trip?.roundTrip).toBe(true);
    expect(trip?.stops).toHaveLength(3);
    expect(trip?.stops[1].name).toBe('Destino');
    expect(trip?.createdAt).toBe(1234);
  });

  it('rechaza viajes sin dos paradas o con coordenadas inválidas', () => {
    expect(normalizePlannedTrip(null)).toBeNull();
    expect(normalizePlannedTrip({ stops: [{ lat: 0, lon: 0 }] })).toBeNull();
    expect(normalizePlannedTrip({ stops: [{ lat: 95, lon: 0 }, { lat: 0, lon: 0 }] })).toBeNull();
    expect(normalizePlannedTrip({ stops: [{ lat: 0, lon: 0 }, { name: 'B' }] })).toBeNull();
  });

  it('arma un viaje programado para repetir un viaje grabado desde el track', () => {
    const trip = plannedTripFromTripLike(
      {
        routeName: 'Parque',
        track: [
          { t: 0, v: 0 },
          { lat: -37.319, lon: -59.156 },
          { lat: -37.325, lon: -59.150 },
          { lat: -37.33, lon: -59.14 },
        ],
      },
      { start: 'Inicio', end: 'Destino' },
      5000,
    );
    expect(trip?.name).toBe('Parque');
    expect(trip?.stops).toEqual([
      { name: 'Inicio', lat: -37.319, lon: -59.156 },
      { name: 'Parque', lat: -37.33, lon: -59.14 },
    ]);
    expect(trip?.createdAt).toBe(5000);
  });

  it('usa las paradas guardadas cuando el viaje las trae', () => {
    const trip = plannedTripFromTripLike({
      routeName: 'Con paradas',
      track: [{ lat: -37.3, lon: -59.1 }, { lat: -37.4, lon: -59.2 }],
      routeStops: [
        { name: 'A', lat: -37.31, lon: -59.11 },
        { name: 'B', lat: -37.32, lon: -59.12 },
        { name: 'C', lat: -37.33, lon: -59.13 },
      ],
    });
    expect(trip?.stops.map((s) => s.name)).toEqual(['A', 'B', 'C']);
  });

  it('no permite repetir un viaje sin recorrido real', () => {
    expect(plannedTripFromTripLike({ routeName: 'Libre', track: [{ lat: -37.32, lon: -59.15 }] })).toBeNull();
    expect(
      plannedTripFromTripLike({
        track: [
          { lat: -37.32, lon: -59.15 },
          { lat: -37.32, lon: -59.15 },
        ],
      }),
    ).toBeNull();
  });

  it('convierte el viaje programado en borrador y resumen legibles', () => {
    const trip = normalizePlannedTrip({
      name: 'Ida',
      stops: [
        { name: 'Casa', lat: -37.32, lon: -59.15 },
        { name: 'Kiosco', lat: -37.325, lon: -59.145 },
        { name: 'Oficina', lat: -37.33, lon: -59.14 },
      ],
    });
    expect(trip).not.toBeNull();
    if (!trip) return;
    const draft = plannedTripDraft(trip);
    expect(draft.waypoints).toHaveLength(3);
    expect(draft.waypoints[0].label).toBe('Casa');
    expect(draft.waypoints[2].lon).toBe(-59.14);
    expect(draft.optimizeOrder).toBe(false);
    expect(plannedTripSummary(trip)).toBe('Casa → Oficina +1');
  });
});
