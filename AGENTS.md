# Reglas del proyecto XT5 Control

## Mantener todo actualizado, en español e inglés

Siempre que se cambie una función, el posicionamiento del producto, una captura o el sitio:

1. Mantener sincronizados en **español e inglés**:
   - `README.md` y `README.en.md`
   - `CHANGELOG.md`, `scripts/site-changelog.mjs` y `src/lib/releases.ts`
   - `scripts/site-content-es.mjs`, `scripts/site-content-en.mjs`, `scripts/site-docs-es.mjs`, `scripts/site-docs-en.mjs` y `scripts/generate-site.mjs`
   - la documentación (`/docs/app.html` y `/docs/en/app.html`) y el sitio estático (`npm run site`).
2. Las capturas de la web en español deben mostrar la interfaz en español (`site/capturas/es/`) y las de la web en inglés la interfaz en inglés (`site/capturas/en/`). Las mismas versiones se copian a `docs/capturas/es|en/` para los README. Verificar visualmente que cada captura muestre la pantalla que anuncia su texto (sin modales ajenos, mapas cargados, sin recortes).
3. En cada release nueva actualizar versión/hashes en `scripts/site-shell.mjs` (`VERSION`, `VERSION_CODE`, `APK_SIZE`, `APK_SHA`), `package.json`, `package-lock.json`, `android/app/build.gradle`, `APP_VERSION`, `CHANGELOG.md`, `scripts/site-changelog.mjs`, `src/lib/releases.ts`, `scripts/generate-site.mjs` (`notes`/`notesEn`) y regenerar `npm run site`. Publicar la release en GitHub con el APK.
4. Posicionamiento vigente: la app principal es el **APK Android**, que además crea el servidor local para usar la interfaz en la PC (**Modo PC** en el navegador, pantalla grande). La app de escritorio `.exe` quedó descartada y no se promociona en la web, descargas, README ni documentación. La versión web `/app/` y el panel PWA existen como alternativas web limitadas; los enlaces a app web y panel deben abrirse en pestaña nueva (`target="_blank" rel="noopener"`).
5. La web debe verse profesional: sin lightbox de capturas al hacer clic; las capturas se muestran completas dentro de tarjetas limpias, con diseño responsive.
6. Al cerrar: `npm test`, `npx tsc -b`, `npm run build`, `npm run site`; si se toca Android o `pc_mode.html`, `npx cap sync android` y `gradlew.bat testDebugUnitTest assembleDebug` (con `ANDROID_HOME` y JDK 21). En PowerShell usar `npm.cmd`/`npx.cmd`. Actualizar `HANDOFF.md`/`NEXT_SESSION.md` y hacer commit + push a `main`.
