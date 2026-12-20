export function docsEn(ctx) {
  return `
      <div class="page-head">
        <span class="kicker">Documentation · v${ctx.VERSION} · December 2026</span>
        <h1>XT5 Control: Android app with PC mode for your Vortex XT5</h1>
        <p class="lead">User guide and technical reference. Independent project, not affiliated with Vortex or MAXWHEEL. Open source (MIT) and free; donations are optional.</p>
        <div class="note"><strong>New in v${ctx.VERSION}:</strong> the <strong>Trip</strong> tab now lists saved trips when no trip is active; the map of the active trip and of every saved trip opens full screen and interactive (drag, zoom, My location), with <strong>Recorded</strong> and <strong>Plan</strong> together or separately; the summary adds expandable <strong>View consumption</strong>, <strong>Trip data</strong> and smoother battery/voltage readings.</div>
        <nav class="docs-toc" aria-label="Documentation sections">
          <a href="#inicio">1. What's included<small>APK, PC mode and web version</small></a>
          <a href="#modo-pc">2. PC mode<small>Your phone as a server for the PC</small></a>
          <a href="#instalar">3. Install and first run<small>Permissions, weight and tutorial</small></a>
          <a href="#mapa-offline">4. Offline map<small>Pick your area on the map</small></a>
          <a href="#rutas">5. Routes and saved trips<small>Physical model, weather and alternatives</small></a>
          <a href="#viaje">6. Trip and summary<small>Screen off, detours and saving</small></a>
          <a href="#extras">7. Parking and battery<small>Low power, calibration and reminders</small></a>
          <a href="#atajos">8. Button pad shortcuts<small>M and Brake + M</small></a>
          <a href="#datos">9. Data and backup<small>Export, import and privacy</small></a>
          <a href="#actualizaciones">10. Updates<small>Optional and previous versions</small></a>
          <a href="#compilar">11. Build and test<small>Web, APK and tests</small></a>
          <a href="#proyecto">12. Project and donations<small>MIT, GitHub and contact</small></a>
        </nav>
      </div>

      <section class="docs-section" id="inicio" data-reveal>
        <span class="kicker">1 · What's included</span>
        <h2>Three ways to use XT5 Control (the APK is the main one)</h2>
        <p class="lead docs-lead">XT5 Control is built for the Vortex XT5 Dual Pro with the EROBOT module. The phone app records trips, stores offline maps and runs the local server; the PC is a larger screen to see status, review trips and plan routes.</p>
        <div class="grid grid--3">
          <article class="docs-card">
            <h3>Android app (APK)</h3>
            <p>The complete experience: EROBOT BLE telemetry, garage, physical planner, offline maps by area, screen-off recording, voice, automatic rerouting, parking mode, calibration, backup and PC mode.</p>
            <ul>
              <li>Read-only from the XT5; it sends no commands.</li>
              <li>Full-screen <strong>Map</strong> tab and <strong>PC</strong> tab for planned trips.</li>
              <li>Spanish and English, light, dark or system theme.</li>
            </ul>
          </article>
          <article class="docs-card">
            <h3>PC mode (big screen)</h3>
            <p>Built into the APK: the phone starts a local Wi‑Fi server and the PC opens it in Chrome, Edge or Firefox with nothing to install. You see live status, trips with an interactive map and a planner with A, B, C… points.</p>
            <ul>
              <li>Nothing to install on the PC.</li>
              <li>Enable it in Settings → Experimental or the PC tab.</li>
              <li>Works with the phone screen off.</li>
            </ul>
          </article>
          <article class="docs-card">
            <h3>Web version (limited)</h3>
            <p>The web app at <code>/app/</code> remains available to try the interface or plan in the browser; the old PWA panel at <code>/panel/</code> stays as a fallback tool to review a JSON backup in the browser. Neither replaces the APK or PC mode.</p>
            <ul>
              <li>Does not record with the screen off or reroute in the background.</li>
              <li>Does not store full offline tiles.</li>
              <li>For the PC, use PC mode from the phone instead.</li>
            </ul>
          </article>
        </div>
        <div class="split">
          <div class="split__copy">
            <span class="kicker">Typical flow</span>
            <h3>Telemetry, GPS and trips on the phone; the PC as an extended view</h3>
            <p>The XT5 sends battery, voltage, odometer, modes, lights, lock, traction, brake, limiter, zero start, cruise and units over Bluetooth LE. The app combines them with GPS, weather and a physical consumption model. Trips stay on the phone and are shown on the PC through PC mode or exported as GPX, CSV or JSON.</p>
          </div>
          <div class="split__media">
            <figure class="frame-shot frame-shot--wide"><img src="${ctx.asset('capturas/en/pc-panel.png')}" width="1280" height="800" loading="lazy" alt="XT5 Control PC mode with tabs"><figcaption>Tabbed PC mode: the computer shows trips, live status and the planner served by the phone.</figcaption></figure>
          </div>
        </div>
      </section>

      <section class="docs-section" id="modo-pc" data-reveal>
        <span class="kicker">2 · PC mode</span>
        <h2>Use the app on the PC with nothing to install on Windows</h2>
        <p class="lead docs-lead">PC mode turns the phone into a local server for the same Wi‑Fi network. The PC only needs a current browser (Chrome, Edge or Firefox).</p>
        <div class="grid grid--2">
          <article class="docs-card">
            <h3>Step by step</h3>
            <ol class="docs-steps">
              <li><b>Enable it:</b> on the phone go to Settings → Experimental, turn on <strong>PC mode</strong> and open the <strong>PC</strong> tab; tap <strong>Start PC mode</strong>.</li>
              <li><b>Same network:</b> connect the PC to the same Wi‑Fi as the phone or to the phone hotspot.</li>
              <li><b>Open the address:</b> copy <code>http://phone-IP:port/?token=…</code> or open just the IP in the browser and enter the verification code.</li>
              <li><b>Big screen with tabs:</b> the panel is organized into <strong>Status</strong> (live status and chips), <strong>Trips</strong> (searchable list and map detail), <strong>Plan</strong> (form and map for A, B, C… points) and <strong>Planned</strong> (edit or remove).</li>
              <li><b>Stop it:</b> from the app, from the fixed <strong>Stop PC mode</strong> notification or by force-stopping the app.</li>
            </ol>
          </article>
          <article class="docs-card">
            <h3>What you can do from the PC</h3>
            <ul>
              <li><strong>Live status:</strong> battery, voltage, speed, odometer, lock, lights and highlighted chips for limiter, zero start, cruise and units when active.</li>
              <li><strong>Recorded trips:</strong> searchable list, Leaflet map detail with the track, metrics, "Repeat this trip" and "Delete trip" buttons with confirmation, and GPX, CSV or JSON downloads.</li>
              <li><strong>Plan a trip:</strong> name, priority, round trip, origin, destination and optional A, B, C… stops (up to 6 points). Pick points by clicking the map, dragging markers, searching addresses or pasting <code>lat, lon</code> coordinates.</li>
              <li><strong>From phone to planner:</strong> planned trips appear in the phone PC tab with a counter; tap <strong>Open and calculate</strong> to load them into the real planner and start the trip.</li>
              <li><strong>More complete:</strong> light/dark theme, Spanish/English switch, trip search and total distance, and an <strong>Edit</strong> button on planned trips to change stops, name, priority or round trip.</li>
            </ul>
          </article>
          <article class="docs-card">
            <h3>Background and fixed notification</h3>
            <p>While PC mode is active a fixed notification stays visible. The server runs as a foreground service with partial CPU and Wi‑Fi locks, so it keeps responding even if you turn off the screen or leave the app in the background. You do not need to keep the screen on.</p>
          </article>
          <article class="docs-card">
            <h3>Security and limits</h3>
            <p>It uses the local network and an access code checked against the phone. Do not expose it to the internet and stop it when done on untrusted networks. The local IP can change when the phone reconnects. It is an experimental feature: if the phone does not find the EROBOT, check that the screen is on and the scooter is nearby (Android limits unfiltered BLE scans with the screen off).</p>
          </article>
        </div>
      </section>

      <section class="docs-section" id="instalar" data-reveal>
        <span class="kicker">3 · Install and first run</span>
        <h2>Set up the phone and the XT5</h2>
        <div class="grid grid--2">
          <article class="docs-card">
            <h3>Installation</h3>
            <ul>
              <li>Download the APK from <a href="${ctx.rel('downloads')}#android">Downloads</a> and allow “install unknown apps” in the browser or file manager. The <strong>XT5 Control</strong> icon appears in the app drawer.</li>
              <li>Requirements: Android 8.0 or newer (Android 10+ recommended), updated WebView, GPS and optional Bluetooth LE. Not for iPhone.</li>
              <li>Permissions: location, nearby devices/Bluetooth, notifications and unrestricted battery (optional). Offline voice needs a TTS engine installed.</li>
              <li>Storage: ~50 MB for the app and ~1–16 MB per saved offline area (up to 1200 tiles).</li>
            </ul>
          </article>
          <article class="docs-card">
            <h3>First launch</h3>
            <ol class="docs-steps">
              <li><b>Initial setup:</b> enter your weight and usual luggage weight (change it later in Settings → Scooter → Weight and luggage; the XT5 allows up to 120 kg between rider and cargo).</li>
              <li><b>Guided tutorial:</b> walks through the real screens with a highlighted box; it starts in Garage showing how to connect the real EROBOT (or “Continue without connecting”) and continues with Map, Route, Trip, offline maps, weight and PC mode.</li>
              <li><b>Permissions and battery:</b> in Settings → Scooter check that everything is green and allow unrestricted background usage/auto-start if your brand asks. Test the service with “Start 30 s test”.</li>
              <li><b>Language and voice:</b> in Settings → General choose Español or English, theme and test the voice engine.</li>
            </ol>
          </article>
        </div>
      </section>

      <section class="docs-section" id="mapa-offline" data-reveal>
        <span class="kicker">4 · Offline map</span>
        <h2>Pick an area on the map (no catalog or embedded maps)</h2>
        <p class="lead docs-lead">The base APK ships no maps: it weighs about 10.8 MB and opens on a general view of Argentina. For offline use, save the area where you ride directly from the map.</p>
        <div class="grid grid--2">
          <article class="docs-card">
            <h3>How to save an area</h3>
            <ul>
              <li>In <strong>Settings → Maps</strong> tap <strong>Choose area on map</strong>. You can also do it from the first-run tutorial.</li>
              <li>Search for a city, neighborhood or address, tap <strong>My location</strong> or pan the map; the visible frame defines the area.</li>
              <li>Name the area and tap <strong>Save offline area</strong>. The app requests streets and places from OpenStreetMap (Overpass) and downloads PNG tiles to the phone.</li>
              <li>Limit: up to 1200 tiles and ~1200 km² (~0.12 deg²). In large areas fewer zoom levels are saved automatically (for example 15/14 instead of 16) without losing streets, places or routing.</li>
              <li>Save several areas, rename them, see date, size, coverage and max zoom, switch the active one or delete them.</li>
            </ul>
          </article>
          <article class="docs-card">
            <h3>What works offline</h3>
            <ul>
              <li>Map, place search, route calculation and automatic rerouting inside the saved area.</li>
              <li>The full-screen <strong>Map</strong> tab lets you drag, zoom, search places and use them as the trip destination, and recenter with “My location” anytime, even during a trip.</li>
              <li>In airplane mode with no SIM the saved maps and offline routing still work (with flat terrain).</li>
              <li>Map data © OpenStreetMap contributors (ODbL). The initial download requires internet.</li>
            </ul>
          </article>
        </div>
      </section>

      <section class="docs-section" id="rutas" data-reveal>
        <span class="kicker">5 · Routes and saved trips</span>
        <h2>Planner with a physical model, weather and alternatives</h2>
        <div class="grid grid--2">
          <article class="docs-card">
            <h3>Calculate</h3>
            <ul>
              <li>In <strong>Route</strong> enter origin and destination or several stops. Search addresses, use your location, favorites or pick points on the map. Search prioritizes your current location and the origin area (for example, “lavalle 350” shows the one in your city first) and from the <strong>Map</strong> tab you can pick a place and tap “Use as destination”.</li>
              <li>Choose a priority: balanced, fast, safe or range; enable “Optimize order” or “Return to start” with multiple stops.</li>
              <li>Choose departure time “Now” or scheduled (up to 7 days): weather is requested for that time and rain increases consumption and lowers efficiency and speed.</li>
              <li>The model uses scooter mass, rider and cargo weight, speed, efficiency, aerodynamics, rolling resistance, slopes, traffic lights, crossings and surface. Results show time, arrival battery, minimum reserve, consumption per leg and alternatives.</li>
              <li>Drag the planner handle down to enlarge the map (and up to restore).</li>
            </ul>
          </article>
          <article class="docs-card">
            <h3>Save and open routes</h3>
            <ul>
              <li>After calculating tap <strong>Save route</strong> (up to 20 on the phone) and open it without recalculating from <strong>Saved</strong> in the planner bar.</li>
              <li>Export the route as GPX with waypoints and track.</li>
              <li>If the XT5 is connected and the real battery changes, a notice offers <strong>Recalculate with real battery</strong>.</li>
              <li>The planner uses BRouter and OSRM online when connected, or the saved offline area graph when there is no internet.</li>
            </ul>
          </article>
        </div>
      </section>

      <section class="docs-section" id="viaje" data-reveal>
        <span class="kicker">6 · Trip and summary</span>
        <h2>Screen-off recording, rerouting and confirmation before saving</h2>
        <div class="grid grid--2">
          <article class="docs-card">
            <h3>During the trip</h3>
            <ul>
              <li>Tapping <strong>Start trip</strong> (or <strong>Free trip</strong> in Garage) starts a foreground service that records GPS, battery and voltage with the screen off and a fixed notification.</li>
              <li>Voice and vibration turn cues and arrival alerts, with street names when available; ETA per stop.</li>
              <li>The <strong>Trip</strong> tab map can be tapped to open full screen and interactive: it shows your location, the active route and the stops, and lets you drag, pinch or use + / − / fit / <strong>My location</strong>. <strong>Back</strong> or the Android Back button return to the trip.</li>
              <li>If you move more than 28 m away from the route for 3 s while moving, it vibrates, speaks and reroutes with the native A* engine on the offline area, respecting one-way streets and remaining stops.</li>
            </ul>
          </article>
          <article class="docs-card">
            <h3>When you finish</h3>
            <ul>
              <li>The summary shows the track on a <strong>real map</strong> and, when there was a planned route, also the saved plan; tapping the map opens it <strong>large and interactive</strong> with drag, zoom (+ / − / fit) and “Recorded” and “Plan” buttons to show them together or separately. It includes stats, speed and battery chart, expandable <strong>View consumption</strong> (real consumption, battery used, estimated energy, equivalent range and times), a “Trip data” card (plan, % completed, voltages and recalculations), consumption per leg, “Repeat this trip” and “Delete trip” with confirmation.</li>
              <li>With no active trip, the <strong>Trip</strong> tab shows the <strong>saved-trips list</strong>; tap one to open its full detail with a “Back to trips” button. Finishing a new trip opens its summary; discarding returns to the list.</li>
              <li>Share the trip as text and export GPX or CSV.</li>
              <li><strong>Confirmation before saving:</strong> if the trip covered less than 50 m or a planned route was not completed to the destination, the app asks whether to save it, discard it or keep riding. If discarded, it is not saved on the phone.</li>
            </ul>
          </article>
          <article class="docs-card">
            <h3>Observed consumption and battery health</h3>
            <ul>
              <li>Every trip with real battery calculates its observed consumption in Wh/km; Battery health shows the weighted average, equivalent range from 648 usable Wh and latest trips, where trips can be deleted with confirmation.</li>
              <li>Pack health is a conservative estimate from voltage sag under load, not a capacity measurement.</li>
              <li>Calibration: import the Field tests CSV to adjust range with an uncertainty band without changing the physical model.</li>
            </ul>
          </article>
          <article class="docs-card">
            <h3>EROBOT reconnection</h3>
            <p>If Bluetooth drops, the app looks for the EROBOT again on its own with growing delays and shows “Reconnecting”; cancel anytime. Native Bluetooth in the APK, Web Bluetooth in the web version (Chrome/Edge). To read the XT5, turn the scooter on and keep the phone close; do not pair it from system settings.</p>
          </article>
        </div>
      </section>

      <section class="docs-section" id="extras" data-reveal>
        <span class="kicker">7 · Parking and battery</span>
        <h2>Features built for the street</h2>
        <div class="grid grid--2">
          <article class="docs-card">
            <h3>Parking mode</h3>
            <p>In Garage, <strong>Park here</strong> saves the exact spot with high-accuracy GPS: coordinates, accuracy, time, approximate address and battery. A <strong>P</strong> marker appears on the map with <strong>View on map</strong>, <strong>Directions</strong> (plans the return) and <strong>Delete</strong>. Warns when parking with 20 % battery or less. Experimental parking watch is optional and only arms when the scooter is connected and locked.</p>
          </article>
          <article class="docs-card">
            <h3>Adaptive low power</h3>
            <p>With low power on, GPS switches to 1.5 s while moving and 5 s while stopped (normal 1 s) and BLE scanning uses low power when no trip is active. To measure: <code>adb shell dumpsys batterystats --reset</code>, use the app for a while and then <code>adb shell dumpsys batterystats &gt; batterystats.txt</code>; compare with and without the mode.</p>
          </article>
          <article class="docs-card">
            <h3>Reminders and maintenance</h3>
            <p>The app reminds you about full charge at 100 %, low battery when parking and odometer maintenance: tires every 150 km and brakes every 300 km. Log services and notes in Settings → Scooter.</p>
          </article>
          <article class="docs-card">
            <h3>XT5 alarm and safety</h3>
            <p><strong>XT5 alarm alert:</strong> when the scooter is locked and the EROBOT reports its alarm in frame <code>0x21</code> (byte 4; values from 20 to 220 were captured in three real alarms), the app vibrates, shows a notification and an on-screen warning. Requires the EROBOT connected within Bluetooth range. In <strong>Settings → Scooter → Scooter alerts</strong> you can enable the <strong>siren</strong> and choose whether it sounds and/or vibrates and how long it lasts (15 s, 30 s, 1 min or 2 min); it stops with “Silence” in the notification or red banner, with “Stop siren” in Settings, by turning the siren off or when the duration ends. There are also the <strong>connection-lost alert</strong> (notification and vibration; no alert when you disconnect manually with Disconnect EROBOT) and the test alert button.</p>
            <p><strong>Turn directions on smartwatch (experimental):</strong> many watches or bands do not let third-party apps vibrate with custom patterns, but they forward phone notifications (for example Zepp or another watch app). With <strong>Turn alerts on the watch</strong> enabled, the app posts silent notifications so the watch vibrates differently: <strong>1 alert</strong> for a left turn, <strong>2 alerts in quick succession</strong> (120 ms apart) for a right turn and <strong>3 alerts in quick succession</strong> for arrival. Notifications clear themselves from the bar after 4 seconds. Buttons are included to test left, right and arrival, and XT5 Control must be allowed in the watch app notifications on the phone.</p>
            <p>Also, a local log of movement alerts with the scooter locked during a trip, with vibration and an on-screen warning.</p>
          </article>
        </div>
      </section>

      <section class="docs-section" id="atajos" data-reveal>
        <span class="kicker">8 · Physical button pad</span>
        <h2>M and Brake + M shortcuts (discovered by testing)</h2>
        <p class="lead docs-lead">These combinations <strong>were discovered by testing a real XT5</strong>: they are not official Vortex or MAXWHEEL documentation, the manufacturer does not publish them and they may vary by scooter version. The app only reads status over Bluetooth: changes show up in Garage and PC mode.</p>
        <div class="shortcut-grid">
          <article class="card">
            <h3>M button</h3>
            <table class="shortcut-table">
              <thead><tr><th>Presses</th><th>Action</th></tr></thead>
              <tbody>
                <tr><td>Press and hold</td><td>Turns the scooter on / off</td></tr>
                <tr><td>1 press</td><td>Changes mode (Walk → Eco → D → S)</td></tr>
                <tr><td>2 presses</td><td>Toggles the front motor (dual traction)</td></tr>
                <tr><td>3 presses</td><td>Switches between km and miles</td></tr>
                <tr><td>4 presses</td><td>Toggles zero start (if off: Kick start)</td></tr>
                <tr><td>5 presses</td><td>Toggles cruise control</td></tr>
                <tr><td>6 presses</td><td>Switches between trip and odometer</td></tr>
                <tr><td>9 presses</td><td>Shows C0 on screen to pair an NFC tag</td></tr>
              </tbody>
            </table>
          </article>
          <article class="card">
            <h3>Brake + M</h3>
            <table class="shortcut-table">
              <thead><tr><th>Presses</th><th>Action</th></tr></thead>
              <tbody>
                <tr><td>5 + brake</td><td>Toggles the 25 km/h limiter in S mode</td></tr>
                <tr class="is-danger"><td>8 + brake</td><td>Factory reset: also unpairs NFC tags. Do not use in tests.</td></tr>
                <tr><td>10 + brake</td><td>Resets / turns the limiter back on</td></tr>
                <tr><td>11 + brake</td><td>Same as 10 + brake</td></tr>
              </tbody>
            </table>
          </article>
        </div>
        <p class="note"><strong>Be careful with 8 + brake:</strong> it is a factory reset and unpairs NFC tags. The same table is in the app at <strong>Settings → Scooter → Shortcuts</strong> and in <a href="${ctx.rel('story')}#atajos">Story</a>.</p>
      </section>

      <section class="docs-section" id="datos" data-reveal>
        <span class="kicker">9 · Data and backup</span>
        <h2>Everything stays on your devices</h2>
        <div class="grid grid--2">
          <article class="docs-card">
            <h3>Export and import</h3>
            <ul>
              <li><strong>JSON backup:</strong> Settings → Data → Create backup includes settings, favorites, maintenance, safety, native trips with track and newer keys (parking, low power, calibration, weight/luggage). Sync tokens are excluded.</li>
              <li><strong>Import trips:</strong> restoring a backup on the APK validates and imports missing native trips (id, safe name, track and size).</li>
              <li><strong>Export all trips:</strong> combined CSV with consumption, GPX with all tracks or ZIP with each trip and its summary.</li>
              <li><strong>Share trip:</strong> ready-to-send text and GPX/CSV export from the summary.</li>
            </ul>
          </article>
          <article class="docs-card">
            <h3>Privacy and diagnostics</h3>
            <ul>
              <li>No accounts and no own backend. PC mode uses only your local network.</li>
              <li>Online services: OpenFreeMap/OpenStreetMap (map), BRouter (routing), OSRM (stop order), Photon (search), Open-Meteo (weather), Overpass (streets and places when saving an area), GitHub (updates and issues).</li>
              <li>Copyable diagnostic report in Settings → Data: permissions, BLE, GPS, trips, maps and recent errors without tokens or exact location.</li>
              <li>The web version and PWA panel store data only in browser IndexedDB.</li>
            </ul>
          </article>
        </div>
      </section>

      <section class="docs-section" id="actualizaciones" data-reveal>
        <span class="kicker">10 · Updates</span>
        <h2>Optional, never forced</h2>
        <ul class="docs-steps">
          <li>When opened with a connection the app checks <code>updates.json</code> and shows the changes if a new version is available; notes are shown as complete sentences, in Spanish or English.</li>
          <li>In <strong>Settings → Optional updates</strong> you see the installed version, changes, the download button and previous versions.</li>
          <li>Full history on the <a href="${ctx.rel('changelog')}" data-nav>Changelog</a> page and in the repository.</li>
        </ul>
      </section>

      <section class="docs-section" id="compilar" data-reveal>
        <span class="kicker">11 · Build and test</span>
        <h2>From source</h2>
        <div class="grid grid--2">
          <article class="docs-card">
            <h3>Web, site and tests</h3>
            <pre>npm install
npm test
npx tsc -b
npm run build
npm run site</pre>
          </article>
          <article class="docs-card">
            <h3>APK and Android tests</h3>
            <pre>npm run build
npx cap sync android
cd android
gradlew.bat testDebugUnitTest assembleDebug
# APK: android/app/build/outputs/apk/debug/app-debug.apk</pre>
            <p>Requires JDK 21 and Android SDK (platform and build-tools 37). In PowerShell use <code>npm.cmd</code> and <code>npx.cmd</code> if execution policy blocks scripts.</p>
          </article>
        </div>
      </section>

      <section class="docs-section" id="proyecto" data-reveal>
        <span class="kicker">12 · Project and donations</span>
        <h2>Open source, independent and free</h2>
        <div class="grid grid--2">
          <article class="docs-card">
            <h3>Repository</h3>
            <p>Full code at <a href="${ctx.repo}" target="_blank" rel="noopener">github.com/sansebatech/xt5-control</a> under the MIT license. Includes React/Capacitor app, Android Java plugin and services, native offline routing engine, embedded PC mode, site scripts and documentation.</p>
            <p>Found a bug or have a suggestion? Write to us on <a href="${ctx.issues}" target="_blank" rel="noopener">GitHub Issues</a> (short form, Spanish or English). In the app go to <strong>Settings → Project → Report a bug or suggestion</strong>; you can attach the diagnostic report, which does not include tokens or your exact location.</p>
            <div class="actions">
              <a class="btn btn--primary" href="${ctx.rel('downloads')}#android" data-nav>${ctx.I.download}Download APK</a>
              <a class="btn" href="${ctx.repo}" target="_blank" rel="noopener" data-track="github">${ctx.I.github}GitHub</a>
            </div>
          </article>
          <article class="docs-card">
            <h3>Voluntary donations</h3>
            <p>XT5 Control is free, with no paid features or ads. If it helps you, copy an alias or address and transfer from your wallet or exchange; there are no payment links or subscriptions.</p>
            <div class="alias-item">
              <span><b>Mercado Pago</b><small>Alias</small></span>
              <code>ignasanse</code>
              <button class="alias-copy" type="button" data-copy-alias="ignasanse" data-label="Copy alias" data-copied="Copied ✓">Copy alias</button>
            </div>
            <div class="alias-item">
              <span><b>AstroPay</b><small>User and alias</small></span>
              <code>isanseba</code>
              <button class="alias-copy" type="button" data-copy-alias="isanseba" data-label="Copy alias" data-copied="Copied ✓">Copy alias</button>
            </div>
            <div class="alias-item">
              <span><b>USDT</b><small>Ethereum (ERC20), Polygon (MATIC) and BEP20</small></span>
              <code class="is-address">0xc79c74c256EE2d1EaEF928864e9Bb9e6fA8A2C80</code>
              <button class="alias-copy" type="button" data-copy-alias="0xc79c74c256EE2d1EaEF928864e9Bb9e6fA8A2C80" data-label="Copy address" data-copied="Address copied ✓">Copy address</button>
            </div>
          </article>
        </div>
      </section>
  `;
}
