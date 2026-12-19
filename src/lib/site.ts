/** URLs públicas del proyecto open source (override con VITE_SITE_URL en builds propios). */
export const PUBLIC_SITE_URL =
  (import.meta.env?.VITE_SITE_URL as string | undefined)?.replace(/\/$/, '') ||
  'https://sansebatech.github.io/xt5-control';

export const REPO_URL = 'https://github.com/sansebatech/xt5-control';
export const ISSUES_URL = `${REPO_URL}/issues/new/choose`;
export const DOCS_URL = `${PUBLIC_SITE_URL}/docs/app.html`;
export const UPDATES_URL = `${PUBLIC_SITE_URL}/updates.json`;
export const PACKS_CATALOG_URL = `${PUBLIC_SITE_URL}/packs/catalog.json`;

export interface DonationAlias {
  id: 'mercadopago' | 'astropay' | 'usdt';
  provider: string;
  alias: string;
  /** Aclaración extra, por ejemplo usuario y alias iguales en AstroPay. */
  hint?: string;
  /** Dirección larga de cripto (se muestra en otra línea y se copia como dirección). */
  address?: boolean;
}

/**
 * Donaciones voluntarias por alias o dirección (sin links de pago que puedan cambiar).
 * La persona copia el alias/dirección y transfiere desde su billetera.
 */
export const DONATION_ALIASES: DonationAlias[] = [
  { id: 'mercadopago', provider: 'Mercado Pago', alias: 'ignasanse' },
  { id: 'astropay', provider: 'AstroPay', alias: 'isanseba', hint: 'Usuario y alias: isanseba' },
  {
    id: 'usdt',
    provider: 'USDT',
    alias: '0xc79c74c256EE2d1EaEF928864e9Bb9e6fA8A2C80',
    address: true,
  },
];

export function resolvePublicUrl(url: string): string {
  if (/^https?:\/\//i.test(url)) return url;
  return `${PUBLIC_SITE_URL}/${url.replace(/^\//, '')}`;
}
