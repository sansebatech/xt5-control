#!/usr/bin/env node
// Genera las páginas estáticas del sitio (shell tipo centro de control con vistas
// navegables sin recarga) a partir de los módulos de contenido ES/EN.
// Salida: site/*.html + site/sitemap.xml + site/updates.json + site/llms.txt.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  SITE,
  VERSION,
  VERSION_CODE,
  APK_SIZE,
  APK_SHA,
  EXE_SIZE,
  EXE_SHA,
  UPDATED,
  ROUTES,
  EXTERNALS,
  ICONS,
  UI,
  relTarget,
  renderShell,
} from './site-shell.mjs';
import { ES } from './site-content-es.mjs';
import { EN } from './site-content-en.mjs';
import { docsEs } from './site-docs-es.mjs';
import { docsEn } from './site-docs-en.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SITE_DIR = path.join(ROOT, 'site');
const CONTENT = { es: { ...ES, docs: docsEs }, en: { ...EN, docs: docsEn } };

function fileHash(name) {
  try {
    return createHash('sha1').update(readFileSync(path.join(SITE_DIR, name))).digest('hex').slice(0, 8);
  } catch {
    return '';
  }
}
const ASSET_HASHES = {
  'styles.css': fileHash('styles.css'),
  'app.js': fileHash('app.js'),
  'analytics-config.js': fileHash('analytics-config.js'),
  'analytics.js': fileHash('analytics.js'),
};

const META = {
  es: {
    home: {
      title: 'XT5 Control · App open source y centro de control para Vortex XT5',
      description: 'XT5 Control lee la batería real de tu Vortex XT5 Dual Pro por Bluetooth, graba viajes con la pantalla apagada, calcula autonomía con clima y lluvia, usa mapas offline, recalcula si te desviás y suma Modo PC para ver todo en pantalla grande. App Android open source MIT.',
    },
    features: {
      title: 'Funciones · XT5 Control para Vortex XT5',
      description: 'Garaje con batería real BLE, rutas con modelo físico y pronóstico por hora, grabación con pantalla apagada, reruteo offline, mapa offline por zona, consumo real por tramo y Modo PC servido por el teléfono.',
    },
    story: {
      title: 'Historia y por qué existe · XT5 Control',
      description: 'Por qué nació XT5 Control: un proyecto independiente creado alrededor de un Vortex XT5 Dual Pro real, probado en calle con un OPPO A53s, sin afiliación con Vortex ni MAXWHEEL.',
    },
    downloads: {
      title: 'Descargas · XT5 Control APK con Modo PC',
      description: `Descargá XT5 Control v${VERSION} para Android: app completa con telemetría, mapas offline, viajes y Modo PC para usar en la PC desde el navegador. Versiones anteriores, hashes y donaciones voluntarias.`,
    },
    docs: {
      title: 'Documentación · XT5 Control',
      description: `Guía de XT5 Control v${VERSION}: instalación del APK, Modo PC desde el navegador, mapa offline por zona, rutas, viajes con pantalla apagada, atajos del XT5, respaldo y compilación.`,
    },
    donations: {
      title: 'Donaciones · XT5 Control',
      description: 'Donaciones voluntarias para XT5 Control: Mercado Pago, AstroPay y USDT por alias o dirección. App open source MIT, gratuita y sin funciones pagas.',
    },
    changelog: {
      title: 'Novedades y changelog · XT5 Control',
      description: 'Historial de versiones de XT5 Control: nuevos iconos, modo estacionamiento, calibración de autonomía, bajo consumo, mapas offline, consumo por tramo y todas las mejoras publicadas.',
    },
    faq: {
      title: 'Preguntas frecuentes · XT5 Control',
      description: 'Respuestas sobre el APK, Modo PC en el navegador, mapas offline, clima y lluvia, reconexión automática del EROBOT, consumo por tramo y privacidad.',
    },
    privacy: {
      title: 'Privacidad · XT5 Control',
      description: 'Qué datos usa XT5 Control, qué guarda el APK en el teléfono, qué permisos pide, qué servicios online consulta y cómo se miden las visitas del sitio.',
    },
  },
  en: {
    home: {
      title: 'XT5 Control · Open source app and control center for Vortex XT5',
      description: 'XT5 Control reads your Vortex XT5 Dual Pro real battery over Bluetooth, records trips with the screen off, estimates range with weather and rain, uses offline maps, reroutes if you go off course and adds PC mode for a bigger screen. MIT open source Android app.',
    },
    features: {
      title: 'Features · XT5 Control for Vortex XT5',
      description: 'Garage with real BLE battery, routes with a physical model and hourly forecast, screen-off recording, offline rerouting, offline map by area, real consumption per leg and PC mode served by the phone.',
    },
    story: {
      title: 'Story and why it exists · XT5 Control',
      description: 'Why XT5 Control exists: an independent project built around a real Vortex XT5 Dual Pro, tested on the street with an OPPO A53s, not affiliated with Vortex or MAXWHEEL.',
    },
    downloads: {
      title: 'Downloads · XT5 Control APK with PC mode',
      description: `Download XT5 Control v${VERSION} for Android: full app with telemetry, offline maps, trips and PC mode to use on the computer from the browser. Previous versions, hashes and voluntary donations.`,
    },
    docs: {
      title: 'Documentation · XT5 Control',
      description: `XT5 Control v${VERSION} guide: APK install, PC mode from the browser, offline map by area, routes, screen-off trips, XT5 shortcuts, backup and building from source.`,
    },
    donations: {
      title: 'Donations · XT5 Control',
      description: 'Voluntary donations for XT5 Control: Mercado Pago, AstroPay and USDT by alias or address. Free MIT open source app with no paid features.',
    },
    changelog: {
      title: 'Changelog · XT5 Control',
      description: 'XT5 Control release history: new icons, parking mode, range calibration, low power, offline maps, consumption per leg and every published improvement.',
    },
    faq: {
      title: 'FAQ · XT5 Control',
      description: 'Answers about the APK, PC mode in the browser, offline maps, weather and rain, automatic EROBOT reconnection, consumption per leg and privacy.',
    },
    privacy: {
      title: 'Privacy · XT5 Control',
      description: 'What data XT5 Control uses, what the APK stores on the phone, which permissions it asks for, which online services it contacts and how site visits are measured.',
    },
  },
};

