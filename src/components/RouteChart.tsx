import { useEffect, useMemo, useRef, useState, type PointerEvent } from 'react';
import type { ProfilePoint, RouteOption } from '../types';
import { formatKm, formatPct } from '../lib/format';
import { t } from '../lib/i18n';

interface RouteChartProps {
  option: RouteOption;
  profile: ProfilePoint[];
}

interface HoverState {
  index: number;
  x: number;
  y: number;
}

export function RouteChart({ option, profile }: RouteChartProps) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(560);
  const [hover, setHover] = useState<HoverState | null>(null);

  useEffect(() => {
    const node = wrapRef.current;
    if (!node) return;
    const update = () => setWidth(Math.max(280, Math.min(720, node.clientWidth)));
    update();
    const observer = new ResizeObserver(update);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const height = 228;
  const pad = { left: 34, right: 40, top: 18, bottom: 28 };
  const plotW = Math.max(80, width - pad.left - pad.right);
  const plotH = height - pad.top - pad.bottom;

  const chart = useMemo(() => {
    const points = profile.filter((p) => Number.isFinite(p.distM) && Number.isFinite(p.eleM));
    if (points.length < 2) return null;
    const maxDist = Math.max(1, points[points.length - 1].distM);
    const elevations = points.map((p) => p.eleM);
    let minEle = Math.min(...elevations);
    let maxEle = Math.max(...elevations);
    if (maxEle - minEle < 8) {
      const mid = (maxEle + minEle) / 2;
      minEle = mid - 5;
      maxEle = mid + 5;
    }
    minEle = Math.floor(minEle - 3);
    maxEle = Math.ceil(maxEle + 3);
    const batteries = points.map((p) => p.batteryPct);
    const minBat = Math.min(-10, Math.floor(Math.min(...batteries) / 10) * 10);
    const maxBat = 100;

    const x = (distM: number) => pad.left + (distM / maxDist) * plotW;
    const yEle = (ele: number) => pad.top + (1 - (ele - minEle) / (maxEle - minEle)) * plotH;
    const yBat = (bat: number) => pad.top + (1 - (bat - minBat) / (maxBat - minBat)) * plotH;

    let line = '';
    let area = '';
    points.forEach((p, index) => {
      const px = x(p.distM);
      const py = yEle(p.eleM);
      line += `${index === 0 ? 'M' : 'L'}${px.toFixed(1)} ${py.toFixed(1)} `;
    });
    area = `${line}L${x(maxDist).toFixed(1)} ${(pad.top + plotH).toFixed(1)} L${pad.left.toFixed(1)} ${(pad.top + plotH).toFixed(1)} Z`;

    let batteryPath = '';
    points.forEach((p, index) => {
      batteryPath += `${index === 0 ? 'M' : 'L'}${x(Math.min(maxDist, Math.max(0, p.distM))).toFixed(1)} ${yBat(p.batteryPct).toFixed(1)} `;
    });

    const eleTicks = [minEle, Math.round((minEle + maxEle) / 2), maxEle];
    const batTicks = [0, 50, 100];
    const xTicks = [0, maxDist / 2, maxDist];

    return { points, maxDist, minEle, maxEle, minBat, maxBat, x, yEle, yBat, area, line, batteryPath, eleTicks, batTicks, xTicks };
  }, [profile, pad.left, pad.right, pad.top, pad.bottom, plotH, plotW]);

  const handlePointer = (event: PointerEvent<SVGSVGElement>) => {
    if (!chart) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const svgX = ((event.clientX - rect.left) / rect.width) * width;
    const distRatio = Math.max(0, Math.min(1, (svgX - pad.left) / plotW));
    const targetDist = distRatio * chart.maxDist;
    let nearest = 0;
    let bestDelta = Infinity;
    for (let i = 0; i < chart.points.length; i += 1) {
      const delta = Math.abs(chart.points[i].distM - targetDist);
      if (delta < bestDelta) {
        bestDelta = delta;
        nearest = i;
      }
    }
    const point = chart.points[nearest];
    setHover({ index: nearest, x: chart.x(point.distM), y: chart.yEle(point.eleM) });
  };

  if (!chart) {
    return (
      <div className="chart-empty">{t('chart.empty')}</div>
    );
  }

  const hoverPoint = hover ? chart.points[hover.index] : null;
  const tooltipLeft = hover ? Math.min(width - 194, Math.max(8, hover.x + 12)) : 0;
  const tooltipTop = hover ? Math.max(4, Math.min(height - 92, hover.y - 18)) : 0;
  const batteryStroke = option.feasible ? '#0E6F63' : '#B23A24';

  return (
    <div className="chart" ref={wrapRef}>
      <div className="chart-legend" aria-hidden="true">
        <span className="chart-legend__item">
          <span className="chart-legend__swatch chart-legend__swatch--ele" />
          {t('chart.elevation')}
        </span>
        <span className="chart-legend__item">
          <span className="chart-legend__line" style={{ background: batteryStroke }} />
          {t('chart.battery')}
        </span>
      </div>
      <svg
        className="chart-svg"
        viewBox={`0 0 ${width} ${height}`}
        width="100%"
        height={height}
        role="img"
        aria-label={t('chart.aria', {
          gain: option.elevationGainM,
          loss: option.elevationLossM,
          end: Math.round(option.batteryEndPct),
        })}
        onPointerMove={handlePointer}
        onPointerDown={handlePointer}
        onPointerLeave={(event) => {
          // En pantallas táctiles el tooltip queda fijo después del toque; en mouse se oculta al salir.
          if (event.pointerType !== 'touch') setHover(null);
        }}
      >
        <defs>
          <linearGradient id="chart-area-gradient" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#9EAD8D" stopOpacity="0.62" />
            <stop offset="100%" stopColor="#DDE3D2" stopOpacity="0.2" />
          </linearGradient>
        </defs>

        {chart.eleTicks.map((tick) => {
          const y = chart.yEle(tick);
          return (
            <g key={`ele-${tick}`}>
              <line x1={pad.left} x2={pad.left + plotW} y1={y} y2={y} stroke="#D9D4C6" strokeWidth="1" />
              <text x={pad.left - 8} y={y + 4} textAnchor="end" className="chart-tick">
                {tick}
              </text>
            </g>
          );
        })}

        {chart.batTicks.map((tick) => (
          <text key={`bat-${tick}`} x={pad.left + plotW + 8} y={chart.yBat(tick) + 4} textAnchor="start" className="chart-tick">
            {tick} %
          </text>
        ))}

        {chart.xTicks.map((tick, index) => (
          <text
            key={`x-${tick}`}
            x={chart.x(tick)}
            y={height - 7}
            textAnchor={index === 0 ? 'start' : index === chart.xTicks.length - 1 ? 'end' : 'middle'}
            className="chart-tick"
          >
            {tick === 0 ? '0' : formatKm(tick)}
          </text>
        ))}

        <path d={chart.area} fill="url(#chart-area-gradient)" />
        <path d={chart.line} fill="none" stroke="#5C6754" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
        <path
          d={chart.batteryPath}
          fill="none"
          stroke={batteryStroke}
          strokeWidth="2.6"
          strokeLinejoin="round"
          strokeLinecap="round"
        />

        {chart.minBat < 0 ? (
          <g>
            <line
              x1={pad.left}
              x2={pad.left + plotW}
              y1={chart.yBat(0)}
              y2={chart.yBat(0)}
              stroke="#B23A24"
              strokeWidth="1.2"
              strokeDasharray="4 4"
            />
            <text x={pad.left + 4} y={chart.yBat(0) - 5} className="chart-zero-label">
              {t('chart.zero')}
            </text>
          </g>
        ) : null}

        {hover && hoverPoint ? (
          <g pointerEvents="none">
            <line x1={hover.x} x2={hover.x} y1={pad.top} y2={pad.top + plotH} stroke="#14170F" strokeWidth="1" strokeDasharray="3 3" opacity="0.55" />
            <circle cx={hover.x} cy={hover.y} r="4" fill="#FAF8F2" stroke="#14170F" strokeWidth="2" />
            <circle cx={hover.x} cy={chart.yBat(hoverPoint.batteryPct)} r="4" fill={batteryStroke} stroke="#FAF8F2" strokeWidth="2" />
          </g>
        ) : null}
      </svg>

      {hover && hoverPoint ? (
        <div className="chart-tooltip" style={{ left: tooltipLeft, top: tooltipTop }} role="status">
          <strong>{formatKm(hoverPoint.distM)}</strong>
          <span>{t('chart.altitude', { m: Math.round(hoverPoint.eleM) })}</span>
          <span>{t('chart.batteryValue', { pct: formatPct(hoverPoint.batteryPct, hoverPoint.batteryPct < 10 ? 1 : 0) })}</span>
          <span>{t('chart.speed', { speed: Math.round(hoverPoint.speedKmh) })}</span>
        </div>
      ) : null}
    </div>
  );
}
