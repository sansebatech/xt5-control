import type {
  InfraClass,
  LegSummary,
  LngLat,
  LngLatEle,
  PreferredPreference,
  ProfilePoint,
  RoadClass,
  RouteOption,
  RouteSegment,
  RouteWarning,
  ScooterSettings,
  SegmentGroup,
  SpeedBand,
  SurfaceClass,
  TerrainBucket,
  WeatherUsed,
} from '../types';
import type { RawRoute, RawSegment } from './brouter';
import { wetnessFromWeather } from './weather';

/** Reserva mínima de batería (5–40 %); por defecto MODEL.reservePct (15 %). */
function clampReservePct(value: unknown): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return MODEL.reservePct;
  return Math.min(40, Math.max(5, Math.round(n)));
}

function streetNameFromTags(tags: Record<string, string>): string | undefined {
  const raw = (tags.name || tags['name:es'] || '').trim();
  if (!raw) return undefined;
  const cleaned = raw.replace(/_/g, ' ').replace(/\s+/g, ' ').trim();
  return cleaned || undefined;
}

export const XT5_SPECS = {
  scooterMassKg: 32,
  motorPowerW: 1600,
  batteryVoltageV: 48,
  batteryAh: 15,
  nominalWh: 720,
  topSpeedKmh: 50,
  maxLoadKg: 120,
  claimedRangeKm: '45 a 50 km',
  wheelInches: 11,
  maxSlopeDeg: 20,
  chargerVolts: 54.6,
  chargerAmps: 2,
  chargeHours: 7,
} as const;

export const MODEL = {
  usableFraction: 0.9,
  efficiency: 0.78,
  cdaM2: 0.6,
  crr: 0.016,
  auxPowerW: 30,
  chargerEffectiveW: 100,
  reservePct: 15,
  lowBatteryPct: 10,
  smoothingSigmaM: 80,
  eventClusterM: 35,
  slopeOverMaxDeg: 20,
  /** Penalización por lluvia (multiplicada por la intensidad 0–1). */
  rainCrrFactor: 0.22,
  rainSpeedFactor: 0.07,
  rainEfficiencyLoss: 0.08,
} as const;

const G = 9.81;

export const INFRA_META: Record<InfraClass, { label: string; color: string }> = {
  bike: { label: 'Ciclovía o carril bici', color: '#FF6A1A' },
  quiet: { label: 'Calles residenciales', color: '#FFB25C' },
  avenue: { label: 'Avenidas', color: '#D9572B' },
  other: { label: 'Otros tramos', color: '#8B8880' },
};

export const SURFACE_LABELS: Record<SurfaceClass, string> = {
  asphalt: 'Asfalto',
  concrete: 'Hormigón',
  paving: 'Losetas',
  cobblestone: 'Adoquín o empedrado',
  unpaved: 'Tierra o ripio',
  rough: 'Terreno suelto',
  steps: 'Escaleras',
  ferry: 'Ferry',
  unknown: 'Sin dato de superficie',
};

export const ROAD_BAND_LABELS: Record<SpeedBand, { label: string; range: string; color: string }> = {
  fast: { label: 'Rápido', range: '35 km/h o más', color: '#FF7A2F' },
  mid: { label: 'Ritmo normal', range: '20 a 34 km/h', color: '#FFB25C' },
  slow: { label: 'Lento', range: 'menos de 20 km/h', color: '#D9572B' },
};

interface WayClassification {
  road: RoadClass;
  surface: SurfaceClass;
  infra: InfraClass;
  label: string;
  hasBikeLane: boolean;
}

const ROAD_CLASSES: RoadClass[] = [
  'cycleway',
  'residential',
  'living_street',
  'tertiary',
  'secondary',
  'primary',
  'trunk',
  'motorway',
  'service',
  'track',
  'path',
  'footway',
  'pedestrian',
  'steps',
  'ferry',
  'other',
];

function roadFromTags(tags: Record<string, string>): RoadClass {
  if (tags.route === 'ferry') return 'ferry';
  const highway = (tags.highway || '').toLowerCase();
  const normalized = highway.replace(/_link$/, '');
  if (ROAD_CLASSES.includes(normalized as RoadClass)) return normalized as RoadClass;
  if (['unclassified', 'road', 'busway', 'construction'].includes(normalized)) return 'other';
  return 'other';
}

