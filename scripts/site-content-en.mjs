import { renderDonationsPage } from './site-donations.mjs';
import { renderChangelogPage } from './site-changelog.mjs';
import { cockpitDemo, erobotDemo } from './site-widgets.mjs';

function downloadBlock(ctx) {
  const v = ctx.VERSION;
  const apkUrl = `https://github.com/sansebatech/xt5-control/releases/download/v${v}/xt5-control-${v}.apk`;
  const fmt = (n) => n.toLocaleString('en-US');
  return `
        <div class="download-grid">
          <article class="download-card" id="android">
            <span class="kicker">Android · v${v}</span>
            <h3>APK for Android 8 or newer</h3>
            <p>The complete phone app: real battery over Bluetooth, screen-off trips, routes and offline maps, voice, vibration and automatic rerouting if you go off course. It ships without embedded maps: you pick your own area on the map and save it on the phone for offline use.</p>
            <p>The same APK includes <strong>PC mode</strong>: the phone runs a local Wi‑Fi server so you can use the app from the computer browser, on a larger screen, with nothing to install on Windows.</p>
            <div class="actions">
              <a class="btn btn--primary" href="${apkUrl}" data-track="descarga-apk">${ctx.I.download}Download APK v${v}</a>
              <a class="btn" href="${ctx.rel('docs')}#modo-pc" data-nav>How to use PC mode</a>
            </div>
            <div class="download-meta">
              <span>${fmt(ctx.APK_SIZE)} bytes</span>
              <span>versionCode ${ctx.VERSION_CODE}</span>
              <span>Android 8+</span>
            </div>
            <p class="download-count" data-download-count="apk" hidden></p>
            <p class="fine">SHA-256: <code>${ctx.APK_SHA}</code></p>
            <p class="fine">If the browser blocks the download, open <a href="https://github.com/sansebatech/xt5-control/releases" target="_blank" rel="noopener">GitHub Releases</a>. When installing, allow “install unknown apps” for the browser or file manager. The app asks for location, Bluetooth and notifications; you can deny Bluetooth and still use it to plan routes.</p>
          </article>
          <div class="download-card" id="pc">
            <span class="kicker">PC · included in the APK</span>
            <h3>Your phone as a local server for the PC</h3>
            <p><strong>PC mode:</strong> enable it in Settings → Experimental or open the <strong>PC</strong> tab and the phone starts a local Wi‑Fi server. On the PC (Windows, Linux or macOS) open the address shown on the phone with Chrome, Edge or Firefox; if you open only the IP, the page asks for the verification code.</p>
            <ul class="docs-steps">
              <li><b>Same Wi‑Fi:</b> phone and PC on the same network (or the phone hotspot).</li>
              <li><b>Bigger screen:</b> live XT5 status, recorded trips with an interactive map and a planner to pick A, B, C… by search, click or coordinates.</li>
              <li><b>Nothing to install:</b> just the computer browser; it runs in the APK with a fixed notification to stay active with the screen off and stops from the phone or the notification.</li>
            </ul>
            <div class="actions">
              <a class="btn btn--primary" href="${ctx.rel('docs')}#modo-pc" data-nav>PC mode guide</a>
              <a class="btn" href="${ctx.rel('features')}" data-nav>View features</a>
            </div>
            <p class="fine">Experimental PC mode: it uses the local network and an access code. Do not expose it to the internet and stop it when done on untrusted networks.</p>
          </div>
        </div>
  `;
}

function donateBlock(ctx) {
  return `
        <div class="split">
          <div class="split__copy">
            <span class="kicker">Optional donations</span>
            <h2>Free, with no accounts or subscriptions</h2>
            <p>XT5 Control is maintained through voluntary donations. If it helps you, copy an alias or address and transfer from your wallet or exchange. There are no payment links and no in-app charges.</p>
            <p class="fine">This is an independent project, not affiliated with Vortex or MAXWHEEL. Brands belong to their owners.</p>
          </div>
          <div class="donate-list" id="donar">
            <div class="alias-item">
              <span class="alias-info"><b>Mercado Pago</b><small>Alias</small></span>
              <code class="alias-value">ignasanse</code>
              <button class="alias-copy" type="button" data-copy-alias="ignasanse" data-label="Copy alias" data-copied="Copied ✓">Copy alias</button>
            </div>
            <div class="alias-item">
              <span class="alias-info"><b>AstroPay</b><small>User and alias</small></span>
              <code class="alias-value">isanseba</code>
              <button class="alias-copy" type="button" data-copy-alias="isanseba" data-label="Copy alias" data-copied="Copied ✓">Copy alias</button>
            </div>
            <div class="alias-item">
              <span class="alias-info"><b>USDT</b><small>Ethereum (ERC20), Polygon (MATIC) and BEP20</small></span>
              <code class="alias-value is-address">0xc79c74c256EE2d1EaEF928864e9Bb9e6fA8A2C80</code>
              <button class="alias-copy" type="button" data-copy-alias="0xc79c74c256EE2d1EaEF928864e9Bb9e6fA8A2C80" data-label="Copy address" data-copied="Address copied ✓">Copy address</button>
            </div>
          </div>
        </div>
  `;
}

const FLOW_SVG = `
<svg viewBox="0 0 520 250" role="img" aria-label="Data flow: the scooter sends telemetry over Bluetooth to the phone, the app combines it with GPS and weather, and trips move to the PC panel">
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
    <text class="flow-sub" x="61" y="83" text-anchor="middle">read-only BLE</text>
  </g>
  <g class="flow-node">
    <rect x="176" y="34" width="144" height="74" rx="10"/>
    <text class="flow-label" x="248" y="60" text-anchor="middle">Android app</text>
    <text class="flow-sub" x="248" y="76" text-anchor="middle">model · GPS · weather</text>
    <text class="flow-sub" x="248" y="90" text-anchor="middle">offline map · voice</text>
  </g>
  <g class="flow-node">
    <rect x="382" y="38" width="128" height="66" rx="10"/>
    <text class="flow-label" x="446" y="63" text-anchor="middle">Trip and summary</text>
    <text class="flow-sub" x="446" y="79" text-anchor="middle">track · battery · Wh/km</text>
    <text class="flow-sub" x="446" y="92" text-anchor="middle">GPX · CSV · backup</text>
  </g>
  <g class="flow-node">
    <rect x="176" y="146" width="144" height="62" rx="10"/>
    <text class="flow-label" x="248" y="171" text-anchor="middle">Route and detours</text>
    <text class="flow-sub" x="248" y="186" text-anchor="middle">offline A* on saved area</text>
    <text class="flow-sub" x="248" y="199" text-anchor="middle">vibrates · speaks · reroutes</text>
  </g>
  <g class="flow-node flow-node--accent">
    <rect x="382" y="146" width="128" height="62" rx="10"/>
    <text class="flow-label" x="446" y="171" text-anchor="middle">PC mode</text>
    <text class="flow-sub" x="446" y="186" text-anchor="middle">same Wi‑Fi · browser</text>
    <text class="flow-sub" x="446" y="199" text-anchor="middle">status · trips · map</text>
  </g>
</svg>`;

