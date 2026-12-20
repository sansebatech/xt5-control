# XT5 Control

<p align="center"><img src="brand/emblema.png" alt="XT5 Control" width="360"></p>

[Read in English](README.en.md) · [English documentation](docs/en/app.html) · [Changelog](CHANGELOG.md) · [Novedades en la web](https://sansebatech.github.io/xt5-control/novedades/)

Centro de control y planificador de recorridos para un **Vortex XT5 Dual Pro** (antes ScooterMaps). Muestra el estado en vivo por Bluetooth LE, calcula autonomía y planifica rutas con tiempo y batería ajustados al monopatín eléctrico.

> Proyecto independiente y open source (MIT): no está afiliado a Vortex ni a MAXWHEEL. Las marcas pertenecen a sus dueños. La telemetría BLE del módulo EROBOT es de solo lectura.

**Open source (MIT):** https://github.com/sansebatech/xt5-control · **Web pública:** https://sansebatech.github.io/xt5-control/ · **Donaciones voluntarias (copiar alias o dirección y transferir):** Mercado Pago `ignasanse` · AstroPay usuario y alias `isanseba` · USDT (Ethereum ERC20, Polygon MATIC o BEP20) `0xc79c74c256EE2d1EaEF928864e9Bb9e6fA8A2C80`

<p align="center"><img src="docs/capturas/es/garaje-real.png" width="230" alt="Garaje de XT5 Control con batería real y estados del XT5"></p>

<p align="center"><img src="docs/capturas/es/planificacion.png" width="640" alt="Planificador de rutas en XT5 Control"></p>

<p align="center"><img src="docs/capturas/es/recorrido.png" width="640" alt="Resultado con tiempo, batería, alternativas y mapa"></p>

<p align="center"><img src="docs/capturas/es/resumen-ejemplo.png" width="230" alt="Resumen de viaje con mapa, tiempos y consumo real"> <img src="docs/capturas/es/ajustes.png" width="230" alt="Ajustes de XT5 Control por pestañas"></p>

<p align="center"><img src="docs/capturas/es/mapa.png" width="230" alt="Pestaña Mapa libre"> <img src="docs/capturas/es/pc-panel.png" width="420" alt="Modo PC con estado en vivo, mapa y viajes"></p>

## Qué hace

- **Mapa libre**: pestaña **Mapa** en la barra inferior con el mapa interactivo a pantalla completa para arrastrar y hacer zoom con los dedos, mirar alrededor, buscar lugares con su buscador y usarlos como **destino** de un viaje, y volver a tu ubicación con **Mi ubicación**; sirve en cualquier momento (también con la zona offline activa y durante un viaje).
- **Garaje** (pantalla principal): batería real, voltaje, celdas, autonomía estimada, odómetro, luces, bloqueo, tracción, freno, modo y límite de velocidad. Incluye **Conectar EROBOT**, **Probar demo** y lugares frecuentes con un toque.
- **Buscador de lugares** con autocompletado (Photon), geolocalización y selección de puntos haciendo clic en el mapa.
- **Rutas de un tramo o con paradas**. Con dos o más visitas podés optimizar el orden (TSP exacto con matriz ciclista de OSRM) y/o volver al punto de partida.
- **Tres alternativas de ruta** cuando el recorrido es de un solo tramo, con prioridades:
  - Equilibrada (BRouter `trekking` con costo de pendientes).
  - Rápida (`fastbike`, perfil de speed pedelec).
  - Segura (`safety`, evita vías principales).
  - Autonomía (`trekking` con fuerte penalización de subidas y bajadas).
- **Modelo físico del XT5**: masa, potencia, aerodinámica, rodadura, eficiencia, frío, viento, semáforos, cruces y superficie. El tiempo incluye esperas; la batería se acumula parada por parada.
- **Mapa MapLibre** con la ruta coloreada según velocidad estimada, alternativas tenues y marcadores A / 1..n / B.
- **Detalle**: alertas de batería, pendientes, avenidas sin ciclovía, adoquín o escaleras; reparto por tipo de vía; lista de tramos agrupados; gráfico interactivo de altura y batería.
- **Guardar recorridos** en el dispositivo (hasta 20), abrirlos sin recalcular y eliminarlos. **Exportar GPX** con waypoints y track.
- **Viaje** (APK): grabación con GPS en primer plano y pantalla apagada, ETA por parada, voz y vibración para giros, aviso de llegada al alcanzar la última parada aunque el camino real sea más corto que el plan, aviso y reruteo automático si te desviás (descartando saltos de GPS imposibles). El mapa se amplía a pantalla completa e interactivo con tu ubicación, ruta y controles de zoom; al terminar muestra el resumen con mapa ampliable (Recorrido y Plan juntos o separados), «Ver consumo» desplegable, «Datos del viaje», gráfico, comparación con el plan y exportación GPX/CSV. Sin viaje activo, la pestaña **Viaje** lista los viajes guardados y cada uno se abre en detalle.
- **Telemetría en vivo por Bluetooth LE**: conectá el módulo `EROBOT` del XT5 desde el Garaje (Bluetooth nativo en el APK o Web Bluetooth en Chrome/Edge). Usá la batería real en el cálculo y recalculá el recorrido con la lectura actual.
- **Modo estacionamiento** (Garaje): guardá la ubicación exacta donde dejaste el scooter con GPS de alta precisión (coordenadas, precisión, hora y batería), mirá el marcador **P** en el mapa, planificá el regreso con **Cómo llegar**, borralo cuando lo muevas y recibí aviso de batería baja al estacionar. Opcionalmente arma la vigilancia experimental.
- **Modo PC** (incluido en el APK): el teléfono crea un servidor local en la Wi‑Fi y la PC lo abre en Chrome, Edge o Firefox con pestañas de **Estado**, **Viajes**, **Planificar** y **Programados**, sin instalar nada en Windows. Ver estado en vivo, viajes con mapa interactivo, programar o editar viajes eligiendo puntos A, B, C… y tema claro/oscuro o idioma español/inglés.
- **Aviso de alarma del XT5** (APK): con el scooter bloqueado, cuando el EROBOT informa la alarma en la trama `0x21` (byte 4), la app vibra, muestra una notificación y un aviso en pantalla mientras siga conectada por Bluetooth. En **Ajustes → Scooter → Avisos del scooter** se puede activar la **sirena** y elegir si suena y/o vibra y cuánto dura (15 s, 30 s, 1 min o 2 min); se detiene con «Silenciar» en la notificación o en el cartel rojo, con **Detener sirena**, desactivándola o al terminar la duración. También están el **aviso al perder la conexión** (no avisa si desconectás a mano con Desconectar EROBOT), los botones de prueba y la opción experimental **Avisos de giro en el reloj**, que sirve para cualquier smartwatch o band que reciba las notificaciones del teléfono (por ejemplo con Zepp): 1 notificación para giro a la izquierda, 2 seguidas para derecha y 3 seguidas para llegada, casi instantáneas (120 ms entre avisos) y que se borran solas de la barra a los 4 segundos, con pruebas de cada una.
- **Ajustes**: tema claro/oscuro/sistema, idioma español/inglés, reserva mínima de batería, voz y vibración, lugares frecuentes, salud de la batería con **calibración de autonomía** (viajes reales + CSV de Pruebas de campo, rango e incertidumbre), mantenimiento y recordatorios de carga, seguridad, **modo de bajo consumo adaptativo** (GPS/BLE), **vigilancia experimental al estacionar**, **exportar todos los viajes** (CSV/GPX/ZIP), **importar viajes** de un respaldo, respaldo JSON, actualizaciones opcionales y mapas offline (renombrar zonas, ver fecha/cobertura y aviso si no hay ninguna). Todo queda en el dispositivo; no hay backend ni cuentas. La versión web limitada vive en `/app/`.

## Cómo correrlo

Requisitos: Node.js 20.19+ (probado con 24) y npm.

```bash
npm install
npm run dev
```

Abrí `http://localhost:5173`.

Para la telemetría en vivo usá Chrome o Edge (Android o Windows): Web Bluetooth no está en Safari/iOS ni en Firefox. `localhost` ya es un contexto seguro; si abrís la app desde el teléfono contra la IP de la laptop, necesitás servirla por HTTPS (o habilitar ese origen como seguro en Chrome). Sin el monopatín a mano, **Probar demo** genera datos simulados.

```bash
npm run build       # chequeo de tipos + build de producción en dist/
npm run preview     # sirve el build en http://localhost:4173
npm test            # pruebas del modelo, optimizador, BRouter y telemetría BLE
```

## Publicación open source

El proyecto es público bajo licencia MIT (`LICENSE`). El sitio estático vive en `site/` (páginas ES/EN con SEO/GEO, descargas, documentación en `docs/app.html` y `docs/en/app.html`, `robots.txt`, `sitemap.xml`, `llms.txt` y manifiesto `updates.json`) y se publica en GitHub Pages con `.github/workflows/deploy.yml`: la raíz queda en `/`, la app web en `/app/` (build con `VITE_BASE=/xt5-control/app/`) y la doc en `/docs/app.html` (ES) y `/docs/en/app.html` (EN).

```bash
npm run build       # app web
npm run build:site  # ensambla dist-site/ (páginas + app + docs)
npm run site        # regenera páginas con hash de assets y ensambla el sitio
```

La app web se usa localmente con `npm run dev`; la distribución principal es el **APK Android con su Modo PC incluido**. Los enlaces de descarga del sitio apuntan a GitHub Releases (`xt5-control-1.1.25.apk` y versiones anteriores). El antiguo `.exe` de escritorio quedó discontinuado.

El sitio público se regenera con `node scripts/generate-site.mjs` (páginas ES/EN, sitemap, `updates.json` y `llms.txt` a partir de `scripts/site-shell.mjs`, `scripts/site-content-es.mjs` y `scripts/site-content-en.mjs`) y se ensambla con `npm run build:site`. Las páginas comparten un shell tipo centro de control con pestañas y navegación sin recarga mediante `site/app.js` (las rutas siguen siendo archivos HTML estáticos indexables).

### Analíticas simples y privadas

- **Visitas y clics:** `site/analytics-config.js` + `site/analytics.js` (se copian solos a `dist-site/` con `build:site` y se incluyen en landing ES/EN, descargas ES/EN y docs ES/EN). Usan **GoatCounter** (gratis, sin cookies ni datos personales; ~3 KB) con el código `sansebatech` → `https://sansebatech.goatcounter.com/`. Se registran solos los eventos de clic `descarga-apk`, `github`, `docs` (vía `data-track` o detectando el enlace) y no se envían desde `localhost` ni `file://`. Si se deja `goatcounter: ''` no se carga ningún script externo.
- **Contador de descargas (sin cuenta):** en `/descargas/` y `/en/descargas/` se muestra cuántas descargas acumula el APK de GitHub Releases, consultando la API pública de GitHub con caché de 10 minutos en `sessionStorage`. Se puede apagar con `githubDownloads: false` en `site/analytics-config.js`. Nota: la API sin token tiene límite de 60 pedidos por hora por IP; el caché alcanza para uso normal.

## APK Android

El APK se arma con Capacitor 9 desde `android/`:

```bash
npm run build
npx cap sync android
cd android && gradlew.bat assembleDebug
```

Requiere JDK 21 y Android SDK (platform 37.0 + build-tools 37.0.0). El APK queda en `android/app/build/outputs/apk/debug/app-debug.apk`.

### Requisitos, compatibilidad y uso rápido

- **Teléfono:** Android 8.0 (API 26) o superior, recomendado Android 10+. Funciona en cualquier marca (Samsung, Motorola, Xiaomi, etc.; no iPhone). Requiere GPS y Android System WebView actualizado; Bluetooth LE es opcional (solo para la telemetría del XT5). Internet se usa para guardar una zona offline, consultar el clima y buscar actualizaciones opcionales; después la zona guardada funciona en modo avión y sin SIM. Espacio: ~50 MB para la app + ~1–16 MB por zona offline guardada. La voz offline necesita un motor TTS instalado.
- **Pruebas reales:** las pruebas de campo (BLE, grabación con pantalla apagada y reruteo) se hicieron en un OPPO A53s con Android 12 / ColorOS 12.1. En otras marcas puede variar la gestión de batería en segundo plano: conviene permitir “sin restricciones” y autoinicio en Ajustes → Permisos y batería.
- **Uso:** instalar APK → abrir y conceder permisos → **configuración inicial** (peso y equipaje habitual, siempre editable en **Ajustes → Scooter → Peso y equipaje**) → **tutorial guiado** que recorre las pantallas reales: primero muestra cómo conectar el EROBOT y sigue con Garaje, Mapa, Ruta, Viaje, mapa offline (pregunta **“¿Querés guardar un mapa offline?”** y abre el selector de zona), Ajustes y Modo PC → **Ruta** (origen, destino y paradas; calcular) → **Comenzar viaje** (pantalla apagada; ante desvío vibra, avisa por voz y recalcula) → **Resumen** (mapa, batería, compartir/exportar GPX/CSV) → **Ajustes → Datos y respaldo → Crear respaldo** para llevar los viajes al panel de PC. La guía completa está en `docs/app.html` (ES) y `docs/en/app.html` (EN), y en `/docs/app.html` · `/docs/en/app.html` del sitio.

### Idioma, voz, favoritos, ETA y respaldo (APK)

- **Español / English**: `src/lib/i18n.ts` (sin dependencias). Por defecto sigue el idioma del sistema (si `navigator.language` empieza con `es` → español; si no → inglés) y se puede forzar en Ajustes → Idioma (Sistema / Español / English). Persiste en `localStorage['xt5.lang']` y actualiza `<html lang>`. La misma interfaz de la web y del APK (Garaje, Ruta, Viaje, Ajustes, planificador, resultados, modales, avisos y sitio público ES/EN) está traducida.
- **Voz offline y vibración**: Ajustes → Voz y vibración (activada por defecto). “Probar voz” llama a `Xt5Native.speak` y muestra si el motor TTS está listo. Al iniciar viaje se envía `voiceEnabled` y `lang` a `startTrip`; los giros (`turns`) incluyen el nombre de la calle cuando OSM/BRouter/grafo offline lo traen (`RouteSegment.streetName`). En web se usa `speechSynthesis` como fallback. Si la voz está activada y el TTS no responde al iniciar el viaje, se avisa en Ajustes.
- **Lugares frecuentes**: `src/lib/places.ts` (`localStorage['xt5.favorites.v1']`) con Casa (tipo `home`, migrada automáticamente desde `xt5.home`), Trabajo y lugares personalizados. Chips en el Garaje (un toque: GPS actual → ruteo offline forzado → resultado listo), “＋ Agregar lugar” (buscar offline, usar ubicación actual o marcar en mapa), administración en Ajustes y chips para elegir un favorito como destino en el planificador. “Volver a casa” sigue disponible en Viaje y Resumen.
- **Reloj de llegada (ETA)**: al comenzar un viaje planeado se guarda `xt5.activePlan.v1` con el nombre de cada parada y su distancia acumulada (`leg.endM`). En Viaje activo se muestra la hora estimada de llegada a cada parada y al destino usando `recentAvgSpeedKmh` (> 2 km/h), si no la velocidad actual, si no el promedio; si está detenido conserva la última ETA conocida. Se recalcula cada segundo. En Resumen se muestran las horas reales de paso estimadas desde el track grabado.
- **Salud de la batería y mantenimiento**: `src/lib/batteryHealth.ts` calcula consumo real promedio ponderado, autonomía equivalente (648 Wh útiles ÷ Wh/km), tendencia por viaje y salud estimada del pack por caída de voltaje bajo carga (aviso explícito de que es una estimación). `src/lib/maintenance.ts` (`xt5.maintenance.v1`) guarda servicios/notas y recuerda presión de cubiertas cada 150 km y frenos cada 300 km según el odómetro BLE real y los servicios cargados (sin lectura del scooter o sin servicios registrados no inventa km restantes).
- **Compartir viajes y respaldo**: en Resumen, “Compartir” arma un texto del viaje (`shareText` en APK, `navigator.share`/portapapeles en web) y “Exportar GPX/CSV” usa `saveTextFile` en APK o descarga blob en web. En Ajustes, “Crear respaldo” genera `xt5control-backup-YYYYMMDD.json` con versión, fecha, viajes nativos (con track), favoritos, ajustes, mantenimiento, seguridad, tema/idioma/voz y claves nuevas (estacionamiento, bajo consumo, calibración; excluye el token de sync de la PC). “Restaurar respaldo” valida versión y restaura las preferencias/lugares; en el APK importa además los viajes nativos que falten. Los viajes guardados se pueden **borrar** desde el resumen del viaje, desde Ajustes → Scooter → Salud de batería (Últimos viajes) y desde Modo PC → Viajes, siempre con confirmación.
- **Reserva mínima de batería**: preferencia de 5 a 40 % (por defecto 15 %) en Ajustes. Si la batería final queda por debajo, aparece la advertencia `below-reserve` y en resultados offline un bloque “Ahorro” con comparación aproximada entre D 15 km/h, limitador 25 km/h y el tope actual.
- **Diagnóstico y soporte**: Ajustes muestra un informe monoespaciado (app/Android, permisos, BLE, GPS/último viaje, modo offline, mapa offline, viajes guardados, voz y últimos errores en `xt5.lastErrors.v1`) con botones Copiar/Compartir. No incluye tokens ni ubicación exacta.
- **Seguridad**: registro local `xt5.safety.v1` cuando aumenta `lockedMoveCount` durante un viaje: vibración de alerta, aviso en Viaje activo y lista en Ajustes. Aclaración visible: el bit real de alarma del XT5 no está confirmado; es detección por movimiento/velocidad con bloqueo.
- **Claves nuevas de `localStorage`**: `xt5.lang`, `xt5.favorites.v1`, `xt5.activePlan.v1`, `xt5.maintenance.v1`, `xt5.safety.v1`, `xt5.voiceEnabled`, `xt5.vibrateTurns`, `xt5.voiceUnavailable`, `xt5.lastErrors.v1`, `xt5.lastOdometer.v2` (solo lecturas BLE reales; la demo no guarda odómetro y la clave vieja `xt5.lastOdometer` se descarta). Se mantienen `xt5.home` sincronizada con Casa y las claves `scootermaps.*` existentes.

### Mapa offline: elegí una zona en el mapa (sin catálogo ni mapas embebidos)

El APK base **no incluye mapas, catálogo ni ciudad por defecto**: pesa ~11 MB y trae solo la app. Arranca en una vista general de Argentina (o en tu ubicación) y sirve para planificar online en cualquier lugar; para funcionar sin conexión, en **Ajustes → Mapas** tocás **“Elegir zona en el mapa”**, encuadrás el área y la app descarga tiles raster OSM, `graph.json`, `places.json` y `meta.json` en `files/maps/zona-<id>/`. Podés guardar varias zonas, cambiar cuál está activa o borrarlas. Los tiles se sirven a MapLibre con el protocolo `xt5pack://` vía puente nativo, y el ruteo nativo del viaje lee el grafo de la zona activa.

- **Primer uso:** al abrir la app por primera vez se pide peso del conductor y equipaje habitual; luego el tutorial guiado recorre la app real (conectar EROBOT, Garaje, Mapa, Ruta, Viaje, Ajustes y PC) y en el paso de mapas pregunta **“¿Querés guardar un mapa offline?”**. Si elegís “Elegir zona en el mapa”, se cierra el tutorial y se abre el selector; si elegís “Ahora no”, queda disponible en Ajustes → Mapas. `ApkOfflineMapCard` reemplazó a la tarjeta de catálogo de packs.
- **Selector de zona (como Google Maps):** `ApkCustomZoneModal` abre MapLibre con buscador de lugares, botón “Mi ubicación” y centrado automático en la ubicación actual si el GPS está disponible. El encuadre visible define la bbox; se muestran tiles estimados, km², MB y zoom máximo. Límites: zooms 11–16 adaptativos, hasta 1200 tiles y 0,12 grados² (~1200 km²). En zonas grandes se van quitando los zooms más altos (16, luego 15…) hasta entrar en el presupuesto, conservando calles, lugares y ruteo. Al confirmar, la app pide calles y lugares a Overpass (`overpass-api.de` vía GET, fallback con reintentos), arma `graph.json`/`places.json` (`src/lib/customZone.ts`) y llama al plugin nativo `saveCustomMapPack`, que descarga los tiles PNG con User-Agent, 2 hilos, rate limit y reintentos, escribe `pack.json`/`meta.json` y guarda la zona en `files/maps/zona-<id>/` (progreso consultable con `getCustomMapPackProgress`). Queda activa y sirve para búsqueda, ruteo y reruteo offline.
- **Tests de zona propia:** `src/lib/customZone.test.ts` verifica tiles, límites, consultas Overpass, armado de grafo/lugares y generación de id; requiere probar una descarga real en el teléfono.
- **Datos:** © OpenStreetMap contributors (ODbL). La descarga necesita internet; después funciona sin SIM.
- **Zonas guardadas:** se pueden renombrar, ver su fecha, tamaño, cobertura (km²) y zoom máximo, activar o borrar. Si no hay ninguna zona guardada, Ruta y Ajustes → Mapas muestran un aviso suave con acceso directo a **Elegir zona en el mapa**.
- En el navegador web se guardan grafo y lugares en `localStorage` para ruteo offline básico; los tiles offline completos están en el APK.
- En modo offline el cálculo usa el modelo físico del XT5 sobre las calles de la zona activa, sin pendientes reales (relieve 0 m). Fuera de cobertura muestra el error correspondiente.
- Sin SIM, sin Wi‑Fi y en modo avión: mapa, búsqueda, cálculo de rutas y **reruteo automático en viaje** usan solo la zona guardada.

### Reruteo automático durante el viaje

- Al tocar **Comenzar viaje** con un plan calculado, la app envía al servicio nativo `routeGeometry`, `stops` (nombre, tipo, coordenadas y `atM`), `preference` y velocidad promedio del plan.
- El servicio en primer plano (`Xt5TripService`) proyecta cada fix GPS sobre la polilínea activa. Si la distancia lateral supera 28 m durante 3 s seguidos en movimiento (ignora semáforos/detenido, precisión GPS > 45 m y una gracia inicial de 10 s), confirma desvío o calle pasada.
- Aviso inmediato: vibración patrón alerta + voz offline “Te desviaste, recalculando” / “You're off route, recalculating” + notificación fija actualizada.
- `Xt5OfflineRouter` (Java puro, dentro del APK, testeado con JUnit) ejecuta A* sobre el grafo de la zona offline activa respetando sentidos únicos, con accesos peatonales ≤ 120 m, encadenando la posición actual con las paradas restantes y el destino. Calcula geometría, distancia, `atM` por parada y giros con nombre de calle.
- Al terminar: reemplaza geometría, giros, paradas, `plannedDistanceM` (distancia recorrida + nueva) y `plannedDurationS`; actualiza ETA por parada, distancia restante y notificación; expone `routeGeometry`, `routeStops`, `rerouteCount`, `offRoute`, `rerouting` en `getTrip()`. La pantalla de Viaje activo dibuja el mapa SVG de la ruta activa y marca el aviso de ruta recalculada. Si falla (sin pack o fuera de cobertura), avisa una vez con cooldown de 15 s y conserva la ruta anterior.
- Tests: `src/lib/reroute.test.ts` simula trayectorias siguiendo la ruta, pasándose de largo en un giro, doblar al revés, detenido con deriva GPS y reruteo offline con paradas; `Xt5OfflineRouterTest.java` prueba el router nativo, sentidos únicos y un pack real de ejemplo.

### Modo estacionamiento, calibración y bajo consumo

- **Modo estacionamiento** (`src/lib/parking.ts`, `xt5.parking.v1`): botón **Estacionar acá** en Garaje con GPS de alta precisión; guarda lat, lon, precisión, hora, dirección aproximada y batería. Marcador **P** en el mapa, **Ver en mapa**, **Cómo llegar** (planifica el regreso usando la ubicación actual como origen) y **Borrar**. La vigilancia experimental al estacionar se puede armar opcionalmente (preferencia `xt5.parkingPrefs.v1`) y solo si hay conexión EROBOT con el scooter bloqueado.
- **Calibración de autonomía** (`src/lib/rangeCalibration.ts`): usa los viajes nativos y el CSV de Pruebas de campo (consumo observado promedio ponderado por distancia), compara con el modelo físico sin cambiarlo y muestra autonomía corregida con banda de incertidumbre. En Ajustes → Scooter → Salud de batería se puede importar el CSV exportado.
- **Modo de bajo consumo medible** (`src/lib/lowPower.ts`, `Xt5LowPower.java`): con el modo activo el GPS pasa a 1,5 s en movimiento y 5 s detenido (normal 1 s) y el escaneo BLE usa `SCAN_MODE_LOW_POWER` cuando no hay viaje activo. En Ajustes → Scooter se muestra el comando para medir con `adb shell dumpsys batterystats --reset` y luego `adb shell dumpsys batterystats > batterystats.txt`; comparar con y sin el modo cuando haya teléfono.
- **Exportar e importar viajes**: Ajustes → Datos exporta todos los viajes juntos en CSV, GPX o ZIP (`src/lib/exportTrips.ts`, ZIP sin compresión con CRC32). Al restaurar un respaldo JSON en el APK se importan los viajes nativos faltantes con validación de id, ruta y tamaño (`Xt5Native.importTrip`); los existentes se omiten.
- **Reconexión automática**: al recordar una conexión EROBOT activa, la app reintenta al abrir o volver a primer plano (`src/lib/autoConnect.ts`, `xt5.bleAutoReconnect.v1`); desconectar a mano cancela la reconexión.
- **Recordatorios**: aviso de batería baja al estacionar (≤ 20 %), tiempo estimado de carga al 100 % y mantenimiento por odómetro (cubiertas cada 150 km, frenos cada 300 km).

### Actualizaciones opcionales, open source y donaciones

- `src/lib/updates.ts` consulta `site/updates.json` (manifiesto con `latest` e historial de releases). La app avisa al abrir si hay versión nueva, **Ajustes → Actualizaciones opcionales** muestra versión instalada, cambios, descarga y versiones anteriores; nunca fuerza la actualización.
- Versión actual 1.1.25 (versionCode 27). Los enlaces de descarga del sitio apuntan a GitHub Releases (`v1.1.25`, `v1.1.24`, `v1.1.23`, `v1.1.22`, `v1.1.21`, `v1.1.20`, `v1.1.19`, `v1.1.18`, `v1.1.17`, `v1.1.16`, `v1.1.15`, `v1.1.14`, `v1.1.13`, `v1.1.12`, `v1.1.11`, `v1.1.10`, `v1.1.9`, `v1.1.8`, `v1.1.7`, `v1.1.6`, `v1.1.5`, `v1.1.4`, `v1.1.3`, `v1.1.2`, `v1.1.1`, `v1.1.0`, `v1.0.0`).
- **Ajustes → Proyecto open source**, pie de la web y documentación muestran **alias y direcciones copiables** (botón “Copiar alias” o “Copiar dirección”): Mercado Pago `ignasanse`, AstroPay usuario/alias `isanseba` y USDT en redes Ethereum (ERC20), Polygon (MATIC) y BEP20 en `0xc79c74c256EE2d1EaEF928864e9Bb9e6fA8A2C80`. No usan links de pago; la persona copia el alias o la dirección y transfiere desde su billetera o exchange. También hay enlaces a GitHub y a la documentación (`/docs/app.html` · `/docs/en/app.html`).

### Modo PC: la PC como pantalla grande (servida por el teléfono)

El APK incluye **Modo PC**. Desde **Ajustes → Experimental** (o la pestaña **PC**) se activa y el teléfono abre un servidor local en la Wi‑Fi; en la PC se entra con Chrome, Edge o Firefox a la dirección o IP con código, sin instalar nada en Windows. Corre en primer plano con notificación fija y sigue activo con la pantalla apagada.

- **Estado en vivo y viajes:** batería, voltaje, velocidad, odómetro, bloqueo, luces y chips de limitador, zero start, crucero y unidades; lista de viajes con búsqueda y total acumulado, detalle en mapa interactivo, descargas GPX/CSV/JSON y «Repetir este viaje».
- **Programar viajes:** formulario con nombre, prioridad, ida y vuelta, origen, destino y paradas A, B, C… hasta 6 puntos; se eligen con clic en el mapa, arrastrando marcadores, búsqueda Photon o coordenadas `lat, lon`. Los viajes programados se editan o quitan desde la PC y aparecen en la pestaña PC del teléfono con contador para abrir y calcular.
- **Tema e idioma:** claro/oscuro y selector español/inglés en la propia página, con preferencia guardada.
- **Versión web (limitada):** la app web en `/app/` y el antiguo panel PWA en `/panel/` siguen disponibles como herramientas web sin instalar, pero no graban con la pantalla apagada, no rerutean en segundo plano y no guardan tiles offline completos; para usar la app en la PC está el **Modo PC**. La app de escritorio `.exe` anterior quedó discontinuada.

## Telemetría en vivo (Bluetooth LE)

Integra el parser y la conexión Web Bluetooth de [vortex-xt5-telemetry](https://github.com/sansebatech/vortex-xt5-telemetry) como módulo TypeScript dentro de XT5 Control. La app web y el APK comparten la misma interfaz (Garaje, Ruta, Viaje y Ajustes).

**Dato del scooter:** las publicaciones de venta y la ficha comercial del Vortex XT5 Dual Pro no mencionan Bluetooth, pero la unidad probada trae un módulo `EROBOT` que transmite telemetría por Bluetooth LE en modo solo lectura. La app se conecta a ese módulo; no modifica el comportamiento del scooter.

<p align="center"><img src="docs/capturas/es/garaje-real.png" width="230" alt="Garaje con el XT5 conectado en vivo"></p>

- **Cómo conectar**: en **Garaje** tocá **Conectar EROBOT**. En el APK usa el Bluetooth nativo del teléfono; en la web (Chrome o Edge en Android o Windows) abre el selector de Bluetooth para elegir `EROBOT`. No lo emparejes desde los ajustes del sistema: el módulo anuncia un perfil HID falso y Android puede pedir un PIN que falla. Solo un dispositivo puede estar conectado al módulo a la vez.
- **Qué muestra**: batería (%), voltaje, celdas de carga, autonomía estimada, odómetro (`0x21` bytes 8–9), luces, bloqueo, tracción (motor delantero), freno, modo (Caminar · Eco · D · S) y límite de velocidad (50/25 con limitador). En Viaje activo muestra velocidad actual, máxima y promedio, distancia, paradas y ETA. En Ajustes → Diagnóstico y soporte hay un informe con permisos, BLE, GPS, viajes y últimos errores, sin tokens ni ubicación exacta.
- **Topes por modo**: Caminar 6 km/h · Eco 10 km/h · D 15 km/h · S 50 km/h (25 km/h con limitador encendido).
- **Mapeo confirmado en vivo con el XT5** (sesión de diciembre de 2026):
  - **Trama 0x20**: byte 3 = batería %; velocidad = `((byte 8 & 3) << 8 | byte 4) / 10` km/h; byte 7 = límite configurado (50 normal, 25 con limitador); bytes 12-13 = temperaturas aprox. °C; byte 0 bit `0x10` = luces encendidas; byte 1 bit `0x20` = bloqueado, bit `0x08` = freno apretado, bit `0x40` = control de crucero; byte 10 bits bajos `& 0x03` = modo (0 Caminar · 1 Eco · 2 D · 3 S), bit `0x08` = millas, bit `0x10` = motor delantero encendido; byte 11 bit `0x80` = zero start desactivado (kick start), bit `0x40` = espejo de cruise.
  - **Trama 0x21**: bytes 2-3 little-endian ÷100 = voltaje; **byte 4 = señal de alarma del XT5 bloqueado** (0 en reposo; en tres alarmas reales con el scooter bloqueado y quieto tomó valores 20, 70, 100 y 220); **bytes 8-9 little-endian = odómetro total en km** (42 km coincidió con la pantalla; el byte 8 valía `0x2A` = 42, y por eso la app original, que lo leía como `byte 8 & 3`, mostraba siempre modo D); byte 11 subió a 1–2 en una de las alarmas; bytes 14-15 little-endian ÷10 = valor sin explicar (386,1 en la unidad probada).
  - **Trama 0x22**: byte 0 = código siempre 1 en todas las pruebas; sin significado confirmado.
  - Sin explicar: bit fijo `0x02` de Flags B (trama 0x20 byte 1, presente desde el encendido), bytes 2 y 14-17 de `0x20` en reposo y bytes 14-15 de `0x21` (386,1). La alarma del scooter bloqueado sí quedó identificada en el byte 4 de `0x21` (tres capturas reales), con el byte 11 como valor auxiliar.
- **Arranque, bloqueo y luces automáticas**: el XT5 enciende bloqueado y en Caminar (tope 6 km/h); al desbloquear con un tag NFC, Flags B pasa de `0x22` a `0x02` (se apaga el bit de bloqueo). Las luces pueden prenderse solas por el sensor de luz (bit `0x10` de Flags A); el parpadeo de la luz trasera en Caminar no apareció como cambio en los bytes.
- **Batería real en el planificador**: cuando hay una lectura reciente (menos de 20 s), "Tu XT5" muestra "En vivo: 87 %" con el botón **Usar 87 %**.
- **Recalcular al vuelo**: si estás viendo un recorrido y el XT5 marca una batería distinta a la usada en el cálculo, aparece un aviso con **Recalcular con batería real**, que vuelve a calcular tiempos y batería de llegada con la lectura actual.
- **Demo**: **Probar demo** simula un viaje en bucle con tramas EROBOT válidas (CRC incluido) por el mismo camino que las notificaciones reales, sin necesitar el monopatín. Arranca en modo Caminar (como el XT5 al encender) y a los 2 s pasa a S para mostrar la detección de cambios.
- **Solo lectura y privacidad**: el XT5 transmite telemetría pero ignora comandos de control. Todo corre en el dispositivo; la telemetría vive en memoria y no hay backend ni cuentas.
- **Compatibilidad**: en la web, Web Bluetooth requiere Chrome o Edge en Android o Windows. No funciona en Safari/iOS ni en Firefox; en esos casos la app lo explica y deja usar la demo. En el APK la conexión BLE es nativa (`Xt5BleClient`).

### Atajos de la botonera M (descubiertos probando)

Combinaciones de la botonera física del XT5. **Fueron descubiertas probando un XT5 real**: no son documentación oficial de Vortex ni MAXWHEEL, el fabricante no las publica y pueden variar según la versión del scooter. La app solo lee el estado por Bluetooth; los cambios se ven en **Garaje** (Limitador, Zero start/Kick start, Crucero, Luces, modo) y en la página del Modo PC. La misma tabla está en la app (**Ajustes → Scooter → Atajos**) y en la web (`/historia/#atajos`).

- **Botón M:** mantener apretado enciende/apaga; 1 toque cambia de modo (Caminar → Eco → D → S); 2 toques motor delantero (dual/trasera); 3 toques km/millas; 4 toques zero start (si queda apagado hay que arrancar con impulso del pie); 5 toques control de crucero; 6 toques trip/odómetro; 9 toques muestra C0 para vincular NFC.
- **Freno + M:** 5 + freno prende/apaga el limitador de 25 km/h en modo S; 10 + freno reinicia el limitador; 11 + freno igual que 10; **8 + freno es reinicio de fábrica y desvincula los tags NFC (no usarlo en pruebas)**.

## De dónde salen los datos

No hay claves de API ni servidores propios. La app llama directo desde el navegador a servicios públicos con CORS:

| Uso | Servicio | Notas |
|---|---|---|
| Trazado, ciclovías, superficie y elevación | [BRouter](https://brouter.de/brouter) sobre OpenStreetMap | Perfiles `trekking`, `fastbike`, `safety`; parámetros de elevación vía `profile:*`. |
| Orden de paradas | [OSRM bike](https://routing.openstreetmap.de/) `table` | Matriz de duración y distancia; si falla se usa distancia en línea recta. |
| Búsqueda y geocodificación inversa | [Photon](https://photon.komoot.io/) | Sin idioma configurable; los topónimos pueden venir en inglés. |
| Clima actual | [Open-Meteo](https://open-meteo.com/) | Temperatura, viento, lluvia y código de tiempo. Si falla: 20 °C y sin viento. |
| Mapa base | [OpenFreeMap](https://openfreemap.org/) estilo `positron` | © OpenFreeMap, © OpenMapTiles, © OpenStreetMap. |
| Telemetría del monopatín | Módulo BLE `EROBOT` del XT5 (Web Bluetooth) | Solo local y solo lectura. Sin backend. |
| Tipografías | Fontsource | Oxanium Variable y DM Sans Variable, empaquetadas. |

Son servicios públicos de demostración: si BRouter u OSRM están caídos o limitan pedidos, la app muestra un error y podés reintentar. Para uso intensivo conviene autoalojar BRouter/OSRM o usar un proveedor con clave.

## Especificaciones del Vortex XT5 Dual Pro

Tomadas de la ficha de [Mixshop](https://mixshop.com.ar/productos/monopatin-scooter-xt5-pro-electrico-4-speed-todo-terreno-vtx-kla5y/):

| Dato | Valor |
|---|---|
| Motores | 2 × 800 W sin escobillas (1600 W totales) |
| Batería | 48 V, 15 Ah de litio (720 Wh) |
| Velocidad máxima | 50 km/h |
| Autonomía declarada | 45 a 50 km |
| Peso | 32 kg |
| Carga máxima | 120 kg en esa ficha (otras publicaciones dicen 150 kg) |
| Ruedas | 11 pulgadas sin cámara |
| Pendiente máxima | 20° |
| Cargador | 54,6 V, 2 A; carga completa 7 h |
| Modos | 4 modos en el display |

La app usa 120 kg como límite de validación de peso + equipaje y 32 kg como masa del monopatín. Si tu unidad declara otra cosa, el cálculo se puede ajustar con tu peso/equipaje, pero la masa del XT5 queda fija.

## Modelo de tiempo y batería

El modelo está en `src/lib/scooter.ts`. Es una estimación calibrada, no una medición de fábrica.

- **Masa total** = 32 kg + conductor + equipaje.
- **Batería útil** = 720 Wh × 90 % × salud × factor de temperatura. El factor baja hasta un 28 % con frío extremo.
- **Consumo** = energía mecánica / eficiencia (78 %) + 30 W auxiliares + energía de arranque en semáforos y cruces. Sin recuperación en bajadas.
- **Aerodinámica**: CdA 0,60 m², densidad del aire según temperatura; el viento se proyecta sobre la dirección de cada tramo. Viento en contra o a favor suma o resta.
- **Rodadura**: Cr 0,016, con aumento en frío.
- **Potencia**: si la demanda supera los 1600 W del motor (× 78 % de eficiencia mecánica), la velocidad baja resolviendo el equilibrio potencia-velocidad. Las subidas fuertes se hacen más lentas y consumen más.
- **Velocidades base**: tapan por el ritmo elegido (25, 35 o 50 km/h) y por tipo de vía/superficie. Valores de referencia: ciclovía = tope; avenida con ciclovía = hasta 40; calle residencial = hasta 30; servicio = 20; sendero = 18; vereda = 12; escaleras = 2,5. Adoquín ×0,72, ripio ×0,62, terreno suelto ×0,45.
- **Semáforos y cruces**: 12 s por semáforo, 4 s por cruce, 3 s por pare, 1,5 s por ceda el paso, 1 s por lomo de burro. Eventos a menos de 35 m se cuentan una sola vez (en OSM un mismo cruce suele tener dos nodos seguidos). El arranque suma energía.
- **Elevación**: BRouter entrega cotas SRTM; se suavizan con un núcleo gaussiano de 80 m para no convertir el ruido de 1 m en pendientes irreales. El desnivel y las pendientes son aproximados.
- **Reserva**: se avisa cuando llegás con menos del 10 % y la reserva recomendada es 15 %. Si no alcanza, se calcula cuántos Wh faltan y cuántos minutos cargar con el cargador de 2 A (≈100 W efectivos). Si ni con la batería llena alcanza, se indica que hace falta una carga intermedia.
- **Hora de salida y lluvia**: en «Tu XT5» se elige «Salir ahora» o una hora programada (hasta 7 días). Open-Meteo entrega el clima actual o la hora más cercana del pronóstico; con lluvia, la resistencia a la rodadura sube hasta 22 %, la eficiencia baja hasta 8 % y la velocidad hasta 7 %, con aviso de lluvia en los resultados.
- **Reconexión y consumo por tramo**: si el enlace Bluetooth se corta, el EROBOT se busca de nuevo solo con espera creciente (Android y web), con estado «Reconectando»; durante un viaje planificado se registra batería, distancia y Wh/km entre paradas y se muestra en el resumen y en Salud de batería.

Calibración de referencia con 75 kg de conductor, 5 kg de equipaje, 20 °C, sin viento, asfalto plano y sin semáforos: a 25 km/h constantes el consumo ronda 13,7 Wh/km y la autonomía ≈ 47 km, dentro de los 45–50 km declarados. A 50 km/h constantes la autonomía cae a ≈ 20 km. En ciudad, con semáforos y frenadas, la autonomía real a 25 km/h suele quedar en 35–40 km. Son cuentas del modelo, no promesas.

### Límite legal (referencia)

La app **no tiene ciudad fija ni mapas precargados**: el mapa online arranca mostrando Argentina y podés planificar en cualquier lugar usando los servicios públicos. Para usar sin internet, elegí una zona en el mapa desde Ajustes → Mapas. En la Ciudad de Buenos Aires, la **Ley 6164** establece como máximo **25 km/h y 500 W** para monopatines eléctricos; se muestra solo como referencia. El XT5 declara 1600 W y 50 km/h. La app te deja calcular con topes de 25, 35 o 50 km/h, pero no decide por vos ni reemplaza la normativa vigente en tu municipio: revisá las reglas locales. Usá casco, luces y el ritmo que corresponda.

## Estructura

```
src/
  App.tsx                 Estado general, cálculo, modales, mapa y persistencia
  navigation.ts           Secciones de navegación (Garaje, Ruta, Viaje, Ajustes)
  hooks/
    useTelemetry.ts       Conexión Web Bluetooth/nativa, demo y estado de telemetría
    useNative.ts          Tema, viajes nativos y plugin Android
  components/
    MapView.tsx           MapLibre, capas de ruta, marcadores, selección en mapa y tiles offline
    PlanningPanel.tsx     Formulario de puntos, favoritos, prioridades y CTA
    ResultsPanel.tsx      Hero de tiempo/batería, opciones, tabs, alertas y recálculo en vivo
    RouteChart.tsx        Gráfico SVG de altura y batería con tooltip
    WaypointInput.tsx     Autocompletado, teclado, geolocalización y pin
    ScooterControls.tsx   Batería, ritmo, condiciones y batería real en vivo
    FavoriteModal.tsx     Lugares frecuentes (Casa, Trabajo, personalizados)
    SavedTripsModal.tsx / SaveTripModal.tsx
    Icons.tsx             Set propio de iconos
    apk/
      ApkGarage.tsx       Garaje: batería real, celdas, estados y favoritos
      ApkTrip.tsx         Viaje en curso, ETA por parada, resumen y exportación
      ApkSettings.tsx     Ajustes: tema, idioma, reserva, voz, respaldo, diagnóstico, mapas
      ApkOfflineMapCard.tsx / ApkCustomZoneModal.tsx
      ApkBatteryCard.tsx / ApkMaintenance* / ApkSafetyCard.tsx
  lib/
    scooter.ts            Modelo físico, agrupación de tramos y alertas
    brouter.ts            Perfiles, URL y parser de mensajes/geometría
    planner.ts            Orquestación de alternativas, mult tramo y ranking
    optimizer.ts          OSRM table + TSP exacto (Held-Karp)
    telemetry.ts          Parser BLE EROBOT (CRC-16, tramas, decodificación)
    telemetryStore.ts     Estado, muestras, CSV, diagnóstico de cambios y consumo observado
    telemetryDemo.ts      Viaje simulado con tramas válidas para la demo
    i18n.ts               Textos español/inglés
    eta.ts / reroute.ts / offlineRouting.ts / offlineSearch.ts
    mapPacks.ts / customZone.ts / offlineData.ts / offlineMode.ts
    backup.ts / places.ts / prefs.ts / maintenance.ts / safety.ts / range.ts
    updates.ts / site.ts / fileOps.ts / voice.ts / pcSync.ts
    geocoding.ts / weather.ts / gpx.ts / storage.ts / format.ts
  web-bluetooth.d.ts      Tipos mínimos de Web Bluetooth
  styles.css / control.css / instrument.css / apk.css
```

## Pruebas

- `npm test` corre 190 pruebas en 36 archivos: modelo físico (autonomía a 25 km/h, tope de velocidad, subidas, semáforos duplicados, batería insuficiente y carga, frío, lluvia, multi-parada, orden óptimo), clima y hora de salida (`weather.test.ts`: clima actual, pronóstico horario más cercano, intensidad de lluvia, saneo de hora), protocolo BLE EROBOT (CRC, tramas capturadas, reensamblado, recuperación de errores, topes por modo y decodificación de todos los estados confirmados en vivo), store de telemetría (límites, CSV, autonomía, consumo observado, detección de bytes cambiados y exportación de captura), demo simulada (arranque en Caminar y cambio a S), estimador rápido de autonomía (calibración 25/50 km/h, 1 vs 2 motores, peso y frío), URL/parser de BRouter, optimizador, ruteo/búsqueda offline, i18n (detección de idioma del sistema, cambio y diccionarios es/en completos), lugares frecuentes y migración de Casa, salud de batería, mantenimiento, ETA de paradas, respaldo JSON, reserva mínima de batería con comparación de ahorro, detección de desvío/reruteo offline (trayectorias simuladas pasándose de calle), actualizaciones opcionales (comparación de versiones e historial), analíticas del sitio (`analytics.test.mjs`: GoatCounter opcional, eventos y contador de descargas de GitHub), zona offline personalizada (`customZone.test.ts`: tiles, límites adaptativos, Overpass, grafo/lugares), pruebas de campo (`fieldTests.test.ts`), preferencias de vigilancia (`watch.test.ts`), ajustes de alarma y duración de la sirena (`alarmPrefs.test.ts`), último odómetro real sin demo (`prefs.test.ts`) y parámetros de búsqueda Photon con sesgo local (`geocoding.test.ts`). Las pruebas Java (`gradlew testDebugUnitTest`) cubren el router nativo `Xt5OfflineRouter` con grafo sintético, sentidos únicos y un pack real de ejemplo, y la lógica de la vigilancia experimental `Xt5WatchLogic` (desbloqueo, desconexión, caída de tensión, batería y RSSI).
- El flujo completo se probó con Chrome real: búsqueda, selección con teclado, cálculo, alternativas, tabs, tooltip, guardado, GPX, ajustes, ejemplo y selección en mapa. El script de humo usado durante el desarrollo no forma parte del bundle.
- La interfaz actual (Garaje, Mapa, Ruta, Viaje, PC y Ajustes, igual en web y APK) se verificó en Chrome real en escritorio (1440×900) y mobile (360×800), en tema oscuro y claro, con la demo, el planificador, el resumen de ejemplo con mapa y trayecto planificado, los ajustes y el diagnóstico, sin errores de consola ni desbordes horizontales. El Modo PC (pestañas Estado, Viajes, Planificar y Programados, tema claro/oscuro, búsqueda y edición) se probó en Chrome real con datos de ejemplo y en el teléfono con EROBOT real.

## Limitaciones conocidas

- BRouter es un router ciclista: no conoce prohibiciones locales para monopatines ni velocidad máxima legal por calle. Las alertas de avenidas y el límite legal son orientativos.
- El pronóstico por hora cubre hasta 7 días y solo está disponible con conexión; sin internet el cálculo usa 20 °C y sin viento. La penalización por lluvia es una aproximación física, no una medición.
- La navegación giro a giro y el reruteo automático funcionan con la zona offline guardada activa (en el APK); fuera de su cobertura se conserva la ruta anterior y se avisa. Para compartir el recorrido en otras apps también podés exportar el GPX.
- El ruteo de BRouter no tiene en cuenta el tiempo real de semáforos; usamos una espera media. En hora pico puede quedarse corto.
- La autonomía es una estimación física; el estado real de la batería, la presión de neumáticos y la forma de manejar pueden cambiarla bastante.
- La telemetría BLE solo está disponible en Chrome/Edge (Android o Windows) y es de solo lectura. El protocolo EROBOT se obtuvo por ingeniería inversa: algunos campos crudos pueden variar entre unidades. La batería llega en pasos de 1 % y el odómetro en 0,1 km, así que el consumo observado es aproximado.
- El código de estado de la trama `0x22` y los bytes crudos no tienen significado confirmado en esta unidad.
- El mapeo de estados del XT5 fue confirmado en una sesión en vivo (bloqueo/desbloqueo NFC, modos, luces, freno, motor delantero, millas, zero start, cruise, limitador y odómetro de `0x21` bytes 8-9). La alarma del scooter bloqueado se identificó en `0x21` byte 4 (valores 20–220 en tres capturas reales). Quedan sin explicar el bit fijo `0x02` de Flags B, el código de la trama 0x22 (siempre 1) y los bytes 14-15 de `0x21` (386,1).
- La temperatura mostrada (35 / 33 °C) no varió durante la prueba en reposo; se mantiene como valor aproximado de los bytes 12-13.
- La conexión BLE se reintenta sola si se corta mientras la conexión sigue activa; si el scooter se apaga o aleja demasiado, los reintentos continúan hasta cancelar desde Garaje. Los datos de telemetría no se persisten entre sesiones.
- La **alerta de alarma del XT5 bloqueado** usa el byte 4 de la trama `0x21` (capturado en tres alarmas reales con valores de 20 a 220) y requiere el EROBOT conectado dentro del rango Bluetooth; si el teléfono se aleja o el sistema cierra la app, no hay aviso. No distingue la causa de la alarma (movimiento, inclinación o intento de robo).
- La salud estimada del pack es una aproximación conservadora por caída de voltaje bajo carga (no una medición de capacidad). El registro de seguridad de movimiento sigue siendo una detección por movimiento/velocidad con bloqueo; la alarma física del XT5 se detecta aparte por el byte 4 de `0x21`.
- Los viajes nativos de un respaldo se importan al APK si no existían (se validan id, ruta y tamaño); en la web solo se restauran preferencias, lugares, ajustes y mantenimiento. La voz requiere un motor TTS instalado en Android.

## Próximos pasos posibles (priorizados)

1. **Validar en calle y calibrar la autonomía con recorridos reales:** usar Ajustes → Datos → Pruebas de campo, juntar 10–20 viajes reales con BLE y exportar el CSV de viajes reales; comparar Wh/km estimado vs. real, batería final y autonomía. Después corregir el modelo con ese consumo observado y mostrar un rango/incertidumbre (no solo un número).
2. **Cerrar las pruebas físicas pendientes en el OPPO:** modo estacionamiento y aviso de zona offline, zonas renombradas, reconexión al reabrir, calibración con CSV, bajo consumo medido con `batterystats`, exportar/importar viajes, clima/lluvia, vigilancia con scooter real, zona grande y desvío con pantalla apagada.
3. **Validar el Modo PC en PCs reales:** probar Chrome, Edge y Firefox en Windows, Linux y macOS con las pestañas, tema claro/oscuro y planificador; el `.exe` de escritorio anterior quedó discontinuado.
5. **SEO:** agregar el código de verificación de Google Search Console y enviar el sitemap.
6. **Opcional:** paradas con tiempo de carga programable; backend propio o serverless para BRouter/OSRM; renombrar zonas offline guardadas; aviso cuando se usa el mapa online sin ninguna zona guardada.

## Reportar errores y sugerencias

- **GitHub Issues:** https://github.com/sansebatech/xt5-control/issues/new/choose (formularios de error o sugerencia; podés escribir en español o inglés).
- **En la app:** Ajustes → Diagnóstico y soporte → **Reportar error o sugerencia**. También podés copiar o compartir el informe de diagnóstico (no incluye tokens ni tu ubicación exacta).
- **En el sitio:** enlace “Reportar error o sugerencia” en el pie de las páginas y en las preguntas frecuentes.

---

Desarrollado por [SansebaTech AR](https://ar.sansebatech.com).
