# Logo e icono de XT5 Control

## Concepto

Un monopatín eléctrico lateral simple y reconocible a 24–32 px, acompañado por un arco de velocímetro naranja con dos marcas y un pin de ubicación. Resume las tres ideas de la app: monopatín, tablero/telemetría y ubicación/navegación. Se lee sin depender de texto ni de una marca ajena.

- **Forma:** trazos gruesos con extremos redondeados, dentro de un cuadrado oscuro con esquinas amplias. El dibujo principal queda dentro de la zona segura del icono adaptativo de Android.
- **Colores:** fondo `#0B0C0E`, trazo claro `#F4EFE6`, acento naranja `#FF6A1A`, borde sutil `#2B303A`. Sin degradados ni sombras.
- **Tipografía de marca:** Oxanium para títulos y cifras (tablero), DM Sans para textos (web y app).
- **Usos:** icono de app (Android adaptativo, PWA y favicon), marca del header en app y sitio, pie del panel de PC y documentos.

## Archivos

| Archivo | Uso |
|---|---|
| `logo.svg` | Icono completo sobre cuadrado oscuro (512×512). |
| `logo-mark.svg` | Solo el monopatín + velocímetro + pin, transparente, para fondos oscuros. |
| `logo-foreground.svg` | Capa frontal para icono adaptativo de Android (glifo centrado al 80 % para la zona segura). |
| `logo-round.svg` | Variante circular para lanzadores antiguos o avatares. |
| `emblema.png` | Emblema completo de marca con wordmark “XT5 CONTROL” (ilustración, 1254×1254), para sitio, README, redes y piezas grandes. No usar como ícono chico de lanzador. |

Los PNG derivados viven en `site/assets/` (favicon y PWA), `public/` (app web), `site/assets/icon-*.png` y `android/app/src/main/res/mipmap-*` (lanzador Android). La pantalla de inicio (`res/drawable/splash_screen.xml`) usa el **emblema** centrado sobre fondo oscuro con degradado sutil, con copias WebP por densidad en `res/drawable-*/splash_emblem.webp` (esquinas redondeadas, sin estiramiento).

## Reglas rápidas

- Área libre mínima alrededor del icono: 12 % del lado.
- No cambiar los colores, no agregar texto dentro del icono y no deformar el dibujo.
- Para tamaños menores a 24 px usar el favicon simplificado (`site/assets/favicon.svg`).
- El emblema completo con el wordmark “XT5 CONTROL” (ilustración de marca) se usa en piezas grandes (sitio, README, presentaciones), no como icono de lanzador.