const SCOOTER_SVG = `
<svg viewBox="0 0 420 220" role="img" aria-label="Side illustration of an electric scooter with two motors, wide tires and a battery in the deck">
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
    tab: 'Garage',
    title: 'Real battery and status, nothing guessed',
    text: 'The app connects to the EROBOT module over Bluetooth LE and shows what the XT5 is transmitting: battery, 48 V pack voltage, odometer, lights, lock, traction, brake, mode, limiter, zero start / kick start, cruise control and units. If the link drops, it looks for the scooter again on its own while the connection is still wanted.',
    bullets: ['Read-only: the XT5 receives no commands from the app', 'Limiter, zero start/kick start, cruise and units shown and highlighted when active', 'Automatic reconnection with growing delays on Android and on the web', 'M/Brake+M shortcut table in Settings → Scooter (discovered by testing the XT5, no official docs)'],
    media: `<figure class="frame-shot frame-shot--phone"><img src="${'{ASSET}'}capturas/en/garaje-real.png" width="300" height="650" loading="lazy" alt="XT5 Control garage with real battery and XT5 states"><figcaption>Garage connected to a real EROBOT, with limiter, zero start, cruise and units.</figcaption></figure>`,
  },
  {
    id: 'libre',
    icon: 'clock',
    tab: 'Free trip',
    title: 'Ride without a route: it still records',
    text: 'You do not need to plan a route to record a ride. In the Garage tap “Free trip” and the phone starts recording GPS, distance, speed and XT5 battery with the screen off, just like a planned trip.',
    bullets: ['No start or destination: great for spontaneous rides or trying the app', 'Records GPS and real battery with the screen off', 'When you finish you get the summary, real consumption and GPX/CSV export', 'You can also view the trip in PC mode from the computer browser'],
    media: `<figure class="frame-shot frame-shot--phone"><img src="${'{ASSET}'}capturas/en/garaje-real.png" width="300" height="650" loading="lazy" alt="XT5 Control garage with the Free trip button"><figcaption>The Free trip button lives in the Garage, no route needed.</figcaption></figure>`,
  },
  {
    id: 'ruta',
    icon: 'route',
    tab: 'Route and weather',
    title: 'Routes built around XT5 consumption',
    text: 'The planner uses a physical model of the XT5 Dual Pro: scooter mass, rider and cargo weight, efficiency, aerodynamics, rolling resistance, smoothed slopes, traffic lights, crossings and surface. It estimates time, arrival battery, minimum reserve and charging time if energy is short. Choose balanced, fast, safe or range priority, with up to four alternatives. Search prioritizes your current location (for example “lavalle 350” shows the one in your city first) and the Map tab lets you search places and use them directly as the destination.',
    bullets: ['Hourly forecast at the departure time you choose, up to 7 days ahead', 'Rain penalty on consumption, efficiency and speed', 'Warnings for rain, low reserve, slopes, stairs, rough surface and avenues', 'Multiple stops with order optimization and return to start'],
    media: `<figure class="frame-shot frame-shot--wide"><img src="${'{ASSET}'}capturas/en/planificacion.png" width="600" height="400" loading="lazy" alt="XT5 Control route planner"><figcaption>Planner with physical model, hourly weather and alternatives.</figcaption></figure>`,
  },
  {
    id: 'viaje',
    icon: 'map',
    tab: 'Trip and detours',
    title: 'Screen-off recording and automatic rerouting',
    text: 'A foreground service keeps reading GPS and battery while the phone stays in your bag. If you move more than 28 meters away from the route for 3 seconds while moving, it vibrates, says “You are off route, recalculating” and reroutes with the native A* engine on the saved offline map, respecting one-way streets and remaining stops.',
    bullets: ['Voice and vibration cues for every turn, with street names', 'ETA per stop from recent speed and real arrival times recorded', 'Observed consumption per leg between stops in the trip summary', 'GPX and CSV export, plus shareable trip text'],
    media: `<figure class="frame-shot frame-shot--wide"><img src="${'{ASSET}'}capturas/en/resumen-ejemplo.png" width="300" height="650" loading="lazy" alt="Trip summary with map, stats and real consumption"><figcaption>Example summary with real consumption and plan comparison.</figcaption></figure>`,
  },
  {
    id: 'mapas',
    icon: 'map',
    tab: 'Offline maps',
    title: 'No embedded maps: you choose what to save',
    text: 'The base APK weighs about 10.4 MB and ships without embedded maps. In Settings → Maps you draw an area directly on the map, like in Google Maps: frame the zone, name it and the app downloads tiles, streets and places for offline search, routing and rerouting.',
    bullets: ['Area up to 1200 tiles and about 1200 km² with adaptive zooms', 'Save several areas and choose which one is active', 'Airplane mode: map, search, planning and rerouting work without a SIM', 'Map data © OpenStreetMap contributors (ODbL)'],
    media: `<figure class="frame-shot frame-shot--phone"><img src="${'{ASSET}'}capturas/en/ajustes.png" width="300" height="650" loading="lazy" alt="XT5 Control settings tabs"><figcaption>Settings tabs: General, Scooter, Maps, Data, Experimental and Project.</figcaption></figure>`,
  },
  {
    id: 'consumo',
    icon: 'battery',
    tab: 'Real consumption',
    title: 'How much it really uses and how the battery is doing',
    text: 'Every trip with real battery data records its Wh/km consumption. The app computes a distance-weighted average, the equivalent range from 648 usable Wh and a conservative pack health estimate from voltage sag under load. Each leg between stops is stored with its own consumption.',
    bullets: ['Latest trips with kilometers, Wh/km and battery drop', 'Field tests with a validation checklist and CSV export', 'Odometer maintenance reminders for tires and brakes', 'JSON backup and diagnostic report without tokens or exact location'],
    media: `<figure class="frame-shot frame-shot--phone"><img src="${'{ASSET}'}capturas/en/resumen-ejemplo.png" width="300" height="650" loading="lazy" alt="Trip summary with real Wh/km consumption"><figcaption>Real consumption and leg progress.</figcaption></figure>`,
  },
  {
    id: 'panel',
    icon: 'panel',
    tab: 'PC mode',
    title: 'The PC as a bigger screen, served by your phone',
    text: 'PC mode is built into the APK: the phone runs a local Wi‑Fi server and the computer opens it in Chrome, Edge or Firefox with nothing to install. The panel is split into tabs (Status, Trips, Plan and Planned) to see live XT5 status, recorded trips with an interactive map and a planner to build trips by marking A, B, C… points that are saved on the phone.',
    bullets: ['PC mode included: the phone serves the interface to the PC on the same Wi‑Fi, no install on the PC', 'Live status, recorded trips with map and planner with search, click, drag and coordinates', 'Light/dark theme, Spanish/English switch, trip search and totals, and planned trip editing', 'Fixed notification to stay active with the screen off; stop from the phone or the notification'],
    media: `<figure class="frame-shot frame-shot--wide"><img src="${'{ASSET}'}capturas/en/pc-panel.png" width="1280" height="800" loading="lazy" alt="XT5 Control PC mode with live status, map and trips"><figcaption>Tabbed PC mode: live status, trips with interactive map, planner and planned trips.</figcaption></figure>`,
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
      <div class="feature-tabs" role="tablist" aria-label="Main features">
        ${tabs.map((t) => t.tabHtml).join('\n        ')}
      </div>
      ${tabs.map((t) => t.panelHtml).join('\n      ')}
  `;
}

