# XT5 Control

[Read in English](README.en.md) · [English documentation](docs/en/app.html)

Centro de control y planificador de recorridos para un **Vortex XT5 Dual Pro** (antes ScooterMaps). Muestra el estado en vivo por Bluetooth LE, calcula autonomía y planifica rutas con tiempo y batería ajustados al monopatín eléctrico.

**Open source (MIT):** https://github.com/sansebatech/xt5-control · **Web pública:** https://sansebatech.github.io/xt5-control/ · **Donaciones voluntarias (copiar alias y transferir desde tu billetera):** Mercado Pago `ignasanse` · AstroPay usuario y alias `isanseba`

![Vista de planificación](docs/planificacion.png)

![Resultado con tiempo, batería, opciones y mapa](docs/recorrido.png)

![Vista mobile](docs/mobile.png)

![Telemetría en vivo del XT5 por Bluetooth LE](docs/telemetria.png)

## Qué hace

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
- **Guardar recorridos** en el dispositivo (hasta 20), abrirlos sin recalcular y eliminarlos.
- **Exportar GPX** con waypoints y track para usarlo en otra app de navegación.
- **Telemetría en vivo por Bluetooth LE**: conectá el módulo `EROBOT` del XT5 desde Chrome o Edge (Android o Windows) y mirá el estado del scooter primero: una franja compacta arriba del panel muestra batería, velocidad, voltaje y modo, y abre el modal con todas las tarjetas, gráfico de los últimos 2 minutos, datos crudos, exportación CSV y demo simulada. Usá la batería real en el cálculo, recalculá el recorrido y estimá autonomía eligiendo 1 o 2 motores, velocidad aproximada y batería restante, sin tener que saber Wh/km.
- **Ajustes**: peso del conductor, equipaje, salud de la batería y uso de clima actual. Todo queda en `localStorage`; no hay backend ni cuentas.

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

El proyecto es público bajo licencia MIT (`LICENSE`). El sitio estático vive en `site/` (landing ES/EN con SEO/GEO, catálogo de mapas, descargas, documentación en `docs/app.html` y `docs/en/app.html`, `robots.txt`, `sitemap.xml`, `llms.txt` y manifiesto `updates.json`) y se publica en GitHub Pages con `.github/workflows/deploy.yml`: la landing queda en la raíz, la app web en `/app/` (build con `VITE_BASE=/xt5-control/app/`), los packs en `/packs/` y la doc en `/docs/app.html` (ES) y `/docs/en/app.html` (EN).

```bash
npm run build       # app web
npm run build:site  # ensambla dist-site/ (landing + app + docs + packs)
node scripts/build-map-pack.mjs   # regenera site/packs/*.zip y catalog.json desde packs/<ciudad>/
```

La app web se usa localmente con `npm run dev`; el APK y la PC portable son la distribución principal. Los enlaces de descarga del sitio apuntan a GitHub Releases (publicar los assets `xt5-control-1.1.0.apk` y `xt5-control-pc-1.1.0.zip`, y los de versiones anteriores).

### Analíticas simples y privadas (opcionales)

- **Visitas y clics:** `site/analytics-config.js` + `site/analytics.js` (se copian solos a `dist-site/` con `build:site` y se incluyen en landing ES/EN, descargas, docs ES/EN y panel). Usan **GoatCounter** (gratis, sin cookies ni datos personales; ~3 KB). Por defecto `goatcounter: ''`: no se carga ningún script externo ni se envía nada. Para activarlo, creá una cuenta en https://www.goatcounter.com/, agregá el sitio `https://sansebatech.github.io/xt5-control/` y poné el código del subdominio en `goatcounter` (por ejemplo `'xt5control'`). Se registran solos los eventos de clic `descarga-apk`, `descarga-pc`, `panel-web`, `github`, `docs` (vía `data-track` o detectando el enlace) y no se envían desde `localhost` ni `file://`.
- **Contador de descargas (ya funciona, sin cuenta):** en `/descargas/` se muestra cuántas descargas acumulan los assets de GitHub Releases (APK y PC), consultando la API pública de GitHub con caché de 10 minutos en `sessionStorage`. Se puede apagar con `githubDownloads: false` en `site/analytics-config.js`. Nota: la API sin token tiene límite de 60 pedidos por hora por IP; el caché alcanza para uso normal.

## APK Android

El APK se arma con Capacitor 9 desde `android/`:

