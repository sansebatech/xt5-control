import path from 'node:path';

export const SITE = 'https://sansebatech.github.io/xt5-control';
export const VERSION = '1.1.16';
export const VERSION_CODE = 18;
export const APK_SIZE = 11_531_162;
export const APK_SHA = '0d336a10e3bc486e41dc860fe7b0525d800d5bf532dddec37a51917752a22249';
// El .exe de escritorio quedó discontinuado; se conservan los valores históricos sin uso en el sitio.
export const EXE_SIZE = 0;
export const EXE_SHA = '';
export const UPDATED = '2026-12-20';

export const ROUTES = {
  home: { es: '', en: 'en/' },
  features: { es: 'funciones/', en: 'en/funciones/' },
  story: { es: 'historia/', en: 'en/historia/' },
  downloads: { es: 'descargas/', en: 'en/descargas/' },
  changelog: { es: 'novedades/', en: 'en/changelog/' },
  donations: { es: 'donaciones/', en: 'en/donaciones/' },
  faq: { es: 'preguntas/', en: 'en/preguntas/' },
  privacy: { es: 'privacidad/', en: 'en/privacidad/' },
  docs: { es: 'docs/', en: 'docs/en/' },
};

export const EXTERNALS = {
  docs: { es: 'docs/app.html', en: 'docs/en/app.html' },
  app: { es: 'app/', en: 'app/' },
  panel: { es: 'panel/', en: 'panel/' },
  issues: 'https://github.com/sansebatech/xt5-control/issues/new/choose',
  repo: 'https://github.com/sansebatech/xt5-control',
};

export const ICONS = {
  gauge: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 16a8 8 0 1 1 16 0"/><path d="M12 13l4-4"/><circle cx="12" cy="13" r="1.4" fill="currentColor" stroke="none"/></svg>',
  route: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="6" cy="18" r="2.2"/><circle cx="18" cy="6" r="2.2"/><path d="M8.2 18h4.3a3.5 3.5 0 0 0 0-7h-1a3.5 3.5 0 0 1 0-7h4.3"/></svg>',
  story: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 4.5h11a2 2 0 0 1 2 2V20H7a2 2 0 0 1-2-2z"/><path d="M5 17.5h13"/><path d="M9 8.5h5M9 12h5"/></svg>',
  clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.2V12l3.2 2.1"/></svg>',
  heart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20s-7-4.4-7-9.4A4.1 4.1 0 0 1 12 8a4.1 4.1 0 0 1 7 2.6C19 15.6 12 20 12 20z"/></svg>',
  changelog: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.2V12l3.2 2.1"/></svg>',
  download: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v10"/><path d="M8 10.5l4 4 4-4"/><path d="M5 19h14"/></svg>',
  faq: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M9.6 9.5a2.5 2.5 0 1 1 3.7 2.2c-.8.5-1.3 1-1.3 2"/><circle cx="12" cy="16.8" r="0.9" fill="currentColor" stroke="none"/></svg>',
  shield: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3.5l7 2.6v5.4c0 4.2-2.8 7.4-7 9-4.2-1.6-7-4.8-7-9V6.1z"/><path d="M9 12l2.1 2.1L15.2 10"/></svg>',
  docs: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6.5 3.5h8l4 4V20h-12z"/><path d="M14.5 3.5V8h4"/><path d="M9 12h6M9 15.5h6"/></svg>',
  phone: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="7" y="3" width="10" height="18" rx="2.4"/><path d="M10.5 17.5h3"/></svg>',
  panel: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="4.5" width="17" height="12" rx="1.6"/><path d="M8.5 20h7M12 16.5V20"/></svg>',
  desktop: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="4.5" width="17" height="11" rx="1.5"/><path d="M8 19.5h8M10 19.5l.6-4M14 19.5l-.6-4"/></svg>',
  battery: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="8" width="16" height="8" rx="1.8"/><path d="M21 10.5v3"/><path d="M6.5 10.5h6v3h-6z" fill="currentColor" stroke="none"/></svg>',
  map: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 6.5l5-2 6 2 5-2v13l-5 2-6-2-5 2z"/><path d="M9 4.5v13M15 6.5v13"/></svg>',
  cloud: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 17.5a4 4 0 0 1-.4-8 5.4 5.4 0 0 1 10.5 1.3A3.4 3.4 0 0 1 16.8 17.5z"/><path d="M9 13.5l2 2 3.5-3.6"/></svg>',
  check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.2 4.2L19 7"/></svg>',
  info: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 11v5"/><circle cx="12" cy="7.9" r="0.9" fill="currentColor" stroke="none"/></svg>',
  warn: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4l8.5 15h-17z"/><path d="M12 10v4.2"/><circle cx="12" cy="16.6" r="0.9" fill="currentColor" stroke="none"/></svg>',
  github: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 .5C5.73.5.5 5.73.5 12a11.5 11.5 0 0 0 7.86 10.92c.58.1.79-.25.79-.56v-2.18c-3.2.7-3.88-1.54-3.88-1.54-.53-1.33-1.29-1.69-1.29-1.69-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.23-1.28-5.23-5.7 0-1.26.45-2.29 1.19-3.1-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.18 1.18a11 11 0 0 1 5.8 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.84 1.19 3.1 0 4.43-2.69 5.4-5.25 5.69.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.56A11.5 11.5 0 0 0 23.5 12C23.5 5.73 18.27.5 12 .5Z"/></svg>',
  sun: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 3v2.2M12 18.8V21M3 12h2.2M18.8 12H21M5.6 5.6l1.6 1.6M16.8 16.8l1.6 1.6M18.4 5.6l-1.6 1.6M7.2 16.8l-1.6 1.6"/></svg>',
  moon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19.5 14.5A7.8 7.8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z"/></svg>',
  menu: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M5 8h14M5 12h14M5 16h14"/></svg>',
  close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
};

