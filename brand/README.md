# Logo e icono de XT5 Control

## Concepto

Un monopatín eléctrico lateral, simple y reconocible a 32 px: dos ruedas todoterreno de 11 pulgadas, plataforma con la batería en naranja y manillar con puño naranja. Se lee como scooter y como batería al mismo tiempo, sin depender de texto ni de una marca ajena.

- **Forma:** trazos gruesos con extremos redondeados, dentro de un cuadrado oscuro con esquinas amplias. El dibujo ocupa el 70 % del ancho útil para sobrevivir a máscaras circulares y cuadradas de Android.
- **Colores:** fondo `#0B0C0E`, trazo claro `#F4EFE6`, acento naranja `#FF6A1A`, borde sutil `#2B303A`. Sin degradados ni sombras.
- **Tipografía de marca:** Oxanium para títulos y cifras (tablero), DM Sans para textos (web y app).
- **Usos:** icono de app (Android adaptativo, PWA y favicon), marca del header en app y sitio, pie del panel de PC y documentos.

## Archivos

| Archivo | Uso |
|---|---|
| `logo.svg` | Icono completo sobre cuadrado oscuro (512×512). |
| `logo-mark.svg` | Solo el monopatín, transparente, para fondos oscuros. |
| `logo-foreground.svg` | Capa frontal para icono adaptativo de Android (glifo centrado al 62 % para la zona segura). |
| `logo-round.svg` | Variante circular para lanzadores antiguos o avatares. |

Los PNG derivados viven en `site/assets/` (favicon y PWA), `public/` (app web) y `android/app/src/main/res/mipmap-*` (lanzador Android).

## Reglas rápidas

- Área libre mínima alrededor del icono: 12 % del lado.
- No cambiar los colores, no agregar texto dentro del icono y no deformar el dibujo.
- Por debajo de 24 px usar la versión simplificada de `favicon.svg` (sin círculos internos de los ejes).
