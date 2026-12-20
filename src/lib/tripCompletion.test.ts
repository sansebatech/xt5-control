import { describe, expect, it } from 'vitest';
import { tripStopWarning } from './tripCompletion';

describe('tripStopWarning', () => {
  it('marca como vacío un viaje libre con menos de 50 m', () => {
    expect(tripStopWarning({ distanceM: 0, plannedDistanceM: 0 })).toEqual({
      kind: 'empty',
      traveledM: 0,
      plannedM: 0,
    });
    expect(tripStopWarning({ distanceM: 35, plannedDistanceM: 0 })?.kind).toBe('empty');
  });

  it('avisa si había ruta planificada y no se llegó al destino', () => {
    expect(tripStopWarning({ distanceM: 1200, plannedDistanceM: 5000 })).toEqual({
      kind: 'incomplete',
      traveledM: 1200,
      plannedM: 5000,
    });
  });

  it('no molesta cuando el viaje planificado se completó o casi', () => {
    expect(tripStopWarning({ distanceM: 4600, plannedDistanceM: 5000 })).toBeNull();
    expect(tripStopWarning({ distanceM: 5100, plannedDistanceM: 5000 })).toBeNull();
  });

  it('no avisa incompleto si el servicio llegó a la última parada aunque el camino real fue más corto', () => {
    expect(
      tripStopWarning({ distanceM: 2594, plannedDistanceM: 3179, routeCompleted: true }),
    ).toBeNull();
    expect(
      tripStopWarning({ distanceM: 2594, plannedDistanceM: 3179, routeCompleted: false })?.kind,
    ).toBe('incomplete');
  });

  it('no pide confirmación en un viaje libre con recorrido real', () => {
    expect(tripStopWarning({ distanceM: 900, plannedDistanceM: 0 })).toBeNull();
    expect(tripStopWarning({ distanceM: 60, plannedDistanceM: 0 })).toBeNull();
  });

  it('tolera rutas planificadas muy cortas', () => {
    expect(tripStopWarning({ distanceM: 80, plannedDistanceM: 150 })).toBeNull();
  });
});