const CRUMBS = {
  es: { home: 'Inicio', features: 'Funciones', story: 'Historia', downloads: 'Descargas', changelog: 'Novedades', donations: 'Donaciones', faq: 'Preguntas', privacy: 'Privacidad', docs: 'Documentación' },
  en: { home: 'Home', features: 'Features', story: 'Story', downloads: 'Downloads', changelog: 'Changelog', donations: 'Donations', faq: 'FAQ', privacy: 'Privacy', docs: 'Documentation' },
};

function stripHtml(html) {
  return html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

function faqJsonLd(html) {
  const items = [];
  const re = /<summary>([\s\S]*?)<\/summary><div class="q-body">([\s\S]*?)<\/div>/g;
  let m;
  while ((m = re.exec(html))) {
    items.push({
      '@type': 'Question',
      name: stripHtml(m[1]),
      acceptedAnswer: { '@type': 'Answer', text: stripHtml(m[2]) },
    });
  }
  if (!items.length) return null;
  return { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: items };
}

function softwareJsonLd(lang) {
  const es = lang === 'es';
  return {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: 'XT5 Control',
    operatingSystem: 'Android 8+',
    applicationCategory: 'UtilitiesApplication',
    softwareVersion: VERSION,
    datePublished: '2026-12-19',
    dateModified: UPDATED,
    inLanguage: ['es-AR', 'en'],
    license: 'https://opensource.org/license/mit',
    isAccessibleForFree: true,
    downloadUrl: `${SITE}/${ROUTES.downloads[lang]}`,
    installUrl: `${SITE}/${ROUTES.downloads[lang]}`,
    description: es
      ? 'App Android gratuita y open source para el Vortex XT5 Dual Pro: batería real por Bluetooth, viajes con la pantalla apagada, rutas con clima, mapas offline, reruteo automático y Modo PC servido por el teléfono.'
      : 'Free open source Android app for the Vortex XT5 Dual Pro: real battery over Bluetooth, screen-off trips, weather-aware routes, offline maps, automatic rerouting and PC mode served by the phone.',
    featureList: es
      ? ['Telemetría Bluetooth LE EROBOT de solo lectura', 'Pronóstico por hora a la hora de salida y penalización por lluvia', 'Reconexión automática del EROBOT', 'Grabación de viajes con pantalla apagada', 'Mapa offline por zona elegida en el mapa', 'Reruteo automático offline', 'Consumo real por viaje y por tramo', 'Modo PC: estado, viajes y planificador en el navegador de la PC']
      : ['Read-only EROBOT Bluetooth LE telemetry', 'Hourly forecast at departure time and rain penalty', 'Automatic EROBOT reconnection', 'Screen-off trip recording', 'Offline map for an area picked on the map', 'Offline automatic rerouting', 'Real consumption per trip and per leg', 'PC mode: status, trips and planner in the computer browser'],
    author: { '@type': 'Organization', name: 'SansebaTech AR', url: 'https://ar.sansebatech.com' },
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'ARS' },
  };
}

function pageCtx(lang, key) {
  const route = ROUTES[key][lang];
  const prefix = route === '' ? './' : '../'.repeat(route.split('/').filter(Boolean).length);
  return {
    lang,
    key,
    route,
    prefix,
    VERSION,
    VERSION_CODE,
    UPDATED,
    APK_SIZE,
    APK_SHA,
    EXE_SIZE,
    EXE_SHA,
    I: ICONS,
    repo: EXTERNALS.repo,
    issues: EXTERNALS.issues,
    asset: (p) => `${prefix}${p}`,
    rel: (target) => relTarget(route, target, lang),
  };
}

