import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const rootDir = path.resolve(import.meta.dirname, '..');
const distDir = path.join(rootDir, 'dist');
const zipPath = path.join(rootDir, 'paper-drift-itch.zip');

console.log('[Standalone / itch.io Build] Running production TypeScript + Vite build...');
execSync('npm run build', { cwd: rootDir, stdio: 'inherit' });

fs.rmSync(zipPath, { force: true });
execSync(`zip -r "${zipPath}" .`, { cwd: distDir, stdio: 'inherit' });

const stat = fs.statSync(zipPath);
const kb = Math.round(stat.size / 1024);
console.log(`\n[Standalone / itch.io Build] Ready: ${zipPath} (${kb} KB)`);
