#!/usr/bin/env node
// Arma el sitio público en dist-site/: páginas estáticas (ES/EN, descargas, docs),
// app web en /app y manifiesto de actualizaciones.
import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'dist-site');
rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });

cpSync(path.join(ROOT, 'site'), OUT, { recursive: true });
cpSync(path.join(ROOT, 'docs', 'app.html'), path.join(OUT, 'docs', 'app.html'));
if (existsSync(path.join(ROOT, 'docs', 'en', 'app.html'))) {
  cpSync(path.join(ROOT, 'docs', 'en', 'app.html'), path.join(OUT, 'docs', 'en', 'app.html'));
}
if (existsSync(path.join(ROOT, 'dist'))) {
  cpSync(path.join(ROOT, 'dist'), path.join(OUT, 'app'), { recursive: true });
}
if (existsSync(path.join(ROOT, 'LICENSE'))) {
  cpSync(path.join(ROOT, 'LICENSE'), path.join(OUT, 'LICENSE'));
}
// Verificación mínima: sin mapas embebidos en el bundle de la app.
if (existsSync(path.join(OUT, 'app', 'tiles')) || existsSync(path.join(OUT, 'app', 'offline')) || existsSync(path.join(OUT, 'packs'))) {
  throw new Error('El sitio o la app todavía contiene mapas/packs embebidos');
}
for (const file of ['analytics-config.js', 'analytics.js']) {
  if (!existsSync(path.join(OUT, file))) throw new Error(`Falta ${file} en el sitio`);
}
writeFileSync(path.join(OUT, '.nojekyll'), '');
console.log(`Sitio armado en ${OUT} (app en /app, docs en /docs/app.html y /docs/en/app.html)`);
