/** Novedades por versión de la app y control de la última versión vista. */

export const SEEN_VERSION_KEY = 'xt5.seenVersion.v1';

export type ReleaseLang = 'es' | 'en';

export interface AppRelease {
  version: string;
  date: string;
  es: { title: string; changes: string[] };
  en: { title: string; changes: string[] };
}

export const APP_RELEASES: AppRelease[] = [
  {
    version: '1.1.25',
    date: '2026-12-20',
    es: {
      title: 'Mapa ampliado, lista de viajes y ver consumo',
      changes: [
        'En Viaje, tocá el mapa para abrirlo a pantalla completa con la ruta activa, tu ubicación y controles de zoom/encuadrar/Mi ubicación; arrastralo y hacé zoom.',
        'En viajes guardados, tocá el mapa para verlo en grande; Recorrido y Plan se pueden mostrar juntos o por separado.',
        'Sin viaje activo, la pestaña Viaje muestra la lista de viajes guardados; tocá uno para ver su detalle completo con toda la información.',
        'El recuadro de consumo del resumen ahora es un botón «Ver consumo» que despliega el detalle real y estimado.',
        'Nueva tarjeta «Datos del viaje» con plan, porcentaje cumplido, voltajes y recálculos.',
        'Lecturas de batería y voltaje suavizadas para evitar caídas transitorias del scooter bajo carga.',
      ],
    },
    en: {
      title: 'Enlarged map, trip list and working consumption details',
      changes: [
        'In Trip, tap the map to open it full screen with the active route, your location and zoom/fit/My location controls; drag and zoom.',
        'In saved trips, tap the map to view it large; Recorded and Plan can be shown together or separately.',
        'With no active trip, the Trip tab lists saved trips; tap one for its full detail with all information.',
        'The consumption box in the summary is now a “View consumption” button that expands real and estimated details.',
        'New “Trip data” card with plan, completion %, voltages and recalculations.',
        'Battery and voltage readings smoothed to avoid transient load drops from the scooter.',
      ],
    },
  },
  {
    version: '1.1.24',
    date: '2026-12-20',
    es: {
      title: 'Ajustes de viaje tras la prueba real',
      changes: [
        'El aviso de llegada (reloj, vibración y voz) también se dispara al alcanzar la última parada aunque el camino real sea más corto que el plan.',
        'Si se llegó al destino, Terminar viaje guarda directo sin pedir confirmación por recorrido incompleto.',
        'Los saltos imposibles de GPS se descartan y ya no ensucian el track ni la distancia.',
        'El resumen conserva el plan original aunque haya recálculos y no duplica tramos al llegar.',
        'El aviso de actualización en inglés usa las notas en inglés (notesEn) cuando la app instalada no trae la ficha nueva.',
      ],
    },
    en: {
      title: 'Trip fixes from the real ride test',
      changes: [
        'The arrival cue (watch, vibration and voice) also fires when the last stop is reached even if the actual route is shorter than planned.',
        'If the destination was reached, End trip saves directly without asking for confirmation about an incomplete ride.',
        'Impossible GPS jumps are discarded and no longer pollute the track or distance.',
        'The summary keeps the original plan even after recalculations and does not duplicate legs on arrival.',
        'The English update notice uses the English notes (notesEn) when the installed app does not include the new entry.',
      ],
    },
  },
  {
    version: '1.1.23',
    date: '2026-12-20',
    es: {
      title: 'Mapa con búsqueda, búsquedas locales, avisos para smartwatch y mantenimiento honesto',
      changes: [
        'Mapa: buscador de lugares y botón «Usar como destino» para cargarlo en Ruta.',
        'Búsquedas de direcciones que priorizan tu ubicación actual (por ejemplo «lavalle 350» muestra primero la de tu ciudad).',
        'Avisos de giro para cualquier smartwatch que reciba notificaciones: 1 izquierda, 2 derecha y 3 llegada, con 120 ms entre avisos y borrándose solos a los 4 segundos.',
        'Actualizaciones más compactas: se quitó la lista larga de versiones anteriores y queda el botón «Versiones anteriores» hacia la web.',
        'Mantenimiento honesto: el odómetro de la demo ya no se guarda y no se muestran km restantes sin lectura real o sin servicio registrado.',
      ],
    },
    en: {
      title: 'Map search, local search bias, smartwatch alerts and honest maintenance',
      changes: [
        'Map: place search and a “Use as destination” button to load it in Route.',
        'Address searches that prioritize your current location (for example “lavalle 350” shows the one in your city first).',
        'Turn alerts for any smartwatch that receives notifications: 1 left, 2 right and 3 arrival, 120 ms apart and clearing themselves after 4 seconds.',
        'Compact updates: the long previous-versions list was removed and the “Previous versions” button opens the website.',
        'Honest maintenance: demo odometer is no longer saved and no remaining km are shown without a real reading or logged service.',
      ],
    },
  },
  {
    version: '1.1.22',
    date: '2026-12-20',
    es: {
      title: 'Ajustes de la sirena y avisos de giro para Amazfit Band 7',
      changes: [
        'Ajustes → Scooter → Avisos del scooter: la sirena permite elegir si suena y/o vibra, cuánto dura (15 s, 30 s, 1 min o 2 min) y detenerla con «Detener sirena».',
        'Indicaciones de giro en Amazfit Band 7 (experimental): 1 aviso para izquierda, 2 para derecha y 3 para llegada, con botones para probar cada una.',
        'El ajuste «Vibrar en giros» ahora se aplica de verdad al iniciar un viaje.',
      ],
    },
    en: {
      title: 'Siren settings and turn alerts for Amazfit Band 7',
      changes: [
        'Settings → Scooter → Scooter alerts: the siren lets you choose whether it sounds and/or vibrates, how long it lasts (15 s, 30 s, 1 min or 2 min) and stop it with “Stop siren”.',
        'Turn directions on Amazfit Band 7 (experimental): 1 alert for left, 2 for right and 3 for arrival, with buttons to test each one.',
        'The “Vibrate on turns” setting is now actually applied when starting a trip.',
      ],
    },
  },
  {
    version: '1.1.21',
    date: '2026-12-20',
    es: {
      title: 'Arreglo de vibración de la sirena',
      changes: [
        'Al tocar «Silenciar» o desactivar la sirena se detiene también la vibración repetida (VibratorManager en Android 12+).',
        'Probado en OPPO/ColorOS con la sirena de prueba.',
      ],
    },
    en: {
      title: 'Siren vibration fix',
      changes: [
        'Tapping “Silence” or turning the siren off now also stops the repeating vibration (VibratorManager on Android 12+).',
        'Tested on OPPO/ColorOS with the test siren.',
      ],
    },
  },
  {
    version: '1.1.20',
    date: '2026-12-20',
    es: {
      title: 'Sirena opcional y aviso de pérdida de conexión',
      changes: [
        'Ajustes → Scooter → Avisos del scooter: sirena de alarma hasta silenciar (desactivada por defecto; suena y vibra hasta tocar «Silenciar» o hasta 2 minutos).',
        'Aviso de pérdida de conexión Bluetooth con el EROBOT con vibración y notificación, activado por defecto y desactivable.',
        'La desconexión manual con «Desconectar EROBOT» en Garaje no avisa; botón «Probar aviso de alarma» y acción «Silenciar».',
      ],
    },
    en: {
      title: 'Optional siren and connection-lost alert',
      changes: [
        'Settings → Scooter → Scooter alerts: alarm siren until silenced (off by default; sounds and vibrates until you tap “Silence” or up to 2 minutes).',
        'Bluetooth connection-lost alert with vibration and notification, on by default and can be disabled.',
        'Manual disconnect with “Disconnect EROBOT” in Garage does not alert; “Test alarm alert” button and “Silence” action.',
      ],
    },
  },
  {
    version: '1.1.19',
    date: '2026-12-20',
    es: {
      title: 'Aviso de alarma del XT5 bloqueado',
      changes: [
        'Con el EROBOT conectado, cuando el scooter bloqueado dispara su alarma la app lo detecta por Bluetooth (byte 4 de la trama 0x21), vibra, muestra una notificación y un aviso en pantalla.',
        'Se avisa una vez por episodio: mantiene 8 s entre tramas y espera 30 s entre alarmas nuevas; requiere el EROBOT dentro del rango Bluetooth.',
        'Telemetría y documentación actualizadas con los bytes de alarma (0x21 byte 4 y byte 11).',
      ],
    },
    en: {
      title: 'Locked XT5 alarm alert',
      changes: [
        'With the EROBOT connected, when the locked scooter triggers its alarm the app detects it over Bluetooth (frame 0x21 byte 4), vibrates, shows a notification and an on-screen warning.',
        'Alerts once per episode: holds 8 s between frames and waits 30 s between new alarms; requires the EROBOT within Bluetooth range.',
        'Telemetry and documentation updated with the alarm bytes (0x21 byte 4 and byte 11).',
      ],
    },
  },
  {
    version: '1.1.18',
    date: '2026-12-20',
    es: {
      title: 'Borrar viajes guardados',
      changes: [
        'Resumen del viaje (pestaña Viaje): botón «Borrar viaje» con confirmación.',
        'Ajustes → Scooter → Salud de batería → Últimos viajes: botón «Eliminar» por viaje con confirmación.',
        'Modo PC → Viajes: botón «Quitar viaje» en el detalle con confirmación y nueva API DELETE /api/trips/<id>.',
        'Al borrar el último viaje mostrado, el resumen se actualiza con el viaje guardado más reciente que quede.',
      ],
    },
    en: {
      title: 'Delete saved trips',
      changes: [
        'Trip summary (Trip tab): “Delete trip” button with confirmation.',
        'Settings → Scooter → Battery health → Latest trips: “Delete” button per trip with confirmation.',
        'PC mode → Trips: “Delete trip” button in the detail with confirmation and a new DELETE /api/trips/<id> endpoint.',
        'Deleting the last shown trip updates the summary to the newest remaining saved trip.',
      ],
    },
  },
  {
    version: '1.1.17',
    date: '2026-12-20',
    es: {
      title: 'Ubicación de respaldo, tutorial actualizado y documentación integrada',
      changes: [
        'Ubicación: si la lectura GPS de alta precisión no responde (por ejemplo bajo techo), la app intenta una lectura de respaldo con caché reciente; «Mi ubicación», el planificador y el estacionamiento funcionan igual.',
        'Tutorial guiado: el paso final ahora explica el Modo PC (servidor en el teléfono y página en la PC) en lugar de la app .exe y el panel anterior.',
        'Ajustes → Datos: se quitó la tarjeta vieja «Sincronizar con la PC» (QR y .exe); Pruebas de campo ahora pide probar el Modo PC.',
        'Inglés: los números del resumen de viaje y de salud de batería usan el formato del idioma; textos de guardado corregidos.',
        'Sitio: Documentación ya no resalta también App web y Panel PC; se quitó Panel PC del menú y «Ver guía del Modo PC» abre dentro del sitio con el botón mejor separado del texto.',
      ],
    },
    en: {
      title: 'Fallback location, updated tutorial and integrated documentation',
      changes: [
        'Location: if the high-accuracy GPS reading does not arrive (for example indoors), the app tries a fallback reading with a recent cache; “My location”, the planner and parking mode work the same.',
        'Guided tutorial: the final step now explains PC mode (local server on the phone and page on the PC) instead of the old .exe app and panel.',
        'Settings → Data: the old “Sync with PC” card (QR and .exe) was removed; Field tests now asks to try PC mode.',
        'English: trip summary and battery health numbers use the selected language format; saving texts updated.',
        'Site: Documentation no longer highlights Web app and PC panel too; PC panel was removed from the menu and “PC mode guide” opens inside the site with better spacing above the button.',
      ],
    },
  },
  {
    version: '1.1.16',
    date: '2026-12-20',
    es: {
      title: 'Modo PC con búsqueda, resumen con mapa y guardado con confirmación',
      changes: [
        'Modo PC: la búsqueda de direcciones y la geocodificación inversa vuelven a funcionar (Photon ya no acepta español como idioma).',
        'Modo PC más completo y ordenado: pestañas Estado, Viajes, Planificar y Programados, tema claro/oscuro, selector español/inglés, búsqueda y total de viajes, y edición de viajes programados.',
        'Resumen de viaje con mapa real: muestra el recorrido grabado y el trayecto planificado (si existía) con botones para ver u ocultar cada uno; el viaje guarda la geometría del plan.',
        'Al terminar un viaje, si no se recorrió casi nada o no se llegó al destino de la ruta planificada, la app pregunta si guardar, descartar o seguir viaje; descartar no guarda el viaje en el teléfono.',
        'Etiquetas de modo en inglés corregidas en Garaje y Diagnóstico.',
      ],
    },
    en: {
      title: 'PC mode with search, summary with map and confirmation before saving',
      changes: [
        'PC mode: address search and reverse geocoding work again (Photon no longer accepts Spanish as a language).',
        'PC mode is more complete and organized: Status, Trips, Plan and Planned tabs, light/dark theme, Spanish/English switch, trip search and totals, and planned trip editing.',
        'Trip summary with a real map: shows the recorded track and the planned route (when available) with buttons to show or hide each one; trips keep the planned geometry.',
        'When stopping a trip with almost no distance or before reaching the planned destination, the app asks whether to save, discard or keep riding; discarding does not save the trip on the phone.',
        'English mode labels fixed in Garage and Diagnostics.',
      ],
    },
  },
  {
    version: '1.1.15',
    date: '2026-12-20',
    es: {
      title: 'Aviso de actualización más prolijo',
      changes: [
        'El aviso de actualización ya no corta una misma oración en varios puntos naranjas por mayúsculas internas («Mi ubicación», «Modo PC»).',
        'Mismo arreglo en español e inglés.',
      ],
    },
    en: {
      title: 'Cleaner update notice',
      changes: [
        'The update notice no longer splits one sentence into several orange bullets at mid-sentence capitals (“My location”, “PC mode”).',
        'Same fix in Spanish and English.',
      ],
    },
  },
  {
    version: '1.1.14',
    date: '2026-12-20',
    es: {
      title: 'Mapa del Modo PC centrado en tu ubicación',
      changes: [
        'El mapa para programar viajes se centra solo en la ubicación del teléfono/navegador y agrega botón «Mi ubicación».',
        'Corregida la franja negra arriba del mapa en el detalle de viajes grabados.',
        'Capturas y sitio actualizados con pantallas nuevas más chicas.',
      ],
    },
    en: {
      title: 'PC mode map centered on your location',
      changes: [
        'The trip planning map centers on the phone/browser location automatically and adds a “My location” button.',
        'Fixed the black strip above the map in recorded trip details.',
        'Updated, smaller screenshots on the site and docs.',
      ],
    },
  },
  {
    version: '1.1.13',
    date: '2026-12-20',
    es: {
      title: 'Arreglo del mapa y diseño de la página del Modo PC',
      changes: [
        'Los mapas de la página del Modo PC ahora usan tiles públicos de OpenStreetMap (sin API key) con estilo oscuro.',
        'Página del Modo PC más ordenada: planificador en una columna, tarjetas de la misma altura y menos espacios vacíos.',
      ],
    },
    en: {
      title: 'PC mode page map and layout fix',
      changes: [
        'Maps on the PC mode page now use public OpenStreetMap tiles (no API key) with a dark style.',
        'Cleaner PC mode page: single-column planner, equal-height cards and fewer empty gaps.',
      ],
    },
  },
  {
    version: '1.1.12',
    date: '2026-12-20',
    es: {
      title: 'Mapa libre y tutorial más claro',
      changes: [
        'Nueva pestaña Mapa: mapa interactivo a pantalla completa para mirar alrededor, moverte con los dedos y volver a tu ubicación con «Mi ubicación»; funciona con la zona offline activa.',
        'El tutorial guiado ya no tapa la barra inferior y suma el paso de Mapa; el paso de conexión muestra solo Conectar EROBOT (sin demo) y espera la conexión.',
        'Modo PC: «Conectar desde la PC» aparece justo debajo del estado del servidor y la pantalla se desplaza sola al iniciar.',
        'La pantalla de carga respeta el idioma elegido en Ajustes.',
        'Modo PC: mapa interactivo para elegir los puntos A, B, C… del viaje programado con clic o arrastrando marcadores, y mapa real para ver el recorrido de cada viaje grabado.',
        'Estado en vivo en la PC: Luces encendidas y Bloqueo activo se resaltan con color e indicador.',
        'Atajos de la botonera M y Freno + M en Ajustes → Scooter y en la web, aclarando que fueron descubiertos probando el XT5 sin documentación oficial.',
        'Garaje y PC muestran también Limitador, Zero start/Kick start, Control de crucero y Unidades, resaltados cuando están activos.',
      ],
    },
    en: {
      title: 'Free map and clearer tutorial',
      changes: [
        'New Map tab: full-screen interactive map to look around, drag and zoom with your fingers and recenter on yourself with “My location”; works with the active offline area.',
        'The guided tutorial no longer covers the bottom bar and adds a Map step; the connection step shows only Connect EROBOT (no demo) and waits for the connection.',
        'PC mode: “Connect from the PC” now appears right below the server status and the screen scrolls to it on start.',
        'The loading screen respects the language chosen in Settings.',
        'PC mode: interactive map to pick points A, B, C… for a planned trip by clicking or dragging markers, and a real map for every recorded trip track.',
        'Live status on the PC: Lights on and Lock active are highlighted with color and a dot indicator.',
        'M button and Brake + M shortcuts in Settings → Scooter and on the site, noting they were discovered by testing the XT5 with no official documentation.',
        'Garage and PC also show Limiter, Zero start/Kick start, Cruise control and Units, highlighted when active.',
      ],
    },
  },
  {
    version: '1.1.11',
    date: '2026-12-20',
    es: {
      title: 'Modo PC activo en segundo plano',
      changes: [
        'El Modo PC corre en primer plano con una notificación fija: el servidor sigue activo con la pantalla apagada o la app en segundo plano.',
        'La notificación muestra la dirección para la PC y un botón «Detener modo PC»; también se detiene desde la app.',
        'Avisos de Ajustes → Experimental y del panel de PC actualizados.',
        'Aviso de nueva versión en inglés corregido: usa las notas en inglés del manifiesto.',
        'Pantalla de inicio renovada con el emblema de marca centrado sobre fondo oscuro, sin estiramientos.',
        'Modo PC más intuitivo: sin QR en el teléfono; muestra la dirección y el código de verificación, y la PC puede abrir la IP e ingresar el código.',
        'Programar viajes desde la PC y repetir viajes pasados: quedan en la pestaña PC listos para abrir en el planificador y comenzar.',
        'Configuración inicial de peso y equipaje habitual, siempre editable en Ajustes → Scooter → Peso y equipaje.',
        'Tutorial guiado por las pantallas reales: empieza mostrando cómo conectar el EROBOT (o probar demo) y sigue por Garaje, Ruta, Viaje, Mapas, Ajustes y Modo PC.',
        'Pantalla de carga con el emblema y «Cargando app…» sin estiramientos.',
      ],
    },
    en: {
      title: 'PC mode stays active in the background',
      changes: [
        'PC mode runs in the foreground with a fixed notification: the server stays active with the screen off or the app in the background.',
        'The notification shows the PC address and a “Stop PC mode” button; it can also be stopped from the app.',
        'Updated notice in Settings → Experimental and in the PC panel.',
        'Fixed the English new-version notice: it uses the English manifest notes.',
        'Redesigned launch screen with the brand emblem centered on a dark background, with no stretching.',
        'More intuitive PC mode: no QR on the phone; it shows the address and verification code, and the PC can open the IP and enter the code.',
        'Plan trips from the PC and repeat past trips: they appear in the PC tab ready to open in the planner and start.',
        'Initial setup for rider weight and usual luggage, always editable in Settings → Scooter → Weight and luggage.',
        'Guided tutorial through the real screens: starts by showing how to connect EROBOT (or try the demo) and continues through Garage, Route, Trip, Maps, Settings and PC mode.',
        'Launch/loading screen with the emblem and “Loading app…” with no stretching.',
      ],
    },
  },
  {
    version: '1.1.10',
    date: '2026-12-20',
    es: {
      title: 'Modo PC, atrás de Android y Viaje libre destacado',
      changes: [
        'Sección Experimental en Ajustes con Modo PC: el teléfono sirve un panel web local por Wi‑Fi para abrirlo desde la PC sin instalar .exe.',
        'Botón Atrás de Android: cierra modales, achica el mapa agrandado y vuelve sin cerrar la app.',
        'Ubicación más precisa, deslizar el planificador para agrandar el mapa y Viaje libre destacado en Garaje y web.',
        'Mapa offline más rápido con porcentaje, gestos de dos dedos más estables, chip de conexión como indicador y novedades anteriores en inglés.',
      ],
    },
    en: {
      title: 'PC mode, Android Back and highlighted Free trip',
      changes: [
        'Experimental section in Settings with PC mode: the phone serves a local web panel over Wi‑Fi to open from the PC without installing an .exe.',
        'Android Back button: closes modals, shrinks the enlarged map and goes back without closing the app.',
        'More accurate location, swipe the planner down to enlarge the map and highlighted Free trip in the Garage and website.',
        'Faster offline map download with percentage, steadier two-finger gestures, connection chip as a status indicator and localized previous release notes.',
      ],
    },
  },
  {
    version: '1.1.9',
    date: '2026-12-20',
    es: {
      title: 'Ajustes más ordenados y novedades al abrir',
      changes: [
        'Nueva pestaña Proyecto en Ajustes: Donaciones voluntarias y Proyecto open source tienen su propia sección, separadas de Mapas.',
        'Ajustes reorganizados y en orden claro: General, Scooter, Mapas, Datos y Proyecto.',
        'Al abrir la app por primera vez después de instalar o actualizar se muestran los cambios de la versión; el aviso de actualización también incluye las novedades.',
        'Revisión completa de traducciones ES/EN y página de donaciones en el sitio web.',
      ],
    },
    en: {
      title: 'Cleaner settings and what’s new on open',
      changes: [
        'New Project tab in Settings: Voluntary donations and Open source project now have their own section, separated from Maps.',
        'Settings reorganized in a clear order: General, Scooter, Maps, Data and Project.',
        'Opening the app for the first time after installing or updating shows the version changes; the update notice also includes the release notes.',
        'Full ES/EN translation review and a dedicated donations page on the website.',
      ],
    },
  },
  {
    version: '1.1.8',
    date: '2026-12-20',
    es: {
      title: 'Nuevo icono vectorial de la app',
      changes: [
        'Icono Android adaptativo nuevo (monopatín eléctrico lateral, arco de velocímetro y pin de ubicación) en todas las densidades.',
        'Iconos PWA, favicon, logo del header, panel de PC y pantallas de inicio actualizados.',
        'Emblema de marca “XT5 CONTROL” y página de novedades en el sitio.',
      ],
    },
    en: {
      title: 'New vector app icon',
      changes: [
        'New Android adaptive icon (side-view electric scooter, speedometer arc and location pin) in every density.',
        'Updated PWA icons, favicon, header logo, PC panel and splash screens.',
        '“XT5 CONTROL” brand emblem and changelog page on the website.',
      ],
    },
  },
  {
    version: '1.1.7',
    date: '2026-12-20',
    es: {
      title: 'Modo estacionamiento, calibración y bajo consumo',
      changes: [
        'Modo estacionamiento: guardá con GPS preciso dónde dejaste el scooter, mirá el marcador P, planificá el regreso con «Cómo llegar» y recibí aviso de batería baja.',
        'Calibración de autonomía con viajes reales y CSV de Pruebas de campo (consumo observado, rango corregido e incertidumbre).',
        'Modo de bajo consumo adaptativo para GPS y Bluetooth, y exportar todos los viajes (CSV/GPX/ZIP) o importar viajes de un respaldo.',
        'Zonas offline renombrables con fecha y cobertura, aviso si no hay ninguna guardada, reconexión automática del EROBOT al reabrir y recordatorios de carga y mantenimiento.',
      ],
    },
    en: {
      title: 'Parking mode, calibration and low power',
      changes: [
        'Parking mode: save where you left the scooter with precise GPS, see the P marker, plan the return with “Directions” and get a low battery warning.',
        'Range calibration from real trips and the Field tests CSV (observed consumption, calibrated range and uncertainty).',
        'Adaptive low power mode for GPS and Bluetooth, plus export all trips (CSV/GPX/ZIP) or import trips from a backup.',
        'Renameable offline areas with date and coverage, warning when none is saved, automatic EROBOT reconnection on open and charge/maintenance reminders.',
      ],
    },
  },
  {
    version: '1.1.6',
    date: '2026-12-20',
    es: {
      title: 'Mapa offline sin catálogo y tutorial que pregunta',
      changes: [
        'El mapa offline se guarda eligiendo directamente una zona en el mapa, sin catálogo de packs.',
        'El tutorial de primer uso pregunta «¿Querés guardar un mapa offline?» y abre el selector de zona.',
        'Nueva tarjeta de Mapa offline con zonas guardadas para activar, renombrar o borrar.',
      ],
    },
    en: {
      title: 'Offline map without catalog and a tutorial that asks',
      changes: [
        'The offline map is saved by picking an area directly on the map, with no pack catalog.',
        'The first-run tutorial asks “Want to save an offline map?” and opens the area picker.',
        'New Offline map card with saved areas to activate, rename or delete.',
      ],
    },
  },
  {
    version: '1.1.5',
    date: '2026-12-20',
    es: {
      title: 'Clima por hora, reconexión automática y consumo por tramo',
      changes: [
        'Pronóstico por hora a la hora de salida (hasta 7 días) y penalización por lluvia en el cálculo.',
        'Reconexión automática del EROBOT tras un corte, con estado «Reconectando» y botón cancelar.',
        'Consumo real por tramo entre paradas en el resumen y últimos viajes en Salud de batería.',
      ],
    },
    en: {
      title: 'Hourly weather, automatic reconnection and consumption per leg',
      changes: [
        'Hourly forecast at departure time (up to 7 days) and rain penalty in the estimate.',
        'Automatic EROBOT reconnection after a drop, with “Reconnecting” state and cancel button.',
        'Observed consumption per leg between stops in the summary and latest trips in Battery health.',
      ],
    },
  },
  {
    version: '1.1.4',
    date: '2026-12-19',
    es: {
      title: 'Pruebas de campo y proyecto independiente',
      changes: [
        'Pruebas de campo con checklist de validaciones reales y exportación CSV de viajes.',
        'Aviso visible de proyecto independiente, no afiliado a Vortex ni MAXWHEEL.',
        'Panel web recomendado como opción principal y app de escritorio .exe opcional.',
      ],
    },
    en: {
      title: 'Field tests and independent project notice',
      changes: [
        'Field tests with a real validation checklist and trip CSV export.',
        'Visible independent project notice, not affiliated with Vortex or MAXWHEEL.',
        'Web panel recommended as the main option and optional .exe desktop app.',
      ],
    },
  },
  {
    version: '1.1.3',
    date: '2026-12-19',
    es: {
      title: 'Vigilancia experimental y tutorial de primer uso',
      changes: [
        'Vigilancia experimental al estacionar con avisos de desbloqueo, desconexión y posible alarma.',
        'Tutorial de primer uso de 6 pasos, reabrible desde Ajustes.',
        'Ajustes organizados por pestañas y tutorial del panel de PC.',
      ],
    },
    en: {
      title: 'Experimental watch and first-run tutorial',
      changes: [
        'Experimental parking watch with unlock, disconnect and possible alarm alerts.',
        '6-step first-run tutorial, reopenable from Settings.',
        'Tabbed Settings and PC panel tutorial.',
      ],
    },
  },
  {
    version: '1.1.2',
    date: '2026-12-19',
    es: {
      title: 'Tema claro, ubicación y donaciones USDT',
      changes: [
        'Tema claro corregido en la app y la web.',
        'Mapa con marcadores compactos, ubicación automática y botón «Mi ubicación».',
        'Donaciones en USDT sumadas a Mercado Pago y AstroPay.',
      ],
    },
    en: {
      title: 'Light theme, location and USDT donations',
      changes: [
        'Light theme fixes in the app and web.',
        'Map with compact markers, automatic location and “My location” button.',
        'USDT donations added alongside Mercado Pago and AstroPay.',
      ],
    },
  },
  {
    version: '1.1.1',
    date: '2026-12-19',
    es: {
      title: 'App de escritorio para Windows y mapa ampliable',
      changes: [
        'Nueva app de escritorio nativa en un solo .exe, sin Node ni scripts ocultos.',
        'Mapa según el tema claro/oscuro y botón para ampliarlo a pantalla completa.',
      ],
    },
    en: {
      title: 'Windows desktop app and expandable map',
      changes: [
        'New native desktop app as a single .exe, with no Node or hidden scripts.',
        'Theme-aware map (light/dark) and full-screen expand button.',
      ],
    },
  },
  {
    version: '1.1.0',
    date: '2026-12-19',
    es: {
      title: 'Reruteo offline, mapas descargables y panel web',
      changes: [
        'Reruteo automático offline durante el viaje con vibración, voz y notificación.',
        'Mapas offline descargables por zona y panel web PWA para ver viajes.',
        'Proyecto open source (MIT), GitHub público y actualizaciones opcionales.',
      ],
    },
    en: {
      title: 'Offline rerouting, downloadable maps and web panel',
      changes: [
        'Offline automatic rerouting during trips with vibration, voice and notification.',
        'Downloadable offline map areas and PWA web panel to view trips.',
        'Open source project (MIT), public GitHub and optional updates.',
      ],
    },
  },
  {
    version: '1.0.0',
    date: '2026-12-19',
    es: {
      title: 'Primera versión para Android',
      changes: [
        'Telemetría Bluetooth LE del EROBOT: batería, voltaje, velocidad, odómetro, modos, luces y bloqueo.',
        'Grabación de viajes con pantalla apagada, voz para giros, favoritos y respaldo JSON.',
      ],
    },
    en: {
      title: 'First Android version',
      changes: [
        'EROBOT Bluetooth LE telemetry: battery, voltage, speed, odometer, modes, lights and lock.',
        'Screen-off trip recording, voice for turns, favorites and JSON backup.',
      ],
    },
  },
];

