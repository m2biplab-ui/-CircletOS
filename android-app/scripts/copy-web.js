// Copies the web app into www/ for the Android build (skips the demo data folder and service worker).
const fs = require('fs'), path = require('path');
const src = process.env.WEB_DIR || path.resolve(__dirname, '..', '..');           // repo root = GitHub Pages web files
const dst = path.resolve(__dirname, '..', 'www');
const SKIP = new Set(['android-app', '.github', 'demo', 'sw.js', 'node_modules', '.git', 'README.md', 'backend', 'SETUP.md', 'Inventory_Hub_Backend.xlsx', 'CircletOS_Backend.xlsx']);
fs.rmSync(dst, { recursive: true, force: true }); fs.mkdirSync(dst, { recursive: true });
(function copy(a, b) {
  for (const n of fs.readdirSync(a)) {
    if (SKIP.has(n)) continue;
    const s = path.join(a, n), d = path.join(b, n);
    if (fs.statSync(s).isDirectory()) { fs.mkdirSync(d, { recursive: true }); copy(s, d); } else fs.copyFileSync(s, d);
  }
})(src, dst);
if (!fs.existsSync(path.join(dst, 'index.html'))) { console.error('index.html not found in ' + src); process.exit(1); }
const cfg = fs.readFileSync(path.join(dst, 'config.js'), 'utf8');
if (/PASTE|YOUR/i.test(cfg)) console.warn('WARNING: config.js has no API_URL – the Android app will run in demo mode.');
console.log('Web app copied from ' + src);
