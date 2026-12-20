import type { NativeTripSummary } from './native';

export const FIELD_TESTS_KEY = 'xt5.fieldTests.v1';
export const FIELD_TEST_ITEMS = ['tripBle', 'screenOff', 'reroute', 'offlineZone', 'alarmQuiet', 'pcSync'] as const;
export type FieldTestId = (typeof FIELD_TEST_ITEMS)[number];
export type FieldTestsState = Partial<Record<FieldTestId, boolean>>;

function normalizeFieldTests(raw: unknown): FieldTestsState {
  const out: FieldTestsState = {};
  if (!raw || typeof raw !== 'object') return out;
  const obj = raw as Record<string, unknown>;
  for (const id of FIELD_TEST_ITEMS) {
    if (obj[id] === true) out[id] = true;
  }
  return out;
}

export function loadFieldTests(): FieldTestsState {
  try {
    if (typeof localStorage === 'undefined') return {};
    const raw = localStorage.getItem(FIELD_TESTS_KEY);
    if (!raw) return {};
    return normalizeFieldTests(JSON.parse(raw) as unknown);
  } catch {
    return {};
  }
}

export function saveFieldTests(state: FieldTestsState): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(FIELD_TESTS_KEY, JSON.stringify(normalizeFieldTests(state)));
  } catch {
    // ignorar
  }
}

export interface CalibrationSummary {
  total: number;
  withConsumption: number;
  avgConsumptionWhKm: number | null;
}

/** Resumen de consumo real: promedio ponderado por distancia de los viajes con Wh/km válido. */
export function calibrationSummary(trips: NativeTripSummary[]): CalibrationSummary {
  const list = Array.isArray(trips) ? trips : [];
  let weighted = 0;
  let weight = 0;
  let withConsumption = 0;
  for (const trip of list) {
    const wh = trip.consumptionWhKm;
    if (typeof wh !== 'number' || !Number.isFinite(wh) || wh <= 0) continue;
    const dist = typeof trip.distanceM === 'number' && Number.isFinite(trip.distanceM) && trip.distanceM > 0 ? trip.distanceM : 1;
    withConsumption += 1;
    weighted += wh * dist;
    weight += dist;
  }
  return {
    total: list.length,
    withConsumption,
    avgConsumptionWhKm: withConsumption > 0 && weight > 0 ? weighted / weight : null,
  };
}

function csvCell(value: unknown): string {
  const text = value === null || value === undefined ? '' : String(value);
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** CSV de viajes nativos para comparar el modelo con recorridos reales. */
export function tripsCalibrationCsv(trips: NativeTripSummary[]): string {
  const header = [
    'started_at',
    'route',
    'duration_s',
    'distance_m',
    'avg_speed_kmh',
    'max_speed_kmh',
    'start_battery_pct',
    'end_battery_pct',
    'battery_used_pct',
    'consumption_wh_km',
    'start_voltage_v',
    'end_voltage_v',
    'planned_distance_m',
    'planned_duration_s',
    'planned_end_battery_pct',
    'track_points',
    'reroute_count',
  ];
  const rows = [...(Array.isArray(trips) ? trips : [])]
    .sort((a, b) => (a.startedAt || 0) - (b.startedAt || 0))
    .map((trip) =>
      [
        trip.startedAt ? new Date(trip.startedAt).toISOString() : '',
        trip.routeName || '',
        trip.durationS,
        trip.distanceM,
        trip.avgSpeedKmh,
        trip.maxSpeedKmh,
        trip.startBatteryPct,
        trip.endBatteryPct,
        trip.batteryUsedPct,
        trip.consumptionWhKm,
        trip.startVoltageV,
        trip.endVoltageV,
        trip.plannedDistanceM,
        trip.plannedDurationS,
        trip.plannedEndBatteryPct,
        trip.trackPoints,
        trip.rerouteCount ?? 0,
      ]
        .map(csvCell)
        .join(','),
    );
  return [header.join(','), ...rows].join('\n') + '\n';
}
