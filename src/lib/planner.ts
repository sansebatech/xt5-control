import type {
  LegSummary,
  MarkerSpec,
  PlanResult,
  PreferredPreference,
  RouteOption,
  ScooterSettings,
  Waypoint,
  WeatherUsed,
  WeatherSnapshot,
} from '../types';
import { PlannerError } from '../types';
import { fetchBrouterLeg, type RawRoute } from './brouter';
import { shortPlaceName } from './format';
import { optimizeWaypointOrder, type OptimizationResult } from './optimizer';
import { optimizeOfflineOrder, routeOfflineLeg } from './offlineRouting';
import { isOfflineRequested } from './offlineMode';
import { t } from './i18n';
import { buildRouteOption, type LegMeta } from './scooter';
import { wetnessFromWeather } from './weather';

export interface PlanRequest {
  waypoints: Waypoint[];
  roundTrip: boolean;
  optimizeOrder: boolean;
  preference: PreferredPreference;
  settings: ScooterSettings;
  weather: WeatherSnapshot | null;
  /** Fuerza el motor offline del pack aunque haya red (botón "Calcular sin conexión"). */
  forceOffline?: boolean;
}

function isResolved(w: Waypoint): w is Waypoint & { lon: number; lat: number } {
  return typeof w.lon === 'number' && typeof w.lat === 'number' && Number.isFinite(w.lon) && Number.isFinite(w.lat);
}

interface OrderedPoint {
  waypoint: Waypoint & { lon: number; lat: number };
  marker: MarkerSpec;
}

function buildMarkers(ordered: Waypoint[], roundTrip: boolean): OrderedPoint[] {
  const points: OrderedPoint[] = [];
  let stopNumber = 0;
  ordered.forEach((waypoint, index) => {
    if (!isResolved(waypoint)) throw new PlannerError('Hay un punto sin ubicación.', 'unresolved_point');
    let kind: MarkerSpec['kind'];
    let id: string;
    let text: string;
    if (index === 0) {
      kind = 'start';
      id = 'm-start';
      text = 'A';
    } else if (roundTrip) {
      kind = 'stop';
      stopNumber += 1;
      id = `m-${stopNumber}`;
      text = String(stopNumber);
    } else if (index === ordered.length - 1) {
      kind = 'end';
      id = 'm-end';
      text = 'B';
    } else {
      kind = 'stop';
      stopNumber += 1;
      id = `m-${stopNumber}`;
      text = String(stopNumber);
    }
    points.push({
      waypoint,
      marker: {
        id,
        text,
        name: waypoint.label || shortPlaceName(waypoint.name || 'Punto'),
        lon: waypoint.lon,
        lat: waypoint.lat,
        kind,
      },
    });
  });
  return points;
}

async function mapWithConcurrency<T, R>(items: T[], limit: number, worker: (item: T, index: number) => Promise<R>): Promise<R[]> {
  const results = new Array<R>(items.length);
  let next = 0;
  const runners = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const current = next;
      next += 1;
      results[current] = await worker(items[current], current);
    }
  });
  await Promise.all(runners);
  return results;
}

function routeKey(raw: RawRoute): string {
  const first = raw.geometry[0];
  const last = raw.geometry[raw.geometry.length - 1];
  return `${Math.round(raw.distanceM / 10)}|${raw.geometry.length}|${first?.[0].toFixed(5)},${first?.[1].toFixed(5)}|${last?.[0].toFixed(5)},${last?.[1].toFixed(5)}`;
}

function pickBadges(options: RouteOption[]): RouteOption[] {
  if (options.length === 0) return options;
  const feasible = options.filter((o) => o.feasible);
  const pool = feasible.length > 0 ? feasible : options;

  let selected: RouteOption;
  if (feasible.length > 0) {
    selected = feasible.reduce((best, o) => (o.timeS < best.timeS ? o : best), feasible[0]);
  } else {
    selected = options.reduce((best, o) => (o.energyWh < best.energyWh ? o : best), options[0]);
  }

  const minTime = pool.reduce((best, o) => (o.timeS < best.timeS ? o : best), pool[0]);
  const minEnergy = options.reduce((best, o) => (o.energyWh < best.energyWh ? o : best), options[0]);
  const maxBike = options.reduce((best, o) => (o.bikeInfraShare > best.bikeInfraShare ? o : best), options[0]);

  const others = options.filter((o) => o.id !== selected.id);
  others.sort((a, b) => {
    if (a.feasible !== b.feasible) return a.feasible ? -1 : 1;
    const diff = a.timeS - b.timeS;
    if (Math.abs(diff) > 5) return diff;
    return a.energyWh - b.energyWh;
  });

  const ordered = [selected, ...others];
  for (const option of ordered) {
    option.isRecommended = option.id === selected.id;
    if (option.id === selected.id) {
      option.badge = feasible.length > 0 ? 'Recomendada' : 'Menor consumo';
    } else if (options.length === 1) {
      option.badge = 'Única opción';
    } else if (option.id === minEnergy.id && option.energyWh < selected.energyWh - 3) {
      option.badge = 'Menor consumo';
    } else if (option.id === minTime.id) {
      option.badge = 'Más rápida';
    } else if (option.id === maxBike.id && option.bikeInfraShare > selected.bikeInfraShare + 0.04) {
      option.badge = 'Más ciclovías';
    } else {
      option.badge = 'Alternativa';
    }
  }
  return ordered;
}

