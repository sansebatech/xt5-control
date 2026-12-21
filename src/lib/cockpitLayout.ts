/**
 * Tablero horizontal (modo manubrio): presets y widgets personalizables.
 * "classic" es el tablero fijo original; "widgets" es una grilla 12x6 de widgets
 * que el usuario puede reordenar, ocultar y redimensionar.
 */

export type CockpitPreset = 'classic' | 'widgets';

export type CockpitWidgetId =
  | 'gauge'
  | 'energy'
  | 'map'
  | 'systems'
  | 'odometer'
  | 'actions'
  | 'trip'
  | 'clock'
  | 'weather';

export interface CockpitWidgetConfig {
  id: CockpitWidgetId;
  w: number;
  h: number;
  hidden: boolean;
}

export interface CockpitLayout {
  preset: CockpitPreset;
  widgets: CockpitWidgetConfig[];
}

export interface CockpitWidgetDef {
  id: CockpitWidgetId;
  minW: number;
  maxW: number;
  minH: number;
  maxH: number;
  defaultW: number;
  defaultH: number;
}

export const COCKPIT_GRID = { cols: 12, rows: 6, cells: 72 } as const;
export const COCKPIT_LAYOUT_KEY = 'xt5.cockpitLayout.v1';

export const COCKPIT_WIDGET_DEFS: Record<CockpitWidgetId, CockpitWidgetDef> = {
  gauge: { id: 'gauge', minW: 3, maxW: 6, minH: 3, maxH: 6, defaultW: 4, defaultH: 4 },
  map: { id: 'map', minW: 3, maxW: 9, minH: 2, maxH: 6, defaultW: 5, defaultH: 3 },
  systems: { id: 'systems', minW: 2, maxW: 5, minH: 2, maxH: 5, defaultW: 3, defaultH: 2 },
  energy: { id: 'energy', minW: 2, maxW: 6, minH: 2, maxH: 3, defaultW: 4, defaultH: 2 },
  weather: { id: 'weather', minW: 2, maxW: 6, minH: 2, maxH: 3, defaultW: 3, defaultH: 2 },
  trip: { id: 'trip', minW: 2, maxW: 8, minH: 2, maxH: 3, defaultW: 5, defaultH: 2 },
  clock: { id: 'clock', minW: 2, maxW: 4, minH: 1, maxH: 2, defaultW: 3, defaultH: 1 },
  actions: { id: 'actions', minW: 2, maxW: 6, minH: 1, maxH: 2, defaultW: 5, defaultH: 1 },
  odometer: { id: 'odometer', minW: 2, maxW: 6, minH: 1, maxH: 2, defaultW: 3, defaultH: 1 },
};

export const COCKPIT_WIDGET_ORDER: readonly CockpitWidgetId[] = [
  'gauge',
  'map',
  'systems',
  'energy',
  'weather',
  'trip',
  'clock',
  'actions',
  'odometer',
];

export const COCKPIT_WIDGET_LABEL_KEYS: Record<CockpitWidgetId, string> = {
  gauge: 'widget.gauge',
  energy: 'widget.energy',
  map: 'widget.map',
  systems: 'widget.systems',
  odometer: 'widget.odometer',
  actions: 'widget.actions',
  trip: 'widget.trip',
  clock: 'widget.clock',
  weather: 'widget.weather',
};

export function isCockpitWidgetId(value: unknown): value is CockpitWidgetId {
  return typeof value === 'string' && (COCKPIT_WIDGET_ORDER as readonly string[]).includes(value);
}

export function clampWidgetSize(
  id: CockpitWidgetId,
  w: unknown,
  h: unknown,
): { w: number; h: number } {
  const def = COCKPIT_WIDGET_DEFS[id];
  const nw = Number.isFinite(Number(w)) ? Math.round(Number(w)) : def.defaultW;
  const nh = Number.isFinite(Number(h)) ? Math.round(Number(h)) : def.defaultH;
  return {
    w: Math.min(def.maxW, Math.max(def.minW, nw)),
    h: Math.min(def.maxH, Math.max(def.minH, nh)),
  };
}

export function defaultWidgets(): CockpitWidgetConfig[] {
  return COCKPIT_WIDGET_ORDER.map((id) => {
    const def = COCKPIT_WIDGET_DEFS[id];
    return { id, w: def.defaultW, h: def.defaultH, hidden: false };
  });
}

export function defaultCockpitLayout(): CockpitLayout {
  return { preset: 'classic', widgets: defaultWidgets() };
}