function buildPage(lang, key) {
  const ctx = pageCtx(lang, key);
  const content = CONTENT[lang][key](ctx);
  const meta = META[lang][key];
  const jsonLd = key === 'home' ? softwareJsonLd(lang) : key === 'faq' ? faqJsonLd(content) : null;
  return renderShell({
    key,
    lang,
    route: ctx.route,
    title: meta.title,
    description: meta.description,
    content,
    jsonLd,
    assetHashes: ASSET_HASHES,
    metaImage: 'assets/og-xt5.png',
    activeNav: key,
    crumbsLabel: CRUMBS[lang][key],
  });
}

for (const lang of ['es', 'en']) {
  for (const key of Object.keys(ROUTES)) {
    if (key === 'docs') {
      const html = buildPage(lang, 'docs');
      const siteFile = path.join(SITE_DIR, lang === 'es' ? 'docs/app.html' : 'docs/en/app.html');
      mkdirSync(path.dirname(siteFile), { recursive: true });
      writeFileSync(siteFile, html, 'utf8');
      const repoFile = path.join(ROOT, lang === 'es' ? 'docs/app.html' : 'docs/en/app.html');
      mkdirSync(path.dirname(repoFile), { recursive: true });
      writeFileSync(repoFile, html, 'utf8');
      continue;
    }
    const route = ROUTES[key][lang];
    const outDir = path.join(SITE_DIR, route);
    mkdirSync(outDir, { recursive: true });
    const html = buildPage(lang, key);
    writeFileSync(path.join(outDir, 'index.html'), html, 'utf8');
  }
}

// 404 bilingüe simple.
const notFound = `<!doctype html>
<html lang="es-AR">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Página no encontrada · XT5 Control</title>
  <meta name="robots" content="noindex" />
  <meta name="theme-color" content="#0b0c0f" />
  <link rel="icon" href="/xt5-control/assets/favicon.svg" type="image/svg+xml" />
  <script>document.documentElement.classList.add('js');</script>
  <link rel="stylesheet" href="/xt5-control/styles.css" />
</head>
<body>
  <main class="wrap" style="padding:56px 0;max-width:720px">
    <div class="panel">
      <span class="kicker">404</span>
      <h1>Esa página no existe</h1>
      <p class="lead">El enlace puede haber cambiado o la dirección está mal escrita. Podés volver al inicio o abrir las secciones principales.</p>
      <p class="muted" lang="en">That page does not exist. You can go back home or open the main sections.</p>
      <div class="actions" style="margin-top:16px">
        <a class="btn btn--primary" href="/xt5-control/">Inicio</a>
        <a class="btn" href="/xt5-control/funciones/">Funciones</a>
        <a class="btn" href="/xt5-control/descargas/">Descargas</a>
        <a class="btn" href="/xt5-control/en/">English home</a>
      </div>
    </div>
    <p class="fine" style="margin-top:18px">XT5 Control · <a href="https://ar.sansebatech.com" target="_blank" rel="noopener">Diseñado por SansebaTech AR</a></p>
  </main>
</body>
</html>
`;
writeFileSync(path.join(SITE_DIR, '404.html'), notFound, 'utf8');

