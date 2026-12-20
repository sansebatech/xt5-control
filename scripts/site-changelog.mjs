// Contenido bilingüe de la página de novedades / changelog del sitio.

const REPO = 'https://github.com/sansebatech/xt5-control';

const RELEASES = [
  {
    version: '1.1.25',
    date: '2026-12-20',
    es: {
      title: 'Mapa ampliado, lista de viajes y ver consumo',
      summary:
        'La pestaña Viaje suma lista de viajes guardados, mapa ampliado interactivo para el viaje activo y los viajes guardados, detalle de consumo desplegable, datos completos del viaje y suavizado de lecturas de batería.',
      items: [
        'Mapa del viaje activo: tocás el mapa y se abre grande con la ruta, el recorrido, las paradas, tu ubicación y controles de zoom/encuadrar/Mi ubicación; se arrastra y hace zoom.',
        'Mapa del viaje guardado: tocás el mapa del detalle y se abre en grande; Recorrido y Plan se pueden ver juntos o separados, con el Plan celeste punteado encima del recorrido.',
        'Lista de viajes: sin viaje activo la pestaña Viaje muestra los viajes guardados; tocás uno y ves todo su detalle con botón Volver a viajes. Al terminar un viaje se abre su resumen; si se descarta vuelve a la lista.',
        'Ver consumo: botón desplegable en el resumen con consumo real, batería usada, energía estimada, autonomía equivalente, distancia y tiempos.',
        'Datos del viaje: distancia y tiempo planificados, % del plan, batería planeada, voltajes y recálculos.',
        'Batería/voltaje suavizados (máximo reciente de batería y mediana de voltaje) para evitar picos transitorios bajo carga.',
      ],
    },
    en: {
      title: 'Enlarged map, trip list and working consumption details',
      summary:
        'The Trip tab adds a saved-trips list, an enlarged interactive map for the active trip and saved trips, expandable consumption details, full trip data and smoother battery readings.',
      items: [
        'Active trip map: tap the map to open it large with the active route, recorded track, stops, your location and zoom/fit/My location controls; drag and pinch to explore.',
        'Saved trip map: tap the map in the detail view to open it large; Recorded and Plan can be shown together or separately, with the dashed blue Plan drawn above the recorded track.',
        'Trip list: with no active trip, the Trip tab lists saved trips; tap one to open its full detail with a Back to trips button. Finishing a trip opens its summary; discarding returns to the list.',
        'View consumption: expandable button in the summary with real Wh/km, battery used, estimated energy, equivalent range, distance and moving/stopped times.',
        'Trip data: planned distance and time, % of plan, planned arrival battery, voltages and recalculations.',
        'Battery/voltage smoothing (recent max battery and median voltage) to avoid transient load drops.',
      ],
    },
    hasExe: false,
    hasApk: true,
  },
  {
    version: '1.1.24',
    date: '2026-12-20',
    es: {
      title: 'Ajustes de viaje tras la prueba real',
      summary:
        'Corregido lo que apareció en los viajes reales: llegada con recorrido más corto, sin aviso de incompleto al alcanzar el destino, saltos de GPS descartados, plan original en el resumen y tramos sin duplicar.',
      items: [
        'El aviso de llegada (3 avisos en el reloj + vibración + voz) ahora también se dispara al alcanzar la última parada aunque el recorrido real sea más corto que el planificado.',
        'Si se llegó al destino, Terminar viaje guarda directo sin el cartel de recorrido incompleto por hacer menos del 85 % de la distancia planificada.',
        'Los saltos imposibles de GPS se descartan por completo: no ensucian el track, la distancia ni el ruteo.',
        'El resumen conserva el trazado del plan original aunque haya recálculos por desvío.',
        'El remanente después de llegar se suma al último tramo en vez de duplicar un tramo con el mismo nombre y batería 0 %.',
        'El aviso de actualización en inglés usa notesEn cuando la app instalada aún no tiene la ficha local de la versión nueva.',
      ],
    },
    en: {
      title: 'Trip fixes from the real ride test',
      summary:
        'Fixed what showed up on the real trips: arrival with a shorter route, no incomplete warning when the destination is reached, GPS jumps discarded, original plan in the summary and no duplicated legs.',
      items: [
        'The arrival cue (3 alerts on the watch + vibration + voice) now also fires when the last stop is reached even if the actual route is shorter than planned.',
        'If the destination was reached, End trip saves directly without the incomplete-trip confirmation for covering less than 85 % of the planned distance.',
        'Impossible GPS jumps are fully discarded: they no longer pollute the track, distance or routing.',
        'The summary keeps the original planned route even after off-route recalculations.',
        'The remainder after arriving is merged into the last leg instead of duplicating a leg with the same name and 0 % battery.',
        'The English update notice uses notesEn when the installed app does not yet have the local entry for the new version.',
      ],
    },
    hasExe: false,
    hasApk: true,
  },
  {
    version: '1.1.23',
    date: '2026-12-20',
    es: {
      title: 'Mapa con búsqueda, búsquedas locales, avisos para smartwatch y mantenimiento honesto',
      summary:
        'La pestaña Mapa ahora busca lugares y los usa como destino, las búsquedas priorizan tu ubicación, los avisos de giro sirven para cualquier smartwatch, son casi instantáneos y se borran solos, y mantenimiento deja de inventar km.',
      items: [
        'Mapa: buscador de lugares con vista previa en el mapa y botón «Usar como destino» que lo carga en Ruta (completa «Mi ubicación» si el origen está vacío).',
        'Búsquedas locales: Photon con lat/lon, zoom 16 y sesgo fuerte a tu ubicación; «lavalle 350» muestra primero la de tu ciudad en lugar de Córdoba.',
        'Avisos de giro para cualquier smartwatch o band que reciba notificaciones del teléfono (por ejemplo Zepp): izquierda = 1 aviso, derecha = 2 seguidos y llegada = 3 seguidos, con 120 ms entre avisos y borrándose solos de la barra a los 4 segundos.',
        'Actualizaciones más compactas: se quitó la lista larga de versiones anteriores; el botón «Versiones anteriores» abre la sección de descargas del sitio con todas las versiones, hashes y enlaces.',
        'Mantenimiento y demo: el odómetro de la demo ya no se guarda como real (clave nueva xt5.lastOdometer.v2) y los recordatorios muestran «Sin lectura del scooter» o «Sin service registrado» en vez de km inventados.',
        'Sitio: corregida la codificación de tildes y eñes en scripts/site-shell.mjs.',
      ],
    },
    en: {
      title: 'Map search, local search bias, smartwatch alerts and honest maintenance',
      summary:
        'The Map tab now searches places and uses them as destination, searches prioritize your location, turn alerts work for any smartwatch, are almost instant and clear themselves, and maintenance no longer invents km.',
      items: [
        'Map: place search with preview on the map and a “Use as destination” button that loads it in Route (fills “My location” if the origin is empty).',
        'Local searches: Photon with lat/lon, zoom 16 and strong bias to your location; “lavalle 350” shows the one in your city first instead of Córdoba.',
        'Turn alerts for any smartwatch or band that receives phone notifications (for example Zepp): left = 1 alert, right = 2 in quick succession and arrival = 3 in quick succession, 120 ms apart and clearing themselves from the bar after 4 seconds.',
        'Compact updates: the long previous-versions list was removed; the “Previous versions” button opens the site downloads section with every version, hashes and links.',
        'Maintenance and demo: the demo odometer is no longer saved as real (new key xt5.lastOdometer.v2) and reminders show “No scooter reading” or “No service logged” instead of invented km.',
        'Site: fixed encoding of accents and ñ in scripts/site-shell.mjs.',
      ],
    },
    hasExe: false,
    hasApk: true,
  },
  {
    version: '1.1.22',
    date: '2026-12-20',
    es: {
      title: 'Ajustes de la sirena y avisos de giro para Amazfit Band 7',
      summary:
        'La sirena de alarma ahora permite elegir sonido, vibración y duración, y se suma una opción experimental para recibir las indicaciones de giro en la Amazfit Band 7 mediante notificaciones para Zepp.',
      items: [
        'Ajustes → Scooter → Avisos del scooter: la sirena se puede configurar para que suene y/o vibre, durar 15 s, 30 s, 1 min o 2 min, y detenerse con «Detener sirena», «Silenciar» en la notificación o el cartel rojo, desactivándola o al terminar la duración.',
        'Indicaciones de giro en Amazfit Band 7 (experimental): publica notificaciones silenciosas para Zepp con 1 aviso para giro a la izquierda, 2 para giro a la derecha y 3 para llegada, con botones para probar cada una.',
        'El ajuste «Vibrar en giros» ahora se aplica de verdad al iniciar un viaje.',
        'Probado en teléfono real con la sirena (solo vibración a los 15 s, solo sonido y detención) y los avisos 1/2/3; falta probar con la band física y confirmar en Zepp.',
      ],
    },
    en: {
      title: 'Siren settings and turn alerts for Amazfit Band 7',
      summary:
        'The alarm siren now lets you choose sound, vibration and duration, and an experimental option delivers turn directions to the Amazfit Band 7 through Zepp notifications.',
      items: [
        'Settings → Scooter → Scooter alerts: the siren can be set to sound and/or vibrate, last 15 s, 30 s, 1 min or 2 min, and stop with “Stop siren”, “Silence” in the notification or red banner, turning it off or when the duration ends.',
        'Turn directions on Amazfit Band 7 (experimental): posts silent notifications for Zepp with 1 alert for left turns, 2 for right turns and 3 for arrival, with buttons to test each one.',
        'The “Vibrate on turns” setting is now actually applied when starting a trip.',
        'Tested on a real phone with the siren (vibration-only stopping at 15 s, sound-only and stop) and the 1/2/3 alerts; still pending testing with the physical band and confirming in Zepp.',
      ],
    },
    hasExe: false,
    hasApk: true,
  },
  {
    version: '1.1.21',
    date: '2026-12-20',
    es: {
      title: 'Arreglo de vibración de la sirena',
      summary: 'Al tocar «Silenciar» o desactivar la sirena ahora se detiene también la vibración repetida en Android 12+ (VibratorManager).',
      items: [
        'La sirena de alarma cancela sonido y vibración al tocar «Silenciar», al tocar el cartel de la app o al desactivar la opción en Ajustes.',
        'Se usa VibratorManager en Android 12+ para asegurar la cancelación también en equipos OPPO/ColorOS.',
      ],
    },
    en: {
      title: 'Siren vibration fix',
      summary: 'Tapping “Silence” or turning the siren off now also stops the repeating vibration on Android 12+ (VibratorManager).',
      items: [
        'The alarm siren cancels sound and vibration when tapping “Silence”, tapping the in-app banner or turning the option off in Settings.',
        'Uses VibratorManager on Android 12+ to ensure cancellation on OPPO/ColorOS devices too.',
      ],
    },
    hasExe: false,
    hasApk: true,
  },
  {
    version: '1.1.20',
    date: '2026-12-20',
    es: {
      title: 'Sirena opcional y aviso de pérdida de conexión',
      summary:
        'La alarma del XT5 bloqueado se puede repetir como sirena hasta silenciar, y la app avisa con vibración y notificación si se pierde la conexión Bluetooth con el scooter.',
      items: [
        'Ajustes → Scooter → Avisos del scooter: interruptor «Sirena de alarma hasta silenciar» (desactivado por defecto; suena y vibra hasta tocar «Silenciar» o hasta 2 minutos).',
        'Aviso de pérdida de conexión con vibración y notificación (activado por defecto, se puede desactivar).',
        'La desconexión manual con «Desconectar EROBOT» en Garaje no dispara el aviso, así podés apagar el scooter sin notificación.',
        'Botón «Probar aviso de alarma» y acción «Silenciar» en la notificación y en el cartel de la app.',
      ],
    },
    en: {
      title: 'Optional siren and connection-lost alert',
      summary:
        'The locked XT5 alarm can repeat as a siren until silenced, and the app alerts with vibration and a notification if Bluetooth connection to the scooter is lost.',
      items: [
        'Settings → Scooter → Scooter alerts: “Alarm siren until silenced” switch (off by default; sounds and vibrates until you tap “Silence” or up to 2 minutes).',
        'Connection-lost alert with vibration and notification (on by default, can be disabled).',
        'Manual disconnect with “Disconnect EROBOT” in Garage does not trigger the alert, so you can turn off the scooter without a notification.',
        '“Test alarm alert” button and “Silence” action in the notification and in the in-app banner.',
      ],
    },
    hasExe: false,
    hasApk: true,
  },
  {
    version: '1.1.19',
    date: '2026-12-20',
    es: {
      title: 'Aviso de alarma del XT5 bloqueado',
      summary:
        'Con el EROBOT conectado, cuando el scooter bloqueado dispara su alarma la app lo detecta por Bluetooth, vibra, muestra una notificación y un aviso en pantalla.',
      items: [
        'Alarma detectada por BLE: en tres alarmas reales el byte 4 de la trama 0x21 pasó de 0 a valores de 20 a 220 mientras sonaba la alarma con el scooter bloqueado y quieto (el byte 11 subió a 1–2 en una de ellas).',
        'Aviso en el teléfono: notificación de alta prioridad con sonido y vibración más un banner en la app («¡Alarma del XT5 detectada!»), una vez por episodio con espera de 30 s entre alarmas nuevas.',
        'Requiere el EROBOT conectado dentro del rango Bluetooth; no distingue la causa de la alarma.',
        'Telemetría y documentación actualizadas con los bytes de alarma en la app, el teléfono y el README/documentación ES/EN.',
      ],
    },
    en: {
      title: 'Locked XT5 alarm alert',
      summary:
        'With the EROBOT connected, when the locked scooter triggers its alarm the app detects it over Bluetooth, vibrates, shows a notification and an on-screen warning.',
      items: [
        'Alarm detected over BLE: in three real alarms byte 4 of frame 0x21 went from 0 to values from 20 to 220 while the alarm sounded with the scooter locked and still (byte 11 rose to 1–2 in one of them).',
        'Phone alert: high-priority notification with sound and vibration plus an in-app banner (“XT5 alarm detected!”), once per episode with a 30 s wait between new alarms.',
        'Requires the EROBOT connected within Bluetooth range; it does not distinguish the cause of the alarm.',
        'Telemetry and documentation updated with the alarm bytes in the app, the phone and the ES/EN README/docs.',
      ],
    },
    hasExe: false,
    hasApk: true,
  },
  {
    version: '1.1.18',
    date: '2026-12-20',
    es: {
      title: 'Borrar viajes guardados',
      summary:
        'Ahora se pueden borrar los viajes guardados desde el teléfono y desde el Modo PC, con confirmación; si borrás el último que se muestra, la app pasa al viaje anterior o al estado vacío.',
      items: [
        'Resumen del viaje (pestaña Viaje): botón «Borrar viaje» con confirmación.',
        'Ajustes → Scooter → Salud de batería → Últimos viajes: botón «Eliminar» por viaje con confirmación.',
        'Modo PC → Viajes: botón «Quitar viaje» en el detalle con confirmación y nueva API DELETE /api/trips/<id>.',
        'Al borrar el último viaje mostrado, el resumen se actualiza con el viaje guardado más reciente que quede.',
      ],
    },
    en: {
      title: 'Delete saved trips',
      summary:
        'Saved trips can now be deleted from the phone and from PC mode with confirmation; deleting the last shown trip switches to the previous saved trip or the empty state.',
      items: [
        'Trip summary (Trip tab): “Delete trip” button with confirmation.',
        'Settings → Scooter → Battery health → Latest trips: “Delete” button per trip with confirmation.',
        'PC mode → Trips: “Delete trip” button in the detail with confirmation and a new DELETE /api/trips/<id> endpoint.',
        'Deleting the last shown trip updates the summary to the newest remaining saved trip.',
      ],
    },
    hasExe: false,
    hasApk: true,
  },
  {
    version: '1.1.17',
    date: '2026-12-20',
    es: {
      title: 'Ubicación de respaldo, tutorial actualizado y documentación integrada',
      summary:
        'Si el GPS no tiene una lectura fresca, Mi ubicación y las acciones de ubicación usan una lectura de respaldo; el tutorial y Ajustes dejan atrás las menciones al .exe y el sitio ordena la navegación de la documentación.',
      items: [
        'Ubicación: si la lectura GPS de alta precisión no responde (por ejemplo bajo techo), la app intenta una lectura de respaldo con caché reciente; «Mi ubicación», el planificador y el estacionamiento funcionan igual.',
        'Tutorial guiado: el paso final ahora explica el Modo PC (servidor en el teléfono y página en la PC) en lugar de la app .exe y el panel anterior.',
        'Ajustes → Datos: se quitó la tarjeta vieja «Sincronizar con la PC» (QR y .exe); Pruebas de campo ahora pide probar el Modo PC.',
        'Inglés: los números del resumen de viaje y de salud de batería usan el formato del idioma; textos de guardado corregidos.',
        'Sitio: Documentación ya no resalta también App web y Panel PC; se quitó Panel PC del menú para no confundir (el Modo PC lo reemplaza); «Ver guía del Modo PC» abre dentro del sitio con un botón mejor separado del texto.',
      ],
    },
    en: {
      title: 'Fallback location, updated tutorial and integrated documentation',
      summary:
        'When GPS has no fresh fix, My location and location actions use a fallback reading; the tutorial and Settings no longer mention the old .exe, and the site cleans up documentation navigation.',
      items: [
        'Location: if the high-accuracy GPS reading does not arrive (for example indoors), the app tries a fallback reading with a recent cache; “My location”, the planner and parking mode work the same.',
        'Guided tutorial: the final step now explains PC mode (local server on the phone and page on the PC) instead of the old .exe app and panel.',
        'Settings → Data: the old “Sync with PC” card (QR and .exe) was removed; Field tests now asks to try PC mode.',
        'English: trip summary and battery health numbers use the selected language format; saving texts updated.',
        'Site: Documentation no longer highlights Web app and PC panel too; PC panel was removed from the menu to avoid confusion (PC mode replaces it); “PC mode guide” opens inside the site with better spacing above the button.',
      ],
    },
    hasExe: false,
    hasApk: true,
  },
  {
    version: '1.1.16',
    date: '2026-12-20',
    es: {
      title: 'Modo PC con búsqueda, resumen con mapa y guardado con confirmación',
      summary:
        'La búsqueda de direcciones en Modo PC vuelve a funcionar, el resumen del viaje muestra un mapa real y al terminar un viaje sin recorrido o sin llegar al destino la app pregunta si guardarlo o descartarlo.',
      items: [
        'Modo PC: la búsqueda de direcciones y la geocodificación inversa vuelven a funcionar (Photon ya no acepta español como idioma).',
        'Modo PC más completo y ordenado: pestañas Estado, Viajes, Planificar y Programados, tema claro/oscuro, selector español/inglés, búsqueda y total de viajes, y edición de viajes programados.',
        'Resumen de viaje con mapa real: muestra el recorrido grabado y el trayecto planificado (si existía) con botones para ver u ocultar cada uno; el viaje guarda la geometría del plan.',
        'Al terminar un viaje, si no se recorrió casi nada o no se llegó al destino de la ruta planificada, la app pregunta si guardar, descartar o seguir viaje; descartar no guarda el viaje en el teléfono.',
        'Etiquetas de modo en inglés corregidas en Garaje y Diagnóstico.',
      ],
    },
    en: {
      title: 'PC mode with search, summary with map and confirmation before saving',
      summary:
        'Address search in PC mode works again, the trip summary shows a real map and when stopping a trip with no distance or before reaching the destination the app asks whether to save or discard it.',
      items: [
        'PC mode: address search and reverse geocoding work again (Photon no longer accepts Spanish as a language).',
        'PC mode is more complete and organized: Status, Trips, Plan and Planned tabs, light/dark theme, Spanish/English switch, trip search and totals, and planned trip editing.',
        'Trip summary with a real map: shows the recorded track and the planned route (when available) with buttons to show or hide each one; trips keep the planned geometry.',
        'When stopping a trip with almost no distance or before reaching the planned destination, the app asks whether to save, discard or keep riding; discarding does not save the trip on the phone.',
        'English mode labels fixed in Garage and Diagnostics.',
      ],
    },
    hasExe: false,
    hasApk: true,
  },
  {
    version: '1.1.15',
    date: '2026-12-20',
    es: {
      title: 'Aviso de actualización más prolijo',
      summary:
        'El aviso de actualización ya no parte una oración en varios puntos naranjas por mayúsculas internas como «Mi ubicación» o «Modo PC».',
      items: [
        'Las notas de `updates.json` se separan solo en fin de oración o punto y coma, no en mayúsculas internas.',
        'Aplica igual en español e inglés; el popup de novedades muestra un ítem por oración o viñeta.',
      ],
    },
    en: {
      title: 'Cleaner update notice',
      summary:
        'The update notice no longer splits a sentence into several orange bullets at mid-sentence capitals like “My location” or “PC mode”.',
      items: [
        'Notes from `updates.json` are split only at sentence ends or semicolons, not at mid-sentence capitals.',
        'Same behavior in Spanish and English; the update popup shows one item per sentence or bullet.',
      ],
    },
    hasExe: true,
    hasApk: true,
  },
  {
    version: '1.1.14',
    date: '2026-12-20',
    es: {
      title: 'Mapa del Modo PC centrado en tu ubicación',
      summary:
        'El mapa para programar viajes en la PC se centra automáticamente en tu ubicación y suma el botón «Mi ubicación»; se corrige la franja negra del detalle de viajes y se actualizan capturas y sitio.',
      items: [
        'Mapa de «Programar un viaje» centrado en la ubicación del teléfono (o del navegador) con zoom de calle al abrir, y botón «Mi ubicación» en los mapas.',
        'Nueva API /api/location en el teléfono: última ubicación GPS/red conocida, con respaldo en el último punto del viaje guardado.',
        'Detalle de viaje grabado sin la franja negra superior: el SVG de respaldo queda oculto cuando se muestra el mapa interactivo.',
        'Capturas nuevas y más livianas en el sitio, docs y README (Garaje real, Mapa libre, Atajos, Ajustes, resumen y Modo PC).',
      ],
    },
    en: {
      title: 'PC mode map centered on your location',
      summary:
        'The PC trip planning map centers on your location automatically and adds a “My location” button; the black strip in trip details is fixed and screenshots/site are updated.',
      items: [
        'Trip planning map centers on the phone (or browser) location with street zoom on open, plus a “My location” button on both maps.',
        'New /api/location endpoint on the phone: last known GPS/network location, falling back to the last point of the latest saved trip.',
        'Recorded trip detail without the top black strip: the fallback SVG stays hidden when the interactive map is shown.',
        'New, lighter screenshots on the site, docs and README (real Garage, Free map, Shortcuts, Settings, summary and PC mode).',
      ],
    },
    hasExe: true,
    hasApk: true,
  },
  {
    version: '1.1.13',
    date: '2026-12-20',
    es: {
      title: 'Arreglo del mapa y diseño de la página del Modo PC',
      summary:
        'La página del Modo PC vuelve a mostrar mapas (tiles públicos de OpenStreetMap sin API key) y queda más ordenada: planificador en una columna, tarjetas de la misma altura y menos huecos vacíos.',
      items: [
        'Mapas de la página del Modo PC con tiles de OpenStreetMap (sin clave) y filtro oscuro, tanto al programar un viaje como al ver un viaje grabado.',
        'Planificador en una sola columna: formulario con mapa y debajo la lista de viajes programados en grilla; tarjetas de viajes/detalle de la misma altura y lista acotada.',
      ],
    },
    en: {
      title: 'PC mode page map and layout fix',
      summary:
        'The PC mode page shows maps again (public OpenStreetMap tiles with no API key) and is cleaner: single-column planner, equal-height cards and fewer empty gaps.',
      items: [
        'PC mode page maps use OpenStreetMap tiles (no key) with a dark filter, both for planning a trip and viewing a recorded trip.',
        'Single-column planner: form with map and the planned trips grid below; equal-height trip/detail cards and a bounded trip list.',
      ],
    },
    hasExe: true,
    hasApk: true,
  },
  {
    version: '1.1.12',
    date: '2026-12-20',
    es: {
      title: 'Mapa libre y tutorial más claro',
      summary:
        'Nueva pestaña Mapa interactiva para ubicarte y mirar alrededor cuando quieras, tutorial guiado que ya no tapa la barra inferior, conexión con EROBOT real en el tutorial y Modo PC con la tarjeta de conexión justo debajo del estado.',
      items: [
        'Nueva pestaña Mapa en la barra inferior: mapa MapLibre a pantalla completa para arrastrar y hacer zoom, con botón «Mi ubicación» y soporte de la zona offline activa; se puede usar en cualquier momento, incluso durante un viaje.',
        'Tutorial guiado: la tarjeta se ubica por encima de la barra inferior y del lado opuesto al control resaltado; nuevo paso de Mapa; el paso de conexión pide conectar el EROBOT real (sin botón de demo en el tutorial).',
        'Modo PC: «Conectar desde la PC» aparece inmediatamente debajo del estado del servidor y la pantalla baja sola hasta la dirección y el código al iniciar.',
        'Pantalla de carga con el emblema respeta el idioma guardado en Ajustes.',
        'Planificar con mapa en la PC: hacé clic en el mapa para marcar los puntos A, B, C… (o arrastralos / usá «Elegir en mapa»), con búsqueda de direcciones o coordenadas; cada viaje grabado se muestra en un mapa interactivo.',
        'Estado en vivo más claro en la PC: Luces encendidas y Bloqueo activo se resaltan con color y un punto indicador.',
        'Tabla de atajos de la botonera M y Freno + M en Ajustes → Scooter y en la web, aclarando que fueron descubiertos probando un XT5 real sin documentación oficial (con aviso sobre 8 + freno).',
        'Garaje y la página del Modo PC muestran Limitador, Zero start/Kick start, Control de crucero y Unidades resaltados cuando están activos.',
      ],
    },
    en: {
      title: 'Free map and clearer tutorial',
      summary:
        'New interactive Map tab to find your way and look around anytime, guided tutorial that no longer covers the bottom bar, real EROBOT connection in the tutorial and PC mode with the connection card right below the status.',
      items: [
        'New Map tab in the bottom bar: full-screen MapLibre map to drag and zoom, with “My location” button and support for the active offline area; usable anytime, even during a trip.',
        'Guided tutorial: the card sits above the bottom bar and on the opposite side of the highlighted control; new Map step; the connection step asks for the real EROBOT (no demo button in the tutorial).',
        'PC mode: “Connect from the PC” appears right below the server status and the screen scrolls down to the address and code on start.',
        'Emblem loading screen respects the language saved in Settings.',
        'Plan with a map on the PC: click the map to set points A, B, C… (or drag them / use “Pick on map”), with address search or coordinates; each recorded trip is shown on an interactive map.',
        'Clearer live status on the PC: Lights on and Lock active are highlighted with color and a dot indicator.',
        'M button and Brake + M shortcuts table in Settings → Scooter and on the site, noting they were discovered by testing a real XT5 with no official documentation (with a warning about 8 + brake).',
        'Garage and the PC mode page also show Limiter, Zero start/Kick start, Cruise control and Units highlighted when active.',
      ],
    },
    hasExe: true,
    hasApk: true,
  },
  {
    version: '1.1.11',
    date: '2026-12-20',
    es: {
      title: 'Modo PC activo en segundo plano',
      summary:
        'El Modo PC del teléfono ahora corre en primer plano con una notificación fija: el servidor local sigue respondiendo con la pantalla apagada o la app en segundo plano, sin instalar nada en la PC.',
      items: [
        'Modo PC en primer plano: el servidor local sigue activo aunque apagues la pantalla o dejes la app en segundo plano.',
        'Notificación fija con la dirección para la PC y un botón «Detener modo PC»; también se detiene desde la app o si forzás la app.',
        'Avisos de Ajustes → Experimental y del panel de PC actualizados: ya no hace falta mantener la app abierta.',
        'Modo PC más intuitivo: sin QR en el teléfono; muestra la dirección para copiar y el código de verificación, y la página de la PC permite ingresar solo la IP y el código.',
        'Programar viajes desde la PC (origen, destino, paradas, prioridad e ida y vuelta) y repetir viajes pasados: quedan en la pestaña PC del teléfono listos para abrir en el planificador y comenzar.',
        'Configuración inicial de peso del conductor y equipaje habitual; siempre editable en Ajustes → Scooter → Peso y equipaje.',
        'Tutorial guiado por la app real: resalta botones y pantallas, empieza conectando el EROBOT (o probando la demo) y sigue por Garaje, Ruta, Viaje, Mapas, Ajustes y Modo PC.',
        'Pantalla de carga con el emblema centrado y «Cargando app…» (sin estiramientos).',
        'Corregido el aviso de nueva versión en inglés: usa las notas en inglés del manifiesto en lugar de mostrar las notas en español.',
        'Pantalla de inicio renovada: emblema de marca centrado sobre fondo oscuro con degradado sutil, sin estiramientos y con imágenes WebP por densidad.',
        'Fichas de novedades ES/EN en la app para v1.1.11 y v1.1.10.',
      ],
    },
    en: {
      title: 'PC mode stays active in the background',
      summary:
        'Phone PC mode now runs in the foreground with a fixed notification: the local server keeps responding with the screen off or the app in the background, with nothing installed on the PC.',
      items: [
        'Foreground PC mode: the local server stays active even if you turn off the screen or leave the app in the background.',
        'Fixed notification with the PC address and a “Stop PC mode” button; it can also be stopped from the app or by force-stopping the app.',
        'Updated notice in Settings → Experimental and in the PC panel: keeping the app open is no longer required.',
        'More intuitive PC mode: no QR on the phone; it shows the address to copy and the verification code, and the PC page lets you open just the IP and enter the code.',
        'Plan trips from the PC (origin, destination, stops, priority and round trip) and repeat past trips: they appear in the phone’s PC tab ready to open in the planner and start.',
        'Initial setup for rider weight and usual luggage; always editable in Settings → Scooter → Weight and luggage.',
        'Guided tutorial through the real app: highlights buttons and screens, starts by connecting EROBOT (or trying the demo) and continues through Garage, Route, Trip, Maps, Settings and PC mode.',
        'Launch/loading screen with the centered emblem and “Loading app…” (no stretching).',
        'Fixed the English new-version notice: it uses the English manifest notes instead of showing Spanish notes.',
        'Redesigned launch screen: brand emblem centered on a dark gradient background, no stretching and density-aware WebP images.',
        'ES/EN what’s-new cards in the app for v1.1.11 and v1.1.10.',
      ],
    },
    hasExe: true,
    hasApk: true,
  },
  {
    version: '1.1.10',
    date: '2026-12-20',
    es: {
      title: 'Modo PC experimental, Viaje libre destacado y mapa más cómodo',
      summary:
        'Nueva sección Experimental con Modo PC para abrir un panel desde el navegador de la PC sin instalar .exe, ubicación más precisa, atrás de Android que no cierra la app y mejoras para el mapa de ruta, Viaje libre y mapas offline.',
      items: [
        'Ajustes → Experimental: activá el Modo PC y aparece un ícono PC en la barra inferior. El teléfono sirve un panel web local por Wi-Fi con estado del XT5 y viajes; la PC lo abre desde Chrome, Edge o Firefox sin instalar nada ni avisos de Windows.',
        'Ubicación más precisa: espera una lectura GPS de alta precisión antes de mover el mapa o usar «Mi ubicación», estacionamiento, favoritos o zona offline.',
        'Botón Atrás de Android: cierra modales, achica el mapa agrandado y vuelve a la pantalla anterior antes de minimizar la app.',
        'Ruta: deslizá hacia abajo la barra del planificador para agrandar el mapa (y deslizá hacia arriba para volver).',
        'Viaje libre más visible en el Garaje y destacado en el sitio web, con su propia pestaña en Funciones.',
        'Mapa offline: descarga de tiles más rápida, porcentaje de avance y gestos de dos dedos más estables en el selector de zona.',
        'Encabezado de la app: el chip de conexión ahora es un indicador de estado claro (Sin conexión / En vivo / Demo), no un botón falso.',
        'Novedades de versiones anteriores en inglés traducidas; página de donaciones más visible y navegación del sitio corregida.',
      ],
    },
    en: {
      title: 'Experimental PC mode, highlighted Free trip and a more comfortable map',
      summary:
        'New Experimental section with PC mode to open a panel from the PC browser without installing an .exe, more accurate location, Android back that does not close the app, and improvements for the route map, Free trip and offline maps.',
      items: [
        'Settings → Experimental: enable PC mode and a PC icon appears in the bottom bar. The phone serves a local web panel over Wi-Fi with XT5 status and trips; the PC opens it from Chrome, Edge or Firefox with nothing to install and no Windows warnings.',
        'More accurate location: waits for a high-accuracy GPS fix before moving the map or using “My location”, parking, favorites or offline area.',
        'Android Back button: closes modals, shrinks the enlarged map and returns to the previous screen before minimizing the app.',
        'Route: swipe down the planner bar to enlarge the map (swipe up to restore).',
        'Free trip more visible in the Garage and highlighted on the website, with its own Features tab.',
        'Offline map: faster tile download, progress percentage and steadier two-finger gestures in the area picker.',
        'App header: the connection chip is now a clear status indicator (Offline / Live / Demo), not a fake button.',
        'English descriptions for previous versions localized; donations page more visible and site navigation highlighting fixed.',
      ],
    },
    hasExe: true,
    hasApk: true,
  },
  {
    version: '1.1.9',
    date: '2026-12-20',
    es: {
      title: 'Ajustes ordenados, novedades al abrir y página de donaciones',
      summary:
        'Los ajustes quedaron mejor separados con una pestaña Proyecto propia para donaciones y proyecto open source; la app muestra los cambios de la versión al instalar o actualizar y el sitio estrena una página dedicada de donaciones.',
      items: [
        'Nueva pestaña Proyecto en Ajustes: Ayuda y tutorial, Proyecto open source y Donaciones voluntarias en su propia sección.',
        'Ajustes ordenados por pestañas: General, Scooter, Mapas, Datos y Proyecto.',
        'Al abrir la app después de instalar o actualizar se muestran las novedades de la versión; el aviso de actualización también incluye los cambios.',
        'Página de donaciones en el sitio (/donaciones/ · /en/donaciones/) con Mercado Pago, AstroPay y USDT.',
        'Revisión completa de traducciones ES/EN de la app y del panel, con control automático de variables en los textos.',
        'El emblema de marca ya no está suelto en la portada: ahora tiene una sección propia alineada.',
      ],
    },
    en: {
      title: 'Cleaner settings, what’s new on open and donations page',
      summary:
        'Settings are now better separated with a dedicated Project tab for donations and the open source project; the app shows version changes after installing or updating, and the site has a dedicated donations page.',
      items: [
        'New Project tab in Settings: Help and tutorial, Open source project and Voluntary donations in their own section.',
        'Settings organized into clear tabs: General, Scooter, Maps, Data and Project.',
        'Opening the app after installing or updating shows the version release notes; the update notice also includes the changes.',
        'Donations page on the site (/donaciones/ · /en/donaciones/) with Mercado Pago, AstroPay and USDT.',
        'Full ES/EN translation review for the app and panel, with automated placeholder checks.',
        'The brand emblem is no longer loose in the hero: it now has its own aligned section.',
      ],
    },
    hasExe: true,
    hasApk: true,
  },
  {
    version: '1.1.8',
    date: '2026-12-20',
    es: {
      title: 'Nuevo icono vectorial de la app',
      summary:
        'La app estrena su icono propio diseñado en código: monopatín eléctrico lateral, arco de velocímetro y pin de ubicación. También sumamos el emblema de marca y este changelog en el sitio.',
      items: [
        'Icono Android adaptativo nuevo (launcher, round y foreground transparente) en todas las densidades.',
        'Iconos PWA, favicon, logo del header, marca del panel de PC y pantallas de inicio actualizados.',
        'Emblema completo “XT5 CONTROL” como logo de marca grande en el sitio y la documentación.',
        'Página de novedades bilingüe (ES/EN) y CHANGELOG.md en el repositorio.',
      ],
    },
    en: {
      title: 'New vector app icon',
      summary:
        'The app gets its own code-designed icon: side-view electric scooter, speedometer arc and location pin. We also added the brand emblem and this changelog to the site.',
      items: [
        'New Android adaptive icon (launcher, round and transparent foreground) in every density.',
        'Updated PWA icons, favicon, header logo, PC panel mark and splash screens.',
        'Full “XT5 CONTROL” emblem used as the large brand logo on the site and docs.',
        'Bilingual changelog page (ES/EN) and CHANGELOG.md in the repository.',
      ],
    },
    hasExe: true,
    hasApk: true,
  },
  {
    version: '1.1.7',
    date: '2026-12-20',
    es: {
      title: 'Modo estacionamiento, calibración y bajo consumo',
      summary:
        'Una actualización grande con funciones para el día a día: guardar dónde dejaste el scooter, calibrar la autonomía con viajes reales, ahorrar batería y exportar o importar viajes.',
      items: [
        'Modo estacionamiento: botón «Estacionar acá» con GPS de alta precisión, marcador P en el mapa, «Ver en mapa», «Cómo llegar» para planificar el regreso y borrado.',
        'Aviso de batería baja al estacionar y vigilancia experimental opcional al estacionar.',
        'Calibración de autonomía con viajes nativos y CSV de Pruebas de campo (consumo real promedio ponderado, rango corregido e incertidumbre).',
        'Modo de bajo consumo adaptativo: GPS más lento quieto y escaneo BLE de bajo consumo sin viaje activo, con comando de medición por batterystats.',
        'Zonas offline renombrables con fecha, tamaño, cobertura (km²) y zoom máximo; aviso suave si no hay ninguna zona guardada.',
        'Reconexión automática del EROBOT al abrir o volver a primer plano, respetando permisos y cancelación manual.',
        'Exportar todos los viajes juntos (CSV, GPX o ZIP) e importar viajes desde un respaldo JSON en el APK.',
        'Recordatorios de carga al 100 % y mantenimiento según odómetro; limpieza de textos i18n y mejoras de accesibilidad.',
      ],
    },
    en: {
      title: 'Parking mode, calibration and low power',
      summary:
        'A big update for everyday use: save where you left the scooter, calibrate range with real trips, save battery and export or import trips.',
      items: [
        'Parking mode: “Park here” button with high-accuracy GPS, P marker on the map, “View on map”, “Directions” to plan the return and delete.',
        'Low battery warning when parking and optional experimental parking watch.',
        'Range calibration from native trips and the Field tests CSV (distance-weighted observed consumption, calibrated range and uncertainty).',
        'Adaptive low power mode: slower GPS while stopped and low-power BLE scanning when no trip is active, with a batterystats measuring command.',
        'Renameable offline areas with date, size, coverage (km²) and max zoom; soft warning when no offline area is saved.',
        'Automatic EROBOT reconnection when opening or returning to the app, respecting permissions and manual cancel.',
        'Export all trips together (CSV, GPX or ZIP) and import trips from a JSON backup on the APK.',
        'Charge and odometer maintenance reminders; i18n cleanup and accessibility improvements.',
      ],
    },
    hasExe: true,
    hasApk: true,
  },
  {
    version: '1.1.6',
    date: '2026-12-20',
    es: {
      title: 'Mapa offline sin catálogo y tutorial que pregunta',
      summary:
        'Se quitó el catálogo de packs: el mapa offline se guarda eligiendo directamente una zona en el mapa. El tutorial de primer uso pregunta si querés guardar un mapa y abre el selector.',
      items: [
        'Mapa offline sin catálogo de packs ni descargas ZIP: solo la zona elegida en el mapa.',
        'Tutorial de primer uso: «¿Querés guardar un mapa offline?» con acceso directo al selector de zona.',
        'Nueva tarjeta Mapa offline con zonas guardadas para activar o borrar.',
        'Textos del sitio, FAQ, privacidad, llms.txt y docs actualizados.',
      ],
    },
    en: {
      title: 'Offline map without catalog and a tutorial that asks',
      summary:
        'The pack catalog was removed: the offline map is saved by picking an area directly on the map. The first-run tutorial asks whether to save a map and opens the area picker.',
      items: [
        'No online pack catalog or ZIP downloads: only the area picked on the map.',
        'First-run tutorial: “Want to save an offline map?” with direct access to the area picker.',
        'New Offline map card listing saved areas to activate or delete.',
        'Site, FAQ, privacy, llms.txt and docs updated.',
      ],
    },
    hasExe: true,
    hasApk: true,
  },
  {
    version: '1.1.5',
    date: '2026-12-20',
    es: {
      title: 'Clima por hora y lluvia, reconexión automática y consumo por tramo',
      summary:
        'El planificador usa el pronóstico a la hora de salida y penaliza la lluvia; el EROBOT se reconecta solo tras un corte y cada viaje guarda el consumo real por tramo entre paradas.',
      items: [
        'Pronóstico por hora a la hora de salida (hasta 7 días) con intensidad de lluvia y penalización en consumo, eficiencia y velocidad.',
        'Reconexión automática del EROBOT con espera creciente, estado «Reconectando» y cancelación manual.',
        'Consumo real por tramo entre paradas (distancia, batería, Wh/km) en el resumen y últimos viajes en Salud de batería.',
        'Sitio renovado como centro de control multipágina con pestañas abiertas, navegación sin recarga y cache-busting por hash.',
      ],
    },
    en: {
      title: 'Hourly weather and rain, automatic reconnection and consumption per leg',
      summary:
        'The planner uses the forecast at departure time and penalizes rain; EROBOT reconnects on its own after a drop and each trip saves observed consumption per leg between stops.',
      items: [
        'Hourly forecast at departure time (up to 7 days) with rain intensity and penalty on consumption, efficiency and speed.',
        'Automatic EROBOT reconnection with growing delays, “Reconnecting” state and manual cancel.',
        'Observed consumption per leg between stops (distance, battery, Wh/km) in the summary and latest trips in Battery health.',
        'Site rebuilt as a multi-page control center with open tabs, no-reload navigation and hash cache-busting.',
      ],
    },
    hasExe: true,
    hasApk: true,
  },
  {
    version: '1.1.4',
    date: '2026-12-19',
    es: {
      title: 'Pruebas de campo y proyecto independiente',
      summary:
        'Ajustes → Datos suma una checklist de pruebas reales con exportación CSV; se aclara que XT5 Control no está afiliado a Vortex ni MAXWHEEL y el panel web pasa a ser la opción recomendada.',
      items: [
        'Pruebas de campo: checklist de 6 validaciones reales y CSV de viajes con consumo para calibrar autonomía.',
        'Aviso visible de proyecto independiente (sin afiliación con Vortex ni MAXWHEEL) en app, sitio, docs y README.',
        'Descargas: panel web sin instalar como opción principal y .exe opcional con explicación de SmartScreen.',
        'Documentación ES/EN y capturas actualizadas.',
      ],
    },
    en: {
      title: 'Field tests and independent project notice',
      summary:
        'Settings → Data adds a real-world field test checklist with CSV export; the docs make clear that XT5 Control is not affiliated with Vortex or MAXWHEEL and the web panel becomes the recommended option.',
      items: [
        'Field tests: 6-item real validation checklist and trip CSV with consumption for range calibration.',
        'Visible independent project notice (not affiliated with Vortex or MAXWHEEL) in app, site, docs and README.',
        'Downloads: no-install web panel as the main option and optional .exe with a SmartScreen explanation.',
        'Updated ES/EN documentation and screenshots.',
      ],
    },
    hasExe: true,
    hasApk: true,
  },
  {
    version: '1.1.3',
    date: '2026-12-19',
    es: {
      title: 'Vigilancia experimental al estacionar y tutorial de primer uso',
      summary:
        'Nuevo servicio de vigilancia con pantalla apagada, tutorial de primer uso en la app y en el panel de PC, y Ajustes ordenados por pestañas.',
      items: [
        'Vigilancia experimental al estacionar: notificación y vibración si el scooter se desbloquea, se aleja/pierde conexión o se detecta una posible alarma por caída de tensión.',
        'Tutorial de primer uso de 6 pasos, reabrible desde Ajustes.',
        'Ajustes en pestañas General / Scooter / Mapas / Datos.',
        'Tutorial del panel de PC y actualizaciones opcionales.',
      ],
    },
    en: {
      title: 'Experimental parking watch and first-run tutorial',
      summary:
        'A new screen-off watch service, a first-run tutorial in the app and PC panel, and Settings organized into tabs.',
      items: [
        'Experimental parking watch: notification and vibration if the scooter is unlocked, moves away/loses connection or a possible alarm is detected from a voltage drop.',
        '6-step first-run tutorial, reopenable from Settings.',
        'Settings tabs: General / Scooter / Maps / Data.',
        'PC panel tutorial and optional updates.',
      ],
    },
    hasExe: true,
    hasApk: true,
  },
  {
    version: '1.1.2',
    date: '2026-12-19',
    es: {
      title: 'Tema claro, ubicación automática y donaciones USDT',
      summary:
        'Se revisó el tema claro en la app y la web, el mapa quedó más despejado y se agregaron ubicación automática, botón «Mi ubicación» y donaciones en USDT.',
      items: [
        'Tema claro corregido en tarjetas, modales, inputs, banners y marcadores.',
        'Mapa con marcadores compactos, ubicación automática y botón «Mi ubicación».',
        'Donaciones en USDT (Ethereum ERC20, Polygon MATIC y BEP20) además de Mercado Pago y AstroPay.',
        'Textos de sincronización con la app de Windows y documentación corregida.',
      ],
    },
    en: {
      title: 'Light theme, automatic location and USDT donations',
      summary:
        'Light theme fixes across the app and web, a cleaner map, automatic location, a “My location” button and USDT donations.',
      items: [
        'Light theme fixes in cards, modals, inputs, banners and markers.',
        'Compact map markers, automatic location and “My location” button.',
        'USDT donations (Ethereum ERC20, Polygon MATIC and BEP20) alongside Mercado Pago and AstroPay.',
        'Windows app sync texts and documentation fixes.',
      ],
    },
    hasExe: true,
    hasApk: true,
  },
  {
    version: '1.1.1',
    date: '2026-12-19',
    es: {
      title: 'App de escritorio nativa para Windows y mapa ampliable',
      summary:
        'La app de Windows se reescribió en C#/.NET Framework como un solo .exe sin Node ni scripts ocultos; el mapa sigue el tema claro/oscuro y se puede ampliar a pantalla completa.',
      items: [
        'App de escritorio nativa en un único .exe, con instalación por usuario, acceso directo y bandeja.',
        'Mapa según tema claro/oscuro y botón para ampliarlo (también con Esc para achicar).',
        'Eliminados los scripts VBS y el ZIP anterior que disparaban alertas de Chrome.',
      ],
    },
    en: {
      title: 'Native Windows desktop app and expandable map',
      summary:
        'The Windows app was rewritten in C#/.NET Framework as a single .exe with no Node or hidden scripts; the map follows the light/dark theme and can expand full screen.',
      items: [
        'Native desktop app as a single .exe with per-user install, shortcut and tray icon.',
        'Theme-aware map (light/dark) and expand button (Esc to collapse).',
        'Removed old VBS scripts and ZIP that triggered Chrome warnings.',
      ],
    },
    hasExe: true,
    hasApk: true,
  },
  {
    version: '1.1.0',
    date: '2026-12-19',
    es: {
      title: 'Reruteo automático offline, mapas descargables y panel web PWA',
      summary:
        'El viaje recalcula solo con el motor A* nativo si te desviás, los mapas offline se descargan por zona y se publica el panel web PWA y el proyecto open source.',
      items: [
        'Reruteo automático offline en viaje con vibración, voz, notificación y ETA/giros actualizados.',
        'Mapas offline descargables por zona sin mapas embebidos en el APK base.',
        'Panel web PWA ligero para importar respaldos y ver viajes, mapa, KPIs y exportar GPX/CSV.',
        'Licencia MIT, GitHub público, donaciones por alias y actualizaciones opcionales.',
      ],
    },
    en: {
      title: 'Offline automatic rerouting, downloadable maps and PWA web panel',
      summary:
        'Trips reroute on their own with the native A* engine if you go off course, offline maps download by area, and the PWA web panel and open source project are published.',
      items: [
        'Offline automatic rerouting during trips with vibration, voice, notification and updated ETA/turns.',
        'Downloadable offline map areas without embedded maps in the base APK.',
        'Lightweight PWA web panel to import backups and view trips, map, KPIs and export GPX/CSV.',
        'MIT license, public GitHub, alias donations and optional updates.',
      ],
    },
    hasExe: false,
    hasApk: true,
  },
  {
    version: '1.0.0',
    date: '2026-12-19',
    es: {
      title: 'Primera versión para Android',
      summary:
        'El MVP funcional para el Vortex XT5 Dual Pro: telemetría BLE del EROBOT, grabación de viajes con pantalla apagada, voz, favoritos, respaldo y mapa offline inicial.',
      items: [
        'Telemetría Bluetooth LE del módulo EROBOT (batería, voltaje, velocidad, odómetro, modos, luces, bloqueo).',
        'Viajes con GPS en primer plano y pantalla apagada, resumen con mapa y exportación.',
        'Voz offline para giros, lugares frecuentes, respaldo JSON y ajustes.',
        'Primer mapa offline embebido de ejemplo y base del planificador físico del XT5.',
      ],
    },
    en: {
      title: 'First Android version',
      summary:
        'The working MVP for the Vortex XT5 Dual Pro: EROBOT BLE telemetry, screen-off trip recording, voice, favorites, backup and an initial offline map.',
      items: [
        'Bluetooth LE telemetry from the EROBOT module (battery, voltage, speed, odometer, modes, lights, lock).',
        'Trips with foreground GPS and screen off, map summary and export.',
        'Offline voice for turns, frequent places, JSON backup and settings.',
        'First embedded example offline map and foundation of the XT5 physical planner.',
      ],
    },
    hasExe: false,
    hasApk: true,
  },
];

