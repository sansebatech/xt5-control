import type { SVGProps } from 'react';

export type IconName =
  | 'search'
  | 'close'
  | 'plus'
  | 'minus'
  | 'gps'
  | 'pin'
  | 'settings'
  | 'bookmark'
  | 'download'
  | 'trash'
  | 'arrowLeft'
  | 'clock'
  | 'battery'
  | 'mountain'
  | 'gauge'
  | 'chevronUp'
  | 'chevronDown'
  | 'check'
  | 'warning'
  | 'info'
  | 'refresh'
  | 'fit'
  | 'expand'
  | 'collapse'
  | 'route'
  | 'road'
  | 'scooter'
  | 'wind'
  | 'loop'
  | 'save'
  | 'closeCircle'
  | 'controls'
  | 'arrowRight'
  | 'home'
  | 'briefcase'
  | 'map'
  | 'desktop';

interface IconProps extends Omit<SVGProps<SVGSVGElement>, 'name'> {
  name: IconName;
  size?: number | string;
}

/**
 * Set propio de iconos de XT5 Control: trazo grueso, remates redondeados y motivos de ruta.
 * Cada glifo representa un concepto real de la app (no se usan como decoración).
 */
export function Icon({ name, size = 20, strokeWidth = 2, ...rest }: IconProps) {
  const common = {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true,
    focusable: false,
    ...rest,
  };

  switch (name) {
    case 'search':
      return (
        <svg {...common}>
          <circle cx="10.5" cy="10.5" r="6.5" />
          <path d="M15.5 15.5 21 21" />
        </svg>
      );
    case 'close':
      return (
        <svg {...common}>
          <path d="M5 5l14 14M19 5 5 19" />
        </svg>
      );
    case 'closeCircle':
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="9" />
          <path d="M9 9l6 6M15 9l-6 6" />
        </svg>
      );
    case 'plus':
      return (
        <svg {...common}>
          <path d="M12 5v14M5 12h14" />
        </svg>
      );
    case 'minus':
      return (
        <svg {...common}>
          <path d="M5 12h14" />
        </svg>
      );
    case 'gps':
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="6.5" />
          <circle cx="12" cy="12" r="2" fill="currentColor" stroke="none" />
          <path d="M12 2v3M12 19v3M2 12h3M19 12h3" />
        </svg>
      );
    case 'pin':
      return (
        <svg {...common}>
          <path d="M12 21s7-5.6 7-11.5A7 7 0 0 0 5 9.5C5 15.4 12 21 12 21Z" />
          <circle cx="12" cy="9.5" r="2.5" />
        </svg>
      );
    case 'settings':
      return (
        <svg {...common}>
          <path d="M4 7h7M15 7h5M4 17h5M13 17h7" />
          <circle cx="13" cy="7" r="2.2" />
          <circle cx="11" cy="17" r="2.2" />
        </svg>
      );
    case 'bookmark':
      return (
        <svg {...common}>
          <path d="M6 4h12v17l-6-4-6 4V4Z" />
        </svg>
      );
    case 'download':
      return (
        <svg {...common}>
          <path d="M12 3v12M7.5 10.5 12 15l4.5-4.5M4 20h16" />
        </svg>
      );
    case 'trash':
      return (
        <svg {...common}>
          <path d="M4 7h16M9 7V4h6v3M6.5 7l1 13h9l1-13M10 11v5M14 11v5" />
        </svg>
      );
    case 'arrowLeft':
      return (
        <svg {...common}>
          <path d="M19 12H5M11 6l-6 6 6 6" />
        </svg>
      );
    case 'clock':
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="9" />
          <path d="M12 7v5l3.5 2" />
        </svg>
      );
    case 'battery':
      return (
        <svg {...common}>
          <rect x="3" y="7" width="16" height="10" rx="2.5" />
          <path d="M22 10.5v3" />
          <path d="M6.5 10.5h4v3h-4z" fill="currentColor" stroke="none" />
          <path d="M13 10.5h2.5" />
        </svg>
      );
    case 'mountain':
      return (
        <svg {...common}>
          <path d="M3 20 9.5 8l3.6 6.3L15.5 11 21 20H3Z" />
          <path d="M8 11.2 9.5 13l1.6-1.8" />
        </svg>
      );
    case 'gauge':
      return (
        <svg {...common}>
          <path d="M4 17a8.5 8.5 0 1 1 16 0" />
          <path d="M12 17 16.5 10" />
          <circle cx="12" cy="17" r="1.5" fill="currentColor" stroke="none" />
        </svg>
      );
    case 'chevronUp':
      return (
        <svg {...common}>
          <path d="m5 15 7-7 7 7" />
        </svg>
      );
    case 'chevronDown':
      return (
        <svg {...common}>
          <path d="m5 9 7 7 7-7" />
        </svg>
      );
    case 'check':
      return (
        <svg {...common}>
          <path d="m4.5 12.5 5 5 10-11" />
        </svg>
      );
    case 'warning':
      return (
        <svg {...common}>
          <path d="M12 3.5 21.5 20h-19L12 3.5Z" />
          <path d="M12 9.5v4.5" />
          <circle cx="12" cy="16.7" r="1" fill="currentColor" stroke="none" />
        </svg>
      );
    case 'info':
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="9" />
          <path d="M12 11v5.5" />
          <circle cx="12" cy="7.8" r="1" fill="currentColor" stroke="none" />
        </svg>
      );
    case 'refresh':
      return (
        <svg {...common}>
          <path d="M20 11a8 8 0 0 0-14.3-4.2L4 9" />
          <path d="M4 4v5h5" />
          <path d="M4 13a8 8 0 0 0 14.3 4.2L20 15" />
          <path d="M20 20v-5h-5" />
        </svg>
      );
    case 'fit':
      return (
        <svg {...common}>
          <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
          <path d="M8.5 8.5h7v7h-7z" />
        </svg>
      );
    case 'expand':
      return (
        <svg {...common}>
          <path d="M9 4H4v5M15 4h5v5M9 20H4v-5M15 20h5v-5" />
        </svg>
      );
    case 'collapse':
      return (
        <svg {...common}>
          <path d="M4 9h5V4M20 9h-5V4M4 15h5v5M20 15h-5v5" />
        </svg>
      );
    case 'route':
      return (
        <svg {...common}>
          <circle cx="5.5" cy="18.5" r="2.5" />
          <circle cx="18.5" cy="5.5" r="2.5" />
          <path d="M8 16.5c3.5-1 1.5-5 5-6.5 2-.9 2.5-2 2.5-3.5" />
        </svg>
      );
    case 'road':
      return (
        <svg {...common}>
          <path d="M8 21 10 3M16 21 14 3" />
          <path d="M12 5v2M12 11v2M12 17v2" />
        </svg>
      );
    case 'scooter':
      return (
        <svg {...common}>
          <circle cx="6.5" cy="17.5" r="2.5" />
          <circle cx="18" cy="17.5" r="2.5" />
          <path d="M6.5 17.5h7.2l2.3-11H13" />
          <path d="M13.7 17.5 18 10.5" />
          <path d="M11.5 14.3H8.2" />
        </svg>
      );
    case 'wind':
      return (
        <svg {...common}>
          <path d="M3 8h10.5a2.5 2.5 0 1 0-2.4-3.2" />
          <path d="M3 12h16a2.5 2.5 0 1 1-2.4 3.2" />
          <path d="M3 16h7.5a2.2 2.2 0 1 1-2.1 2.8" />
        </svg>
      );
    case 'loop':
      return (
        <svg {...common}>
          <path d="M4 12a8 8 0 0 1 14-5.3L20 9" />
          <path d="M20 4v5h-5" />
          <path d="M20 12a8 8 0 0 1-14 5.3L4 15" />
          <path d="M4 20v-5h5" />
        </svg>
      );
    case 'save':
      return (
        <svg {...common}>
          <path d="M5 4h11l3 3v13H5V4Z" />
          <path d="M8 4v6h8V4M8 20v-6h8v6" />
        </svg>
      );
    case 'controls':
      return (
        <svg {...common}>
          <rect x="3" y="6" width="18" height="12" rx="4" />
          <circle cx="8.5" cy="12" r="1.6" />
          <circle cx="15.5" cy="12" r="1.6" />
        </svg>
      );
    case 'arrowRight':
      return (
        <svg {...common}>
          <path d="M4 12h16M14 6l6 6-6 6" />
        </svg>
      );
    case 'home':
      return (
        <svg {...common}>
          <path d="M4 11 12 4l8 7" />
          <path d="M6.5 9.5V20h11V9.5" />
          <path d="M10 20v-5h4v5" />
        </svg>
      );
    case 'briefcase':
      return (
        <svg {...common}>
          <rect x="3.5" y="7.5" width="17" height="12" rx="2.5" />
          <path d="M9 7.5V5.5h6v2" />
          <path d="M3.5 12.5h17" />
        </svg>
      );
    case 'map':
      return (
        <svg {...common}>
          <path d="M4 6.5l5-2 6 2 5-2v13l-5 2-6-2-5 2z" />
          <path d="M9 4.5v13M15 6.5v13" />
        </svg>
      );
    case 'desktop':
      return (
        <svg {...common}>
          <rect x="3.5" y="4.5" width="17" height="11" rx="1.8" />
          <path d="M8.5 20h7M12 15.5V20" />
        </svg>
      );
    default:
      return null;
  }
}