function surfaceFromTags(tags: Record<string, string>, road: RoadClass): SurfaceClass {
  if (road === 'steps') return 'steps';
  if (road === 'ferry') return 'ferry';
  const surface = (tags.surface || '').toLowerCase();
  if (['asphalt', 'chipseal', 'bitmac', 'tarmac'].includes(surface)) return 'asphalt';
  if (surface === 'concrete' || surface === 'concrete:lanes' || surface === 'concrete:plates') return 'concrete';
  if (['paving_stones', 'paved', 'metal', 'wood', 'unhewn_cobblestone'].includes(surface)) return 'paving';
  if (['sett', 'cobblestone', 'cobblestone:flattened', 'rock'].includes(surface)) return 'cobblestone';
  if (['compacted', 'fine_gravel', 'gravel', 'pebblestone', 'unpaved'].includes(surface)) return 'unpaved';
  if (['dirt', 'earth', 'ground', 'mud', 'grass', 'grass_paver', 'sand', 'soil'].includes(surface)) return 'rough';
  return 'unknown';
}

function hastBikeLane(tags: Record<string, string>): boolean {
  const laneValues = new Set(['lane', 'track', 'shared_lane', 'opposite_lane', 'opposite_track']);
  const keys = ['cycleway', 'cycleway:left', 'cycleway:right', 'cycleway:both'];
  return keys.some((key) => laneValues.has((tags[key] || '').toLowerCase()));
}

export function classifyWay(tags: Record<string, string>): WayClassification {
  const road = roadFromTags(tags);
  const surface = surfaceFromTags(tags, road);
  const lane = hastBikeLane(tags);
  let infra: InfraClass;
  if (road === 'cycleway' || lane) infra = 'bike';
  else if (['residential', 'living_street', 'service'].includes(road)) infra = 'quiet';
  else if (['primary', 'secondary', 'tertiary', 'trunk', 'motorway'].includes(road)) infra = 'avenue';
  else infra = 'other';

  let label: string;
  if (road === 'cycleway') label = 'Ciclovía';
  else if (lane) {
    if (['primary', 'secondary', 'tertiary'].includes(road)) label = 'Avenida con ciclovía';
    else if (['residential', 'living_street'].includes(road)) label = 'Calle con ciclovía';
    else if (['trunk', 'motorway'].includes(road)) label = 'Ruta con ciclovía';
    else label = 'Vía con ciclovía';
  } else {
    const labels: Record<RoadClass, string> = {
      cycleway: 'Ciclovía',
      residential: 'Calle residencial',
      living_street: 'Calle compartida',
      tertiary: 'Avenida',
      secondary: 'Avenida',
      primary: 'Avenida principal',
      trunk: 'Ruta o acceso principal',
      motorway: 'Autopista',
      service: 'Calle de servicio',
      track: 'Camino o sendero',
      path: 'Senda',
      footway: 'Vereda',
      pedestrian: 'Peatonal',
      steps: 'Escaleras',
      ferry: 'Ferry',
      other: 'Calle sin clasificar',
    };
    label = labels[road];
  }

  return { road, surface, infra, label, hasBikeLane: lane };
}

function baseSpeedForWay(way: WayClassification, speedCapKmh: number): number {
  const cap = speedCapKmh;
  if (way.road === 'steps') return 2.5;
  if (way.road === 'ferry') return Math.min(cap, 18);
  if (way.road === 'cycleway') return cap;
  if (way.hasBikeLane && ['primary', 'secondary', 'tertiary'].includes(way.road)) return Math.min(cap, 40);
  switch (way.road) {
    case 'residential':
    case 'living_street':
      return Math.min(cap, 30);
    case 'tertiary':
    case 'secondary':
    case 'primary':
      return Math.min(cap, 40);
    case 'trunk':
    case 'motorway':
      return Math.min(cap, 30);
    case 'service':
      return Math.min(cap, 20);
    case 'track':
      return Math.min(cap, 25);
    case 'path':
      return Math.min(cap, 18);
    case 'footway':
      return Math.min(cap, 12);
    case 'pedestrian':
      return Math.min(cap, 10);
    default:
      return Math.min(cap, 25);
  }
}

function surfaceFactor(surface: SurfaceClass): number {
  switch (surface) {
    case 'asphalt':
      return 1;
    case 'concrete':
      return 0.97;
    case 'paving':
      return 0.92;
    case 'cobblestone':
      return 0.72;
    case 'unpaved':
      return 0.62;
    case 'rough':
      return 0.45;
    case 'unknown':
      return 0.9;
    default:
      return 1;
  }
}

function smoothnessFactor(tags: Record<string, string>): number {
  const smoothness = (tags.smoothness || '').toLowerCase();
  switch (smoothness) {
    case 'excellent':
    case 'good':
      return 1;
    case 'intermediate':
      return 0.9;
    case 'bad':
      return 0.68;
    case 'very_bad':
      return 0.5;
    case 'horrible':
      return 0.35;
    case 'impassable':
      return 0.15;
    default:
      return 1;
  }
}

