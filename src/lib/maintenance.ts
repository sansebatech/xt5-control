export const MAINTENANCE_KEY = 'xt5.maintenance.v1';

export type MaintenanceType = 'tires' | 'brakes' | 'general';

export interface MaintenanceEntry {
  id: string;
  title: string;
  type: MaintenanceType;
  odometerKm: number;
  /** Fecha local en formato YYYY-MM-DD. */
  date: string;
  note: string;
}

export interface MaintenanceReminderDef {
  type: MaintenanceType;
  intervalKm: number;
  labelKey: string;
}

export const MAINTENANCE_REMINDERS: MaintenanceReminderDef[] = [
  { type: 'tires', intervalKm: 150, labelKey: 'maint.tires' },
  { type: 'brakes', intervalKm: 300, labelKey: 'maint.brakes' },
];

export interface MaintenanceReminderStatus {
  type: MaintenanceType;
  intervalKm: number;
  lastKm: number;
  /** false cuando todavía no hay ningún servicio registrado de este tipo. */
  hasEntry: boolean;
  dueAtKm: number;
  /** Positivo: faltan km; 0: vence ahora; negativo: vencido. */
  remainingKm: number;
  status: 'ok' | 'soon' | 'overdue';
}

const SOON_KM = 25;

function normalizeType(value: unknown): MaintenanceType {
  return value === 'tires' || value === 'brakes' || value === 'general' ? value : 'general';
}

function normalizeEntry(raw: unknown): MaintenanceEntry | null {
  if (!raw || typeof raw !== 'object') return null;
  const item = raw as Partial<MaintenanceEntry>;
  const title = typeof item.title === 'string' ? item.title.trim() : '';
  if (!title) return null;
  const km = Number(item.odometerKm);
  const odometerKm = Number.isFinite(km) && km >= 0 ? Math.round(km * 10) / 10 : 0;
  const date = typeof item.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(item.date) ? item.date : new Date().toISOString().slice(0, 10);
  return {
    id: typeof item.id === 'string' && item.id ? item.id : `maint-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    title,
    type: normalizeType(item.type),
    odometerKm,
    date,
    note: typeof item.note === 'string' ? item.note.trim() : '',
  };
}

export function loadMaintenanceEntries(): MaintenanceEntry[] {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(MAINTENANCE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.map(normalizeEntry).filter((entry): entry is MaintenanceEntry => entry !== null);
  } catch {
    return [];
  }
}

export function saveMaintenanceEntries(entries: MaintenanceEntry[]): boolean {
  try {
    if (typeof localStorage === 'undefined') return false;
    localStorage.setItem(MAINTENANCE_KEY, JSON.stringify(entries));
    return true;
  } catch {
    return false;
  }
}

export interface MaintenanceInput {
  title: string;
  type: MaintenanceType;
  odometerKm: number;
  date?: string;
  note?: string;
}

export function addMaintenanceEntry(entries: MaintenanceEntry[], input: MaintenanceInput): { entries: MaintenanceEntry[]; entry: MaintenanceEntry } | { error: 'title' | 'km' } {
  const title = input.title.trim();
  if (!title) return { error: 'title' };
  const km = Number(input.odometerKm);
  if (!Number.isFinite(km) || km < 0) return { error: 'km' };
  const entry: MaintenanceEntry = {
    id: `maint-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    title,
    type: normalizeType(input.type),
    odometerKm: Math.round(km * 10) / 10,
    date: input.date && /^\d{4}-\d{2}-\d{2}$/.test(input.date) ? input.date : new Date().toISOString().slice(0, 10),
    note: (input.note ?? '').trim(),
  };
  const next = [entry, ...entries].sort((a, b) => {
    if (b.odometerKm !== a.odometerKm) return b.odometerKm - a.odometerKm;
    return b.date.localeCompare(a.date);
  });
  return { entries: next, entry };
}

export function removeMaintenanceEntry(entries: MaintenanceEntry[], id: string): MaintenanceEntry[] {
  return entries.filter((entry) => entry.id !== id);
}

export function computeMaintenanceReminders(
  entries: MaintenanceEntry[],
  currentOdometerKm: number,
): MaintenanceReminderStatus[] {
  const current = Number.isFinite(currentOdometerKm) && currentOdometerKm > 0 ? currentOdometerKm : 0;
  return MAINTENANCE_REMINDERS.map((def) => {
    const matching = entries.filter((entry) => entry.type === def.type);
    const lastKm = matching.reduce((max, entry) => Math.max(max, entry.odometerKm), 0);
    const dueAtKm = lastKm + def.intervalKm;
    const remainingKm = Math.round((dueAtKm - current) * 10) / 10;
    const status: MaintenanceReminderStatus['status'] =
      remainingKm < 0 ? 'overdue' : remainingKm <= SOON_KM ? 'soon' : 'ok';
    return { type: def.type, intervalKm: def.intervalKm, lastKm, hasEntry: matching.length > 0, dueAtKm, remainingKm, status };
  });
}