export const BRAND_SVG =
  '<svg viewBox="0 0 512 512" fill="none" aria-hidden="true"><rect width="512" height="512" rx="116" fill="#0B0C0E"/><rect x="8" y="8" width="496" height="496" rx="108" fill="none" stroke="#2B303A" stroke-width="8"/><path d="M 108 230 A 142 142 0 0 1 317 139" fill="none" stroke="#FF6A1A" stroke-width="28" stroke-linecap="round"/><g stroke="#F4EFE6" stroke-width="10" stroke-linecap="round"><line x1="246" y1="142" x2="246" y2="156"/><line x1="196" y1="160" x2="204" y2="171"/></g><g><circle cx="174" cy="338" r="38" fill="none" stroke="#F4EFE6" stroke-width="20"/><circle cx="338" cy="338" r="38" fill="none" stroke="#F4EFE6" stroke-width="20"/><circle cx="174" cy="338" r="9" fill="#FF6A1A"/><circle cx="338" cy="338" r="9" fill="#FF6A1A"/><rect x="188" y="314" width="138" height="24" rx="12" fill="#FF6A1A"/><path d="M 208 318 L 178 198" fill="none" stroke="#F4EFE6" stroke-width="24" stroke-linecap="round"/><path d="M 134 192 H 220" fill="none" stroke="#F4EFE6" stroke-width="22" stroke-linecap="round"/></g><path d="M 380 124 a 30 30 0 0 1 30 30 c 0 21 -30 64 -30 64 s -30 -43 -30 -64 a 30 30 0 0 1 30 -30 z" fill="#FF6A1A"/><circle cx="380" cy="154" r="10" fill="#0B0C0E"/></svg>';

