import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const rootDir = path.resolve(import.meta.dirname, '..');
const distDir = path.join(rootDir, 'dist');
const pokiDir = path.join(rootDir, 'dist-poki');
const zipPath = path.join(rootDir, 'paper-drift-poki.zip');

console.log('[Poki Build] Running production TypeScript + Vite build...');
execSync('npm run build', { cwd: rootDir, stdio: 'inherit' });

fs.rmSync(pokiDir, { recursive: true, force: true });
fs.cpSync(distDir, pokiDir, { recursive: true });

// Inject official Poki SDK v2 inside <head> before app scripts
const htmlPath = path.join(pokiDir, 'index.html');
let html = fs.readFileSync(htmlPath, 'utf8');
const sdkTag = '    <script src="https://game-cdn.poki.com/scripts/v2/poki-sdk.js"></script>\n';
if (!html.includes('poki-sdk.js')) {
  html = html.replace('</title>\n', `</title>\n${sdkTag}`);
}
fs.writeFileSync(htmlPath, html, 'utf8');

fs.rmSync(zipPath, { force: true });
execSync(`zip -r "${zipPath}" .`, { cwd: pokiDir, stdio: 'inherit' });

const stat = fs.statSync(zipPath);
const kb = Math.round(stat.size / 1024);
console.log(`\n[Poki Build] Ready: ${zipPath} (${kb} KB)`);
