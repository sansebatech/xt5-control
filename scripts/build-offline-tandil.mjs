#!/usr/bin/env node
// Construye el pack offline de Tandil:
//   - packs/tandil/tiles/{z}/{x}/{y}.png  (tiles raster OSM, z11-z15 bbox + z16 casco urbano)
//   - packs/tandil/graph.json  (grafo vial compacto para ruteo A*)
//   - packs/tandil/places.json (índice de calles y lugares para búsqueda offline)
//   - packs/tandil/meta.json   (metadatos de cobertura y tamaños)
// Después correr `node scripts/build-map-pack.mjs` para generar site/packs/tandil.zip y el catálogo.
// El pack NO se embebe en el APK: se descarga desde la app (Ajustes → Mapas offline).
//
// Uso:
//   node scripts/build-offline-tandil.mjs
//   node scripts/build-offline-tandil.mjs --skip-tiles
//   node scripts/build-offline-tandil.mjs --skip-graph
//   node scripts/build-offline-tandil.mjs --force-tiles
//
// Datos © OpenStreetMap contributors (ODbL). Tiles © OpenStreetMap contributors.
// Script reproducible con User-Agent identificatorio, reintentos y rate limit.

import { mkdir, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TILES_DIR = path.join(ROOT, 'packs', 'tandil', 'tiles');
const OFFLINE_DIR = path.join(ROOT, 'packs', 'tandil');

const BBOX = { minLon: -59.25, minLat: -37.4, maxLon: -59.02, maxLat: -37.25 };
// Casco urbano de Tandil para zoom 16 (calles legibles al navegar).
const URBAN_BBOX = { minLon: -59.19, minLat: -37.36, maxLon: -59.075, maxLat: -37.285 };
const FULL_ZOOMS = [11, 12, 13, 14, 15];
const URBAN_ZOOMS = [16];
const TILE_BUDGET_BYTES = 30 * 1024 * 1024;

const USER_AGENT = 'XT5Control-OfflinePack/1.0 (Tandil offline maps; https://ar.sansebatech.com)';
const ATTRIBUTION = '© OpenStreetMap contributors';

const OVERPASS_ENDPOINTS = [
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
  'https://lz4.overpass-api.de/api/interpreter',
  'https://overpass-api.de/api/interpreter',
];

const args = new Set(process.argv.slice(2));
const SKIP_TILES = args.has('--skip-tiles');
const SKIP_GRAPH = args.has('--skip-graph');
const FORCE_TILES = args.has('--force-tiles');

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function round(n, digits = 6) {
  const p = 10 ** digits;
  return Math.round(n * p) / p;
}

function haversineM(lon1, lat1, lon2, lat2) {
  const R = 6371000;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

// ---------------------------------------------------------------- Overpass

async function overpass(query) {
  let lastError = null;
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const endpoint = OVERPASS_ENDPOINTS[attempt % OVERPASS_ENDPOINTS.length];
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 240000);
    try {
      process.stdout.write(`  Overpass ${endpoint} (intento ${attempt + 1})... `);
      const started = Date.now();
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'User-Agent': USER_AGENT,
          'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
          Accept: 'application/json',
        },
        body: new URLSearchParams({ data: query }).toString(),
        signal: controller.signal,
      });
      const text = await response.text();
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${text.slice(0, 120).replace(/\s+/g, ' ')}`);
      }
      let data;
      try {
        data = JSON.parse(text);
      } catch {
        throw new Error(`respuesta no JSON: ${text.slice(0, 120).replace(/\s+/g, ' ')}`);
      }
      if (!Array.isArray(data.elements)) throw new Error('respuesta sin elements');
      console.log(`OK (${data.elements.length} elementos, ${((Date.now() - started) / 1000).toFixed(1)} s)`);
      return data;
    } catch (error) {
      lastError = error;
      console.log(`falló: ${error instanceof Error ? error.message : String(error)}`);
      await sleep(1500 * (attempt + 1));
    } finally {
      clearTimeout(timer);
    }
  }
  throw new Error(`Overpass no respondió: ${lastError instanceof Error ? lastError.message : String(lastError)}`);
}

// ---------------------------------------------------------------- Grafo

const ALLOWED_HIGHWAYS = new Set([
  'cycleway',
  'residential',
  'living_street',
  'tertiary',
  'tertiary_link',
  'secondary',
  'secondary_link',
  'primary',
  'primary_link',
  'service',
  'unclassified',
  'road',
  'track',
  'path',
  'footway',
  'pedestrian',
]);
const EXCLUDED_HIGHWAYS = new Set([
  'motorway',
  'motorway_link',
  'trunk',
  'trunk_link',
  'steps',
  'construction',
  'proposed',
  'raceway',
  'bus_guideway',
  'corridor',
  'elevator',
  'platform',
  'escape',
]);
const BIKE_LANE_VALUES = new Set(['lane', 'track', 'shared_lane', 'opposite_lane', 'opposite_track']);

function wayAllowed(tags) {
  const highway = String(tags.highway || '').toLowerCase();
  if (!highway || EXCLUDED_HIGHWAYS.has(highway) || !ALLOWED_HIGHWAYS.has(highway)) return false;
  const access = String(tags.access || '').toLowerCase();
  if (access === 'no' || access === 'private') return false;
  const vehicle = String(tags.vehicle || '').toLowerCase();
  if (vehicle === 'no') return false;
  if (tags.area === 'yes' && highway !== 'pedestrian') return false;
  // Los caminos de tierra muy rotos o privados quedan fuera; track y path siguen con penalidad.
  if (tags.ford === 'yes') return false;
  return true;
}

function wayBikeLane(tags) {
  for (const key of ['cycleway', 'cycleway:left', 'cycleway:right', 'cycleway:both']) {
    if (BIKE_LANE_VALUES.has(String(tags[key] || '').toLowerCase())) return true;
  }
  return false;
}

function wayOneway(tags, highway) {
  const raw = String(tags.oneway || '').toLowerCase();
  if (['yes', 'true', '1'].includes(raw)) return 1;
  if (['-1', 'reverse'].includes(raw)) return -1;
  if (raw === 'no' || raw === 'false' || raw === '0') return 0;
  if (tags.junction === 'roundabout' || highway === 'motorway' || highway === 'motorway_link') return 1;
  return 0;
}

function buildGraph(osm) {
  const nodes = new Map();
  const ways = [];
  for (const el of osm.elements) {
    if (el.type === 'node' && typeof el.lat === 'number' && typeof el.lon === 'number') {
      nodes.set(el.id, { lat: el.lat, lon: el.lon });
    } else if (el.type === 'way' && Array.isArray(el.nodes) && el.tags && wayAllowed(el.tags)) {
      if (el.nodes.length >= 2) ways.push(el);
    }
  }

  // Un nodo interno de un way aparece 1 vez; uno compartido por 2 ways aparece 2 veces.
  // Un nodo repetido dentro del mismo way también se marca como ruptura (99).
  const refCount = new Map();
  for (const way of ways) {
    const localCount = new Map();
    for (const nodeId of way.nodes) {
      localCount.set(nodeId, (localCount.get(nodeId) || 0) + 1);
      refCount.set(nodeId, (refCount.get(nodeId) || 0) + 1);
    }
    for (const [nodeId, count] of localCount) {
      if (count > 1) refCount.set(nodeId, 99);
    }
  }
  const isBreak = (nodeId) => (refCount.get(nodeId) || 0) > 1;

  const nodeIndex = new Map();
  const outNodes = [];
  const getIndex = (nodeId) => {
    let idx = nodeIndex.get(nodeId);
    if (idx !== undefined) return idx;
    const coord = nodes.get(nodeId);
    if (!coord) return -1;
    idx = outNodes.length;
    outNodes.push([idx, round(coord.lat, 6), round(coord.lon, 6)]);
    nodeIndex.set(nodeId, idx);
    return idx;
  };

  const roadDict = [];
  const roadIdx = new Map();
  const nameDict = [''];
  const nameIdx = new Map([['', 0]]);
  const surfaceDict = [''];
  const surfaceIdx = new Map([['', 0]]);
  const intern = (dict, map, value) => {
    if (!map.has(value)) {
      map.set(value, dict.length);
      dict.push(value);
    }
    return map.get(value);
  };

  const edges = [];
  const streetCandidates = new Map(); // nombre normalizado -> { name, length, midpoint }

  for (const way of ways) {
    const tags = way.tags || {};
    const highway = String(tags.highway || '').toLowerCase();
    const name = String(tags.name || '').trim();
    const surface = String(tags.surface || '').trim().toLowerCase();
    const oneway = wayOneway(tags, highway);
    const bike = wayBikeLane(tags) ? 1 : 0;
    const rIdx = intern(roadDict, roadIdx, highway);
    const nIdx = intern(nameDict, nameIdx, name);
    const sIdx = intern(surfaceDict, surfaceIdx, surface);

    const seq = way.nodes;
    let segStart = 0;
    const lastPos = seq.length - 1;
    for (let i = 1; i <= lastPos; i += 1) {
      const nodeId = seq[i];
      const isEnd = i === lastPos;
      if (!isEnd && !isBreak(nodeId)) continue;
      const aOsm = seq[segStart];
      const bOsm = nodeId;
      if (aOsm === bOsm) {
        segStart = i;
        continue;
      }
      const coords = [];
      let complete = true;
      for (let k = segStart; k <= i; k += 1) {
        const c = nodes.get(seq[k]);
        if (!c) {
          complete = false;
          break;
        }
        coords.push([round(c.lon, 6), round(c.lat, 6)]);
      }
      if (complete && coords.length >= 2) {
        let dist = 0;
        for (let k = 1; k < coords.length; k += 1) {
          dist += haversineM(coords[k - 1][0], coords[k - 1][1], coords[k][0], coords[k][1]);
        }
        if (dist >= 0.8) {
          const a = getIndex(aOsm);
          const b = getIndex(bOsm);
          if (a >= 0 && b >= 0 && a !== b) {
            // Geometría intermedia aplanada [lon,lat,...] sin repetir extremos.
            const inner = [];
            for (let k = 1; k < coords.length - 1; k += 1) inner.push(coords[k][0], coords[k][1]);
            edges.push([a, b, Math.round(dist * 10) / 10, rIdx, nIdx, sIdx, oneway, bike, inner]);
            if (name && name.length >= 3) {
              const key = name
                .normalize('NFD')
                .replace(/[\u0300-\u036f]/g, '')
                .toLowerCase();
              const mid = coords[Math.floor(coords.length / 2)];
              const prev = streetCandidates.get(key);
              if (!prev || dist > prev.length) {
                streetCandidates.set(key, { name, length: dist, midpoint: mid });
              }
            }
          }
        }
      }
      segStart = i;
    }
  }

  return {
    graph: {
      version: 1,
      generatedAt: new Date().toISOString(),
      attribution: ATTRIBUTION,
      source: 'OpenStreetMap vía Overpass API',
      bbox: BBOX,
      format:
        'nodes=[[id,lat,lon]]; edges=[[a,b,distM,roadIdx,nameIdx,surfaceIdx,oneway(-1|0|1),bikeLane,intermediateCoordsFlat]]; a/b son índices de nodes',
      roads: roadDict,
      names: nameDict,
      surfaces: surfaceDict,
      nodes: outNodes,
      edges,
    },
    streetCandidates,
    nodeCount: nodes.size,
    wayCount: ways.length,
  };
}

// ---------------------------------------------------------------- Lugares

async function fetchPois() {
  const bbox = `${BBOX.minLat},${BBOX.minLon},${BBOX.maxLat},${BBOX.maxLon}`;
  const query = `[out:json][timeout:180];
