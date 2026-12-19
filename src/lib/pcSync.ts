import { Xt5Native, isNativeAndroid } from './native';

export interface PcSyncConfig {
  url: string;
  token: string;
}

const STORAGE_KEY = 'xt5.pcSync';

export function normalizePcUrl(raw: string): string {
  let value = raw.trim();
  if (!value) return '';
  if (!/^https?:\/\//i.test(value)) value = `http://${value}`;
  return value.replace(/\/+$/, '');
}

export function loadPcSyncConfig(): PcSyncConfig | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PcSyncConfig>;
    if (!parsed.url || !parsed.token) return null;
    return { url: normalizePcUrl(parsed.url), token: parsed.token.trim() };
  } catch {
    return null;
  }
}

export function savePcSyncConfig(config: PcSyncConfig): void {
  try {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ url: normalizePcUrl(config.url), token: config.token.trim() }),
    );
  } catch {
    // ignorar
  }
}

export interface PcInfo {
  name: string;
  version: string;
  token: string;
}

export async function checkPc(config: PcSyncConfig): Promise<PcInfo> {
  const url = normalizePcUrl(config.url);
  if (!url) throw new Error('Escribí la dirección de la PC (por ejemplo 192.168.1.4:4174).');
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 6000);
  try {
    const res = await fetch(`${url}/api/info`, { signal: controller.signal });
    if (!res.ok) throw new Error('La PC no respondió como XT5 Control.');
    const info = (await res.json()) as PcInfo;
    if (!info || info.name !== 'XT5 Control · Escritorio') throw new Error('Esa dirección no es de XT5 Control.');
    return info;
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      throw new Error('La PC no respondió. Revisá que Iniciar.bat esté abierto y que ambos estén en la misma Wi-Fi.');
    }
    throw error instanceof Error ? error : new Error('No se pudo conectar con la PC.');
  } finally {
    window.clearTimeout(timer);
  }
}

export async function syncTripsToPc(configInput?: PcSyncConfig): Promise<{ sent: number; total: number }> {
  if (!isNativeAndroid()) {
    throw new Error('La sincronización con la PC se usa desde el APK en el OPPO.');
  }
  const config = configInput ?? loadPcSyncConfig();
  if (!config) throw new Error('Primero cargá la dirección y el código de la PC.');
  const url = normalizePcUrl(config.url);
  const token = config.token.trim();
  if (!url || !token) throw new Error('Faltan la dirección o el código de la PC.');
  await checkPc({ url, token });

  const list = await Xt5Native.listTrips();
  const trips = list.trips || [];
  let sent = 0;
  for (const summary of trips) {
    const file = await Xt5Native.getTripFile({ name: `trip-${summary.id}.json` });
    const res = await fetch(`${url}/api/trips`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Xt5-Token': token },
      body: JSON.stringify(file.trip),
    });
    if (!res.ok) {
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      throw new Error(body.error || `La PC rechazó el viaje (${res.status}). Revisá el código.`);
    }
    sent += 1;
  }
  return { sent, total: trips.length };
}
