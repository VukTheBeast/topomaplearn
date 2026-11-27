// Page weight on a first visit: every file the page requests, gzip-compressed as a static host
// would serve it (fonts are already compressed). Run after `npm run build`: npm run test:weight
// Starts `astro preview` on port 4173 unless BASE is set.
const { chromium } = require('playwright');
const { spawn } = require('node:child_process');
const { readFileSync, existsSync, statSync } = require('node:fs');
const { gzipSync } = require('node:zlib');
const path = require('node:path');

const BASE = process.env.BASE || 'http://localhost:4173';
const DIST = path.join(__dirname, '..', '..', 'dist');
const size = (urlPath) => {
  let f = path.join(DIST, decodeURIComponent(urlPath));
  if (existsSync(f) && statSync(f).isDirectory()) f = path.join(f, 'index.html');
  if (!existsSync(f) && existsSync(`${f}/index.html`)) f = `${f}/index.html`;
  if (!existsSync(f)) return 0;
  const buf = readFileSync(f);
  return /\.woff2$/.test(f) ? buf.length : gzipSync(buf, { level: 9 }).length;
};

(async () => {
  let server = null;
  if (!process.env.BASE) {
    server = spawn(process.execPath, [path.join('node_modules', 'astro', 'bin', 'astro.mjs'), 'preview', '--port', '4173'], { stdio: 'ignore' });
    for (let i = 0; i < 40; i++) { try { await fetch(`${BASE}/en/`); break; } catch { await new Promise((r) => setTimeout(r, 250)); } }
  }
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const rows = [];
  try {
    for (const [page, url] of [['Home', '/en/'], ['Lesson 2.1', '/en/learn/contour-lines']]) {
      for (const [vp, width] of [['phone', 390], ['desktop', 1440]]) {
        const ctx = await browser.newContext({ viewport: { width, height: 900 } });
        const p = await ctx.newPage();
        const urls = new Set();
        p.on('request', (r) => { const u = new URL(r.url()); if (u.origin === new URL(BASE).origin) urls.add(u.pathname); });
        await p.goto(BASE + url, { waitUntil: 'networkidle' });
        await p.waitForTimeout(1500);
        let total = 0, js = 0, three = 0;
        for (const u of urls) { const s = size(u); total += s; if (u.endsWith('.js')) js += s; if (/terrain3d\./.test(u)) three += s; }
        rows.push({ page, vp, total, js, three });
        await ctx.close();
      }
    }
  } finally {
    await browser.close();
    server?.kill();
  }
  const kb = (n) => `${Math.round(n / 1024)} KB`;
  for (const r of rows) console.log(`${r.page.padEnd(11)} ${r.vp.padEnd(8)} total ${kb(r.total).padStart(7)}  JS ${kb(r.js).padStart(7)}  3D chunk ${r.three ? kb(r.three) : 'not loaded'}`);
})();
