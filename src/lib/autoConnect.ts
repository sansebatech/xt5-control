/** Preferencia de reconexión automática del EROBOT al reabrir/volver a la app. */

export const AUTO_RECONNECT_KEY = 'xt5.bleAutoReconnect.v1';

export interface AutoReconnectPrefs {
  /** true mientras el usuario quiera estar conectado; se apaga al desconectar a mano. */
  enabled: boolean;
  updatedAt: number;
}

export function loadAutoReconnectPrefs(): AutoReconnectPrefs {
  try {
    if (typeof localStorage === 'undefined') return { enabled: false, updatedAt: 0 };
    const raw = localStorage.getItem(AUTO_RECONNECT_KEY);
    if (!raw) return { enabled: false, updatedAt: 0 };
    const parsed = JSON.parse(raw) as Partial<AutoReconnectPrefs>;
    return {
      enabled: parsed?.enabled === true,
      updatedAt: typeof parsed.updatedAt === 'number' && Number.isFinite(parsed.updatedAt) ? parsed.updatedAt : 0,
    };
  } catch {
    return { enabled: false, updatedAt: 0 };
  }
}

export function saveAutoReconnectPrefs(enabled: boolean, now: number = Date.now()): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(AUTO_RECONNECT_KEY, JSON.stringify({ enabled: enabled === true, updatedAt: now }));
  } catch {
    // ignorar
  }
}

export interface AutoReconnectContext {
  prefs: AutoReconnectPrefs;
  status: string;
  demo: boolean;
  /** true si el usuario canceló/detachó manualmente en esta sesión. */
  manuallyStopped: boolean;
  native: boolean;
}

/** Solo reintenta si el usuario dejó la conexión activa y no está ya conectado/ocupado. */
export function shouldAutoReconnect(ctx: AutoReconnectContext): boolean {
  if (!ctx.prefs.enabled || ctx.demo || ctx.manuallyStopped) return false;
  if (ctx.status === 'connected' || ctx.status === 'connecting' || ctx.status === 'reconnecting') return false;
  return true;
}
