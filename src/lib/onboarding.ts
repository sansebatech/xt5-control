import { XT5_SPECS } from './scooter';

export const SETUP_DONE_KEY = 'xt5.setupDone.v1';

export const MIN_RIDER_KG = 35;
export const MAX_RIDER_KG = 130;
export const MIN_CARGO_KG = 0;
export const MAX_CARGO_KG = 30;

export function loadSetupDone(): boolean {
  try {
    if (typeof localStorage === 'undefined') return false;
    return localStorage.getItem(SETUP_DONE_KEY) === '1';
  } catch {
    return false;
  }
}

export function markSetupDone(): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(SETUP_DONE_KEY, '1');
  } catch {
    // ignorar
  }
}

export interface WeightSetupResult {
  ok: boolean;
  riderKg?: number;
  cargoKg?: number;
  errorKey?: 'setup.errorWeight' | 'setup.errorCargo' | 'setup.errorMax';
}

/** Valida peso del conductor y equipaje habitual (rangos y carga máxima del XT5). */
export function parseWeightSetup(riderRaw: string | number, cargoRaw: string | number): WeightSetupResult {
  const rider = Number(String(riderRaw).replace(',', '.'));
  const cargo = Number(String(cargoRaw).replace(',', '.'));
  if (!Number.isFinite(rider) || rider < MIN_RIDER_KG || rider > MAX_RIDER_KG) {
    return { ok: false, errorKey: 'setup.errorWeight' };
  }
  if (!Number.isFinite(cargo) || cargo < MIN_CARGO_KG || cargo > MAX_CARGO_KG) {
    return { ok: false, errorKey: 'setup.errorCargo' };
  }
  if (rider + cargo > XT5_SPECS.maxLoadKg) {
    return { ok: false, errorKey: 'setup.errorMax' };
  }
  return { ok: true, riderKg: Math.round(rider), cargoKg: Math.round(cargo) };
}