(
  node["place"](${bbox});
  node["tourism"~"attraction|museum|viewpoint|information|hotel|guest_house|camp_site|picnic_site|zoo" ](${bbox});
  node["leisure"~"park|garden|playground|sports_centre|stadium|pitch|fitness_station"](${bbox});
  node["amenity"~"university|college|school|hospital|bus_station|townhall|police|fire_station|library|theatre|cinema|marketplace|fuel|pharmacy|bank|post_office|community_centre|place_of_worship"](${bbox});
  node["shop"~"supermarket|mall|department_store|convenience|bakery|butcher|hardware|bicycle|car_repair|electronics"](${bbox});
  node["railway"~"station|halt"](${bbox});
  node["historic"](${bbox});
  way["place"~"square|neighbourhood|suburb|quarter"](${bbox});
  way["leisure"~"park|garden|stadium|sports_centre"](${bbox});
  way["natural"~"water"](${bbox});
  way["amenity"~"university|college|hospital|school|marketplace"](${bbox});
  way["tourism"~"attraction|museum|zoo|theme_park"](${bbox});
  way["historic"](${bbox});
);
out center tags;`;
  return overpass(query);
}

function buildPlaces(streetCandidates, poiData) {
  const entries = [];
  for (const street of streetCandidates.values()) {
    entries.push({
      name: street.name,
      kind: 'street',
      lon: round(street.midpoint[0], 6),
      lat: round(street.midpoint[1], 6),
    });
  }

  const poiNameCount = new Map();
  const rawPois = [];
  for (const el of poiData.elements) {
    const tags = el.tags || {};
    const name = String(tags.name || '').trim();
    if (!name) continue;
    let lon;
    let lat;
    if (el.type === 'node' && typeof el.lon === 'number' && typeof el.lat === 'number') {
      lon = el.lon;
      lat = el.lat;
    } else if (el.type === 'way' && el.center && typeof el.center.lon === 'number' && typeof el.center.lat === 'number') {
      lon = el.center.lon;
      lat = el.center.lat;
    } else {
      continue;
    }
    const kind =
      tags.place ||
      tags.tourism ||
      tags.leisure ||
      tags.amenity ||
      tags.shop ||
      tags.railway ||
      tags.historic ||
      tags.natural ||
      'lugar';
    rawPois.push({ name, kind, lon: round(lon, 6), lat: round(lat, 6) });
    poiNameCount.set(name, (poiNameCount.get(name) || 0) + 1);
  }

  const seenPoi = new Set();
  for (const poi of rawPois) {
    // Descartamos nombres genéricos duplicados (varias escuelas "Escuela N°..." no aportan búsqueda).
    const key = `${poi.name.toLowerCase()}|${poi.kind}`;
    if (seenPoi.has(key)) continue;
    if (poiNameCount.get(poi.name) > 3 && !/plaza|parque|lago|unicen|terminal|hospital|club|estadio/i.test(poi.name)) continue;
    seenPoi.add(key);
    entries.push(poi);
  }

  entries.sort((a, b) => a.name.localeCompare(b.name, 'es'));
  return {
    version: 1,
    generatedAt: new Date().toISOString(),
    attribution: ATTRIBUTION,
    bbox: BBOX,
    format: 'places=[name,kind,lon,lat]',
    places: entries.map((e) => [e.name, e.kind, e.lon, e.lat]),
  };
}

// ---------------------------------------------------------------- Tiles

function lon2tileX(lon, z) {
  return Math.floor(((lon + 180) / 360) * 2 ** z);
}
function lat2tileY(lat, z) {
  const rad = (lat * Math.PI) / 180;
  return Math.floor(((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * 2 ** z);
}

function tileJobs() {
  const jobs = [];
  for (const z of FULL_ZOOMS) {
    const x0 = lon2tileX(BBOX.minLon, z);
    const x1 = lon2tileX(BBOX.maxLon, z);
    const y0 = lat2tileY(BBOX.maxLat, z);
    const y1 = lat2tileY(BBOX.minLat, z);
    for (let x = x0; x <= x1; x += 1) {
      for (let y = y0; y <= y1; y += 1) jobs.push({ z, x, y });
    }
  }
  for (const z of URBAN_ZOOMS) {
    const x0 = lon2tileX(URBAN_BBOX.minLon, z);
    const x1 = lon2tileX(URBAN_BBOX.maxLon, z);
    const y0 = lat2tileY(URBAN_BBOX.maxLat, z);
    const y1 = lat2tileY(URBAN_BBOX.minLat, z);
    for (let x = x0; x <= x1; x += 1) {
      for (let y = y0; y <= y1; y += 1) jobs.push({ z, x, y });
    }
  }
  return jobs;
}

function isPng(buf) {
  return buf.length > 8 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
}

async function exists(file) {
  try {
    const s = await stat(file);
    return s.isFile() && s.size > 0;
  } catch {
    return false;
  }
}

async function downloadTile(job) {
  const dir = path.join(TILES_DIR, String(job.z), String(job.x));
  const file = path.join(dir, `${job.y}.png`);
  if (!FORCE_TILES && (await exists(file))) return { skipped: true, bytes: 0 };
  await mkdir(dir, { recursive: true });
  let lastError = null;
  for (let attempt = 0; attempt < 4; attempt += 1) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 30000);
      const started = Date.now();
      const response = await fetch(`https://tile.openstreetmap.de/${job.z}/${job.x}/${job.y}.png`, {
        headers: { 'User-Agent': USER_AGENT, Accept: 'image/png,image/*;q=0.8' },
        signal: controller.signal,
      });
      clearTimeout(timer);
      if (response.status === 429 || response.status === 503) {
        const retryAfter = Number(response.headers.get('retry-after') || 0);
        await sleep(Math.max(1500, Math.min(15000, retryAfter * 1000 || 2000 * (attempt + 1))));
        lastError = new Error(`HTTP ${response.status}`);
        continue;
      }
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const buf = Buffer.from(await response.arrayBuffer());
      if (!isPng(buf)) throw new Error('respuesta no PNG');
      await writeFile(file, buf);
      // Rate limit razonable: ~4 req/s por worker como máximo.
      const elapsed = Date.now() - started;
      if (elapsed < 220) await sleep(220 - elapsed);
      return { skipped: false, bytes: buf.length };
    } catch (error) {
      lastError = error;
      await sleep(600 * (attempt + 1));
    }
  }
  throw new Error(`No se pudo descargar tile ${job.z}/${job.x}/${job.y}: ${lastError?.message || lastError}`);
}

