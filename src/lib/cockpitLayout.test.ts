import { describe, expect, it } from 'vitest';
import {
  COCKPIT_GRID,
  COCKPIT_LAYOUT_KEY,
  COCKPIT_WIDGET_ORDER,
  clampWidgetSize,
  defaultCockpitLayout,
  defaultWidgets,
  loadCockpitLayout,
  normalizeCockpitLayout,
  reorderWidget,
  resizeWidget,
  saveCockpitLayout,
  toggleWidgetHidden,
  visibleArea,
} from './cockpitLayout';

describe('cockpitLayout', () => {
  it('defaults to the classic preset with all widgets present', () => {
    const layout = defaultCockpitLayout();
    expect(layout.preset).toBe('classic');
    expect(layout.widgets.map((w) => w.id)).toEqual([...COCKPIT_WIDGET_ORDER]);
    expect(visibleArea(layout.widgets)).toBeLessThanOrEqual(COCKPIT_GRID.cells);
  });

  it('normalizes invalid presets, duplicates and sizes', () => {
    const layout = normalizeCockpitLayout({
      preset: 'nope',
      widgets: [
        { id: 'map', w: 99, h: -5, hidden: false },
        { id: 'map', w: 3, h: 3, hidden: true },
        { id: 'unknown', w: 3, h: 3, hidden: false },
        { id: 'energy', w: 1, h: 1, hidden: true },
      ],
    });
    expect(layout.preset).toBe('classic');
    const map = layout.widgets.find((w) => w.id === 'map')!;
    expect(map.w).toBe(9);
    expect(map.h).toBe(2);
    const energy = layout.widgets.find((w) => w.id === 'energy')!;
    expect(energy.w).toBe(2);
    expect(energy.h).toBe(2);
    expect(energy.hidden).toBe(true);
    expect(layout.widgets).toHaveLength(COCKPIT_WIDGET_ORDER.length);
    // Los widgets faltantes se completan ocultos.
    expect(layout.widgets.find((w) => w.id === 'gauge')!.hidden).toBe(true);
  });

  it('clamps sizes to each widget definition', () => {
    expect(clampWidgetSize('actions', 0, 99)).toEqual({ w: 2, h: 2 });
    expect(clampWidgetSize('systems', 99, 0)).toEqual({ w: 5, h: 2 });
    expect(clampWidgetSize('gauge', 'x' as unknown as number, 4)).toEqual({ w: 4, h: 4 });
  });

  it('reorders widgets by drag target', () => {
    const widgets = defaultWidgets();
    const reordered = reorderWidget(widgets, 'map', 'gauge');
    expect(reordered.map((w) => w.id).slice(0, 2)).toEqual(['map', 'gauge']);
    expect(reorderWidget(widgets, 'map', 'map')).toBe(widgets);
    expect(reorderWidget(widgets, 'map', 'nope' as never)).toBe(widgets);
  });

  it('resizes without exceeding the grid area', () => {
    const widgets = defaultWidgets();
    expect(visibleArea(widgets)).toBe(COCKPIT_GRID.cells);
    const next = resizeWidget(widgets, 'map', 9, 6);
    expect(visibleArea(next)).toBeLessThanOrEqual(COCKPIT_GRID.cells);
    const map = next.find((w) => w.id === 'map')!;
    // Con el tablero lleno solo puede dejar el mismo tamano o achicarse segun limites.
    expect(map.w * map.h).toBeLessThanOrEqual(20);
  });

  it('hides and shows widgets only when there is room', () => {
    const widgets = defaultWidgets();
    const hidden = toggleWidgetHidden(widgets, 'map', true);
    expect(hidden.find((w) => w.id === 'map')!.hidden).toBe(true);
    expect(visibleArea(hidden)).toBe(COCKPIT_GRID.cells - 15);
    const shown = toggleWidgetHidden(hidden, 'map', false);
    expect(shown.find((w) => w.id === 'map')!.hidden).toBe(false);
    // Si no hay espacio, no se vuelve a mostrar.
    const tooBigHidden = hidden.map((w) => (w.id === 'map' ? { ...w, w: 9, h: 6 } : w));
    expect(toggleWidgetHidden(tooBigHidden, 'map', false)).toBe(tooBigHidden);
  });

  it('saves and loads the layout from localStorage', () => {
    const original = globalThis.localStorage;
    const map = new Map<string, string>();
    Object.defineProperty(globalThis, 'localStorage', {
      value: {
        getItem: (k: string) => (map.has(k) ? map.get(k)! : null),
        setItem: (k: string, v: string) => void map.set(k, v),
        removeItem: (k: string) => void map.delete(k),
      },
      configurable: true,
    });
    try {
      const layout = { preset: 'widgets' as const, widgets: defaultWidgets() };
      saveCockpitLayout(layout);
      expect(map.has(COCKPIT_LAYOUT_KEY)).toBe(true);
      const loaded = loadCockpitLayout();
      expect(loaded.preset).toBe('widgets');
      expect(loaded.widgets).toHaveLength(COCKPIT_WIDGET_ORDER.length);
    } finally {
      Object.defineProperty(globalThis, 'localStorage', { value: original, configurable: true });
    }
  });
});
