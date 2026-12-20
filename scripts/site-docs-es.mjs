export function docsEs(ctx) {
  return `
      <div class="page-head">
        <span class="kicker">Documentación · v${ctx.VERSION} · Diciembre 2026</span>
        <h1>XT5 Control: app Android con Modo PC para tu Vortex XT5</h1>
        <p class="lead">Guía de uso y referencia técnica. Proyecto independiente, no afiliado a Vortex ni MAXWHEEL. Código open source (MIT) y gratuito; las donaciones son opcionales.</p>
        <div class="note"><strong>Novedades v${ctx.VERSION}:</strong> la pestaña <strong>Viaje</strong> ahora muestra la lista de viajes guardados cuando no hay viaje activo; el mapa del viaje activo y de cada viaje guardado se abre a pantalla completa e interactivo (arrastrar, zoom, Mi ubicación), con <strong>Recorrido</strong> y <strong>Plan</strong> juntos o separados; el resumen suma <strong>Ver consumo</strong> desplegable, <strong>Datos del viaje</strong> y lecturas de batería/voltaje suavizadas.</div>
        <nav class="docs-toc" aria-label="Secciones de la documentación">
          <a href="#inicio">1. Qué incluye<small>APK, Modo PC y versión web</small></a>
          <a href="#modo-pc">2. Modo PC<small>Tu teléfono como servidor para la PC</small></a>
          <a href="#instalar">3. Instalar y primer uso<small>Permisos, peso y tutorial</small></a>
          <a href="#mapa-offline">4. Mapa offline<small>Elegí tu zona en el mapa</small></a>
          <a href="#rutas">5. Rutas y guardados<small>Modelo físico, clima y alternativas</small></a>
          <a href="#viaje">6. Viaje y resumen<small>Pantalla apagada, desvíos y guardado</small></a>
          <a href="#extras">7. Estacionamiento y batería<small>Bajo consumo, calibración y recordatorios</small></a>
          <a href="#atajos">8. Atajos de la botonera<small>M y Freno + M</small></a>
          <a href="#datos">9. Datos y respaldo<small>Exportar, importar y privacidad</small></a>
          <a href="#actualizaciones">10. Actualizaciones<small>Opcionales y versiones anteriores</small></a>
          <a href="#compilar">11. Compilar y probar<small>Web, APK y tests</small></a>
          <a href="#proyecto">12. Proyecto y donaciones<small>MIT, GitHub y contacto</small></a>
        </nav>
      </div>

      <section class="docs-section" id="inicio" data-reveal>
        <span class="kicker">1 · Qué incluye</span>
        <h2>Tres formas de usar XT5 Control (la principal es el APK)</h2>
        <p class="lead docs-lead">XT5 Control está pensado para el Vortex XT5 Dual Pro con módulo EROBOT. La app del teléfono es la que graba viajes, guarda mapas offline y crea el servidor local; la PC es una pantalla más grande para ver el estado, revisar viajes y programar recorridos.</p>
        <div class="grid grid--3">
          <article class="docs-card">
            <h3>App Android (APK)</h3>
            <p>La experiencia completa: telemetría BLE del EROBOT, garaje, planificador físico, mapas offline por zona, grabación con pantalla apagada, voz, reruteo automático, estacionamiento, calibración, respaldo y Modo PC.</p>
            <ul>
              <li>Lectura de solo lectura del XT5; no envía comandos.</li>
              <li>Pantalla <strong>Mapa</strong> libre y pestaña <strong>PC</strong> para viajes programados.</li>
              <li>Español e inglés, tema claro, oscuro o sistema.</li>
            </ul>
          </article>
          <article class="docs-card">
            <h3>Modo PC (pantalla grande)</h3>
            <p>Viene dentro del APK: el teléfono levanta un servidor local en la Wi‑Fi y la PC lo abre en Chrome, Edge o Firefox, sin instalar nada. Ves estado en vivo, viajes con mapa interactivo y un planificador con puntos A, B, C…</p>
            <ul>
              <li>No requiere instalar nada en la PC.</li>
              <li>Se activa desde Ajustes → Experimental o la pestaña PC.</li>
              <li>Funciona con la pantalla del teléfono apagada.</li>
            </ul>
          </article>
          <article class="docs-card">
            <h3>Versión web (limitada)</h3>
            <p>La app web en <code>/app/</code> sigue disponible para probar la interfaz o planificar en el navegador; el antiguo panel PWA en <code>/panel/</code> queda como herramienta de respaldo para revisar un JSON en el navegador. Ninguno reemplaza al APK ni al Modo PC.</p>
            <ul>
              <li>No graba con la pantalla apagada ni rerutea en segundo plano.</li>
              <li>No guarda tiles offline completos.</li>
              <li>Para la PC conviene usar el Modo PC desde el teléfono.</li>
            </ul>
          </article>
        </div>
        <div class="split">
          <div class="split__copy">
            <span class="kicker">Flujo típico</span>
            <h3>Telemetría, GPS y viajes en el teléfono; la PC como vista ampliada</h3>
            <p>El XT5 transmite batería, voltaje, odómetro, modos, luces, bloqueo, tracción, freno, limitador, zero start, crucero y unidades por Bluetooth LE. La app lo combina con GPS, clima y un modelo físico de consumo. Los viajes quedan en el teléfono y se ven desde la PC con el Modo PC o se exportan en GPX, CSV o JSON.</p>
          </div>
          <div class="split__media">
            <figure class="frame-shot frame-shot--wide"><img src="${ctx.asset('capturas/es/pc-panel.png')}" width="1280" height="800" loading="lazy" alt="Modo PC de XT5 Control con pestañas"><figcaption>Modo PC con pestañas: la PC muestra viajes, estado en vivo y el planificador servidos por el teléfono.</figcaption></figure>
          </div>
        </div>
      </section>

      <section class="docs-section" id="modo-pc" data-reveal>
        <span class="kicker">2 · Modo PC</span>
        <h2>Usar la app en la PC sin instalar nada en Windows</h2>
        <p class="lead docs-lead">Modo PC convierte al teléfono en un servidor local para la misma red Wi‑Fi. La PC solo necesita un navegador actualizado (Chrome, Edge o Firefox).</p>
        <div class="grid grid--2">
          <article class="docs-card">
            <h3>Paso a paso</h3>
            <ol class="docs-steps">
              <li><b>Activalo:</b> en el teléfono entrá a Ajustes → Experimental, activá <strong>Modo PC</strong> y abrí la pestaña <strong>PC</strong>; tocá <strong>Iniciar modo PC</strong>.</li>
              <li><b>Misma red:</b> conectá la PC a la misma Wi‑Fi que el teléfono o al hotspot del teléfono.</li>
              <li><b>Abrí la dirección:</b> copiá el enlace <code>http://IP-del-teléfono:puerto/?token=…</code> o abrí solo la IP en el navegador e ingresá el código de verificación.</li>
              <li><b>Pantalla grande y pestañas:</b> el panel se organiza en <strong>Estado</strong> (estado en vivo y chips), <strong>Viajes</strong> (lista con búsqueda y detalle en mapa), <strong>Planificar</strong> (formulario y mapa para puntos A, B, C…) y <strong>Programados</strong> (editar o quitar).</li>
              <li><b>Detenelo:</b> desde la app, desde la notificación fija <strong>Detener modo PC</strong> o si forzás la app.</li>
            </ol>
          </article>
          <article class="docs-card">
            <h3>Qué podés hacer desde la PC</h3>
            <ul>
              <li><strong>Estado en vivo:</strong> batería, voltaje, velocidad, odómetro, bloqueo, luces y chips de limitador, zero start, crucero y unidades resaltados cuando están activos.</li>
              <li><strong>Viajes grabados:</strong> lista con búsqueda, detalle en mapa Leaflet con el recorrido, métricas, botones «Repetir este viaje» y «Quitar viaje» con confirmación, y descargas GPX, CSV o JSON.</li>
              <li><strong>Programar un viaje:</strong> nombre, prioridad, ida y vuelta, origen, destino y paradas opcionales A, B, C… (hasta 6 puntos). Podés marcar puntos con clic en el mapa, arrastrar marcadores, buscar direcciones o pegar coordenadas <code>lat, lon</code>.</li>
              <li><strong>Del teléfono al planificador:</strong> los viajes programados aparecen en la pestaña PC del teléfono con contador; tocá <strong>Abrir y calcular</strong> para cargarlos en el planificador real y comenzar el viaje.</li>
              <li><strong>Más completo:</strong> tema claro/oscuro, selector Español/English, búsqueda y total acumulado de viajes, y botón <strong>Editar</strong> en los programados para cambiar paradas, nombre, prioridad o ida y vuelta.</li>
            </ul>
          </article>
          <article class="docs-card">
            <h3>Segundo plano y notificación fija</h3>
            <p>Mientras el Modo PC está activo queda una notificación fija. El servidor corre como servicio en primer plano con bloqueo parcial de CPU y Wi‑Fi, así que sigue respondiendo aunque apagues la pantalla o dejes la app en segundo plano. No hace falta mantener la pantalla encendida.</p>
          </article>
          <article class="docs-card">
            <h3>Seguridad y límites</h3>
            <p>Usa la red local y un código de acceso que se valida contra el teléfono. No lo expongas a internet y detenelo al terminar en redes que no sean de confianza. La IP local puede cambiar cuando el teléfono se reconecta a la red. Es una función experimental: si el teléfono no encuentra el EROBOT, revisá que la pantalla esté encendida y el scooter cerca (Android limita escaneos BLE con pantalla apagada).</p>
          </article>
        </div>
      </section>

      <section class="docs-section" id="instalar" data-reveal>
        <span class="kicker">3 · Instalar y primer uso</span>
        <h2>Preparar el teléfono y el XT5</h2>
        <div class="grid grid--2">
          <article class="docs-card">
            <h3>Instalación</h3>
            <ul>
              <li>Descargá el APK desde <a href="${ctx.rel('downloads')}#android">Descargas</a> y permití «instalar apps desconocidas» en el navegador o gestor de archivos. Aparece el ícono de <strong>XT5 Control</strong> en el cajón de apps.</li>
              <li>Requisitos: Android 8.0 o superior (recomendado Android 10+), WebView actualizado, GPS y Bluetooth LE opcional. No es para iPhone.</li>
              <li>Permisos: ubicación, dispositivos cercanos/Bluetooth, notificaciones y batería sin restricciones (opcional). La voz offline necesita un motor TTS instalado.</li>
              <li>Espacio: ~50 MB para la app y ~1–16 MB por zona offline guardada (hasta 1200 tiles).</li>
            </ul>
          </article>
          <article class="docs-card">
            <h3>Primer arranque</h3>
            <ol class="docs-steps">
              <li><b>Configuración inicial:</b> ingresá tu peso y el peso del equipaje habitual (luego se cambia en Ajustes → Scooter → Peso y equipaje; entre conductor y equipaje el XT5 admite hasta 120 kg).</li>
              <li><b>Tutorial guiado:</b> recorre las pantallas reales con un recuadro resaltado; empieza en Garaje mostrando cómo conectar el EROBOT real (o «Seguir sin conectar») y sigue con Mapa, Ruta, Viaje, mapas offline, peso y Modo PC.</li>
              <li><b>Permisos y batería:</b> en Ajustes → Scooter revisá que todo esté en verde y permití uso sin restricciones/autoinicio si tu marca lo pide. Podés probar el servicio con «Iniciar prueba de 30 s».</li>
              <li><b>Idioma y voz:</b> en Ajustes → General elegí Español o English, tema y probá el motor de voz.</li>
            </ol>
          </article>
        </div>
      </section>

      <section class="docs-section" id="mapa-offline" data-reveal>
        <span class="kicker">4 · Mapa offline</span>
        <h2>Elegí una zona en el mapa (sin catálogo ni mapas embebidos)</h2>
        <p class="lead docs-lead">El APK base no incluye mapas: pesa unos 10,8 MB y arranca en una vista general de Argentina. Para usar sin internet, guardás la zona donde te movés directamente desde el mapa.</p>
        <div class="grid grid--2">
          <article class="docs-card">
            <h3>Cómo guardar una zona</h3>
            <ul>
              <li>En <strong>Ajustes → Mapas</strong> tocá <strong>Elegir zona en el mapa</strong>. También podés hacerlo desde el tutorial de primer uso.</li>
              <li>Buscá una ciudad, barrio o dirección, tocá <strong>Mi ubicación</strong> o mové el mapa; el recuadro visible define el área.</li>
              <li>Nombrá la zona y tocá <strong>Guardar zona offline</strong>. La app pide calles y lugares a OpenStreetMap (Overpass) y descarga los tiles PNG al teléfono.</li>
              <li>Límite: hasta 1200 tiles y ~1200 km² (~0,12 grados²). En zonas grandes se guardan automáticamente menos niveles de zoom (por ejemplo 15/14 en vez de 16) sin perder calles, lugares ni ruteo.</li>
              <li>Podés guardar varias zonas, renombrarlas, ver su fecha, tamaño, cobertura y zoom máximo, activar una o borrarlas.</li>
            </ul>
          </article>
          <article class="docs-card">
            <h3>Qué funciona sin conexión</h3>
            <ul>
              <li>Mapa, búsqueda de lugares, cálculo de rutas y reruteo automático dentro de la zona guardada.</li>
              <li>La pestaña <strong>Mapa</strong> libre permite arrastrar, hacer zoom, buscar lugares y usarlos como destino del viaje, y volver a tu ubicación con «Mi ubicación» en cualquier momento, incluso durante un viaje.</li>
              <li>En modo avión y sin SIM siguen funcionando los mapas guardados y el ruteo offline (con relieve plano).</li>
              <li>Datos © OpenStreetMap contributors (ODbL). La descarga inicial requiere internet.</li>
            </ul>
          </article>
        </div>
      </section>

      <section class="docs-section" id="rutas" data-reveal>
        <span class="kicker">5 · Rutas y guardados</span>
        <h2>Planificador con modelo físico, clima y alternativas</h2>
        <div class="grid grid--2">
          <article class="docs-card">
            <h3>Calcular</h3>
            <ul>
              <li>En <strong>Ruta</strong> cargá origen y destino o varias paradas. Podés buscar direcciones, usar tu ubicación, favoritos o marcar puntos en el mapa. El buscador prioriza tu ubicación actual y la zona del origen (por ejemplo, «lavalle 350» muestra primero la de tu ciudad) y desde la pestaña <strong>Mapa</strong> podés elegir un lugar y tocar «Usar como destino».</li>
              <li>Elegí prioridad: equilibrada, rápida, segura o autonomía; activá «Optimizar orden» o «Volver al inicio» cuando haya varias paradas.</li>
              <li>Elegí hora de salida «Ahora» o programada (hasta 7 días): el clima se consulta a esa hora y la lluvia aumenta el consumo y baja la eficiencia y la velocidad.</li>
              <li>El modelo usa peso del scooter, conductor y equipaje, velocidad, eficiencia, aerodinámica, rodadura, pendientes, semáforos, cruces y superficie. El resultado muestra tiempo, batería de llegada, reserva mínima, consumo por tramo y alternativas.</li>
              <li>Podés arrastrar la manija del planificador hacia abajo para agrandar el mapa (y hacia arriba para volver).</li>
            </ul>
          </article>
          <article class="docs-card">
            <h3>Guardar y abrir recorridos</h3>
            <ul>
              <li>Después de calcular tocá <strong>Guardar recorrido</strong> (se guardan hasta 20 en el teléfono) y abrilo sin recalcular desde <strong>Guardados</strong> en la barra del planificador.</li>
              <li>Exportá el recorrido en GPX con waypoints y track.</li>
              <li>Si el XT5 está conectado y la batería real cambia, aparece un aviso para <strong>Recalcular con batería real</strong>.</li>
              <li>El planificador usa BRouter y OSRM online cuando hay internet, o el grafo de la zona offline guardada cuando no hay conexión.</li>
            </ul>
          </article>
        </div>
      </section>

      <section class="docs-section" id="viaje" data-reveal>
        <span class="kicker">6 · Viaje y resumen</span>
        <h2>Grabación con pantalla apagada, reruteo y confirmación al guardar</h2>
        <div class="grid grid--2">
          <article class="docs-card">
            <h3>Durante el viaje</h3>
            <ul>
              <li>Al tocar <strong>Comenzar viaje</strong> (o <strong>Viaje libre</strong> en Garaje) un servicio en primer plano graba GPS, batería y voltaje con la pantalla apagada y una notificación fija.</li>
              <li>Indicaciones por voz y vibración para giros y llegada, con nombre de calle cuando está disponible; ETA por parada.</li>
              <li>El mapa de la pestaña <strong>Viaje</strong> se puede tocar para abrirlo a pantalla completa e interactivo: muestra tu ubicación, la ruta activa y las paradas, y permite arrastrar, pellizcar o usar + / − / encuadrar / <strong>Mi ubicación</strong>. <strong>Volver</strong> o el botón Atrás regresan al viaje.</li>
              <li>Si te alejás más de 28 m de la ruta durante 3 s en movimiento, vibra, avisa por voz y recalcula con A* nativo sobre la zona offline, respetando sentidos únicos y paradas restantes.</li>
            </ul>
          </article>
          <article class="docs-card">
            <h3>Al terminar</h3>
            <ul>
              <li>El resumen muestra el recorrido sobre un <strong>mapa real</strong> y, si había una ruta planificada, también el trayecto del plan; tocando el mapa se abre <strong>en grande e interactivo</strong> con arrastre, zoom (+ / − / encuadrar) y botones «Recorrido» y «Plan» para verlos juntos o por separado. Incluye estadísticas, gráfico de velocidad y batería, <strong>Ver consumo</strong> desplegable (consumo real, batería usada, energía estimada, autonomía equivalente y tiempos), tarjeta «Datos del viaje» (plan, % cumplido, voltajes y recálculos), consumo por tramo, «Repetir este viaje» y «Borrar viaje» con confirmación.</li>
              <li>Sin viaje activo, la pestaña <strong>Viaje</strong> muestra la <strong>lista de viajes guardados</strong>; al tocar uno se abre su detalle completo, con botón «Volver a viajes». Al terminar un viaje nuevo se muestra su resumen; si se descarta, vuelve a la lista.</li>
              <li>Podés compartir el viaje como texto y exportar GPX o CSV.</li>
              <li><strong>Confirmación antes de guardar:</strong> si el viaje recorrió menos de 50 m o había una ruta planificada y no llegaste al destino, la app pregunta si querés guardarlo, descartarlo o seguir viaje. Si lo descartás, no se guarda en el teléfono.</li>
            </ul>
          </article>
          <article class="docs-card">
            <h3>Consumo real y salud de la batería</h3>
            <ul>
              <li>Cada viaje con batería real calcula su consumo observado en Wh/km; Salud de batería muestra promedio ponderado, autonomía equivalente con 648 Wh útiles y últimos viajes, y desde ahí se pueden borrar viajes con confirmación.</li>
              <li>La salud del pack es una estimación conservadora por caída de voltaje bajo carga, no una medición de capacidad.</li>
              <li>Calibración: se puede importar el CSV de Pruebas de campo para corregir la autonomía con una banda de incertidumbre sin cambiar el modelo físico.</li>
            </ul>
          </article>
          <article class="docs-card">
            <h3>Reconexión del EROBOT</h3>
            <p>Si el Bluetooth se corta, la app vuelve a buscar el EROBOT sola con espera creciente y muestra «Reconectando»; podés cancelar cuando quieras. En el APK la conexión es nativa; en la web usa Web Bluetooth (Chrome/Edge). Para leer el XT5, encendé el scooter y mantené el teléfono cerca; no lo emparejes desde los ajustes del sistema.</p>
          </article>
        </div>
      </section>

      <section class="docs-section" id="extras" data-reveal>
        <span class="kicker">7 · Estacionamiento y batería</span>
        <h2>Funciones pensadas para la calle</h2>
        <div class="grid grid--2">
          <article class="docs-card">
            <h3>Modo estacionamiento</h3>
            <p>En Garaje, <strong>Estacionar acá</strong> guarda la ubicación exacta con GPS de alta precisión: coordenadas, precisión, hora, dirección aproximada y batería. Aparece un marcador <strong>P</strong> en el mapa con <strong>Ver en mapa</strong>, <strong>Cómo llegar</strong> (planifica el regreso) y <strong>Borrar</strong>. Si la batería está en 20 % o menos avisa al estacionar. La vigilancia experimental al estacionar es opcional y solo se arma si el scooter está conectado y bloqueado.</p>
          </article>
          <article class="docs-card">
            <h3>Bajo consumo adaptativo</h3>
            <p>Con el modo activo el GPS pasa a 1,5 s en movimiento y 5 s detenido (normal 1 s) y el escaneo BLE usa bajo consumo cuando no hay viaje. Para medirlo: <code>adb shell dumpsys batterystats --reset</code>, usá la app un rato y luego <code>adb shell dumpsys batterystats &gt; batterystats.txt</code>; compará con y sin el modo.</p>
          </article>
          <article class="docs-card">
            <h3>Recordatorios y mantenimiento</h3>
            <p>La app recuerda carga completa al 100 %, batería baja al estacionar y mantenimiento por odómetro: cubiertas cada 150 km y frenos cada 300 km. Podés registrar servicios y notas en Ajustes → Scooter.</p>
          </article>
          <article class="docs-card">
            <h3>Alarma del XT5 y seguridad</h3>
            <p><strong>Aviso de alarma del XT5:</strong> con el scooter bloqueado, cuando el EROBOT informa la alarma en la trama <code>0x21</code> (byte 4; se capturaron valores de 20 a 220 en tres alarmas reales), la app vibra, muestra una notificación y un aviso en pantalla. Requiere el EROBOT conectado dentro del rango Bluetooth. En <strong>Ajustes → Scooter → Avisos del scooter</strong> se puede activar la <strong>sirena</strong> y elegir si suena y/o vibra y cuánto dura (15 s, 30 s, 1 min o 2 min); se detiene con «Silenciar» en la notificación o en el cartel rojo, con «Detener sirena» en Ajustes, desactivando la sirena o al terminar la duración. También están el <strong>aviso al perder la conexión</strong> (notificación y vibración; no avisa si desconectás a mano con Desconectar EROBOT) y el botón para probar el aviso.</p>
            <p><strong>Indicaciones de giro en smartwatch (experimental):</strong> muchos relojes o bands no permiten a apps externas vibrar con patrones propios, pero reenvían las notificaciones del teléfono (por ejemplo Zepp u otra app del reloj). Al activar <strong>Avisos de giro en el reloj</strong>, la app publica notificaciones silenciosas para que el reloj vibre distinto: <strong>1 aviso</strong> para giro a la izquierda, <strong>2 avisos seguidos</strong> (120 ms entre uno y otro) para giro a la derecha y <strong>3 avisos seguidos</strong> para llegada. Las notificaciones se borran solas de la barra a los 4 segundos. Hay botones para probar izquierda, derecha y llegada, y hace falta habilitar XT5 Control en las notificaciones de la app del reloj en el teléfono.</p>
            <p>Además, registro local de alertas de movimiento con el scooter bloqueado durante un viaje, con vibración y aviso en pantalla.</p>
          </article>
        </div>
      </section>

      <section class="docs-section" id="atajos" data-reveal>
        <span class="kicker">8 · Botonera física</span>
        <h2>Atajos M y Freno + M (descubiertos probando)</h2>
        <p class="lead docs-lead">Estas combinaciones <strong>se descubrieron probando un XT5 real</strong>: no son documentación oficial de Vortex ni MAXWHEEL, el fabricante no las publica y pueden variar según la versión del scooter. La app solo lee el estado por Bluetooth: los cambios se ven en Garaje y en el Modo PC.</p>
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
                <tr><td>4 toques</td><td>Prende / apaga el zero start (si queda apagado: Kick start)</td></tr>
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
        <p class="note"><strong>Cuidado con 8 + freno:</strong> es reinicio de fábrica y desvincula los tags NFC. La misma tabla está en la app en <strong>Ajustes → Scooter → Atajos</strong> y en <a href="${ctx.rel('story')}#atajos">Historia</a>.</p>
      </section>

      <section class="docs-section" id="datos" data-reveal>
        <span class="kicker">9 · Datos y respaldo</span>
        <h2>Todo queda en tus dispositivos</h2>
        <div class="grid grid--2">
          <article class="docs-card">
            <h3>Exportar e importar</h3>
            <ul>
              <li><strong>Respaldo JSON:</strong> Ajustes → Datos → Crear respaldo incluye ajustes, favoritos, mantenimiento, seguridad, viajes nativos con track y claves nuevas (estacionamiento, bajo consumo, calibración, peso/equipaje). Excluye tokens de sincronización.</li>
              <li><strong>Importar viajes:</strong> al restaurar un respaldo en el APK se validan e importan los viajes nativos que falten (id, nombre seguro, track y tamaño).</li>
              <li><strong>Exportar todos los viajes:</strong> CSV combinado con consumo, GPX con todos los tracks o ZIP con cada viaje y su resumen.</li>
              <li><strong>Compartir viaje:</strong> texto listo para enviar y exportación GPX/CSV desde el resumen.</li>
            </ul>
          </article>
          <article class="docs-card">
            <h3>Privacidad y diagnóstico</h3>
            <ul>
              <li>No hay cuentas ni backend propio. El Modo PC usa solo tu red local.</li>
              <li>Servicios online: OpenFreeMap/OpenStreetMap (mapa), BRouter (ruteo), OSRM (orden de paradas), Photon (búsqueda), Open-Meteo (clima), Overpass (calles y lugares al guardar una zona), GitHub (actualizaciones e issues).</li>
              <li>Diagnóstico copiable en Ajustes → Datos: permisos, BLE, GPS, viajes, mapas y últimos errores sin tokens ni ubicación exacta.</li>
              <li>La versión web y el panel PWA guardan datos solo en IndexedDB del navegador.</li>
            </ul>
          </article>
        </div>
      </section>

      <section class="docs-section" id="actualizaciones" data-reveal>
        <span class="kicker">10 · Actualizaciones</span>
        <h2>Opcionales, nunca obligatorias</h2>
        <ul class="docs-steps">
          <li>Al abrir con conexión la app consulta <code>updates.json</code> y muestra las novedades si hay una versión nueva; las notas se muestran por oración completa, en español o inglés.</li>
          <li>En <strong>Ajustes → Actualizaciones opcionales</strong> ves la versión instalada, los cambios, el botón de descarga y versiones anteriores.</li>
          <li>El historial completo está en <a href="${ctx.rel('changelog')}" data-nav>Novedades</a> y en el repositorio.</li>
        </ul>
      </section>

      <section class="docs-section" id="compilar" data-reveal>
        <span class="kicker">11 · Compilar y probar</span>
        <h2>Desde el código fuente</h2>
        <div class="grid grid--2">
          <article class="docs-card">
            <h3>Web, sitio y tests</h3>
            <pre>npm install
npm test
npx tsc -b
npm run build
npm run site</pre>
          </article>
          <article class="docs-card">
            <h3>APK y tests Android</h3>
            <pre>npm run build
npx cap sync android
cd android
gradlew.bat testDebugUnitTest assembleDebug
# APK: android/app/build/outputs/apk/debug/app-debug.apk</pre>
            <p>Requiere JDK 21 y Android SDK (platform y build-tools 37). En PowerShell usá <code>npm.cmd</code> y <code>npx.cmd</code> si la política de ejecución bloquea los scripts.</p>
          </article>
        </div>
      </section>

      <section class="docs-section" id="proyecto" data-reveal>
        <span class="kicker">12 · Proyecto y donaciones</span>
        <h2>Open source, independiente y gratuito</h2>
        <div class="grid grid--2">
          <article class="docs-card">
            <h3>Repositorio</h3>
            <p>Código completo en <a href="${ctx.repo}" target="_blank" rel="noopener">github.com/sansebatech/xt5-control</a> bajo licencia MIT. Incluye app React/Capacitor, plugin y servicios Android en Java, motor de ruteo offline, Modo PC embebido, scripts del sitio y documentación.</p>
            <p>¿Encontraste un error o tenés una sugerencia? Escribinos en <a href="${ctx.issues}" target="_blank" rel="noopener">GitHub Issues</a> (formulario corto, en español o inglés). En la app está en <strong>Ajustes → Proyecto → Reportar error o sugerencia</strong>; podés adjuntar el diagnóstico, que no incluye tokens ni tu ubicación exacta.</p>
            <div class="actions">
              <a class="btn btn--primary" href="${ctx.rel('downloads')}#android" data-nav>${ctx.I.download}Descargar APK</a>
              <a class="btn" href="${ctx.repo}" target="_blank" rel="noopener" data-track="github">${ctx.I.github}GitHub</a>
            </div>
          </article>
          <article class="docs-card">
            <h3>Donaciones voluntarias</h3>
            <p>XT5 Control es gratuito, sin funciones pagas ni publicidad. Si te sirve, copiá un alias o una dirección y transferí desde tu billetera o exchange; no hay links de pago ni suscripciones.</p>
            <div class="alias-item">
              <span><b>Mercado Pago</b><small>Alias</small></span>
              <code>ignasanse</code>
              <button class="alias-copy" type="button" data-copy-alias="ignasanse" data-label="Copiar alias" data-copied="Copiado ✓">Copiar alias</button>
            </div>
            <div class="alias-item">
              <span><b>AstroPay</b><small>Usuario y alias</small></span>
              <code>isanseba</code>
              <button class="alias-copy" type="button" data-copy-alias="isanseba" data-label="Copiar alias" data-copied="Copiado ✓">Copiar alias</button>
            </div>
            <div class="alias-item">
              <span><b>USDT</b><small>Ethereum (ERC20), Polygon (MATIC) y BEP20</small></span>
              <code class="is-address">0xc79c74c256EE2d1EaEF928864e9Bb9e6fA8A2C80</code>
              <button class="alias-copy" type="button" data-copy-alias="0xc79c74c256EE2d1EaEF928864e9Bb9e6fA8A2C80" data-label="Copiar dirección" data-copied="Dirección copiada ✓">Copiar dirección</button>
            </div>
          </article>
        </div>
      </section>
  `;
}
