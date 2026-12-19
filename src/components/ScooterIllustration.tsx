import type { CSSProperties } from 'react';

interface ScooterIllustrationProps {
  lightsOn: boolean;
  frontMotorOn: boolean;
  locked: boolean;
  brake: boolean;
  speedKmh: number;
}

/**
 * Vista lateral del XT5 que refleja estados reales de la telemetría:
 * haz de luz, aro del motor delantero, candado de bloqueo y ruedas girando en movimiento.
 */
export function ScooterIllustration({
  lightsOn,
  frontMotorOn,
  locked,
  brake,
  speedKmh,
}: ScooterIllustrationProps) {
  const moving = speedKmh > 0.5;
  const spinDuration = `${Math.max(0.35, 18 / Math.max(speedKmh, 1)).toFixed(2)}s`;
  const stateLabel = [
    lightsOn ? 'luces encendidas' : 'luces apagadas',
    frontMotorOn ? 'motor delantero encendido' : 'motor delantero apagado',
    locked ? 'bloqueado' : 'desbloqueado',
  ].join(', ');

  return (
    <svg
      className={[
        'sc-scooter',
        lightsOn ? 'is-lights' : '',
        frontMotorOn ? 'is-dual' : '',
        locked ? 'is-locked' : '',
        brake ? 'is-braking' : '',
        moving ? 'is-moving' : '',
      ]
        .filter(Boolean)
        .join(' ')}
      viewBox="0 0 420 190"
      role="img"
      aria-label={`Ilustración del XT5: ${stateLabel}`}
      style={{ ['--spin-duration' as string]: spinDuration } as CSSProperties}
    >
      <defs>
        <linearGradient id="sc-beam-grad" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#FF6A1A" stopOpacity="0.55" />
          <stop offset="100%" stopColor="#FF6A1A" stopOpacity="0" />
        </linearGradient>
      </defs>

      <line x1="20" y1="178" x2="400" y2="178" className="sc-ground" />

      <path
        d="M300 78 Q356 61 410 50 L410 116 Q356 103 300 90 Z"
        fill="url(#sc-beam-grad)"
        className="sc-beam"
      />

      <g className="sc-wheel sc-wheel--rear">
        <circle cx="86" cy="142" r="30" className="sc-tire" />
        <g className="sc-spokes">
          <line x1="86" y1="118" x2="86" y2="166" />
          <line x1="62" y1="142" x2="110" y2="142" />
          <line x1="69" y1="125" x2="103" y2="159" />
          <line x1="103" y1="125" x2="69" y2="159" />
        </g>
        <circle cx="86" cy="142" r="9" className="sc-hub" />
      </g>

      <g className="sc-wheel sc-wheel--front">
        <circle cx="336" cy="142" r="30" className="sc-tire" />
        <circle cx="336" cy="142" r="22" className="sc-motor-ring" />
        <g className="sc-spokes">
          <line x1="336" y1="118" x2="336" y2="166" />
          <line x1="312" y1="142" x2="360" y2="142" />
          <line x1="319" y1="125" x2="353" y2="159" />
          <line x1="353" y1="125" x2="319" y2="159" />
        </g>
        <circle cx="336" cy="142" r="9" className="sc-hub" />
      </g>

      <path d="M46 130 A40 40 0 0 1 114 108" className="sc-fender" />
      <path d="M53 123 A34 34 0 0 1 86 111" className="sc-tail-light" />
      <path d="M110 132 L238 132" className="sc-deck" />
      <line x1="134" y1="132" x2="214" y2="132" className="sc-deck-stripe" />
      <path d="M238 132 Q292 130 312 100" className="sc-neck" />
      <path d="M336 128 L302 66 Q298 52 314 49 L346 44" className="sc-stem" />
      <line x1="298" y1="56" x2="326" y2="50" className="sc-grip" />
      <circle cx="302" cy="78" r="5.5" className="sc-headlight" />

      <g className="sc-lock">
        <circle cx="204" cy="76" r="23" className="sc-lock-ring" />
        <rect x="194" y="73" width="20" height="15" rx="4" className="sc-lock-body" />
        <path d="M198 73v-4a6 6 0 0 1 12 0v4" className="sc-lock-shackle" />
      </g>
    </svg>
  );
}
