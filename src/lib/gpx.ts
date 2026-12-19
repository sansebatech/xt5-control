import type { MarkerSpec, RouteOption } from '../types';
import { slugify } from './format';

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function buildGpx(option: RouteOption, markers: MarkerSpec[], name: string): string {
  const wpts = markers
    .map((marker) => {
      const type = marker.kind === 'start' ? 'Inicio' : marker.kind === 'end' ? 'Destino' : 'Parada';
      return `  <wpt lat="${marker.lat.toFixed(6)}" lon="${marker.lon.toFixed(6)}"><name>${escapeXml(`${type}: ${marker.name}`)}</name></wpt>`;
    })
    .join('\n');

  const points: string[] = [];
  for (const leg of option.legs) {
    points.push('    <trkseg>');
    for (const segment of option.segments) {
      if (segment.legIndex !== leg.index) continue;
      for (const coord of segment.geometry) {
        const [lon, lat, ele] = coord;
        const eleTag = typeof ele === 'number' && Number.isFinite(ele) ? `<ele>${ele.toFixed(1)}</ele>` : '';
        points.push(`      <trkpt lat="${lat.toFixed(6)}" lon="${lon.toFixed(6)}">${eleTag}</trkpt>`);
      }
    }
    points.push('    </trkseg>');
  }

  return `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="XT5 Control" xmlns="http://www.topografix.com/GPX/1/1">
  <metadata><name>${escapeXml(name)}</name><time>${new Date().toISOString()}</time></metadata>
${wpts}
  <trk>
    <name>${escapeXml(name)}</name>
    <type>e-scooter</type>
${points.join('\n')}
  </trk>
</gpx>
`;
}

export function downloadGpx(option: RouteOption, markers: MarkerSpec[], name: string): string {
  const gpx = buildGpx(option, markers, name);
  const blob = new Blob([gpx], { type: 'application/gpx+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const date = new Date().toISOString().slice(0, 10);
  const filename = `${slugify(name)}-${date}.gpx`;
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  return filename;
}
