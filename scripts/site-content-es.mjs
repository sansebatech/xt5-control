import { renderDonationsPage } from './site-donations.mjs';
import { renderChangelogPage } from './site-changelog.mjs';
import { cockpitDemo, erobotDemo } from './site-widgets.mjs';

function downloadBlock(ctx) {
  const v = ctx.VERSION;
  const apkUrl = `https://github.com/sansebatech/xt5-control/releases/download/v${v}/xt5-control-${v}.apk`;
  const fmt = (n) => n.toLocaleString('es-AR');
  return `
        <div class="download-grid">
          <article class="download-card" id="android">
            <span class="kicker">Android · v${v}</span>
            <h3>APK para Android 8 o superior</h3>
            <p>La app completa para el teléfono: batería real por Bluetooth, viajes con la pantalla apagada, rutas y mapas offline, voz, vibración y reruteo automático si te desviás. No trae mapas embebidos: elegís tu propia zona en el mapa y la guardás en el teléfono para usar sin conexión.</p>
            <p>El mismo APK incluye <strong>Modo PC</strong>: el teléfono crea un servidor local por Wi‑Fi para usar la app desde el navegador de la PC, en una pantalla más grande, sin instalar nada en Windows.</p>
            <div class="actions">
              <a class="btn btn--primary" href="${apkUrl}" data-track="descarga-apk">${ctx.I.download}Descargar APK v${v}</a>
              <a class="btn" href="${ctx.rel('docs')}#modo-pc" data-nav>Cómo usar el Modo PC</a>
            </div>
            <div class="download-meta">
              <span>${fmt(ctx.APK_SIZE)} bytes</span>
              <span>versionCode ${ctx.VERSION_CODE}</span>
              <span>Android 8+</span>
            </div>
            <p class="download-count" data-download-count="apk" hidden></p>
            <p class="fine">SHA-256: <code>${ctx.APK_SHA}</code></p>
            <p class="fine">Si el navegador bloquea la descarga, entrá a <a href="https://github.com/sansebatech/xt5-control/releases" target="_blank" rel="noopener">Releases de GitHub</a>. Al instalar, habilitá «instalar apps desconocidas» para el navegador o gestor de archivos. La app pide permiso de ubicación, Bluetooth y notificaciones; podés negar Bluetooth y usarla igual para planificar rutas.</p>
          </article>
          <div class="download-card" id="pc">
            <span class="kicker">PC · incluido en el APK</span>
            <h3>Tu teléfono como servidor para la PC</h3>
            <p><strong>Modo PC:</strong> activalo en Ajustes → Experimental o entrá a la pestaña <strong>PC</strong> y el teléfono abre un servidor local en la Wi‑Fi. En la PC (Windows, Linux o macOS) entrás con Chrome, Edge o Firefox a la dirección que muestra el teléfono; si abrís solo la IP, la página te pide el código de verificación.</p>
            <ul class="docs-steps">
              <li><b>Misma Wi‑Fi:</b> teléfono y PC en la misma red (o hotspot del teléfono).</li>
              <li><b>Pantalla grande:</b> estado en vivo del XT5, viajes grabados con mapa interactivo y planificador para marcar A, B, C… con búsqueda, clic o coordenadas.</li>
              <li><b>Sin instalar nada:</b> solo el navegador de la PC; corre en el APK con una notificación fija para seguir activo con la pantalla apagada y se detiene desde el teléfono o la notificación.</li>
            </ul>
            <div class="actions">
              <a class="btn btn--primary" href="${ctx.rel('docs')}#modo-pc" data-nav>Ver guía del Modo PC</a>
              <a class="btn" href="${ctx.rel('features')}" data-nav>Ver funciones</a>
            </div>
            <p class="fine">Modo PC experimental: usa la red local y un código de acceso. No lo expongas a internet y detenelo al terminar en redes que no sean de confianza.</p>
          </div>
        </div>
  `;
}

function donateBlock(ctx) {
  return `
        <div class="split">
          <div class="split__copy">
            <span class="kicker">Donaciones voluntarias</span>
            <h2>Gratis, sin cuentas ni suscripciones</h2>
            <p>XT5 Control se mantiene con donaciones voluntarias. Si te sirve, copiá un alias o una dirección y transferí desde tu billetera o exchange. No hay links de pago ni cobros dentro de la app.</p>
            <p class="fine">El proyecto es independiente y no está afiliado a Vortex ni MAXWHEEL. Las marcas pertenecen a sus dueños.</p>
          </div>
          <div class="donate-list" id="donar">
            <div class="alias-item">
              <span class="alias-info"><b>Mercado Pago</b><small>Alias</small></span>
              <code class="alias-value">ignasanse</code>
              <button class="alias-copy" type="button" data-copy-alias="ignasanse" data-label="Copiar alias" data-copied="Copiado ✓">Copiar alias</button>
            </div>
            <div class="alias-item">
              <span class="alias-info"><b>AstroPay</b><small>Usuario y alias</small></span>
              <code class="alias-value">isanseba</code>
              <button class="alias-copy" type="button" data-copy-alias="isanseba" data-label="Copiar alias" data-copied="Copiado ✓">Copiar alias</button>
            </div>
            <div class="alias-item">
              <span class="alias-info"><b>USDT</b><small>Ethereum (ERC20), Polygon (MATIC) y BEP20</small></span>
              <code class="alias-value is-address">0xc79c74c256EE2d1EaEF928864e9Bb9e6fA8A2C80</code>
              <button class="alias-copy" type="button" data-copy-alias="0xc79c74c256EE2d1EaEF928864e9Bb9e6fA8A2C80" data-label="Copiar dirección" data-copied="Dirección copiada ✓">Copiar dirección</button>
            </div>
          </div>
        </div>
  `;
}

const FLOW_SVG = `
<svg viewBox="0 0 520 250" role="img" aria-label="Flujo de datos: el monopatín envía telemetría por Bluetooth al teléfono, la app la combina con GPS y clima, y los viajes pasan al panel de la PC">
  <defs>
    <marker id="arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="#ff6a1a"/></marker>
  </defs>
  <path class="flow-link" d="M112 70 H176" marker-end="url(#arrow)"/>
  <path class="flow-link" d="M320 70 H382" marker-end="url(#arrow)"/>
  <path class="flow-link" d="M236 104 V146" marker-end="url(#arrow)"/>
  <path class="flow-link" d="M300 174 H382" marker-end="url(#arrow)"/>
  <g class="flow-node flow-node--accent">
    <rect x="10" y="42" width="102" height="58" rx="10"/>
    <text class="flow-label" x="61" y="67" text-anchor="middle">XT5 + EROBOT</text>
    <text class="flow-sub" x="61" y="83" text-anchor="middle">BLE solo lectura</text>
  </g>
  <g class="flow-node">
    <rect x="176" y="34" width="144" height="74" rx="10"/>
    <text class="flow-label" x="248" y="60" text-anchor="middle">App Android</text>
    <text class="flow-sub" x="248" y="76" text-anchor="middle">modelo · GPS · clima</text>
    <text class="flow-sub" x="248" y="90" text-anchor="middle">mapa offline · voz</text>
  </g>
  <g class="flow-node">
    <rect x="382" y="38" width="128" height="66" rx="10"/>
    <text class="flow-label" x="446" y="63" text-anchor="middle">Viaje y resumen</text>
    <text class="flow-sub" x="446" y="79" text-anchor="middle">track · batería · Wh/km</text>
    <text class="flow-sub" x="446" y="92" text-anchor="middle">GPX · CSV · respaldo</text>
  </g>
  <g class="flow-node">
    <rect x="176" y="146" width="144" height="62" rx="10"/>
    <text class="flow-label" x="248" y="171" text-anchor="middle">Ruta y desvíos</text>
    <text class="flow-sub" x="248" y="186" text-anchor="middle">A* offline en la zona</text>
    <text class="flow-sub" x="248" y="199" text-anchor="middle">vibra · habla · recalcula</text>
  </g>
  <g class="flow-node flow-node--accent">
    <rect x="382" y="146" width="128" height="62" rx="10"/>
    <text class="flow-label" x="446" y="171" text-anchor="middle">Modo PC</text>
    <text class="flow-sub" x="446" y="186" text-anchor="middle">misma Wi‑Fi · navegador</text>
    <text class="flow-sub" x="446" y="199" text-anchor="middle">estado · viajes · mapa</text>
  </g>
</svg>`;

const SCOOTER_SVG = `
<svg viewBox="0 0 420 220" role="img" aria-label="Ilustración lateral de un monopatín eléctrico con dos motores, cubiertas anchas y batería en la plataforma">
  <rect x="4" y="4" width="412" height="212" rx="18" fill="none" stroke="currentColor" stroke-opacity=".18"/>
  <line x1="20" y1="188" x2="400" y2="188" stroke="currentColor" stroke-opacity=".22" stroke-dasharray="14 10"/>
  <circle cx="96" cy="160" r="32" fill="none" stroke="currentColor" stroke-width="7"/>
  <circle cx="96" cy="160" r="13" fill="none" stroke="#ff6a1a" stroke-width="5"/>
  <circle cx="324" cy="160" r="32" fill="none" stroke="currentColor" stroke-width="7"/>
  <circle cx="324" cy="160" r="13" fill="none" stroke="#ff6a1a" stroke-width="5"/>
  <path d="M96 160 L150 152 H286 L324 160" fill="none" stroke="currentColor" stroke-width="5" stroke-linejoin="round"/>
  <rect x="146" y="140" width="144" height="18" rx="8" fill="#ff6a1a" fill-opacity=".2" stroke="#ff6a1a" stroke-width="2"/>
  <path d="M286 152 L262 62" stroke="currentColor" stroke-width="7" stroke-linecap="round"/>
  <path d="M238 58 H286" stroke="#ff6a1a" stroke-width="7" stroke-linecap="round"/>
  <circle cx="238" cy="58" r="4" fill="currentColor"/>
  <path d="M262 86 L286 92" stroke="currentColor" stroke-width="4" stroke-linecap="round"/>
  <rect x="168" y="128" width="78" height="8" rx="3" fill="currentColor" fill-opacity=".28"/>
  <text x="210" y="36" text-anchor="middle" font-family="Oxanium, sans-serif" font-size="13" fill="currentColor" opacity=".7">48 V · 15 Ah · 2 × 800 W</text>
</svg>`;

