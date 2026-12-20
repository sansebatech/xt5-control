import { useEffect, useRef } from 'react';
import type { TelemetryController } from '../hooks/useTelemetry';
import type { FrameDiagnostics } from '../lib/telemetryStore';
import { modeLimitLabel, modeName } from '../lib/telemetry';
import { getLang } from '../lib/i18n';
import { Icon } from './Icons';

interface DiagnosticoPanelProps {
  telemetry: TelemetryController;
}

const nf1 = new Intl.NumberFormat('es-AR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const nf2 = new Intl.NumberFormat('es-AR', { minimumFractionDigits: 1, maximumFractionDigits: 2 });

function fmt1(value: number): string {
  return nf1.format(value);
}

function fmt2(value: number): string {
  return nf2.format(value);
}

function formatTime(timestamp: number): string {
  return new Date(timestamp).toLocaleTimeString('es-AR', { hour12: false });
}

function hex2(value: number): string {
  return (value & 0xff).toString(16).padStart(2, '0').toUpperCase();
}

function ageLabel(timestamp: number, now: number): string {
  const seconds = Math.max(0, Math.round((now - timestamp) / 1000));
  if (seconds < 2) return 'recién';
  if (seconds < 60) return `hace ${seconds} s`;
  const minutes = Math.round(seconds / 60);
  return `hace ${minutes} min`;
}

function toggleLabel(value: boolean | null, on: string, off: string): string {
  return value === null ? '—' : value ? on : off;
}

const FRAME_STALE_MS = 10_000;

export function DiagnosticoPanel({ telemetry }: DiagnosticoPanelProps) {
  const { latest, samples, logRows, diagnostics, recentChanges } = telemetry.store;
  const connected = telemetry.status === 'connected';
  const now = Date.now();
  const diagFrames: FrameDiagnostics[] = Object.values(diagnostics).sort((a, b) => a.cmd - b.cmd);
  const logRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const node = logRef.current;
    if (!node) return;
    node.scrollTop = node.scrollHeight;
  }, [logRows.length]);

  const rows: Array<[string, string]> = [
    ['Batería', latest.battery !== null ? `${latest.battery} %` : '—'],
    ['Velocidad', latest.speedKmh !== null ? `${fmt1(latest.speedKmh)} km/h` : '—'],
    [
      'Límite de velocidad',
      latest.speedLimitKmh !== null
        ? `${latest.speedLimitKmh} km/h (${latest.speedLimitKmh <= 25 ? 'limitador encendido' : 'sin limitador'})`
        : '—',
    ],
    ['Voltaje', latest.voltageV !== null ? `${fmt2(latest.voltageV)} V` : '—'],
    [
      'Odómetro (trama 0x21, bytes 8–9)',
      latest.odometerKm !== null ? `${fmt1(latest.odometerKm)} km (coincide con la pantalla)` : '—',
    ],
    [
      'Bytes 14–15 de 0x21 (sin explicar)',
      latest.auxReading !== null ? `${fmt1(latest.auxReading)} (crudo ÷10)` : '—',
    ],
    [
      'Modo (trama 0x20)',
      latest.mode !== null
        ? `${modeName(latest.mode, getLang() === 'en' ? 'en' : 'es')} (${latest.mode}) · ${modeLimitLabel(latest.mode, getLang() === 'en' ? 'en' : 'es') ?? 'tope sin dato'}`
        : '—',
    ],
    ['Luces', toggleLabel(latest.lightsOn, 'Encendidas', 'Apagadas')],
    ['Bloqueo', toggleLabel(latest.locked, 'Bloqueado', 'Desbloqueado')],
    ['Freno', toggleLabel(latest.brake, 'Apretado', 'Libre')],
    ['Motor delantero', toggleLabel(latest.frontMotorOn, 'Encendido', 'Apagado')],
    ['Control de crucero', toggleLabel(latest.cruise, 'Activado', 'Desactivado')],
    ['Zero start', toggleLabel(latest.kickStart, 'Desactivado (kick start)', 'Activado')],
    ['Unidades', toggleLabel(latest.miles, 'Millas (mi)', 'Kilómetros (km)')],
    [
      'Temperaturas (aprox.)',
      latest.temp1C !== null && latest.temp2C !== null ? `${latest.temp1C} / ${latest.temp2C} °C` : '—',
    ],
    ['Estado (trama 0x22)', latest.state !== null ? `${latest.state} — sin cambios en las pruebas` : '—'],
  ];

  return (
    <div className="diag-panel">
      <section className="telemetry-block" aria-labelledby="diag-data-title">
        <div className="inst-panel__head">
          <div>
            <p className="cc-kicker">Decodificado</p>
            <h3 id="diag-data-title">Todos los datos</h3>
          </div>
          <span className="cc-updated">
            {latest.updatedAt !== null ? `Actualizado ${formatTime(latest.updatedAt)}` : 'Sin datos todavía'}
          </span>
        </div>
        <table className="telemetry-data-table">
          <tbody>
            {rows.map(([label, value]) => (
              <tr key={label}>
                <th scope="row">{label}</th>
                <td>{value}</td>
              </tr>
            ))}
            <tr>
              <th scope="row">Trama 0x20 cruda</th>
              <td className="telemetry-hex">{latest.rawInfo1 ?? '—'}</td>
            </tr>
            <tr>
              <th scope="row">Trama 0x21 cruda</th>
              <td className="telemetry-hex">{latest.rawInfo2 ?? '—'}</td>
            </tr>
            <tr>
              <th scope="row">Trama 0x22 cruda</th>
              <td className="telemetry-hex">{latest.rawInfo3 ?? '—'}</td>
            </tr>
          </tbody>
        </table>
        <p className="cc-hint">
          Mapeo confirmado en vivo: modo, motor delantero, millas y zero start en el byte 10 de 0x20; luces en byte
          0; bloqueo, freno y cruise en byte 1; límite (50/25) en byte 7; odómetro en bytes 8–9 de 0x21 (42 km
          coincidió con la pantalla). Sin explicar: bit fijo 0x02 de Flags B, bytes 14–15 de 0x21 (386,1) y el
          código de 0x22 (siempre 1).
        </p>
      </section>

      <section className="telemetry-block" aria-labelledby="diag-live-title">
        <div className="inst-panel__head">
          <div>
            <p className="cc-kicker">Para entender cada byte</p>
            <h3 id="diag-live-title">Diagnóstico en vivo</h3>
          </div>
          <button
            type="button"
            className="btn btn--secondary btn--sm"
            onClick={telemetry.exportCapture}
            disabled={logRows.length === 0}
          >
            <Icon name="download" size={16} />
            Exportar captura
          </button>
        </div>
        <p className="cc-hint">
          Cambiá algo en el scooter y mirá qué byte se resalta: cada trama se compara con la anterior del mismo
          comando. Si un byte cambia, aparece abajo en “Cambios recientes”. “Exportar captura” baja todas las tramas
          crudas.
        </p>

        {diagFrames.length === 0 ? (
          <div className="chart-empty">
            Todavía no llegaron tramas. Conectá el EROBOT o probá la demo desde Estado.
          </div>
        ) : (
          <div className="telemetry-diag-grid">
            {diagFrames.map((frame) => {
              const isStale = connected && now - frame.lastAt > FRAME_STALE_MS;
              return (
                <article className={`telemetry-diag-card ${isStale ? 'is-stale' : ''}`} key={frame.cmd}>
                  <header className="telemetry-diag-card__head">
                    <span className="telemetry-diag-card__title">Trama 0x{hex2(frame.cmd)}</span>
                    <span className="telemetry-diag-card__count">
                      {frame.count} {frame.count === 1 ? 'recibida' : 'recibidas'}
                    </span>
                  </header>
                  <p className={`telemetry-diag-card__time ${isStale ? 'is-stale' : ''}`}>
                    Última: {formatTime(frame.lastAt)} ({ageLabel(frame.lastAt, now)})
                    {isStale ? ' · sin actualizar' : ''}
                  </p>
                  <div className="telemetry-diag-bytes">
                    {frame.payload.map((byte, index) => {
                      const changedPos = frame.changedIndexes.indexOf(index);
                      const changed = changedPos >= 0;
                      const prev = changed ? frame.previousValues[changedPos] : null;
                      return (
                        <span
                          key={index}
                          className={`telemetry-diag-byte ${changed ? 'is-changed' : ''}`}
                          title={`Byte ${index}: 0x${hex2(byte)}${
                            changed ? ` (antes ${prev !== null ? `0x${hex2(prev)}` : 'no existía'})` : ''
                          }`}
                        >
                          <span className="telemetry-diag-byte__index">{index}</span>
                          <span className="telemetry-diag-byte__value">{hex2(byte)}</span>
                          {changed ? (
                            <span className="telemetry-diag-byte__delta">
                              {prev !== null ? hex2(prev) : 'nuevo'}
                            </span>
                          ) : null}
                        </span>
                      );
                    })}
                  </div>
                </article>
              );
            })}
          </div>
        )}

        <div className="telemetry-changes">
          <h4>Cambios recientes</h4>
          {recentChanges.length === 0 ? (
            <p className="cc-hint">Todavía no cambió ningún byte entre dos tramas del mismo comando.</p>
          ) : (
            <ul className="telemetry-changes__list">
              {recentChanges
                .slice(-12)
                .reverse()
                .map((change, index) => (
                  <li key={`${change.t}-${change.cmd}-${change.index}-${index}`}>
                    <span className="telemetry-changes__time">{formatTime(change.t)}</span>
                    <span>
                      Trama 0x{hex2(change.cmd)} · byte {change.index}:
                    </span>
                    <strong>
                      {change.from !== null ? `0x${hex2(change.from)}` : '—'} →{' '}
                      {change.to !== null ? `0x${hex2(change.to)}` : '—'}
                    </strong>
                  </li>
                ))}
            </ul>
          )}
        </div>
      </section>

      <section className="telemetry-block" aria-labelledby="diag-log-title">
        <div className="inst-panel__head">
          <div>
            <p className="cc-kicker">Tramas BLE</p>
            <h3 id="diag-log-title">Registro</h3>
          </div>
          <div className="diag-actions">
            <button
              type="button"
              className="btn btn--secondary btn--sm"
              onClick={telemetry.exportCsv}
              disabled={samples.length === 0}
            >
              <Icon name="download" size={16} />
              Exportar CSV
            </button>
            <button
              type="button"
              className="btn btn--secondary btn--sm"
              onClick={telemetry.clear}
              disabled={samples.length === 0 && logRows.length === 0}
            >
              <Icon name="trash" size={16} />
              Limpiar
            </button>
          </div>
        </div>
        <div className="telemetry-log" ref={logRef} aria-live="off">
          {logRows.length === 0 ? (
            <div className="telemetry-log__empty">Sin tramas todavía.</div>
          ) : (
            logRows.map((row, index) => (
              <div className="telemetry-log__row" key={`${row.t}-${index}`}>
                <span className="telemetry-log__time">{formatTime(row.t)}</span>
                <span className="telemetry-log__kind">Trama 0x{hex2(row.cmd)}</span>
                <span className="telemetry-log__hex">{row.hex}</span>
              </div>
            ))
          )}
        </div>
        <p className="cc-hint">Se conservan las últimas 600 tramas en memoria. Exportá la captura antes de recargar.</p>
      </section>
    </div>
  );
}
