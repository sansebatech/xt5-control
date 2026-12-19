import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { exec } from 'node:child_process';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.join(__dirname, 'public');
const DATA_DIR = path.join(__dirname, 'datos');
const TRIPS_DIR = path.join(DATA_DIR, 'viajes');
const CONFIG_FILE = path.join(DATA_DIR, 'config.json');
const PORT = Number(process.env.XT5_PORT || 4174);
const HOST = process.env.XT5_HOST || '0.0.0.0';
const OPEN_BROWSER = !process.argv.includes('--no-open');

fs.mkdirSync(TRIPS_DIR, { recursive: true });

function loadConfig() {
  try {
    if (fs.existsSync(CONFIG_FILE)) {
      const cfg = JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8'));
      if (cfg && typeof cfg.token === 'string' && cfg.token.length >= 4) return cfg;
    }
  } catch {
    // regenerar
  }
  const token = crypto.randomBytes(4).toString('hex').toUpperCase().slice(0, 6);
  const cfg = { token, createdAt: Date.now() };
  fs.writeFileSync(CONFIG_FILE, JSON.stringify(cfg, null, 2));
  return cfg;
}

const config = loadConfig();

function lanAddresses() {
  const out = [];
  const ifaces = os.networkInterfaces();
  for (const list of Object.values(ifaces)) {
    for (const info of list || []) {
      if (info.family === 'IPv4' && !info.internal) out.push(info.address);
    }
  }
  return out;
}

function json(res, status, body) {
  const text = JSON.stringify(body);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(text),
    'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': 'Content-Type, X-Xt5-Token',
      'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
      'Access-Control-Allow-Private-Network': 'true',
      'Cache-Control': 'no-store',
  });
  res.end(text);
}

function sendFile(res, filePath) {
  if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('No encontrado');
    return;
  }
  const ext = path.extname(filePath).toLowerCase();
  const mime =
    ext === '.html'
      ? 'text/html; charset=utf-8'
      : ext === '.css'
        ? 'text/css; charset=utf-8'
        : ext === '.js' || ext === '.mjs'
          ? 'text/javascript; charset=utf-8'
          : ext === '.svg'
            ? 'image/svg+xml'
            : ext === '.json'
              ? 'application/json; charset=utf-8'
              : 'application/octet-stream';
  res.writeHead(200, { 'Content-Type': mime });
  fs.createReadStream(filePath).pipe(res);
}