const FEATURES = [
  {
    id: 'garaje',
    icon: 'gauge',
    tab: 'Garaje',
    title: 'Batería y estado reales, sin adivinar',
    text: 'La app se conecta al módulo EROBOT por Bluetooth LE y muestra lo que está transmitiendo el XT5: batería, voltaje del pack de 48 V, odómetro, luces, bloqueo, tracción, freno, modo, limitador, zero start / kick start, control de crucero y unidades. Si se corta el enlace, vuelve a buscar el scooter sola mientras la conexión siga activa.',
    bullets: ['Lectura de solo lectura: el XT5 no recibe comandos de la app', 'Limitador, zero start/kick start, crucero y unidades visibles y resaltados cuando están activos', 'Reconexión automática con espera creciente en Android y en la web', 'Tabla de atajos M/Freno+M en Ajustes → Scooter (descubierta probando el XT5, sin documentación oficial)'],
    media: `<figure class="frame-shot frame-shot--phone"><img src="${'{ASSET}'}capturas/es/garaje-real.png" width="300" height="650" loading="lazy" alt="Garaje de XT5 Control con batería real y estados del XT5"><figcaption>Garaje conectado al EROBOT real, con limitador, zero start, crucero y unidades.</figcaption></figure>`,
  },
  {
    id: 'libre',
    icon: 'clock',
    tab: 'Viaje libre',
    title: 'Salí sin ruta: graba igual',
    text: 'No hace falta planear un recorrido para registrar una salida. En el Garaje tocá «Viaje libre» y el teléfono empieza a grabar GPS, distancia, velocidad y batería del XT5 con la pantalla apagada, igual que en un viaje planeado.',
    bullets: ['Sin origen ni destino: ideal para salidas espontáneas o para probar la app', 'Graba GPS y batería real con la pantalla apagada', 'Al terminar ves el resumen, el consumo real y podés exportar GPX o CSV', 'También podés ver el viaje en el Modo PC desde el navegador de la PC'],
    media: `<figure class="frame-shot frame-shot--phone"><img src="${'{ASSET}'}capturas/es/garaje-real.png" width="300" height="650" loading="lazy" alt="Garaje de XT5 Control con el botón Viaje libre"><figcaption>El botón Viaje libre está en el Garaje, sin armar ruta.</figcaption></figure>`,
  },
  {
    id: 'ruta',
    icon: 'route',
    tab: 'Ruta y clima',
    title: 'Rutas calculadas para el consumo del XT5',
    text: 'El planificador usa un modelo físico del XT5 Dual Pro: masa del scooter, peso del conductor y equipaje, eficiencia, aerodinámica, rodadura, pendientes suavizadas, semáforos, cruces y superficie. Calcula tiempo, batería de llegada, reserva mínima y cuánto cargar si falta energía. Podés elegir prioridad equilibrada, rápida, segura o de autonomía, y hasta cuatro alternativas. El buscador prioriza tu ubicación actual (por ejemplo «lavalle 350» muestra primero la de tu ciudad) y la pestaña Mapa permite buscar lugares y usarlos directamente como destino.',
    bullets: ['Pronóstico por hora a la hora de salida que elijas, hasta 7 días', 'Penalización por lluvia en consumo, eficiencia y velocidad', 'Avisos de lluvia, reserva baja, pendientes, escaleras, ripio y avenidas', 'Varios puntos con optimización de orden y vuelta al inicio'],
    media: `<figure class="frame-shot frame-shot--wide"><img src="${'{ASSET}'}capturas/es/planificacion.png" width="600" height="400" loading="lazy" alt="Planificador de rutas de XT5 Control"><figcaption>Planificador con modelo físico, clima por hora y alternativas.</figcaption></figure>`,
  },
  {
    id: 'viaje',
    icon: 'map',
    tab: 'Viaje y desvíos',
    title: 'Grabación con la pantalla apagada y reruteo solo',
    text: 'El servicio en primer plano sigue tomando GPS y batería con el teléfono guardado. Si te alejás más de 28 metros de la ruta durante 3 segundos en movimiento, vibra, dice «Te desviaste, recalculando» y recalcula con el motor A* nativo sobre el mapa offline guardado, respetando sentidos únicos y las paradas que faltan.',
    bullets: ['Indicaciones por voz y vibración para cada giro, con nombre de calle', 'ETA por parada con velocidad reciente y llegada real registrada', 'Consumo real por tramo entre paradas en el resumen del viaje', 'Exportación GPX y CSV, y texto para compartir'],
    media: `<figure class="frame-shot frame-shot--wide"><img src="${'{ASSET}'}capturas/es/resumen-ejemplo.png" width="300" height="650" loading="lazy" alt="Resumen de viaje con mapa, estadísticas y consumo real"><figcaption>Resumen de ejemplo con consumo real y comparación con el plan.</figcaption></figure>`,
  },
  {
    id: 'mapas',
    icon: 'map',
    tab: 'Mapas offline',
    title: 'Sin mapas embebidos: elegís qué guardar',
    text: 'El APK base pesa unos 10,4 MB y no trae mapas embebidos. Desde Ajustes → Mapas marcás una zona directamente en el mapa, como en Google Maps: movés el encuadre, elegís el nombre y la app descarga los tiles, las calles y los lugares de ese lugar para buscar, calcular y rerutear sin conexión.',
    bullets: ['Zona de hasta 1200 tiles y unos 1200 km² con zooms adaptativos', 'Podés guardar varias zonas y elegir cuál queda activa', 'Modo avión: mapa, búsqueda, planificación y reruteo funcionan sin SIM', 'Datos © OpenStreetMap contributors (ODbL)'],
    media: `<figure class="frame-shot frame-shot--phone"><img src="${'{ASSET}'}capturas/es/ajustes.png" width="300" height="650" loading="lazy" alt="Ajustes de XT5 Control por pestañas"><figcaption>Ajustes en pestañas: General, Scooter, Mapas, Datos, Experimental y Proyecto.</figcaption></figure>`,
  },
  {
    id: 'consumo',
    icon: 'battery',
    tab: 'Consumo real',
    title: 'Cuánto gasta de verdad y cómo está la batería',
    text: 'Cada viaje con batería real deja su consumo en Wh/km. La app calcula el promedio ponderado por distancia, la autonomía equivalente con 648 Wh útiles y una salud estimada del pack a partir de la caída de voltaje bajo carga. Los tramos entre paradas quedan registrados con su propio consumo.',
    bullets: ['Últimos viajes con kilómetros, Wh/km y caída de batería', 'Pruebas de campo con checklist de validación y exportación CSV', 'Recordatorios de mantenimiento por odómetro: cubiertas y frenos', 'Respaldo JSON y diagnóstico sin tokens ni ubicación exacta'],
    media: `<figure class="frame-shot frame-shot--phone"><img src="${'{ASSET}'}capturas/es/resumen-ejemplo.png" width="300" height="650" loading="lazy" alt="Resumen de viaje con consumo real en Wh/km"><figcaption>Consumo real y avance por tramos.</figcaption></figure>`,
  },
  {
    id: 'panel',
    icon: 'panel',
    tab: 'Modo PC',
    title: 'La PC como pantalla grande, servida por tu teléfono',
    text: 'Modo PC viene incluido en el APK: el teléfono crea un servidor local sobre la Wi‑Fi y la PC lo abre en Chrome, Edge o Firefox, sin instalar nada. El panel se divide en pestañas (Estado, Viajes, Planificar y Programados) para ver el estado en vivo del XT5, los viajes grabados con su mapa interactivo y un planificador para armar viajes marcando puntos A, B, C… que quedan guardados en el teléfono.',
    bullets: ['Modo PC incluido: el teléfono sirve la interfaz a la PC en la misma Wi‑Fi, sin instalación en la PC', 'Estado en vivo, viajes grabados con mapa y planificador con búsqueda, clic, arrastre y coordenadas', 'Tema claro/oscuro, español/inglés, búsqueda y total de viajes, y edición de viajes programados', 'Notificación fija para seguir activo con la pantalla apagada; se detiene desde el teléfono o la notificación'],
    media: `<figure class="frame-shot frame-shot--wide"><img src="${'{ASSET}'}capturas/es/pc-panel.png" width="1280" height="800" loading="lazy" alt="Modo PC de XT5 Control con estado en vivo, mapa y viajes"><figcaption>Modo PC con pestañas: estado en vivo, viajes con mapa interactivo, planificador y programados.</figcaption></figure>`,
  },
];

function featureTabs(ctx) {
  const tabs = FEATURES.map((f, i) => {
    const media = f.media.replaceAll('{ASSET}', ctx.prefix);
    return {
      ...f,
      media,
      tabHtml: `<button class="feature-tab" type="button" role="tab" id="ft-tab-${f.id}" aria-controls="ft-panel-${f.id}" aria-selected="${i === 0}" tabindex="${i === 0 ? 0 : -1}">${ctx.I[f.icon]}<span>${f.tab}</span></button>`,
      panelHtml: `<div class="feature-panel" id="ft-panel-${f.id}" role="tabpanel" aria-labelledby="ft-tab-${f.id}" ${i === 0 ? '' : 'hidden'}>
        <div class="split__copy">
          <h3>${f.title}</h3>
          <p>${f.text}</p>
          <ul class="feature-list">${f.bullets.map((b) => `<li>${ctx.I.check}<span>${b}</span></li>`).join('')}</ul>
        </div>
        <div class="split__media">${media}</div>
      </div>`,
    };
  });
  return `
      <div class="feature-tabs" role="tablist" aria-label="Funciones principales">
        ${tabs.map((t) => t.tabHtml).join('\n        ')}
      </div>
      ${tabs.map((t) => t.panelHtml).join('\n      ')}
  `;
}

function gallery(ctx) {
  const shots = [
    { src: 'capturas/es/garaje-real.png', title: 'Garaje conectado', caption: 'Batería real, estados activos y autonomía estimada.', wide: false },
    { src: 'capturas/es/mapa.png', title: 'Mapa libre', caption: 'Mapa a pantalla completa para ubicarte y mirar alrededor.', wide: false },
    { src: 'capturas/es/atajos.png', title: 'Atajos y peso', caption: 'Botonera M/Freno+M y peso/equipaje en Ajustes → Scooter.', wide: false },
    { src: 'capturas/es/ajustes.png', title: 'Ajustes en pestañas', caption: 'General, Scooter, Mapas, Datos, Experimental y Proyecto.', wide: false },
    { src: 'capturas/es/pc-panel.png', title: 'Modo PC · Viajes', caption: 'Pestaña Viajes con búsqueda, detalle en mapa interactivo y descargas GPX, CSV o JSON.', wide: true },
    { src: 'capturas/es/pc-planificar.png', title: 'Modo PC · Planificar', caption: 'Pestaña Planificar para elegir origen, destino y paradas A, B, C… en el mapa y ábrilos en el teléfono.', wide: true },
  ];
  return shots
    .map(
      (s) => `<figure class="shot-card ${s.wide ? 'shot-card--wide' : ''}">
        <img src="${ctx.asset(s.src)}" width="${s.wide ? 1280 : 480}" height="${s.wide ? 800 : 1067}" loading="lazy" decoding="async" alt="${s.title}: ${s.caption}">
        <figcaption><b>${s.title}</b>${s.caption}</figcaption>
      </figure>`,
    )
    .join('\n        ');
}

