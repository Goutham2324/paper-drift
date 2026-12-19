import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const rootDir = path.resolve(import.meta.dirname, '..');
const distDir = path.join(rootDir, 'dist');
const cgDir = path.join(rootDir, 'dist-crazygames');
const zipPath = path.join(rootDir, 'paper-drift-crazygames.zip');

console.log('[CrazyGames Build] Running production TypeScript + Vite build...');
execSync('npm run build', { cwd: rootDir, stdio: 'inherit' });

fs.rmSync(cgDir, { recursive: true, force: true });
fs.cpSync(distDir, cgDir, { recursive: true });

// Inject official CrazyGames SDK v3 right inside <head> before app scripts
const htmlPath = path.join(cgDir, 'index.html');
let html = fs.readFileSync(htmlPath, 'utf8');
const sdkTag = '    <script src="https://sdk.crazygames.com/crazygames-sdk-v3.js"></script>\n';
if (!html.includes('crazygames-sdk-v3.js')) {
  html = html.replace('</title>\n', `</title>\n${sdkTag}`);
}
fs.writeFileSync(htmlPath, html, 'utf8');

// Package zip with index.html right at archive root (CrazyGames upload requirement)
fs.rmSync(zipPath, { force: true });
execSync(`zip -r "${zipPath}" .`, { cwd: cgDir, stdio: 'inherit' });

const stat = fs.statSync(zipPath);
const kb = Math.round(stat.size / 1024);
console.log(`\n[CrazyGames Build] Ready: ${zipPath} (${kb} KB)`);