function readBody(req, limit = 8 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > limit) {
        reject(new Error('Cuerpo demasiado grande'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function tripFiles() {
  if (!fs.existsSync(TRIPS_DIR)) return [];
  return fs
    .readdirSync(TRIPS_DIR)
    .filter((name) => /^trip-\d+\.json$/.test(name))
    .map((name) => path.join(TRIPS_DIR, name));
}

function readTrip(file) {
  try {
    const data = JSON.parse(fs.readFileSync(file, 'utf8'));
    return data && typeof data === 'object' ? data : null;
  } catch {
    return null;
  }
}

function summaries() {
  return tripFiles()
    .map((file) => readTrip(file))
    .filter(Boolean)
    .map((trip) => {
      const copy = { ...trip };
      delete copy.track;
      return copy;
    })
    .sort((a, b) => (b.endedAt || 0) - (a.endedAt || 0));
}

function checkToken(req, url) {
  const header = req.headers['x-xt5-token'];
  const query = url.searchParams.get('token');
  const provided = typeof header === 'string' && header ? header : query || '';
  return provided.trim().toUpperCase() === config.token.toUpperCase();
}

function toGpx(trip) {
  const esc = (s) =>
    String(s ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  const pts = (trip.track || [])
    .filter((p) => typeof p.lat === 'number' && typeof p.lon === 'number')
    .map(
      (p) =>
        `      <trkpt lat="${p.lat}" lon="${p.lon}"><time>${new Date(
          (trip.startedAt || Date.now()) + (p.t || 0) * 1000,
        ).toISOString()}</time><extensions><speed>${Number(p.v || 0).toFixed(1)}</speed><battery>${p.b ?? ''}</battery></extensions></trkpt>`,
    )
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="XT5 Control" xmlns="http://www.topografix.com/GPX/1/1">
  <metadata><name>${esc(trip.routeName || 'Viaje')}</name><time>${new Date(trip.startedAt || Date.now()).toISOString()}</time></metadata>
  <trk>
    <name>${esc(trip.routeName || 'Viaje')}</name>
    <trkseg>
${pts}
    </trkseg>
  </trk>
</gpx>`;
}

function toCsv(trip) {
  const rows = ['t_s,lat,lon,speed_kmh,battery_pct,voltage_v'];
  for (const p of trip.track || []) {
    rows.push([p.t ?? '', p.lat ?? '', p.lon ?? '', p.v ?? '', p.b ?? '', p.u ?? ''].join(','));
  }
  return rows.join('\n');
}

function stats() {
  const list = summaries().filter((t) => t.distanceM > 50);
  const totalDistanceM = list.reduce((acc, t) => acc + (t.distanceM || 0), 0);
  const totalDurationS = list.reduce((acc, t) => acc + (t.durationS || 0), 0);
  const withCons = list.filter((t) => typeof t.consumptionWhKm === 'number' && t.consumptionWhKm > 0);
  const totalEnergy = withCons.reduce(
    (acc, t) => acc + t.consumptionWhKm * ((t.distanceM || 0) / 1000),
    0,
  );
  const totalKm = withCons.reduce((acc, t) => acc + (t.distanceM || 0) / 1000, 0);
  const avgConsumptionWhKm = totalKm > 0 ? totalEnergy / totalKm : null;
  const estimatedRangeKm = avgConsumptionWhKm ? 648 / avgConsumptionWhKm : null;
  const trend = withCons
    .slice()
    .sort((a, b) => (a.endedAt || 0) - (b.endedAt || 0))
    .map((t) => ({
      id: t.id,
      endedAt: t.endedAt,
      whKm: Number(t.consumptionWhKm.toFixed(1)),
      rangeKm: Number((648 / t.consumptionWhKm).toFixed(1)),
    }));
  return {
    count: summaries().length,
    totalDistanceM,
    totalDurationS,
    avgConsumptionWhKm,
    estimatedRangeKm,
    trend,
  };
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  const method = req.method || 'GET';

  if (method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': 'Content-Type, X-Xt5-Token',
      'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
      'Access-Control-Allow-Private-Network': 'true',
    });
    res.end();
    return;
  }

  try {
    if (url.pathname === '/api/info' && method === 'GET') {
      return json(res, 200, {
        name: 'XT5 Control · Escritorio',
        version: '0.1',
        token: config.token,
        port: PORT,
        addresses: lanAddresses(),
        dataDir: DATA_DIR,
      });
    }

    if (url.pathname === '/api/trips' && method === 'GET') {
      return json(res, 200, { trips: summaries() });
    }

    if (url.pathname === '/api/trips' && method === 'POST') {
      if (!checkToken(req, url)) return json(res, 401, { error: 'Código de sincronización incorrecto' });
      const raw = await readBody(req);
      let trip;
      try {
        trip = JSON.parse(raw);
      } catch {
        return json(res, 400, { error: 'JSON inválido' });
      }
      if (!trip || typeof trip.id !== 'number' || !Number.isFinite(trip.id)) {
        return json(res, 400, { error: 'Falta id del viaje' });
      }
      const file = path.join(TRIPS_DIR, `trip-${trip.id}.json`);
      fs.writeFileSync(file, JSON.stringify(trip));
      return json(res, 200, { ok: true, id: trip.id, file: path.basename(file) });
    }

    if (url.pathname === '/api/stats' && method === 'GET') {
      return json(res, 200, stats());
    }

    const exportMatch = url.pathname.match(/^\/api\/trips\/(\d+)\/export$/);
    if (exportMatch && method === 'GET') {
      const trip = readTrip(path.join(TRIPS_DIR, `trip-${exportMatch[1]}.json`));
      if (!trip) return json(res, 404, { error: 'Viaje no encontrado' });
      const format = (url.searchParams.get('format') || 'gpx').toLowerCase();
      const base = (trip.routeName || `viaje-${trip.id}`).toLowerCase().replace(/[^a-z0-9]+/g, '-');
      if (format === 'csv') {
        res.writeHead(200, {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': `attachment; filename="${base}.csv"`,
          'Access-Control-Allow-Origin': '*',
        });
        res.end(toCsv(trip));
        return;
      }
      res.writeHead(200, {
        'Content-Type': 'application/gpx+xml; charset=utf-8',
        'Content-Disposition': `attachment; filename="${base}.gpx"`,
        'Access-Control-Allow-Origin': '*',
      });
      res.end(toGpx(trip));
      return;
    }

    const tripMatch = url.pathname.match(/^\/api\/trips\/(\d+)$/);
    if (tripMatch && method === 'GET') {
      const file = path.join(TRIPS_DIR, `trip-${tripMatch[1]}.json`);
      const trip = readTrip(file);
      if (!trip) return json(res, 404, { error: 'Viaje no encontrado' });
      return json(res, 200, { trip });
    }

    if (tripMatch && method === 'DELETE') {
      if (!checkToken(req, url)) return json(res, 401, { error: 'Código incorrecto' });
      const file = path.join(TRIPS_DIR, `trip-${tripMatch[1]}.json`);
      if (fs.existsSync(file)) fs.unlinkSync(file);
      return json(res, 200, { ok: true });
    }

    if (url.pathname === '/' || url.pathname === '/index.html') {
      return sendFile(res, path.join(PUBLIC_DIR, 'index.html'));
    }

    const safePath = path.normalize(path.join(PUBLIC_DIR, url.pathname));
    if (!safePath.startsWith(PUBLIC_DIR)) {
      res.writeHead(403);
      res.end('Prohibido');
      return;
    }
    return sendFile(res, safePath);
  } catch (err) {
    return json(res, 500, { error: String(err?.message || err) });
  }
});

server.listen(PORT, HOST, () => {
  console.log('');
  console.log('  XT5 Control · Escritorio');
  console.log(`  Abrí: http://localhost:${PORT}`);
  for (const ip of lanAddresses()) console.log(`  Desde el OPPO: http://${ip}:${PORT}`);
  console.log(`  Código de sincronización: ${config.token}`);
  console.log(`  Datos: ${DATA_DIR}`);
  console.log('  Dejá esta ventana abierta mientras sincronizás viajes.');
  console.log('');
  if (OPEN_BROWSER) {
    const url = `http://localhost:${PORT}`;
    if (process.platform === 'win32') exec(`start "" "${url}"`);
    else if (process.platform === 'darwin') exec(`open "${url}"`);
  }
});
