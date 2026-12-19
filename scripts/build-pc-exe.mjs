#!/usr/bin/env node
// Compila la app de escritorio nativa de Windows (C# / .NET Framework) en un solo .exe.
// No requiere Node ni runtime extra en la PC del usuario. Usa csc.exe incluido en Windows.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pkg = JSON.parse(readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
const version = pkg.version;
const candidates = [
  path.join(process.env.WINDIR || 'C:\\Windows', 'Microsoft.NET', 'Framework64', 'v4.0.30319', 'csc.exe'),
  path.join(process.env.WINDIR || 'C:\\Windows', 'Microsoft.NET', 'Framework', 'v4.0.30319', 'csc.exe'),
];
const csc = candidates.find((p) => existsSync(p));
if (!csc) {
  console.error('No se encontró csc.exe (.NET Framework 4.x).');
  process.exit(1);
}
const outDir = path.join(ROOT, 'release');
mkdirSync(outDir, { recursive: true });
const out = path.join(outDir, `xt5-control-desktop-${version}.exe`);
const args = [
  '/nologo',
  '/target:winexe',
  '/optimize+',
  `/out:${out}`,
  '/r:System.Windows.Forms.dll',
  '/r:System.Drawing.dll',
  '/r:System.Web.Extensions.dll',
  `/resource:${path.join(ROOT, 'pc', 'public', 'index.html')},index.html`,
  `/resource:${path.join(ROOT, 'pc', 'public', 'vendor', 'qrcode.js')},qrcode.js`,
  path.join(ROOT, 'pc', 'desktop', 'Xt5Desktop.cs'),
];
execFileSync(csc, args, { stdio: 'inherit' });
const bytes = readFileSync(out);
const sha256 = createHash('sha256').update(bytes).digest('hex');
console.log(`EXE: ${out}`);
console.log(`Tamaño: ${statSync(out).size} bytes`);
console.log(`SHA-256: ${sha256}`);
