# ScooterMaps · Dirección de diseño

## Identidad

**XT5 Control · Centro de control XT5** (antes ScooterMaps) es un cockpit de bolsillo para el Vortex XT5 Dual Pro. La interfaz toma los colores reales del monopatín —carrocería negra mate y detalles naranja— y los traduce a un panel de instrumentos digital, preciso y con carácter automotor. No es un dashboard genérico de tarjetas: es una consola de vehículo.

- **Nombre:** XT5 Control.
- **Descriptor:** Centro de control XT5.
- **Promesa funcional:** ver el estado real del scooter primero, calcular autonomía con el modelo físico del XT5 y planificar recorridos por Tandil.
- **Voz:** español rioplatense, directa, técnica sin grandilocuencia.
- **Dial:** `ENERGY 3 / RHYTHM 2 / MOTION 2`. La identidad se dice fuerte (naranja de seguridad, cifras grandes tipo tablero), las secciones mantienen una grilla consistente con variaciones de composición, y el movimiento tiene propósito: indicar cambios reales de estado y orientar el cambio de sección.

## Paleta

Tema oscuro fijo por identidad de producto: el scooter es negro y naranja, y la app se usa como tablero montado o en la mano, de día o de noche. El naranja se reserva para lo vivo, lo activo y la acción principal; nunca como decoración de fondo.

| Token | Valor | Uso y motivo |
|---|---|---|
| `--cc-bg` | `#07080A` | Fondo obsidian: negro carrocería, reduce reflejos en exterior/noche. |
| `--cc-surface` | `#0F1115` | Superficie de paneles y tarjetas de instrumento. |
| `--cc-raised` | `#15181E` | Controles, inputs y elementos elevados sobre superficie. |
| `--cc-line` | `#242932` | Bordes hairline de reposo. |
| `--cc-line-strong` | `#343B47` | Bordes de foco/énfasis. |
| `--cc-text` | `#F4EFE6` | Texto principal hueso cálido, contraste alto sobre negro. |
| `--cc-muted` | `#A7A297` | Texto secundario con contraste AA. |
| `--cc-orange` | `#FF6A1A` | Naranja de seguridad del XT5: acción principal, gauge de velocidad, estado activo/vivo. |
| `--cc-orange-soft` | `#FFB27A` | Naranja claro para textos de advertencia y batería medio/baja. |
| `--cc-danger` | `#FF4D35` | Solo errores y estados críticos (batería insuficiente, conexión fallida). |
| `--cc-ok` | `#FF8A3D` | Éxito/positivo dentro de la misma familia naranja para no romper la paleta. |

Neutros (negro, gris, hueso) no cuentan como acento. La paleta activa es negros + hueso + un acento naranja; el rojo solo aparece en error.

## Tipografía

- **Oxanium Variable** para wordmark, títulos de sección, cifras de instrumentos (velocidad, batería, autonomía) y etiquetas de estado. Tiene formas cuadradas de tablero digital/motorsport y buena legibilidad en números tabulares.
- **DM Sans Variable** para texto de interfaz, formularios, botones y párrafos. Legibilidad alta en tamaños chicos y mobile.
- Números tabulares en métricas (`font-variant-numeric: tabular-nums`). Sin tracking extremo ni mayúsculas decorativas: las etiquetas de instrumento son cortas y funcionales.

## Composición y navegación

La app es un shell con **header fijo arriba** y **navegación inferior en mobile**:

