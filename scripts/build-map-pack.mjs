#!/usr/bin/env node
// Empaqueta los packs de mapas descargables por ciudad y genera el catálogo público.
// Uso: node scripts/build-map-pack.mjs [id ...]
// Entrada: packs/<id>/ (pack.json + graph.json + places.json + meta.json + tiles/...)
// Salida: site/packs/<id>.zip, site/packs/<id>/{graph,places,meta}.json,
//         site/packs/catalog.json y packs/catalog.json
// El APK NO embebe estos archivos: se descargan desde la app o la web.

import { createHash } from 'node:crypto';
import { mkdir, readFile, readdir, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateRawSync } from 'node:zlib';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PACKS_DIR = path.join(ROOT, 'packs');
const SITE_PACKS_DIR = path.join(ROOT, 'site', 'packs');

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/** Crea un ZIP estándar (deflate) sin dependencias externas. */
function createZip(entries) {
  const localParts = [];
  const centralParts = [];
  let offset = 0;
  for (const entry of entries) {
    const nameBuf = Buffer.from(entry.name.replace(/\\/g, '/'), 'utf8');
    const data = entry.data;
    const compressed = deflateRawSync(data, { level: 9 });
    const useDeflate = compressed.length < data.length;
    const body = useDeflate ? compressed : data;
    const method = useDeflate ? 8 : 0;
    const crc = crc32(data);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6); // UTF-8
    local.writeUInt16LE(method, 8);
    local.writeUInt16LE(0, 10);
    local.writeUInt16LE(0x21, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(body.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(nameBuf.length, 26);
    local.writeUInt16LE(0, 28);
    localParts.push(local, nameBuf, body);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0x0800, 8);
    central.writeUInt16LE(method, 10);
    central.writeUInt16LE(0, 12);
    central.writeUInt16LE(0x21, 14);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(body.length, 20);
    central.writeUInt32LE(data.length, 24);
    central.writeUInt16LE(nameBuf.length, 28);
    central.writeUInt16LE(0, 30);
    central.writeUInt16LE(0, 32);
    central.writeUInt16LE(0, 34);
    central.writeUInt16LE(0, 36);
    central.writeUInt32LE(0, 38);
    central.writeUInt32LE(offset, 42);
    centralParts.push(central, nameBuf);
    offset += local.length + nameBuf.length + body.length;
  }
  const centralSize = centralParts.reduce((sum, part) => sum + part.length, 0);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralSize, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);
  return Buffer.concat([...localParts, ...centralParts, eocd]);
}

async function walkFiles(dir, base = dir) {
  const out = [];
  const entries = await readdir(dir, { withFileTypes: true });
  entries.sort((a, b) => a.name.localeCompare(b.name));
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await walkFiles(full, base)));
    else out.push({ full, name: path.relative(base, full).replace(/\\/g, '/') });
  }
  return out;
}