async function dirSizeBytes(dir) {
  let total = 0;
  let files = 0;
  try {
    const level1 = await readdir(dir, { withFileTypes: true });
    for (const a of level1) {
      if (!a.isDirectory()) continue;
      const level2 = await readdir(path.join(dir, a.name), { withFileTypes: true });
      for (const b of level2) {
        if (!b.isDirectory()) continue;
        const level3 = await readdir(path.join(dir, a.name, b.name));
        for (const f of level3) {
          const st = await stat(path.join(dir, a.name, b.name, f));
          total += st.size;
          files += 1;
        }
      }
    }
  } catch {
    return { total: 0, files: 0 };
  }
  return { total, files };
}

async function removeZoom(z) {
  await rm(path.join(TILES_DIR, String(z)), { recursive: true, force: true });
}

async function buildTiles() {
  console.log('Tiles OSM de Tandil...');
  const jobs = tileJobs();
  console.log(`  ${jobs.length} tiles a verificar (z${FULL_ZOOMS.join('/')} bbox + z${URBAN_ZOOMS.join('/')} casco urbano)`);
  let done = 0;
  let downloaded = 0;
  let bytes = 0;
  let skipMode = false;
  const workers = Array.from({ length: 2 }, async () => {
    while (!skipMode) {
      const index = done;
      done += 1;
      if (index >= jobs.length) break;
      try {
        const res = await downloadTile(jobs[index]);
        if (!res.skipped) {
          downloaded += 1;
          bytes += res.bytes;
        }
      } catch (error) {
        console.error(`\n  ${error.message}`);
      }
      if (index + 1 < jobs.length && (index + 1) % 50 === 0) {
        console.log(`  ${index + 1}/${jobs.length} (${downloaded} nuevas)`);
      }
    }
  });
  await Promise.all(workers);
  await sleep(50);

  let size = await dirSizeBytes(TILES_DIR);
  console.log(`  Tiles: ${size.files} archivos, ${(size.total / 1024 / 1024).toFixed(2)} MB (${downloaded} descargados en esta corrida)`);
  if (size.total > TILE_BUDGET_BYTES) {
    console.log('  Supera el presupuesto de 30 MB: se quita zoom 16 del casco urbano.');
    await removeZoom(16);
    size = await dirSizeBytes(TILES_DIR);
    if (size.total > TILE_BUDGET_BYTES) {
      console.log('  Aún supera 30 MB: se quitan zooms 15 y 16 y se conserva z11-z14.');
      await removeZoom(15);
      size = await dirSizeBytes(TILES_DIR);
    }
    console.log(`  Tiles finales: ${size.files} archivos, ${(size.total / 1024 / 1024).toFixed(2)} MB`);
  }
  return size;
}

