# ScooterMaps · Dirección de diseño

## Identidad

Planificador de recorridos para un Vortex XT5. La app tiene que sentirse como un instrumento de navegación de papel y tinta: precisa, cálida y un poco técnica, no como un dashboard genérico.

- **Nombre:** ScooterMaps, con el descriptor "Planificador para Vortex XT5".
- **Promesa funcional:** tiempo y batería calculados con la física del monopatín, no con tiempos de auto o bici.
- **Voz:** español rioplatense, directa, sin vueltas ni grandilocuencia.
- **Dial:** ENERGY 2 / RHYTHM 2 / MOTION 2. La interfaz es calmada; el movimiento se reserva para el cálculo, el cambio de ruta y el ajuste del mapa.

## Paleta

| Token | Valor | Uso y motivo |
|---|---|---|
| `--paper` | `#F3F0E7` | Fondo del panel. Papel cálido para separarse del mapa gris frío. |
| `--panel` | `#FAF8F2` | Superficie de tarjetas y campos. |
| `--ink` | `#14170F` | Texto, bordes fuertes, botón primario y trazado base. |
| `--muted` | `#5D6457` | Texto secundario con contraste AA. |
| `--line` | `#D9D4C6` | Separadores y bordes de reposo. |
| `--lime` | `#C9F24A` | Acento único: CTA principal, ruta seleccionada y estados positivos de batería. |
| `--teal` | `#0E6F63` | Dato de batería y tramos rápidos. |
| `--amber` | `#8A4F0C` (texto) / `#E07A3F` (gráfico) | Advertencia y tramos lentos. |
| `--coral` | `#B23A24` | Error y batería insuficiente. |
| `--sage` | `#DDE3D2` | Relleno del perfil de elevación y bloques informativos. |

El lima no se usa como texto pequeño sobre papel por contraste. Vive sobre tinta o como trazo grueso con contorno.

## Tipografía

- **Bricolage Grotesque Variable** para títulos, cifras grandes y wordmark. Tiene carácter editorial y un dejo técnico sin sonar a fuente de terminal.
- **DM Sans Variable** para texto de interfaz, botones, etiquetas y campos. Legibilidad alta en tamaños chicos y en mobile.
- Números tabulares en métricas (`font-variant-numeric: tabular-nums`).

## Composición

- **Desktop:** panel de 440 px a la izquierda, mapa a sangre a la derecha. El panel es una hoja de instrumento: formulario arriba, resultados en el mismo lugar tras calcular.
- **Mobile:** mapa arriba (42dvh) y panel abajo con scroll propio. El footer queda dentro del panel, visible y sin taparlo.
- **Un foco por pantalla:** en planificación, el CTA "Calcular mi recorrido"; en resultados, el tiempo total y la batería de llegada.
- **Tarjetas solo donde hay una decisión:** opciones de ruta, alertas y viajes guardados. El resto se separa con espacio y líneas.

## Iconos y controles

- Set propio de SVG de trazo grueso (2 px), relevante para el dominio: ruta, ciclovía, calle, batería, reloj, desnivel, pin, capas.
- Radios: 14 px en tarjetas, 10 px en campos y botones, 999 px solo en chips de estado y marcadores.
- Sombras solo en elementos flotantes sobre el mapa (controles, leyenda, toast) y en modales.
- Todos los objetivos táctiles miden al menos 44 px en mobile.

## Movimiento

- Transiciones de 160 a 220 ms para hover, foco y tabs.
- El mapa hace `fitBounds` al calcular y al cambiar de ruta.
- El botón de cálculo muestra un indicador de progreso con texto claro.
- Se respeta `prefers-reduced-motion`.

## Telemetría en vivo

- **Entrada**: píldora flotante sobre el mapa: arriba a la izquierda en desktop y abajo a la izquierda en mobile. En reposo dice "Telemetría" con punto neutro; conectada muestra punto teal pulsante, "En vivo" (o "Demo") y la batería actual en chip tinta/lima. En selección de punto en el mapa se oculta.
- **Franja de estado**: con conexión activa (real o demo), arriba del planificador y debajo del topbar aparece una franja de 50 a 54 px con badge "En vivo"/"Demo", batería, velocidad, voltaje y modo, más un chevron que indica que abre la telemetría. Fondo superficie con borde inferior, valores en Bricolage tabular, punto teal en vivo y ámbar en demo; toda la franja es un solo objetivo táctil.
- **Modal**: hoja ancha de 720 px en desktop y bottom sheet en mobile. Usa el mismo papel y tinta que el resto: tarjetas de 14 px, cifras en Bricolage con números tabulares, teal para batería, ámbar para velocidad y lima solo en la acción primaria. La paleta oscura de la app de telemetría original no se traslada. El estado del scooter va primero en tarjetas (batería, velocidad, voltaje, odómetro, modo, límite, temperaturas, estado) y debajo una grilla compacta de estados decodificados (luces, bloqueo, freno, motor delantero, control de crucero, zero start, unidades, limitador) con valores en teal cuando están activos y ámbar para advertencias como bloqueado o freno apretado.
- **Datos verificados en vivo**: el mapeo de bytes del XT5 está documentado en el README y en las notas del diagnóstico. El modo se lee del byte 10 de la trama 0x20, el odómetro de los bytes 8-9 de 0x21 (42 km coincidió con la pantalla) y la app muestra el estado real de cada función en español; los números usan coma decimal (es-AR).
- **Diagnóstico en vivo**: tarjetas por trama (0x20, 0x21, 0x22) con contador de recepción, hora de la última y chips de bytes indexados. Los bytes cambiados respecto de la trama anterior se resaltan con borde tinta y fondo lima, mostrando el valor anterior; si una trama lleva más de 10 s sin actualizarse, la tarjeta pasa a fondo ámbar suave y aparece un aviso. Debajo va “Cambios recientes” en monoespaciada y el botón “Exportar captura”.
- **Autonomía**: los controles son opciones de radio de 2 columnas para 1 o 2 motores (reutilizan el patrón visual de las opciones de ritmo), slider de velocidad con salida numérica, batería en vivo o campo manual, y distancia objetivo. El resultado derivado (consumo, potencia, duración) va en texto secundario; si el motor limita la velocidad aparece una nota ámbar suave con el valor sostenible.
- **Batería real**: la fila "En vivo: 87 %" en "Tu XT5" y el aviso "Recalcular con batería real" en resultados usan una sola lectura reciente (menos de 20 s) y nunca pisan el valor sin una acción explícita del usuario.
- **Movimiento**: el punto en vivo pulsa suave; al conectar, el punto ámbar parpadea. Todo se desactiva con `prefers-reduced-motion`.
- **Estados**: sin conectar, conectando, conectado, demo, error y navegador sin Web Bluetooth se explican con texto, no solo con color. La demo es una acción visible para probar sin el monopatín.

## Evidencia y límites

- Las especificaciones del XT5 salen de la ficha de Mixshop (doble motor 800 W, 48 V 15 Ah, 50 km/h, 45 a 50 km de autonomía, 120 kg de carga, 11 pulgadas).
- El modelo físico es una estimación calibrada, no una medición de fábrica. La app lo dice en Ajustes.
- Ruteo y elevación: BRouter sobre OpenStreetMap. Geocodificación: Photon. Matriz de paradas: OSRM. Clima: Open-Meteo. Mapa: OpenFreeMap.
- El mapa arranca centrado en Tandil y el ejemplo usa lugares de Tandil. En CABA, Ley 6164: máximo 25 km/h y 500 W para monopatines eléctricos; se muestra solo como referencia, sin bloquear el cálculo, y se invita a revisar la normativa del municipio.