function fmtDate(date, lang) {
  const [y, m, d] = date.split('-');
  return lang === 'es' ? `${d}/${m}/${y}` : `${m}/${d}/${y}`;
}

export function renderChangelogPage(ctx, lang) {
  const es = lang === 'es';
  const latest = ctx.VERSION;
  const copy = es
    ? {
        kicker: 'Novedades',
        h1: 'Changelog de XT5 Control',
        lead: `Todos los cambios publicados, en orden y explicados sin tecnicismos. La versión más reciente es v${latest}; las actualizaciones son siempre opcionales.`,
        latest: 'Actual',
        apk: 'APK',
        exe: 'Windows .exe',
        release: 'Ver en GitHub',
        full: 'Changelog completo en GitHub',
        noteTitle: '¿Buscás una versión anterior?',
        note:
          'Cada versión publicada queda disponible en GitHub Releases con sus archivos y hashes. También podés ver los hashes de la versión actual en Descargas.',
        downloads: 'Ir a descargas',
      }
    : {
        kicker: 'Changelog',
        h1: 'XT5 Control changelog',
        lead: `Every published change, in order and explained in plain language. The latest version is v${latest}; updates are always optional.`,
        latest: 'Latest',
        apk: 'APK',
        exe: 'Windows .exe',
        release: 'View on GitHub',
        full: 'Full changelog on GitHub',
        noteTitle: 'Looking for an older version?',
        note:
          'Every published version stays available on GitHub Releases with its files and hashes. You can also see the current version hashes on Downloads.',
        downloads: 'Go to downloads',
      };

  const items = RELEASES.map((rel) => {
    const c = rel[lang];
    const isLatest = rel.version === latest;
    const version = rel.version;
    const links = [];
    if (rel.hasApk) {
      links.push(
        `<a class="btn btn--small" href="${REPO}/releases/download/v${version}/xt5-control-${version}.apk" data-track="descarga-apk">${ctx.I.download}<span>${copy.apk} v${version}</span></a>`,
      );
    }
    links.push(
      `<a class="btn btn--small btn--ghost" href="${REPO}/releases/tag/v${version}" target="_blank" rel="noopener" data-track="github"><span>${copy.release}</span></a>`,
    );
    return `
        <li class="changelog-item${isLatest ? ' is-latest' : ''}">
          <div class="changelog-item__head">
            <div class="changelog-version-row">
              <span class="changelog-version">v${version}</span>
              ${isLatest ? `<span class="changelog-badge">${copy.latest}</span>` : ''}
            </div>
            <time class="changelog-date" datetime="${rel.date}">${fmtDate(rel.date, lang)}</time>
          </div>
          <h2>${c.title}</h2>
          <p class="changelog-summary">${c.summary}</p>
          <ul class="changelog-points">
            ${c.items.map((item) => `<li>${item}</li>`).join('\n            ')}
          </ul>
          <div class="changelog-links">${links.join(' ')}</div>
        </li>`;
  }).join('');

  return `
      <div class="page-head">
        <span class="kicker">${copy.kicker}</span>
        <h1>${copy.h1}</h1>
        <p class="lead">${copy.lead}</p>
        <div class="actions">
          <a class="btn btn--primary" href="${ctx.rel('downloads')}#android" data-nav>${ctx.I.download}${copy.downloads}</a>
          <a class="btn" href="${REPO}/blob/main/CHANGELOG.md" target="_blank" rel="noopener" data-track="github">${ctx.I.github}${copy.full}</a>
        </div>
      </div>
      <section data-reveal>
        <ol class="changelog-list">
${items}
        </ol>
      </section>
      <section data-reveal>
        <div class="panel changelog-note">
          <h2>${copy.noteTitle}</h2>
          <p>${copy.note}</p>
        </div>
      </section>
    `;
}