export const UI = {
  es: {
    tagline: 'Control para Vortex XT5',
    navPrimary: 'Navegación',
    navApps: 'Apps y ayuda',
    nav: {
      home: 'Inicio',
      features: 'Funciones',
      story: 'Historia',
      downloads: 'Descargas',
      changelog: 'Novedades',
      faq: 'Preguntas',
      privacy: 'Privacidad',
      docs: 'Documentación',
      app: 'App web',
      panel: 'Panel PC',
      more: 'Más secciones',
      donations: 'Donaciones',
      report: 'Reportar error',
    },
    ctaApk: 'Descargar APK',
    langSwitch: 'English',
    themeToLight: 'Cambiar a tema claro',
    themeToDark: 'Cambiar a tema oscuro',
    themeLabelLight: 'Claro',
    themeLabelDark: 'Oscuro',
    tabsAria: 'Pestañas abiertas',
    tabClose: 'Cerrar pestaña {name}',
    skip: 'Saltar al contenido',
    footerIndependent: 'Proyecto independiente, sin afiliación con Vortex ni MAXWHEEL.',
    footerReport: 'Reportar error o sugerencia',
    footerDesigned: 'Diseñado por SansebaTech AR',
    versionLabel: 'Versión',
    licenseLabel: 'Licencia',
    close: 'Cerrar',
    lightboxTitle: 'Captura ampliada',
    moreTitle: 'Secciones y apps',
  },
  en: {
    tagline: 'Control for Vortex XT5',
    navPrimary: 'Navigation',
    navApps: 'Apps and help',
    nav: {
      home: 'Home',
      features: 'Features',
      story: 'Story',
      downloads: 'Downloads',
      changelog: 'Changelog',
      faq: 'FAQ',
      privacy: 'Privacy',
      docs: 'Documentation',
      app: 'Web app',
      panel: 'PC panel',
      more: 'More sections',
      donations: 'Donations',
      report: 'Report a bug',
    },
    ctaApk: 'Download APK',
    langSwitch: 'Español',
    themeToLight: 'Switch to light theme',
    themeToDark: 'Switch to dark theme',
    themeLabelLight: 'Light',
    themeLabelDark: 'Dark',
    tabsAria: 'Open tabs',
    tabClose: 'Close {name} tab',
    skip: 'Skip to content',
    footerIndependent: 'Independent project, not affiliated with Vortex or MAXWHEEL.',
    footerReport: 'Report a bug or suggestion',
    footerDesigned: 'Diseñado por SansebaTech AR',
    versionLabel: 'Version',
    licenseLabel: 'License',
    close: 'Close',
    lightboxTitle: 'Enlarged screenshot',
    moreTitle: 'Sections and apps',
  },
};

export function routeFor(key, lang) {
  return ROUTES[key][lang];
}

export function relHref(fromRoute, targetRoute) {
  const fromDir = '/' + fromRoute;
  const target = '/' + targetRoute;
  if (target === '/' ) return path.posix.relative(fromDir, '/') || './';
  let out = path.posix.relative(fromDir, target.endsWith('/') ? target.slice(0, -1) : target);
  if (!out) return './';
  if (targetRoute.endsWith('/') && !out.endsWith('/')) out += '/';
  return out;
}

export function relTarget(fromRoute, target, lang) {
  if (target === 'home' || target === 'features' || target === 'story' || target === 'downloads' || target === 'changelog' || target === 'donations' || target === 'faq' || target === 'privacy') {
    return relHref(fromRoute, ROUTES[target][lang]);
  }
  if (target === 'docs' || target === 'app' || target === 'panel') {
    const dest = EXTERNALS[target][lang] ?? EXTERNALS[target].es;
    const fromDir = '/' + fromRoute;
    let out = path.posix.relative(fromDir, '/' + (dest.endsWith('/') ? dest.slice(0, -1) : dest));
    if (!out) out = './';
    if (dest.endsWith('/') && !out.endsWith('/')) out += '/';
    return out;
  }
  return EXTERNALS[target] || '#';
}

export function pageMeta(key, lang) {
  // Rellenado por los módulos de contenido; aquí solo helpers estructurales.
  return null;
}

export function navLink(fromRoute, target, lang, ui, opts = {}) {
  const label = ui.nav[target];
  const href = relTarget(fromRoute, target, lang);
  const current = opts.current === target;
  const icon = ICONS[opts.icon || target] || '';
  const extra = opts.extra || '';
  const attrs = [
    `class="cc-nav-link"`,
    `href="${href}"`,
    opts.external ? 'target="_blank" rel="noopener"' : 'data-nav',
    current ? 'aria-current="page"' : '',
    opts.track ? `data-track="${opts.track}"` : '',
  ]
    .filter(Boolean)
    .join(' ');
  return `<a ${attrs}>${icon}<span>${label}</span>${extra}</a>`;
}

