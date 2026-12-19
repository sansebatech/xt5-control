import { useEffect, useMemo, useRef, useState } from 'react';
import type { TelemetryChartPoint } from '../lib/telemetryStore';

const MAX_POINTS = 120;
const SPEED_MAX = 60;
const BATTERY_MAX = 100;
const HEIGHT = 190;
const PAD = { left: 34, right: 42, top: 16, bottom: 26 };
const SPEED_TICKS = [60, 45, 30, 15, 0];
const BATTERY_TICKS = [100, 75, 50, 25, 0];
const SPEED_COLOR = 'var(--cc-orange)';
const BATTERY_COLOR = 'var(--cc-orange-soft)';
const GRID_COLOR = 'var(--cc-line)';
const DOT_STROKE = 'var(--cc-surface)';
const AREA_FILL = 'rgba(255, 106, 26, 0.10)';

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function formatChartTime(t: number): string {
  return new Date(t).toLocaleTimeString('es-AR', { hour12: false });
}

export function TelemetryChart({ history }: { history: TelemetryChartPoint[] }) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(560);

  useEffect(() => {
    const node = wrapRef.current;
    if (!node) return;
    const update = () => setWidth(Math.max(280, Math.min(720, node.clientWidth)));
    update();
    const observer = new ResizeObserver(update);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const chart = useMemo(() => {
    const points = history.slice(-MAX_POINTS);
    if (points.length === 0) return null;

    const plotW = Math.max(80, width - PAD.left - PAD.right);
    const plotH = HEIGHT - PAD.top - PAD.bottom;
    const t0 = points[0].t;
    const t1 = points[points.length - 1].t;
    const span = Math.max(1, t1 - t0);
    const x = (t: number) =>
      points.length === 1 ? PAD.left + plotW / 2 : PAD.left + ((t - t0) / span) * plotW;
    const ySpeed = (value: number) => PAD.top + (1 - clamp(value, 0, SPEED_MAX) / SPEED_MAX) * plotH;
    const yBat = (value: number) => PAD.top + (1 - clamp(value, 0, BATTERY_MAX) / BATTERY_MAX) * plotH;

    let speedPath = '';
    let batteryPath = '';
    points.forEach((point, index) => {
      const px = x(point.t).toFixed(1);
      speedPath += `${index === 0 ? 'M' : 'L'}${px} ${ySpeed(point.speedKmh).toFixed(1)} `;
      batteryPath += `${index === 0 ? 'M' : 'L'}${px} ${yBat(point.batteryPct).toFixed(1)} `;
    });
    const firstX = x(points[0].t).toFixed(1);
    const lastX = x(points[points.length - 1].t).toFixed(1);
    const bottomY = (PAD.top + plotH).toFixed(1);
    const batteryArea =
      points.length > 1 ? `${batteryPath}L${lastX} ${bottomY} L${firstX} ${bottomY} Z` : '';

    return {
      points,
      plotW,
      plotH,
      t0,
      t1,
      x,
      ySpeed,
      yBat,
      speedPath,
      batteryPath,
      batteryArea,
      last: points[points.length - 1],
    };
  }, [history, width]);

  return (
    <div className="chart telemetry-chart" ref={wrapRef}>
      {!chart ? (
        <div className="chart-empty">
          Sin datos todavía. Conectá el EROBOT o probá la demo para ver velocidad y batería.
        </div>
      ) : (
        <svg
          className="chart-svg"
          viewBox={`0 0 ${width} ${HEIGHT}`}
          width="100%"
          height={HEIGHT}
          role="img"
          aria-label={`Gráfico de velocidad y batería de los últimos 2 minutos: ${chart.points.length} muestras, última velocidad ${Math.round(
            chart.last.speedKmh,
          )} kilómetros por hora y batería ${Math.round(chart.last.batteryPct)} por ciento.`}
        >
          {SPEED_TICKS.map((speedTick, index) => {
            const y = PAD.top + (index / (SPEED_TICKS.length - 1)) * chart.plotH;
            return (
              <g key={speedTick}>
                <line
                  x1={PAD.left}
                  x2={PAD.left + chart.plotW}
                  y1={y}
                  y2={y}
                  stroke={GRID_COLOR}
                  strokeWidth="1"
                />
                <text
                  x={PAD.left - 7}
                  y={y + 3.5}
                  textAnchor="end"
                  className="chart-tick telemetry-chart__tick--speed"
                >
                  {speedTick}
                </text>
                <text
                  x={PAD.left + chart.plotW + 7}
                  y={y + 3.5}
                  textAnchor="start"
                  className="chart-tick telemetry-chart__tick--battery"
                >
                  {BATTERY_TICKS[index]} %
                </text>
              </g>
            );
          })}

          {chart.points.length === 1 ? (
            <text x={chart.x(chart.t0)} y={HEIGHT - 7} textAnchor="middle" className="chart-tick">
              {formatChartTime(chart.t0)}
            </text>
          ) : (
            [chart.t0, (chart.t0 + chart.t1) / 2, chart.t1].map((tick, index) => (
              <text
                key={`x-${index}`}
                x={chart.x(tick)}
                y={HEIGHT - 7}
                textAnchor={index === 0 ? 'start' : index === 2 ? 'end' : 'middle'}
                className="chart-tick"
              >
                {formatChartTime(tick)}
              </text>
            ))
          )}

          {chart.batteryArea ? <path d={chart.batteryArea} fill={AREA_FILL} /> : null}
          <path
            d={chart.speedPath}
            fill="none"
            stroke={SPEED_COLOR}
            strokeWidth="2"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
          <path
            d={chart.batteryPath}
            fill="none"
            stroke={BATTERY_COLOR}
            strokeWidth="2.6"
            strokeLinejoin="round"
            strokeLinecap="round"
          />

          <circle
            cx={chart.x(chart.last.t)}
            cy={chart.ySpeed(chart.last.speedKmh)}
            r="4"
            fill={SPEED_COLOR}
            stroke={DOT_STROKE}
            strokeWidth="2"
          />
          <circle
            cx={chart.x(chart.last.t)}
            cy={chart.yBat(chart.last.batteryPct)}
            r="4"
            fill={BATTERY_COLOR}
            stroke={DOT_STROKE}
            strokeWidth="2"
          />
        </svg>
      )}
    </div>
  );
}
