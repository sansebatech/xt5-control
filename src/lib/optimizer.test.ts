import { describe, expect, it } from 'vitest';
import { solveVisitOrder } from './optimizer';

describe('orden óptimo de paradas', () => {
  it('encuentra el orden de menor costo para una vuelta con tres visitas', () => {
    // 0 = inicio, 1..3 = visitas. La matriz favorece 0 -> 2 -> 1 -> 3 -> 0.
    const matrix = [
      [0, 10, 1, 10, 0],
      [10, 0, 2, 1, 1],
      [1, 2, 0, 8, 10],
      [10, 1, 8, 0, 2],
      [0, 1, 10, 2, 0],
    ];
    // Índices de la matriz: 0 inicio, 1 visita A, 2 visita B, 3 visita C, 4 fin (inicio)
    const order = solveVisitOrder([1, 2, 3], matrix, 4);
    expect(order).toEqual([2, 1, 3]);
  });

  it('mantiene el orden si ya es óptimo en una ruta abierta', () => {
    const matrix = [
      [0, 5, 20, 30],
      [5, 0, 4, 20],
      [20, 4, 0, 3],
      [30, 20, 3, 0],
    ];
    const order = solveVisitOrder([1, 2], matrix, 3);
    expect(order).toEqual([1, 2]);
  });

  it('con una sola visita no cambia nada', () => {
    expect(solveVisitOrder([1], [[0, 1], [1, 0]], 0)).toEqual([1]);
  });
});
