# Changelog · XT5 Control

Todos los cambios relevantes del proyecto, ordenados de la versión más reciente a la más antigua. El mismo historial está disponible en la web bilingüe: [sansebatech.github.io/xt5-control/novedades/](https://sansebatech.github.io/xt5-control/novedades/) · [English changelog](https://sansebatech.github.io/xt5-control/en/changelog/).

El formato sigue la idea de [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/). Las versiones de la app usan [SemVer](https://semver.org/lang/es/) y cada release publicada queda en [GitHub Releases](https://github.com/sansebatech/xt5-control/releases).

## [1.1.25] · 2026-12-20

### Añadido
- **Mapa ampliado en el viaje activo:** tocar el mapa de la pestaña **Viaje** lo abre a pantalla completa e interactivo (MapLibre) con la ruta activa naranja, recorrido grabado, paradas/destino, punto de ubicación y controles **+ / − / encuadrar / Mi ubicación**. Se puede arrastrar y pellizcar para hacer zoom, y **Volver** o el botón Atrás de Android cierran el mapa y vuelven al viaje.
- **Mapa ampliado en viajes guardados:** en el detalle de un viaje guardado, tocar el mapa lo abre a pantalla completa e interactivo con arrastre, zoom y **Recorrido** / **Plan** para verlos juntos o por separado. El Plan celeste punteado se dibuja ahora encima del recorrido para distinguir ambos; incluye atribución de datos.
- **Lista de viajes en la pestaña Viaje:** cuando no hay viaje activo se muestran los viajes guardados con fecha, distancia, tiempo, batería y consumo; al tocar uno se abre su detalle completo con botón **Volver a viajes**. Al terminar un viaje nuevo se abre su resumen; si se descarta vuelve a la lista.
- **Ver consumo funcional:** el recuadro de consumo del resumen es ahora un botón desplegable que muestra consumo real Wh/km, batería usada, energía estimada usada (Wh), autonomía equivalente, distancia y tiempos; si faltan lecturas explica por qué no se puede calcular.
- **Datos del viaje:** nueva tarjeta en el resumen con distancia planificada y % del plan, tiempo planificado, batería planeada al llegar, voltajes de salida/llegada/mínimo y cantidad de recálculos.
- **Suavizado de batería/voltaje del scooter:** el resumen y los tramos usan el máximo reciente de batería (9 s) y una mediana de voltaje (9 s) para evitar que las caídas transitorias bajo carga (vistas en los viajes reales) distorsionen consumo y salud estimada.

### Corregido
- **Botón Atrás de Android** cierra primero el mapa ampliado del viaje antes de cambiar de sección.
- Se mantienen todas las correcciones de la v1.1.24 (llegada al alcanzar la última parada, sin aviso de incompleto al llegar, descarte de saltos de GPS, plan original en el resumen, sin tramos duplicados y aviso de actualización en inglés).

### Probado
- En el OPPO con v1.1.25: lista de viajes guardados, detalle con datos extra y consumo desplegable, mapa ampliado de un viaje (copia temporal de un viaje real del Xiaomi, luego eliminada) con Recorrido/Plan y zoom, mapa ampliado del viaje activo con ruta y controles, cierre con Volver, viaje de prueba descartado sin guardar y vuelta automática a la lista. Tests: **190/190 en 36 archivos**, `tsc -b`, build, sitio y Gradle OK.

## [1.1.24] · 2026-12-20

### Corregido
- **Llegada con recorrido más corto que el plan:** el aviso de llegada (3 avisos seguidos en el reloj, vibración y voz «Llegaste al destino») ahora se dispara también cuando se alcanza la última parada aunque el camino real haya sido más corto que el planificado. Antes solo miraba la distancia planificada (en la vuelta real de 2,59 km sobre 3,18 km planificados no llegaba a dispararse).
- **Sin confirmación de «incompleto» al llegar:** si el servicio detecta que se alcanzó el destino final, al tocar **Terminar viaje** guarda directo sin mostrar el cartel de recorrido incompleto por haber hecho menos del 85 % de la distancia planificada.
- **Saltos de GPS descartados:** una lectura imposible (más de 45 m en un segundo, o más rápido que el tope de velocidad con margen) se descarta por completo y ya no ensucia el track, la distancia ni el ruteo. En la vuelta real había dos saltos de 164–208 m que dibujaban picos en el recorrido.
- **Plan original en el resumen:** el mapa del resumen conserva la **geometría planificada original** aunque haya habido recálculos por desvío; antes mostraba solo el tramo restante del último recálculo (en los viajes reales, 0,75 y 0,93 km en vez de ~2,9 y ~3,2 km).
- **Tramos sin duplicar al llegar:** si se llega al destino y después se avanza un poco para estacionar, ese remanente se suma al último tramo en lugar de crear otro tramo con el mismo nombre y batería 0 %; la batería/consumo del tramo queda coherente con el total del viaje.
- **Aviso de actualización en inglés:** cuando la app instalada es anterior a la versión nueva y todavía no tiene la ficha local, el texto usa `notesEn` en inglés en lugar de caer al español.

### Probado
- Pruebas automáticas: **190/190 en 36 archivos** (`tripCompletion.test.ts` con llegada por parada alcanzada), `tsc -b`, build y Gradle OK. Los dos viajes reales del Xiaomi Mi 9T quedaron inspeccionados por ADB (ida 2,845 km / 99 % del plan y vuelta 2,595 km con destino alcanzado); los arreglos aplican a los próximos viajes.

## [1.1.23] · 2026-12-20

### Añadido
- **Mapa con búsqueda y destino:** la pestaña **Mapa** ahora tiene un buscador de lugares; al elegir un resultado se muestra en el mapa y con **Usar como destino** se carga en Ruta (si el origen está vacío, completa **Mi ubicación**).
- **Búsqueda de direcciones local:** el buscador prioriza tu ubicación actual (y la zona del origen en Ruta) usando Photon con `lat/lon`, `zoom=16` y `location_bias_scale=0.9`; por ejemplo «lavalle 350» ahora muestra primero Lavalle 350 de la ciudad donde estás y no Córdoba. Si no hay ubicación disponible, usa el primer punto cargado o el centro neutro del país.
- **Avisos de giro para cualquier smartwatch (experimental):** la opción en **Ajustes → Scooter → Avisos del scooter** ya no se limita a la Amazfit Band 7: funciona con cualquier reloj o band que reciba las notificaciones del teléfono (por ejemplo Zepp u otra app del reloj). Sigue enviando **1 aviso** para giro a la izquierda, **2 avisos seguidos** para derecha y **3 avisos seguidos** para llegada, ahora casi instantáneos (**120 ms** entre uno y otro) y **se borran solos de la barra a los 4 segundos**. Incluye botones de prueba para izquierda, derecha y llegada.
- **Actualizaciones más compactas:** se quitó la lista larga de versiones anteriores de **Ajustes → Actualizaciones opcionales**; queda el botón **Versiones anteriores**, que abre la sección de descargas del sitio con todas las versiones, hashes y enlaces.

### Corregido
- **Odómetro de la demo y mantenimiento:** el odómetro simulado de la demo (42 km iniciales) ya no se guarda como si fuera real; las lecturas reales van a `xt5.lastOdometer.v2` y la clave vieja `xt5.lastOdometer` se descarta. Los recordatorios de mantenimiento ya no inventan km restantes: sin lectura del scooter muestran «Sin lectura del scooter» y sin servicios registrados «Sin service registrado» (tampoco generan avisos). La tarjeta de salud de batería aclara que usa viajes grabados con el EROBOT real.
- **Codificación del sitio:** `scripts/site-shell.mjs` tenía textos con doble codificación UTF-8 («NavegaciÃ³n», «DocumentaciÃ³n», «DiseÃ±ado», «VersiÃ³n», «Â·»); se corrigieron y el sitio se regeneró con las tildes y eñes correctas.

### Probado
- En teléfono real (OPPO Android 12, EROBOT real conectado): envío de giro derecha con las 2 notificaciones presentes a los 0,5 s y borradas solas a los 4,5 s; búsqueda «lavalle 350» en Mapa y en Ruta devolviendo primero Lavalle 350 de Tandil; selección en Mapa y «Usar como destino» cargando el destino en Ruta; mantenimiento mostrando «Sin service registrado» en lugar de km inventados; `xt5.lastOdometer.v2` guardado solo desde la conexión real.

## [1.1.22] · 2026-12-20

### Añadido
- **Ajustes de la sirena de alarma:** en **Ajustes → Scooter → Avisos del scooter** ahora se puede elegir si la sirena **suena** y/o **vibra**, cuánto dura (**15 s, 30 s, 1 min o 2 min**) y detenerla con **Detener sirena** además de «Silenciar» en la notificación o en el cartel rojo de la app, desactivar la sirena o esperar a que termine la duración.
- **Indicaciones de giro en Amazfit Band 7 (experimental):** opción para que la app publique notificaciones silenciosas que Zepp reenvía a la band: **1 aviso** para giro a la izquierda, **2 avisos** separados para giro a la derecha y **3 avisos** para llegada al destino. Incluye botones **Probar giro izquierda**, **Probar giro derecha** y **Probar llegada**, y explicación de cómo habilitar XT5 Control en las notificaciones de Zepp.

### Corregido
- **Vibrar en giros:** el ajuste de Ajustes → Voz y vibración ahora se aplica de verdad al iniciar un viaje; antes el teléfono vibraba siempre en cada giro.

### Probado
- En teléfono real (OPPO Android 12): sirena solo vibración que se detiene sola a los 15 s sin sonido, sirena solo sonido con `MediaPlayer` en bucle detenida con **Detener sirena**, ajustes persistidos y avisos de giro/llegada con 1, 2 y 3 notificaciones espaciadas. Falta probar con la Amazfit Band 7 física y confirmar la recepción en Zepp.

## [1.1.21] · 2026-12-20

### Corregido
- **Sirena de alarma:** al tocar «Silenciar» (o desactivar la sirena en Ajustes) ahora se detiene también la vibración repetida en Android 12+ usando `VibratorManager`/`Vibrator.cancel()`; antes en el OPPO la vibración podía seguir activa después de silenciar el sonido.

## [1.1.20] · 2026-12-20

### Añadido
- **Sirena de alarma opcional:** en **Ajustes → Scooter → Avisos del scooter** se puede activar que la alarma del XT5 bloqueado repita sonido y vibración hasta tocar **Silenciar** (en la notificación o en el cartel de la app) o hasta 2 minutos. Incluye botón **Probar aviso de alarma**.
- **Aviso al perder la conexión con el scooter:** notificación y vibración si se corta el Bluetooth con el EROBOT (con opción para activarlo/desactivarlo en Ajustes → Scooter → Avisos del scooter). La desconexión manual con **Desconectar EROBOT** en Garaje no avisa.

## [1.1.19] · 2026-12-20

### Añadido
- **Aviso de alarma del XT5 bloqueado:** con el EROBOT conectado, cuando el scooter bloqueado dispara su alarma, la app lo detecta por Bluetooth (trama `0x21` byte 4), vibra, muestra una notificación de alta prioridad con sonido y un aviso en pantalla («¡Alarma del XT5 detectada!»). Se avisa una vez por episodio (retención de 8 s entre tramas y espera de 30 s entre alarmas nuevas).
- **Telemetría:** el parser expone `alarmLoad` (byte 4 de `0x21`) y `alarmExtra` (byte 11), documentados tras capturar tres alarmas reales con valores de 20 a 220 en el byte 4 mientras el scooter estaba bloqueado y quieto.

## [1.1.18] · 2026-12-20

### Añadido
- **Borrar viajes guardados:** desde el resumen del viaje (pestaña Viaje → «Borrar viaje»), desde **Ajustes → Scooter → Salud de batería → Últimos viajes** («Eliminar») y desde **Modo PC → Viajes → Quitar viaje**, siempre con confirmación. Nueva API nativa `deleteTrip` y `DELETE /api/trips/<id>` en el servidor del Modo PC.
- Al borrar el viaje que se muestra como último resumen, la app pasa automáticamente al viaje guardado más reciente que quede (o al estado vacío si no queda ninguno).

## [1.1.17] · 2026-12-20

### Corregido
- **Ubicación de respaldo:** si la lectura GPS de alta precisión no llega (por ejemplo bajo techo), la app intenta una lectura de respaldo con caché reciente; «Mi ubicación», el planificador y el modo estacionamiento funcionan igual.
- **Tutorial guiado actualizado:** el paso final ahora explica el **Modo PC** (servidor local en el teléfono y página en la PC) en lugar de la app `.exe` y el panel anterior.
- **Ajustes → Datos más limpio:** se quitó la tarjeta vieja «Sincronizar con la PC» (QR y `.exe`); Pruebas de campo ahora pide probar el Modo PC.
- **Inglés:** los números del resumen de viaje y de salud de batería usan el formato del idioma elegido; textos de guardado del viaje actualizados.

### Cambiado
- **Sitio y documentación:** la documentación ya no resalta también App web y Panel PC, se quitó Panel PC del menú y «Ver guía del Modo PC» abre la documentación dentro del mismo sitio, con el botón mejor separado del texto.

## [1.1.16] · 2026-12-20

### Corregido
- **Búsqueda de direcciones en Modo PC:** la búsqueda con Photon y la geocodificación inversa vuelven a funcionar (Photon ya no acepta `es` como idioma; ahora usa `default` para español y `en` para inglés).
- **Resumen de viaje con mapa real:** el recorrido grabado se dibuja sobre un mapa interactivo y, si el viaje tenía ruta planificada, también se muestra el trayecto del plan (guardado en el viaje) con botones para mostrar u ocultar «Recorrido» y «Plan»; sin internet cae al paquete offline.
- **Etiquetas en inglés:** los nombres de modo y límites en Garaje, Estado y Diagnóstico ya no mezclan texto en español («Eco · Hasta 10 km/h» → «Eco · Up to 10 km/h»), y las cifras usan el formato del idioma elegido.

### Añadido
- **Modo PC más completo y ordenado:** el panel ahora usa pestañas (**Estado**, **Viajes**, **Planificar** y **Programados**) en lugar de una sola página, con tema claro/oscuro guardado, selector de idioma español/inglés, búsqueda y resumen de viajes (cantidad y km acumulados), y botón **Editar** en viajes programados para cambiar nombre, paradas, prioridad o ida y vuelta y guardar los cambios.
- **Confirmación antes de guardar un viaje:** al terminar un viaje, si se recorrieron menos de 50 m o había una ruta planificada y no se llegó al destino, la app pregunta si guardar, descartar o seguir viaje. Descartar detiene el servicio sin guardar el viaje ni la última summary.

### Cambiado
- **Sitio, documentación y README actualizados (ES/EN):** nuevas capturas reales en español e inglés para la web y la documentación, galería sin clic para ampliar, enlaces a app web/Panel PC en pestaña nueva, documentación integrada al diseño del sitio y foco en la app del teléfono con su Modo PC servido para la PC (sin promocionar el `.exe`).

## [1.1.15] · 2026-12-20

### Corregido
- **Aviso de actualización (ES/EN):** el texto de novedades de `updates.json` se partía en varios ítems por mayúsculas internas («Mi ubicación», «Modo PC», «My location»), mostrando un punto naranja por frase cortada. Ahora solo se corta en fin de oración o punto y coma, así que cada oración/viñeta queda como un solo ítem.

## [1.1.14] · 2026-12-20

### Corregido
- **Detalle de viaje en la página del Modo PC:** se ocultó de verdad el mapa SVG de respaldo cuando Leaflet está disponible (antes quedaba una franja negra arriba del mapa real) y se recalcula el tamaño del mapa al mostrarlo.
- **Mapa de «Programar un viaje»:** se centra automáticamente en la ubicación del teléfono (o del navegador si está disponible) al abrir, con zoom de calle en vez de mostrar Argentina entera; incluye botón **Mi ubicación** en el mapa y también en el detalle de viajes. Nueva API `GET /api/location` en el servidor del teléfono (última ubicación GPS/red conocida, con respaldo en el último punto del viaje guardado).

### Añadido
- **Capturas y sitio actualizados (solo web/docs):** imágenes nuevas y optimizadas del Garaje real, Mapa libre, Atajos, Ajustes, resumen y página real del Modo PC; pantallas más chicas en README y sitio.

## [1.1.13] · 2026-12-20

### Corregido
- **Mapa de la página del Modo PC:** se cambiaron los tiles de CARTO (que ahora piden API key) por los tiles públicos de OpenStreetMap, sin clave, con filtro oscuro para mantener el tema del panel; tanto en «Programar un viaje» como en el detalle de viajes grabados.
- **Diseño de la página del Modo PC más ordenado:** el planificador ahora usa una sola columna (formulario con mapa y luego lista de viajes programados en grilla), las cajas de viajes/detalle se estiran a la misma altura, la lista de viajes tiene altura acotada y el mapa del planificador es más compacto. Se eliminan los huecos grandes entre tarjetas.

## [1.1.12] · 2026-12-20

### Añadido
- **Pestaña Mapa libre:** nuevo acceso **Mapa** en la barra inferior con el mapa interactivo a pantalla completa (MapLibre) para ubicarte cuando quieras, incluso parado en una esquina o durante un viaje. Podés arrastrar y hacer zoom con los dedos para mirar alrededor, y el botón **Mi ubicación** te vuelve a centrar con GPS de alta precisión. Respeta el tema claro/oscuro y funciona con la zona offline activa.
- **Tutorial guiado con paso de Mapa:** el recorrido ahora incluye la pestaña Mapa para mostrar cómo mover el mapa y volver a tu ubicación.
- **Tabla de atajos de la botonera M:** nueva tarjeta en **Ajustes → Scooter** (y sección en el sitio web `/funciones/`, docs y README) con los comandos de **M** y **Freno + M** (modos, motor delantero, km/millas, zero start, crucero, limitador 25 km/h, NFC, etc.), aclarando que fueron descubiertos probando un XT5 real, sin documentación oficial, y con aviso de cuidado para 8 + freno (reinicio de fábrica).
- **Más estados visibles en Garaje y en la PC:** se agregaron indicadores para **Limitador**, **Zero start / Kick start**, **Control de crucero** y **Unidades** (además de luces, bloqueo, tracción y freno), con resaltado cuando están activos y aviso destacado si el arranque quedó en modo kick start. En la página del Modo PC también se muestran como chips con estado activo.
- **Planificar con mapa en la PC:** el formulario «Programar un viaje» del Modo PC ahora tiene un mapa interactivo (Leaflet + CARTO/OSM) donde se marcan los puntos A, B, C… haciendo clic, arrastrando marcadores o con «Elegir en mapa» en cada parada; además busca direcciones con Photon, acepta coordenadas y el detalle de cada viaje grabado muestra su recorrido en un mapa interactivo (con el SVG anterior como respaldo si no hay internet).

### Cambiado
- **Tutorial guiado más claro:** la tarjeta de ayuda ya no tapa los iconos de la barra inferior: se ubica por encima de la navegación y del lado opuesto al control resaltado. El paso de conexión muestra solo **Conectar EROBOT** (se quitó el botón de demo del tutorial) y espera la conexión real para seguir, con opción «Seguir sin conectar».
- **Modo PC:** la tarjeta **Conectar desde la PC** ahora aparece inmediatamente debajo del estado del servidor (antes quedaba debajo de Viajes programados) y la pantalla se desplaza sola hasta la dirección y el código al iniciar.
- **Estado en vivo más claro en la PC:** las tarjetas de **Luces** (cuando están encendidas) y **Bloqueo** (cuando está bloqueado) se resaltan con color, fondo y un punto indicador para notar de un vistazo qué está activo.
- **Pantalla de carga:** el texto «Cargando app… / Loading app…» respeta el idioma guardado en Ajustes (no solo el idioma del sistema).

## [1.1.11] · 2026-12-20

### Añadido
- **Modo PC en primer plano:** al iniciar el Modo PC el servidor local del teléfono corre como servicio en primer plano con una notificación fija. Sigue activo con la pantalla apagada o la app en segundo plano (con bloqueo de CPU/Wi‑Fi) y se detiene desde la app, desde el botón **Detener modo PC** de la notificación o si se fuerza la app.
- Aviso en Ajustes → Experimental y en el panel de PC actualizado: ya no hace falta mantener la app abierta mientras el Modo PC está activo.
- **Modo PC más intuitivo:** se quitó el QR del teléfono (no tiene sentido escanear la pantalla del teléfono con la PC). Ahora muestra la dirección/URL lista para copiar y el código de verificación grande; la página de la PC permite abrir solo la IP y escribir el código.
- **Programar viajes desde la PC y repetir viajes pasados:** el panel de la PC permite armar un viaje (nombre, origen, destino, paradas opcionales con búsqueda o coordenadas, prioridad e ida y vuelta) y guardarlo en el teléfono. Aparece en la pestaña **PC** de la app con contador en el ícono, listo para abrir en el planificador, calcular y comenzar. En el detalle de un viaje grabado (PC) y en el resumen del teléfono hay **«Repetir este viaje»**. API nueva: `GET/POST /api/planned`, `DELETE /api/planned/<id>` (archivo `planned-trips.json`).
- **Configuración inicial:** al abrir la app por primera vez (o tras actualizar si faltaba) se pide **peso del conductor y peso del equipaje habitual** antes de usar la app. Después se cambia siempre en **Ajustes → Scooter → Peso y equipaje** (nueva tarjeta con validación y carga máxima del XT5).
- **Tutorial guiado:** reemplaza las fichas por un recorrido interactivo sobre las pantallas reales, con recuadro resaltado y tarjeta de ayuda. Empieza en Garaje mostrando **Conectar EROBOT** (o probar demo), espera la conexión para seguir y luego navega por Garaje, Ruta (planificador), Viaje, Ajustes → Mapas (pregunta si querés guardar mapa offline), Ajustes → Scooter (peso y equipaje) y Ajustes → Experimental (Modo PC), abriendo las pestañas correspondientes.

### Cambiado
- El permiso de notificaciones se usa para la notificación persistente del Modo PC (canal de baja prioridad, sin sonido ni vibración).
- Nuevas fichas de novedades en la app para v1.1.11 y v1.1.10.

- **Pantalla de inicio renovada:** splash nativo con el emblema de marca centrado sobre fondo oscuro con degradado sutil (imágenes WebP por densidad, esquinas redondeadas, sin estiramiento) y pantalla de carga web con el emblema y el texto «Cargando app… / Loading app…» según el idioma, animación sutil y fade al montar React; el WebView usa fondo oscuro para evitar destellos claros.

### Corregido
- **Aviso de nueva versión en inglés:** cuando la app está en inglés y la versión publicada todavía no tiene ficha local, el modal usa las notas en inglés del manifiesto (`notesEn`) en lugar de mostrar las notas en español.

## [1.1.10] · 2026-12-20

### Añadido
- **Sección Experimental en Ajustes** (nueva pestaña): incluye **Modo PC (experimental)** y la vigilancia experimental al estacionar. Al activar Modo PC aparece un ícono **PC** en la barra inferior.
- **Modo PC:** el APK levanta un servidor HTTP local en la Wi‑Fi con token, QR y URL. Desde Chrome/Edge/Firefox de la PC se abre un panel embebido con estado en vivo del XT5 y viajes guardados, con descarga GPX/CSV/JSON, sin instalar `.exe` ni avisos de Windows.
- **Ubicación más precisa:** helper de geolocalización que espera una lectura GPS de alta precisión (sin caché) para mapa, «Mi ubicación», zona offline, favoritos y estacionamiento.
- **Deslizar el planificador hacia abajo** para agrandar el mapa de ruta (y hacia arriba para volver), con manija visible y botón accesible.
- **Botón Atrás de Android:** cierra modales, cancela selección en mapa, achica el mapa agrandado, vuelve del resultado al planificador o de una sección a Garaje; solo minimiza la app en la raíz.
- **Viaje libre destacado:** botón visible en el Garaje con ícono, texto y subtítulo; pestaña y banda destacada en el sitio web.

### Cambiado
- **Mapa offline:** descarga de tiles más rápida (4 hilos, pausa menor), consultas de calles y lugares en paralelo, porcentaje de avance y gestos de dos dedos más estables (touch-action, sin doble actualización de plan).
- **Encabezado de la app:** el chip de conexión pasó de botón falso «Conectar XT5» a indicador de estado claro (Sin conexión / En vivo / Demo / Conectando / Reconectando).
- **Actualizaciones:** las descripciones de versiones anteriores se muestran en el idioma de la app (ES/EN) en vez de solo español.
- **Web:** corregido el resaltado simultáneo de Inicio/Novedades/Donaciones; página de donaciones más visible con hero, panel de alias y pasos; corazones en navegación; pestaña Viaje libre en Funciones.

## [1.1.9] · 2026-12-20

### Añadido
- **Novedades de la versión al abrir la app:** después de instalar o actualizar, la app muestra un diálogo con los cambios de la versión (después del tutorial de primer uso si corresponde). El aviso de nueva versión disponible también abre las novedades con botón de descarga.
- **Página de donaciones en el sitio** (`/donaciones/` · `/en/donaciones/`) con Mercado Pago, AstroPay y USDT, botones para copiar alias/dirección y explicación de que son voluntarias.

### Cambiado
- **Ajustes reorganizados:** pestañas General / Scooter / Mapas / Datos / Proyecto y orden claro de las tarjetas dentro de cada una.
- **Donaciones y Proyecto open source** salen de la tarjeta de Mapas y pasan a la pestaña **Proyecto**, cada una con su propia sección; Ayuda y tutorial también queda en Proyecto.
- **Traducciones ES/EN revisadas:** claves y variables `{...}` verificadas automáticamente en la app y el panel.
- **Portada del sitio:** el emblema de marca deja de estar suelto arriba del título y pasa a una sección de marca propia, alineada y responsive.

## [1.1.8] · 2026-12-20

### Añadido
- **Icono vectorial propio para la app**, diseñado en código: monopatín eléctrico lateral, arco de velocímetro y pin de ubicación. Se integra como launcher Android adaptativo (round y foreground transparente en todas las densidades), iconos PWA, favicon, logo del header, marca del panel de PC y pantallas de inicio (splash).
- **Emblema de marca completo “XT5 CONTROL”** (`brand/emblema.png`) para piezas grandes: README, portada del sitio e imagen social/OG.
- **Página de novedades/changelog bilingüe en el sitio** (`/novedades/` · `/en/changelog/`) y este `CHANGELOG.md`.
- Documentación de marca actualizada en `brand/README.md` con los SVG fuente y derivados.

## [1.1.7] · 2026-12-20

### Añadido
- **Modo estacionamiento:** botón «Estacionar acá» en Garaje con GPS de alta precisión. Guarda coordenadas, precisión, hora, dirección aproximada y batería; muestra marcador **P** en el mapa, botones «Ver en mapa», «Cómo llegar» (planifica el regreso), «Borrar» y aviso de batería baja al estacionar (≤ 20 %). La vigilancia experimental al estacionar se puede activar opcionalmente.
- **Calibración de autonomía con viajes reales y CSV** de Pruebas de campo: consumo promedio ponderado por distancia, comparación estimado vs. real, autonomía corregida y banda de incertidumbre sin modificar el modelo físico.
- **Modo de bajo consumo adaptativo** para GPS y BLE: frecuencia más lenta quieto (1,5 s en movimiento / 5 s detenido; normal 1 s) y escaneo BLE de bajo consumo sin viaje activo, con comando de medición mediante `batterystats`.
- **Zonas offline renombrables** con fecha, tamaño, cobertura (km²) y zoom máximo; **aviso suave** en Ruta y Ajustes → Mapas cuando no hay ninguna zona guardada, con acceso directo a «Elegir zona en el mapa».
- **Reconexión automática del EROBOT** al abrir la app o volver a primer plano, recordando la conexión activa y respetando permisos y cancelación manual.
- **Exportar todos los viajes juntos** (CSV, GPX o ZIP con cada viaje y su track) desde Ajustes → Datos e **importar viajes** de un respaldo JSON en el APK con validación de id, ruta y tamaño.
- **Recordatorios** de batería baja al estacionar, tiempo de carga al 100 % y mantenimiento por odómetro (cubiertas cada 150 km, frenos cada 300 km).

### Cambiado
- Limpieza de claves i18n viejas de packs sin uso y mejoras de accesibilidad/tamaños de texto (foco visible, textos mínimos legibles, `prefers-reduced-motion`).
- Respaldo JSON amplía las claves incluidas (estacionamiento, bajo consumo, calibración, preferencias).

## [1.1.6] · 2026-12-20

### Cambiado
- Se quitó el catálogo de packs de mapas: el mapa offline se guarda **eligiendo directamente una zona en el mapa** (tiles, calles y lugares en el teléfono), sin catálogo ni descargas ZIP.
- El **tutorial de primer uso** pregunta «¿Querés guardar un mapa offline?» y, si aceptás, abre el selector de zona; si elegís «Ahora no», queda disponible en Ajustes → Mapas.
- Nueva tarjeta **Mapa offline** con zonas guardadas para activar o borrar y estado vacío claro.
- Textos ES/EN, FAQ, privacidad, `llms.txt`, docs y README actualizados. Se integró un logo/icono provisional (luego reemplazado por el icono definitivo en 1.1.8).

## [1.1.5] · 2026-12-20

### Añadido
- **Pronóstico del clima a la hora de salida** (hasta 7 días) y **penalización por lluvia** en consumo, eficiencia y velocidad, con aviso de lluvia.
- **Consumo real por tramo** entre paradas en el resumen del viaje (distancia, batería inicial/final, caída %, Wh/km) y últimos viajes en Salud de batería.
- **Reconexión automática del EROBOT** con espera creciente, estado «Reconectando» y botón cancelar.
- **Sitio renovado como centro de control multipágina** con pestañas abiertas, navegación sin recarga, tema claro/oscuro, widgets interactivos y cache-busting por hash.

### Corregido
- Ajustes de textos, historia real del proyecto y enlaces del sitio.

## [1.1.4] · 2026-12-19

### Añadido
- **Pruebas de campo** en Ajustes → Datos: checklist de 6 validaciones reales y exportación CSV de viajes con consumo para calibrar autonomía.
- **Aviso de proyecto independiente**: XT5 Control no está afiliado a Vortex ni MAXWHEEL (app, sitio, docs, README y FAQ).
- Descargas: el **panel web sin instalar** pasa a ser la opción recomendada; el `.exe` queda como opcional con explicación de SmartScreen.
- Documentación bilingüe ES/EN actualizada.

## [1.1.3] · 2026-12-19

### Añadido
- **Vigilancia experimental al estacionar** (`Xt5WatchService`): mantiene BLE con pantalla apagada y avisa con notificación y vibración si el scooter se desbloquea, se aleja/pierde conexión o se detecta una posible alarma por caída de tensión.
- **Tutorial de primer uso** de 6 pasos, reabrible desde Ajustes, y **tutorial del panel de PC**.
- **Ajustes ordenados por pestañas**: General / Scooter / Mapas / Datos.

## [1.1.2] · 2026-12-19

### Añadido
- **Donaciones en USDT** (Ethereum ERC20, Polygon MATIC y BEP20) sumadas a Mercado Pago y AstroPay.
- **Ubicación automática** en el mapa y botón «Mi ubicación».

### Corregido
- Tema claro revisado en tarjetas, modales, inputs, banners y marcadores.
- Marcadores del mapa más compactos y textos de sincronización con la app de Windows.

## [1.1.1] · 2026-12-19

### Cambiado
- **App de escritorio para Windows reescrita en C#/.NET Framework** como un solo `.exe` (sin Node embebido ni scripts VBS ocultos), con instalación por usuario, acceso directo y bandeja.
- El **mapa sigue el tema claro/oscuro** y se puede ampliar a pantalla completa (botón y `Esc`).
- Se eliminaron los scripts VBS y el ZIP anterior que disparaban alertas de Chrome.

## [1.1.0] · 2026-12-19

### Añadido
- **Reruteo automático offline durante el viaje** con motor A* nativo, vibración, voz, notificación y ETA/giros actualizados.
- **Mapas offline descargables por zona** sin mapas embebidos en el APK base.
- **Panel web PWA ligero** para importar respaldos, ver viajes, mapa, KPIs y exportar GPX/CSV.
- Proyecto **open source (MIT)**, GitHub público, donaciones por alias y actualizaciones opcionales.

## [1.0.0] · 2026-12-19

### Añadido
- Primera versión Android para el Vortex XT5 Dual Pro: **telemetría BLE del EROBOT** (batería, voltaje, velocidad, odómetro, modos, luces, bloqueo), grabación de viajes con pantalla apagada, voz offline para giros, lugares frecuentes, respaldo JSON y mapa offline inicial de ejemplo.