export function capacityFactor(tempC: number): number {
  if (tempC >= 20) return 1 - Math.min(0.06, Math.max(0, tempC - 35) * 0.003);
  return 1 - Math.min(0.28, (20 - tempC) * 0.006);
}

export function coldRollingFactor(tempC: number): number {
  return 1 + Math.min(0.2, Math.max(0, 15 - tempC) * 0.008);
}

export function airDensity(tempC: number): number {
  return 101325 / (287.05 * (273.15 + tempC));
}

function bandForSpeed(speedKmh: number): SpeedBand {
  if (speedKmh >= 35) return 'fast';
  if (speedKmh >= 20) return 'mid';
  return 'slow';
}

function bearingDeg(lon1: number, lat1: number, lon2: number, lat2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const y = Math.sin(toRad(lon2 - lon1)) * Math.cos(toRad(lat2));
  const x = Math.cos(toRad(lat1)) * Math.sin(toRad(lat2)) - Math.sin(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.cos(toRad(lon2 - lon1));
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

interface NodeEffect {
  delayS: number;
  stopEnergyFactor: number;
  signal: boolean;
}

function nodeEffect(tags: Record<string, string>): NodeEffect | null {
  const hw = (tags.highway || '').toLowerCase();
  const crossing = (tags.crossing || '').toLowerCase();
  if (hw === 'traffic_signals' || crossing === 'traffic_signals') {
    return { delayS: 12, stopEnergyFactor: 0.8, signal: true };
  }
  if (hw === 'crossing') return { delayS: 4, stopEnergyFactor: 0.35, signal: false };
  if (hw === 'stop') return { delayS: 3, stopEnergyFactor: 0.5, signal: false };
  if (hw === 'give_way') return { delayS: 1.5, stopEnergyFactor: 0.4, signal: false };
  if (tags.traffic_calming) return { delayS: 1, stopEnergyFactor: 0.25, signal: false };
  return null;
}

/** Suaviza las cotas para que el ruido de 1 m del DEM no invente pendientes de 20 %. */
function smoothElevations(elevations: number[], cumulativeM: number[]): number[] {
  const sigma = MODEL.smoothingSigmaM;
  const reach = sigma * 2.6;
  return elevations.map((_, j) => {
    let weightSum = 0;
    let valueSum = 0;
    const center = cumulativeM[j];
    for (let k = 0; k < elevations.length; k += 1) {
      const delta = cumulativeM[k] - center;
      if (Math.abs(delta) > reach) continue;
      const w = Math.exp(-(delta * delta) / (2 * sigma * sigma));
      weightSum += w;
      valueSum += w * elevations[k];
    }
    return weightSum > 0 ? valueSum / weightSum : elevations[j];
  });
}

export interface LegMeta {
  fromMarkerId: string;
  toMarkerId: string;
  fromName: string;
  toName: string;
}

export interface BuildOptionInput {
  rawRoutes: RawRoute[];
  legMetas: LegMeta[];
  preference: PreferredPreference;
  alternativeIdx: number;
  settings: ScooterSettings;
  weather: WeatherUsed;
}

export function buildRouteOption(input: BuildOptionInput): RouteOption {
  const { rawRoutes, legMetas, preference, alternativeIdx, settings, weather } = input;
  if (rawRoutes.length === 0 || rawRoutes.length !== legMetas.length) {
    throw new Error('Los tramos de la ruta no coinciden con las paradas.');
  }

  const tempC = weather.temperatureC;
  const wetness = Math.min(
    1,
    Math.max(
      0,
      typeof weather.wetness === 'number'
        ? weather.wetness
        : wetnessFromWeather({
            precipitationMm: weather.precipitationMm,
            precipitationProbabilityPct: weather.precipitationProbabilityPct,
          }),
    ),
  );
  const totalMass = XT5_SPECS.scooterMassKg + settings.riderKg + settings.cargoKg;
  const usableWh = XT5_SPECS.nominalWh * MODEL.usableFraction * (settings.batteryHealthPct / 100) * capacityFactor(tempC);
  const rho = airDensity(tempC);
  // Con lluvia sube la resistencia a la rodadura, el agua resta eficiencia y se maneja más despacio.
  const crr = MODEL.crr * coldRollingFactor(tempC) * (1 + MODEL.rainCrrFactor * wetness);
  const efficiency = MODEL.efficiency * (1 - MODEL.rainEfficiencyLoss * wetness);
  const wetSpeedFactor = 1 - MODEL.rainSpeedFactor * wetness;
  const maxMechW = XT5_SPECS.motorPowerW * efficiency;
  const windMps = weather.windSpeedKmh / 3.6;
  const windFromDeg = weather.windDirectionDeg;

  const segments: RouteSegment[] = [];
  const legs: LegSummary[] = [];
  const profile: ProfilePoint[] = [];
  let cumulativeM = 0;
  let cumulativeTimeS = 0;
  let cumulativeMovingS = 0;
  let cumulativeDelayS = 0;
  let cumulativeEnergyWh = 0;
  let elevationGainM = 0;
  let elevationLossM = 0;
  let maxSlopePct = -Infinity;
  let minSlopePct = Infinity;
  let maxSlopeLengthM = 0;
  let maxSlopeSegmentM = 0;
  let maxSpeedKmh = 0;
  let totalDistanceM = 0;
  let signalCount = 0;
  let exposedDistanceM = 0;
  let stepsM = 0;
  let trunkM = 0;
  let motorwayM = 0;
  let segmentId = 0;

  const allGeometry: LngLat[] = [];
  let legTimeStartS = 0;

  rawRoutes.forEach((raw, legIndex) => {
    const legMeta = legMetas[legIndex];
    const legStartM = cumulativeM;
    const legStartTimeS = legTimeStartS;
    const legEnergyStart = cumulativeEnergyWh;
    const legBatteryStart = settings.batteryPct - (legEnergyStart / usableWh) * 100;
    const legSegments: RouteSegment[] = [];
    let lastStopEventAtM = -Infinity;

    // 1. Cotas en los bordes de cada segmento y pendientes suavizadas.
    const n = raw.segments.length;
    const distances = raw.segments.map((s) => s.distanceM);
    const boundaries: number[] = [legStartM];
    for (let i = 0; i < n; i += 1) boundaries.push(boundaries[i] + distances[i]);
    const elevations: number[] = [0];
    const firstEle = raw.segments[0]?.geometry[0]?.[2];
    elevations[0] = typeof firstEle === 'number' && Number.isFinite(firstEle) ? firstEle : raw.segments[0]?.elevationEndM ?? 0;
    for (let i = 0; i < n; i += 1) elevations.push(raw.segments[i].elevationEndM);
    const smooth = smoothElevations(elevations, boundaries);

    if (profile.length === 0) {
      profile.push({
        distM: 0,
        eleM: Math.round(smooth[0]),
        batteryPct: legBatteryStart,
        speedKmh: 0,
        slopePct: 0,
        lon: allGeometry[0]?.[0] ?? raw.segments[0].geometry[0][0],
        lat: allGeometry[0]?.[1] ?? raw.segments[0].geometry[0][1],
      });
    }

    raw.segments.forEach((rawSeg: RawSegment, i: number) => {
      const distanceM = rawSeg.distanceM;
      if (distanceM <= 0) return;
      const way = classifyWay(rawSeg.wayTags);
      const slopePct = Math.max(-45, Math.min(45, ((smooth[i + 1] - smooth[i]) / distanceM) * 100));
      const slope = slopePct / 100;
      const startM = cumulativeM;

      let baseSpeed = baseSpeedForWay(way, settings.speedCapKmh) * surfaceFactor(way.surface) * smoothnessFactor(rawSeg.wayTags);
      if (way.road === 'cycleway' && way.surface === 'unknown') baseSpeed *= 0.95;
      if (way.road === 'track' && !rawSeg.wayTags.tracktype) baseSpeed *= 0.9;
      if (wetness > 0 && way.road !== 'steps' && way.road !== 'ferry') baseSpeed *= wetSpeedFactor;
      baseSpeed = Math.max(2.5, baseSpeed);

      const geom = rawSeg.geometry.length > 0 ? rawSeg.geometry : [raw.geometry[0]];
      if (allGeometry.length === 0) allGeometry.push([geom[0][0], geom[0][1]]);
      for (let g = 1; g < geom.length; g += 1) allGeometry.push([geom[g][0], geom[g][1]]);

      const bearing = bearingDeg(geom[0][0], geom[0][1], geom[geom.length - 1][0], geom[geom.length - 1][1]);
      const headwindMps = windMps * Math.cos(((bearing - windFromDeg) * Math.PI) / 180);
      const theta = Math.atan(slope);
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);

      const resistance = (v: number) => {
        const relAir = Math.max(0, v + headwindMps);
        return totalMass * G * (crr * cosT + sinT) + 0.5 * rho * MODEL.cdaM2 * relAir * relAir;
      };

      let speedKmh = baseSpeed;
      const fixedMode = way.road === 'steps' || way.road === 'ferry';
      if (!fixedMode) {
        const vBase = baseSpeed / 3.6;
        const powerBase = resistance(vBase) * vBase;
        if (powerBase > maxMechW) {
          let lo = 0;
          let hi = vBase;
          for (let iter = 0; iter < 26; iter += 1) {
            const mid = (lo + hi) / 2;
            const p = resistance(mid) * mid;
            if (p > maxMechW) hi = mid;
            else lo = mid;
          }
          speedKmh = Math.max(4, lo * 3.6);
        }
        if (slopePct > MODEL.slopeOverMaxDeg) {
          speedKmh = Math.min(speedKmh, 5);
        } else if (slope < -0.08) {
          speedKmh = Math.max(8, speedKmh * (1 - Math.min(0.15, (-slope - 0.08) * 0.9)));
        }
      } else if (way.road === 'ferry') {
        speedKmh = baseSpeed;
      }

      const speedMs = speedKmh / 3.6;
      const movingTimeS = distanceM / Math.max(speedMs, 0.2);
      // En OSM es común que un mismo cruce tenga dos nodos seguidos (semáforo + cruce peatonal).
      // Agrupamos eventos a menos de 35 m para no cobrar dos esperas por la misma esquina.
      const eventAtM = startM + distanceM;
      let effect = nodeEffect(rawSeg.nodeTags);
      if (effect) {
        if (eventAtM - lastStopEventAtM < MODEL.eventClusterM) {
          effect = null;
        } else {
          lastStopEventAtM = eventAtM;
        }
      }
      const delayS = effect?.delayS ?? 0;
      const timeS = movingTimeS + delayS;

      let energyWh: number;
      if (way.road === 'steps') {
        energyWh = 0;
      } else if (way.road === 'ferry') {
        energyWh = (MODEL.auxPowerW * movingTimeS) / 3600;
      } else {
        const mechJ = Math.max(0, resistance(speedMs) * distanceM);
        const motorWh = mechJ / efficiency / 3600;
        const auxWh = (MODEL.auxPowerW * movingTimeS) / 3600;
        const stopWh = effect
          ? ((0.5 * totalMass * speedMs * speedMs) / efficiency / 3600) * effect.stopEnergyFactor
          : 0;
        energyWh = motorWh + auxWh + stopWh;
      }

      const band = bandForSpeed(speedKmh);
      const flags: string[] = [];
      if (slopePct > MODEL.slopeOverMaxDeg) flags.push('over_max_slope');
      if (['motorway', 'trunk'].includes(way.road)) flags.push('fast_road');
      if (effect?.signal) flags.push('signal');

      const segment: RouteSegment = {
        id: segmentId,
        legIndex,
        startM,
        endM: startM + distanceM,
        distanceM,
        timeS,
        movingTimeS,
        delayS,
        energyWh,
        speedKmh,
        slopePct,
        road: way.road,
        surface: way.surface,
        infra: way.infra,
        band,
        label: way.label,
        streetName: streetNameFromTags(rawSeg.wayTags),
        geometry: geom,
        signals: effect?.signal ? 1 : 0,
        flags,
      };
      segments.push(segment);
      legSegments.push(segment);
      segmentId += 1;

      cumulativeM += distanceM;
      cumulativeTimeS += timeS;
      cumulativeMovingS += movingTimeS;
      cumulativeDelayS += delayS;
      cumulativeEnergyWh += energyWh;
      totalDistanceM += distanceM;
      maxSpeedKmh = Math.max(maxSpeedKmh, speedKmh);
      if (effect?.signal) signalCount += 1;

      if (smooth[i + 1] > smooth[i]) elevationGainM += smooth[i + 1] - smooth[i];
      else elevationLossM += smooth[i] - smooth[i + 1];

      if (distanceM >= 15) {
        if (slopePct > maxSlopePct) {
          maxSlopePct = slopePct;
          maxSlopeLengthM = distanceM;
        }
        if (slopePct < minSlopePct) minSlopePct = slopePct;
        if (slopePct > maxSlopeSegmentM) maxSlopeSegmentM = slopePct;
      }

      if (!way.hasBikeLane && ['primary', 'secondary', 'tertiary', 'trunk', 'motorway'].includes(way.road)) {
        exposedDistanceM += distanceM;
      }
      if (way.road === 'steps') stepsM += distanceM;
      if (way.road === 'trunk') trunkM += distanceM;
      if (way.road === 'motorway') motorwayM += distanceM;

      const lastGeo = geom[geom.length - 1];
      profile.push({
        distM: cumulativeM,
        eleM: Math.round(smooth[i + 1]),
        batteryPct: settings.batteryPct - (cumulativeEnergyWh / usableWh) * 100,
        speedKmh,
        slopePct,
        lon: lastGeo[0],
        lat: lastGeo[1],
      });
    });

    const legEnergyWh = cumulativeEnergyWh - legEnergyStart;
    legs.push({
      index: legIndex,
      fromMarkerId: legMeta.fromMarkerId,
      toMarkerId: legMeta.toMarkerId,
      fromName: legMeta.fromName,
      toName: legMeta.toName,
      distanceM: cumulativeM - legStartM,
      timeS: cumulativeTimeS - legStartTimeS,
      energyWh: legEnergyWh,
      batteryStartPct: legBatteryStart,
      batteryEndPct: settings.batteryPct - (cumulativeEnergyWh / usableWh) * 100,
      startM: legStartM,
      endM: cumulativeM,
      groups: groupLegSegments(legSegments, legIndex),
    });
    legTimeStartS = cumulativeTimeS;
  });

  if (!Number.isFinite(maxSlopePct)) maxSlopePct = 0;
  if (!Number.isFinite(minSlopePct)) minSlopePct = 0;

  const batteryUsedPct = (cumulativeEnergyWh / usableWh) * 100;
  const batteryEndPct = settings.batteryPct - batteryUsedPct;
  const feasible = batteryEndPct >= 0;
  const availableWh = usableWh * (settings.batteryPct / 100);
  const chargeNeededWh = Math.max(0, cumulativeEnergyWh - availableWh);
  const exceedsFullRange = cumulativeEnergyWh > usableWh;
  const chargeMinutes = chargeNeededWh > 0 && !exceedsFullRange
    ? Math.ceil((chargeNeededWh / MODEL.chargerEffectiveW) * 60 / 5) * 5
    : 0;

  const terrain = buildTerrain(segments, totalDistanceM);
  const bikeM = terrain.find((t) => t.key === 'bike')?.distanceM ?? 0;
  const quietM = terrain.find((t) => t.key === 'quiet')?.distanceM ?? 0;
  const avenueM = terrain.find((t) => t.key === 'avenue')?.distanceM ?? 0;
  const roughM = segments
    .filter((s) => ['cobblestone', 'unpaved', 'rough'].includes(s.surface))
    .reduce((sum, s) => sum + s.distanceM, 0);

  const warnings = buildWarnings({
    batteryEndPct,
    exceedsFullRange,
    chargeNeededWh,
    chargeMinutes,
    totalEnergyWh: cumulativeEnergyWh,
    usableWh,
    reservePct: clampReservePct(settings.reservePct ?? MODEL.reservePct),
    maxSlopePct: Math.max(0, maxSlopePct),
    maxSlopeLengthM,
    exposedShare: totalDistanceM > 0 ? exposedDistanceM / totalDistanceM : 0,
    roughShare: totalDistanceM > 0 ? roughM / totalDistanceM : 0,
    stepsM,
    trunkM,
    motorwayM,
    rainWetness: wetness,
    rainProbabilityPct: weather.precipitationProbabilityPct ?? 0,
  });

  return {
    id: `${preference}-${alternativeIdx}`,
    preference,
    alternativeIdx,
    badge: 'Alternativa',
    isRecommended: false,
    feasible,
    geometry: allGeometry,
    segments,
    legs,
    profile,
    terrain,
    distanceM: totalDistanceM,
    timeS: cumulativeTimeS,
    movingTimeS: cumulativeMovingS,
    delayS: cumulativeDelayS,
    avgSpeedKmh: totalDistanceM > 0 && cumulativeTimeS > 0 ? (totalDistanceM / cumulativeTimeS) * 3.6 : 0,
    avgMovingSpeedKmh: totalDistanceM > 0 && cumulativeMovingS > 0 ? (totalDistanceM / cumulativeMovingS) * 3.6 : 0,
    maxSpeedKmh,
    elevationGainM: Math.round(elevationGainM),
    elevationLossM: Math.round(elevationLossM),
    maxSlopePct,
    minSlopePct,
    energyWh: cumulativeEnergyWh,
    batteryStartPct: settings.batteryPct,
    batteryEndPct,
    batteryUsedPct,
    usableWh,
    chargeNeededWh,
    chargeMinutes,
    bikeInfraShare: totalDistanceM > 0 ? bikeM / totalDistanceM : 0,
    quietShare: totalDistanceM > 0 ? (bikeM + quietM) / totalDistanceM : 0,
    avenueShare: totalDistanceM > 0 ? avenueM / totalDistanceM : 0,
    roughShare: totalDistanceM > 0 ? roughM / totalDistanceM : 0,
    signalCount,
    totalStops: segments.reduce((sum, s) => sum + (s.delayS > 0 ? 1 : 0), 0),
    warnings,
  };
}

function groupLegSegments(legSegments: RouteSegment[], legIndex: number): SegmentGroup[] {
  const groups: SegmentGroup[] = [];
  let current: SegmentGroup | null = null;
  let weightedSpeed = 0;

  for (const seg of legSegments) {
    const surfaceLabel = SURFACE_LABELS[seg.surface];
    if (current && current.label === seg.label && current.surfaceLabel === surfaceLabel) {
      current.distanceM += seg.distanceM;
      current.timeS += seg.timeS;
      current.signals += seg.signals;
      weightedSpeed += seg.speedKmh * seg.distanceM;
    } else {
      if (current) finalizeGroup(current, weightedSpeed);
      current = {
        id: `g-${legIndex}-${groups.length}`,
        legIndex,
        label: seg.label,
        surfaceLabel,
        distanceM: seg.distanceM,
        timeS: seg.timeS,
        avgSpeedKmh: 0,
        band: seg.band,
        signals: seg.signals,
      };
      groups.push(current);
      weightedSpeed = seg.speedKmh * seg.distanceM;
    }
  }
  if (current) finalizeGroup(current, weightedSpeed);
  return groups;
}

function finalizeGroup(group: SegmentGroup, weightedSpeed: number): void {
  group.avgSpeedKmh = group.distanceM > 0 ? weightedSpeed / group.distanceM : 0;
  group.band = bandForSpeed(group.avgSpeedKmh);
}

function buildTerrain(segments: RouteSegment[], totalDistanceM: number): TerrainBucket[] {
  const dist: Record<InfraClass, number> = { bike: 0, quiet: 0, avenue: 0, other: 0 };
  for (const s of segments) dist[s.infra] += s.distanceM;
  const keys: InfraClass[] = ['bike', 'quiet', 'avenue', 'other'];
  return keys
    .filter((key) => dist[key] > 0)
    .map((key) => ({
      key,
      label: INFRA_META[key].label,
      distanceM: dist[key],
      share: totalDistanceM > 0 ? dist[key] / totalDistanceM : 0,
      color: INFRA_META[key].color,
    }));
}

function buildWarnings(args: {
  batteryEndPct: number;
  exceedsFullRange: boolean;
  chargeNeededWh: number;
  chargeMinutes: number;
  totalEnergyWh: number;
  usableWh: number;
  reservePct: number;
  maxSlopePct: number;
  maxSlopeLengthM: number;
  exposedShare: number;
  roughShare: number;
  stepsM: number;
  trunkM: number;
  motorwayM: number;
  rainWetness: number;
  rainProbabilityPct: number;
}): RouteWarning[] {
  const warnings: RouteWarning[] = [];

  if (args.rainWetness >= 0.2) {
    const pct = Math.round(args.rainWetness * 100);
    warnings.push({
      id: 'rain',
      severity: 'warning',
      title: 'Lluvia prevista',
      detail: `Hay lluvia o llovizna prevista (intensidad ${pct} %${args.rainProbabilityPct > 0 ? `, probabilidad ${Math.round(args.rainProbabilityPct)} %` : ''}). El consumo sube por el agua en el piso y se maneja más despacio. Llevá casco, ropa visible y dejá margen extra.`,
      data: { wetness: pct, prob: Math.round(args.rainProbabilityPct) },
    });
  }

  if (args.batteryEndPct < 0) {
    let detail: string;
    if (args.exceedsFullRange) {
      detail = `El recorrido consume ${Math.round(args.totalEnergyWh)} Wh y la batería útil es ${Math.round(args.usableWh)} Wh. Ni saliendo al 100 % alcanza: necesitás una carga intermedia o dividir el viaje.`;
    } else {
      detail = `Faltan ${Math.round(args.chargeNeededWh)} Wh para llegar. Con el cargador de 2 A (54,6 V) necesitás cargar unos ${args.chargeMinutes} min antes de salir.`;
    }
    warnings.push({
      id: 'battery-insufficient',
      severity: 'error',
      title: 'No alcanza la batería',
      detail,
      data: {
        total: Math.round(args.totalEnergyWh),
        usable: Math.round(args.usableWh),
        wh: Math.round(args.chargeNeededWh),
        min: args.chargeMinutes,
      },
    });
  } else if (args.batteryEndPct < MODEL.lowBatteryPct) {
    const reserveWh = ((args.reservePct - args.batteryEndPct) / 100) * args.usableWh;
    const reserveMin = Math.max(5, Math.ceil(((reserveWh / 100) * 60) / 5) * 5);
    warnings.push({
      id: 'battery-low',
      severity: 'warning',
      title: 'Llegás con poca batería',
      detail: `Llegarías con ${Math.max(0, Math.round(args.batteryEndPct))} % de batería, por debajo de la reserva recomendada de ${args.reservePct} %. Si podés, cargá unos ${reserveMin} min antes de salir.`,
      data: { end: Math.max(0, Math.round(args.batteryEndPct)), reserve: args.reservePct, min: reserveMin },
    });
  } else if (args.batteryEndPct < args.reservePct) {
    warnings.push({
      id: 'below-reserve',
      severity: 'warning',
      title: 'Por debajo de tu reserva de batería',
      detail: `Llegarías con ${Math.round(args.batteryEndPct)} % y tu reserva mínima es ${args.reservePct} %. Alcanza para llegar, pero queda poco margen. Probá bajar la velocidad o cargar un poco antes de salir.`,
      data: { end: Math.round(args.batteryEndPct), reserve: args.reservePct },
    });
  }

  if (args.motorwayM > 0) {
    warnings.push({
      id: 'motorway',
      severity: 'error',
      title: 'Tramo por autopista',
      detail: `El recorrido incluye ${Math.round(args.motorwayM)} m por autopista. No es apto para un monopatín: elegí otra ruta.`,
      data: { m: Math.round(args.motorwayM) },
    });
  } else if (args.trunkM > 30) {
    warnings.push({
      id: 'trunk',
      severity: 'warning',
      title: 'Tramo por ruta o acceso principal',
      detail: `Hay ${Math.round(args.trunkM)} m por una vía rápida. Revisá si está permitido y si tiene banquina o senda lateral.`,
      data: { m: Math.round(args.trunkM) },
    });
  }

  if (args.maxSlopePct > 36) {
    warnings.push({
      id: 'slope-limit',
      severity: 'warning',
      title: 'Pendiente superior al límite declarado',
      detail: `Hay un tramo de +${Math.round(args.maxSlopePct)} % (más de 20°). El XT5 declara hasta 20°: puede exigir esfuerzo, perder tracción o consumir más de lo estimado.`,
      data: { pct: Math.round(args.maxSlopePct) },
    });
  } else if (args.maxSlopePct > 12) {
    warnings.push({
      id: 'slope-strong',
      severity: 'warning',
      title: 'Pendiente exigente',
      detail: `El tramo más empinado sube ${Math.round(args.maxSlopePct)} % en unos ${Math.round(args.maxSlopeLengthM)} m. El motor lo compensa con menos velocidad y más consumo.`,
      data: { pct: Math.round(args.maxSlopePct), m: Math.round(args.maxSlopeLengthM) },
    });
  }

  if (args.stepsM > 0) {
    warnings.push({
      id: 'steps',
      severity: 'warning',
      title: 'Escaleras en el camino',
      detail: `Hay unos ${Math.round(args.stepsM)} m de escaleras: vas a tener que llevar el monopatín.`,
      data: { m: Math.round(args.stepsM) },
    });
  }

  if (args.roughShare > 0.25) {
    warnings.push({
      id: 'rough-surface',
      severity: 'warning',
      title: 'Superficie irregular',
      detail: `El ${Math.round(args.roughShare * 100)} % del recorrido es adoquín, tierra o ripio. Conviene bajar la velocidad y sumar margen de batería.`,
      data: { pct: Math.round(args.roughShare * 100) },
    });
  }

  if (args.exposedShare > 0.3) {
    warnings.push({
      id: 'avenues',
      severity: 'warning',
      title: 'Bastante exposición al tráfico',
      detail: `El ${Math.round(args.exposedShare * 100)} % del recorrido va por avenidas sin ciclovía. Si te importa la tranquilidad, probá la prioridad Segura.`,
      data: { pct: Math.round(args.exposedShare * 100) },
    });
  } else if (args.exposedShare > 0.12) {
    warnings.push({
      id: 'avenues-some',
      severity: 'info',
      title: 'Algunos tramos por avenida',
      detail: `El ${Math.round(args.exposedShare * 100)} % del camino comparte calzada con autos. Usá casco, luces y ropa visible.`,
      data: { pct: Math.round(args.exposedShare * 100) },
    });
  }

  return warnings;
}

export function optionSpeedBand(option: RouteOption): SpeedBand {
  return bandForSpeed(option.avgMovingSpeedKmh);
}

/** Color de la línea del mapa para un tramo. */
export function bandColor(band: SpeedBand): string {
  return ROAD_BAND_LABELS[band].color;
}

export type { LngLatEle };