export function getAppRelease(version: string): AppRelease | null {
  const clean = String(version || '').replace(/^v/i, '');
  return APP_RELEASES.find((release) => release.version === clean) ?? null;
}

export function getReleaseTitle(version: string, lang: ReleaseLang): string {
  const release = getAppRelease(version);
  return release ? release[lang].title : '';
}

export function getReleaseChanges(version: string, lang: ReleaseLang): string[] {
  const release = getAppRelease(version);
  return release ? [...release[lang].changes] : [];
}

/** Si no hay ficha local (versión más nueva publicada después), usa las notas del manifiesto. */
export function releaseChangesFromNotes(notes: string | null | undefined): string[] {
  if (!notes || !notes.trim()) return [];
  // Solo cortar en fin de oración real (punto/signo + espacio + mayúscula), no en
  // mayúsculas internas como «Mi ubicación» o «Modo PC».
  return notes
    .split(/\s*[;\n]\s*|(?<=[.!?])\s+(?=[A-ZÁÉÍÓÚÑ¡¿])/)
    .map((part) => part.replace(/^\s*[-•]\s*/, '').trim())
    .filter(Boolean);
}

export function loadSeenVersion(): string | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    const value = localStorage.getItem(SEEN_VERSION_KEY);
    return value && value.trim() ? value.trim() : null;
  } catch {
    return null;
  }
}

export function saveSeenVersion(version: string = APP_RELEASES[0]?.version ?? ''): void {
  try {
    if (typeof localStorage === 'undefined' || !version) return;
    localStorage.setItem(SEEN_VERSION_KEY, String(version).replace(/^v/i, ''));
  } catch {
    // ignorar
  }
}

export function shouldShowWhatsNew(seenVersion: string | null, currentVersion: string): boolean {
  return String(seenVersion || '').replace(/^v/i, '') !== String(currentVersion || '').replace(/^v/i, '');
}