// Sitemap con pares ES/EN.
const keys = Object.keys(ROUTES).filter((key) => key !== 'docs');
const sitemapUrls = [];
for (const key of keys) {
  for (const lang of ['es', 'en']) {
    const url = `${SITE}/${ROUTES[key][lang]}`;
    sitemapUrls.push(`  <url>
    <loc>${url}</loc>
    <xhtml:link rel="alternate" hreflang="es-AR" href="${SITE}/${ROUTES[key].es}" />
    <xhtml:link rel="alternate" hreflang="en" href="${SITE}/${ROUTES[key].en}" />
    <xhtml:link rel="alternate" hreflang="x-default" href="${SITE}/${ROUTES[key].es}" />
    <lastmod>${UPDATED}</lastmod>
    <priority>${key === 'home' && lang === 'es' ? '1.0' : key === 'home' || key === 'downloads' ? '0.9' : '0.8'}</priority>
  </url>`);
  }
}
for (const extra of [
  { url: 'docs/app.html', priority: '0.8' },
  { url: 'docs/en/app.html', priority: '0.8' },
  { url: 'app/', priority: '0.6' },
]) {
  sitemapUrls.push(`  <url><loc>${SITE}/${extra.url}</loc><lastmod>${UPDATED}</lastmod><priority>${extra.priority}</priority></url>`);
}
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${sitemapUrls.join('\n')}
</urlset>
`;
writeFileSync(path.join(SITE_DIR, 'sitemap.xml'), sitemap, 'utf8');

// Manifiesto de actualizaciones (la app lo consulta al abrir).
const updates = {
  latest: VERSION,
  latestPc: VERSION,
  releases: [
    {
      version: VERSION,
      date: UPDATED,
      channel: 'android',
      notes: 'Viaje: lista de viajes guardados cuando no hay viaje activo, mapa ampliado interactivo (arrastrar, zoom, Mi ubicación) para el viaje activo y los viajes guardados, Recorrido y Plan juntos o separados, «Ver consumo» desplegable con datos completos, tarjeta «Datos del viaje» y suavizado de lecturas de batería/voltaje.',
      notesEn: 'Trip: saved-trips list when no trip is active, enlarged interactive map (drag, zoom, My location) for the active trip and saved trips, Recorded and Plan together or separately, expandable “View consumption” with full data, “Trip data” card and smoothed battery/voltage readings.',
      url: `https://github.com/sansebatech/xt5-control/releases/download/v${VERSION}/xt5-control-${VERSION}.apk`,
      pageUrl: `${SITE}/descargas/`,
      sizeBytes: APK_SIZE,
    },
    {
      version: '1.1.24',
      date: '2026-12-20',
      channel: 'android',
      notes: 'Ajustes tras viajes reales: el aviso de llegada se dispara al alcanzar la última parada aunque el recorrido real sea más corto que el plan; Terminar viaje guarda directo si se llegó al destino (sin cartel de incompleto); los saltos imposibles de GPS se descartan; el resumen conserva el plan original y no duplica tramos; el aviso de actualización en inglés usa notesEn.',
      notesEn: 'Fixes from real trips: the arrival cue fires when the last stop is reached even if the actual route is shorter than planned; End trip saves directly when the destination was reached (no incomplete confirmation); impossible GPS jumps are discarded; the summary keeps the original plan and does not duplicate legs; the English update notice uses notesEn.',
      url: 'https://github.com/sansebatech/xt5-control/releases/download/v1.1.24/xt5-control-1.1.24.apk',
      pageUrl: `${SITE}/descargas/`,
      sizeBytes: 10812338,
    },
    {
      version: '1.1.23',
      date: '2026-12-20',
      channel: 'android',
      notes: 'Mapa con buscador y «Usar como destino»; búsquedas que priorizan tu ubicación (Photon con zoom 16 y sesgo local); avisos de giro para cualquier smartwatch (1 izquierda, 2 derecha, 3 llegada), casi instantáneos (120 ms) y borrándose solos a los 4 s; odómetro de la demo ya no se guarda y mantenimiento no inventa km; actualizaciones más compactas con botón a versiones anteriores; codificación del sitio corregida.',
      notesEn: 'Map with search and “Use as destination”; searches that prioritize your location (Photon with zoom 16 and local bias); turn alerts for any smartwatch (1 left, 2 right, 3 arrival), almost instant (120 ms) and clearing themselves after 4 s; demo odometer is no longer saved and maintenance does not invent km; compact updates with a previous-versions button; fixed site encoding.',
      url: 'https://github.com/sansebatech/xt5-control/releases/download/v1.1.23/xt5-control-1.1.23.apk',
      pageUrl: `${SITE}/descargas/`,
      sizeBytes: 11449653,
    },
    {
      version: '1.1.22',
      date: '2026-12-20',
      channel: 'android',
      notes: 'Ajustes de la sirena de alarma (sonido y/o vibración, duración de 15 s a 2 min, detener la sirena) y avisos de giro experimentales para smartwatch con notificaciones: 1 notificación izquierda, 2 derecha y 3 llegada. El ajuste «Vibrar en giros» ahora se aplica en el viaje.',
      notesEn: 'Alarm siren settings (sound and/or vibration, duration from 15 s to 2 min, stop the siren) and experimental turn alerts for smartwatch notifications: 1 notification for left, 2 for right and 3 for arrival. The “Vibrate on turns” setting is now applied during trips.',
      url: 'https://github.com/sansebatech/xt5-control/releases/download/v1.1.22/xt5-control-1.1.22.apk',
      pageUrl: `${SITE}/descargas/`,
      sizeBytes: 11443484,
    },
    {
      version: '1.1.21',
      date: '2026-12-20',
      channel: 'android',
      notes: 'Corrección de la sirena de alarma: al tocar Silenciar o desactivar la sirena se detiene también la vibración repetida (VibratorManager en Android 12+).',
      notesEn: 'Alarm siren fix: tapping Silence or turning the siren off now also stops the repeating vibration (VibratorManager on Android 12+).',
      url: 'https://github.com/sansebatech/xt5-control/releases/download/v1.1.21/xt5-control-1.1.21.apk',
      pageUrl: `${SITE}/descargas/`,
      sizeBytes: 10805958,
    },
    {
      version: '1.1.20',
      date: '2026-12-20',
      channel: 'android',
      notes: 'Ajustes → Scooter → Avisos del scooter: sirena de alarma hasta silenciar (opcional, suena y vibra hasta tocar Silenciar o hasta 2 minutos), aviso de pérdida de conexión con el scooter (notificación y vibración; se puede desactivar y no avisa si desconectás a mano con Desconectar EROBOT) y botón para probar el aviso.',
      notesEn: 'Settings → Scooter → Scooter alerts: alarm siren until silenced (optional, sounds and vibrates until you tap Silence or up to 2 minutes), connection-lost alert for the scooter (notification and vibration; can be disabled and does not alert when you disconnect manually with Disconnect EROBOT) and a test alert button.',
      url: 'https://github.com/sansebatech/xt5-control/releases/download/v1.1.20/xt5-control-1.1.20.apk',
      pageUrl: `${SITE}/descargas/`,
      sizeBytes: 10805762,
    },
    {
      version: '1.1.19',
      date: '2026-12-20',
      channel: 'android',
      notes: 'Aviso de alarma del XT5 bloqueado: con el EROBOT conectado, cuando el scooter bloqueado hace sonar su alarma la app lo detecta por Bluetooth (trama 0x21, byte 4), vibra, muestra una notificación y un aviso en pantalla. Se avisa una vez por episodio y requiere el EROBOT dentro del rango Bluetooth.',
      notesEn: 'Locked XT5 alarm alert: with the EROBOT connected, when the locked scooter sounds its alarm the app detects it over Bluetooth (frame 0x21, byte 4), vibrates, shows a notification and an on-screen warning. Alerts once per episode and requires the EROBOT within Bluetooth range.',
      url: 'https://github.com/sansebatech/xt5-control/releases/download/v1.1.19/xt5-control-1.1.19.apk',
      pageUrl: `${SITE}/descargas/`,
      sizeBytes: 11435500,
    },
    {
      version: '1.1.18',
      date: '2026-12-20',
      channel: 'android',
      notes: 'Ahora se pueden borrar los viajes guardados desde el resumen del viaje, desde Salud de batería (Últimos viajes) y desde Modo PC (Viajes), siempre con confirmación. Si borrás el viaje que se muestra como último resumen, la app pasa al viaje guardado más reciente que quede.',
      notesEn: 'Saved trips can now be deleted from the trip summary, Battery health (Latest trips) and PC mode (Trips), always with confirmation. Deleting the trip shown as the last summary switches to the newest remaining saved trip.',
      url: 'https://github.com/sansebatech/xt5-control/releases/download/v1.1.18/xt5-control-1.1.18.apk',
      pageUrl: `${SITE}/descargas/`,
      sizeBytes: 10802570,
    },
    {
      version: '1.1.17',
      date: '2026-12-20',
      channel: 'android',
      notes: 'Ubicación: si el GPS de alta precisión no responde, la app usa una lectura de respaldo con caché reciente para Mi ubicación, el planificador y el estacionamiento. El tutorial explica el Modo PC en lugar del .exe y Ajustes deja atrás la vieja tarjeta de sincronización con la PC. Números en inglés corregidos en el resumen y la salud de batería.',
      notesEn: 'Location: if high-accuracy GPS does not respond, the app uses a fallback reading with a recent cache for My location, the planner and parking. The tutorial explains PC mode instead of the .exe and Settings drops the old PC sync card. English number formatting fixed in the summary and battery health.',
      url: 'https://github.com/sansebatech/xt5-control/releases/download/v1.1.17/xt5-control-1.1.17.apk',
      pageUrl: `${SITE}/descargas/`,
      sizeBytes: 10801042,
    },
    {
      version: '1.1.16',
      date: '2026-12-20',
      channel: 'android',
      notes: 'Modo PC: la búsqueda de direcciones vuelve a funcionar y el panel se organiza en pestañas (Estado, Viajes, Planificar y Programados) con tema claro/oscuro, selector de idioma, búsqueda y total de viajes y edición de programados. El resumen de viaje muestra un mapa real con el recorrido y el trayecto planificado, con botones para ver u ocultar cada uno. Al terminar un viaje sin recorrido o sin llegar al destino, la app pregunta si querés guardarlo o descartarlo.',
      notesEn: 'PC mode: address search works again and the panel is organized into tabs (Status, Trips, Plan and Planned) with a light/dark theme, language switch, trip search and totals and planned trip editing. The trip summary shows a real map with the recorded track and the planned route, with buttons to show or hide each one. When stopping a trip with no distance or before reaching the destination, the app asks whether to save or discard it.',
      url: 'https://github.com/sansebatech/xt5-control/releases/download/v1.1.16/xt5-control-1.1.16.apk',
      pageUrl: `${SITE}/descargas/`,
      sizeBytes: 11531162,
    },
    {
      version: '1.1.15',
      date: '2026-12-20',
      channel: 'android',
      notes: 'Aviso de actualización: cada oración o viñeta se muestra como un solo ítem, sin cortar en mayúsculas internas (como «Mi ubicación» o «Modo PC»), en español e inglés.',
      notesEn: 'Update notice: each sentence or bullet is shown as a single item, without splitting on mid-sentence capitals (like “My location” or “PC mode”), in Spanish and English.',
      url: 'https://github.com/sansebatech/xt5-control/releases/download/v1.1.15/xt5-control-1.1.15.apk',
      pageUrl: `${SITE}/descargas/`,
      sizeBytes: 10797314,
    },
    {
      version: '1.1.14',
      date: '2026-12-20',
      channel: 'android',
      notes: 'Mapa del Modo PC centrado en tu ubicación con botón Mi ubicación, corrección de la franja negra en el detalle de viajes y capturas/sitio actualizados.',
      notesEn: 'PC mode map centered on your location with a My location button, fixed black strip in trip details and updated screenshots/site.',
      url: 'https://github.com/sansebatech/xt5-control/releases/download/v1.1.14/xt5-control-1.1.14.apk',
      pageUrl: `${SITE}/descargas/`,
      sizeBytes: 10797086,
    },
    {
      version: '1.1.13',
      date: '2026-12-20',
      channel: 'android',
      notes: 'Página del Modo PC con mapas públicos de OpenStreetMap (sin API key) y diseño más ordenado (planificador en una columna, tarjetas de igual altura, menos espacios vacíos).',
      notesEn: 'PC mode page with public OpenStreetMap tiles (no API key) and cleaner layout (single-column planner, equal-height cards, fewer empty gaps).',
      url: 'https://github.com/sansebatech/xt5-control/releases/download/v1.1.13/xt5-control-1.1.13.apk',
      pageUrl: `${SITE}/descargas/`,
      sizeBytes: 10779394,
    },
    {
      version: '1.1.12',
      date: '2026-12-20',
      channel: 'android',
      notes: 'Mapa libre en la app, mapa interactivo en Modo PC para elegir puntos A/B/C y ver viajes, atajos M/Freno+M, estados de limitador/zero start/crucero/unidades en Garaje y PC, tutorial más claro.',
      notesEn: 'Free map tab in the app, interactive map in PC mode to pick A/B/C points and view trips, M/Brake+M shortcuts, limiter/zero start/cruise/units states in Garage and PC, clearer tutorial.',
      url: 'https://github.com/sansebatech/xt5-control/releases/download/v1.1.12/xt5-control-1.1.12.apk',
      pageUrl: `${SITE}/descargas/`,
      sizeBytes: 11357518,
    },
    {
      version: '1.1.11',
      date: '2026-12-20',
      channel: 'android',
      notes: 'Modo PC en primer plano, sin QR, viajes programados desde la PC y repetir viajes, configuración inicial de peso y equipaje, tutorial guiado y pantalla de carga con el emblema.',
      notesEn: 'Foreground PC mode, no QR, trips planned from the PC and repeat trips, initial weight and luggage setup, guided tutorial and emblem loading screen.',
      url: 'https://github.com/sansebatech/xt5-control/releases/download/v1.1.11/xt5-control-1.1.11.apk',
      pageUrl: `${SITE}/descargas/`,
      sizeBytes: 12040880,
    },
    {
      version: '1.1.10',
      date: '2026-12-20',
      channel: 'android',
      notes: 'Sección Experimental en Ajustes con Modo PC (el teléfono sirve un panel web local para la PC sin instalar .exe), ubicación más precisa, botón Atrás de Android que cierra modales/mapa agrandado antes de minimizar, deslizar el planificador para agrandar el mapa, Viaje libre destacado, descarga offline más rápida y chip de conexión como indicador.',
      notesEn: 'Experimental section in Settings with PC mode (the phone serves a local web panel for the PC without installing an .exe), more accurate location, Android Back button that closes modals/shrinks the enlarged map before minimizing, swipe the planner down to enlarge the map, highlighted Free trip, faster offline map download and connection status chip.',
      url: 'https://github.com/sansebatech/xt5-control/releases/download/v1.1.10/xt5-control-1.1.10.apk',
      pageUrl: `${SITE}/descargas/`,
      sizeBytes: 10684182,
    },
    {
      version: '1.1.9',
      date: '2026-12-20',
      channel: 'android',
      notes: 'Ajustes reorganizados con pestaña Proyecto (donaciones y proyecto open source), novedades de la versión al abrir tras instalar/actualizar y en el aviso de actualización, página de donaciones en el sitio y revisión completa de traducciones ES/EN.',
      url: 'https://github.com/sansebatech/xt5-control/releases/download/v1.1.9/xt5-control-1.1.9.apk',
      pageUrl: `${SITE}/descargas/`,
      sizeBytes: 10662644,
    },
    {
      version: '1.1.8',
      date: '2026-12-20',
      channel: 'android',
      notes: 'Nuevo icono vectorial de la app (monopatín + arco de velocímetro + pin) en el lanzador Android, PWA, favicon, header y splash.',
      url: 'https://github.com/sansebatech/xt5-control/releases/download/v1.1.8/xt5-control-1.1.8.apk',
      pageUrl: `${SITE}/descargas/`,
      sizeBytes: 10657156,
    },
    {
      version: '1.1.7',
      date: '2026-12-20',
      channel: 'android',
      notes: 'Modo estacionamiento con GPS de alta precisión, calibración de autonomía con viajes/CSV, bajo consumo adaptativo GPS/BLE, renombrar zonas offline con fecha y cobertura, aviso sin zona offline, exportar todos los viajes (CSV/GPX/ZIP), importar viajes del respaldo y recordatorios.',
      url: 'https://github.com/sansebatech/xt5-control/releases/download/v1.1.7/xt5-control-1.1.7.apk',
      pageUrl: `${SITE}/descargas/`,
      sizeBytes: 10396208,
    },
    {
      version: '1.1.6',
      date: '2026-12-20',
      channel: 'android',
      notes: 'Nuevo logo e icono de la app; mapa offline solo por zona elegida en el mapa (se quitó el catálogo de packs); el tutorial de primer uso pregunta si querés guardar un mapa y abre el selector de zona; tarjeta de mapa offline simplificada con zonas guardadas y ajustes varios.',
      url: 'https://github.com/sansebatech/xt5-control/releases/download/v1.1.6/xt5-control-1.1.6.apk',
      pageUrl: `${SITE}/descargas/`,
      sizeBytes: 10381088,
    },
    {
      version: '1.1.5',
      date: '2026-12-20',
      channel: 'android',
      notes: 'Pronóstico del clima a la hora de salida con penalización por lluvia; reconexión automática del EROBOT; consumo real por tramo entre paradas en el resumen y últimos viajes en Salud de batería.',
      url: 'https://github.com/sansebatech/xt5-control/releases/download/v1.1.5/xt5-control-1.1.5.apk',
      pageUrl: `${SITE}/descargas/`,
      sizeBytes: 10357960,
    },
    {
      version: '1.1.4',
      date: '2026-12-19',
      channel: 'android',
      notes: 'Pruebas de campo en Ajustes → Datos con checklist de validación real y exportación CSV de viajes para calibrar autonomía; aviso de proyecto independiente (no afiliado a Vortex/MAXWHEEL); panel web recomendado y .exe opcional.',
      url: 'https://github.com/sansebatech/xt5-control/releases/download/v1.1.4/xt5-control-1.1.4.apk',
      pageUrl: `${SITE}/descargas/`,
      sizeBytes: 10336376,
    },
    {
      version: '1.1.3',
      date: '2026-12-19',
      channel: 'android',
      notes: 'Vigilancia experimental al estacionar: avisa si el scooter se desbloquea, se aleja o si detecta una posible alarma por caída de tensión, con notificación y vibración.',
      url: 'https://github.com/sansebatech/xt5-control/releases/download/v1.1.3/xt5-control-1.1.3.apk',
      pageUrl: `${SITE}/descargas/`,
      sizeBytes: 10409721,
    },
    {
      version: '1.1.2',
      date: '2026-12-19',
      channel: 'android',
      notes: 'Mapa más despejado con marcadores compactos, ubicación automática y botón "Mi ubicación", tema claro corregido en resultados, modales y resumen, donaciones por USDT y textos actualizados.',
      url: 'https://github.com/sansebatech/xt5-control/releases/download/v1.1.2/xt5-control-1.1.2.apk',
      pageUrl: `${SITE}/descargas/`,
      sizeBytes: 10326192,
    },
    {
      version: '1.1.1',
      date: '2026-12-19',
      channel: 'android',
      notes: 'App de escritorio nativa para Windows (.exe), mapa según tema claro/oscuro y ampliable para elegir puntos, mejoras de idioma y reportes.',
      url: 'https://github.com/sansebatech/xt5-control/releases/download/v1.1.1/xt5-control-1.1.1.apk',
      pageUrl: `${SITE}/descargas/`,
      sizeBytes: 10383837,
    },
    {
      version: '1.1.0',
      date: '2026-12-19',
      channel: 'android',
      notes: 'Reruteo automático offline durante el viaje (vibración, voz y notificación), mapas offline descargables por zona sin mapas embebidos, app open source y aviso opcional de actualizaciones.',
      url: 'https://github.com/sansebatech/xt5-control/releases/download/v1.1.0/xt5-control-1.1.0.apk',
      pageUrl: `${SITE}/descargas/`,
      sizeBytes: 10916433,
    },
    {
      version: '1.0.0',
      date: '2026-12-19',
      channel: 'android',
      notes: 'Primera versión para Android 8+: telemetría BLE EROBOT, viajes con pantalla apagada, mapas offline, voz, favoritos y respaldo.',
      url: 'https://github.com/sansebatech/xt5-control/releases/download/v1.0.0/xt5-control-1.0.0.apk',
      pageUrl: `${SITE}/descargas/`,
      sizeBytes: 22647634,
    },
  ],
};
writeFileSync(path.join(SITE_DIR, 'updates.json'), JSON.stringify(updates, null, 2) + '\n', 'utf8');