export function BrandMark({ size = 34 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 512 512" fill="none" aria-hidden="true" focusable="false">
      <rect width="512" height="512" rx="116" fill="#0B0C0E" />
      <rect x="8" y="8" width="496" height="496" rx="108" fill="none" stroke="#2B303A" strokeWidth="8" />
      <path d="M 108 230 A 142 142 0 0 1 317 139" fill="none" stroke="#FF6A1A" strokeWidth="28" strokeLinecap="round" />
      <g stroke="#F4EFE6" strokeWidth="10" strokeLinecap="round">
        <line x1="246" y1="142" x2="246" y2="156" />
        <line x1="196" y1="160" x2="204" y2="171" />
      </g>
      <g>
        <circle cx="174" cy="338" r="38" fill="none" stroke="#F4EFE6" strokeWidth="20" />
        <circle cx="338" cy="338" r="38" fill="none" stroke="#F4EFE6" strokeWidth="20" />
        <circle cx="174" cy="338" r="9" fill="#FF6A1A" />
        <circle cx="338" cy="338" r="9" fill="#FF6A1A" />
        <rect x="188" y="314" width="138" height="24" rx="12" fill="#FF6A1A" />
        <path d="M 208 318 L 178 198" fill="none" stroke="#F4EFE6" strokeWidth="24" strokeLinecap="round" />
        <path d="M 134 192 H 220" fill="none" stroke="#F4EFE6" strokeWidth="22" strokeLinecap="round" />
      </g>
      <path
        d="M 380 124 a 30 30 0 0 1 30 30 c 0 21 -30 64 -30 64 s -30 -43 -30 -64 a 30 30 0 0 1 30 -30 z"
        fill="#FF6A1A"
      />
      <circle cx="380" cy="154" r="10" fill="#0B0C0E" />
    </svg>
  );
}
