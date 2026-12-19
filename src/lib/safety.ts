export const SAFETY_KEY = 'xt5.safety.v1';

export interface SafetyEvent {
  id: string;
  at: number;
  tripStartedAt: number;
  routeName: string;
  lockedMoveCount: number;
  lockedMoveAlertAt: number;
}

const MAX_EVENTS = 50;

function normalize(raw: unknown): SafetyEvent | null {
  if (!raw || typeof raw !== 'object') return null;
  const item = raw as Partial<SafetyEvent>;
  const at = Number(item.at);
  if (!Number.isFinite(at) || at <= 0) return null;
  const count = Number(item.lockedMoveCount);
  return {
    id: typeof item.id === 'string' && item.id ? item.id : `safety-${at.toString(36)}`,
    at,
    tripStartedAt: Number.isFinite(Number(item.tripStartedAt)) ? Number(item.tripStartedAt) : 0,
    routeName: typeof item.routeName === 'string' ? item.routeName.slice(0, 80) : '',
    lockedMoveCount: Number.isFinite(count) && count > 0 ? Math.round(count) : 1,
    lockedMoveAlertAt: Number.isFinite(Number(item.lockedMoveAlertAt)) ? Number(item.lockedMoveAlertAt) : at,
  };
}

export function loadSafetyEvents(): SafetyEvent[] {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(SAFETY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.map(normalize).filter((event): event is SafetyEvent => event !== null).slice(-MAX_EVENTS);
  } catch {
    return [];
  }
}

export function saveSafetyEvents(events: SafetyEvent[]): boolean {
  try {
    if (typeof localStorage === 'undefined') return false;
    localStorage.setItem(SAFETY_KEY, JSON.stringify(events.slice(-MAX_EVENTS)));
    return true;
  } catch {
    return false;
  }
}

export function appendSafetyEvent(events: SafetyEvent[], input: Omit<SafetyEvent, 'id'>): { events: SafetyEvent[]; event: SafetyEvent } {
  const event: SafetyEvent = { ...input, id: `safety-${input.at.toString(36)}-${input.lockedMoveCount}` };
  const next = [...events.filter((item) => item.id !== event.id), event].slice(-MAX_EVENTS);
  return { events: next, event };
}

/** Devuelve true si el contador de movimientos con bloqueo subió respecto del anterior. */
export function lockedMoveIncreased(previous: number | null | undefined, current: number | null | undefined): boolean {
  const prev = typeof previous === 'number' && Number.isFinite(previous) ? previous : 0;
  const cur = typeof current === 'number' && Number.isFinite(current) ? current : 0;
  return cur > prev;
}