export function visibleArea(widgets: CockpitWidgetConfig[]): number {
  return widgets.reduce((sum, w) => sum + (w.hidden ? 0 : w.w * w.h), 0);
}

export function normalizeCockpitLayout(raw: unknown): CockpitLayout {
  const source = raw && typeof raw === 'object' ? (raw as Partial<CockpitLayout>) : {};
  const preset: CockpitPreset = source.preset === 'widgets' ? 'widgets' : 'classic';
  const rawList = Array.isArray(source.widgets) ? source.widgets : [];
  const seen = new Set<CockpitWidgetId>();
  const widgets: CockpitWidgetConfig[] = [];
  for (const item of rawList) {
    if (!item || typeof item !== 'object') continue;
    const candidate = item as Partial<CockpitWidgetConfig>;
    if (!isCockpitWidgetId(candidate.id) || seen.has(candidate.id)) continue;
    const size = clampWidgetSize(candidate.id, candidate.w, candidate.h);
    widgets.push({
      id: candidate.id,
      w: size.w,
      h: size.h,
      hidden: candidate.hidden === true,
    });
    seen.add(candidate.id);
  }
  // Completa con los widgets que falten (por ejemplo si se agregan en una version nueva).
  for (const id of COCKPIT_WIDGET_ORDER) {
    if (seen.has(id)) continue;
    const def = COCKPIT_WIDGET_DEFS[id];
    widgets.push({ id, w: def.defaultW, h: def.defaultH, hidden: true });
  }
  return { preset, widgets };
}

export function loadCockpitLayout(): CockpitLayout {
  try {
    const raw = localStorage.getItem(COCKPIT_LAYOUT_KEY);
    if (!raw) return defaultCockpitLayout();
    return normalizeCockpitLayout(JSON.parse(raw));
  } catch {
    return defaultCockpitLayout();
  }
}

export function saveCockpitLayout(layout: CockpitLayout): CockpitLayout {
  const next = normalizeCockpitLayout(layout);
  try {
    localStorage.setItem(COCKPIT_LAYOUT_KEY, JSON.stringify(next));
  } catch {
    // ignorar
  }
  return next;
}

export function reorderWidget(
  widgets: CockpitWidgetConfig[],
  fromId: CockpitWidgetId,
  toId: CockpitWidgetId,
): CockpitWidgetConfig[] {
  if (fromId === toId) return widgets;
  const fromIndex = widgets.findIndex((w) => w.id === fromId);
  const toIndex = widgets.findIndex((w) => w.id === toId);
  if (fromIndex < 0 || toIndex < 0) return widgets;
  const next = widgets.slice();
  const [moved] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, moved);
  return next;
}

export function resizeWidget(
  widgets: CockpitWidgetConfig[],
  id: CockpitWidgetId,
  w: number,
  h: number,
): CockpitWidgetConfig[] {
  const size = clampWidgetSize(id, w, h);
  return widgets.map((widget) => {
    if (widget.id !== id) return widget;
    let nextW = size.w;
    let nextH = size.h;
    // Si el widget es visible, no dejamos que la suma de areas supere la grilla.
    if (!widget.hidden) {
      const others = widgets.reduce(
        (sum, item) => sum + (item.id === id || item.hidden ? 0 : item.w * item.h),
        0,
      );
      const available = COCKPIT_GRID.cells - others;
      while (nextW * nextH > available && (nextW > COCKPIT_WIDGET_DEFS[id].minW || nextH > COCKPIT_WIDGET_DEFS[id].minH)) {
        if (nextW >= nextH && nextW > COCKPIT_WIDGET_DEFS[id].minW) nextW -= 1;
        else if (nextH > COCKPIT_WIDGET_DEFS[id].minH) nextH -= 1;
        else if (nextW > COCKPIT_WIDGET_DEFS[id].minW) nextW -= 1;
        else break;
      }
    }
    return { ...widget, w: nextW, h: nextH };
  });
}

export function toggleWidgetHidden(
  widgets: CockpitWidgetConfig[],
  id: CockpitWidgetId,
  hidden: boolean,
): CockpitWidgetConfig[] {
  if (!hidden) {
    const widget = widgets.find((w) => w.id === id);
    if (!widget) return widgets;
    const others = visibleArea(widgets.filter((w) => w.id !== id));
    if (others + widget.w * widget.h > COCKPIT_GRID.cells) return widgets;
  }
  return widgets.map((widget) => (widget.id === id ? { ...widget, hidden } : widget));
}
