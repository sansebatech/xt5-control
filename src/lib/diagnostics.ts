import type { Lang } from './i18n';
import type { StoredError } from './prefs';

export interface SupportReportInput {
  appVersion: string;
  lang: Lang;
  theme?: string;
  permissions?: {
    granted?: boolean;
    fineLocation?: boolean;
    bluetooth?: boolean;
    bluetoothEnabled?: boolean;
    notificationsEnabled?: boolean;
    batteryUnrestricted?: boolean;
    sdkInt?: number;
  } | null;
  ble?: { status?: string; deviceName?: string | null; hasBluetooth?: boolean; bluetoothEnabled?: boolean } | null;
  trip?: {
    active?: boolean;
    hasFix?: boolean;
    gpsAgeMs?: number;
    trackPoints?: number;
    lockedMoveCount?: number;
    gpsStarted?: boolean;
  } | null;
  lastTrip?: { endedAt?: number; startedAt?: number; distanceM?: number; durationS?: number } | null;
  offlineActive: boolean;
  offlineForced: boolean;
  online?: boolean;
  offlinePack?: { tiles?: boolean; graph?: boolean; places?: boolean } | null;
  tripsCount: number;
  tripsBytes?: number;
  voiceEnabled?: boolean;
  ttsStatus?: string | null;
  errors?: StoredError[];
  now?: number;
}

function mark(value: unknown): string {
  return value ? 'ok' : 'no';
}

function fmtDate(ts: number | undefined): string {
  if (!ts) return '--';
  try {
    return new Date(ts).toISOString().replace('T', ' ').slice(0, 16);
  } catch {
    return '--';
  }
}

/**
 * Informe técnico compacto para soporte. NUNCA incluye tokens, códigos de
 * sincronización ni coordenadas exactas.
 */
export function buildSupportReport(input: SupportReportInput): string {
  const en = input.lang === 'en';
  const lines: string[] = [];
  lines.push(en ? 'XT5 Control · Diagnostics report' : 'XT5 Control · Informe de diagnóstico');
  lines.push(`${en ? 'Date' : 'Fecha'}: ${fmtDate(input.now ?? Date.now())}`);
  const sdk = input.permissions?.sdkInt;
  lines.push(
    `${en ? 'App' : 'App'}: ${input.appVersion}${sdk ? ` · Android SDK ${sdk}` : ''} · ${en ? 'Lang' : 'Idioma'}: ${input.lang}${input.theme ? ` · ${en ? 'Theme' : 'Tema'}: ${input.theme}` : ''}`,
  );
  const p = input.permissions;
  if (p) {
    lines.push(
      `${en ? 'Permissions' : 'Permisos'}: ${en ? 'location' : 'ubicación'} ${mark(p.fineLocation)} · Bluetooth ${mark(p.bluetooth)} (${en ? 'on' : 'encendido'} ${mark(p.bluetoothEnabled)}) · ${en ? 'notifications' : 'notificaciones'} ${mark(p.notificationsEnabled)} · ${en ? 'battery unrestricted' : 'batería sin restricción'} ${mark(p.batteryUnrestricted)}`,
    );
  } else {
    lines.push(`${en ? 'Permissions' : 'Permisos'}: --`);
  }
  const ble = input.ble;
  if (ble) {
    const name = ble.deviceName ? ` · ${ble.deviceName}` : '';
    lines.push(`BLE: ${ble.status || 'unknown'}${name} · ${en ? 'available' : 'disponible'} ${mark(ble.hasBluetooth)} · ${en ? 'on' : 'encendido'} ${mark(ble.bluetoothEnabled)}`);
  } else {
    lines.push('BLE: --');
  }
  const trip = input.trip;
  if (trip) {
    const age = typeof trip.gpsAgeMs === 'number' && trip.gpsAgeMs >= 0 ? `${Math.round(trip.gpsAgeMs / 1000)} s` : '--';
    lines.push(
      `${en ? 'GPS' : 'GPS'}: ${en ? 'fix' : 'señal'} ${mark(trip.hasFix)} · ${en ? 'age' : 'edad'} ${age} · ${en ? 'active trip' : 'viaje activo'} ${trip.active ? (en ? 'yes' : 'sí') : 'no'} · ${en ? 'points' : 'puntos'} ${trip.trackPoints ?? 0} · ${en ? 'locked moves' : 'movimientos con bloqueo'} ${trip.lockedMoveCount ?? 0}`,
    );
  } else {
    lines.push(`${en ? 'GPS' : 'GPS'}: --`);
  }
  const last = input.lastTrip;
  if (last) {
    const km = ((last.distanceM ?? 0) / 1000).toFixed(1);
    const min = Math.round((last.durationS ?? 0) / 60);
    lines.push(`${en ? 'Last trip' : 'Último viaje'}: ${fmtDate(last.endedAt || last.startedAt)} · ${km} km · ${min} min`);
  } else {
    lines.push(`${en ? 'Last trip' : 'Último viaje'}: --`);
  }
  lines.push(
    `${en ? 'Offline mode' : 'Modo offline'}: ${input.offlineActive ? (en ? 'active' : 'activo') : (en ? 'off' : 'inactivo')} (${en ? 'forced' : 'forzado'} ${mark(input.offlineForced)})${input.online === undefined ? '' : ` · ${en ? 'network' : 'red'} ${input.online ? 'online' : 'offline'}`}`,
  );
  if (input.offlinePack) {
    const pack = input.offlinePack;
    lines.push(
      `${en ? 'Offline pack' : 'Pack offline'}: ${en ? 'tiles' : 'tiles'} ${mark(pack.tiles)} · ${en ? 'graph' : 'grafo'} ${mark(pack.graph)} · ${en ? 'places' : 'lugares'} ${mark(pack.places)}`,
    );
  }
  const sizeKb = input.tripsBytes !== undefined && input.tripsBytes > 0 ? ` (${(input.tripsBytes / 1024).toFixed(1)} KB)` : '';
  lines.push(`${en ? 'Saved trips' : 'Viajes guardados'}: ${input.tripsCount}${sizeKb}`);
  if (input.voiceEnabled !== undefined) {
    lines.push(`${en ? 'Voice' : 'Voz'}: ${input.voiceEnabled ? (en ? 'enabled' : 'activada') : (en ? 'disabled' : 'desactivada')}${input.ttsStatus ? ` · TTS: ${input.ttsStatus}` : ''}`);
  }
  const errors = input.errors || [];
  if (errors.length > 0) {
    lines.push(en ? 'Latest errors:' : 'Últimos errores:');
    for (const err of errors.slice(-4)) {
      lines.push(`- [${err.context}] ${err.message}`);
    }
  } else {
    lines.push(en ? 'Latest errors: none' : 'Últimos errores: ninguno');
  }
  return lines.join('\n');
}
