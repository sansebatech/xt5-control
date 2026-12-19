import type { Waypoint } from '../types';

const OSRM_TABLE_BASE = 'https://routing.openstreetmap.de/routed-bike/table/v1/bike/';

export interface MatrixResult {
  durations: number[][];
  distances: number[][];
  method: 'osrm' | 'straight';
}

export interface OptimizationResult {
  orderedWaypoints: Waypoint[];
  reordered: boolean;
  savedSeconds: number;
  method: 'osrm' | 'straight' | 'offline' | null;
}

function haversineM(a: { lon: number; lat: number }, b: { lon: number; lat: number }): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLon = toRad(b.lon - a.lon);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

function straightMatrix(points: Array<{ lon: number; lat: number }>): MatrixResult {
  const n = points.length;
  const durations = Array.from({ length: n }, () => Array<number>(n).fill(0));
  const distances = Array.from({ length: n }, () => Array<number>(n).fill(0));
  for (let i = 0; i < n; i += 1) {
    for (let j = 0; j < n; j += 1) {
      if (i === j) continue;
      const d = haversineM(points[i], points[j]);
      distances[i][j] = d;
      durations[i][j] = d / 5;
    }
  }
  return { durations, distances, method: 'straight' };
}

export async function fetchBikeMatrix(points: Array<{ lon: number; lat: number }>): Promise<MatrixResult> {
  const coords = points.map((p) => `${p.lon.toFixed(6)},${p.lat.toFixed(6)}`).join(';');
  const url = `${OSRM_TABLE_BASE}${coords}?annotations=duration,distance`;
  try {
    const response = await fetchWithTimeout(url, 14000);
    if (!response.ok) throw new Error(`OSRM ${response.status}`);
    const data = (await response.json()) as {
      code?: string;
      durations?: Array<Array<number | null>>;
      distances?: Array<Array<number | null>>;
    };
    if (data.code !== 'Ok' || !Array.isArray(data.durations)) throw new Error('Matriz OSRM inválida');
    const fallback = straightMatrix(points);
    const n = points.length;
    const durations = fallback.durations.map((row, i) =>
      row.map((fallbackValue, j) => {
        const value = data.durations?.[i]?.[j];
        return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : fallbackValue;
      }),
    );
    const distances = fallback.distances.map((row, i) =>
      row.map((fallbackValue, j) => {
        const value = data.distances?.[i]?.[j];
        return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : fallbackValue;
      }),
    );
    if (durations.length !== n || distances.length !== n) throw new Error('Tamaño de matriz inválido');
    return { durations, distances, method: 'osrm' };
  } catch {
    return straightMatrix(points);
  }
}

async function fetchWithTimeout(url: string, timeoutMs: number): Promise<Response> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { signal: controller.signal });
  } finally {
    window.clearTimeout(timer);
  }
}

/**
 * Resuelve el orden óptimo de visitas para una ruta que empieza en 0 y termina en `endIndex`.
 * `matrix[a][b]` es el costo (segundos) de ir de a hacia b. Devuelve los índices de visitas en orden.
 */
export function solveVisitOrder(visitIndices: number[], durationMatrix: number[][], endIndex: number): number[] {
  const n = visitIndices.length;
  if (n <= 1) return [...visitIndices];
  const full = (1 << n) - 1;
  const dp = new Float64Array((1 << n) * n);
  dp.fill(Infinity);
  const parent = new Int8Array((1 << n) * n);
  parent.fill(-1);

  for (let j = 0; j < n; j += 1) {
    dp[(1 << j) * n + j] = durationMatrix[0][visitIndices[j]];
  }

  for (let mask = 1; mask <= full; mask += 1) {
    for (let last = 0; last < n; last += 1) {
      if (!(mask & (1 << last))) continue;
      const current = dp[mask * n + last];
      if (!Number.isFinite(current)) continue;
      const remaining = full ^ mask;
      for (let next = 0; next < n; next += 1) {
        if (!(remaining & (1 << next))) continue;
        const nextMask = mask | (1 << next);
        const candidate = current + durationMatrix[visitIndices[last]][visitIndices[next]];
        const cell = nextMask * n + next;
        if (candidate < dp[cell]) {
          dp[cell] = candidate;
          parent[cell] = last;
        }
      }
    }
  }

  let bestLast = 0;
  let bestCost = Infinity;
  for (let last = 0; last < n; last += 1) {
    const cost = dp[full * n + last] + durationMatrix[visitIndices[last]][endIndex];
    if (cost < bestCost) {
      bestCost = cost;
      bestLast = last;
    }
  }

  const order: number[] = [];
  let mask = full;
  let last = bestLast;
  while (last >= 0) {
    order.push(visitIndices[last]);
    const prev = parent[mask * n + last];
    mask ^= 1 << last;
    last = prev;
  }
  order.reverse();
  return order;
}

export async function optimizeWaypointOrder(waypoints: Waypoint[], roundTrip: boolean): Promise<OptimizationResult> {
  const resolved = waypoints.filter((w) => w.lon !== null && w.lat !== null);
  if (resolved.length !== waypoints.length) {
    return { orderedWaypoints: waypoints, reordered: false, savedSeconds: 0, method: null };
  }
  const visitIndices = roundTrip
    ? waypoints.map((_, index) => index).slice(1)
    : waypoints.map((_, index) => index).slice(1, -1);
  const endIndex = roundTrip ? 0 : waypoints.length - 1;

  if (visitIndices.length < 2) {
    return { orderedWaypoints: waypoints, reordered: false, savedSeconds: 0, method: null };
  }

  const points = waypoints.map((w) => ({ lon: w.lon as number, lat: w.lat as number }));
  const matrix = await fetchBikeMatrix(points);
  const optimizedOrder = solveVisitOrder(visitIndices, matrix.durations, endIndex);

  const orderCost = (order: number[]) => {
    let total = 0;
    let current = 0;
    for (const idx of order) {
      total += matrix.durations[current][idx];
      current = idx;
    }
    total += matrix.durations[current][endIndex];
    return total;
  };

  const originalCost = orderCost(visitIndices);
  const optimizedCost = orderCost(optimizedOrder);
  const savedSeconds = Math.max(0, originalCost - optimizedCost);
  const reordered = optimizedOrder.some((value, index) => value !== visitIndices[index]);

  const orderedWaypoints = [...waypoints];
  optimizedOrder.forEach((waypointIndex, position) => {
    orderedWaypoints[position + 1] = waypoints[waypointIndex];
  });

  return { orderedWaypoints, reordered, savedSeconds, method: matrix.method };
}
