#!/usr/bin/env node
// Atajo compatible para regenerar el pack de ejemplo de Tandil.
// Equivale a:
//   node scripts/build-offline-pack.mjs --id tandil --name "Tandil y alrededores" \
//     --region "Buenos Aires, Argentina" --bbox -59.25,-37.4,-59.02,-37.25 \
//     --urban-bbox -59.19,-37.36,-59.075,-37.285
// Acepta los mismos flags (--skip-tiles, --skip-graph, --force-tiles, --bbox, ...).
// Datos © OpenStreetMap contributors (ODbL). Tiles © OpenStreetMap contributors.

import { runOfflinePackCli } from './build-offline-pack.mjs';

const TANDIL_DEFAULTS = {
  id: 'tandil',
  name: 'Tandil y alrededores',
  region: 'Buenos Aires, Argentina',
  country: 'AR',
  bbox: { minLon: -59.25, minLat: -37.4, maxLon: -59.02, maxLat: -37.25 },
  // Casco urbano de Tandil para zoom 16 (calles legibles al navegar).
  urbanBbox: { minLon: -59.19, minLat: -37.36, maxLon: -59.075, maxLat: -37.285 },
  fullZooms: [11, 12, 13, 14, 15],
  urbanZooms: [16],
};

runOfflinePackCli(process.argv.slice(2), TANDIL_DEFAULTS).catch((error) => {
  console.error(error);
  process.exit(1);
});