```bash
npm run build
npx cap sync android
cd android && gradlew.bat assembleDebug
```

Requiere JDK 21 y Android SDK (platform 37.0 + build-tools 37.0.0). El APK queda en `android/app/build/outputs/apk/debug/app-debug.apk`.

### Requisitos, compatibilidad y uso rápido

- **Teléfono:** Android 8.0 (API 26) o superior, recomendado Android 10+. Funciona en cualquier marca (Samsung, Motorola, Xiaomi, etc.; no iPhone). Requiere GPS y Android System WebView actualizado; Bluetooth LE es opcional (solo para la telemetría del XT5). Internet se usa para descargar mapas, clima y actualizaciones opcionales; después el pack funciona en modo avión y sin SIM. Espacio: ~50 MB para la app + 1–15 MB por pack de ciudad o ~0,2–6 MB por zona propia. La voz offline necesita un motor TTS instalado.
- **Pruebas reales:** las pruebas de campo (BLE, grabación con pantalla apagada y reruteo) se hicieron en un OPPO A53s con Android 12 / ColorOS 12.1. En otras marcas puede variar la gestión de batería en segundo plano: conviene permitir “sin restricciones” y autoinicio en Ajustes → Permisos y batería.
- **Uso:** instalar APK → abrir y conceder permisos → **Ajustes → Mapas offline** (descargar pack del catálogo o “Elegir zona en el mapa”) → **Ruta** (origen, destino y paradas; calcular) → **Comenzar viaje** (pantalla apagada; ante desvío vibra, avisa por voz y recalcula) → **Resumen** (mapa, batería, compartir/exportar GPX/CSV) → **Ajustes → Datos y respaldo → Crear respaldo** para llevar los viajes al panel de PC. La guía completa está en `docs/app.html` (ES) y `docs/en/app.html` (EN), y en `/docs/app.html` · `/docs/en/app.html` del sitio.

### Idioma, voz, favoritos, ETA y respaldo (APK)

- **Español / English**: `src/lib/i18n.ts` (sin dependencias). Por defecto sigue el idioma del sistema (si `navigator.language` empieza con `es` → español; si no → inglés) y se puede forzar en Ajustes → Idioma (Sistema / Español / English). Persiste en `localStorage['xt5.lang']` y actualiza `<html lang>`. Se tradujo toda la UI del APK (Garaje, Viaje, Resumen, Ajustes, modales, banners y avisos) y el planificador/resultados.
- **Voz offline y vibración**: Ajustes → Voz y vibración (activada por defecto). “Probar voz” llama a `Xt5Native.speak` y muestra si el motor TTS está listo. Al iniciar viaje se envía `voiceEnabled` y `lang` a `startTrip`; los giros (`turns`) incluyen el nombre de la calle cuando OSM/BRouter/grafo offline lo traen (`RouteSegment.streetName`). En web se usa `speechSynthesis` como fallback. Si la voz está activada y el TTS no responde al iniciar el viaje, se avisa en Ajustes.
- **Lugares frecuentes**: `src/lib/places.ts` (`localStorage['xt5.favorites.v1']`) con Casa (tipo `home`, migrada automáticamente desde `xt5.home`), Trabajo y lugares personalizados. Chips en el Garaje (un toque: GPS actual → ruteo offline forzado → resultado listo), “＋ Agregar lugar” (buscar offline, usar ubicación actual o marcar en mapa), administración en Ajustes y chips para elegir un favorito como destino en el planificador. “Volver a casa” sigue disponible en Viaje y Resumen.
- **Reloj de llegada (ETA)**: al comenzar un viaje planeado se guarda `xt5.activePlan.v1` con el nombre de cada parada y su distancia acumulada (`leg.endM`). En Viaje activo se muestra la hora estimada de llegada a cada parada y al destino usando `recentAvgSpeedKmh` (> 2 km/h), si no la velocidad actual, si no el promedio; si está detenido conserva la última ETA conocida. Se recalcula cada segundo. En Resumen se muestran las horas reales de paso estimadas desde el track grabado.
- **Salud de la batería y mantenimiento**: `src/lib/batteryHealth.ts` calcula consumo real promedio ponderado, autonomía equivalente (648 Wh útiles ÷ Wh/km), tendencia por viaje y salud estimada del pack por caída de voltaje bajo carga (aviso explícito de que es una estimación). `src/lib/maintenance.ts` (`xt5.maintenance.v1`) guarda servicios/notas y recuerda presión de cubiertas cada 150 km y frenos cada 300 km según el odómetro BLE.
- **Compartir viajes y respaldo**: en Resumen, “Compartir” arma un texto del viaje (`shareText` en APK, `navigator.share`/portapapeles en web) y “Exportar GPX/CSV” usa `saveTextFile` en APK o descarga blob en web. En Ajustes, “Crear respaldo” genera `xt5control-backup-YYYYMMDD.json` con versión, fecha, viajes nativos (con track), favoritos, ajustes, mantenimiento, seguridad, tema/idioma/voz (excluye el token de sync de la PC). “Restaurar respaldo” valida versión y restaura las preferencias/lugares; los viajes nativos del archivo quedan listados pero no se pueden reescribir desde la app (el plugin no expone importación).
- **Reserva mínima de batería**: preferencia de 5 a 40 % (por defecto 15 %) en Ajustes. Si la batería final queda por debajo, aparece la advertencia `below-reserve` y en resultados offline un bloque “Ahorro” con comparación aproximada entre D 15 km/h, limitador 25 km/h y el tope actual.
- **Diagnóstico y soporte**: Ajustes muestra un informe monoespaciado (app/Android, permisos, BLE, GPS/último viaje, modo offline, pack offline, viajes guardados, voz y últimos errores en `xt5.lastErrors.v1`) con botones Copiar/Compartir. No incluye tokens ni ubicación exacta.
- **Seguridad**: registro local `xt5.safety.v1` cuando aumenta `lockedMoveCount` durante un viaje: vibración de alerta, aviso en Viaje activo y lista en Ajustes. Aclaración visible: el bit real de alarma del XT5 no está confirmado; es detección por movimiento/velocidad con bloqueo.
- **Claves nuevas de `localStorage`**: `xt5.lang`, `xt5.favorites.v1`, `xt5.activePlan.v1`, `xt5.maintenance.v1`, `xt5.safety.v1`, `xt5.voiceEnabled`, `xt5.vibrateTurns`, `xt5.voiceUnavailable`, `xt5.lastErrors.v1`, `xt5.lastOdometer`. Se mantienen `xt5.home` sincronizada con Casa y las claves `scootermaps.*` existentes.

