import { useMemo } from 'react';
import type { TelemetryController } from '../../hooks/useTelemetry';
import type { ScooterSettings } from '../../types';
import type { NativeTripSummary } from '../../lib/native';
import { modeLimitLabel, modeName } from '../../lib/telemetry';
import { estimateCruiseRange } from '../../lib/range';
import { loadTelemetryPrefs } from '../../lib/storage';
import { XT5_SPECS } from '../../lib/scooter';
import type { HomeLocation } from '../../lib/offlineMode';

interface ApkGarageProps {
  telemetry: TelemetryController;
  settings: ScooterSettings;
  lastTrip: NativeTripSummary | null;
  tripActive: boolean;
  onPlanTrip: () => void;
  onStartFreeTrip: () => void;
  onOpenSummary: () => void;
  home: HomeLocation | null;
  goingHome: boolean;
  onGoHome: () => void;
  onEditHome: () => void;
}

const nf1 = new Intl.NumberFormat('es-AR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const nf2 = new Intl.NumberFormat('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const formatTime = (ts: number) => new Date(ts).toLocaleTimeString('es-AR', { hour12: false });
const toggle = (v: boolean | null, on: string, off: string) => (v === null ? '--' : v ? on : off);

export function ApkGarage({
  telemetry,
  settings,
  lastTrip,
  tripActive,
  onPlanTrip,
  onStartFreeTrip,
  onOpenSummary,
  home,
  goingHome,
  onGoHome,
  onEditHome,
}: ApkGarageProps) {
  const { latest, diagnostics } = telemetry.store;
  const connected = telemetry.status === 'connected';
  const connecting = telemetry.status === 'connecting';
  const demo = telemetry.demo;
  const prefs = useMemo(() => loadTelemetryPrefs(), []);
  const batteryPct = latest.battery;
  const hasReading = latest.updatedAt !== null;
  const liveBattery = telemetry.liveBatteryPct ?? batteryPct ?? settings.batteryPct;
  const quickRange = estimateCruiseRange({
    speedKmh: prefs.cruiseSpeedKmh,
    motors: prefs.motors,
    totalMassKg: XT5_SPECS.scooterMassKg + settings.riderKg + settings.cargoKg,
    batteryPct: liveBattery,
    batteryHealthPct: settings.batteryHealthPct,
    temperatureC: 20,
  });
  const limit = latest.speedLimitKmh;
  const mode = latest.mode;
  const modeText = mode !== null ? modeName(mode) : '--';
  const modeSub = mode !== null ? (modeLimitLabel(mode) ?? '') : 'Conectá para leer la marcha';
  const staleFrames = connected
    ? Object.values(diagnostics).filter((f) => Date.now() - f.lastAt > 12000)
    : [];
  const stateChip = connected ? (demo ? 'Demo' : 'En vivo') : connecting ? 'Conectando…' : 'Sin conexión';
  const updatedText = hasReading ? `Actualizado ${formatTime(latest.updatedAt!)}` : 'Sin lecturas todavía';

  const tellRows = [
    {
      key: 'lights',
      label: 'Luces',
      value: toggle(latest.lightsOn, 'Encendidas', 'Apagadas'),
      tone: latest.lightsOn === null ? 'off' : latest.lightsOn ? 'on' : 'off',
    },
    {
      key: 'lock',
      label: 'Bloqueo',
      value: toggle(latest.locked, 'Bloqueado', 'Desbloqueado'),
      tone: latest.locked === null ? 'off' : latest.locked ? 'warn' : 'on',
    },
    {
      key: 'motor',
      label: 'Tracción',
      value: toggle(latest.frontMotorOn, 'Dual', 'Trasera'),
      tone: latest.frontMotorOn === null ? 'off' : latest.frontMotorOn ? 'on' : 'off',
    },
    {
      key: 'brake',
      label: 'Freno',
      value: toggle(latest.brake, 'Apretado', 'Libre'),
      tone: latest.brake === null ? 'off' : latest.brake ? 'warn' : 'off',
    },
  ];

  return (
    <div className="apk-garage">
      <div className="apk-hero-head">
        <span className="apk-kicker">Batería real del XT5</span>
        <span className={`apk-live-chip ${connected ? 'is-on' : ''}`}>
          <i aria-hidden="true" />
          {stateChip}
        </span>
      </div>

      <div className="apk-batt-row">
        <div className={`apk-big ${batteryPct === null ? 'is-empty' : ''}`}>
          {batteryPct !== null ? Math.round(batteryPct) : '--'}
          <span>%</span>
        </div>
        <div className="apk-batt-side">
          <b>{latest.voltageV !== null ? `${nf2.format(latest.voltageV)} V` : '--'}</b>
          <small>pack de 48 V</small>
          <span className={`apk-signal ${connected ? 'is-on' : ''}`} aria-hidden="true">
            <i /><i /><i />
          </span>
        </div>
      </div>

      <div className="apk-cells" aria-hidden="true">
        {Array.from({ length: 10 }, (_, index) => {
          const fill = batteryPct === null ? 0 : clamp(batteryPct - index * 10, 0, 10) * 10;
          return (
            <span className="apk-cell" key={index}>
              <i style={{ width: `${fill}%` }} />
            </span>
          );
        })}
      </div>

      <div className="apk-hero-foot">
        <span>{updatedText}</span>
        <span>{demo ? 'Datos simulados' : connected ? 'EROBOT conectado' : 'Sin conexión'}</span>
      </div>

      {!connected ? (
        <div className="apk-connect-box">
          <p>
            {connecting
              ? 'Buscando el EROBOT cerca… mantené el scooter encendido.'
              : telemetry.error
                ? telemetry.error
                : 'Vinculá el EROBOT para ver la batería real y el estado del scooter.'}
          </p>
          <div className="apk-connect-actions">
            <button
              type="button"
              className="apk-btn apk-btn--primary"
              onClick={telemetry.connect}
              disabled={connecting || !telemetry.supported}
            >
              {connecting ? 'Conectando…' : telemetry.status === 'error' ? 'Reintentar conexión' : 'Conectar EROBOT'}
            </button>
            <button type="button" className="apk-btn apk-btn--line" onClick={telemetry.startDemo} disabled={connecting}>
              Probar demo
            </button>
          </div>
        </div>
      ) : (
        <div className="apk-connected-actions">
          <button type="button" className="apk-text-btn" onClick={telemetry.disconnect}>
            {demo ? 'Detener demo' : 'Desconectar EROBOT'}
          </button>
          {staleFrames.length > 0 ? <span className="apk-warn-inline">Lectura demorada</span> : null}
        </div>
      )}

      <div className="apk-duo">
        <div>
          <span className="apk-kicker">Autonomía estimada</span>
          <strong>{nf1.format(quickRange.rangeKm)} <small>km</small></strong>
        </div>
        <div>
          <span className="apk-kicker">Odómetro</span>
          <strong>{latest.odometerKm !== null ? `${nf1.format(latest.odometerKm)}` : '--'} <small>km</small></strong>
        </div>
      </div>

      <div className="apk-tells">
        {tellRows.map((row) => (
          <div className={`apk-tell is-${row.tone}`} key={row.key}>
            <i aria-hidden="true" />
            <span>{row.label}</span>
            <b>{row.value}</b>
          </div>
        ))}
      </div>

      <div className="apk-extra-grid">
        <div>
          <span className="apk-kicker">Modo actual</span>
          <b>{mode !== null ? `${modeText} · ${modeSub}` : '--'}</b>
        </div>
        <div>
          <span className="apk-kicker">Límite</span>
          <b>{limit !== null ? `${limit} km/h${limit <= 25 ? ' · limitador' : ' · sin limitador'}` : '--'}</b>
        </div>
      </div>

      {lastTrip ? (
        <button type="button" className="apk-last-trip" onClick={onOpenSummary}>
          <span className="apk-last-trip__copy">
            <span className="apk-kicker">Último viaje</span>
            <strong>{lastTrip.routeName || 'Viaje libre'}</strong>
            <small>
              {nf1.format(lastTrip.distanceM / 1000)} km · {Math.round(lastTrip.durationS / 60)} min ·{' '}
              {nf1.format(lastTrip.avgSpeedKmh)} km/h prom.
            </small>
          </span>
          <span aria-hidden="true">→</span>
        </button>
      ) : (
        <div className="apk-last-trip apk-last-trip--empty">
          <span className="apk-last-trip__copy">
            <span className="apk-kicker">Último viaje</span>
            <strong>Todavía no hay viajes guardados</strong>
            <small>Cuando termines uno, aparece acá con distancia, velocidad y batería.</small>
          </span>
        </div>
      )}

      <div className="apk-home-box">
        <div className="apk-home-box__head">
          <span className="apk-kicker">Volver a casa sin internet</span>
          <button type="button" className="apk-text-btn" onClick={onEditHome}>
            {home ? 'Cambiar Casa' : 'Guardar Casa'}
          </button>
        </div>
        <p>
          {home
            ? `Casa: ${home.label}`
            : 'Guardá tu Casa una vez (en el mapa o por dirección) y volvé con un toque desde donde estés.'}
        </p>
        <button
          type="button"
          className="apk-btn apk-btn--ink apk-btn--small"
          onClick={onGoHome}
          disabled={tripActive || goingHome}
        >
          {goingHome ? 'Buscando GPS y calculando…' : 'Volver a casa'}
        </button>
      </div>

      <div className="apk-garage-spacer" />

      <button
        type="button"
        className="apk-btn apk-btn--primary apk-btn--tall"
        onClick={onPlanTrip}
        disabled={tripActive}
      >
        Planear viaje
      </button>
      <button
        type="button"
        className="apk-btn apk-btn--line apk-btn--small"
        onClick={onStartFreeTrip}
        disabled={tripActive}
      >
        {tripActive ? 'Ya hay un viaje en curso' : 'Viaje libre, sin recorrido'}
      </button>
    </div>
  );
}