- **Header desktop:** marca ScooterMaps a la izquierda, pestañas de sección al centro (`Estado`, `Ruta`, `Autonomía`, `Atajos`, `Ajustes`) y pill de conexión del XT5 a la derecha (muestra “Conectar XT5” o “En vivo · 87 %” / “Demo · 87 %”; siempre lleva a `Estado`).
- **Header mobile:** marca compacta + pill de conexión; las secciones pasan a una barra inferior fija de 5 destinos con ícono y etiqueta, respetando `safe-area-inset-bottom` y con el contenido reservando su altura.
- **Estado (sección inicial):** el cockpit. Primero la conexión (vincular EROBOT, demo, estado de error o conexión activa). Luego el cluster principal: gauge de velocidad con modo y tope, anillo de batería con autonomía rápida, e ilustración lateral del XT5 que reacciona a luces, motor delantero y bloqueo. Debajo, tira de lecturas (voltaje, odómetro, límite, temperaturas), panel de estados del XT5 y gráfico de los últimos 2 minutos. Si no hay conexión, los instrumentos muestran placeholders honestos (`—`) y la acción principal es vincular el scooter o probar la demo.
- **Ruta:** el planificador existente (panel de 440 px + mapa oscuro a sangre en desktop; mapa arriba y panel abajo en mobile). Guardados y guardar recorrido siguen en modales. En resultados se mantiene el aviso de recálculo con batería real.
- **Autonomía:** la calculadora rápida sale del modal y pasa a ser una sección propia: resultado grande de autonomía, controles simples (1 o 2 motores, velocidad 10–50 km/h, batería en vivo o manual, distancia necesitada), consumo estimado, potencia de crucero, duración y topes por modo.
- **Atajos:** tabla de la botonera M y de freno + M en dos columnas, con el reinicio de fábrica (8 + freno) marcado en rojo y la aclaración de que la botonera no se maneja por Bluetooth.
- **Ajustes:** tres pestañas internas: `Preferencias` (peso, equipaje, salud de batería, clima), `Diagnóstico` (datos decodificados, bytes crudos, contadores de tramas, cambios recientes, registro y exportar CSV/captura) y `Ficha técnica` (especificaciones del XT5 + referencia legal). Lo técnico que antes estaba en el modal principal vive acá.
- **Qué se quita de la vista principal:** el modal de telemetría, la franja duplicada de estado, la píldora flotante sobre el mapa, el código de la trama 0x22 sin decodificar y los bytes crudos como filas principales. El estado se lee directo en el cockpit y el detalle técnico queda en Ajustes → Diagnóstico.

## Movimiento

Propósitos concretos, con transiciones de 160–420 ms:

- **Gauge de velocidad y anillo de batería:** el arco y el relleno transicionan suavemente cuando cambia la lectura para mostrar continuidad del valor, no teletransporte.
- **Cifras de instrumento:** cambio con un pop sutil de opacidad/escala (180 ms) para señalar que el valor se actualizó.
- **Modo y estados:** el chip de modo y los estados cambian de color con transición de 180–220 ms; el punto “En vivo” pulsa suavemente solo mientras hay conexión real o demo (marca un estado, no es decoración).
- **Ilustración del XT5:** el haz de luz aparece con transición cuando las luces están encendidas; el aro del motor delantero se enciende cuando la tracción dual está activa; el candado aparece cuando está bloqueado. Sin bucles infinitos decorativos.
- **Cambio de sección:** entrada breve de opacidad + desplazamiento vertical de 6 px (180 ms) para orientar el cambio de contexto.
- **Reduced motion:** todo se desactiva con `prefers-reduced-motion: reduce`.

## Razones en una línea

- Oscuro fijo: el XT5 es negro y la app es un tablero de vehículo.
- Naranja: color de seguridad del scooter; se usa para lo vivo/activo/primario.
- Oxanium: geometría de instrumento digital; DM Sans: lectura de interfaz.
- Header + bottom nav: navegación de consola en desktop y alcanzable con el pulgar en mobile.
- Estado como pantalla inicial: la idea del producto es ver primero el scooter.
- Diagnóstico dentro de Ajustes: saca ruido técnico de la operación diaria sin perder depuración.
- Mapa oscuro: integra el mapa al cockpit y mantiene el contraste de la ruta naranja.

## Evidencia y límites

- Especificaciones del XT5 de la ficha de Mixshop: doble motor 800 W, 48 V 15 Ah (720 Wh), 50 km/h, 45–50 km de autonomía declarada, 120 kg de carga, 11 pulgadas.
- El mapeo BLE fue confirmado en vivo con el scooter real: modo, luces, bloqueo, freno, motor delantero, millas, zero start, cruise, limitador y odómetro de `0x21` bytes 8–9 (42 km coincide con la pantalla). Quedan sin explicar el bit fijo `0x02` de Flags B, los bytes 14–15 de `0x21` (386,1) y el código de la trama `0x22` (siempre 1).
- El modelo físico es una estimación calibrada, no una medición de fábrica; la calculadora rápida asume llano, 20 °C y sin viento.
- La app usa Tandil como centro y ejemplo por defecto. En CABA la Ley 6164 (25 km/h, 500 W) se muestra solo como referencia; revisá la normativa vigente en tu municipio.
- Ruteo y elevación: BRouter sobre OpenStreetMap. Geocodificación: Photon. Matriz de paradas: OSRM. Clima: Open-Meteo. Mapa: OpenFreeMap estilo `dark`.