### Mapas offline: catálogo de packs o zona elegida en el mapa (sin mapas embebidos)

El APK base **no incluye mapas ni ciudad por defecto**: pesa ~10,9 MB y trae solo la app. Arranca en una vista general de Argentina (o en tu ubicación) y sirve para cualquier ciudad del país usando el planificador online; para funcionar sin conexión, en **Ajustes → Mapas offline** se ve el catálogo público (`/packs/catalog.json`, solo metadatos), se descarga el pack de la ciudad que quieras (ZIP con tiles raster OSM, `graph.json`, `places.json` y `meta.json`), se puede actualizar, activar entre varios packs o borrar. La descarga y desextracción es nativa (`HttpURLConnection` + `ZipInputStream`) en `files/maps/<id>/`; los tiles se sirven a MapLibre con el protocolo `xt5pack://` vía puente nativo, y el ruteo nativo del viaje lee el grafo del pack activo.

- **Zona propia en el mapa (como Google Maps):** en Ajustes → Mapas offline, “Elegir zona en el mapa” abre un selector MapLibre con buscador de ciudades/lugares y botón “Mi ubicación”. El encuadre visible define la bbox; se muestran tiles estimados, km², MB y zoom máximo. Límites: zooms 11–16 adaptativos, hasta 1200 tiles y 0,12 grados² (~1200 km²). En zonas grandes se van quitando los zooms más altos (16, luego 15…) hasta entrar en el presupuesto, conservando calles, lugares y ruteo. Al confirmar, la app pide calles y lugares a Overpass (`overpass-api.de` vía GET, fallback con reintentos), arma `graph.json`/`places.json` en el navegador con el mismo formato que los packs del catálogo (`src/lib/customZone.ts`) y llama al plugin nativo `saveCustomMapPack`, que descarga los tiles PNG con User-Agent, 2 hilos, rate limit y reintentos, escribe `pack.json`/`meta.json` y guarda el pack en `files/maps/zona-<id>/` (progreso consultable con `getCustomMapPackProgress`). Queda activo y sirve para búsqueda, ruteo y reruteo offline igual que los packs del catálogo.
- **Tests de zona propia:** `src/lib/customZone.test.ts` verifica tiles, límites, consultas Overpass, armado de grafo/lugares y generación de id; requiere probar una descarga real en el teléfono.