// ---------------------------------------------------------------- Main

async function main() {
  await mkdir(OFFLINE_DIR, { recursive: true });

  let tileStats = { files: 0, total: 0 };
  if (!SKIP_TILES) {
    tileStats = await buildTiles();
  } else {
    tileStats = await dirSizeBytes(TILES_DIR);
  }

  if (SKIP_GRAPH) {
    console.log('Se omite generación de grafo y lugares (--skip-graph).');
    return;
  }

  console.log('Datos viales de Tandil (Overpass)...');
  const bbox = `${BBOX.minLat},${BBOX.minLon},${BBOX.maxLat},${BBOX.maxLon}`;
  const graphQuery = `[out:json][timeout:240];
way["highway"](${bbox});
out body;
>;
out skel qt;`;
  const osm = await overpass(graphQuery);
  console.log('  Procesando grafo...');
  const built = buildGraph(osm);
  const graphText = JSON.stringify(built.graph);
  await writeFile(path.join(OFFLINE_DIR, 'graph.json'), graphText);
  console.log(
    `  Grafo: ${built.graph.nodes.length} nodos, ${built.graph.edges.length} aristas (${built.wayCount} ways, ${built.nodeCount} nodos OSM), ${(graphText.length / 1024 / 1024).toFixed(2)} MB`,
  );

  console.log('Lugares y POIs de Tandil (Overpass)...');
  const poiData = await fetchPois();
  const places = buildPlaces(built.streetCandidates, poiData);
  const placesText = JSON.stringify(places);
  await writeFile(path.join(OFFLINE_DIR, 'places.json'), placesText);
  console.log(`  Lugares: ${places.places.length} entradas, ${(placesText.length / 1024).toFixed(0)} KB`);

  const meta = {
    version: 1,
    generatedAt: new Date().toISOString(),
    attribution: ATTRIBUTION,
    bbox: BBOX,
    urbanBbox: URBAN_BBOX,
    zooms: { full: FULL_ZOOMS, urban: URBAN_ZOOMS },
    tileCount: tileStats.files,
    tileBytes: tileStats.total,
    graphNodes: built.graph.nodes.length,
    graphEdges: built.graph.edges.length,
    places: places.places.length,
  };
  await writeFile(path.join(OFFLINE_DIR, 'meta.json'), JSON.stringify(meta, null, 2));
  console.log('Listo.');
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
