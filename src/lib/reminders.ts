import {
  computeMaintenanceReminders,
  type MaintenanceEntry,
  type MaintenanceReminderStatus,
} from './maintenance';
import { MODEL, XT5_SPECS } from './scooter';
import { isParkingBatteryLow, PARKING_LOW_BATTERY_PCT, type ParkingState } from './parking';

/** Aviso de batería baja al estacionar (<= 20 %). */
export function parkingBatteryWarning(parking: ParkingState | null): { low: boolean; pct: number | null } {
  if (!parking || typeof parking.batteryPct !== 'number') return { low: false, pct: null };
  return { low: isParkingBatteryLow(parking), pct: parking.batteryPct };
}

/**
 * Tiempo aproximado de carga al 100 %: el cargador del XT5 entrega ~100 W
 * efectivos y el pack nominal es de 720 Wh (7 h de carga completa ~ 103 W).
 * Devuelve minutos; null si no hay porcentaje válido.
 */
export function estimateChargeMinutes(
  batteryPct: number | null | undefined,
  targetPct = 100,
  batteryHealthPct = 100,
): number | null {
  if (typeof batteryPct !== 'number' || !Number.isFinite(batteryPct)) return null;
  const from = Math.min(100, Math.max(0, batteryPct));
  const to = Math.min(100, Math.max(from, Number.isFinite(targetPct) ? targetPct : 100));
  const health = Math.min(100, Math.max(50, Number.isFinite(batteryHealthPct) ? batteryHealthPct : 100)) / 100;
  const missingWh = (XT5_SPECS.nominalWh * (to - from) / 100) * health;
  const minutes = Math.round((missingWh / MODEL.chargerEffectiveW) * 60);
  return Math.max(0, minutes);
}

/** Formatea minutos como "2 h 15 min" / "2 h 15 min". */
export function formatChargeDuration(minutes: number | null, lang: 'es' | 'en' = 'es'): string {
  if (minutes === null || !Number.isFinite(minutes)) return '';
  const total = Math.max(0, Math.round(minutes));
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (lang === 'en') {
    if (h <= 0) return `${m} min`;
    return m > 0 ? `${h} h ${m} min` : `${h} h`;
  }
  if (h <= 0) return `${m} min`;
  return m > 0 ? `${h} h ${m} min` : `${h} h`;
}

export interface ReminderSummary {
  kind: 'battery-low' | 'charge' | 'maintenance';
  tone: 'warn' | 'info';
  /** Clave i18n y variables listas para t(). */
  key: string;
  vars: Record<string, string | number>;
}

export interface ReminderInput {
  parking: ParkingState | null;
  batteryPct: number | null;
  odometerKm: number | null;
  maintenance: MaintenanceEntry[];
  batteryHealthPct?: number;
}

/** Recordatorios activos para mostrar en Garaje y Ajustes. */
export function buildReminders(input: ReminderInput): ReminderSummary[] {
  const out: ReminderSummary[] = [];
  const warning = parkingBatteryWarning(input.parking);
  if (input.parking && warning.low && warning.pct !== null) {
    out.push({
      kind: 'battery-low',
      tone: 'warn',
      key: 'reminders.parkingLowBattery',
      vars: { pct: warning.pct, threshold: PARKING_LOW_BATTERY_PCT },
    });
  }
  if (input.batteryPct !== null && Number.isFinite(input.batteryPct) && input.batteryPct < 100) {
    const minutes = estimateChargeMinutes(input.batteryPct, 100, input.batteryHealthPct);
    if (minutes !== null && minutes > 0) {
      out.push({
        kind: 'charge',
        tone: 'info',
        key: 'reminders.chargeNeeded',
        vars: { pct: Math.round(input.batteryPct), time: formatChargeDuration(minutes) },
      });
    }
  }
  if (input.odometerKm !== null && Number.isFinite(input.odometerKm) && input.odometerKm > 0) {
    const statuses: MaintenanceReminderStatus[] = computeMaintenanceReminders(input.maintenance, input.odometerKm);
    for (const status of statuses) {
      if (!status.hasEntry) continue;
      if (status.status === 'ok') continue;
      const name = status.type === 'tires' ? 'tires' : 'brakes';
      out.push({
        kind: 'maintenance',
        tone: status.status === 'overdue' ? 'warn' : 'info',
        key: status.status === 'overdue' ? `reminders.maintOverdue.${name}` : `reminders.maintSoon.${name}`,
        vars: { km: Math.abs(Math.round(status.remainingKm)) },
      });
    }
  }
  return out;
}