- Packs de ejemplo publicados en `site/packs/catalog.json`. Datos © OpenStreetMap contributors (ODbL).
- Fuentes y generación: `scripts/build-offline-pack.mjs` descarga OSM/Overpass/tiles para cualquier ciudad de `--id`, `--bbox` y (opcional) `--urban-bbox` a `packs/<id>/`; `scripts/build-map-pack.mjs` arma ZIP, copias JSON y catálogo.
  - Ciudad nueva: `node scripts/build-offline-pack.mjs --id <ciudad> --name "Ciudad y alrededores" --region "Provincia, Argentina" --bbox minLon,minLat,maxLon,maxLat [--urban-bbox ...]` y después `node scripts/build-map-pack.mjs <ciudad>` (o `npm run packs` para todos). Con `--skip-tiles`/`--skip-graph` se puede regenerar solo una parte y `--help` lista todas las opciones.
- En el navegador web se guardan grafo y lugares en `localStorage` para ruteo offline básico; los tiles offline completos están en el APK.
- En modo offline el cálculo usa el modelo físico del XT5 sobre las calles del pack activo, sin pendientes reales (relieve 0 m). Fuera de cobertura muestra el error del pack activo.
- Sin SIM, sin Wi‑Fi y en modo avión: mapa, búsqueda, cálculo de rutas y **reruteo automático en viaje** usan solo el pack descargado.

### Reruteo automático durante el viaje

- Al tocar **Comenzar viaje** con un plan calculado, la app envía al servicio nativo `routeGeometry`, `stops` (nombre, tipo, coordenadas y `atM`), `preference` y velocidad promedio del plan.
- El servicio en primer plano (`Xt5TripService`) proyecta cada fix GPS sobre la polilínea activa. Si la distancia lateral supera 28 m durante 3 s seguidos en movimiento (ignora semáforos/detenido, precisión GPS > 45 m y una gracia inicial de 10 s), confirma desvío o calle pasada.
- Aviso inmediato: vibración patrón alerta + voz offline “Te desviaste, recalculando” / “You're off route, recalculating” + notificación fija actualizada.
- `Xt5OfflineRouter` (Java puro, dentro del APK, testeado con JUnit) ejecuta A* sobre el grafo del pack activo respetando sentidos únicos, con accesos peatonales ≤ 120 m, encadenando la posición actual con las paradas restantes y el destino. Calcula geometría, distancia, `atM` por parada y giros con nombre de calle.
- Al terminar: reemplaza geometría, giros, paradas, `plannedDistanceM` (distancia recorrida + nueva) y `plannedDurationS`; actualiza ETA por parada, distancia restante y notificación; expone `routeGeometry`, `routeStops`, `rerouteCount`, `offRoute`, `rerouting` en `getTrip()`. La pantalla de Viaje activo dibuja el mapa SVG de la ruta activa y marca el aviso de ruta recalculada. Si falla (sin pack o fuera de cobertura), avisa una vez con cooldown de 15 s y conserva la ruta anterior.
- Tests: `src/lib/reroute.test.ts` simula trayectorias siguiendo la ruta, pasándose de largo en un giro, doblar al revés, detenido con deriva GPS y reruteo offline con paradas; `Xt5OfflineRouterTest.java` prueba el router nativo, sentidos únicos y un pack real de ejemplo.

### Actualizaciones opcionales, open source y donaciones

- `src/lib/updates.ts` consulta `site/updates.json` (manifiesto con `latest` e historial de releases). La app avisa al abrir si hay versión nueva, **Ajustes → Actualizaciones opcionales** muestra versión instalada, cambios, descarga y versiones anteriores; nunca fuerza la actualización. El panel de PC muestra el mismo aviso discreto.
- Versión actual 1.1.0 (versionCode 2). Los enlaces de descarga del sitio apuntan a GitHub Releases (`v1.1.0`, `v1.0.0`).
- **Ajustes → Proyecto open source**, pie de la web y panel de PC muestran **alias copiables** (botón “Copiar alias”): Mercado Pago `ignasanse` y AstroPay usuario/alias `isanseba`. No usan links de pago; la persona copia el alias y transfiere desde su billetera. También hay enlaces a GitHub y a la documentación (`/docs/app.html` · `/docs/en/app.html`).