export const ES = {
  home(ctx) {
    return `
      <section class="hero">
        <div>
          <span class="kicker">App open source para Vortex XT5 Dual Pro</span>
          <h1>Tu XT5, con batería real y rutas que no dependen de internet.</h1>
          <p class="lead">XT5 Control lee la batería y el estado de tu monopatín por Bluetooth, graba cada salida con la pantalla apagada, calcula si llegás con la carga que tenés y recalcula el camino si te desviás. Usa mapas descargados en el teléfono y no necesita cuentas ni servidores propios.</p>
          <div class="actions">
            <a class="btn btn--primary" href="${ctx.rel('downloads')}#android" data-nav>${ctx.I.download}Descargar APK para Android</a>
            <a class="btn" href="${ctx.rel('docs')}#modo-pc" data-nav>Conocer el Modo PC</a>
            <a class="btn btn--ghost" href="${ctx.rel('features')}" data-nav>Ver funciones</a>
          </div>
          <ul class="hero-facts">
            <li><b>Android 8+</b> · APK liviano</li>
            <li><b>Sin mapas embebidos</b> · elegís tu zona</li>
            <li><b>Modo PC</b> · la PC desde el teléfono</li>
            <li><b>MIT</b> · código abierto</li>
          </ul>
        </div>
        <div class="hero-stage" aria-label="Vista del garaje de la app">
          <div class="hero-stage__grid">
            <div class="hero-phone">
              <img src="${ctx.asset('capturas/es/garaje-dark.png')}" data-img-dark="${ctx.asset('capturas/es/garaje-dark.png')}" data-img-light="${ctx.asset('capturas/es/garaje-light.png')}" width="250" height="556" fetchpriority="high" alt="Garaje de XT5 Control en modo demo con 87 % de batería y 52,9 V">
            </div>
            <div class="hero-readouts">
              <div class="readout readout--accent"><span>Batería real</span><b>87 %</b><small>lectura BLE del EROBOT</small></div>
              <div class="readout"><span>Voltaje del pack</span><b>52,9 V</b><small>48 V nominales</small></div>
              <div class="readout"><span>Viaje</span><b>Pantalla apagada</b><small>GPS y batería en segundo plano</small></div>
              <div class="route-mini" aria-hidden="true">
                <svg viewBox="0 0 260 74">
                  <path class="route-mini__path" d="M14 58 C46 58 46 18 88 20 S132 62 172 52 S220 22 246 16"/>
                  <circle class="route-mini__dot" cx="14" cy="58" r="5"/>
                  <circle class="route-mini__dot" cx="88" cy="20" r="4"/>
                  <circle class="route-mini__dot route-mini__dot--end" cx="246" cy="16" r="5"/>
                </svg>
              </div>
            </div>
          </div>
          <div class="hero-stage__foot"><span>Captura real de la app en modo demo. La captura sigue el tema del sitio.</span><span>v${ctx.VERSION}</span></div>
        </div>
      </section>

            <section data-reveal>
        <div class="free-ride-band">
          <div class="free-ride-band__icon" aria-hidden="true">${ctx.I.clock}</div>
          <div class="free-ride-band__copy">
            <span class="kicker">Sin ruta, sin vueltas</span>
            <h2>¿Salís sin planear? Tocá «Viaje libre» y grabá igual</h2>
            <p>No necesitás origen ni destino: en el Garaje tocá «Viaje libre» y el teléfono registra GPS, distancia, velocidad y batería del XT5 con la pantalla apagada. Al terminar ves el resumen, el consumo real y podés exportar GPX o CSV.</p>
          </div>
          <div class="actions">
            <a class="btn btn--primary" href="${ctx.rel('downloads')}#android" data-nav>${ctx.I.download}Probar el APK</a>
            <a class="btn btn--ghost" href="${ctx.rel('features')}" data-nav>Ver funciones</a>
          </div>
        </div>
      </section>

<section data-reveal>
        <div class="section-head">
          <div>
            <span class="kicker">Por qué existe</span>
            <h2>Empezó con un XT5 que ninguna app reconocía.</h2>
          </div>
          <a class="btn btn--small btn--ghost" href="${ctx.rel('story')}" data-nav>Leer la historia completa</a>
        </div>
        <div class="split">
          <div class="split__copy">
            <p>El XT5 Dual Pro encantó desde el primer día. La idea era conectarlo al teléfono con alguna app para ver batería y estado, pero se descargaron varias y ninguna lo reconocía. En el teléfono aparecía un dispositivo Bluetooth llamado EROBOT.</p>
            <p>Ahí empezó la investigación: los vendedores no mencionan que el scooter tenga Bluetooth, y el módulo solo enviaba datos, sin recibir comandos para cambiar modo, luces ni nada. Después vino leer esas tramas, interpretar cada caso y armar una app propia.</p>
            <p>Como Google Maps no se adapta bien a un monopatín eléctrico, XT5 Control creció para planificar y grabar viajes, estimar si alcanza la batería, usar mapas offline y conocer aproximadamente la salud del scooter. Es un proyecto independiente, con licencia MIT y sin cuentas ni backend.</p>
          </div>
          <div class="split__media">
            <div class="flow-diagram">${FLOW_SVG}</div>
          </div>
        </div>
      </section>

      <section data-reveal>
        <div class="section-head">
          <div>
            <span class="kicker">Qué hace</span>
            <h2>Seis partes que trabajan juntas</h2>
          </div>
          <a class="btn btn--small btn--ghost" href="${ctx.rel('features')}" data-nav>Ver todas las funciones</a>
        </div>
        ${featureTabs(ctx)}
      </section>

      <section data-reveal>
        <div class="section-head">
          <div>
            <span class="kicker">Capturas reales</span>
            <h2>Así se ve la app en el teléfono y en la PC</h2>
          </div>
          <p>Capturas reales de la app en el teléfono y del Modo PC en la computadora.</p>
        </div>
        <div class="gallery">
        ${gallery(ctx)}
        </div>
      </section>

      <section data-reveal>
        <div class="split">
          <div class="split__media">
            ${cockpitDemo('es')}
          </div>
          <div class="split__copy">
            <span class="kicker">Demo interactiva</span>
            <h2>Mové los controles y mirá cuánto te alcanza</h2>
            <p>El cockpit usa el mismo modelo físico que la app: peso del XT5, batería útil, resistencia del aire, rodadura y eficiencia. Probá cambiar la batería, el peso, la velocidad o activar lluvia y mirá cómo cambian el consumo y la autonomía.</p>
            <p class="fine">Es una estimación en asfalto plano, sin viento ni semáforos. La app suma pendientes, semáforos, superficie y el clima real a la hora de salida.</p>
            <ul class="feature-list">
              <li>${ctx.I.map}<span><b>Mapa offline sin catálogos:</b> al abrir la app por primera vez el tutorial te pregunta si querés guardar un mapa y te lleva a elegir la zona en el mapa.</span></li>
              <li>${ctx.I.cloud}<span><b>Novedad v${ctx.VERSION}:</b> la pestaña Viaje suma la lista de viajes guardados y el mapa ampliado interactivo (con zoom, arrastre y Mi ubicación) para el viaje activo y para cada viaje guardado; Recorrido y Plan se ven juntos o separados; «Ver consumo» despliega el detalle real y estimado; nueva tarjeta «Datos del viaje» y lecturas de batería/voltaje suavizadas.</span></li>
              <li>${ctx.I.gauge}<span><b>Reconexión automática del EROBOT:</b> si se corta el Bluetooth, busca el scooter de nuevo con reintentos crecientes y muestra «Reconectando».</span></li>
              <li>${ctx.I.battery}<span><b>Consumo real por tramo:</b> el resumen guarda batería, distancia y Wh/km entre paradas, y Salud de batería lista los últimos viajes.</span></li>
            </ul>
            <div class="actions"><a class="btn btn--small" href="${ctx.rel('downloads')}" data-nav>Ver descargas y versiones anteriores</a></div>
          </div>
        </div>
      </section>

      <section data-reveal>
        <div class="grid grid--3">
          <article class="card">
            <span class="card-tag">Sin cuentas</span>
            <h3>Tus datos quedan en tu teléfono</h3>
            <p>No hay registro ni servidor propio. Los viajes, favoritos y ajustes viven en el dispositivo y en los respaldos que exportás vos.</p>
          </article>
          <article class="card">
            <span class="card-tag">Probado en calle</span>
            <h3>Un OPPO A53s y un XT5 reales</h3>
            <p>Las tramas Bluetooth se capturaron del scooter, igual que el bloqueo, los modos y la caída de tensión. Lo que falta probar está anotado como pendiente.</p>
          </article>
          <article class="card">
            <span class="card-tag">Comunidad</span>
            <h3>Código abierto y reportes simples</h3>
            <p>Licencia MIT en GitHub. Podés reportar un error o sugerencia desde Ajustes → Diagnóstico y soporte o con los formularios de Issues.</p>
          </article>
        </div>
      </section>

      
      <section data-reveal>
        <div class="brand-band">
          <img class="brand-emblem" src="${ctx.asset('assets/emblema.png')}" width="320" height="320" alt="Emblema de XT5 Control" loading="lazy" />
          <div class="brand-band__copy">
            <span class="kicker">Marca</span>
            <h2>XT5 Control</h2>
            <p>Un proyecto independiente y open source para el Vortex XT5 Dual Pro: monopatín, velocímetro y ubicación en un mismo emblema.</p>
            <p class="fine">El icono de la app y el emblema de marca son propios; XT5 Control no está afiliado a Vortex ni MAXWHEEL.</p>
          </div>
        </div>
      </section>

      <section data-reveal>
        <div class="cta-band">
          <div>
            <h2>Probalo con tu XT5</h2>
            <p>Descargá el APK, guardá tu zona en Mapas offline y salí con el teléfono en la riñonera. En la PC abrí el Modo PC desde el navegador para ver el estado en vivo, los viajes y programar nuevos recorridos en pantalla grande, sin instalar nada.</p>
          </div>
          <div class="actions">
            <a class="btn btn--primary" href="${ctx.rel('downloads')}#android" data-nav>${ctx.I.download}Descargar APK</a>
            <a class="btn" href="${ctx.rel('features')}" data-nav>Ver funciones</a>
            <a class="btn btn--ghost" href="${ctx.rel('changelog')}" data-nav>Ver novedades</a>
            <a class="btn" href="${ctx.rel('donations')}" data-nav>${ctx.I.heart}Apoyar el proyecto</a>
          </div>
        </div>
      </section>
    `;
  },

  features(ctx) {
    return `
      <div class="page-head">
        <span class="kicker">Funciones</span>
        <h1>Todo lo que hace XT5 Control, explicado sin vueltas</h1>
        <p class="lead">La app está pensada para un solo monopatín: el Vortex XT5 Dual Pro con módulo EROBOT. Cada función nace de una necesidad concreta de salir a andar y volver con datos útiles.</p>
      </div>

      <section data-reveal>
        <div class="split">
          <div class="split__copy">
            <span class="kicker">01 · Garaje y telemetría</span>
            <h2>Batería real por Bluetooth LE</h2>
            <p>El Garaje muestra el porcentaje de batería, el voltaje del pack, la autonomía estimada, el odómetro total, el modo, el límite configurado, luces, bloqueo, tracción y freno. Los datos salen de las tramas del módulo EROBOT, no de una estimación.</p>
            <p>Los vendedores del XT5 no publican que tenga Bluetooth; en la unidad probada el módulo EROBOT está presente y transmite estas lecturas en modo solo lectura.</p>
            <p>Si el enlace se corta, la app vuelve a buscar el EROBOT sola, con espera creciente entre intentos. Podés seguir usándola sin Bluetooth para planificar rutas, o probar la demo con tramas válidas.</p>
            <ul class="feature-list">
              <li>${ctx.I.check}<span>Lectura de solo lectura, el XT5 no acepta comandos desde la app</span></li>
              <li>${ctx.I.check}<span>Reconexión automática en Android y en la web (Web Bluetooth)</span></li>
              <li>${ctx.I.check}<span>Mapeo confirmado en vivo: modos, bloqueo, luces, freno, motor delantero y odómetro</span></li>
            </ul>
          </div>
          <div class="split__media">
            <figure class="frame-shot frame-shot--phone"><img src="${ctx.asset('capturas/es/garaje-real.png')}" width="300" height="650" loading="lazy" alt="Garaje con batería real del XT5"><figcaption>Garaje conectado a un XT5 real.</figcaption></figure>
          </div>
        </div>
      </section>

      <section data-reveal>
        <div class="split split--reverse">
          <div class="split__copy">
            <span class="kicker">02 · Ruta, clima y autonomía</span>
            <h2>Un modelo físico ajustado al XT5</h2>
            <p>El cálculo usa la masa del scooter (32 kg) más tu peso y equipaje, la eficiencia del motor, la resistencia del aire, la rodadura, las pendientes suavizadas del terreno, las esperas de semáforos y cruces y el tipo de superficie. Podés comparar hasta cuatro alternativas con prioridades distintas.</p>
            <p>El clima se consulta a la hora de salida que elijas. Si salís ahora, toma la condición actual; si programás la salida hasta 7 días adelante, pide el pronóstico horario más cercano. La lluvia aumenta la resistencia a la rodadura un 22 %, resta hasta un 8 % de eficiencia y baja hasta un 7 % la velocidad, según la intensidad.</p>
            <ul class="feature-list">
              <li>${ctx.I.cloud}<span>Pronóstico por hora, probabilidad de lluvia y aviso cuando hay agua en el camino</span></li>
              <li>${ctx.I.route}<span>Alternativas equilibrada, rápida, segura y de autonomía</span></li>
              <li>${ctx.I.battery}<span>Reserva mínima configurable, alertas de batería y minutos de carga estimados</span></li>
              <li>${ctx.I.check}<span>Varios puntos con optimización de orden y vuelta al inicio</span></li>
            </ul>
          </div>
          <div class="split__media">
            <figure class="frame-shot frame-shot--wide"><img src="${ctx.asset('capturas/es/planificacion.png')}" width="1280" height="800" loading="lazy" alt="Planificador de rutas de XT5 Control"><figcaption>Planificador con modelo físico, clima por hora y alternativas.</figcaption></figure>
          </div>
        </div>
      </section>

      <section data-reveal>
        <div class="split">
          <div class="split__copy">
            <span class="kicker">03 · Viaje y reruteo</span>
            <h2>Se graba con la pantalla apagada y recalcula solo</h2>
            <p>Al tocar «Comenzar viaje», un servicio en primer plano registra GPS, velocidad, batería y voltaje. El teléfono puede ir en la riñonera: las indicaciones de giro salen por voz y vibración, y la notificación fija muestra distancia y tiempo restantes.</p>
            <p>Si te alejás más de 28 metros durante 3 segundos en movimiento, la app confirma el desvío, vibra, habla y recalcula con A* offline sobre el mapa guardado de tu zona. Actualiza el mapa, las paradas, la ETA y las indicaciones.</p>
            <ul class="feature-list">
              <li>${ctx.I.check}<span>ETA por parada con velocidad reciente y hora real de paso</span></li>
              <li>${ctx.I.check}<span>Reruteo nativo en el servicio, no depende de la pantalla encendida</span></li>
              <li>${ctx.I.check}<span>Resumen con mapa real (recorrido y plan visibles u ocultos), gráfico de velocidad y batería, plan vs. real y consumo</span></li>
              <li>${ctx.I.check}<span>Exportación GPX y CSV, y texto para compartir el viaje</span></li>
            </ul>
          </div>
          <div class="split__media">
            <figure class="frame-shot frame-shot--phone"><img src="${ctx.asset('capturas/es/resumen-ejemplo.png')}" width="480" height="1067" loading="lazy" alt="Resumen de viaje con mapa, consumo real y comparación con el plan"><figcaption>Resumen de ejemplo con consumo real y comparación con el plan.</figcaption></figure>
          </div>
        </div>
      </section>

      <section data-reveal>
        <div class="split split--reverse">
          <div class="split__copy">
            <span class="kicker">04 · Mapa offline</span>
            <h2>Tu zona en el mapa, guardada para usar sin internet</h2>
            <p>El APK no incluye mapas. En Ajustes → Mapas tocás «Elegir zona en el mapa»: movés el mapa, encuadrás el área donde te movés (con buscador y tu ubicación) y la app descarga las calles, los lugares y los tiles en el teléfono. Podés guardar varias zonas y elegir cuál está activa.</p>
            <p>Cada zona guardada incluye tiles OSM, grafo de calles y lugares. El ruteo offline no depende de los tiles: funciona en modo avión siempre que el área esté dentro de la cobertura guardada.</p>
            <ul class="feature-list">
              <li>${ctx.I.check}<span>Hasta 1200 tiles y 0,12 grados cuadrados (unos 1200 km²) con zooms adaptativos</span></li>
              <li>${ctx.I.check}<span>Tiles servidos a MapLibre con protocolo propio desde el teléfono</span></li>
              <li>${ctx.I.check}<span>Buscar, calcular, viajar y rerutear sin SIM ni Wi‑Fi</span></li>
              <li>${ctx.I.check}<span>Datos © OpenStreetMap contributors (ODbL)</span></li>
            </ul>
          </div>
          <div class="split__media">
            <figure class="frame-shot frame-shot--phone"><img src="${ctx.asset('capturas/es/mapa.png')}" width="480" height="1067" loading="lazy" alt="Mapa libre de XT5 Control con ubicación"><figcaption>Mapa libre a pantalla completa; la zona offline se elige y guarda desde Ajustes → Mapas.</figcaption></figure>
          </div>
        </div>
      </section>

      <section data-reveal>
        <div class="split">
          <div class="split__copy">
            <span class="kicker">05 · Consumo y batería</span>
            <h2>Wh/km reales, por viaje y por tramo</h2>
            <p>Cada viaje con batería real calcula su consumo observado. El resumen del viaje guarda cada tramo entre paradas con distancia, batería desde y hasta, caída porcentual y Wh/km. En Salud de batería ves el promedio ponderado, la autonomía equivalente y los últimos viajes con su consumo.</p>
            <p>La salud del pack es una estimación conservadora a partir de la caída de voltaje bajo carga, no una medición de capacidad. La app lo aclara en pantalla y la ficha técnica explica el criterio.</p>
            <ul class="feature-list">
              <li>${ctx.I.battery}<span>Consumo promedio ponderado por distancia y autonomía equivalente con 648 Wh útiles</span></li>
              <li>${ctx.I.check}<span>Pruebas de campo con checklist de 6 validaciones y exportación CSV de viajes</span></li>
              <li>${ctx.I.check}<span>Mantenimiento por odómetro: cubiertas cada 150 km y frenos cada 300 km</span></li>
              <li>${ctx.I.check}<span>Respaldo JSON, diagnóstico copiable y reporte de errores a GitHub</span></li>
            </ul>
          </div>
          <div class="split__media">
            <figure class="frame-shot frame-shot--phone"><img src="${ctx.asset('capturas/es/ajustes.png')}" width="480" height="1067" loading="lazy" alt="Ajustes de la app con reserva de batería y salud de batería"><figcaption>Ajustes por pestañas: reserva, salud de batería, mapas y datos.</figcaption></figure>
          </div>
        </div>
      </section>

      <section data-reveal>
        <div class="split split--reverse">
          <div class="split__copy">
            <span class="kicker">06 · Modo PC</span>
            <h2>La PC como pantalla grande, servida por tu teléfono</h2>
            <p>El APK incluye <strong>Modo PC</strong>: el teléfono abre un servidor local en la Wi‑Fi y la PC entra desde Chrome, Edge o Firefox, sin instalar nada en Windows. Es la forma de ver más información en una pantalla cómoda mientras el teléfono sigue siendo el que graba y guarda los viajes.</p>
            <p>Desde la PC ves el estado en vivo del XT5, los viajes grabados con su mapa interactivo, el planificador para marcar puntos A, B, C… con búsqueda, clic, arrastre o coordenadas y los viajes programados. Lo que programás queda en el teléfono, en la pestaña <strong>PC</strong>, listo para abrir en el planificador y comenzar.</p>
            <ul class="feature-list">
              <li>${ctx.I.check}<span>Servidor local con código de verificación y notificación fija: sigue activo con la pantalla apagada</span></li>
              <li>${ctx.I.check}<span>Estado en vivo con chips resaltados: limitador, zero start, crucero, unidades, luces y bloqueo</span></li>
              <li>${ctx.I.check}<span>Viajes programados, «Repetir este viaje» y descargas GPX, CSV o JSON</span></li>
              <li>${ctx.I.check}<span>Sin instalación en la PC; solo la misma red Wi‑Fi y un navegador</span></li>
            </ul>
            <div class="actions"><a class="btn btn--small" href="${ctx.rel('docs')}#modo-pc" data-nav>Ver guía del Modo PC</a></div>
          </div>
          <div class="split__media">
            <figure class="frame-shot frame-shot--wide"><img src="${ctx.asset('capturas/es/pc-panel.png')}" width="1280" height="800" loading="lazy" alt="Modo PC con pestañas, viajes y mapa interactivo"><figcaption>Modo PC con pestañas: estado en vivo, viajes con mapa interactivo, planificador y programados.</figcaption></figure>
          </div>
        </div>
      </section>

      <section data-reveal>
        <div class="section-head">
          <div>
            <span class="kicker">Ficha y límites</span>
            <h2>Lo que conviene saber antes de confiar en el cálculo</h2>
          </div>
        </div>
        <div class="table-wrap">
          <table class="table">
            <thead><tr><th>Dato</th><th>Valor</th></tr></thead>
            <tbody>
              <tr><td>Monopatín</td><td>Vortex XT5 Dual Pro: 2 motores de 800 W, batería de 48 V y 15 Ah (720 Wh), 32 kg, ruedas de 11 pulgadas, hasta 50 km/h</td></tr>
              <tr><td>Batería útil del modelo</td><td>720 Wh × 90 % × salud estimada × factor de temperatura</td></tr>
              <tr><td>Consumo de referencia</td><td>Unos 13,7 Wh/km a 25 km/h en asfalto plano, 20 °C y sin viento; la autonomía cae cerca de 20 km a 50 km/h</td></tr>
              <tr><td>Clima</td><td>Open-Meteo actual o pronóstico horario hasta 7 días adelante; la lluvia penaliza el consumo y la velocidad</td></tr>
              <tr><td>Limitaciones</td><td>BRouter es un router ciclista y no conoce prohibiciones locales. El ruteo offline asume relieve plano. La salud del pack es estimada. La vigilancia al estacionar es experimental.</td></tr>
              <tr><td>Pruebas</td><td>Pruebas automáticas TypeScript del modelo, ruteo, telemetría y viajes, más pruebas Java del router, la vigilancia y el modo PC</td></tr>
            </tbody>
          </table>
        </div>
        <p class="small muted">La app no reemplaza la normativa de tu ciudad. En CABA, la Ley 6164 fija 25 km/h y 500 W como máximo para monopatines eléctricos. Usá casco, luces y el ritmo que corresponda.</p>
      </section>

      <section data-reveal>
        <div class="cta-band">
          <div>
            <h2>¿Querés ver cómo se usa?</h2>
            <p>La documentación explica instalación, permisos, mapas offline, pruebas de campo y compilación desde el código fuente.</p>
          </div>
          <div class="actions">
            <a class="btn btn--primary" href="${ctx.rel('downloads')}#android" data-nav>${ctx.I.download}Descargar APK</a>
            <a class="btn" href="${ctx.rel('docs')}" data-nav>Abrir documentación</a>
          </div>
        </div>
      </section>
    `;
  },

  story(ctx) {
    return `
      <div class="page-head">
        <span class="kicker">Historia</span>
        <h1>Por qué existe XT5 Control</h1>
        <p class="lead">La historia empezó con un Vortex XT5 Dual Pro que encantó, y con la decepción de descargar varias apps para conectarlo y que ninguna lo reconociera. No es una app oficial ni un producto de Vortex: es una herramienta independiente, abierta, hecha alrededor de un scooter concreto.</p>
      </div>

      <section data-reveal>
        <div class="split">
          <div class="split__copy">
            <span class="kicker">El comienzo</span>
            <h2>Ninguna app reconocía el XT5</h2>
            <p>El scooter gustó desde el primer momento. La idea era simple: conectarlo al teléfono con alguna app para ver la batería y el estado. Se descargaron varias y ninguna lo reconocía.</p>
            <p>En el teléfono aparecía un dispositivo Bluetooth llamado EROBOT. Ahí empezó la investigación. El XT5 solo enviaba señales y no recibía ninguna para hacer cambios en el scooter: ni modo, ni luces, ni nada. Con el tiempo se confirmó que el canal es de solo lectura.</p>
            <p>Como Google Maps no se ajusta bien a un monopatín eléctrico, la idea siguiente fue hacer una app propia para programar y grabar viajes, saber si se puede hacer un recorrido con la batería disponible y estimar aproximadamente la salud real del scooter. Después se fueron agregando los mapas offline, el reruteo, la voz y todo lo demás.</p>
          </div>
          <div class="split__media">
            ${erobotDemo('es')}
          </div>
        </div>
      </section>

      <section data-reveal>
        <div class="split split--reverse">
          <div class="split__copy">
            <span class="kicker">El hallazgo</span>
            <h2>El Bluetooth que los vendedores no mencionan</h2>
            <p>En la ficha comercial y en las publicaciones de venta del XT5 Dual Pro se habla de motores, batería, velocidad y autonomía, pero no se menciona Bluetooth ni telemetría. Aun así, el teléfono lo detectaba con el nombre EROBOT y el módulo transmitía tramas por Bluetooth LE.</p>
            <p>De ahí salió todo: capturar las tramas, entender cada byte y confirmar que el canal es de solo lectura. XT5 Control no modifica el scooter, solo lee lo que el XT5 ya está emitiendo.</p>
          </div>
          <div class="split__media">
            <div class="callout">${ctx.I.info}<p><b>En resumen:</b> el XT5 probado tiene Bluetooth aunque no se anuncie. El módulo se llama EROBOT y expone notificaciones BLE con batería, voltaje, odómetro, modos y estado.</p></div>
          </div>
        </div>
      </section>

      <section data-reveal>
        <div class="split">
          <div class="split__copy">
            <span class="kicker">Lo que construimos</span>
            <h2>De las tramas Bluetooth al viaje completo</h2>
            <p>Con el dispositivo identificado, lo siguiente fue leer qué mandaba el scooter: capturar las tramas del módulo EROBOT y entender qué significaba cada byte. Se confirmaron en vivo la batería, el voltaje, el odómetro, los modos, las luces, el freno, la tracción y el bit de bloqueo. También se comprobó que el XT5 ignora los comandos de escritura: la app solo puede leer.</p>
            <p>Después vino el modelo físico del XT5, calibrado con la ficha técnica y las salidas reales. Sobre eso se armó el planificador para viajes propios, el mapa offline por zona elegida en el mapa, el servicio de viaje con pantalla apagada, la voz, el reruteo automático con A*, el registro de consumo y salud de batería, la vigilancia experimental al estacionar y el panel para PC.</p>
            <p>La versión ${ctx.VERSION} corrige la sirena de alarma para que al tocar «Silenciar» o desactivar la sirena se detenga también la vibración repetida en Android 12+ (probado en OPPO/ColorOS).</p>
          </div>
          <div class="split__media">
            <div class="flow-diagram">${FLOW_SVG}</div>
          </div>
        </div>
      </section>

      <section data-reveal>
        <div class="section-head">
          <div>
            <span class="kicker">Cómo se probó</span>
            <h2>Un XT5 real y un OPPO A53s</h2>
            <p>Lo que está confirmado salió de pruebas con el scooter y el teléfono, no de suposiciones.</p>
          </div>
        </div>
        <div class="grid grid--2">
          <article class="card">
            <span class="card-tag">Confirmado en calle</span>
            <h3>Telemetría y grabación</h3>
            <ul>
              <li>Mapeo BLE contrastado contra la pantalla del XT5: batería, odómetro, modos y bloqueo NFC.</li>
              <li>Viaje libre grabado con pantalla apagada y sincronizado a la PC.</li>
              <li>Servicio en primer plano, notificación fija, alertas por voz y vibración.</li>
              <li>Zona personalizada descargada desde el mapa en el teléfono.</li>
              <li>Vigilancia al estacionar: alerta por desconexión y botón de prueba con banner y vibración.</li>
              <li>En la prueba con alarma real no apareció una trama oficial de alarma. Se registró una caída breve de tensión (53,9 a 53,5 V) como heurística, por eso la función sigue marcada como experimental.</li>
            </ul>
          </article>
          <article class="card">
            <span class="card-tag">Pendiente u honesto</span>
            <h3>Lo que todavía falta validar</h3>
            <ul>
              <li>Prueba física de desvío con pantalla apagada en calle (vibración, voz, notificación, ETA y mapa).</li>
              <li>Zona personalizada grande de unos 20 por 20 km con ruteo offline.</li>
              <li>Confirmar la caída de tensión con dos o tres alarmas quieto y ajustar el umbral.</li>
              <li>Calibrar la autonomía con 10 a 20 viajes reales exportados desde Pruebas de campo.</li>
              <li>Validar el Modo PC en distintas PCs y navegadores (Chrome, Edge y Firefox).</li>
            </ul>
          </article>
        </div>
      </section>

      <section data-reveal>
        <div class="split">
          <div class="split__copy">
            <span class="kicker">Independiente y abierto</span>
            <h2>Sin afiliación, sin backend, con licencia MIT</h2>
            <p>XT5 Control no está afiliado a Vortex ni a MAXWHEEL. Las marcas pertenecen a sus dueños. La app lee la telemetría del módulo EROBOT en modo solo lectura y no modifica el comportamiento del scooter.</p>
            <p>El código está publicado en <a href="${ctx.repo}" target="_blank" rel="noopener">GitHub</a> bajo licencia MIT. No hay cuentas ni servidores propios: los datos quedan en el teléfono y en la PC. Se sostiene con donaciones voluntarias por alias o dirección.</p>
            <div class="actions">
              <a class="btn btn--small" href="${ctx.repo}" target="_blank" rel="noopener" data-track="github">${ctx.I.github}Ver el repositorio</a>
              <a class="btn btn--small btn--ghost" href="${ctx.rel('privacy')}" data-nav>Leer sobre privacidad</a>
            </div>
          </div>
          <div class="split__media">
            <div class="panel flow-diagram" style="padding:18px">${SCOOTER_SVG}</div>
          </div>
        </div>
      </section>

      <section data-reveal id="atajos">
        <div class="section-head">
          <div>
            <span class="kicker">Botonera física · descubierto probando</span>
            <h2>Atajos de la botonera M y Freno + M</h2>
          </div>
        </div>
        <p class="lead">Combinaciones útiles para manejar el XT5 desde la botonera. Las descubrimos probando un XT5 real: no son documentación oficial de Vortex ni MAXWHEEL, no las publica el fabricante y pueden variar según la versión del scooter. La app solo lee el estado por Bluetooth: los cambios se ven en Garaje (limitador, zero start, crucero, luces, modo).</p>
        <div class="shortcut-grid">
          <article class="card">
            <h3>Botón M</h3>
            <table class="shortcut-table">
              <thead><tr><th>Toques</th><th>Qué hace</th></tr></thead>
              <tbody>
                <tr><td>Mantener apretado</td><td>Enciende / apaga el monopatín</td></tr>
                <tr><td>1 toque</td><td>Cambia de modo (Caminar → Eco → D → S)</td></tr>
                <tr><td>2 toques</td><td>Activa / desactiva el motor delantero (tracción dual)</td></tr>
                <tr><td>3 toques</td><td>Cambia entre km y millas</td></tr>
                <tr><td>4 toques</td><td>Prende / apaga el zero start (si queda apagado hay que arrancar con impulso del pie)</td></tr>
                <tr><td>5 toques</td><td>Prende / apaga el control de crucero</td></tr>
                <tr><td>6 toques</td><td>Cambia entre trip y odómetro</td></tr>
                <tr><td>9 toques</td><td>Muestra C0 en pantalla para vincular un tag NFC</td></tr>
              </tbody>
            </table>
          </article>
          <article class="card">
            <h3>Freno + M</h3>
            <table class="shortcut-table">
              <thead><tr><th>Toques</th><th>Qué hace</th></tr></thead>
              <tbody>
                <tr><td>5 + freno</td><td>Prende / apaga el limitador de 25 km/h en modo S</td></tr>
                <tr class="is-danger"><td>8 + freno</td><td>Reinicio de fábrica: también desvincula los tags NFC. No usarlo en pruebas.</td></tr>
                <tr><td>10 + freno</td><td>Reinicia / vuelve a encender el limitador</td></tr>
                <tr><td>11 + freno</td><td>Igual que 10 + freno</td></tr>
              </tbody>
            </table>
          </article>
        </div>
        <p class="lead"><strong>Cuidado con 8 + freno:</strong> es reinicio de fábrica y desvincula los tags NFC. Probalas con el scooter quieto y mirá en Garaje si cambian Limitador, Zero start o Crucero.</p>
      </section>

      <section data-reveal>
        <div class="section-head">
          <div>
            <span class="kicker">Línea de versiones</span>
            <h2>Lo que se publicó hasta hoy</h2>
          </div>
        </div>
        <ol class="timeline">
          <li><span>v1.0.0 · 2026-12-19</span><b>Primera versión para Android</b><p>Telemetría BLE EROBOT, viajes con pantalla apagada, mapas offline, voz, favoritos y respaldo.</p></li>
          <li><span>v1.1.0 · 2026-12-19</span><b>Reruteo automático y mapas offline descargables</b><p>A* nativo para recalcular en viaje, mapas offline sin mapas embebidos, app open source y actualizaciones opcionales.</p></li>
          <li><span>v1.1.1 · 2026-12-19</span><b>App de escritorio nativa y mapa ampliable</b><p>Un solo .exe en C# para Windows, mapa según tema claro u oscuro y botón para ampliarlo.</p></li>
          <li><span>v1.1.2 · 2026-12-19</span><b>Tema claro, ubicación y donaciones USDT</b><p>Mapa más despejado, ubicación automática, botón «Mi ubicación», correcciones de contraste y USDT como donación.</p></li>
          <li><span>v1.1.3 · 2026-12-19</span><b>Vigilancia experimental y tutorial</b><p>Servicio de vigilancia al estacionar, tutorial de primer uso, Ajustes por pestañas y tutorial del panel de PC.</p></li>
          <li><span>v1.1.4 · 2026-12-19</span><b>Pruebas de campo y proyecto independiente</b><p>Checklist de campo con exportación CSV, aviso de independencia visible y panel web como opción recomendada.</p></li>
          <li><span>v1.1.5 · 2026-12-20</span><b>Clima por hora, reconexión y consumo por tramo</b><p>Pronóstico a la hora de salida con penalización por lluvia, reconexión automática del EROBOT y Wh/km por tramo en el resumen.</p></li>
          <li><span>v1.1.7 · 2026-12-20</span><b>Modo estacionamiento, calibración y bajo consumo</b><p>Modo estacionamiento con GPS de alta precisión y regreso planificado; calibración de autonomía con viajes reales y CSV; bajo consumo adaptativo GPS/BLE; renombrar zonas offline; exportar e importar viajes; recordatorios.</p></li>
          <li><span>v1.1.8 · 2026-12-20</span><b>Nuevo icono vectorial de la app</b><p>Monopatín eléctrico lateral, arco de velocímetro y pin de ubicación diseñados en código: icono Android adaptativo, PWA, favicon, header y splash.</p></li>
          <li><span>v1.1.9 · 2026-12-20</span><b>Ajustes ordenados, novedades al abrir y donaciones</b><p>Pestaña Proyecto en Ajustes con donaciones y proyecto open source, aviso de novedades al instalar o actualizar, página de donaciones en el sitio y revisión de traducciones ES/EN.</p></li>
          <li><span>v1.1.10 · 2026-12-20</span><b>Modo PC experimental, Viaje libre y mapa más cómodo</b><p>Sección Experimental en Ajustes con Modo PC por Wi-Fi sin .exe, ubicación más precisa, botón Atrás que no cierra la app, deslizar el planificador para agrandar el mapa, Viaje libre destacado y mejoras de mapas offline.</p></li>
          <li><span>v1.1.11 · 2026-12-20</span><b>Modo PC en segundo plano, viajes programados desde la PC y tutorial guiado</b><p>Modo PC en primer plano sin QR (dirección y código), programar viajes y repetir viajes pasados desde la PC, configuración inicial de peso y equipaje, tutorial guiado que conecta el EROBOT, pantalla de carga con el emblema y aviso de nueva versión en inglés corregido.</p></li>
          <li><span>v1.1.12 · 2026-12-20</span><b>Mapa libre, mapa en Modo PC y atajos M/Freno+M</b><p>Pestaña Mapa interactiva, mapa Leaflet en Modo PC para elegir puntos A/B/C y ver recorridos, atajos M/Freno+M, estados de limitador/zero start/crucero/unidades y tutorial más claro.</p></li>
          <li><span>v1.1.13 · 2026-12-20</span><b>Mapas OSM y diseño ordenado de la página Modo PC</b><p>Tiles públicos de OpenStreetMap sin API key, planificador en una columna y menos huecos entre tarjetas.</p></li>
          <li><span>v1.1.16 · 2026-12-20</span><b>Modo PC con búsqueda, resumen con mapa y guardado con confirmación</b><p>La búsqueda de direcciones en Modo PC vuelve a funcionar (Photon ya no acepta el idioma español), el resumen del viaje muestra el mapa real y al terminar sin recorrido o sin llegar al destino la app pregunta si guardar o descartar.</p></li>
          <li><span>v1.1.17 · 2026-12-20</span><b>Ubicación de respaldo, tutorial actualizado y documentación integrada</b><p>Si el GPS de alta precisión no responde, Mi ubicación y el planificador usan una lectura de respaldo; el tutorial y Ajustes dejan atrás las menciones al .exe y el sitio ordena la documentación y su menú.</p></li>
          <li><span>v1.1.18 · 2026-12-20</span><b>Borrar viajes guardados</b><p>Botón para borrar viajes desde el resumen, desde Salud de batería (Últimos viajes) y desde Modo PC (Viajes), con confirmación y actualización del último resumen.</p></li>
          <li><span>v1.1.19 · 2026-12-20</span><b>Aviso de alarma del XT5 bloqueado</b><p>Con el EROBOT conectado, la app detecta la alarma por Bluetooth (0x21 byte 4), vibra, muestra una notificación y un aviso en pantalla; también documenta el byte de alarma en la telemetría.</p></li>
          <li><span>v1.1.20 · 2026-12-20</span><b>Sirena opcional y aviso de pérdida de conexión</b><p>Ajustes → Scooter → Avisos del scooter: sirena de alarma hasta silenciar, aviso con vibración y notificación si se pierde el Bluetooth (no avisa si desconectás a mano) y prueba del aviso.</p></li>
          <li><span>v1.1.21 · 2026-12-20</span><b>Arreglo de vibración de la sirena</b><p>Al tocar Silenciar o desactivar la sirena ahora se detiene también la vibración repetida en Android 12+ (VibratorManager; probado en OPPO/ColorOS).</p></li>
          <li><span>v1.1.22 · 2026-12-20</span><b>Ajustes de la sirena y avisos de giro para smartwatch</b><p>La sirena permite elegir sonido y/o vibración y duración (15 s a 2 min) y detenerla; se suma una opción experimental que envía notificaciones de giro (1 izquierda, 2 derecha, 3 llegada) para el reloj y «Vibrar en giros» se aplica en el viaje.</p></li>
          <li><span>v1.1.23 · 2026-12-20</span><b>Mapa con búsqueda, búsquedas locales, avisos para smartwatch y mantenimiento honesto</b><p>La pestaña Mapa busca lugares y permite usarlos como destino; las búsquedas priorizan tu ubicación actual; los avisos de giro sirven para cualquier smartwatch que reciba notificaciones (1 izquierda, 2 derecha, 3 llegada), casi instantáneos y borrándose solos a los 4 s; el odómetro de la demo ya no se guarda y mantenimiento no inventa km. Corregida la codificación del sitio.</p></li>
          <li><span>v1.1.24 · 2026-12-20</span><b>Ajustes de viaje tras la prueba real</b><p>El aviso de llegada también se dispara al alcanzar el destino aunque el recorrido real sea más corto que el plan; Terminar viaje guarda directo sin pedir confirmación de incompleto; los saltos imposibles de GPS se descartan; el resumen conserva el plan original y no duplica tramos; el aviso de actualización en inglés usa notesEn.</p></li>
          <li><span>v${ctx.VERSION} · ${ctx.UPDATED}</span><b>Mapa ampliado, lista de viajes y ver consumo</b><p>La pestaña Viaje suma la lista de viajes guardados cuando no hay viaje activo; el mapa se amplía a pantalla completa e interactivo para el viaje activo y los viajes guardados, con Recorrido y Plan juntos o separados; «Ver consumo» despliega el detalle real y estimado; nueva tarjeta «Datos del viaje»; batería y voltaje suavizados.</p></li>
        </ol>
      </section>

      <section data-reveal>
        <div class="cta-band">
          <div>
            <h2>Seguí la historia desde el código</h2>
            <p>Los cambios, pendientes y decisiones técnicas están en el repositorio. También podés reportar un error o sugerencia.</p>
          </div>
          <div class="actions">
            <a class="btn btn--primary" href="${ctx.rel('downloads')}#android" data-nav>${ctx.I.download}Descargar APK</a>
            <a class="btn" href="${ctx.repo}" target="_blank" rel="noopener" data-track="github">${ctx.I.github}GitHub</a>
          </div>
        </div>
      </section>
    `;
  },

  downloads(ctx) {
    const rows = [
      {
        v: ctx.VERSION,
        date: ctx.UPDATED,
        notes: `Viaje: lista de viajes guardados sin viaje activo; mapa ampliado interactivo (arrastrar, zoom, Mi ubicación) para el viaje activo y los guardados; Recorrido y Plan juntos o separados; «Ver consumo» desplegable; tarjeta «Datos del viaje»; batería/voltaje suavizados.`,
        links: `<a href="https://github.com/sansebatech/xt5-control/releases/download/v${ctx.VERSION}/xt5-control-${ctx.VERSION}.apk" data-track="descarga-apk">APK</a>`,
      },
      { v: '1.1.24', date: '2026-12-20', notes: 'Ajustes tras viajes reales: llegada al alcanzar la última parada aunque el recorrido sea más corto, sin cartel de incompleto al llegar, saltos imposibles de GPS descartados, plan original en el resumen, sin tramos duplicados y aviso de actualización en inglés.', links: '<a href="https://github.com/sansebatech/xt5-control/releases/download/v1.1.24/xt5-control-1.1.24.apk" data-track="descarga-apk">APK</a>' },
      { v: '1.1.23', date: '2026-12-20', notes: 'Mapa con buscador y «Usar como destino»; búsquedas que priorizan tu ubicación actual; avisos de giro para cualquier smartwatch con notificaciones (1 izquierda, 2 derecha, 3 llegada), casi instantáneos y borrándose solos a los 4 s; odómetro de la demo ya no se guarda y mantenimiento no inventa km; actualizaciones más compactas y codificación del sitio corregida.', links: '<a href="https://github.com/sansebatech/xt5-control/releases/download/v1.1.23/xt5-control-1.1.23.apk" data-track="descarga-apk">APK</a>' },
      { v: '1.1.22', date: '2026-12-20', notes: 'Ajustes de la sirena (sonido y/o vibración, duración de 15 s a 2 min, detenerla) y avisos de giro experimentales para smartwatch con notificaciones: 1 izquierda, 2 derecha y 3 llegada; «Vibrar en giros» se aplica en el viaje.', links: '<a href="https://github.com/sansebatech/xt5-control/releases/download/v1.1.22/xt5-control-1.1.22.apk" data-track="descarga-apk">APK</a>' },
      { v: '1.1.21', date: '2026-12-20', notes: 'Arreglo de la sirena de alarma: al tocar Silenciar o desactivarla se detiene también la vibración repetida en Android 12+.', links: '<a href="https://github.com/sansebatech/xt5-control/releases/download/v1.1.21/xt5-control-1.1.21.apk" data-track="descarga-apk">APK</a>' },
      { v: '1.1.20', date: '2026-12-20', notes: 'Sirena de alarma opcional hasta silenciar, aviso de pérdida de conexión con el scooter y tarjeta Avisos del scooter en Ajustes.', links: '<a href="https://github.com/sansebatech/xt5-control/releases/download/v1.1.20/xt5-control-1.1.20.apk" data-track="descarga-apk">APK</a>' },
      { v: '1.1.19', date: '2026-12-20', notes: 'Aviso de alarma del XT5 bloqueado: la app detecta la alarma por Bluetooth (0x21 byte 4), vibra, notifica y muestra un aviso en pantalla.', links: '<a href="https://github.com/sansebatech/xt5-control/releases/download/v1.1.19/xt5-control-1.1.19.apk" data-track="descarga-apk">APK</a>' },
      { v: '1.1.18', date: '2026-12-20', notes: 'Ya se pueden borrar los viajes guardados desde el resumen, desde Salud de batería y desde el Modo PC, con confirmación.', links: '<a href="https://github.com/sansebatech/xt5-control/releases/download/v1.1.18/xt5-control-1.1.18.apk" data-track="descarga-apk">APK</a>' },
      { v: '1.1.17', date: '2026-12-20', notes: 'Ubicación de respaldo si el GPS no tiene lectura fresca, tutorial final actualizado al Modo PC, números en inglés corregidos y sitio con la documentación integrada al menú.', links: '<a href="https://github.com/sansebatech/xt5-control/releases/download/v1.1.17/xt5-control-1.1.17.apk" data-track="descarga-apk">APK</a>' },
      { v: '1.1.16', date: '2026-12-20', notes: 'Modo PC con búsqueda de direcciones arreglada, resumen de viaje con mapa real y confirmación antes de guardar un viaje sin recorrido o sin llegar al destino.', links: '<a href="https://github.com/sansebatech/xt5-control/releases/download/v1.1.16/xt5-control-1.1.16.apk" data-track="descarga-apk">APK</a>' },
      { v: '1.1.15', date: '2026-12-20', notes: 'Aviso de actualización más prolijo: cada oración o viñeta se muestra como un solo ítem, sin cortar en mayúsculas internas (como «Mi ubicación» o «Modo PC»), en español e inglés.', links: '<a href="https://github.com/sansebatech/xt5-control/releases/download/v1.1.15/xt5-control-1.1.15.apk" data-track="descarga-apk">APK</a>' },
      { v: '1.1.14', date: '2026-12-20', notes: 'Mapa del Modo PC centrado en tu ubicación con botón Mi ubicación, detalle de viajes con mapa interactivo sin franja negra y capturas/sitio actualizados.', links: '<a href="https://github.com/sansebatech/xt5-control/releases/download/v1.1.14/xt5-control-1.1.14.apk" data-track="descarga-apk">APK</a>' },
      { v: '1.1.13', date: '2026-12-20', notes: 'Página del Modo PC con mapas públicos de OpenStreetMap y diseño más ordenado (planificador en una columna, tarjetas de igual altura).', links: '<a href="https://github.com/sansebatech/xt5-control/releases/download/v1.1.13/xt5-control-1.1.13.apk" data-track="descarga-apk">APK</a>' },
      { v: '1.1.12', date: '2026-12-20', notes: 'Pestaña Mapa libre, mapa interactivo en Modo PC para elegir puntos A/B/C y ver viajes, atajos M/Freno+M, estados de limitador/zero start/crucero/unidades y tutorial más claro.', links: '<a href="https://github.com/sansebatech/xt5-control/releases/download/v1.1.12/xt5-control-1.1.12.apk" data-track="descarga-apk">APK</a>' },
      { v: '1.1.11', date: '2026-12-20', notes: 'Modo PC en primer plano sin QR, viajes programados desde la PC y repetir viajes, configuración inicial de peso y equipaje, tutorial guiado y pantalla de carga con el emblema.', links: '<a href="https://github.com/sansebatech/xt5-control/releases/download/v1.1.11/xt5-control-1.1.11.apk" data-track="descarga-apk">APK</a>' },
      { v: '1.1.10', date: '2026-12-20', notes: 'Sección Experimental con Modo PC (el teléfono sirve el panel a la PC sin instalar .exe), ubicación más precisa, botón Atrás, deslizar el planificador y Viaje libre destacado.', links: '<a href="https://github.com/sansebatech/xt5-control/releases/download/v1.1.10/xt5-control-1.1.10.apk" data-track="descarga-apk">APK</a>' },
      { v: '1.1.9', date: '2026-12-20', notes: 'Ajustes con pestaña Proyecto, novedades de la versión al abrir, página de donaciones y revisión de traducciones ES/EN.', links: '<a href="https://github.com/sansebatech/xt5-control/releases/download/v1.1.9/xt5-control-1.1.9.apk" data-track="descarga-apk">APK</a>' },
      { v: '1.1.8', date: '2026-12-20', notes: 'Nuevo icono vectorial de la app (monopatín + arco de velocímetro + pin) en lanzador Android, PWA, favicon, header y splash.', links: '<a href="https://github.com/sansebatech/xt5-control/releases/download/v1.1.8/xt5-control-1.1.8.apk" data-track="descarga-apk">APK</a>' },
      { v: '1.1.7', date: '2026-12-20', notes: 'Modo estacionamiento, calibración de autonomía con viajes/CSV, bajo consumo GPS/BLE, renombrar zonas offline, exportar e importar viajes y recordatorios.', links: '<a href="https://github.com/sansebatech/xt5-control/releases/download/v1.1.7/xt5-control-1.1.7.apk" data-track="descarga-apk">APK</a>' },
      { v: '1.1.6', date: '2026-12-20', notes: 'Mapa offline solo por zona elegida en el mapa (sin catálogo); el tutorial pregunta y abre el selector de zona.', links: '<a href="https://github.com/sansebatech/xt5-control/releases/download/v1.1.6/xt5-control-1.1.6.apk" data-track="descarga-apk">APK</a>' },
      { v: '1.1.5', date: '2026-12-20', notes: 'Pronóstico del clima a la hora de salida con penalización por lluvia; reconexión automática del EROBOT; consumo real por tramo.', links: '<a href="https://github.com/sansebatech/xt5-control/releases/download/v1.1.5/xt5-control-1.1.5.apk" data-track="descarga-apk">APK</a>' },
      { v: '1.1.4', date: '2026-12-19', notes: 'Pruebas de campo en Ajustes → Datos con checklist y CSV; aviso de proyecto independiente.', links: '<a href="https://github.com/sansebatech/xt5-control/releases/download/v1.1.4/xt5-control-1.1.4.apk" data-track="descarga-apk">APK</a>' },
      { v: '1.1.3', date: '2026-12-19', notes: 'Vigilancia experimental al estacionar, tutorial de primer uso y Ajustes por pestañas.', links: '<a href="https://github.com/sansebatech/xt5-control/releases/download/v1.1.3/xt5-control-1.1.3.apk" data-track="descarga-apk">APK</a>' },
      { v: '1.1.2', date: '2026-12-19', notes: 'Mapa más despejado, ubicación automática y botón «Mi ubicación», tema claro corregido y donaciones USDT.', links: '<a href="https://github.com/sansebatech/xt5-control/releases/download/v1.1.2/xt5-control-1.1.2.apk" data-track="descarga-apk">APK</a>' },
      { v: '1.1.1', date: '2026-12-19', notes: 'Mapa según tema claro/oscuro y ampliable; mejoras de idioma y reportes.', links: '<a href="https://github.com/sansebatech/xt5-control/releases/download/v1.1.1/xt5-control-1.1.1.apk" data-track="descarga-apk">APK</a>' },
      { v: '1.1.0', date: '2026-12-19', notes: 'Reruteo automático offline en viaje, mapas offline descargables y proyecto open source.', links: '<a href="https://github.com/sansebatech/xt5-control/releases/download/v1.1.0/xt5-control-1.1.0.apk" data-track="descarga-apk">APK</a>' },
      { v: '1.0.0', date: '2026-12-19', notes: 'Primera versión para Android 8+ con telemetría BLE, viajes, voz y respaldo.', links: '<a href="https://github.com/sansebatech/xt5-control/releases/download/v1.0.0/xt5-control-1.0.0.apk" data-track="descarga-apk">APK</a>' },
    ];
    return `
      <div class="page-head">
        <span class="kicker">Descargas</span>
        <h1>XT5 Control para tu teléfono (y la PC como pantalla grande)</h1>
        <p class="lead">Aplicación gratuita y open source. El APK incluye la app completa y el Modo PC para abrirla desde el navegador de la computadora en la misma Wi‑Fi. Las actualizaciones son opcionales: la app te avisa cuando hay una versión nueva, pero podés seguir con la que tenés o instalar una anterior.</p>
      </div>
      ${downloadBlock(ctx)}
      <section data-reveal>
        <h2>Versiones anteriores</h2>
        <p class="lead" style="margin-bottom:14px">Cada versión publicada queda disponible en GitHub Releases.</p>
        <div class="table-wrap">
          <table class="table">
            <thead><tr><th>Versión</th><th>Fecha</th><th>Cambios</th><th>Descarga</th></tr></thead>
            <tbody>
              ${rows.map((r) => `<tr><td><strong>${r.v}</strong></td><td>${r.date}</td><td>${r.notes}</td><td>${r.links}</td></tr>`).join('\n              ')}
            </tbody>
          </table>
        </div>
      </section>
      <section data-reveal>
        <div class="cta-band">
          <div>
            <h2>¿Te sirve XT5 Control?</h2>
            <p>El proyecto es gratuito y open source. Si querés apoyarlo, podés hacer una donación voluntaria por Mercado Pago, AstroPay o USDT.</p>
          </div>
          <div class="actions">
            <a class="btn btn--primary" href="${ctx.rel('donations')}" data-nav>Ver página de donaciones</a>
          </div>
        </div>
      </section>
    `;
  },

  faq(ctx) {
    const qs = [
      ['¿XT5 Control funciona sin internet y sin SIM?', '<p>Sí. En el APK elegís una zona en el mapa y la guardás en el teléfono (tiles, calles y lugares). Después podés buscar, planificar, navegar y recalcular aunque estés en modo avión, con la pantalla apagada. La telemetría llega por Bluetooth y el GPS es del teléfono.</p>'],
      ['¿Sirve para otros monopatines?', '<p>No. El proyecto está hecho y probado para el Vortex XT5 Dual Pro con módulo EROBOT. El parser BLE y el modelo de consumo usan datos específicos de ese scooter, así que en otro modelo las lecturas y la autonomía no serían confiables.</p>'],
      ['¿El XT5 tiene Bluetooth aunque los vendedores no lo mencionen?', '<p>Sí. Las publicaciones de venta y la ficha comercial del XT5 Dual Pro no mencionan Bluetooth, pero la unidad probada trae un módulo EROBOT que transmite telemetría por Bluetooth LE. XT5 Control lo lee en modo solo lectura: no envía comandos al scooter. El alcance depende de que el scooter esté encendido y cerca del teléfono.</p>'],
      ['¿Es una app oficial de Vortex?', '<p>No. XT5 Control es un proyecto independiente y open source con licencia MIT, sin afiliación con Vortex ni MAXWHEEL. Las marcas pertenecen a sus dueños. La app lee la telemetría del módulo EROBOT en modo solo lectura.</p>'],
      ['¿Cómo calcula el clima y la lluvia?', '<p>Cuando calculás una ruta, si elegís «Salir ahora» consulta el clima actual; si programás una salida hasta 7 días adelante, pide el pronóstico horario más cercano a esa hora a Open-Meteo. Con lluvia, el modelo aumenta la resistencia a la rodadura, baja la eficiencia y reduce un poco la velocidad, y muestra un aviso con la intensidad y la probabilidad.</p>'],
      ['¿Qué hace la reconexión automática del EROBOT?', '<p>Si el Bluetooth se corta mientras la app sigue abierta o hay un viaje activo, vuelve a buscar el EROBOT sola con espera creciente entre intentos. En el Garaje ves el estado «Reconectando» y podés cancelar la búsqueda cuando quieras. Si el scooter está apagado o lejos, los reintentos continúan hasta que lo canceles.</p>'],
      ['¿Qué es el consumo por tramo?', '<p>Durante un viaje planificado, la app registra la batería al pasar cada parada y calcula distancia, caída de batería y Wh/km de ese tramo, además del consumo total del viaje. En el resumen ves cada tramo y en Salud de batería quedan los últimos viajes con su consumo.</p>'],
      ['¿La app viene con mapas?', '<p>No. El APK base pesa unos 10,4 MB y arranca sin mapas embebidos. Para usar sin internet, entrá a Ajustes → Mapas y elegí la zona donde te movés directamente en el mapa.</p>'],
      ['¿Puedo usar un mapa que descargué en Google Maps?', '<p>No. Esos mapas quedan dentro de Google Maps. En XT5 Control elegís una zona en el mapa y la app guarda lo necesario (OpenStreetMap) para usarla sin conexión. También podés exportar tus recorridos en GPX para abrirlos en otras apps.</p>'],
      ['¿Qué necesita el teléfono?', '<p>Android 8.0 o superior (recomendado Android 10+), GPS y espacio libre. Para leer la batería del XT5 hace falta Bluetooth; la app igual sirve para planificar rutas sin conectarse. Funciona en cualquier marca de Android; no es para iPhone.</p>'],
      ['¿Cómo uso la app en la PC?', '<p>El APK incluye <strong>Modo PC</strong>: activalo en Ajustes → Experimental o desde la pestaña PC y el teléfono abre un servidor local en la Wi‑Fi. En la PC (Windows, Linux o macOS) entrá con Chrome, Edge o Firefox a la dirección que muestra el teléfono; si abrís solo la IP, la página te pide el código. Ves el estado en vivo, los viajes grabados con mapa interactivo y podés programar viajes marcando A, B, C… sin instalar nada en Windows.</p>'],
      ['¿La versión web tiene limitaciones?', '<p>Sí. La app web en <a href="' + ctx.rel('app') + '" target="_blank" rel="noopener">/app/</a> es una versión para PC o teléfono con la misma interfaz, útil para probar o planificar, pero no graba con la pantalla apagada, no rerutea en segundo plano y no guarda tiles offline completos. La experiencia completa es el APK con su Modo PC.</p>'],
      ['¿Cuánto pesa el APK y qué incluye?', '<p>Alrededor de 10,8 MB y no incluye mapas embebidos ni catálogo: elegís tu zona en el mapa. Incluye telemetría BLE, planificador físico, viajes con pantalla apagada, reruteo offline, voz, respaldo y Modo PC.</p>'],
      ['¿Las actualizaciones son obligatorias?', '<p>No. La app consulta un manifiesto público y te avisa si hay una versión nueva, pero siempre podés seguir con la que tenés o descargar una versión anterior desde esta página.</p>'],
      ['¿Dónde quedan mis datos?', '<p>En tu teléfono y en tu PC. No hay backend ni cuentas propias. Los respaldos se exportan a mano en JSON, GPX o CSV. El sitio usa analíticas sin cookies y el contador de descargas consulta la API pública de GitHub. El detalle está en la página de <a href="' + ctx.rel('privacy') + '">Privacidad</a>.</p>'],
      ['¿Cómo reporto un error o mando una sugerencia?', '<p>Desde la app: Ajustes → Datos → Diagnóstico y soporte → Reportar error o sugerencia. En la web: el enlace del pie de página o los formularios de <a href="https://github.com/sansebatech/xt5-control/issues/new/choose" target="_blank" rel="noopener">GitHub Issues</a>. Contá qué pasó y, si podés, adjuntá el informe de diagnóstico (no incluye tokens ni tu ubicación exacta).</p>'],
      ['¿Cómo se financia el proyecto?', '<p>Con donaciones voluntarias por alias o dirección: Mercado Pago, AstroPay o USDT. No hay funciones pagas, publicidad ni cobros dentro de la app. Los alias están en <a href="' + ctx.rel('downloads') + '#donar" data-nav>Descargas</a>.</p>'],
    ];
    return `
      <div class="page-head">
        <span class="kicker">Preguntas frecuentes</span>
        <h1>Lo necesario antes de descargar</h1>
        <p class="lead">Respuestas concretas sobre el APK, los mapas offline, el clima, la reconexión, el panel para PC y el proyecto.</p>
      </div>
      <div class="faq">
        ${qs.map(([q, a], i) => `<details class="q" ${i === 0 ? 'open' : ''}><summary>${q}</summary><div class="q-body">${a}</div></details>`).join('\n        ')}
      </div>
      <section data-reveal>
        <div class="cta-band">
          <div>
            <h2>¿Tenés otra duda?</h2>
            <p>Escribinos con el formulario de GitHub Issues o revisá la documentación completa.</p>
          </div>
          <div class="actions">
            <a class="btn btn--primary" href="${ctx.rel('downloads')}#android" data-nav>${ctx.I.download}Descargar APK</a>
            <a class="btn" href="${ctx.rel('docs')}" data-nav>Abrir documentación</a>
          </div>
        </div>
      </section>
    `;
  },

  changelog(ctx) {
    return renderChangelogPage(ctx, 'es');
  },

  donations(ctx) {
    return renderDonationsPage(ctx, 'es');
  },

  privacy(ctx) {
    return `
      <div class="page-head">
        <span class="kicker">Privacidad</span>
        <h1>Qué datos usa XT5 Control y adónde van</h1>
        <p class="lead">La app funciona sin cuentas ni servidores propios. Esta página resume qué se guarda en tu dispositivo, qué permisos pide y qué servicios externos se consultan cuando hay internet.</p>
      </div>
      <div class="callout">
        ${ctx.I.shield}
        <p><b>Resumen:</b> los viajes, favoritos, ajustes y respaldos quedan en tu teléfono o en tu PC. El sitio no usa cookies de publicidad y sus analíticas son sin cookies.</p>
      </div>
      <section data-reveal>
        <div class="grid grid--2">
          <article class="card">
            <span class="card-tag">En el teléfono</span>
            <h3>Qué guarda el APK</h3>
            <ul>
              <li>Viajes grabados con track GPS, batería, velocidad y resumen, en el almacenamiento interno de la app.</li>
              <li>Ajustes, tema, idioma, favoritos, mantenimiento, seguridad y estado de las pruebas de campo.</li>
              <li>Zonas de mapa offline guardadas (tiles, grafo y lugares) y configuración de sincronización con la PC.</li>
              <li>Las tramas Bluetooth se procesan en memoria y se pueden exportar a CSV solo si vos lo pedís.</li>
            </ul>
          </article>
          <article class="card">
            <span class="card-tag">Permisos</span>
            <h3>Para qué pide cada permiso</h3>
            <ul>
              <li><strong>Ubicación:</strong> grabar el recorrido, calcular rutas desde tu posición y mostrar el mapa.</li>
              <li><strong>Bluetooth / dispositivos cercanos:</strong> leer la telemetría del EROBOT y mantener la vigilancia al estacionar.</li>
              <li><strong>Notificaciones:</strong> mostrar el servicio de viaje en primer plano, avisos de giro, desvío y alertas.</li>
              <li><strong>Batería sin restricciones:</strong> opcional, para que Android no corte el viaje en segundo plano.</li>
              <li><strong>Cámara:</strong> solo si usás una función que lea un código QR; no se sube ninguna foto.</li>
            </ul>
          </article>
          <article class="card">
            <span class="card-tag">Servicios online</span>
            <h3>Qué se consulta cuando hay internet</h3>
            <ul>
              <li><strong>OpenFreeMap y OpenStreetMap:</strong> mapa base online; los datos de mapas son © OpenStreetMap contributors (ODbL).</li>
              <li><strong>BRouter:</strong> trazado de rutas online y elevación aproximada.</li>
              <li><strong>OSRM:</strong> matriz de distancias para ordenar paradas.</li>
              <li><strong>Photon:</strong> búsqueda de direcciones y geocodificación inversa.</li>
              <li><strong>Open-Meteo:</strong> clima actual o pronóstico por hora para la salida.</li>
              <li><strong>Overpass:</strong> solo al guardar una zona de mapa offline.</li>
              <li><strong>GitHub:</strong> actualizaciones opcionales y reportes de Issues.</li>
            </ul>
          </article>
          <article class="card">
            <span class="card-tag">Sitio web</span>
            <h3>Qué mide la web pública</h3>
            <ul>
              <li><strong>GoatCounter:</strong> visitas y clics en eventos (descarga de APK, GitHub, docs), sin cookies ni datos personales.</li>
              <li><strong>Contador de descargas:</strong> consulta la API pública de GitHub Releases desde tu navegador con caché de 10 minutos.</li>
              <li><strong>GitHub Pages:</strong> aloja el sitio y puede registrar registros de servidor estándar según su propia política.</li>
              <li>La versión web y el panel guardan datos solo en el navegador (IndexedDB); no los envían a ningún servidor. El Modo PC usa la red local del hogar y no sale a internet.</li>
            </ul>
          </article>
        </div>
      </section>
      <section data-reveal>
        <div class="split">
          <div class="split__copy">
            <span class="kicker">Control y borrado</span>
            <h2>Vos decidís qué se guarda</h2>
            <p>Podés borrar viajes y zonas offline desde la app, limpiar los datos de la app en Android o borrar los datos locales del navegador. Los respaldos JSON, GPX y CSV se generan solo cuando los exportás y quedan donde vos los guardes.</p>
            <p>El diagnóstico copiable no incluye tokens ni ubicación exacta. El token de sincronización con la PC se guarda en el teléfono y se excluye de los respaldos.</p>
            <p>Las donaciones se hacen por fuera de la app, copiando un alias o una dirección y transfiriendo desde tu billetera. XT5 Control no procesa pagos ni ve tus datos financieros.</p>
          </div>
          <div class="split__media">
            <div class="panel">
              <h3>Contacto y reclamos</h3>
              <p class="muted">Para consultas de privacidad o para pedir que se corrija información del proyecto, escribí por GitHub Issues.</p>
              <div class="actions">
                <a class="btn btn--small" href="${ctx.rel('issues')}" target="_blank" rel="noopener">Abrir GitHub Issues</a>
                <a class="btn btn--small btn--ghost" href="${ctx.repo}" target="_blank" rel="noopener" data-track="github">Ver código fuente</a>
              </div>
            </div>
          </div>
        </div>
      </section>
      <p class="fine">Última actualización: ${ctx.UPDATED}. XT5 Control es un proyecto independiente sin afiliación con Vortex ni MAXWHEEL.</p>
    `;
  },
};