async function buildPack(id) {
  const dir = path.join(PACKS_DIR, id);
  const packMetaPath = path.join(dir, 'pack.json');
  const defaultMeta = {
    id,
    name: id.charAt(0).toUpperCase() + id.slice(1),
    region: '',
    country: 'AR',
    version: 1,
    updatedAt: new Date().toISOString().slice(0, 10),
    attribution: '© OpenStreetMap contributors',
    notes: '',
  };
  let meta;
  try {
    meta = { ...defaultMeta, ...JSON.parse(await readFile(packMetaPath, 'utf8')) };
  } catch {
    meta = defaultMeta;
  }
  if (!meta.id) meta.id = id;
  meta.updatedAt = meta.updatedAt || defaultMeta.updatedAt;
  const metaPath = path.join(dir, 'meta.json');
  try {
    const graphMeta = JSON.parse(await readFile(metaPath, 'utf8'));
    if (graphMeta.bbox && !meta.bbox) meta.bbox = graphMeta.bbox;
  } catch {
    // opcional
  }
  const graphText = await readFile(path.join(dir, 'graph.json'), 'utf8');
  const graph = JSON.parse(graphText);
  if (!meta.bbox && graph.bbox) meta.bbox = graph.bbox;
  const placesText = await readFile(path.join(dir, 'places.json'), 'utf8');
  const places = JSON.parse(placesText);
  let tileCount = 0;
  let tileBytes = 0;
  const tilesDir = path.join(dir, 'tiles');
  try {
    const tileFiles = await walkFiles(tilesDir);
    tileCount = tileFiles.length;
    for (const f of tileFiles) tileBytes += (await stat(f.full)).size;
  } catch {
    // pack sin tiles (solo ruteo)
  }
  const catalogMeta = {
    id: meta.id,
    name: meta.name,
    region: meta.region,
    country: meta.country,
    bbox: meta.bbox,
    ...(meta.urbanBbox ? { urbanBbox: meta.urbanBbox } : {}),
    zooms: meta.zooms,
    version: meta.version ?? 1,
    updatedAt: meta.updatedAt,
    sizeBytes: 0,
    tileCount,
    graphNodes: graph.nodes?.length ?? 0,
    graphEdges: graph.edges?.length ?? 0,
    places: places.places?.length ?? 0,
    attribution: meta.attribution || graph.attribution || '© OpenStreetMap contributors',
    url: `packs/${meta.id}.zip`,
    routingUrl: `packs/${meta.id}/graph.json`,
    placesUrl: `packs/${meta.id}/places.json`,
    metaUrl: `packs/${meta.id}/meta.json`,
    notes: meta.notes || '',
  };

  await mkdir(path.join(SITE_PACKS_DIR, meta.id), { recursive: true });
  // Copias JSON sueltas para el ruteo en navegador y metadatos.
  await writeFile(path.join(SITE_PACKS_DIR, meta.id, 'graph.json'), graphText);
  await writeFile(path.join(SITE_PACKS_DIR, meta.id, 'places.json'), placesText);
  let graphMetaText;
  try {
    graphMetaText = await readFile(metaPath, 'utf8');
  } catch {
    graphMetaText = JSON.stringify(
      {
        version: 1,
        generatedAt: new Date().toISOString(),
        attribution: catalogMeta.attribution,
        bbox: meta.bbox,
        urbanBbox: meta.urbanBbox ?? null,
        zooms: { full: [11, 12, 13, 14, 15], urban: [16] },
        tileCount,
        tileBytes,
        graphNodes: catalogMeta.graphNodes,
        graphEdges: catalogMeta.graphEdges,
        places: catalogMeta.places,
      },
      null,
      2,
    );
  }
  await writeFile(path.join(SITE_PACKS_DIR, meta.id, 'meta.json'), graphMetaText);

  // ZIP del pack: pack.json + graph.json + places.json + meta.json + tiles/...
  const files = await walkFiles(dir);
  const entries = [];
  entries.push({ name: 'pack.json', data: Buffer.from(JSON.stringify({ ...catalogMeta, sizeBytes: undefined }, null, 2), 'utf8') });
  for (const f of files) {
    if (f.name === 'pack.json') continue;
    entries.push({ name: f.name, data: await readFile(f.full) });
  }
  const zip = createZip(entries);
  const zipPath = path.join(SITE_PACKS_DIR, `${meta.id}.zip`);
  await writeFile(zipPath, zip);
  catalogMeta.sizeBytes = zip.length;
  catalogMeta.sha256 = createHash('sha256').update(zip).digest('hex');
  catalogMeta.tileBytes = tileBytes;
  return catalogMeta;
}

const requested = process.argv.slice(2).filter((arg) => !arg.startsWith('--'));
let ids = requested;
if (ids.length === 0) {
  const entries = await readdir(PACKS_DIR, { withFileTypes: true });
  ids = [];
  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    try {
      await stat(path.join(PACKS_DIR, entry.name, 'graph.json'));
      ids.push(entry.name);
    } catch {
      // no es un pack
    }
  }
}
ids.sort();
await mkdir(SITE_PACKS_DIR, { recursive: true });
const packs = [];
for (const id of ids) {
  const meta = await buildPack(id);
  packs.push(meta);
  console.log(`Pack ${id}: ${(meta.sizeBytes / 1024 / 1024).toFixed(2)} MB · ${meta.tileCount} tiles · ${meta.graphNodes} nodos · ${meta.graphEdges} calles · ${meta.places} lugares`);
}
const catalog = {
  version: 1,
  updatedAt: new Date().toISOString().slice(0, 10),
  packs,
};
const catalogText = JSON.stringify(catalog, null, 2) + '\n';
await writeFile(path.join(SITE_PACKS_DIR, 'catalog.json'), catalogText);
await writeFile(path.join(PACKS_DIR, 'catalog.json'), catalogText);
console.log(`Catálogo: ${packs.length} pack(s) → site/packs/catalog.json y packs/catalog.json`);