### Panel web (PWA, versión ligera) y PC portable (versión completa/avanzada)

- **Panel web (`site/panel/index.html` → `/panel/`):** PWA estática que se abre en cualquier navegador moderno (Chrome, Edge, Firefox, Safari; PC o teléfono) sin instalar nada. Los viajes se guardan en IndexedDB del navegador; acepta arrastrar o elegir el respaldo del APK (`xt5-control`), respaldos de la PC vieja (`xt5-control-pc`) o viajes JSON sueltos. Muestra mapa SVG, KPIs, gráficos, paradas, salud estimada del pack, tendencia y exporta GPX/CSV o un respaldo propio. Incluye `manifest.webmanifest` y service worker para instalarla como app y usarla offline.
- **PC portable (avanzado, opcional):** la carpeta `pc/` sigue siendo un servidor Node sin dependencias + panel local, lista para Google Drive con `runtime/node.exe` (Node 24 x64, ~94 MB) incluido. `Iniciar.bat` ahora lanza `Abrir.vbs` en segundo plano (sin ventana negra) y `server.mjs` abre el navegador automáticamente en `http://localhost:4174`; `Detener.vbs` cierra el servidor de esa carpeta. Sincronización automática por Wi‑Fi: en el teléfono, Ajustes → Sincronizar con la PC (dirección + código de 6 caracteres), ambos en la misma Wi‑Fi. Guarda los viajes en `pc/datos/viajes/trip-<id>.json`, exporta/importa respaldo JSON, muestra salud del pack y aviso opcional de actualizaciones. Es la versión con más prestaciones; el panel web es la versión ligera sin servidor.

## Telemetría en vivo (Bluetooth LE)

