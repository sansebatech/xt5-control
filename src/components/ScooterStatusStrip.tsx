import { modeName } from '../lib/telemetry';
import { Icon } from './Icons';

interface ScooterStatusStripProps {
  demo: boolean;
  batteryPct: number | null;
  speedKmh: number | null;
  voltageV: number | null;
  mode: number | null;
  onOpen: () => void;
}

const nf1 = new Intl.NumberFormat('es-AR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

function fmt1(value: number): string {
  return nf1.format(value);
}

/** Franja compacta del estado del XT5, visible arriba del panel mientras hay conexión. */
export function ScooterStatusStrip({
  demo,
  batteryPct,
  speedKmh,
  voltageV,
  mode,
  onOpen,
}: ScooterStatusStripProps) {
  const modeText = mode !== null ? modeName(mode) : '—';
  const ariaLabel = `Abrir telemetría completa del XT5 (${demo ? 'demo' : 'en vivo'}): batería ${
    batteryPct !== null ? `${batteryPct} por ciento` : 'sin dato'
  }, velocidad ${speedKmh !== null ? `${fmt1(speedKmh)} kilómetros por hora` : 'sin dato'}, voltaje ${
    voltageV !== null ? `${fmt1(voltageV)} voltios` : 'sin dato'
  }, modo ${mode !== null ? modeName(mode) : 'sin dato'}.`;

  return (
    <button
      type="button"
      className={`status-strip ${demo ? 'is-demo' : ''}`}
      onClick={onOpen}
      aria-label={ariaLabel}
      title="Abrir la telemetría completa del XT5"
    >
      <span className="status-strip__live">
        <span className="live-dot live-dot--on" aria-hidden="true" />
        {demo ? 'Demo' : 'En vivo'}
      </span>
      <span className="status-strip__metric">
        <span className="status-strip__label">Batería</span>
        <strong>{batteryPct !== null ? `${batteryPct} %` : '—'}</strong>
      </span>
      <span className="status-strip__metric">
        <span className="status-strip__label">Velocidad</span>
        <strong>{speedKmh !== null ? `${fmt1(speedKmh)} km/h` : '—'}</strong>
      </span>
      <span className="status-strip__metric">
        <span className="status-strip__label">Voltaje</span>
        <strong>{voltageV !== null ? `${fmt1(voltageV)} V` : '—'}</strong>
      </span>
      <span className="status-strip__metric">
        <span className="status-strip__label">Modo</span>
        <strong>{modeText}</strong>
      </span>
      <span className="status-strip__arrow" aria-hidden="true">
        <Icon name="chevronDown" size={16} />
      </span>
    </button>
  );
}
