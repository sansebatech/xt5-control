export type LngLat = [number, number];
export type LngLatEle = [number, number, number?];

export type RoadClass =
  | 'cycleway'
  | 'residential'
  | 'living_street'
  | 'tertiary'
  | 'secondary'
  | 'primary'
  | 'trunk'
  | 'motorway'
  | 'service'
  | 'track'
  | 'path'
  | 'footway'
  | 'pedestrian'
  | 'steps'
  | 'ferry'
  | 'other';

export type SurfaceClass =
  | 'asphalt'
  | 'concrete'
  | 'paving'
  | 'cobblestone'
  | 'unpaved'
  | 'rough'
  | 'steps'
  | 'ferry'
  | 'unknown';

export type SpeedBand = 'fast' | 'mid' | 'slow';
export type PreferredPreference = 'balanced' | 'fast' | 'safe' | 'eco';
export type InfraClass = 'bike' | 'quiet' | 'avenue' | 'other';

export interface ScooterSettings {
  batteryPct: number;
  speedCapKmh: number;
  riderKg: number;
  cargoKg: number;
  batteryHealthPct: number;
  useWeather: boolean;
  /** Reserva mínima de batería al llegar (5–40 %, por defecto 15 %). */
  reservePct?: number;
  /** Hora de salida programada (epoch ms). null/undefined = salir ahora. */
  departureAt?: number | null;
}

export interface Waypoint {
  id: string;
  label: string;
  name: string;
  lon: number | null;
  lat: number | null;
}

export interface MarkerSpec {
  id: string;
  text: string;
  name: string;
  lon: number;
  lat: number;
  kind: 'start' | 'stop' | 'end' | 'parking' | 'search';
}

export interface WeatherSnapshot {
  temperatureC: number;
  windSpeedKmh: number;
  windDirectionDeg: number;
  precipitationMm: number;
  weatherCode: number;
  fetchedAt: number;
  /** Probabilidad de lluvia (%) de la hora consultada. */
  precipitationProbabilityPct?: number;
  /** Momento (epoch ms) al que corresponde el dato: ahora o la hora pronosticada. */
  forecastFor?: number;
  /** true cuando el dato viene del pronóstico por hora y no de la condición actual. */
  isForecast?: boolean;
}

export interface WeatherUsed {
  temperatureC: number;
  windSpeedKmh: number;
  windDirectionDeg: number;
  source: 'live' | 'forecast' | 'assumed';
  precipitationMm?: number;
  precipitationProbabilityPct?: number;
  /** Intensidad de lluvia normalizada 0–1 que usa el modelo (0 = seco). */
  wetness?: number;
  forecastFor?: number | null;
}

export interface PlanSnapshot {
  waypoints: Waypoint[];
  roundTrip: boolean;
  optimizeOrder: boolean;
  preference: PreferredPreference;
}

export interface RouteWarning {
  id: string;
  severity: 'error' | 'warning' | 'info';
  title: string;
  detail: string;
  /** Valores numéricos para reconstruir el aviso en otro idioma. */
  data?: Record<string, number>;
}

export interface TerrainBucket {
  key: InfraClass;
  label: string;
  distanceM: number;
  share: number;
  color: string;
}

export interface RouteSegment {
  id: number;
  legIndex: number;
  startM: number;
  endM: number;
  distanceM: number;
  timeS: number;
  movingTimeS: number;
  delayS: number;
  energyWh: number;
  speedKmh: number;
  slopePct: number;
  road: RoadClass;
  surface: SurfaceClass;
  infra: InfraClass;
  band: SpeedBand;
  label: string;
  /** Nombre de la calle según OSM/BRouter/grafo offline, si está disponible. */
  streetName?: string;
  geometry: LngLatEle[];
  signals: number;
  flags: string[];
}

export interface SegmentGroup {
  id: string;
  legIndex: number;
  label: string;
  surfaceLabel: string;
  distanceM: number;
  timeS: number;
  avgSpeedKmh: number;
  band: SpeedBand;
  signals: number;
}

export interface ProfilePoint {
  distM: number;
  eleM: number;
  batteryPct: number;
  speedKmh: number;
  slopePct: number;
  lon: number;
  lat: number;
}

export interface LegSummary {
  index: number;
  fromMarkerId: string;
  toMarkerId: string;
  fromName: string;
  toName: string;
  distanceM: number;
  timeS: number;
  energyWh: number;
  batteryStartPct: number;
  batteryEndPct: number;
  startM: number;
  endM: number;
  groups: SegmentGroup[];
}

export interface RouteOption {
  id: string;
  preference: PreferredPreference;
  alternativeIdx: number;
  badge: string;
  isRecommended: boolean;
  feasible: boolean;
  geometry: LngLat[];
  segments: RouteSegment[];
  legs: LegSummary[];
  profile: ProfilePoint[];
  terrain: TerrainBucket[];
  distanceM: number;
  timeS: number;
  movingTimeS: number;
  delayS: number;
  avgSpeedKmh: number;
  avgMovingSpeedKmh: number;
  maxSpeedKmh: number;
  elevationGainM: number;
  elevationLossM: number;
  maxSlopePct: number;
  minSlopePct: number;
  energyWh: number;
  batteryStartPct: number;
  batteryEndPct: number;
  batteryUsedPct: number;
  usableWh: number;
  chargeNeededWh: number;
  chargeMinutes: number;
  bikeInfraShare: number;
  quietShare: number;
  avenueShare: number;
  roughShare: number;
  signalCount: number;
  totalStops: number;
  warnings: RouteWarning[];
}

export interface OptimizationInfo {
  applied: boolean;
  reordered: boolean;
  savedSeconds: number;
  method: 'osrm' | 'straight' | 'offline' | null;
}

export interface PlanResult {
  id: string;
  createdAt: number;
  title: string;
  plan: PlanSnapshot;
  settings: ScooterSettings;
  weather: WeatherSnapshot | null;
  weatherUsed: WeatherUsed;
  options: RouteOption[];
  selectedOptionId: string;
  markers: MarkerSpec[];
  optimization: OptimizationInfo;
  finalOrderIds: string[];
  /** Motor que calculó el recorrido: BRouter online u offline del pack descargado. */
  source?: 'online' | 'offline';
}

export interface SavedTrip {
  id: string;
  name: string;
  savedAt: number;
  result: PlanResult;
}

export interface PlanDraft {
  waypoints: Waypoint[];
  roundTrip: boolean;
  optimizeOrder: boolean;
  preference: PreferredPreference;
}

export interface PlaceSuggestion {
  id: string;
  label: string;
  shortLabel: string;
  lon: number;
  lat: number;
  kind: string;
}

export class PlannerError extends Error {
  code: string;
  constructor(message: string, code = 'planner_error') {
    super(message);
    this.name = 'PlannerError';
    this.code = code;
  }
}