function gallery(ctx) {
  const shots = [
    { src: 'capturas/en/garaje-real.png', title: 'Connected garage', caption: 'Real battery, active states and estimated range.', wide: false },
    { src: 'capturas/en/mapa.png', title: 'Free map', caption: 'Full-screen map to find your way and look around.', wide: false },
    { src: 'capturas/en/atajos.png', title: 'Shortcuts and weight', caption: 'M/Brake+M button pad and weight/luggage in Settings → Scooter.', wide: false },
    { src: 'capturas/en/ajustes.png', title: 'Tabbed settings', caption: 'General, Scooter, Maps, Data, Experimental and Project.', wide: false },
    { src: 'capturas/en/pc-panel.png', title: 'PC mode · Trips', caption: 'Trips tab with search, interactive map detail and GPX, CSV or JSON downloads.', wide: true },
    { src: 'capturas/en/pc-planificar.png', title: 'PC mode · Plan', caption: 'Plan tab to pick origin, destination and A, B, C… stops on the map and open them on the phone.', wide: true },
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

export const EN = {
  home(ctx) {
    return `
      <section class="hero">
        <div>
          <span class="kicker">Open source app for Vortex XT5 Dual Pro</span>
          <h1>Your XT5, with real battery data and routes that work without internet.</h1>
          <p class="lead">XT5 Control reads your scooter battery and status over Bluetooth, records every ride with the screen off, estimates whether you can arrive with the charge you have, and reroutes if you go off course. It uses maps stored on the phone and needs no accounts or own servers.</p>
          <div class="actions">
            <a class="btn btn--primary" href="${ctx.rel('downloads')}#android" data-nav>${ctx.I.download}Download APK for Android</a>
            <a class="btn" href="${ctx.rel('docs')}#modo-pc" data-nav>Discover PC mode</a>
            <a class="btn btn--ghost" href="${ctx.rel('features')}" data-nav>See features</a>
          </div>
          <ul class="hero-facts">
            <li><b>Android 8+</b> · lightweight APK</li>
            <li><b>No embedded maps</b> · pick your own area</li>
            <li><b>PC mode</b> · the PC from your phone</li>
            <li><b>MIT</b> · open source</li>
          </ul>
        </div>
        <div class="hero-stage" aria-label="App garage view">
          <div class="hero-stage__grid">
            <div class="hero-phone">
              <img src="${ctx.asset('capturas/en/garaje-dark.png')}" data-img-dark="${ctx.asset('capturas/en/garaje-dark.png')}" data-img-light="${ctx.asset('capturas/en/garaje-light.png')}" width="250" height="556" fetchpriority="high" alt="XT5 Control garage in demo mode with 87% battery and 52.9 V">
            </div>
            <div class="hero-readouts">
              <div class="readout readout--accent"><span>Real battery</span><b>87%</b><small>EROBOT BLE reading</small></div>
              <div class="readout"><span>Pack voltage</span><b>52.9 V</b><small>48 V nominal</small></div>
              <div class="readout"><span>Trip</span><b>Screen off</b><small>GPS and battery in the background</small></div>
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
          <div class="hero-stage__foot"><span>Real capture of the app in demo mode. The capture follows the site theme.</span><span>v${ctx.VERSION}</span></div>
        </div>
      </section>

            <section data-reveal>
        <div class="free-ride-band">
          <div class="free-ride-band__icon" aria-hidden="true">${ctx.I.clock}</div>
          <div class="free-ride-band__copy">
            <span class="kicker">No route, no hassle</span>
            <h2>Riding without planning? Tap “Free trip” and it records anyway</h2>
            <p>No start or destination needed: in the Garage tap “Free trip” and the phone records GPS, distance, speed and XT5 battery with the screen off. When you finish you see the summary, real consumption and can export GPX or CSV.</p>
          </div>
          <div class="actions">
            <a class="btn btn--primary" href="${ctx.rel('downloads')}#android" data-nav>${ctx.I.download}Try the APK</a>
            <a class="btn btn--ghost" href="${ctx.rel('features')}" data-nav>View features</a>
          </div>
        </div>
      </section>

<section data-reveal>
        <div class="section-head">
          <div>
            <span class="kicker">Why it exists</span>
            <h2>It started with an XT5 that no app would recognize.</h2>
          </div>
          <a class="btn btn--small btn--ghost" href="${ctx.rel('story')}" data-nav>Read the full story</a>
        </div>
        <div class="split">
          <div class="split__copy">
            <p>The XT5 Dual Pro was loved from day one. The plan was simple: connect it to the phone with some app to see battery and status, but several apps were downloaded and none recognized it. The phone showed a Bluetooth device named EROBOT.</p>
            <p>That is where the research started: sellers do not mention the scooter has Bluetooth, and the module only sent data without accepting commands to change mode, lights or anything else. Then came capturing those frames, interpreting each case and building a custom app.</p>
            <p>Since Google Maps is not a good fit for an electric scooter, XT5 Control grew to plan and record trips, estimate whether the battery is enough, use offline maps and estimate the scooter health. It is an independent project under the MIT license with no accounts or backend.</p>
          </div>
          <div class="split__media">
            <div class="flow-diagram">${FLOW_SVG}</div>
          </div>
        </div>
      </section>

      <section data-reveal>
        <div class="section-head">
          <div>
            <span class="kicker">What it does</span>
            <h2>Six parts working together</h2>
          </div>
          <a class="btn btn--small btn--ghost" href="${ctx.rel('features')}" data-nav>See all features</a>
        </div>
        ${featureTabs(ctx)}
      </section>

      <section data-reveal>
        <div class="section-head">
          <div>
            <span class="kicker">Real captures</span>
            <h2>This is how the app looks on the phone and on the PC</h2>
          </div>
          <p>Real captures of the phone app and PC mode on the computer.</p>
        </div>
        <div class="gallery">
        ${gallery(ctx)}
        </div>
      </section>

      <section data-reveal>
        <div class="split">
          <div class="split__media">
            ${cockpitDemo('en')}
          </div>
          <div class="split__copy">
            <span class="kicker">Interactive demo</span>
            <h2>Move the controls and see how far you can go</h2>
            <p>The cockpit uses the same physics model as the app: XT5 mass, usable battery, air drag, rolling resistance and efficiency. Try changing battery, weight, speed or turning on rain and watch consumption and range change.</p>
            <p class="fine">It estimates flat asphalt with no wind and no traffic lights. The app adds slopes, traffic lights, road surface and the real weather at departure time.</p>
            <ul class="feature-list">
              <li>${ctx.I.map}<span><b>Offline map without catalogs:</b> on first launch the tutorial asks if you want to save a map and takes you to pick the area on the map.</span></li>
              <li>${ctx.I.cloud}<span><b>New in v${ctx.VERSION}:</b> the Trip tab adds the saved-trips list and an enlarged interactive map (zoom, drag and My location) for the active trip and every saved trip; Recorded and Plan can be shown together or separately; “View consumption” expands real and estimated details; new “Trip data” card and smoother battery/voltage readings.</span></li>
              <li>${ctx.I.gauge}<span><b>Automatic EROBOT reconnection:</b> if Bluetooth drops, it searches for the scooter again with growing delays and shows “Reconnecting”.</span></li>
              <li>${ctx.I.battery}<span><b>Observed consumption per leg:</b> the summary stores battery, distance and Wh/km between stops, and Battery health lists recent trips.</span></li>
            </ul>
            <div class="actions"><a class="btn btn--small" href="${ctx.rel('downloads')}" data-nav>See downloads and previous versions</a></div>
          </div>
        </div>
      </section>

      <section data-reveal>
        <div class="grid grid--3">
          <article class="card">
            <span class="card-tag">No accounts</span>
            <h3>Your data stays on your phone</h3>
            <p>There is no sign-up and no own server. Trips, favorites and settings live on the device and in the backups you export yourself.</p>
          </article>
          <article class="card">
            <span class="card-tag">Tested on the street</span>
            <h3>A real OPPO A53s and a real XT5</h3>
            <p>Bluetooth frames were captured from the scooter, along with lock state, modes and voltage drop. Whatever still needs testing is listed as pending.</p>
          </article>
          <article class="card">
            <span class="card-tag">Community</span>
            <h3>Open source and simple reports</h3>
            <p>MIT license on GitHub. Report a bug or suggestion from Settings → Diagnostics and support or with the GitHub issue forms.</p>
          </article>
        </div>
      </section>

      
      <section data-reveal>
        <div class="brand-band">
          <img class="brand-emblem" src="${ctx.asset('assets/emblema.png')}" width="320" height="320" alt="XT5 Control emblem" loading="lazy" />
          <div class="brand-band__copy">
            <span class="kicker">Brand</span>
            <h2>XT5 Control</h2>
            <p>An independent open source project for the Vortex XT5 Dual Pro: scooter, speedometer and location in one emblem.</p>
            <p class="fine">The app icon and brand emblem are original; XT5 Control is not affiliated with Vortex or MAXWHEEL.</p>
          </div>
        </div>
      </section>

      <section data-reveal>
        <div class="cta-band">
          <div>
            <h2>Try it with your XT5</h2>
            <p>Download the APK, save your area in Offline maps and head out with the phone in your bag. On the PC open PC mode from the browser to see live status, trips and plan new routes on a bigger screen, with nothing to install.</p>
          </div>
          <div class="actions">
            <a class="btn btn--primary" href="${ctx.rel('downloads')}#android" data-nav>${ctx.I.download}Download APK</a>
            <a class="btn" href="${ctx.rel('features')}" data-nav>View features</a>
            <a class="btn btn--ghost" href="${ctx.rel('changelog')}" data-nav>View changelog</a>
            <a class="btn" href="${ctx.rel('donations')}" data-nav>${ctx.I.heart}Support the project</a>
          </div>
        </div>
      </section>
    `;
  },

  features(ctx) {
    return `
      <div class="page-head">
        <span class="kicker">Features</span>
        <h1>Everything XT5 Control does, explained plainly</h1>
        <p class="lead">The app is built for one scooter: the Vortex XT5 Dual Pro with the EROBOT module. Every feature comes from a real need when heading out and coming back with useful data.</p>
      </div>

      <section data-reveal>
        <div class="split">
          <div class="split__copy">
            <span class="kicker">01 · Garage and telemetry</span>
            <h2>Real battery over Bluetooth LE</h2>
            <p>The Garage shows battery percentage, pack voltage, estimated range, total odometer, mode, configured limit, lights, lock, traction and brake. The values come from the EROBOT module frames, not from an estimate.</p>
            <p>XT5 sellers do not advertise Bluetooth; on the tested unit the EROBOT module is present and transmits these readings in read-only mode.</p>
            <p>If the link drops, the app searches for the EROBOT again on its own with growing delays. You can still use it without Bluetooth to plan routes, or try the demo with valid frames.</p>
            <ul class="feature-list">
              <li>${ctx.I.check}<span>Read-only: the XT5 does not accept commands from the app</span></li>
              <li>${ctx.I.check}<span>Automatic reconnection on Android and on the web (Web Bluetooth)</span></li>
              <li>${ctx.I.check}<span>Mapping confirmed live: modes, lock, lights, brake, front motor and odometer</span></li>
            </ul>
          </div>
          <div class="split__media">
            <figure class="frame-shot frame-shot--phone"><img src="${ctx.asset('capturas/en/garaje-real.png')}" width="300" height="650" loading="lazy" alt="Garage with 99% real XT5 battery"><figcaption>Garage connected to a real XT5.</figcaption></figure>
          </div>
        </div>
      </section>

      <section data-reveal>
        <div class="split split--reverse">
          <div class="split__copy">
            <span class="kicker">02 · Route, weather and range</span>
            <h2>A physical model tuned to the XT5</h2>
            <p>The calculation uses scooter mass (32 kg) plus your weight and cargo, motor efficiency, air drag, rolling resistance, smoothed terrain slopes, traffic light and crossing waits, and road surface. Compare up to four alternatives with different priorities.</p>
            <p>Weather is requested for the departure time you choose. Leaving now uses current conditions; scheduling up to 7 days ahead picks the closest hourly forecast. Rain increases rolling resistance by up to 22%, cuts efficiency by up to 8% and lowers speed by up to 7%, depending on intensity.</p>
            <ul class="feature-list">
              <li>${ctx.I.cloud}<span>Hourly forecast, rain probability and a warning when water is expected</span></li>
              <li>${ctx.I.route}<span>Balanced, fast, safe and range alternatives</span></li>
              <li>${ctx.I.battery}<span>Configurable minimum reserve, battery alerts and estimated charge time</span></li>
              <li>${ctx.I.check}<span>Multiple stops with order optimization and return to start</span></li>
            </ul>
          </div>
          <div class="split__media">
            <figure class="frame-shot frame-shot--wide"><img src="${ctx.asset('capturas/en/planificacion.png')}" width="1280" height="800" loading="lazy" alt="XT5 Control route planner"><figcaption>Planner with physical model, hourly weather and alternatives.</figcaption></figure>
          </div>
        </div>
      </section>

      <section data-reveal>
        <div class="split">
          <div class="split__copy">
            <span class="kicker">03 · Trip and rerouting</span>
            <h2>Records with the screen off and reroutes on its own</h2>
            <p>Tapping “Start trip” launches a foreground service that records GPS, speed, battery and voltage. The phone can stay in your bag: turn cues come through voice and vibration, and the fixed notification shows remaining distance and time.</p>
            <p>If you move more than 28 meters away for 3 seconds while moving, the app confirms the detour, vibrates, speaks and reroutes with offline A* on your saved area. It updates the map, stops, ETA and turn cues.</p>
            <ul class="feature-list">
              <li>${ctx.I.check}<span>ETA per stop from recent speed and real pass times</span></li>
              <li>${ctx.I.check}<span>Native rerouting inside the service, independent of the screen</span></li>
              <li>${ctx.I.check}<span>Summary with real map (recorded and planned routes, toggleable), speed and battery chart, plan vs. actual and consumption</span></li>
              <li>${ctx.I.check}<span>GPX and CSV export, plus shareable trip text</span></li>
            </ul>
          </div>
          <div class="split__media">
            <figure class="frame-shot frame-shot--phone"><img src="${ctx.asset('capturas/en/resumen-ejemplo.png')}" width="480" height="1067" loading="lazy" alt="Trip summary with map, real consumption and plan comparison"><figcaption>Example summary with real consumption and plan comparison.</figcaption></figure>
          </div>
        </div>
      </section>

      <section data-reveal>
        <div class="split split--reverse">
          <div class="split__copy">
            <span class="kicker">04 · Offline map</span>
            <h2>Your area on the map, saved for offline use</h2>
            <p>The APK ships no maps. In Settings → Maps tap “Choose area on map”: move the map, frame the zone where you ride (with search and your location) and the app downloads streets, places and tiles to your phone. You can save several areas and choose which one is active.</p>
            <p>Each saved area includes OSM tiles, a street graph and places. Offline routing does not depend on tiles: it works in airplane mode as long as the area is inside the saved coverage.</p>
            <ul class="feature-list">
              <li>${ctx.I.check}<span>Up to 1200 tiles and 0.12 square degrees (about 1200 km²) with adaptive zooms</span></li>
              <li>${ctx.I.check}<span>Tiles served to MapLibre through a local protocol from the phone</span></li>
              <li>${ctx.I.check}<span>Search, plan, ride and reroute without a SIM or Wi-Fi</span></li>
              <li>${ctx.I.check}<span>Map data © OpenStreetMap contributors (ODbL)</span></li>
            </ul>
          </div>
          <div class="split__media">
            <figure class="frame-shot frame-shot--phone"><img src="${ctx.asset('capturas/en/mapa.png')}" width="480" height="1067" loading="lazy" alt="XT5 Control free map with location"><figcaption>Full-screen free map; the offline area is picked and saved in Settings → Maps.</figcaption></figure>
          </div>
        </div>
      </section>

      <section data-reveal>
        <div class="split">
          <div class="split__copy">
            <span class="kicker">05 · Consumption and battery</span>
            <h2>Real Wh/km, per trip and per leg</h2>
            <p>Every trip with real battery data records its observed consumption. The trip summary stores each leg between stops with distance, start and end battery, percentage drop and Wh/km. Battery health shows the weighted average, equivalent range and latest trips with their consumption.</p>
            <p>Pack health is a conservative estimate from voltage sag under load, not a capacity measurement. The app says so on screen and the documentation explains the criterion.</p>
            <ul class="feature-list">
              <li>${ctx.I.battery}<span>Distance-weighted average consumption and equivalent range from 648 usable Wh</span></li>
              <li>${ctx.I.check}<span>Field tests with a 6-item checklist and trips CSV export</span></li>
              <li>${ctx.I.check}<span>Odometer maintenance reminders: tires every 150 km and brakes every 300 km</span></li>
              <li>${ctx.I.check}<span>JSON backup, copyable diagnostic report and GitHub issue reports</span></li>
            </ul>
          </div>
          <div class="split__media">
            <figure class="frame-shot frame-shot--phone"><img src="${ctx.asset('capturas/en/ajustes.png')}" width="480" height="1067" loading="lazy" alt="App settings with battery reserve and battery health"><figcaption>Tabbed settings: reserve, battery health, maps and data.</figcaption></figure>
          </div>
        </div>
      </section>

      <section data-reveal>
        <div class="split split--reverse">
          <div class="split__copy">
            <span class="kicker">06 · PC mode</span>
            <h2>The PC as a bigger screen, served by your phone</h2>
            <p>The APK includes <strong>PC mode</strong>: the phone runs a local Wi‑Fi server and the computer opens it in Chrome, Edge or Firefox, with nothing to install on Windows. It is the way to see more information on a comfortable screen while the phone keeps recording and storing trips.</p>
            <p>From the PC you see live XT5 status, recorded trips with an interactive map, a planner to pick A, B, C… points by search, click, drag or coordinates and planned trips. What you plan is saved on the phone in the <strong>PC</strong> tab, ready to open in the planner and start.</p>
            <ul class="feature-list">
              <li>${ctx.I.check}<span>Local server with a verification code and fixed notification: stays active with the screen off</span></li>
              <li>${ctx.I.check}<span>Live status with highlighted chips: limiter, zero start, cruise, units, lights and lock</span></li>
              <li>${ctx.I.check}<span>Planned trips, “Repeat this trip” and GPX, CSV or JSON downloads</span></li>
              <li>${ctx.I.check}<span>No install on the PC; just the same Wi‑Fi and a browser</span></li>
            </ul>
            <div class="actions"><a class="btn btn--small" href="${ctx.rel('docs')}#modo-pc" data-nav>PC mode guide</a></div>
          </div>
          <div class="split__media">
            <figure class="frame-shot frame-shot--wide"><img src="${ctx.asset('capturas/en/pc-panel.png')}" width="1280" height="800" loading="lazy" alt="Tabbed PC mode with trips and interactive map"><figcaption>Tabbed PC mode: live status, trips with interactive map, planner and planned trips.</figcaption></figure>
          </div>
        </div>
      </section>

      <section data-reveal>
        <div class="section-head">
          <div>
            <span class="kicker">Specs and limits</span>
            <h2>What to know before trusting the estimate</h2>
          </div>
        </div>
        <div class="table-wrap">
          <table class="table">
            <thead><tr><th>Item</th><th>Value</th></tr></thead>
            <tbody>
              <tr><td>Scooter</td><td>Vortex XT5 Dual Pro: 2 × 800 W motors, 48 V 15 Ah battery (720 Wh), 32 kg, 11-inch tires, up to 50 km/h</td></tr>
              <tr><td>Model usable battery</td><td>720 Wh × 90% × estimated health × temperature factor</td></tr>
              <tr><td>Reference consumption</td><td>About 13.7 Wh/km at 25 km/h on flat asphalt, 20 °C and no wind; range drops to about 20 km at 50 km/h</td></tr>
              <tr><td>Weather</td><td>Open-Meteo current conditions or hourly forecast up to 7 days ahead; rain penalizes consumption and speed</td></tr>
              <tr><td>Limitations</td><td>BRouter is a cycling router and does not know local bans. Offline routing assumes flat terrain. Pack health is estimated. Parking watch is experimental.</td></tr>
              <tr><td>Tests</td><td>Automated TypeScript tests for the model, routing, telemetry and trips, plus Java tests for routing, watch logic and PC mode</td></tr>
            </tbody>
          </table>
        </div>
        <p class="small muted">The app does not replace your city regulations. In CABA, Law 6164 sets 25 km/h and 500 W as the maximum for electric scooters. Wear a helmet, use lights and ride at the right pace.</p>
      </section>

      <section data-reveal>
        <div class="cta-band">
          <div>
            <h2>Want to see how to use it?</h2>
            <p>The documentation covers installation, permissions, offline maps, field tests and building from source.</p>
          </div>
          <div class="actions">
            <a class="btn btn--primary" href="${ctx.rel('downloads')}#android" data-nav>${ctx.I.download}Download APK</a>
            <a class="btn" href="${ctx.rel('docs')}" data-nav>Open documentation</a>
          </div>
        </div>
      </section>
    `;
  },

  story(ctx) {
    return `
      <div class="page-head">
        <span class="kicker">Story</span>
        <h1>Why XT5 Control exists</h1>
        <p class="lead">The story started with a Vortex XT5 Dual Pro that was loved at first sight, and with the disappointment of downloading several apps to connect it and having none recognize it. It is not an official app or a Vortex product: it is an independent, open tool built around one specific scooter.</p>
      </div>

      <section data-reveal>
        <div class="split">
          <div class="split__copy">
            <span class="kicker">The beginning</span>
            <h2>No app would recognize the XT5</h2>
            <p>The scooter was a hit from the start. The plan was simple: connect it to the phone with some app to see battery and status. Several apps were downloaded and none recognized it.</p>
            <p>The phone showed a Bluetooth device named EROBOT. That is where the research started. The XT5 only sent signals and did not accept any command to change the scooter: not mode, not lights, nothing. Over time it was confirmed that the channel is read-only.</p>
            <p>Since Google Maps is not a good fit for an electric scooter, the next idea was to build a custom app to plan and record trips, know whether a route fits the available battery and estimate the real condition of the scooter. Offline maps, rerouting, voice and the rest came later.</p>
          </div>
          <div class="split__media">
            ${erobotDemo('en')}
          </div>
        </div>
      </section>

      <section data-reveal>
        <div class="split split--reverse">
          <div class="split__copy">
            <span class="kicker">The discovery</span>
            <h2>The Bluetooth nobody advertises</h2>
            <p>The XT5 Dual Pro spec sheet and sales listings talk about motors, battery, speed and range, but never mention Bluetooth or telemetry. Even so, the phone detected it as EROBOT and the module transmitted frames over Bluetooth LE.</p>
            <p>Everything grew from there: capturing frames, understanding each byte and confirming the channel is read-only. XT5 Control does not change the scooter, it only reads what the XT5 is already broadcasting.</p>
          </div>
          <div class="split__media">
            <div class="callout">${ctx.I.info}<p><b>In short:</b> the tested XT5 has Bluetooth even though it is not advertised. The module is called EROBOT and exposes BLE notifications with battery, voltage, odometer, modes and status.</p></div>
          </div>
        </div>
      </section>

      <section data-reveal>
        <div class="split">
          <div class="split__copy">
            <span class="kicker">What we built</span>
            <h2>From Bluetooth frames to the full trip</h2>
            <p>With the device identified, the next step was reading what the scooter sent: capturing EROBOT module frames and understanding each byte. Battery, voltage, odometer, modes, lights, brake, traction and lock bit were confirmed live. It was also confirmed that the XT5 ignores write commands, so the app can only read.</p>
            <p>Then came the XT5 physical model, calibrated from the datasheet and real rides. On top of it sit the planner for custom trips, offline maps for an area picked on the map, the screen-off trip service, voice, automatic A* rerouting, consumption and battery health tracking, the experimental parking watch and the PC panel.</p>
            <p>Version ${ctx.VERSION} fixes the alarm siren so tapping “Silence” or turning it off also stops the repeating vibration on Android 12+ (tested on OPPO/ColorOS).</p>
          </div>
          <div class="split__media">
            <div class="flow-diagram">${FLOW_SVG}</div>
          </div>
        </div>
      </section>

      <section data-reveal>
        <div class="section-head">
          <div>
            <span class="kicker">How it was tested</span>
            <h2>A real XT5 and an OPPO A53s</h2>
            <p>What is confirmed comes from tests with the scooter and the phone, not from assumptions.</p>
          </div>
        </div>
        <div class="grid grid--2">
          <article class="card">
            <span class="card-tag">Confirmed on the street</span>
            <h3>Telemetry and recording</h3>
            <ul>
              <li>BLE mapping checked against the XT5 screen: battery, odometer, modes and NFC lock.</li>
              <li>Free trip recorded with the screen off and synced to the PC.</li>
              <li>Foreground service, fixed notification, voice and vibration alerts.</li>
              <li>Custom map area downloaded from the map on the phone.</li>
              <li>Parking watch: disconnect alert and test button with banner and vibration.</li>
              <li>In the real alarm test there was no official alarm frame. A brief voltage drop (53.9 to 53.5 V) was recorded as a heuristic, which is why the feature is still experimental.</li>
            </ul>
          </article>
          <article class="card">
            <span class="card-tag">Pending and honest</span>
            <h3>What still needs validation</h3>
            <ul>
              <li>Physical off-route test on the street with the screen off (vibration, voice, notification, ETA and map).</li>
              <li>Large custom area of about 20 by 20 km with offline routing.</li>
              <li>Confirm the voltage drop with two or three quiet alarms and tune the threshold.</li>
              <li>Calibrate range with 10 to 20 real trips exported from Field tests.</li>
              <li>Validate PC mode on different PCs and browsers (Chrome, Edge and Firefox).</li>
            </ul>
          </article>
        </div>
      </section>

      <section data-reveal>
        <div class="split">
          <div class="split__copy">
            <span class="kicker">Independent and open</span>
            <h2>No affiliation, no backend, MIT license</h2>
            <p>XT5 Control is not affiliated with Vortex or MAXWHEEL. Brands belong to their owners. The app reads EROBOT telemetry in read-only mode and does not change scooter behavior.</p>
            <p>The code is published on <a href="${ctx.repo}" target="_blank" rel="noopener">GitHub</a> under the MIT license. There are no accounts or own servers: data stays on your phone and PC. The project is supported by voluntary donations by alias or address.</p>
            <div class="actions">
              <a class="btn btn--small" href="${ctx.repo}" target="_blank" rel="noopener" data-track="github">${ctx.I.github}View repository</a>
              <a class="btn btn--small btn--ghost" href="${ctx.rel('privacy')}" data-nav>Read about privacy</a>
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
            <span class="kicker">Physical button pad · discovered by testing</span>
            <h2>M button and Brake + M shortcuts</h2>
          </div>
        </div>
        <p class="lead">Useful combinations to control the XT5 from the button pad. We discovered them by testing a real XT5: they are not official Vortex or MAXWHEEL documentation, the manufacturer does not publish them and they may vary by scooter version. The app only reads status over Bluetooth: changes show up in Garage (limiter, zero start, cruise, lights, mode).</p>
        <div class="shortcut-grid">
          <article class="card">
            <h3>M button</h3>
            <table class="shortcut-table">
              <thead><tr><th>Presses</th><th>What it does</th></tr></thead>
              <tbody>
                <tr><td>Press and hold</td><td>Turns the scooter on / off</td></tr>
                <tr><td>1 press</td><td>Changes mode (Walk → Eco → D → S)</td></tr>
                <tr><td>2 presses</td><td>Toggles the front motor (dual traction)</td></tr>
                <tr><td>3 presses</td><td>Switches between km and miles</td></tr>
                <tr><td>4 presses</td><td>Toggles zero start (if off you must kick off with your foot to start)</td></tr>
                <tr><td>5 presses</td><td>Toggles cruise control</td></tr>
                <tr><td>6 presses</td><td>Switches between trip and odometer</td></tr>
                <tr><td>9 presses</td><td>Shows C0 on screen to pair an NFC tag</td></tr>
              </tbody>
            </table>
          </article>
          <article class="card">
            <h3>Brake + M</h3>
            <table class="shortcut-table">
              <thead><tr><th>Presses</th><th>What it does</th></tr></thead>
              <tbody>
                <tr><td>5 + brake</td><td>Toggles the 25 km/h limiter in S mode</td></tr>
                <tr class="is-danger"><td>8 + brake</td><td>Factory reset: also unpairs NFC tags. Do not use in tests.</td></tr>
                <tr><td>10 + brake</td><td>Resets / turns the limiter back on</td></tr>
                <tr><td>11 + brake</td><td>Same as 10 + brake</td></tr>
              </tbody>
            </table>
          </article>
        </div>
        <p class="lead"><strong>Be careful with 8 + brake:</strong> it is a factory reset and unpairs NFC tags. Try them with the scooter stationary and check in Garage whether Limiter, Zero start or Cruise change.</p>
      </section>

      <section data-reveal>
        <div class="section-head">
          <div>
            <span class="kicker">Version timeline</span>
            <h2>What has been published so far</h2>
          </div>
        </div>
        <ol class="timeline">
          <li><span>v1.0.0 · 2026-12-19</span><b>First Android version</b><p>EROBOT BLE telemetry, screen-off trips, offline maps, voice, favorites and backup.</p></li>
          <li><span>v1.1.0 · 2026-12-19</span><b>Automatic rerouting and downloadable offline maps</b><p>Native A* rerouting during trips, offline maps without embedded maps, open source and optional updates.</p></li>
          <li><span>v1.1.1 · 2026-12-19</span><b>Native desktop app and expandable map</b><p>A single C# .exe for Windows, map matching light or dark theme and an expand button.</p></li>
          <li><span>v1.1.2 · 2026-12-19</span><b>Light theme, location and USDT donations</b><p>Cleaner map, automatic location, “My location” button, contrast fixes and USDT as a donation option.</p></li>
          <li><span>v1.1.3 · 2026-12-19</span><b>Experimental watch and tutorial</b><p>Parking watch service, first-run tutorial, tabbed Settings and PC panel tutorial.</p></li>
          <li><span>v1.1.4 · 2026-12-19</span><b>Field tests and independent project notice</b><p>Field checklist with CSV export, visible independence notice and web panel as the recommended option.</p></li>
          <li><span>v1.1.5 · 2026-12-20</span><b>Hourly weather, reconnection and consumption per leg</b><p>Forecast at departure time with rain penalty, automatic EROBOT reconnection and Wh/km per leg in the summary.</p></li>
          <li><span>v1.1.7 · 2026-12-20</span><b>Parking mode, calibration and low power</b><p>Parking mode with high-accuracy GPS and return planning; range calibration from real trips and CSV; adaptive GPS/BLE low power; rename offline areas; export and import trips; reminders.</p></li>
          <li><span>v1.1.8 · 2026-12-20</span><b>New vector app icon</b><p>Electric scooter, speedometer arc and location pin designed in code: Android adaptive launcher icon, PWA, favicon, header and splash.</p></li>
          <li><span>v1.1.9 · 2026-12-20</span><b>Cleaner settings, what’s new on open and donations</b><p>Project tab in Settings for donations and open source project, version changes on install/update, donations page on the site and ES/EN translation review.</p></li>
          <li><span>v1.1.10 · 2026-12-20</span><b>Experimental PC mode, Free trip and a more comfortable map</b><p>Experimental section in Settings with PC mode over Wi-Fi without .exe, more accurate location, Back button that does not close the app, swipe the planner to enlarge the map, highlighted Free trip and offline map improvements.</p></li>
          <li><span>v1.1.11 · 2026-12-20</span><b>Background PC mode, trips planned from the PC and guided tutorial</b><p>Foreground PC mode without QR (address and code), plan trips and repeat past trips from the PC, initial weight and luggage setup, guided tutorial starting with EROBOT connection, emblem loading screen and fixed English new-version notice.</p></li>
          <li><span>v1.1.12 · 2026-12-20</span><b>Free map, PC mode map and M/Brake+M shortcuts</b><p>Interactive Map tab, Leaflet map in PC mode to pick A/B/C points and view trips, M/Brake+M shortcuts, limiter/zero start/cruise/units states and clearer tutorial.</p></li>
          <li><span>v1.1.13 · 2026-12-20</span><b>OSM maps and cleaner PC mode page layout</b><p>Public OpenStreetMap tiles with no API key, single-column planner and fewer empty gaps between cards.</p></li>
          <li><span>v1.1.16 · 2026-12-20</span><b>PC mode search, trip map and confirmation before saving</b><p>Address search in PC mode works again (Photon no longer accepts Spanish as a language), the trip summary shows a real map and stopping with no distance or before reaching the destination asks whether to save or discard.</p></li>
          <li><span>v1.1.17 · 2026-12-20</span><b>Fallback location, updated tutorial and integrated documentation</b><p>If high-accuracy GPS does not respond, My location and the planner use a fallback reading; the tutorial and Settings leave the old .exe mentions behind and the site cleans up documentation navigation.</p></li>
          <li><span>v1.1.18 · 2026-12-20</span><b>Delete saved trips</b><p>Delete button in the trip summary, Battery health (Latest trips) and PC mode (Trips), with confirmation and last-summary refresh.</p></li>
          <li><span>v1.1.19 · 2026-12-20</span><b>Locked XT5 alarm alert</b><p>With the EROBOT connected, the app detects the alarm over Bluetooth (0x21 byte 4), vibrates, shows a notification and an on-screen warning; the alarm byte is documented in telemetry.</p></li>
          <li><span>v1.1.20 · 2026-12-20</span><b>Optional siren and connection-lost alert</b><p>Settings → Scooter → Scooter alerts: alarm siren until silenced, vibration and notification when Bluetooth is lost (no alert on manual disconnect) and alert test.</p></li>
          <li><span>v1.1.21 · 2026-12-20</span><b>Siren vibration fix</b><p>Tapping Silence or turning the siren off now also stops the repeating vibration on Android 12+ (VibratorManager; tested on OPPO/ColorOS).</p></li>
          <li><span>v1.1.22 · 2026-12-20</span><b>Siren settings and turn alerts for smartwatch</b><p>The siren lets you choose sound and/or vibration and duration (15 s to 2 min) and stop it; an experimental option sends turn notifications (1 left, 2 right, 3 arrival) to the watch and “Vibrate on turns” is applied during trips.</p></li>
          <li><span>v1.1.23 · 2026-12-20</span><b>Map search, local search bias, smartwatch alerts and honest maintenance</b><p>The Map tab searches places and uses them as destination; searches prioritize your current location; turn alerts work for any smartwatch that receives notifications (1 left, 2 right, 3 arrival), almost instant and clearing themselves after 4 s; demo odometer is no longer saved and maintenance does not invent km. Fixed site encoding.</p></li>
          <li><span>v1.1.24 · 2026-12-20</span><b>Trip fixes from the real ride test</b><p>The arrival cue also fires when reaching the destination even if the actual route is shorter than planned; End trip saves directly without an incomplete confirmation; impossible GPS jumps are discarded; the summary keeps the original plan and does not duplicate legs; the English update notice uses notesEn.</p></li>
          <li><span>v${ctx.VERSION} · ${ctx.UPDATED}</span><b>Enlarged map, trip list and working consumption details</b><p>The Trip tab adds the saved-trips list when no trip is active; maps open full screen and interactive for the active trip and saved trips with Recorded and Plan together or separately; “View consumption” expands real and estimated details; new “Trip data” card; smoothed battery and voltage readings.</p></li>
        </ol>
      </section>

      <section data-reveal>
        <div class="cta-band">
          <div>
            <h2>Follow the story in the code</h2>
            <p>Changes, pending work and technical decisions live in the repository. You can also report a bug or suggestion.</p>
          </div>
          <div class="actions">
            <a class="btn btn--primary" href="${ctx.rel('downloads')}#android" data-nav>${ctx.I.download}Download APK</a>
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
        notes: `Trip: saved-trips list when no trip is active; enlarged interactive map (drag, zoom, My location) for the active trip and saved trips; Recorded and Plan together or separately; expandable “View consumption”; “Trip data” card; smoothed battery/voltage.`,
        links: `<a href="https://github.com/sansebatech/xt5-control/releases/download/v${ctx.VERSION}/xt5-control-${ctx.VERSION}.apk" data-track="descarga-apk">APK</a>`,
      },
      { v: '1.1.24', date: '2026-12-20', notes: 'Fixes from real trips: arrival when the last stop is reached even if the route is shorter, no incomplete confirmation when arriving, impossible GPS jumps discarded, original plan in the summary, no duplicate legs and English update notice.', links: '<a href="https://github.com/sansebatech/xt5-control/releases/download/v1.1.24/xt5-control-1.1.24.apk" data-track="descarga-apk">APK</a>' },
      { v: '1.1.23', date: '2026-12-20', notes: 'Map with search and “Use as destination”; searches that prioritize your current location; turn alerts for any smartwatch with notifications (1 left, 2 right, 3 arrival), almost instant and clearing themselves after 4 s; demo odometer is no longer saved and maintenance does not invent km; compact updates and fixed site encoding.', links: '<a href="https://github.com/sansebatech/xt5-control/releases/download/v1.1.23/xt5-control-1.1.23.apk" data-track="descarga-apk">APK</a>' },
      { v: '1.1.22', date: '2026-12-20', notes: 'Siren settings (sound and/or vibration, duration from 15 s to 2 min, stop it) and experimental turn alerts for smartwatch notifications: 1 left, 2 right and 3 arrival; “Vibrate on turns” is applied during trips.', links: '<a href="https://github.com/sansebatech/xt5-control/releases/download/v1.1.22/xt5-control-1.1.22.apk" data-track="descarga-apk">APK</a>' },
      { v: '1.1.21', date: '2026-12-20', notes: 'Alarm siren fix: tapping Silence or turning it off now also stops the repeating vibration on Android 12+.', links: '<a href="https://github.com/sansebatech/xt5-control/releases/download/v1.1.21/xt5-control-1.1.21.apk" data-track="descarga-apk">APK</a>' },
      { v: '1.1.20', date: '2026-12-20', notes: 'Optional alarm siren until silenced, connection-lost alert for the scooter and a Scooter alerts card in Settings.', links: '<a href="https://github.com/sansebatech/xt5-control/releases/download/v1.1.20/xt5-control-1.1.20.apk" data-track="descarga-apk">APK</a>' },
      { v: '1.1.19', date: '2026-12-20', notes: 'Locked XT5 alarm alert: the app detects the alarm over Bluetooth (0x21 byte 4), vibrates, notifies and shows an on-screen warning.', links: '<a href="https://github.com/sansebatech/xt5-control/releases/download/v1.1.19/xt5-control-1.1.19.apk" data-track="descarga-apk">APK</a>' },
      { v: '1.1.18', date: '2026-12-20', notes: 'Saved trips can now be deleted from the summary, Battery health and PC mode, with confirmation.', links: '<a href="https://github.com/sansebatech/xt5-control/releases/download/v1.1.18/xt5-control-1.1.18.apk" data-track="descarga-apk">APK</a>' },
      { v: '1.1.17', date: '2026-12-20', notes: 'Fallback location when GPS has no fresh fix, tutorial final step updated to PC mode, fixed English numbers and site documentation integrated into the menu.', links: '<a href="https://github.com/sansebatech/xt5-control/releases/download/v1.1.17/xt5-control-1.1.17.apk" data-track="descarga-apk">APK</a>' },
      { v: '1.1.16', date: '2026-12-20', notes: 'PC mode address search fixed, trip summary with a real map and confirmation before saving a trip with no distance or before reaching the destination.', links: '<a href="https://github.com/sansebatech/xt5-control/releases/download/v1.1.16/xt5-control-1.1.16.apk" data-track="descarga-apk">APK</a>' },
      { v: '1.1.15', date: '2026-12-20', notes: 'Cleaner update notice: each sentence or bullet is shown as a single item, without splitting on mid-sentence capitals (like “My location” or “PC mode”), in Spanish and English.', links: '<a href="https://github.com/sansebatech/xt5-control/releases/download/v1.1.15/xt5-control-1.1.15.apk" data-track="descarga-apk">APK</a>' },
      { v: '1.1.14', date: '2026-12-20', notes: 'PC mode map centered on your location with a My location button, trip detail with interactive map and no black strip, and updated screenshots/site.', links: '<a href="https://github.com/sansebatech/xt5-control/releases/download/v1.1.14/xt5-control-1.1.14.apk" data-track="descarga-apk">APK</a>' },
      { v: '1.1.13', date: '2026-12-20', notes: 'PC mode page with public OpenStreetMap tiles and cleaner layout (single-column planner, equal-height cards).', links: '<a href="https://github.com/sansebatech/xt5-control/releases/download/v1.1.13/xt5-control-1.1.13.apk" data-track="descarga-apk">APK</a>' },
      { v: '1.1.12', date: '2026-12-20', notes: 'Free Map tab, interactive map in PC mode to pick A/B/C points and view trips, M/Brake+M shortcuts, limiter/zero start/cruise/units states and clearer tutorial.', links: '<a href="https://github.com/sansebatech/xt5-control/releases/download/v1.1.12/xt5-control-1.1.12.apk" data-track="descarga-apk">APK</a>' },
      { v: '1.1.11', date: '2026-12-20', notes: 'Foreground PC mode without QR, trips planned from the PC and repeat trips, initial weight and luggage setup, guided tutorial and emblem loading screen.', links: '<a href="https://github.com/sansebatech/xt5-control/releases/download/v1.1.11/xt5-control-1.1.11.apk" data-track="descarga-apk">APK</a>' },
      { v: '1.1.10', date: '2026-12-20', notes: 'Experimental section with PC mode (the phone serves the panel to the PC with no .exe), more accurate location, Back button, swipe the planner and highlighted Free trip.', links: '<a href="https://github.com/sansebatech/xt5-control/releases/download/v1.1.10/xt5-control-1.1.10.apk" data-track="descarga-apk">APK</a>' },
      { v: '1.1.9', date: '2026-12-20', notes: 'Settings with Project tab, version changes on open, donations page and ES/EN translation review.', links: '<a href="https://github.com/sansebatech/xt5-control/releases/download/v1.1.9/xt5-control-1.1.9.apk" data-track="descarga-apk">APK</a>' },
      { v: '1.1.8', date: '2026-12-20', notes: 'New vector app icon (scooter + speedometer arc + pin) across Android launcher, PWA, favicon, header and splash.', links: '<a href="https://github.com/sansebatech/xt5-control/releases/download/v1.1.8/xt5-control-1.1.8.apk" data-track="descarga-apk">APK</a>' },
      { v: '1.1.7', date: '2026-12-20', notes: 'Parking mode, range calibration with trips/CSV, GPS/BLE low power, rename offline areas, export and import trips and reminders.', links: '<a href="https://github.com/sansebatech/xt5-control/releases/download/v1.1.7/xt5-control-1.1.7.apk" data-track="descarga-apk">APK</a>' },
      { v: '1.1.6', date: '2026-12-20', notes: 'Offline map only for an area picked on the map (no catalog); tutorial asks and opens the area picker.', links: '<a href="https://github.com/sansebatech/xt5-control/releases/download/v1.1.6/xt5-control-1.1.6.apk" data-track="descarga-apk">APK</a>' },
      { v: '1.1.5', date: '2026-12-20', notes: 'Hourly weather forecast at departure time with rain penalty; automatic EROBOT reconnection; observed consumption per leg.', links: '<a href="https://github.com/sansebatech/xt5-control/releases/download/v1.1.5/xt5-control-1.1.5.apk" data-track="descarga-apk">APK</a>' },
      { v: '1.1.4', date: '2026-12-19', notes: 'Field tests in Settings → Data with checklist and CSV; independent project notice.', links: '<a href="https://github.com/sansebatech/xt5-control/releases/download/v1.1.4/xt5-control-1.1.4.apk" data-track="descarga-apk">APK</a>' },
      { v: '1.1.3', date: '2026-12-19', notes: 'Experimental parking watch, first-run tutorial and tabbed Settings.', links: '<a href="https://github.com/sansebatech/xt5-control/releases/download/v1.1.3/xt5-control-1.1.3.apk" data-track="descarga-apk">APK</a>' },
      { v: '1.1.2', date: '2026-12-19', notes: 'Cleaner map, automatic location and “My location” button, light theme fixes and USDT donations.', links: '<a href="https://github.com/sansebatech/xt5-control/releases/download/v1.1.2/xt5-control-1.1.2.apk" data-track="descarga-apk">APK</a>' },
      { v: '1.1.1', date: '2026-12-19', notes: 'Theme-aware expandable map; language and report improvements.', links: '<a href="https://github.com/sansebatech/xt5-control/releases/download/v1.1.1/xt5-control-1.1.1.apk" data-track="descarga-apk">APK</a>' },
      { v: '1.1.0', date: '2026-12-19', notes: 'Automatic offline rerouting during trips, downloadable offline maps and open source project.', links: '<a href="https://github.com/sansebatech/xt5-control/releases/download/v1.1.0/xt5-control-1.1.0.apk" data-track="descarga-apk">APK</a>' },
      { v: '1.0.0', date: '2026-12-19', notes: 'First release for Android 8+ with BLE telemetry, trips, voice and backup.', links: '<a href="https://github.com/sansebatech/xt5-control/releases/download/v1.0.0/xt5-control-1.0.0.apk" data-track="descarga-apk">APK</a>' },
    ];
    return `
      <div class="page-head">
        <span class="kicker">Downloads</span>
        <h1>XT5 Control for your phone (and the PC as a big screen)</h1>
        <p class="lead">Free open source app. The APK includes the full app and PC mode to open it from the computer browser on the same Wi‑Fi. Updates are optional: the app tells you when a new version is available, but you can stay on the current one or install an earlier version.</p>
      </div>
      ${downloadBlock(ctx)}
      <section data-reveal>
        <h2>Previous versions</h2>
        <p class="lead" style="margin-bottom:14px">Every published version stays available on GitHub Releases.</p>
        <div class="table-wrap">
          <table class="table">
            <thead><tr><th>Version</th><th>Date</th><th>Changes</th><th>Download</th></tr></thead>
            <tbody>
              ${rows.map((r) => `<tr><td><strong>${r.v}</strong></td><td>${r.date}</td><td>${r.notes}</td><td>${r.links}</td></tr>`).join('\n              ')}
            </tbody>
          </table>
        </div>
      </section>
      <section data-reveal>
        <div class="cta-band">
          <div>
            <h2>Does XT5 Control help you?</h2>
            <p>The project is free and open source. If you want to support it, you can make a voluntary donation through Mercado Pago, AstroPay or USDT.</p>
          </div>
          <div class="actions">
            <a class="btn btn--primary" href="${ctx.rel('donations')}" data-nav>Open donations page</a>
          </div>
        </div>
      </section>
    `;
  },

  faq(ctx) {
    const qs = [
      ['Does XT5 Control work without internet and without a SIM?', '<p>Yes. In the APK you pick an area on the map and save it on your phone (tiles, streets and places). Then you can search, plan, navigate and reroute in airplane mode with the screen off. Telemetry comes over Bluetooth and GPS comes from the phone.</p>'],
      ['Does it work with other scooters?', '<p>No. The project is built and tested for the Vortex XT5 Dual Pro with the EROBOT module. The BLE parser and consumption model use data specific to that scooter, so readings and range would not be reliable on another model.</p>'],
      ['Does the XT5 have Bluetooth even if sellers do not mention it?', '<p>Yes. XT5 Dual Pro sales listings and spec sheets do not mention Bluetooth, but the tested unit includes an EROBOT module that transmits telemetry over Bluetooth LE. XT5 Control reads it in read-only mode and sends no commands to the scooter. Range depends on the scooter being on and close to the phone.</p>'],
      ['Is this an official Vortex app?', '<p>No. XT5 Control is an independent open source project under the MIT license, not affiliated with Vortex or MAXWHEEL. Brands belong to their owners. The app reads EROBOT telemetry in read-only mode.</p>'],
      ['How does it handle weather and rain?', '<p>When calculating a route, “Leave now” uses current weather; scheduling up to 7 days ahead requests the closest hourly forecast from Open-Meteo. With rain, the model increases rolling resistance, lowers efficiency and reduces speed slightly, and shows a warning with intensity and probability.</p>'],
      ['What does EROBOT automatic reconnection do?', '<p>If Bluetooth drops while the app is open or a trip is active, it searches for the EROBOT again on its own with growing delays between attempts. The Garage shows a “Reconnecting” state and you can cancel the search whenever you want. If the scooter is off or far away, retries continue until you cancel.</p>'],
      ['What is consumption per leg?', '<p>During a planned trip, the app records battery at each stop and calculates distance, battery drop and Wh/km for that leg, in addition to total trip consumption. The summary lists each leg and Battery health keeps recent trips with their consumption.</p>'],
      ['Does the app include maps?', '<p>No. The base APK weighs about 10.4 MB and starts without embedded maps. To use it offline, open Settings → Maps and pick the area where you ride directly on the map.</p>'],
      ['Can I use a map downloaded from Google Maps?', '<p>No. Those maps stay inside Google Maps. In XT5 Control you pick an area on the map and the app saves what it needs (OpenStreetMap) for offline use. You can also export trips as GPX to open them in other apps.</p>'],
      ['What does the phone need?', '<p>Android 8.0 or newer (Android 10+ recommended), GPS and free storage. Reading XT5 battery needs Bluetooth; the app still plans routes without a connection. It works on any Android brand; it is not for iPhone.</p>'],
      ['How do I use the app on the PC?', '<p>The APK includes <strong>PC mode</strong>: enable it in Settings → Experimental or from the PC tab and the phone starts a local Wi‑Fi server. On the PC (Windows, Linux or macOS) open the address shown on the phone with Chrome, Edge or Firefox; if you open only the IP, the page asks for the code. You see live status, recorded trips with an interactive map and can plan trips by marking A, B, C… with nothing to install on Windows.</p>'],
      ['Does the web version have limitations?', '<p>Yes. The web app at <a href="' + ctx.rel('app') + '" target="_blank" rel="noopener">/app/</a> is a PC or phone version with the same interface, useful for trying or planning, but it does not record with the screen off, does not reroute in the background and does not store full offline tiles. The complete experience is the APK with its PC mode.</p>'],
      ['How big is the APK and what does it include?', '<p>About 10.8 MB and it ships without embedded maps or a catalog: you pick your area on the map. It includes BLE telemetry, the physical planner, screen-off trips, offline rerouting, voice, backup and PC mode.</p>'],
      ['Are updates mandatory?', '<p>No. The app checks a public manifest and tells you when a new version is available, but you can always stay on the current one or download an earlier version from this page.</p>'],
      ['Where does my data stay?', '<p>On your phone and PC. There is no backend or own account system. Backups are exported manually as JSON, GPX or CSV. The site uses cookieless analytics and the download counter queries the public GitHub API. Details are on the <a href="' + ctx.rel('privacy') + '">Privacy</a> page.</p>'],
      ['How do I report a bug or send a suggestion?', '<p>From the app: Settings → Data → Diagnostics and support → Report a bug or suggestion. On the web: the footer link or the <a href="https://github.com/sansebatech/xt5-control/issues/new/choose" target="_blank" rel="noopener">GitHub Issues</a> forms. Explain what happened and, if possible, attach the diagnostic report (it does not include tokens or your exact location).</p>'],
      ['How is the project funded?', '<p>Through voluntary donations by alias or address: Mercado Pago, AstroPay or USDT. There are no paid features, ads or in-app charges. Aliases are on the <a href="' + ctx.rel('downloads') + '#donar" data-nav>Downloads</a> page.</p>'],
    ];
    return `
      <div class="page-head">
        <span class="kicker">FAQ</span>
        <h1>What to know before downloading</h1>
        <p class="lead">Straight answers about the APK, offline maps, weather, reconnection, the PC panel and the project.</p>
      </div>
      <div class="faq">
        ${qs.map(([q, a], i) => `<details class="q" ${i === 0 ? 'open' : ''}><summary>${q}</summary><div class="q-body">${a}</div></details>`).join('\n        ')}
      </div>
      <section data-reveal>
        <div class="cta-band">
          <div>
            <h2>Still have a question?</h2>
            <p>Send it through the GitHub Issues form or read the full documentation.</p>
          </div>
          <div class="actions">
            <a class="btn btn--primary" href="${ctx.rel('downloads')}#android" data-nav>${ctx.I.download}Download APK</a>
            <a class="btn" href="${ctx.rel('docs')}" data-nav>Open documentation</a>
          </div>
        </div>
      </section>
    `;
  },

  changelog(ctx) {
    return renderChangelogPage(ctx, 'en');
  },

  donations(ctx) {
    return renderDonationsPage(ctx, 'en');
  },

  privacy(ctx) {
    return `
      <div class="page-head">
        <span class="kicker">Privacy</span>
        <h1>What data XT5 Control uses and where it goes</h1>
        <p class="lead">The app works with no accounts or own servers. This page summarizes what is stored on your device, which permissions it asks for and which external services it contacts when online.</p>
      </div>
      <div class="callout">
        ${ctx.I.shield}
        <p><b>Summary:</b> trips, favorites, settings and backups stay on your phone or PC. The site uses no advertising cookies and its analytics are cookieless.</p>
      </div>
      <section data-reveal>
        <div class="grid grid--2">
          <article class="card">
            <span class="card-tag">On the phone</span>
            <h3>What the APK stores</h3>
            <ul>
              <li>Recorded trips with GPS track, battery, speed and summary, in the app internal storage.</li>
              <li>Settings, theme, language, favorites, maintenance, safety and field test state.</li>
              <li>Saved offline map areas (tiles, graph and places) and PC sync configuration.</li>
              <li>Bluetooth frames are processed in memory and exported to CSV only when you ask.</li>
            </ul>
          </article>
          <article class="card">
            <span class="card-tag">Permissions</span>
            <h3>Why each permission is requested</h3>
            <ul>
              <li><strong>Location:</strong> record the trip, plan routes from your position and show the map.</li>
              <li><strong>Bluetooth / nearby devices:</strong> read EROBOT telemetry and keep the parking watch running.</li>
              <li><strong>Notifications:</strong> show the foreground trip service, turn cues, off-route alerts and watch alarms.</li>
              <li><strong>Unrestricted battery:</strong> optional, to keep Android from cutting the background trip.</li>
              <li><strong>Camera:</strong> only if you use a feature that reads a QR code; no photo is uploaded.</li>
            </ul>
          </article>
          <article class="card">
            <span class="card-tag">Online services</span>
            <h3>What is contacted when online</h3>
            <ul>
              <li><strong>OpenFreeMap and OpenStreetMap:</strong> online base map; map data © OpenStreetMap contributors (ODbL).</li>
              <li><strong>BRouter:</strong> online routing and approximate elevation.</li>
              <li><strong>OSRM:</strong> distance matrix to order stops.</li>
              <li><strong>Photon:</strong> address search and reverse geocoding.</li>
              <li><strong>Open-Meteo:</strong> current weather or hourly forecast for departure.</li>
              <li><strong>Overpass:</strong> only when saving an offline map area.</li>
              <li><strong>GitHub:</strong> optional updates and issue reports.</li>
            </ul>
          </article>
          <article class="card">
            <span class="card-tag">Website</span>
            <h3>What the public site measures</h3>
            <ul>
              <li><strong>GoatCounter:</strong> page views and click events (APK download, GitHub, docs), with no cookies or personal data.</li>
              <li><strong>Download counter:</strong> queries the public GitHub Releases API from your browser with a 10-minute cache.</li>
              <li><strong>GitHub Pages:</strong> hosts the site and may keep standard server logs under its own policy.</li>
              <li>The web version and panel store data only in the browser (IndexedDB); they send it to no server. PC mode uses the local home network and never goes to the internet.</li>
            </ul>
          </article>
        </div>
      </section>
      <section data-reveal>
        <div class="split">
          <div class="split__copy">
            <span class="kicker">Control and deletion</span>
            <h2>You decide what is stored</h2>
            <p>You can delete trips and offline areas from the app, clear app data in Android or clear local browser data. JSON, GPX and CSV backups are created only when you export them and stay wherever you save them.</p>
            <p>The copyable diagnostic report includes no tokens and no exact location. The PC sync token is stored on the phone and excluded from backups.</p>
            <p>Donations happen outside the app by copying an alias or address and transferring from your wallet. XT5 Control processes no payments and never sees your financial data.</p>
          </div>
          <div class="split__media">
            <div class="panel">
              <h3>Contact and requests</h3>
              <p class="muted">For privacy questions or to request a correction to project information, write through GitHub Issues.</p>
              <div class="actions">
                <a class="btn btn--small" href="${ctx.rel('issues')}" target="_blank" rel="noopener">Open GitHub Issues</a>
                <a class="btn btn--small btn--ghost" href="${ctx.repo}" target="_blank" rel="noopener" data-track="github">View source code</a>
              </div>
            </div>
          </div>
        </div>
      </section>
      <p class="fine">Last updated: ${ctx.UPDATED}. XT5 Control is an independent project not affiliated with Vortex or MAXWHEEL.</p>
    `;
  },
};
