/** URLs públicas del proyecto open source (override con VITE_SITE_URL en builds propios). */
export const PUBLIC_SITE_URL =
  (import.meta.env?.VITE_SITE_URL as string | undefined)?.replace(/\/$/, '') ||
  'https://sansebatech.github.io/xt5-control';

export const REPO_URL = 'https://github.com/sansebatech/xt5-control';
export const DOCS_URL = `${PUBLIC_SITE_URL}/docs/app.html`;
export const UPDATES_URL = `${PUBLIC_SITE_URL}/updates.json`;
export const PACKS_CATALOG_URL = `${PUBLIC_SITE_URL}/packs/catalog.json`;
export const DONATE_URL = 'https://link.mercadopago.com.ar/sansebatech';

export function resolvePublicUrl(url: string): string {
  if (/^https?:\/\//i.test(url)) return url;
  return `${PUBLIC_SITE_URL}/${url.replace(/^\//, '')}`;
}
