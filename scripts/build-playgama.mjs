import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const rootDir = path.resolve(import.meta.dirname, '..');
const distDir = path.join(rootDir, 'dist');
const pgDir = path.join(rootDir, 'dist-playgama');
const zipPath = path.join(rootDir, 'paper-drift-playgama.zip');

console.log('[Playgama Build] Running production TypeScript + Vite build...');
execSync('npm run build', { cwd: rootDir, stdio: 'inherit' });

fs.rmSync(pgDir, { recursive: true, force: true });
fs.cpSync(distDir, pgDir, { recursive: true });

// 1. Inject Playgama Bridge v2 SDK + gameVersion BEFORE initialize() as the FIRST scripts in <head>
const htmlPath = path.join(pgDir, 'index.html');
let html = fs.readFileSync(htmlPath, 'utf8');
const sdkTag =
  '    <script src="https://bridge.playgama.com/v2/stable/playgama-bridge.js"></script>\n' +
  '    <script>if(window.bridge){window.bridge.gameVersion="2.4.0";}</script>\n';
if (!html.includes('playgama-bridge.js')) {
  html = html.replace('<head>\n', `<head>\n${sdkTag}`);
}
fs.writeFileSync(htmlPath, html, 'utf8');

// 2. Write required playgama-bridge-config.json alongside index.html
const configPath = path.join(pgDir, 'playgama-bridge-config.json');
const bridgeConfig = {
  $schema: 'https://bridge.playgama.com/v2/config-schema.json',
  sendAnalyticsEvents: true,
  platforms: {
    game_distribution: { gameId: '' },
    crazy_games: {},
    poki: {},
    yandex: {},
  },
  advertisement: {
    minimumDelayBetweenInterstitial: 60,
    interstitial: {
      preloadOnStart: true,
    },
    rewarded: {
      preloadOnStart: true,
    },
  },
  storage: {
    useDefault: true,
  },
};
fs.writeFileSync(configPath, JSON.stringify(bridgeConfig, null, 2), 'utf8');

// 3. Zip with index.html and playgama-bridge-config.json at archive root
fs.rmSync(zipPath, { force: true });
execSync(`zip -r "${zipPath}" .`, { cwd: pgDir, stdio: 'inherit' });

const stat = fs.statSync(zipPath);
const kb = Math.round(stat.size / 1024);
console.log(`\n[Playgama Build] Ready: ${zipPath} (${kb} KB)`);