function buildTitle(ordered: Waypoint[], roundTrip: boolean): string {
  const first = shortPlaceName(ordered[0]?.label || ordered[0]?.name || 'Inicio');
  const last = shortPlaceName(ordered[ordered.length - 1]?.label || ordered[ordered.length - 1]?.name || 'Destino');
  if (roundTrip) {
    const via = ordered.length > 1 ? shortPlaceName(ordered[1].label || ordered[1].name) : first;
    return ordered.length > 1 ? t('plan.titleRound', { via }) : t('plan.titleRound', { via: first });
  }
  return t('plan.titlePointToPoint', { from: first, to: last });
}

export async function planTrip(request: PlanRequest): Promise<PlanResult> {
  const { settings, weather, preference, roundTrip, optimizeOrder } = request;
  const offlineRequested = Boolean(request.forceOffline) || isOfflineRequested();
  if (request.waypoints.length < 2) {
    throw new PlannerError('Necesitás al menos un punto de partida y un destino.', 'not_enough_points');
  }
  if (request.waypoints.some((w) => !isResolved(w))) {
    throw new PlannerError('Hay puntos sin ubicación. Elegí una dirección de la lista o marcalos en el mapa.', 'unresolved_point');
  }
  const resolved = request.waypoints as Array<Waypoint & { lon: number; lat: number }>;

  // 1. Orden de visitas. En modo offline no tocamos OSRM: orden local sin red.
  let ordered: Array<Waypoint & { lon: number; lat: number }> = [...resolved];
  let optimization: OptimizationResult = { orderedWaypoints: ordered, reordered: false, savedSeconds: 0, method: null };
  if (optimizeOrder) {
    if (offlineRequested) {
      optimization = optimizeOfflineOrder(resolved, roundTrip);
    } else {
      optimization = await optimizeWaypointOrder(resolved, roundTrip);
    }
    ordered = optimization.orderedWaypoints as Array<Waypoint & { lon: number; lat: number }>;
  }

  // 2. Marcadores y secuencia de tramos.
  const orderedPoints = buildMarkers(ordered, roundTrip);
  const markers: MarkerSpec[] = orderedPoints.map((p) => p.marker);
  const sequence: OrderedPoint[] = roundTrip ? [...orderedPoints, orderedPoints[0]] : orderedPoints;
  const legMetas: LegMeta[] = [];
  for (let i = 0; i < sequence.length - 1; i += 1) {
    legMetas.push({
      fromMarkerId: sequence[i].marker.id,
      toMarkerId: sequence[i + 1].marker.id,
      fromName: sequence[i].marker.name,
      toName: sequence[i + 1].marker.name,
    });
  }

  // 3. Trazado. Una sola pierna: pedimos alternativas. Varias paradas: una ruta por tramo.
  const singleLeg = sequence.length === 2;
  let candidates: Array<{ rawRoutes: RawRoute[]; alternativeIdx: number }> = [];
  let source: 'online' | 'offline' = 'online';

  const routeOnline = async (): Promise<Array<{ rawRoutes: RawRoute[]; alternativeIdx: number }>> => {
    const onlineCandidates: Array<{ rawRoutes: RawRoute[]; alternativeIdx: number }> = [];
    if (singleLeg) {
      const from = sequence[0].waypoint;
      const to = sequence[1].waypoint;
      const settled = await Promise.allSettled(
        [0, 1, 2].map((alternativeIdx) => fetchBrouterLeg(from, to, preference, alternativeIdx)),
      );
      let firstError: unknown = null;
      const seen = new Set<string>();
      settled.forEach((result, alternativeIdx) => {
        if (result.status === 'fulfilled') {
          const key = routeKey(result.value);
          if (!seen.has(key)) {
            seen.add(key);
            onlineCandidates.push({ rawRoutes: [result.value], alternativeIdx });
          }
        } else if (firstError === null) {
          firstError = result.reason;
        }
      });
      if (onlineCandidates.length === 0) {
        if (firstError instanceof PlannerError) throw firstError;
        throw new PlannerError('No pudimos calcular la ruta. Probá de nuevo en unos segundos.', 'no_route');
      }
      return onlineCandidates;
    }
    const rawRoutes = await mapWithConcurrency(legMetas, 3, async (leg, index) => {
      try {
        return await fetchBrouterLeg(sequence[index].waypoint, sequence[index + 1].waypoint, preference, 0);
      } catch (error) {
        if (error instanceof PlannerError) {
          throw new PlannerError(
            `No pudimos calcular el tramo ${index + 1} (${leg.fromName} a ${leg.toName}). ${error.message}`,
            error.code,
          );
        }
        throw error;
      }
    });
    onlineCandidates.push({ rawRoutes, alternativeIdx: 0 });
    return onlineCandidates;
  };

  const routeOffline = async (): Promise<Array<{ rawRoutes: RawRoute[]; alternativeIdx: number }>> => {
    const rawRoutes = await mapWithConcurrency(legMetas, 1, async (leg, index) => {
      try {
        return await routeOfflineLeg(sequence[index].waypoint, sequence[index + 1].waypoint, preference);
      } catch (error) {
        if (error instanceof PlannerError) {
          if (legMetas.length === 1) throw error;
          throw new PlannerError(
            `No pudimos calcular el tramo ${index + 1} (${leg.fromName} a ${leg.toName}). ${error.message}`,
            error.code,
          );
        }
        throw error;
      }
    });
    return [{ rawRoutes, alternativeIdx: 0 }];
  };

  if (offlineRequested) {
    candidates = await routeOffline();
    source = 'offline';
  } else {
    try {
      candidates = await routeOnline();
    } catch (onlineError) {
      try {
        candidates = await routeOffline();
        source = 'offline';
      } catch (offlineError) {
        const onlineCode = onlineError instanceof PlannerError ? onlineError.code : '';
        const networkish =
          !(onlineError instanceof PlannerError) || ['brouter_network', 'brouter_http'].includes(onlineCode);
        if (networkish && offlineError instanceof PlannerError) throw offlineError;
        throw onlineError;
      }
    }
  }

  // 4. Modelo del XT5.
  const weatherUsed: WeatherUsed =
    settings.useWeather && weather
      ? {
          temperatureC: weather.temperatureC,
          windSpeedKmh: weather.windSpeedKmh,
          windDirectionDeg: weather.windDirectionDeg,
          precipitationMm: weather.precipitationMm,
          precipitationProbabilityPct: weather.precipitationProbabilityPct ?? 0,
          wetness: wetnessFromWeather({
            precipitationMm: weather.precipitationMm,
            precipitationProbabilityPct: weather.precipitationProbabilityPct,
            weatherCode: weather.weatherCode,
          }),
          forecastFor: weather.forecastFor ?? null,
          source: weather.isForecast ? 'forecast' : 'live',
        }
      : {
          temperatureC: 20,
          windSpeedKmh: 0,
          windDirectionDeg: 0,
          precipitationMm: 0,
          precipitationProbabilityPct: 0,
          wetness: 0,
          forecastFor: null,
          source: 'assumed',
        };

  const options: RouteOption[] = [];
  for (const candidate of candidates) {
    try {
      const option = buildRouteOption({
        rawRoutes: candidate.rawRoutes,
        legMetas,
        preference,
        alternativeIdx: candidate.alternativeIdx,
        settings,
        weather: weatherUsed,
      });
      options.push(option);
    } catch {
      // Una alternativa inválida no invalida las demás.
    }
  }
  if (options.length === 0) {
    throw new PlannerError('No pudimos estimar el recorrido con el modelo del XT5. Probá con otros puntos.', 'model_failed');
  }

  const ranked = pickBadges(options);
  const planWaypoints = ordered.map((w) => ({ ...w }));
  const title = buildTitle(planWaypoints, roundTrip);

  return {
    id: `plan-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    createdAt: Date.now(),
    title,
    plan: {
      waypoints: planWaypoints,
      roundTrip,
      optimizeOrder,
      preference,
    },
    settings: { ...settings },
    weather: settings.useWeather ? weather : null,
    weatherUsed,
    options: ranked,
    selectedOptionId: ranked[0].id,
    markers,
    optimization: {
      applied: Boolean(optimization.method),
      reordered: optimization.reordered,
      savedSeconds: Math.round(optimization.savedSeconds),
      method: optimization.method,
    },
    finalOrderIds: ordered.map((w) => w.id),
    source,
  };
}

export { buildMarkers, pickBadges };
export type { LegSummary };
