/**
 * Decide si al terminar un viaje conviene confirmar antes de guardarlo:
 * - 'empty': casi no se registró movimiento (menos de 50 m) — típico de una prueba o un inicio accidental.
 * - 'incomplete': había una ruta planificada y no se recorrió al menos el 85 % (no se llegó al destino).
 */
export type TripStopWarning =
  | { kind: 'empty'; traveledM: number; plannedM: number }
  | { kind: 'incomplete'; traveledM: number; plannedM: number }
  | null;

export const TRIP_MIN_DISTANCE_M = 50;
export const TRIP_PLANNED_COMPLETION_RATIO = 0.85;
export const TRIP_PLANNED_MIN_M = 200;

export function tripStopWarning(input: {
  distanceM?: number | null;
  plannedDistanceM?: number | null;
  /** El servicio llegó a la última parada; no avisar recorrido incompleto aunque el trayecto real haya sido más corto. */
  routeCompleted?: boolean;
}): TripStopWarning {
  const plannedM = Math.max(0, Number(input.plannedDistanceM) || 0);
  const traveledM = Math.max(0, Number(input.distanceM) || 0);
  if (traveledM < TRIP_MIN_DISTANCE_M) {
    return { kind: 'empty', traveledM, plannedM };
  }
  if (
    !input.routeCompleted &&
    plannedM >= TRIP_PLANNED_MIN_M &&
    traveledM < plannedM * TRIP_PLANNED_COMPLETION_RATIO
  ) {
    return { kind: 'incomplete', traveledM, plannedM };
  }
  return null;
}