Integra el parser y la conexión Web Bluetooth de [vortex-xt5-telemetry](https://github.com/sansebatech/vortex-xt5-telemetry) como módulo TypeScript dentro de XT5 Control.

![Franja de estado del XT5 arriba del panel](docs/telemetria-estado.png)

- **Estado del scooter primero**: cuando hay conexión activa (real o demo), arriba del panel aparece una franja compacta con batería, velocidad, voltaje y modo; tocarla abre la telemetría completa. Dentro del modal, las tarjetas de estado van antes de la calculadora.
- **Cómo conectar**: tocá la píldora **Telemetría** sobre el mapa (o **Conectar** en "Tu XT5"). Elegí `EROBOT` en el diálogo de Bluetooth. Si no aparece, usá **Mostrar todos los BLE**. No lo emparejes desde los ajustes del sistema: el módulo anuncia un perfil HID falso y Android puede pedir un PIN que falla. Solo un dispositivo puede estar conectado al módulo a la vez.
- **Qué muestra**: batería, velocidad, voltaje, odómetro (`0x21` bytes 8–9), modo (Caminar · Eco · D · S), límite de velocidad (50/25 con limitador), temperaturas aproximadas, estado, luces, bloqueo, freno, motor delantero, control de crucero, zero start, unidades y limitador. El modal incluye tarjetas en vivo, panel de estados, gráfico de velocidad y batería de los últimos 2 minutos, tabla decodificada, diagnóstico en vivo, tramas crudas y un registro de las últimas 600 tramas.
- **Topes por modo**: Caminar 6 km/h · Eco 10 km/h · D 15 km/h · S 50 km/h (25 km/h con limitador encendido). La tarjeta de modo y la tabla muestran el tope del modo leído.
- **Mapeo confirmado en vivo con el XT5** (sesión de diciembre de 2026):
  - **Trama 0x20**: byte 3 = batería %; velocidad = `((byte 8 & 3) << 8 | byte 4) / 10` km/h; byte 7 = límite configurado (50 normal, 25 con limitador); bytes 12-13 = temperaturas aprox. °C; byte 0 bit `0x10` = luces encendidas; byte 1 bit `0x20` = bloqueado, bit `0x08` = freno apretado, bit `0x40` = control de crucero; byte 10 bits bajos `& 0x03` = modo (0 Caminar · 1 Eco · 2 D · 3 S), bit `0x08` = millas, bit `0x10` = motor delantero encendido; byte 11 bit `0x80` = zero start desactivado (kick start), bit `0x40` = espejo de cruise.
  - **Trama 0x21**: bytes 2-3 little-endian ÷100 = voltaje; **bytes 8-9 little-endian = odómetro total en km** (42 km coincidió con la pantalla; el byte 8 valía `0x2A` = 42, y por eso la app original, que lo leía como `byte 8 & 3`, mostraba siempre modo D); bytes 14-15 little-endian ÷10 = valor sin explicar (386,1 en la unidad probada).
  - **Trama 0x22**: byte 0 = código siempre 1 en todas las pruebas; sin significado confirmado.
  - Sin explicar: bit fijo `0x02` de Flags B (trama 0x20 byte 1, presente desde el encendido), bytes 2 y 14-17 de `0x20` en reposo, y bytes 14-15 de `0x21` (386,1).
- **Arranque, bloqueo y luces automáticas**: el XT5 enciende bloqueado y en Caminar (tope 6 km/h); al desbloquear con un tag NFC, Flags B pasa de `0x22` a `0x02` (se apaga el bit de bloqueo). Las luces pueden prenderse solas por el sensor de luz (bit `0x10` de Flags A); el parpadeo de la luz trasera en Caminar no apareció como cambio en los bytes.
- **Diagnóstico en vivo**: muestra cuántas tramas llegaron de cada comando (`0x20`, `0x21`, `0x22` y otros), la hora de la última, avisa si una trama lleva más de 10 s sin actualizarse y compara cada trama con la anterior del mismo comando resaltando los bytes que cambiaron, con una lista de “Cambios recientes”. **Exportar captura** baja todas las tramas crudas (`timestamp_iso,cmd,kind,frame_hex`).
- **Atajos de la botonera M**: el modal incluye una tabla desplegable con los combos de M solo (mantener, 1, 2, 3, 4, 5, 6 y 9 toques) y freno + M (5, 8, 10 y 11 toques), con el reinicio de fábrica (8 + freno) marcado en rojo. La botonera no se maneja por Bluetooth: la app solo refleja los cambios en la telemetría cuando el scooter los aplica.

![Diagnóstico en vivo](docs/telemetria-diagnostico.png)
- **Batería real en el planificador**: cuando hay una lectura reciente (menos de 20 s), "Tu XT5" muestra "En vivo: 87 %" con el botón **Usar 87 %**. En el modal también podés aplicar la lectura con **Usar 87 % en el planificador**.
- **Recalcular al vuelo**: si estás viendo un recorrido y el XT5 marca una batería distinta a la usada en el cálculo, aparece un aviso con **Recalcular con batería real**, que vuelve a calcular tiempos y batería de llegada con la lectura actual.
- **Autonomía estimada sin saber Wh/km**: elegís **1 o 2 motores** (800 W u 1600 W), **velocidad aproximada** (10 a 50 km/h), **batería restante** (en vivo o manual si no hay conexión) y **cuántos km necesitás**. Usa tu peso, equipaje y salud de batería de Ajustes. Con el modelo físico en llano (20 °C, sin viento) calcula autonomía, consumo estimado (Wh/km), potencia de crucero, duración y si alcanza. Con 1 motor avisa si la velocidad pedida supera la máxima sostenible (≈ 38 km/h con 112 kg); a velocidad de crucero no limitada, 1 o 2 motores consumen parecido. Si ya rodaste al menos 1 km con 2 % de caída de batería, muestra además el consumo real observado como referencia.
- **Demo**: **Probar demo** simula un viaje en bucle con tramas EROBOT válidas (CRC incluido) por el mismo camino que las notificaciones reales, sin necesitar el monopatín. Arranca en modo Caminar (como el XT5 al encender) y a los 2 s pasa a S para mostrar la detección de cambios.
- **Arranque y luces automáticas**: el XT5 enciende en Caminar (6 km/h) y puede prender las luces solo por el sensor de luz; en el diagnóstico se ven los cambios de flags sin tocar nada como posible efecto del sensor.
- **Solo lectura y privacidad**: el XT5 transmite telemetría pero ignora comandos de control. Todo corre en el navegador; los datos viven en memoria y se borran al cerrar la pestaña. Exportar CSV genera `timestamp_iso,battery_pct,speed_kmh,voltage_v,total_km,mode,state`.
- **Compatibilidad**: Web Bluetooth requiere Chrome o Edge en Android o Windows. No funciona en Safari/iOS ni en Firefox; en esos casos la app lo explica y deja usar la demo.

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
| Tipografías | Fontsource | Bricolage Grotesque Variable y DM Sans Variable, empaquetadas. |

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

Calibración de referencia con 75 kg de conductor, 5 kg de equipaje, 20 °C, sin viento, asfalto plano y sin semáforos: a 25 km/h constantes el consumo ronda 13,7 Wh/km y la autonomía ≈ 47 km, dentro de los 45–50 km declarados. A 50 km/h constantes la autonomía cae a ≈ 20 km. En ciudad, con semáforos y frenadas, la autonomía real a 25 km/h suele quedar en 35–40 km. Son cuentas del modelo, no promesas.

### Límite legal (referencia)

La app **no tiene ciudad fija ni mapas precargados**: el mapa online arranca mostrando Argentina y podés planificar en cualquier lugar usando los servicios públicos. Para usar sin internet, descargá un pack o elegí una zona desde Ajustes → Mapas offline. En la Ciudad de Buenos Aires, la **Ley 6164** establece como máximo **25 km/h y 500 W** para monopatines eléctricos; se muestra solo como referencia. El XT5 declara 1600 W y 50 km/h. La app te deja calcular con topes de 25, 35 o 50 km/h, pero no decide por vos ni reemplaza la normativa vigente en tu municipio: revisá las reglas locales. Usá casco, luces y el ritmo que corresponda.

## Estructura

```
src/
  App.tsx                 Estado general, cálculo, modales, mapa y persistencia
  hooks/
    useTelemetry.ts       Conexión Web Bluetooth, demo y estado de telemetría
  components/
    MapView.tsx           MapLibre, capas de ruta, marcadores, selección en mapa y píldora de telemetría
    ScooterStatusStrip.tsx Franja de estado del XT5 arriba del panel cuando hay conexión
    PlanningPanel.tsx     Formulario de puntos, prioridades y CTA
    ResultsPanel.tsx      Hero de tiempo/batería, opciones, tabs, alertas y recálculo en vivo
    RouteChart.tsx        Gráfico SVG de altura y batería con tooltip
    TelemetryModal.tsx    Modal de estado del XT5, autonomía, datos y registro
    TelemetryChart.tsx    Gráfico SVG de velocidad y batería
    WaypointInput.tsx     Autocompletado, teclado, geolocalización y pin
    ScooterControls.tsx   Batería, ritmo, condiciones y batería real en vivo
    SettingsModal.tsx     Ajustes y ficha técnica
    SavedTripsModal.tsx / SaveTripModal.tsx
    Icons.tsx             Set propio de iconos
  lib/
    scooter.ts            Modelo físico, agrupación de tramos y alertas
    brouter.ts            Perfiles, URL y parser de mensajes/geometría
    planner.ts            Orquestación de alternativas, mult tramo y ranking
    optimizer.ts          OSRM table + TSP exacto (Held-Karp)
    telemetry.ts          Parser BLE EROBOT (CRC-16, tramas, decodificación)
    telemetryStore.ts     Estado, muestras, CSV, diagnóstico de cambios y consumo observado
    telemetryDemo.ts      Viaje simulado con tramas válidas para la demo
    range.ts              Autonomía rápida por motores y velocidad con el modelo físico
    geocoding.ts / weather.ts / gpx.ts / storage.ts / format.ts
  web-bluetooth.d.ts      Tipos mínimos de Web Bluetooth
  styles.css              Sistema visual y responsive
```

## Pruebas

- `npm test` corre 106 pruebas en 19 archivos: modelo físico (autonomía a 25 km/h, tope de velocidad, subidas, semáforos duplicados, batería insuficiente y carga, frío, multi-parada, orden óptimo), protocolo BLE EROBOT (CRC, tramas capturadas, reensamblado, recuperación de errores, topes por modo y decodificación de todos los estados confirmados en vivo), store de telemetría (límites, CSV, autonomía, consumo observado, detección de bytes cambiados y exportación de captura), demo simulada (arranque en Caminar y cambio a S), estimador rápido de autonomía (calibración 25/50 km/h, 1 vs 2 motores, peso y frío), URL/parser de BRouter, optimizador, ruteo/búsqueda offline, i18n (detección de idioma del sistema, cambio y diccionarios es/en completos), lugares frecuentes y migración de Casa, salud de batería, mantenimiento, ETA de paradas, respaldo JSON, reserva mínima de batería con comparación de ahorro, detección de desvío/reruteo offline (trayectorias simuladas pasándose de calle), actualizaciones opcionales (comparación de versiones e historial), y zona offline personalizada (`customZone.test.ts`: tiles, límites adaptativos, Overpass, grafo/lugares) + generador de packs por ciudad (`scripts/offline-pack.test.mjs`). Las pruebas Java (`gradlew testDebugUnitTest`) cubren el router nativo `Xt5OfflineRouter` con grafo sintético, sentidos únicos y un pack real de ejemplo.
- El flujo completo se probó con Chrome real vía Playwright: búsqueda, selección con teclado, cálculo, alternativas, tabs, tooltip, guardado, GPX, ajustes, ejemplo y selección en mapa. El script de humo usado durante el desarrollo no forma parte del bundle.
- La telemetría se verificó en Chrome real con la demo, en escritorio (1440×900) y mobile (390×844): franja de estado arriba del panel, modal con tarjetas y textos nuevos, diagnóstico en vivo con bytes cambiados resaltados y cambios recientes, batería manual y en vivo, 1 motor a 50 km/h con límite sostenible, batería aplicada al planificador y recálculo del recorrido, sin errores de consola ni desbordes horizontales.

## Limitaciones conocidas

- BRouter es un router ciclista: no conoce prohibiciones locales para monopatines ni velocidad máxima legal por calle. Las alertas de avenidas y el límite legal son orientativos.
- El clima se consulta al momento de calcular, no a la hora futura de salida. No hay pronóstico por franja horaria ni lluvia en el modelo (solo temperatura y viento).
- La navegación giro a giro y el reruteo automático funcionan con el pack de la ciudad activo (en el APK); fuera de su cobertura se conserva la ruta anterior y se avisa. Para compartir el recorrido en otras apps también podés exportar el GPX.
- El ruteo de BRouter no tiene en cuenta el tiempo real de semáforos; usamos una espera media. En hora pico puede quedarse corto.
- La autonomía es una estimación física; el estado real de la batería, la presión de neumáticos y la forma de manejar pueden cambiarla bastante.
- La telemetría BLE solo está disponible en Chrome/Edge (Android o Windows) y es de solo lectura. El protocolo EROBOT se obtuvo por ingeniería inversa: algunos campos crudos pueden variar entre unidades. La batería llega en pasos de 1 % y el odómetro en 0,1 km, así que el consumo observado es aproximado.
- La calculadora rápida de autonomía asume llano, sin viento y 20 °C a velocidad constante; no reemplaza el modelo por tramo del planificador. El código de estado de la trama `0x22` y los bytes crudos no tienen significado confirmado en esta unidad, por eso se muestran crudos.
- El mapeo de estados del XT5 fue confirmado en una sesión en vivo (bloqueo/desbloqueo NFC, modos, luces, freno, motor delantero, millas, zero start, cruise, limitador y odómetro de `0x21` bytes 8-9). Quedan sin explicar el bit fijo `0x02` de Flags B, el código de la trama 0x22 (siempre 1) y los bytes 14-15 de `0x21` (386,1).
- La temperatura mostrada (35 / 33 °C) no varió durante la prueba en reposo; se mantiene como valor aproximado de los bytes 12-13.
- La conexión BLE no se reconecta sola si se corta; hay que volver a conectar desde el modal. Los datos de telemetría no se persisten entre sesiones (se pueden exportar a CSV).
- La salud estimada del pack es una aproximación conservadora por caída de voltaje bajo carga (no una medición de capacidad). El bit real de alarma del XT5 no está confirmado: el registro de seguridad solo detecta movimiento/velocidad con bloqueo activado.
- Los viajes nativos incluidos en un respaldo no se pueden reescribir desde la app al restaurar (el plugin nativo no expone una API de importación); sí se restauran preferencias, lugares, ajustes y mantenimiento. La voz requiere un motor TTS instalado en Android.

## Próximos pasos posibles

- Backend propio o serverless para BRouter/OSRM y evitar depender de servidores públicos.
- Pronóstico de clima a la hora de salida y penalización por lluvia.
- Paradas con tiempo de carga programable.
- Navegación en vivo con geolocalización y vibración/avisos.
- Reconexión automática del EROBOT y registro de consumo por trayecto.
- Perfiles de otros monopatines.

---

Diseñado por [SansebaTech AR](https://ar.sansebatech.com).
