const nf0 = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 0 });
const nf1 = new Intl.NumberFormat('es-AR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

export function formatKm(distanceM: number): string {
  if (!Number.isFinite(distanceM)) return '0 km';
  if (distanceM < 1000) return `${nf0.format(Math.round(distanceM / 10) * 10)} m`;
  const km = distanceM / 1000;
  return `${km >= 100 ? nf0.format(km) : nf1.format(km)} km`;
}

export function formatKmExact(distanceM: number): string {
  const km = distanceM / 1000;
  return `${nf1.format(km)} km`;
}

export function formatDuration(totalSeconds: number): string {
  if (!Number.isFinite(totalSeconds) || totalSeconds < 0) return '0 min';
  const s = Math.round(totalSeconds);
  if (s < 60) return `${s} s`;
  const minutes = Math.round(s / 60);
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`;
}

export function formatDurationLong(totalSeconds: number): string {
  if (!Number.isFinite(totalSeconds) || totalSeconds < 0) return '0 min';
  const minutes = Math.round(totalSeconds / 60);
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (rest === 0) return `${hours} h`;
  return `${hours} h ${rest} min`;
}

export function formatPct(value: number, digits = 0): string {
  if (!Number.isFinite(value)) return '0 %';
  const rounded = digits === 0 ? Math.round(value) : Number(value.toFixed(digits));
  return `${digits === 0 ? nf0.format(rounded) : nf1.format(rounded)} %`;
}

export function formatSpeed(kmh: number): string {
  if (!Number.isFinite(kmh)) return '0 km/h';
  return `${Math.round(kmh)} km/h`;
}

export function formatSignedPct(value: number): string {
  if (!Number.isFinite(value)) return '0 %';
  const rounded = Math.round(value * 10) / 10;
  const sign = rounded > 0 ? '+' : rounded < 0 ? '−' : '';
  return `${sign}${nf1.format(Math.abs(rounded))} %`;
}

export function formatWeight(kg: number): string {
  return `${nf0.format(kg)} kg`;
}

export function formatNumber(value: number, digits = 0): string {
  return digits === 0 ? nf1.format(value) : nf1.format(value);
}

export function formatClockTime(timestamp: number): string {
  return new Intl.DateTimeFormat('es-AR', { hour: '2-digit', minute: '2-digit', hour12: false }).format(timestamp);
}

export function formatDateShort(timestamp: number): string {
  return new Intl.DateTimeFormat('es-AR', { day: '2-digit', month: 'short' }).format(timestamp);
}

export function formatTemperature(c: number): string {
  return `${Math.round(c)} °C`;
}

export function compassLabel(deg: number): string {
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'];
  const idx = Math.round((((deg % 360) + 360) % 360) / 45) % 8;
  return dirs[idx];
}

export function shortPlaceName(label: string): string {
  const parts = label.split(',').map((p) => p.trim()).filter(Boolean);
  return parts[0] || 'Punto';
}

export function slugify(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60) || 'recorrido';
}