export function renderShell({ key, lang, route, title, description, canonical, content, jsonLd, metaImage, activeNav, crumbsLabel, assetHashes = {} }) {
  const ui = UI[lang];
  const ver = (file) => (assetHashes[file] ? `${file}?v=${assetHashes[file]}` : file);
  const altLang = lang === 'es' ? 'en' : 'es';
  const altRoute = ROUTES[key][altLang];
  const docsPath = (l) => `docs/${l === 'es' ? '' : 'en/'}app.html`;
  const altHref = key === 'docs' ? relHref(route, docsPath(altLang)) : relHref(route, altRoute);
  const homeHref = relTarget(route, 'home', lang);
  const assets = relHref(route, '') || './';
  const prefix = route === '' ? './' : '../'.repeat(route.split('/').filter(Boolean).length);
  const asset = (p) => `${prefix}${p}`;
  const canonicalUrl = key === 'docs' ? `${SITE}/${docsPath(lang)}` : `${SITE}/${route}`;
  const altCanonicalUrl = key === 'docs' ? `${SITE}/${docsPath(altLang)}` : `${SITE}/${altRoute}`;
  const ogImage = metaImage ? `${SITE}/${metaImage}` : `${SITE}/capturas/es/garaje-real.png`;
  const navItems = ['home', 'features', 'story', 'downloads', 'changelog', 'donations', 'faq', 'privacy'];
  const docsHref = relTarget(route, 'docs', lang);
  const appHref = relTarget(route, 'app', lang);
  const panelHref = relTarget(route, 'panel', lang);
  const downloadHref = relTarget(route, 'downloads', lang) + '#android';
  const donationsHref = relTarget(route, 'donations', lang);
  const faqJsonLd = jsonLd
    ? `<script type="application/ld+json">${JSON.stringify(jsonLd)}</script>`
    : '';
  return `<!doctype html>
<html lang="${lang === 'es' ? 'es-AR' : 'en'}">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${title}</title>
  <meta name="description" content="${description}" />
  <meta name="author" content="SansebaTech AR" />
  <meta name="robots" content="index, follow, max-image-preview:large" />
  <meta name="theme-color" content="#0b0c0f" />
  <link rel="canonical" href="${canonicalUrl}" />
  <link rel="alternate" hreflang="${lang === 'es' ? 'es-AR' : 'en'}" href="${canonicalUrl}" />
  <link rel="alternate" hreflang="${altLang === 'es' ? 'es-AR' : 'en'}" href="${altCanonicalUrl}" />
  <link rel="alternate" hreflang="x-default" href="${key === 'docs' ? `${SITE}/${docsPath('es')}` : `${SITE}/${ROUTES[key].es}`}" />
  <link rel="icon" href="${asset('assets/favicon.svg')}" type="image/svg+xml" />
  <link rel="apple-touch-icon" href="${asset('assets/apple-touch-icon.png')}" />
  <link rel="preload" href="${asset('assets/fonts/oxanium-latin-wght-normal.woff2')}" as="font" type="font/woff2" crossorigin />
  <link rel="preload" href="${asset('assets/fonts/dm-sans-latin-wght-normal.woff2')}" as="font" type="font/woff2" crossorigin />
  <script>document.documentElement.classList.add('js');try{var t=localStorage.getItem('xt5-site-theme');if(t==='light')document.documentElement.setAttribute('data-theme','light');}catch(e){}</script>
  <link rel="stylesheet" href="${asset(ver('styles.css'))}" />
  <meta property="og:type" content="website" />
  <meta property="og:site_name" content="XT5 Control" />
  <meta property="og:locale" content="${lang === 'es' ? 'es_AR' : 'en_US'}" />
  <meta property="og:title" content="${title}" />
  <meta property="og:description" content="${description}" />
  <meta property="og:url" content="${canonicalUrl}" />
  <meta property="og:image" content="${ogImage}" />
  <meta name="twitter:card" content="summary_large_image" />
  ${faqJsonLd}
  <script src="${asset(ver('app.js'))}" defer></script>
  <script src="${asset(ver('analytics-config.js'))}" defer></script>
  <script src="${asset(ver('analytics.js'))}" defer></script>
</head>
<body data-page="${key}" data-lang="${lang}" data-route="/${route}">
  <a class="skip" href="#contenido">${ui.skip}</a>
  <div class="cc-shell">
    <aside class="cc-rail" aria-label="${ui.navPrimary}">
      <a class="cc-brand" href="${homeHref}" data-nav>
        ${BRAND_SVG}
        <span class="cc-brand__text"><strong>XT5 Control</strong><small>${ui.tagline}</small></span>
      </a>
      <nav class="cc-nav-group" aria-label="${ui.navPrimary}">
        <span class="cc-nav-group__label">${ui.navPrimary}</span>
        ${navItems.map((item) => navLink(route, item, lang, ui, { current: activeNav, icon: item === 'privacy' ? 'shield' : item === 'faq' ? 'faq' : item === 'story' ? 'story' : item === 'downloads' ? 'download' : item === 'changelog' ? 'changelog' : item === 'donations' ? 'heart' : item === 'features' ? 'route' : 'gauge' })).join('\n        ')}
      </nav>
      <nav class="cc-nav-group" aria-label="${ui.navApps}">
        <span class="cc-nav-group__label">${ui.navApps}</span>
        <a class="cc-nav-link" href="${docsHref}">${ICONS.docs}<span>${ui.nav.docs}</span></a>
        <a class="cc-nav-link" href="${appHref}" target="_blank" rel="noopener">${ICONS.phone}<span>${ui.nav.app}</span><span class="cc-nav-tag">web</span></a>
        <a class="cc-nav-link" href="${panelHref}" target="_blank" rel="noopener" data-track="panel-web">${ICONS.panel}<span>${ui.nav.panel}</span><span class="cc-nav-tag">PWA</span></a>
      </nav>
      <div class="cc-rail-foot">
        <div class="cc-rail-readout">
          <div><span>${ui.versionLabel}</span><b>v${VERSION}</b></div>
          <div><span>${ui.licenseLabel}</span><b>MIT</b></div>
        </div>
        <div class="cc-rail-links">
          <a href="${EXTERNALS.repo}" target="_blank" rel="noopener" data-track="github">GitHub</a>
          <a href="${EXTERNALS.issues}" target="_blank" rel="noopener">${ui.nav.report}</a>
        </div>
      </div>
    </aside>
    <div class="cc-workspace">
      <header class="cc-topbar">
        <a class="cc-topbar__brand" href="${homeHref}" data-nav>${BRAND_SVG}XT5 Control</a>
        <div class="cc-crumbs" aria-hidden="true"><span>XT5 Control</span><span class="sep">/</span><strong data-crumb>${crumbsLabel}</strong></div>
        <div class="cc-topbar__spacer"></div>
        <div class="cc-topbar__actions">
          <a class="cc-lang-btn" href="${altHref}" hreflang="${altLang === 'es' ? 'es-AR' : 'en'}" lang="${altLang === 'es' ? 'es-AR' : 'en'}" data-nav aria-label="${ui.langSwitch}" title="${ui.langSwitch}">${lang === 'es' ? 'EN' : 'ES'}</a>
          <button class="cc-icon-btn cc-theme-btn" type="button" data-theme-toggle aria-label="${ui.themeToLight}" data-label-light="${ui.themeLabelLight}" data-label-dark="${ui.themeLabelDark}">${ICONS.moon}<span>${ui.themeLabelLight}</span></button>
          <a class="cc-icon-btn cc-topbar__donate" href="${donationsHref}" data-nav aria-label="${ui.nav.donations}" title="${ui.nav.donations}">${ICONS.heart}</a>
          <a class="cc-icon-btn cc-topbar__gh" href="${EXTERNALS.repo}" target="_blank" rel="noopener" aria-label="GitHub" title="GitHub" data-track="github">${ICONS.github}</a>
          <a class="cc-cta-btn" href="${downloadHref}" data-nav>${ui.ctaApk}</a>
        </div>
      </header>
      <div class="cc-tabstrip" role="tablist" aria-label="${ui.tabsAria}" data-tabstrip>
        <div class="cc-tab is-active"><a href="./" data-nav aria-current="page">${ICONS[activeNav === 'privacy' ? 'shield' : activeNav === 'faq' ? 'faq' : activeNav === 'story' ? 'story' : activeNav === 'downloads' ? 'download' : activeNav === 'changelog' ? 'changelog' : activeNav === 'donations' ? 'heart' : activeNav === 'features' ? 'route' : 'gauge']}<span>${ui.nav[key]}</span></a></div>
      </div>
      <div class="cc-loadbar" data-loadbar aria-hidden="true"></div>
      <main class="cc-stage" id="contenido" tabindex="-1" data-stage>
        <div class="cc-view-stack" data-view-stack>
          <div class="cc-view" data-view="${key}">
${content}
          </div>
        </div>
      </main>
      <nav class="cc-mobile-dock" aria-label="${ui.navPrimary}">
        <a href="${relTarget(route, 'home', lang)}" data-nav ${activeNav === 'home' ? 'aria-current="page"' : ''}>${ICONS.gauge}<span>${ui.nav.home}</span></a>
        <a href="${relTarget(route, 'features', lang)}" data-nav ${activeNav === 'features' ? 'aria-current="page"' : ''}>${ICONS.route}<span>${ui.nav.features}</span></a>
        <a href="${relTarget(route, 'story', lang)}" data-nav ${activeNav === 'story' ? 'aria-current="page"' : ''}>${ICONS.story}<span>${ui.nav.story}</span></a>
        <a href="${relTarget(route, 'downloads', lang)}" data-nav ${activeNav === 'downloads' ? 'aria-current="page"' : ''}>${ICONS.download}<span>${ui.nav.downloads}</span></a>
        <button type="button" data-more-toggle aria-expanded="false" aria-controls="cc-more-sheet">${ICONS.menu}<span>${lang === 'es' ? 'Más' : 'More'}</span></button>
      </nav>
      <footer class="cc-statusbar">
        <div class="cc-statusbar__group">
          <span>XT5 Control · v${VERSION} · MIT</span>
          <span>${ui.footerIndependent}</span>
        </div>
        <div class="cc-statusbar__group">
          <a href="${EXTERNALS.issues}" target="_blank" rel="noopener">${ui.footerReport}</a>
          <a href="https://ar.sansebatech.com" target="_blank" rel="noopener">${ui.footerDesigned}</a>
        </div>
      </footer>
    </div>
  </div>
  <div class="cc-more-sheet" id="cc-more-sheet" data-more-sheet hidden>
    <div class="cc-more-sheet__panel" role="dialog" aria-modal="true" aria-labelledby="cc-more-title">
      <div class="cc-more-sheet__head">
        <strong id="cc-more-title">${ui.moreTitle}</strong>
        <button class="cc-icon-btn" type="button" data-more-close aria-label="${ui.close}">${ICONS.close}</button>
      </div>
      <div class="cc-more-sheet__grid">
        <a href="${relTarget(route, 'changelog', lang)}" data-nav>${ICONS.changelog}${ui.nav.changelog}</a>
        <a href="${relTarget(route, 'faq', lang)}" data-nav>${ICONS.faq}${ui.nav.faq}</a>
        <a href="${relTarget(route, 'privacy', lang)}" data-nav>${ICONS.shield}${ui.nav.privacy}</a>
        <a href="${docsHref}">${ICONS.docs}${ui.nav.docs}</a>
        <a href="${appHref}" target="_blank" rel="noopener">${ICONS.phone}${ui.nav.app}</a>
        <a href="${panelHref}" target="_blank" rel="noopener" data-track="panel-web">${ICONS.panel}${ui.nav.panel}</a>
        <a href="${donationsHref}" data-nav>${ICONS.heart}${ui.nav.donations}</a>
        <a href="${EXTERNALS.repo}" target="_blank" rel="noopener" data-track="github">${ICONS.github}GitHub</a>
        <a href="${EXTERNALS.issues}" target="_blank" rel="noopener">${ICONS.info}${ui.nav.report}</a>
      </div>
    </div>
  </div>
</body>
</html>
`;
}