const llms = `# XT5 Control

> Open source Android app with PC mode for the Vortex XT5 Dual Pro electric scooter. The phone app records trips with the screen off and serves a local panel to the computer browser (PC mode, no install on Windows). Real battery over Bluetooth LE, offline map area picked on the map, automatic off-route rerouting, hourly weather forecast with rain penalty, automatic EROBOT reconnection and observed consumption per leg.

## Key facts
- Platform: Android 8+ (APK, Capacitor 9 + React + Java native plugin) with built-in PC mode: the phone runs a local Wi-Fi server and the PC opens the app in Chrome, Edge or Firefox, with nothing to install. A limited web version also exists at ${SITE}/app/.
- Version: ${VERSION} (${UPDATED}).
- License: MIT. Source: ${EXTERNALS.repo}
- Website: ${SITE}/
- Pages (ES/EN): ${SITE}/ · ${SITE}/funciones/ · ${SITE}/historia/ · ${SITE}/descargas/ · ${SITE}/novedades/ · ${SITE}/donaciones/ · ${SITE}/preguntas/ · ${SITE}/privacidad/ · ${SITE}/en/ · ${SITE}/en/funciones/ · ${SITE}/en/historia/ · ${SITE}/en/descargas/ · ${SITE}/en/changelog/ · ${SITE}/en/donaciones/ · ${SITE}/en/preguntas/ · ${SITE}/en/privacidad/
- Documentation: ${SITE}/docs/app.html · ${SITE}/docs/en/app.html
- Web version: ${SITE}/app/ (limited: no screen-off recording, no background rerouting, no full offline tiles).
- Offline map: pick an area directly on the map in the APK (no catalog, no embedded maps).
- Donations (optional): Mercado Pago alias ignasanse; AstroPay user/alias isanseba; USDT on Ethereum (ERC20), Polygon (MATIC) or BEP20 at 0xc79c74c256EE2d1EaEF928864e9Bb9e6fA8A2C80.

## Capabilities
- Read-only Bluetooth LE telemetry from the EROBOT module: battery %, voltage, speed, odometer, mode, lights, lock, brake, front motor, limiter, zero start/kick start, cruise and units. Automatic reconnection with growing delays when Bluetooth drops.
- Trip recording in a foreground service with the screen off and no SIM; GPS track, battery, speeds, stops, per-leg consumption between stops; GPX/CSV/JSON export; stop confirmation when no distance was recorded or the planned destination was not reached (save, discard or keep riding).
- Trip summary with a real interactive map, speed and battery chart, plan vs. actual comparison, per-leg consumption and repeat-trip button.
- Route planner with a physical XT5 model, multiple stops, route priorities and hourly weather forecast at the departure time (up to 7 days ahead). Rain increases rolling resistance and lowers efficiency and speed, with a warning.
- Offline map: choose an area on the map (tiles + street graph + places); base APK does not embed maps or catalogs. On first launch the tutorial offers to save the offline map and opens the area picker.
- Automatic rerouting during a trip: deviation detection (>28 m for 3 s while moving), vibration, voice prompt and native A* router over remaining stops respecting one-way streets; updates map, ETA, turn cues and notification.
- Parking mode: save the exact spot where you left the scooter with high-accuracy GPS (coordinates, accuracy, time, battery); P marker on the map, directions to return, delete, optional experimental parking watch and low battery warning.
- Range calibration with real trips and Field tests CSV (weighted Wh/km, calibrated range, uncertainty band). Adaptive low power mode for GPS/BLE (documented batterystats measurement). Export all trips (CSV/GPX/ZIP) and import trips from backup on the APK. Offline areas can be renamed and show date and coverage; soft warning when no offline area is saved.
- PC mode (built into the APK): the phone serves a local panel over Wi-Fi with live XT5 status, saved trips with an interactive map (GPX/CSV/JSON downloads), trip planning on a map (click, drag, address search, coordinates, A/B/C stops) and repeat-trip action; planned trips wait in the phone PC tab ready to open in the planner. It runs in a foreground service with a fixed notification and stays active with the screen off or the app in the background.
- First-run setup asks for rider weight and usual luggage (editable later in Settings → Scooter); a guided tutorial walks through the real screens and starts by showing how to connect EROBOT.
- Free Map tab: full-screen interactive map to pan and zoom around and recenter on your location anytime, including while stopped or during a trip; works with the active offline area.
- Experimental parking watch: unlock, disconnect/away, voltage or battery drop and optional RSSI alerts. The scooter has no official BLE alarm frame; the voltage-drop heuristic is experimental.
- XT5 alarm alert and optional siren with configurable sound/vibration/duration (Settings → Scooter → Scooter alerts); experimental turn alerts for any smartwatch that mirrors phone notifications (left 1 / right 2 / arrival 3, 120 ms apart, auto-dismissed after 4 s); the Map tab searches places and uses them as trip destination.
- Optional updates via public JSON manifest (updates.json); never forced.
- Languages: Spanish and English. Data stays on device; no accounts or backend.
- Map data © OpenStreetMap contributors (ODbL).
- Bugs and suggestions: https://github.com/sansebatech/xt5-control/issues/new/choose
- Designed by SansebaTech AR: https://ar.sansebatech.com
`;
writeFileSync(path.join(SITE_DIR, 'llms.txt'), llms, 'utf8');

console.log(`Sitio generado: ${keys.length * 2} páginas + 404 + sitemap + updates + llms (v${VERSION})`);
