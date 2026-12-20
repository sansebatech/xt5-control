# XT5 Control

<p align="center"><img src="brand/emblema.png" alt="XT5 Control" width="360"></p>


[Leer en español](README.md) · [English documentation](docs/en/app.html) · [Changelog](CHANGELOG.md) · [Web changelog](https://sansebatech.github.io/xt5-control/en/changelog/)

Control center and route planner for a **Vortex XT5 Dual Pro** electric scooter (formerly ScooterMaps). It shows live status over Bluetooth LE, estimates range and plans routes with time and battery tailored to the scooter.

> Independent open source project (MIT): not affiliated with Vortex or MAXWHEEL. Brands belong to their owners. BLE telemetry from the EROBOT module is read-only.

**Open source (MIT):** https://github.com/sansebatech/xt5-control · **Public website:** https://sansebatech.github.io/xt5-control/ · **Voluntary donations (copy an alias or address and transfer):** Mercado Pago `ignasanse` · AstroPay user and alias `isanseba` · USDT (Ethereum ERC20, Polygon MATIC or BEP20) `0xc79c74c256EE2d1EaEF928864e9Bb9e6fA8A2C80`

<p align="center"><img src="docs/capturas/en/garaje-real.png" width="230" alt="XT5 Control garage with real battery and XT5 states"></p>

<p align="center"><img src="docs/capturas/en/planificacion.png" width="640" alt="Route planner in XT5 Control"></p>

<p align="center"><img src="docs/capturas/en/recorrido.png" width="640" alt="Result with time, battery, alternatives and map"></p>

<p align="center"><img src="docs/capturas/en/resumen-ejemplo.png" width="230" alt="Trip summary with map, times and real consumption"> <img src="docs/capturas/en/ajustes.png" width="230" alt="XT5 Control settings tabs"></p>

<p align="center"><img src="docs/capturas/en/mapa.png" width="230" alt="Free map tab"> <img src="docs/capturas/en/pc-panel.png" width="420" alt="PC mode with live status, map and trips"></p>

## What it does

- **Free map**: **Map** tab in the bottom bar with the full-screen interactive map to drag and zoom with your fingers, look around, search places and use them as a trip **destination**, and recenter on yourself with **My location**; works anytime (also with the active offline area and during a trip).
- **Garage** (main screen): real battery, voltage, cells, estimated range, odometer, lights, lock, traction, brake, mode and speed limit. Includes **Connect EROBOT**, **Try demo** and favorite places with one tap.
- **Place search** with autocomplete (Photon), geolocation and point picking by clicking the map.
- **Single-leg or multi-stop routes**. With two or more visits you can optimize stop order (exact TSP with OSRM bike matrix) and/or return to the start.
- **Three route alternatives** for single-leg trips, with priorities:
  - Balanced (BRouter `trekking` with slope cost).
  - Fast (`fastbike`, speed-pedelec profile).
  - Safe (`safety`, avoids main roads).
  - Range (`trekking` with strong uphill/downhill penalty).
- **XT5 physical model**: mass, power, aerodynamics, rolling resistance, efficiency, cold, wind, traffic lights, crossings and surface. Time includes waiting; battery is accumulated stop by stop.
- **MapLibre map** with the route colored by estimated speed, faded alternatives and A / 1..n / B markers.
- **Details**: battery warnings, slopes, avenues without bike lane, cobblestones or stairs; breakdown by road type; grouped leg list; interactive elevation and battery chart.
- **Save routes** on the device (up to 20), reopen them without recalculating and delete them. **Export GPX** with waypoints and track.
- **Trip** (APK): foreground GPS recording with the screen off, ETA per stop, voice and vibration cues, arrival cue when the last stop is reached even if the actual route is shorter than planned, warning and automatic rerouting if you go off route (discarding impossible GPS jumps). The map opens full screen and interactive with your location, route and zoom controls; the summary has an enlargeable map (Recorded and Plan together or separately), expandable “View consumption”, “Trip data”, chart, plan comparison and GPX/CSV export. With no active trip, the **Trip** tab lists saved trips and each one opens in full detail.
- **Live telemetry over Bluetooth LE**: connect the `EROBOT` module from the Garage (native Bluetooth in the APK or Web Bluetooth in Chrome/Edge). Use real battery in calculations and recalculate the route with the current reading.
- **PC mode** (built into the APK): the phone runs a local Wi‑Fi server and the PC opens it in Chrome, Edge or Firefox with **Status**, **Trips**, **Plan** and **Planned** tabs, with nothing to install on Windows. See live status, trips with interactive map, plan or edit trips by picking A, B, C… points and switch light/dark theme or Spanish/English.
- **Alarm alert** (APK): when the locked scooter reports its alarm in frame `0x21` (byte 4), the app vibrates, shows a notification and an on-screen warning as long as it stays connected over Bluetooth. In **Settings → Scooter → Scooter alerts** you can enable the **siren** and choose whether it sounds and/or vibrates and how long it lasts (15 s, 30 s, 1 min or 2 min); it stops with “Silence” in the notification or red banner, with **Stop siren**, by turning it off or when the duration ends. There are also the **connection-lost alert** (no alert when you disconnect manually with Disconnect EROBOT), test buttons and the experimental **Turn alerts on the watch** option, which works with any smartwatch or band that receives phone notifications (for example through Zepp): 1 notification for a left turn, 2 in quick succession for right and 3 in quick succession for arrival, almost instant (120 ms apart) and clearing themselves from the notification bar after 4 seconds, each with its own test button.
- **Settings**: light/dark/system theme, Spanish/English language, minimum battery reserve, voice and vibration, favorite places, battery health with **range calibration** (real trips + Field tests CSV, range and uncertainty), maintenance and charge reminders, safety, **adaptive low power mode** (GPS/BLE), **experimental parking watch**, **export all trips** (CSV/GPX/ZIP), **import trips** from a backup, JSON backup, optional updates and offline maps (rename areas, date/coverage and warning when none is saved). Everything stays on the device; no backend or accounts. The limited web version lives at `/app/`.

## How to run it

Requirements: Node.js 20.19+ (tested with 24) and npm.

```bash
npm install
npm run dev
```

Open `http://localhost:5173`.

For live telemetry use Chrome or Edge (Android or Windows): Web Bluetooth is not available in Safari/iOS or Firefox. `localhost` is already a secure context; if you open the app from the phone against the laptop IP, serve it over HTTPS (or enable that origin as secure in Chrome). Without the scooter at hand, **Try demo** generates simulated data.

```bash
npm run build       # type check + production build in dist/
npm run preview     # serves the build at http://localhost:4173
npm test            # model, optimizer, BRouter and BLE telemetry tests
```

## Open source publication

The project is public under the MIT license (`LICENSE`). The static site lives in `site/` (ES/EN pages with SEO/GEO, downloads, documentation at `docs/app.html` and `docs/en/app.html`, `robots.txt`, `sitemap.xml`, `llms.txt` and `updates.json` manifest) and is published on GitHub Pages with `.github/workflows/deploy.yml`: the root at `/`, web app at `/app/` (built with `VITE_BASE=/xt5-control/app/`) and docs at `/docs/app.html` (ES) and `/docs/en/app.html` (EN).

```bash
npm run build       # web app
npm run build:site  # assembles dist-site/ (pages + app + docs)
npm run site        # regenerates pages with asset hashes and assembles the site
```

The web app runs locally with `npm run dev`; the main distribution is the **Android APK with its built-in PC mode**. Download links on the site point to GitHub Releases (`xt5-control-1.1.25.apk` and previous versions). The former desktop `.exe` is discontinued.

The public site is regenerated with `node scripts/generate-site.mjs` (ES/EN pages, sitemap, `updates.json` and `llms.txt` from `scripts/site-shell.mjs`, `scripts/site-content-es.mjs` and `scripts/site-content-en.mjs`) and assembled with `npm run build:site`. All pages share a control-center-style shell with an open tab stack and no-reload navigation in `site/app.js` while still being static, indexable HTML files.

### Simple, private analytics

- **Pageviews and clicks:** `site/analytics-config.js` + `site/analytics.js` (copied automatically to `dist-site/` by `build:site` and included on the ES/EN landings, ES/EN downloads and ES/EN docs). They use **GoatCounter** (free, no cookies or personal data; ~3 KB) with code `sansebatech` → `https://sansebatech.goatcounter.com/`. Click events `descarga-apk`, `github` and `docs` are tracked automatically (via `data-track` or by inspecting the link) and nothing is sent from `localhost` or `file://`. Setting `goatcounter: ''` disables any external script.
- **Download counter (no account needed):** `/descargas/` and `/en/descargas/` show the cumulative APK downloads from GitHub Releases using the public GitHub API with a 10-minute `sessionStorage` cache. Disable it with `githubDownloads: false` in `site/analytics-config.js`. Note: the unauthenticated API is limited to 60 requests per hour per IP; the cache is enough for normal use.

## Android APK

The APK is built with Capacitor 9 from `android/`:

```bash
npm run build
npx cap sync android
cd android && gradlew.bat assembleDebug
```

Requires JDK 21 and Android SDK (platform 37.0 + build-tools 37.0.0). The APK is written to `android/app/build/outputs/apk/debug/app-debug.apk`.

### Requirements, compatibility and quick start

- **Phone:** Android 8.0 (API 26) or newer, Android 10+ recommended. Works on any brand (Samsung, Motorola, Xiaomi, etc.; not iPhone). Requires GPS and an updated Android System WebView; Bluetooth LE is optional (only for XT5 telemetry). Internet is used to save an offline area, check weather and look for optional updates; afterwards the saved area works in airplane mode and without a SIM card. Space: ~50 MB for the app + ~1–16 MB per saved offline area. Offline voice requires an installed TTS engine.
- **Real-world testing:** field tests (BLE, screen-off recording and rerouting) were done on an OPPO A53s running Android 12 / ColorOS 12.1. On other brands background battery management may vary: allow “unrestricted” and auto-start in Settings → Permissions and battery.
- **Usage:** install APK → open and grant permissions → **initial setup** (weight and usual luggage, always editable in **Settings → Scooter → Weight and luggage**) → **guided tutorial** through the real screens: first shows how to connect EROBOT, then Garage, Map, Route, Trip, offline map (asks **“Want to save an offline map?”** and opens the area picker), Settings and PC mode → **Route** (origin, destination and stops; calculate) → **Start trip** (screen off; on detour it vibrates, speaks and recalculates) → **Summary** (map, battery, share/export GPX/CSV) → **Settings → Data and backup → Create backup** to take trips to the PC panel. Full guide in `docs/app.html` (ES) and `docs/en/app.html` (EN), and at `/docs/app.html` · `/docs/en/app.html`.

### Language, voice, favorites, ETA and backup (APK)

- **Spanish / English**: `src/lib/i18n.ts` (no dependencies). Follows the system language by default (`navigator.language` starting with `es` → Spanish; otherwise English) and can be forced in Settings → Language (System / Español / English). Persists in `localStorage['xt5.lang']` and updates `<html lang>`. The shared web/APK interface (Garage, Route, Trip, Settings, planner, results, modals, notices and the public ES/EN site) is translated.
- **Offline voice and vibration**: Settings → Voice and vibration (enabled by default). “Test voice” calls `Xt5Native.speak` and reports whether the TTS engine is ready. Starting a trip sends `voiceEnabled` and `lang` to `startTrip`; turn cues (`turns`) include street names when OSM/BRouter/offline graph provide them (`RouteSegment.streetName`). `speechSynthesis` is used as web fallback. If voice is enabled and TTS does not respond when starting a trip, Settings shows a notice.
- **Frequent places**: `src/lib/places.ts` (`localStorage['xt5.favorites.v1']`) with Home (kind `home`, automatically migrated from `xt5.home`), Work and custom places. Garage chips (one tap: current GPS → forced offline routing → ready result), “+ Add place” (offline search, use current location or pick on map), management in Settings and favorite chips as destination in the planner. “Go home” remains available in Trip and Summary.
- **Arrival clock (ETA)**: when starting a planned trip, `xt5.activePlan.v1` stores each stop name and cumulative distance (`leg.endM`). Active Trip shows ETA for each stop and destination using `recentAvgSpeedKmh` (> 2 km/h), otherwise current speed, otherwise average; when stopped it keeps the last known ETA. Recalculated every second. Summary shows actual estimated pass times from the recorded track.
- **Battery health and maintenance**: `src/lib/batteryHealth.ts` computes weighted real average consumption, equivalent range (648 usable Wh ÷ Wh/km), per-trip trend and estimated pack health from voltage sag under load (explicitly labeled as an estimate). `src/lib/maintenance.ts` (`xt5.maintenance.v1`) stores services/notes and reminds tire pressure every 150 km and brakes every 300 km based on the real BLE odometer and the logged services (it does not invent remaining km when there is no scooter reading or no logged services).
- **Share trips and backup**: in Summary, “Share” builds a trip text (`shareText` in APK, `navigator.share`/clipboard on web) and “Export GPX/CSV” uses `saveTextFile` in APK or a blob download on web. In Settings, “Create backup” generates `xt5control-backup-YYYYMMDD.json` with version, date, native trips (with track), favorites, settings, maintenance, safety, theme/language/voice (excludes the PC sync token). "Restore backup" validates version and restores preferences/places; on the APK it also imports missing native trips with id, safe filename, track and size validation. Saved trips can be **deleted** from the trip summary, Settings → Scooter → Battery health (Latest trips) and PC mode → Trips, always with confirmation.
- **Minimum battery reserve**: preference from 5 to 40 % (default 15 %) in Settings. If final battery falls below it, a `below-reserve` warning appears and offline results include a “Savings” block comparing D 15 km/h, 25 km/h limiter and the current cap.
- **Diagnostics and support**: Settings shows a monospaced report (app/Android, permissions, BLE, GPS/last trip, offline mode, offline map, saved trips, voice and last errors in `xt5.lastErrors.v1`) with Copy/Share buttons. No tokens or exact location included.
- **Safety**: local `xt5.safety.v1` log when `lockedMoveCount` increases during a trip: alert vibration, notice in Active Trip and list in Settings. Visible disclaimer: the real XT5 alarm bit is not confirmed; this is movement/speed detection while locked.
- **New `localStorage` keys**: `xt5.lang`, `xt5.favorites.v1`, `xt5.activePlan.v1`, `xt5.maintenance.v1`, `xt5.safety.v1`, `xt5.voiceEnabled`, `xt5.vibrateTurns`, `xt5.voiceUnavailable`, `xt5.lastErrors.v1`, `xt5.lastOdometer.v2` (real BLE readings only; the demo never saves the odometer and the old `xt5.lastOdometer` key is discarded). `xt5.home` stays synced with Home and existing `scootermaps.*` keys are kept.

### Offline map: pick an area on the map (no catalog, no embedded maps)

The base APK **embeds no maps, catalog or default city**: it weighs ~11 MB and ships only the app. It starts on a general view of Argentina (or your location) and works for online planning anywhere; to work offline, in **Settings → Maps** tap **“Choose area on map”**, frame the area and the app downloads OSM raster tiles, `graph.json`, `places.json` and `meta.json` into `files/maps/zona-<id>/`. You can save several areas, switch the active one or delete them. Tiles are served to MapLibre via the `xt5pack://` protocol through the native bridge, and the native trip router reads the active area graph.

- Physics-based range/route planning calibrated for the XT5 (48 V 15 Ah, 1600 W dual motor, 32 kg).
- **First run:** on first launch the app asks for rider weight and usual luggage; then the guided tutorial walks through the real app (connect EROBOT, Garage, Map, Route, Trip, Settings and PC) and in the map step asks **"Want to save an offline map?"**. Choosing "Choose area on map" closes the tutorial and opens the picker; choosing "Not now" leaves it available in Settings → Maps. `ApkOfflineMapCard` replaced the old pack catalog card.
- **Area picker (like Google Maps):** `ApkCustomZoneModal` opens MapLibre with place search, a “My location” button and automatic centering on the current location when GPS is available. The visible frame defines the bbox; estimated tiles, km², MB and max zoom are shown. Limits: adaptive 11–16 zoom levels, up to 1200 tiles and 0.12 deg² (~1200 km²). In large areas the highest zooms are dropped (16, then 15…) until within budget, keeping streets, places and routing. On confirm, the app queries streets and places from Overpass (`overpass-api.de` via GET with retries), builds `graph.json`/`places.json` (`src/lib/customZone.ts`) and calls the native `saveCustomMapPack` plugin, which downloads PNG tiles with User-Agent, 2 threads, rate limit and retries, writes `pack.json`/`meta.json` and saves the area in `files/maps/zona-<id>/` (progress via `getCustomMapPackProgress`). It becomes active and supports offline search, routing and rerouting.
- **Custom area tests:** `src/lib/customZone.test.ts` verifies tiles, limits, Overpass queries, graph/places building and id generation; real device large-area testing is still pending.
- **Data:** © OpenStreetMap contributors (ODbL). Download needs internet; afterwards it works without a SIM.
- On the web, graph and places are stored in `localStorage` for basic offline routing; full offline tiles live in the APK.
- In offline mode the calculation uses the XT5 physical model over the active area streets, without real slopes (0 m elevation). Outside coverage it shows the matching error.
- With no SIM, no Wi‑Fi and airplane mode on: map, search, route calculation and **automatic in-trip rerouting** use only the saved area.

### Automatic rerouting during trips

- Tapping **Start trip** with a planned route sends the native service `routeGeometry`, `stops` (name, kind, coordinates and `atM`), `preference` and planned average speed.
- The foreground service (`Xt5TripService`) projects every GPS fix onto the active polyline. If lateral distance exceeds 28 m for 3 consecutive seconds while moving (ignores stopped/traffic lights, GPS accuracy > 45 m and a 10 s initial grace period), it confirms a detour or missed street.
- Immediate notice: alert vibration pattern + offline voice “Te desviaste, recalculando” / “You're off route, recalculating” + updated fixed notification.
- `Xt5OfflineRouter` (pure Java inside the APK, JUnit-tested) runs A* over the active offline area graph respecting one-way streets, with pedestrian access ≤ 120 m, chaining the current position to remaining stops and destination. It computes geometry, distance, `atM` per stop and turn cues with street names.
- On completion it replaces geometry, cues, stops, `plannedDistanceM` (traveled distance + new distance) and `plannedDurationS`; updates per-stop ETA, remaining distance and notification; exposes `routeGeometry`, `routeStops`, `rerouteCount`, `offRoute`, `rerouting` in `getTrip()`. The Active Trip screen draws the active route SVG map and shows the recalculated-route notice. If it fails (no pack or outside coverage), it warns once with a 15 s cooldown and keeps the previous route.
- Tests: `src/lib/reroute.test.ts` simulates tracks following the route, missing a turn, turning the wrong way, stopped with GPS drift and offline rerouting with stops; `Xt5OfflineRouterTest.java` tests the native router, one-way streets and a real example pack.

### Parking mode, calibration and low power

- **Parking mode** (`src/lib/parking.ts`, `xt5.parking.v1`): **Park here** button in Garage with high-accuracy GPS; saves lat, lon, accuracy, time, approximate address and battery. **P** marker on the map, **View on map**, **Directions** (plans the return from current location) and **Delete**. The experimental parking watch can optionally be armed (`xt5.parkingPrefs.v1`) only when EROBOT is connected and the scooter is locked.
- **Range calibration** (`src/lib/rangeCalibration.ts`): uses native trips and the Field tests CSV (distance-weighted observed Wh/km), compares against the physical model without changing it and shows calibrated range with an uncertainty band. Import the exported CSV in Settings → Scooter → Battery health.
- **Measurable low power mode** (`src/lib/lowPower.ts`, `Xt5LowPower.java`): when enabled GPS runs every 1.5 s while moving and 5 s while stopped (normal 1 s), and BLE scanning uses `SCAN_MODE_LOW_POWER` when no trip is active. Settings → Scooter shows the command to measure with `adb shell dumpsys batterystats --reset` and then `adb shell dumpsys batterystats > batterystats.txt`; compare with and without the mode on a phone.
- **Export and import trips**: Settings → Data exports all trips together as CSV, GPX or ZIP (`src/lib/exportTrips.ts`, stored ZIP with CRC32). Restoring a JSON backup on the APK imports missing native trips with id, path and size validation (`Xt5Native.importTrip`); existing ones are skipped.
- **Automatic reconnection**: when an EROBOT connection was active, the app retries on open or foreground (`src/lib/autoConnect.ts`, `xt5.bleAutoReconnect.v1`); manual disconnect cancels it.
- **Reminders**: low battery warning when parking (20 % or less), estimated full charge time and odometer maintenance (tires every 150 km, brakes every 300 km).

### Optional updates, open source and donations

- `src/lib/updates.ts` checks `site/updates.json` (manifest with `latest` and release history). The app notifies on launch when a new version exists; **Settings → Optional updates** shows installed version, changes, download and previous versions; it never forces the update.
- Current version 1.1.25 (versionCode 27). Site download links point to GitHub Releases (`v1.1.25`, `v1.1.24`, `v1.1.23`, `v1.1.22`, `v1.1.21`, `v1.1.20`, `v1.1.19`, `v1.1.18`, `v1.1.17`, `v1.1.16`, `v1.1.15`, `v1.1.14`, `v1.1.13`, `v1.1.12`, `v1.1.11`, `v1.1.10`, `v1.1.9`, `v1.1.8`, `v1.1.7`, `v1.1.6`, `v1.1.5`, `v1.1.4`, `v1.1.3`, `v1.1.2`, `v1.1.1`, `v1.1.0`, `v1.0.0`).
- **Settings → Open source project**, website footer and documentation show **copyable aliases and addresses** (“Copy alias” / “Copy address” button): Mercado Pago `ignasanse`, AstroPay user/alias `isanseba` and USDT on Ethereum (ERC20), Polygon (MATIC) and BEP20 networks at `0xc79c74c256EE2d1EaEF928864e9Bb9e6fA8A2C80`. No payment links; the person copies the alias or address and transfers from their wallet or exchange. There are also links to GitHub and the documentation (`/docs/en/app.html`).

### PC mode: the PC as a bigger screen (served by your phone)

The APK includes **PC mode**. Enable it in **Settings → Experimental** (or the **PC** tab) and the phone starts a local Wi‑Fi server; on the PC open the address or IP with the code in Chrome, Edge or Firefox, with nothing to install on Windows. It runs in the foreground with a fixed notification and stays active with the screen off.

- **Live status and trips:** battery, voltage, speed, odometer, lock, lights and limiter, zero start, cruise and units chips; searchable trip list with total distance, interactive map detail, GPX/CSV/JSON downloads and “Repeat this trip”.
- **Plan trips:** form with name, priority, round trip, origin, destination and optional A, B, C… stops up to 6 points; pick them by clicking the map, dragging markers, Photon search or `lat, lon` coordinates. Planned trips can be edited or removed from the PC and appear in the phone PC tab with a badge to open and calculate.
- **Theme and language:** light/dark and Spanish/English switch on the page itself, with saved preference.
- **Web version (limited):** the web app at `/app/` and the old PWA panel at `/panel/` remain available as install-free web tools, but they do not record with the screen off, do not reroute in the background and do not store full offline tiles; use **PC mode** to run the app on the computer. The former `.exe` desktop app is discontinued.

## Live telemetry (Bluetooth LE)

Integrates the parser and Web Bluetooth connection from [vortex-xt5-telemetry](https://github.com/sansebatech/vortex-xt5-telemetry) as a TypeScript module inside XT5 Control. The web and APK apps share the same interface (Garage, Route, Trip and Settings).

**Scooter note:** Vortex XT5 Dual Pro sales listings and spec sheets do not mention Bluetooth, but the tested unit includes an `EROBOT` module that transmits telemetry over Bluetooth LE in read-only mode. The app connects to that module; it does not change scooter behavior.

<p align="center"><img src="docs/capturas/en/garaje-real.png" width="230" alt="Garage with the XT5 connected live"></p>

- **How to connect**: in **Garage** tap **Connect EROBOT**. The APK uses the phone's native Bluetooth; the web app (Chrome or Edge on Android or Windows) opens the Bluetooth picker to choose `EROBOT`. Do not pair it in system settings: the module advertises a fake HID profile and Android may request a PIN that fails. Only one device can be connected to the module at a time.
- **What it shows**: battery (%), voltage, charge cells, estimated range, odometer (`0x21` bytes 8–9), lights, lock, traction (front motor), brake, mode (Walk · Eco · D · S) and speed limit (50/25 with limiter). During an active trip it shows current, maximum and average speed, distance, stops and ETA. In Settings → Diagnostics and support there is a report with permissions, BLE, GPS, trips and recent errors, without tokens or exact location.
- **Mode caps**: Walk 6 km/h · Eco 10 km/h · D 15 km/h · S 50 km/h (25 km/h with limiter on).
- **BLE mapping confirmed live on an XT5** (December 2026 session):
  - **Frame 0x20**: byte 3 = battery %; speed = `((byte 8 & 3) << 8 | byte 4) / 10` km/h; byte 7 = configured limit (50 normal, 25 with limiter); bytes 12-13 = approx. temperatures °C; byte 0 bit `0x10` = lights on; byte 1 bit `0x20` = locked, bit `0x08` = brake pressed, bit `0x40` = cruise control; byte 10 low bits `& 0x03` = mode (0 Walk · 1 Eco · 2 D · 3 S), bit `0x08` = miles, bit `0x10` = front motor on; byte 11 bit `0x80` = zero start disabled (kick start), bit `0x40` = cruise mirror.
  - **Frame 0x21**: bytes 2-3 little-endian ÷100 = voltage; **byte 4 = locked XT5 alarm signal** (0 at rest; in three real alarms with the scooter locked and still it took values 20, 70, 100 and 220); **bytes 8-9 little-endian = total odometer in km** (42 km matched the display; old byte 8 was `0x2A` = 42, and the original app read it as `byte 8 & 3` so it always showed mode D); byte 11 rose to 1–2 in one of the alarms; bytes 14-15 little-endian ÷10 = unexplained value (386.1 on the tested unit).
  - **Frame 0x22**: byte 0 = always 1 in every test; meaning unconfirmed.
  - Unexplained: fixed bit `0x02` of Flags B (frame 0x20 byte 1, present since power-on), bytes 2 and 14-17 of `0x20` at rest and bytes 14-15 of `0x21` (386.1). The locked scooter alarm was identified in `0x21` byte 4 (three real captures), with byte 11 as an auxiliary value.
- **Startup, lock and automatic lights**: the XT5 powers on locked and in Walk (6 km/h cap); unlocking with an NFC tag changes Flags B from `0x22` to `0x02` (lock bit clears). Lights may turn on by themselves via the light sensor (Flags A bit `0x10`); rear-light blinking in Walk did not appear as a byte change.
- **Real battery in the planner**: with a recent reading (under 20 s), "Tu XT5" shows "Live: 87%" with the **Use 87%** button.
- **Recalculate on the fly**: if you are viewing a route and the XT5 reports a battery different from the one used in the calculation, a notice appears with **Recalculate with real battery**, recalculating times and arrival battery with the current reading.
- **Demo**: **Try demo** simulates a looping trip with valid EROBOT frames (CRC included) through the same path as real notifications, no scooter needed. Starts in Walk mode (like the XT5 at power-on) and after 2 s switches to S to show change detection.
- **Read-only and privacy**: the XT5 broadcasts telemetry but ignores control commands. Everything runs on the device; telemetry lives in memory and there is no backend or accounts.
- **Compatibility**: on the web, Web Bluetooth requires Chrome or Edge on Android or Windows. Not available in Safari/iOS or Firefox; in those cases the app explains it and lets you use the demo. In the APK, BLE is native (`Xt5BleClient`).

### M button shortcuts (discovered by testing)

Combinations from the XT5 physical button pad. **They were discovered by testing a real XT5**: they are not official Vortex or MAXWHEEL documentation, the manufacturer does not publish them and they may vary by scooter version. The app only reads status over Bluetooth; changes show up in **Garage** (Limiter, Zero start/Kick start, Cruise, Lights, mode) and on the PC mode page. The same table is in the app (**Settings → Scooter → Shortcuts**) and on the website (`/historia/#atajos`).

- **M button:** press and hold turns on/off; 1 press changes mode (Walk → Eco → D → S); 2 presses front motor (dual/rear); 3 presses km/miles; 4 presses zero start (if off you must kick off with your foot); 5 presses cruise control; 6 presses trip/odometer; 9 presses shows C0 to pair NFC.
- **Brake + M:** 5 + brake toggles the 25 km/h limiter in S mode; 10 + brake resets the limiter; 11 + brake same as 10; **8 + brake is a factory reset and unpairs NFC tags (do not use in tests)**.

## Where data comes from

No API keys or own servers. The app calls public CORS services directly from the browser:

| Use | Service | Notes |
|---|---|---|
| Routing, bike lanes, surface and elevation | [BRouter](https://brouter.de/brouter) over OpenStreetMap | Profiles `trekking`, `fastbike`, `safety`; elevation parameters via `profile:*`. |
| Stop order | [OSRM bike](https://routing.openstreetmap.de/) `table` | Duration and distance matrix; falls back to straight-line distance if it fails. |
| Search and reverse geocoding | [Photon](https://photon.komoot.io/) | No configurable language; toponyms may come in English. |
| Current weather | [Open-Meteo](https://open-meteo.com/) | Temperature, wind, rain and weather code. On failure: 20 °C and no wind. |
| Base map | [OpenFreeMap](https://openfreemap.org/) `positron` style | © OpenFreeMap, © OpenMapTiles, © OpenStreetMap. |
| Scooter telemetry | XT5 `EROBOT` BLE module (Web Bluetooth) | Local and read-only. No backend. |
| Fonts | Fontsource | Oxanium Variable and DM Sans Variable, bundled. |

They are public demo services: if BRouter or OSRM are down or rate-limit requests, the app shows an error and you can retry. For heavy use, self-host BRouter/OSRM or use a provider with a key.

## Vortex XT5 Dual Pro specifications

Taken from the [Mixshop](https://mixshop.com.ar/productos/monopatin-scooter-xt5-pro-electrico-4-speed-todo-terreno-vtx-kla5y/) listing:

| Item | Value |
|---|---|
| Motors | 2 × 800 W brushless (1600 W total) |
| Battery | 48 V, 15 Ah lithium (720 Wh) |
| Top speed | 50 km/h |
| Declared range | 45 to 50 km |
| Weight | 32 kg |
| Max load | 120 kg on that listing (other listings say 150 kg) |
| Wheels | 11-inch tubeless |
| Max slope | 20° |
| Charger | 54.6 V, 2 A; full charge 7 h |
| Modes | 4 modes on the display |

The app uses 120 kg as the rider + luggage validation limit and 32 kg as scooter mass. If your unit declares something else, the calculation can be adjusted with your weight/luggage, but XT5 mass stays fixed.

## Time and battery model

The model lives in `src/lib/scooter.ts`. It is a calibrated estimate, not a factory measurement.

- **Total mass** = 32 kg + rider + luggage.
- **Usable battery** = 720 Wh × 90 % × health × temperature factor. Factor drops up to 28 % in extreme cold.
- **Consumption** = mechanical energy / efficiency (78 %) + 30 W auxiliary + start energy at lights and crossings. No regeneration downhill.
- **Aerodynamics**: CdA 0.60 m², air density by temperature; wind is projected onto each leg's direction. Headwind or tailwind adds or subtracts.
- **Rolling resistance**: Cr 0.016, increased in cold.
- **Power**: if demand exceeds the 1600 W motor (× 78 % mechanical efficiency), speed drops by solving power-speed equilibrium. Steep climbs become slower and consume more.
- **Base speeds**: capped by chosen pace (25, 35 or 50 km/h) and road/surface type. Reference values: bike lane = cap; avenue with bike lane = up to 40; residential street = up to 30; service = 20; path = 18; sidewalk = 12; stairs = 2.5. Cobblestone ×0.72, gravel ×0.62, loose terrain ×0.45.
- **Traffic lights and crossings**: 12 s per light, 4 s per crossing, 3 s per stop sign, 1.5 s per yield, 1 s per speed bump. Events closer than 35 m are counted once (in OSM the same crossing often has two consecutive nodes). Starting adds energy.
- **Elevation**: BRouter provides SRTM heights; smoothed with an 80 m Gaussian kernel to avoid turning 1 m noise into unrealistic slopes. Elevation difference and slopes are approximate.
- **Reserve**: warns when arriving with less than 10 %, recommended reserve is 15 %. If not enough, it computes missing Wh and minutes to charge with the 2 A charger (≈100 W effective). If even full battery is not enough, it indicates an intermediate charge is needed.
- **Departure time and rain**: in “Your XT5” you pick “Leave now” or a scheduled time (up to 7 days ahead). Open-Meteo returns current weather or the nearest hourly forecast; with rain, rolling resistance rises up to 22 %, efficiency drops up to 8 % and speed drops up to 7 %, with a rain warning in the results.
- **Reconnection and consumption per leg**: if the Bluetooth link drops, the EROBOT is searched again automatically with growing delays (Android and web) and a “Reconnecting” state; during a planned trip the app records battery, distance and Wh/km between stops and shows them in the summary and Battery health.

Reference calibration with 75 kg rider, 5 kg luggage, 20 °C, no wind, flat asphalt and no lights: at constant 25 km/h consumption is about 13.7 Wh/km and range ≈ 47 km, within the declared 45–50 km. At constant 50 km/h range drops to ≈ 20 km. In the city, with lights and braking, real range at 25 km/h is usually 35–40 km. These are model calculations, not promises.

### Legal limit (reference)

The app **has no fixed city or preloaded maps**: the online map starts showing Argentina and you can plan anywhere using public services. To use it offline, choose an area on the map from Settings → Maps. In the City of Buenos Aires, **Law 6164** sets a maximum of **25 km/h and 500 W** for electric scooters; shown for reference only. The XT5 declares 1600 W and 50 km/h. The app lets you calculate with 25, 35 or 50 km/h caps, but does not decide for you and does not replace current local regulations: check your municipality's rules. Wear a helmet, use lights and ride at an appropriate pace.

## Structure

```
src/
  App.tsx                 Main state, calculation, modals, map and persistence
  navigation.ts           Navigation sections (Garage, Route, Trip, Settings)
  hooks/
    useTelemetry.ts       Web Bluetooth/native connection, demo and telemetry state
    useNative.ts          Theme, native trips and Android plugin
  components/
    MapView.tsx           MapLibre, route layers, markers, map picking and offline tiles
    PlanningPanel.tsx     Waypoint form, favorites, priorities and CTA
    ResultsPanel.tsx      Time/battery hero, options, tabs, alerts and live recalculation
    RouteChart.tsx        SVG elevation and battery chart with tooltip
    WaypointInput.tsx     Autocomplete, keyboard, geolocation and pin
    ScooterControls.tsx   Battery, pace, conditions and live real battery
    FavoriteModal.tsx     Frequent places (Home, Work, custom)
    SavedTripsModal.tsx / SaveTripModal.tsx
    Icons.tsx             Built-in icon set
    apk/
      ApkGarage.tsx       Garage: real battery, cells, statuses and favorites
      ApkTrip.tsx         Active trip, ETA per stop, summary and export
      ApkSettings.tsx     Settings: theme, language, reserve, voice, backup, diagnostics, maps
      ApkOfflineMapCard.tsx / ApkCustomZoneModal.tsx
      ApkBatteryCard.tsx / ApkMaintenance* / ApkSafetyCard.tsx
  lib/
    scooter.ts            Physical model, leg grouping and alerts
    brouter.ts            Profiles, URL and message/geometry parser
    planner.ts            Alternatives orchestration, multi-leg and ranking
    optimizer.ts          OSRM table + exact TSP (Held-Karp)
    telemetry.ts          EROBOT BLE parser (CRC-16, frames, decoding)
    telemetryStore.ts     State, samples, CSV, change diagnostics and observed consumption
    telemetryDemo.ts      Simulated trip with valid frames for the demo
    i18n.ts               Spanish/English texts
    eta.ts / reroute.ts / offlineRouting.ts / offlineSearch.ts
    mapPacks.ts / customZone.ts / offlineData.ts / offlineMode.ts
    backup.ts / places.ts / prefs.ts / maintenance.ts / safety.ts / range.ts
    updates.ts / site.ts / fileOps.ts / voice.ts / pcSync.ts
    geocoding.ts / weather.ts / gpx.ts / storage.ts / format.ts
  web-bluetooth.d.ts      Minimal Web Bluetooth types
  styles.css / control.css / instrument.css / apk.css
```

## Tests

- `npm test` runs 190 tests in 36 files: physical model (range at 25 km/h, speed cap, climbs, duplicate traffic lights, insufficient battery and charging, cold, rain, multi-stop, optimal order), weather and departure time (`weather.test.ts`: current weather, nearest hourly forecast, rain intensity, departure sanitizing), EROBOT BLE protocol (CRC, captured frames, reassembly, error recovery, mode caps and decoding of every confirmed live state), telemetry store (limits, CSV, range, observed consumption, changed-byte detection and capture export), simulated demo (starts in Walk and switches to S), quick range estimate (25/50 km/h calibration, 1 vs 2 motors, weight and cold), BRouter URL/parser, optimizer, offline routing/search, i18n (system language detection, switch and complete es/en dictionaries), frequent places and Home migration, battery health, maintenance, stop ETA, JSON backup, minimum battery reserve with savings comparison, detour/offline reroute detection (simulated tracks missing a turn), optional updates (version comparison and history), site analytics (`analytics.test.mjs`: optional GoatCounter, events and GitHub download counter), custom offline area (`customZone.test.ts`: tiles, adaptive limits, Overpass, graph/places), field tests (`fieldTests.test.ts`), parking watch preferences (`watch.test.ts`), alarm prefs and siren duration (`alarmPrefs.test.ts`), real-only last odometer (`prefs.test.ts`) and location-biased Photon search params (`geocoding.test.ts`). Java tests (`gradlew testDebugUnitTest`) cover the native `Xt5OfflineRouter` with a synthetic graph, one-way streets and a real example pack, and the experimental watch logic `Xt5WatchLogic` (unlock, disconnect, voltage drop, battery and RSSI).
- The full flow was tested with real Chrome: search, keyboard selection, calculation, alternatives, tabs, tooltip, save, GPX, settings, example and map picking. The smoke script used during development is not part of the bundle.
- The current interface (Garage, Map, Route, Trip, PC and Settings, the same on web and APK) was checked in real Chrome on desktop (1440×900) and mobile (360×800), in dark and light themes, with the demo, route planner, example summary with map and planned route, settings and diagnostics, with no console errors or horizontal overflow. PC mode (Status, Trips, Plan and Planned tabs, light/dark theme, search and editing) was tested in real Chrome with sample data and on the phone with a real EROBOT.

## Known limitations

- BRouter is a bicycle router: it does not know local scooter restrictions or legal speed limits per street. Avenue warnings and the legal limit are guidance only.
- The hourly forecast covers up to 7 days and requires a connection; offline calculations use 20 °C and no wind. The rain penalty is a physical approximation, not a measurement.
- Turn-by-turn navigation and automatic rerouting work with the active saved offline area (in the APK); outside its coverage the previous route is kept and a warning is shown. To share the route in other apps you can also export GPX.
- BRouter routing does not account for real traffic light timing; we use an average wait. At rush hour it may fall short.
- Range is a physical estimate; real battery condition, tire pressure and riding style can change it significantly.
- BLE telemetry is only available in Chrome/Edge (Android or Windows) and is read-only. The EROBOT protocol was reverse-engineered: some raw fields may vary between units. Battery arrives in 1 % steps and odometer in 0.1 km, so observed consumption is approximate.
- The `0x22` frame status code and raw bytes have no confirmed meaning on this unit.
- The XT5 state mapping was confirmed in a live session (NFC lock/unlock, modes, lights, brake, front motor, miles, zero start, cruise, limiter and `0x21` bytes 8-9 odometer). The locked scooter alarm was identified in `0x21` byte 4 (values 20–220 in three real captures). Still unexplained: fixed bit `0x02` of Flags B, frame 0x22 code (always 1) and bytes 14-15 of `0x21` (386.1).
- Displayed temperature (35 / 33 °C) did not change during the resting test; kept as approximate bytes 12-13.
- The BLE connection retries automatically if dropped while the connection is still wanted; if the scooter turns off or moves too far away, retries continue until cancelled from the Garage. Telemetry data is not persisted between sessions.
- Estimated pack health is a conservative approximation from voltage sag under load (not a capacity measurement). The **locked XT5 alarm alert** uses byte 4 of frame `0x21` (captured in three real alarms with values from 20 to 220) and requires the EROBOT connected within Bluetooth range; if the phone moves away or the system closes the app, there is no alert. It does not distinguish the cause of the alarm.
- Native trips in a backup are imported into the APK when missing (id, path and size are validated); on the web only preferences, places, settings and maintenance are restored. Voice requires a TTS engine installed on Android.

## Possible next steps (prioritized)

1. **Validate on the street and calibrate range with real rides:** use Settings → Data → Field tests, collect 10–20 real rides with BLE and export the real-trips CSV; compare estimated vs. real Wh/km, final battery and range. Then adjust the model with that observed consumption and show an uncertainty range instead of a single number.
2. **Close the pending physical tests on the OPPO:** large custom area (~20×20 km, ~40 km range) with offline routing; real detour with the screen off (vibration, voice “You're off route, recalculating”, notification, ETA and map); parking watch with the real scooter (unlock and 2–3 quiet alarms to confirm the voltage-drop heuristic and tune the threshold).
3. **Measurable low-power mode:** reduce GPS/BLE frequency when stopped or outside an active trip and measure phone drain with `batterystats`; document the real savings.
4. **Validate PC mode on real computers:** test Chrome, Edge and Firefox on Windows, Linux and macOS with the tabs, light/dark theme and planner; the former desktop `.exe` is discontinued.
5. **SEO:** add the Google Search Console verification code and submit the sitemap.
6. **Optional:** stops with programmable charging time; own or serverless backend for BRouter/OSRM; rename saved offline areas; warn when the online map is used without any saved offline area.

## Reporting bugs and suggestions

- **GitHub Issues:** https://github.com/sansebatech/xt5-control/issues/new/choose (bug or feature forms; you can write in Spanish or English).
- **In the app:** Settings → Diagnostics and support → **Report a bug or suggestion**. You can also copy or share the diagnostics report (it does not include tokens or your exact location).
- **On the site:** the “Report a bug or suggestion” link is in the footer and in the FAQ.

---

Developed by [SansebaTech AR](https://ar.sansebatech.com).
