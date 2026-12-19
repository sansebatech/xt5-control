import type { CSSProperties } from 'react';

interface ScooterSchematicProps {
  lightsOn: boolean;
  frontMotorOn: boolean;
  locked: boolean;
  brake: boolean;
  speedKmh: number;
}

/**
 * Elevación lateral técnica del XT5 Dual Pro. Cada indicador responde a telemetría real:
 * haz del faro (luces), aro del motor delantero (tracción dual), luz de freno y disco (freno),
 * candado sobre la cubierta (bloqueo) y giro de ruedas proporcional a la velocidad.
 */
export function ScooterSchematic({
  lightsOn,
  frontMotorOn,
  locked,
  brake,
  speedKmh,
}: ScooterSchematicProps) {
  const moving = speedKmh > 0.5;
  const spinDuration = `${Math.max(0.3, 18 / Math.max(speedKmh, 1)).toFixed(2)}s`;
  const stateLabel = [
    lightsOn ? 'luces encendidas' : 'luces apagadas',
    frontMotorOn ? 'tracción dual activa' : 'tracción trasera',
    locked ? 'bloqueado' : 'desbloqueado',
    brake ? 'freno apretado' : 'freno libre',
  ].join(', ');

  return (
    <svg
      className={[
        'ix-s',
        lightsOn ? 'is-lights' : '',
        frontMotorOn ? 'is-dual' : '',
        locked ? 'is-locked' : '',
        brake ? 'is-braking' : '',
        moving ? 'is-moving' : '',
      ]
        .filter(Boolean)
        .join(' ')}
      viewBox="0 0 640 280"
      role="img"
      aria-label={`Esquema lateral del XT5: ${stateLabel}.`}
      style={{ ['--spin-duration' as string]: spinDuration } as CSSProperties}
    >
      <defs>
        <linearGradient id="ix-beam" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#FFD9B4" stopOpacity="0.9" />
          <stop offset="35%" stopColor="#FF8A3D" stopOpacity="0.4" />
          <stop offset="100%" stopColor="#FF6A1A" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="ix-deck" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#30353F" />
          <stop offset="48%" stopColor="#171A20" />
          <stop offset="100%" stopColor="#0B0D10" />
        </linearGradient>
      </defs>

      {/* piso */}
      <line x1="26" y1="251" x2="614" y2="251" className="ix-s-floor" />
      <ellipse cx="318" cy="253" rx="236" ry="6" className="ix-s-shadow" />

      {/* haz del faro */}
      <path d="M 478 98 L 640 62 L 640 178 L 476 112 Z" fill="url(#ix-beam)" className="ix-s-beam" />

      {/* rueda trasera */}
      <g className="ix-s-wheel">
        <circle cx="126" cy="204" r="36" className="ix-s-tire" />
        <circle cx="126" cy="204" r="36" className="ix-s-tread" />
        <circle cx="126" cy="204" r="25" className="ix-s-rim" />
        <circle cx="126" cy="204" r="15" className="ix-s-brake-disc" />
        <g className="ix-s-spokes">
          <line x1="102" y1="204" x2="150" y2="204" />
          <line x1="126" y1="180" x2="126" y2="228" />
          <line x1="109" y1="187" x2="143" y2="221" />
          <line x1="143" y1="187" x2="109" y2="221" />
        </g>
        <circle cx="126" cy="204" r="6" className="ix-s-hub" />
      </g>

      {/* rueda delantera con motor */}
      <g className="ix-s-wheel">
        <circle cx="508" cy="204" r="36" className="ix-s-tire" />
        <circle cx="508" cy="204" r="36" className="ix-s-tread" />
        <circle cx="508" cy="204" r="25" className="ix-s-rim" />
        <circle cx="508" cy="204" r="21" className="ix-s-motor" />
        <g className="ix-s-spokes">
          <line x1="484" y1="204" x2="532" y2="204" />
          <line x1="508" y1="180" x2="508" y2="228" />
          <line x1="491" y1="187" x2="525" y2="221" />
          <line x1="525" y1="187" x2="491" y2="221" />
        </g>
        <circle cx="508" cy="204" r="6" className="ix-s-hub" />
      </g>

      {/* guardabarros */}
      <path d="M 76 204 A 50 50 0 0 1 162 166" className="ix-s-fender" />
      <path d="M 458 204 A 50 50 0 0 1 546 170" className="ix-s-fender" />

      {/* luz trasera */}
      <rect x="62" y="188" width="11" height="22" rx="5.5" transform="rotate(16 67.5 199)" className="ix-s-tail" />

      {/* cubierta y batería */}
      <rect x="164" y="184" width="242" height="28" rx="10" fill="url(#ix-deck)" className="ix-s-deck" />
      <rect x="176" y="184" width="190" height="10" rx="4" className="ix-s-grip" />
      <text x="271" y="191.8" textAnchor="middle" className="ix-s-logo">
        VORTEX
      </text>
      <rect x="224" y="205" width="108" height="3" rx="1.5" className="ix-s-accent" />
      <text x="184" y="209" className="ix-s-badge">
        XT5
      </text>
      <path d="M 342 208 l 15 -14 h 12 l -15 14 z" className="ix-s-mark" />
      <path d="M 373 208 l 8 -9 h 10 l -8 9 z" className="ix-s-mark" />
      <line x1="268" y1="194" x2="268" y2="212" className="ix-s-seam" />
      <line x1="312" y1="194" x2="312" y2="212" className="ix-s-seam" />

      {/* cuello, horquilla y manubrio */}
      <path d="M 404 198 Q 444 196 470 156" className="ix-s-neck" />
      <path d="M 508 204 L 472 112 L 446 48" className="ix-s-stem" />
      <path d="M 504 198 L 468 110 L 443 51" className="ix-s-stem-hl" />
      <line x1="467" y1="101" x2="458" y2="78" className="ix-s-stripe" />
      <line x1="482" y1="138" x2="474" y2="118" className="ix-s-stripe" />
      <path d="M 408 54 L 482 45" className="ix-s-bar" />
      <line x1="408" y1="54" x2="424" y2="52.1" className="ix-s-grip-end" />
      <line x1="466" y1="47" x2="482" y2="45" className="ix-s-grip-end" />

      {/* pantalla del manubrio */}
      <g transform="rotate(-20 461 78)">
        <rect x="447" y="69" width="29" height="17" rx="4" className="ix-s-display" />
        <rect x="451" y="73" width="13" height="3" rx="1.5" className="ix-s-display-line" />
        <rect x="451" y="79" width="8" height="2.5" rx="1.25" className="ix-s-display-line ix-s-display-line--dim" />
      </g>

      {/* faro */}
      <circle cx="471" cy="104" r="6.5" className="ix-s-headlight" />
      <circle cx="473" cy="104" r="2.4" className="ix-s-bulb" />

      {/* bloqueo electrónico */}
      <g className="ix-s-lock">
        <line x1="286" y1="158" x2="286" y2="184" className="ix-s-lock-line" />
        <circle cx="286" cy="140" r="16" className="ix-s-lock-ring" />
        <rect x="278" y="139" width="16" height="11" rx="2.5" className="ix-s-lock-body" />
        <path d="M 281.5 139 v-3.5 a 4.5 4.5 0 0 1 9 0 v 3.5" className="ix-s-lock-shackle" />
      </g>
    </svg>
  );
}
