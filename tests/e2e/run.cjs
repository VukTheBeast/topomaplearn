// End-to-end checks for the production build. Run: npm run test:e2e
// Builds nothing itself: run `npm run build` first. Starts `astro preview` on port 4173 unless BASE is set.
// Requires Playwright with Chromium (pre-installed in the build container; not a project dependency).
// SKIP_MATRIX=1 skips the route × viewport × language matrix.
const { chromium } = require('playwright');
const { spawn } = require('node:child_process');
const path = require('node:path');

const BASE = process.env.BASE || 'http://localhost:4173';
const results = []; let fails = 0;
const ok = (name, pass, detail = '') => { results.push(`${pass ? 'PASS' : 'FAIL'}  ${name}${detail ? `  · ${detail}` : ''}`); if (!pass) fails++; };
const IGNORE = /GPU stall|GL Driver Message|Automatic fallback to software WebGL|WebGL context was lost/;
const NOT_FOUND_RESOURCE = /Failed to load resource: the server responded with a status of 404/;
const VPS = { desktop: { width: 1440, height: 900 }, tablet: { width: 820, height: 1180 }, phone: { width: 390, height: 844 }, small: { width: 360, height: 740 } };
const LANGS = { en: 'en', 'sr-Cyrl': 'sr', 'sr-Latn': 'sr-latn' };
const CYR = /[Ѐ-ӿ]/;

async function open(browser, url, vp, { noWebGL = false, storage, js = true, expect404 = false } = {}) {
  const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 1, javaScriptEnabled: js });
  if (noWebGL) await ctx.addInitScript(() => { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (type, ...a) { return /webgl/.test(type) ? null : g.call(this, type, ...a); }; });
  if (storage) await ctx.addInitScript((s) => { for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v); }, storage);
  const p = await ctx.newPage(); const errors = []; const requests = [];
  p.on('console', (m) => { if ((m.type() === 'error' || m.type() === 'warning') && !IGNORE.test(m.text()) && !(expect404 && NOT_FOUND_RESOURCE.test(m.text()))) errors.push(m.text()); });
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('request', (r) => requests.push(r.url()));
  await p.goto(BASE + url, { waitUntil: 'networkidle' });
  await p.waitForTimeout(700);
  return { p, errors, requests, ctx };
}
const setRange = (p, sel, v) => p.$eval(sel, (el, val) => { el.value = val; el.dispatchEvent(new Event('input', { bubbles: true })); }, v);
const next = async (p) => { await p.click('#next'); await p.waitForTimeout(220); };
const stepId = (p) => p.evaluate(() => location.hash.slice(1));
const nextDisabled = (p) => p.$eval('#next', (b) => b.disabled);
const fbText = (p) => p.$eval('#fb', (e) => e.innerText);
async function worldClick(p, x, y) {
  const pt = await p.evaluate(([wx, wy]) => { const m = window.__topo.twin.map; const r = m.el.getBoundingClientRect(); const s = m.toScreen(wx, wy); return [r.left + s[0], r.top + s[1]]; }, [x, y]);
  await p.mouse.click(pt[0], pt[1]);
}
const threeRequested = (reqs) => reqs.some((u) => /\/_astro\/(three|terrain3d)\./.test(u));

async function walkLesson(browser, label, vp, opts = {}) {
  const { p, errors, requests, ctx } = await open(browser, '/en/learn/contour-lines', vp, opts);
  const desktop = vp.width >= 1024;
  await next(p); // start → predict
  ok(`${label}: Next blocked before the prediction`, await nextDisabled(p));
  await p.click('.option[data-k="west"]');
  ok(`${label}: unscored prediction unblocks Next`, !(await nextDisabled(p)));
  await next(p); await next(p); // pretrain → raise
  ok(`${label}: raise task blocks Next`, (await stepId(p)) === 'raise' && await nextDisabled(p));
  for (const v of [100, 200, 300]) { await setRange(p, '#c-water', v); await p.waitForTimeout(80); }
  await p.waitForTimeout(150);
  ok(`${label}: water to 100/200/300 completes the task`, !(await nextDisabled(p)));
  await next(p); // explain-200
  const pinZ = await p.evaluate(() => { const s = window.__topo.store.get(); return window.__topo.grid.elevation(s.pin.x, s.pin.y); });
  ok(`${label}: explain-200 pin sits on the 200 m contour`, Math.abs(pinZ - 200) < 1, pinZ.toFixed(2));
  await next(p); await next(p); // explain-300 → tilt
  if (desktop && !opts.noWebGL) {
    ok(`${label}: tilt task blocks Next`, await nextDisabled(p));
    await setRange(p, '#c-tilt', 0); await p.waitForTimeout(300);
    ok(`${label}: tilt to 0° completes the task`, !(await nextDisabled(p)));
    const agree = await p.evaluate(() => {
      const tw = window.__topo.twin; const pts = [[2250, 1270], [1960, 600], [400, 800], [2790, 1250], [1500, 1000]];
      const n2 = (x, y) => { const a = tw.map.toScreen(0, 0), b = tw.map.toScreen(3000, 2000), s = tw.map.toScreen(x, y); return [(s[0] - a[0]) / (b[0] - a[0]), (s[1] - a[1]) / (b[1] - a[1])]; };
      const n3 = (x, y) => { const a = tw.t3d.project(0, 0), b = tw.t3d.project(3000, 2000), s = tw.t3d.project(x, y); return [(s[0] - a[0]) / (b[0] - a[0]), (s[1] - a[1]) / (b[1] - a[1])]; };
      return Math.max(...pts.map(([x, y]) => { const u = n2(x, y), v = n3(x, y); return Math.max(Math.abs(u[0] - v[0]), Math.abs(u[1] - v[1])); }));
    });
    ok(`${label}: at tilt 0 the 3D view lands on the map (< 0.5 % error)`, agree < 0.005, `${(agree * 100).toFixed(3)} %`);
  } else {
    ok(`${label}: tilt step works without 3D (map fallback, Next open)`, !(await nextDisabled(p)) && /map/i.test(await p.textContent('#taskbox')));
  }
  await next(p); // p-same
  await p.click('[data-hs="A"]'); await p.click('[data-hs="B"]'); await p.click('#chk');
  ok(`${label}: hotspot A+B correct, marked with an icon as well as colour`, /Correct/.test(await fbText(p)) && await p.$$eval('[data-hs].is-correct .icon', (n) => n.length === 2));
  await next(p); // interval
  for (const v of [10, 50, 100]) { await p.click(`[data-int="${v}"]`); await p.waitForTimeout(100); }
  ok(`${label}: interval 100 m shows 4 contour levels`, /4 contour levels/.test(await p.textContent('#lv')));
  ok(`${label}: three intervals complete the task`, !(await nextDisabled(p)));
  await p.focus('[data-int="100"]'); await p.keyboard.press('ArrowLeft'); await p.waitForTimeout(150);
  ok(`${label}: interval control moves with arrow keys (ARIA radio)`, (await p.evaluate(() => window.__topo.store.get().interval)) === 50);
  await p.click('[data-int="20"]');
  for (let i = 0; i < 6; i++) await next(p);
  ok(`${label}: reached numeric practice`, (await stepId(p)) === 'p-read', await stepId(p));
  await p.fill('#num', '360'); await p.click('#chk');
  ok(`${label}: 360 → targeted “count gaps” feedback`, /count gaps/i.test(await fbText(p)));
  await p.fill('#num', '340'); await p.click('#chk');
  ok(`${label}: 340 m correct`, /Correct/.test(await fbText(p)));
  await next(p); await p.fill('#num', '20'); await p.click('#chk'); // fence
  await next(p); // walk
  ok(`${label}: walk step recalls the prediction`, (await p.textContent('#ps')).includes('the west route'));
  await setRange(p, '#c-walk', 100); await p.click('[data-route="west"]'); await setRange(p, '#c-walk', 100); await p.waitForTimeout(250);
  ok(`${label}: walking both routes completes the task`, !(await nextDisabled(p)));
  await next(p); await next(p); await next(p); // spacing, misconception → p-steeper
  await p.click('.option[data-k="A"]'); await next(p); await p.click('.option[data-k="A"]');
  ok(`${label}: A then A shows the “spacing means height” misconception [S40]`, /spacing means height/i.test(await fbText(p)));
  await next(p); // rain
  await worldClick(p, 1200, 860); await p.waitForTimeout(120); await worldClick(p, 1500, 395); await p.waitForTimeout(250);
  ok(`${label}: raindrops in valley and on spur complete the task`, !(await nextDisabled(p)));
  await next(p); await next(p); // explain-v → p-valley (pilot P10, O4)
  await p.click('[data-hs="A"]'); await p.click('#chk');
  ok(`${label}: valley practice: the spur gets “V points downhill” feedback`, /points downhill/.test(await fbText(p)));
  await next(p); // deeper
  ok(`${label}: calculator 20 m / 20° → 55 m`, /(^|\D)55\s*m/.test(await p.textContent('#cout')));
  await next(p); // slice
  const pts = await p.evaluate(() => { const m = window.__topo.twin.map, r = m.el.getBoundingClientRect(); const a = m.toScreen(420, 790), b = m.toScreen(2250, 1270); return [r.left + a[0], r.top + a[1], r.left + b[0], r.top + b[1]]; });
  await p.mouse.move(pts[0], pts[1]); await p.mouse.down(); await p.mouse.move(pts[2], pts[3], { steps: 12 }); await p.mouse.up(); await p.waitForTimeout(350);
  ok(`${label}: slice bay → peak completes the task (≥ 10 crossings)`, !(await nextDisabled(p)));
  await next(p); await next(p); // explain-section → p-section (pilot K7, O5)
  ok(`${label}: section match shows three charts`, (await p.$$eval('.po-chart svg', (n) => n.length)) === 3);
  await p.click('.option[data-k="mirror"]');
  ok(`${label}: mirror profile gets “read backwards” feedback`, /backwards/.test(await fbText(p)));
  await next(p); // transfer
  ok(`${label}: transfer step says the real map is pending (D-P10)`, /D-P10/.test(await p.textContent('#ps')));
  await next(p); // check
  await p.fill('#num', '35'); await p.click('#chk');
  ok(`${label}: gradient 35 % → inverted-ratio feedback`, /rise ÷ run/i.test(await fbText(p)));
  await p.fill('#num', '29'); await p.click('#chk');
  await next(p);
  ok(`${label}: summary reached`, (await stepId(p)) === 'summary');
  ok(`${label}: summary reports first-try result`, /questions right on the first try/.test(await p.textContent('#ps')));
  const saved = await p.evaluate(() => JSON.parse(localStorage.getItem('topo.progress.v1')));
  ok(`${label}: progress saved locally (versioned record)`, saved?.version === 1 && saved.lessons['lesson.contour-lines.understanding']?.step === 'summary');
  await p.click('[data-finish]'); await p.waitForTimeout(600);
  ok(`${label}: Finish marks complete and returns to Learn`, p.url().endsWith('/en/learn') && /Complete/.test(await p.textContent('.continue-card')));
  if (!desktop || opts.noWebGL) ok(`${label}: three.js never requested`, !threeRequested(requests));
  ok(`${label}: no console errors`, !errors.length, errors.join(' | ').slice(0, 200));
  await ctx.close();
}

(async () => {
  let server = null;
  if (!process.env.BASE) {
    server = spawn(process.execPath, [path.join('node_modules', 'astro', 'bin', 'astro.mjs'), 'preview', '--port', '4173'], { stdio: 'ignore' });
    for (let i = 0; i < 40; i++) { try { await fetch(`${BASE}/en/`); break; } catch { await new Promise((r) => setTimeout(r, 250)); } }
  }
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    // 1. Routes × viewports × languages: no errors, no sideways scroll, right lang, right script, one h1.
    if (!process.env.SKIP_MATRIX) {
      for (const route of ['', '/learn', '/learn/contour-lines', '/practice', '/explore', '/library', '/me', '/about/safety', '/about/credits', '/nope'])
        for (const [vn, vp] of Object.entries(VPS))
          for (const [lang, slug] of Object.entries(LANGS)) {
            const { p, errors, ctx } = await open(browser, `/${slug}${route}`, vp, { expect404: route === '/nope' });
            const m = await p.evaluate(() => {
              const vis = [...document.querySelectorAll('body *')].filter((e) => e.children.length === 0 && e.offsetParent !== null && !e.closest('select, .forms') && !e.parentElement.closest('body [lang="sr-Cyrl"]'));
              return { sw: document.documentElement.scrollWidth, iw: innerWidth, lang: document.documentElement.lang, h1: document.querySelectorAll('h1').length, text: vis.map((e) => e.textContent).join(' ') };
            });
            const scriptOk = lang === 'sr-Latn' ? !CYR.test(m.text) : lang === 'sr-Cyrl' ? CYR.test(m.text) : !CYR.test(m.text);
            const pass = !errors.length && m.sw <= m.iw && m.lang === lang && scriptOk && m.h1 === 1;
            ok(`/${slug}${route} ${vn}`, pass, errors.length ? errors.join(' | ').slice(0, 160) : m.sw > m.iw ? `overflow ${m.sw}>${m.iw}` : !scriptOk ? `wrong script: ${(m.text.match(lang === 'sr-Cyrl' ? /./ : /\S*[Ѐ-ӿ]+\S*/) || [''])[0]}` : m.h1 !== 1 ? `${m.h1} h1` : '');
            await ctx.close();
          }
    }

    // 2. Root redirects to a language; navigation, back and the language switch work across pages.
    {
      const { p, ctx } = await open(browser, '/', VPS.desktop);
      ok('Root redirects to /en/', p.url().endsWith('/en/'));
      await p.click('.main-nav a[href="/en/learn"]'); await p.waitForLoadState('networkidle');
      ok('Top nav: Learn opens', p.url().endsWith('/en/learn') && /Learn/.test(await p.title()));
      ok('Top nav: Learn marked current', (await p.getAttribute('.main-nav a[href="/en/learn"]', 'aria-current')) === 'page');
      await p.goBack(); await p.waitForLoadState('networkidle'); await p.waitForTimeout(300);
      ok('Back button returns to home', p.url().endsWith('/en/') && await p.isVisible('#water'));
      await Promise.all([p.waitForURL('**/sr/'), p.selectOption('#lang-header', 'sr-Cyrl')]); await p.waitForLoadState('networkidle');
      ok('Language switch keeps the page and changes the URL', p.url().endsWith('/sr/') && (await p.textContent('h1')).includes('терен'));
      ok('Language choice remembered', (await p.evaluate(() => localStorage.getItem('topo.lang'))) === 'sr-Cyrl');
      await p.goto(`${BASE}/`); await p.waitForLoadState('networkidle');
      ok('Root sends a returning reader to the remembered language', p.url().endsWith('/sr/'));
      await ctx.close();
    }
    {
      const { p, ctx } = await open(browser, '/learn/contour-lines', VPS.desktop, { expect404: true });
      ok('Unprefixed page path redirects to the reader’s language', new URL(p.url()).pathname === '/en/learn/contour-lines');
      await ctx.close();
    }
    {
      const { p, ctx } = await open(browser, '/sr/nope', VPS.phone, { expect404: true });
      ok('Not found: shown in the URL’s language', (await p.textContent('h1')).includes('не постоји') && (await p.evaluate(() => document.documentElement.lang)) === 'sr-Cyrl');
      await ctx.close();
    }

    // 2b. Prerendered HTML: every page is readable before (and without) JavaScript.
    {
      const checks = [
        ['/en/', async (p) => /Learn to read the land/.test(await p.textContent('h1')) && (await p.$$('.main-nav a')).length === 4],
        ['/sr/learn', async (p) => (await p.$$('.lesson-row')).length >= 28 && /[Ѐ-ӿ]/.test(await p.textContent('h1'))],
        ['/sr-latn/learn/contour-lines', async (p) => /Razumevanje izohipsi/.test(await p.textContent('#ps h1')) && (await p.$$('#ps .objectives li')).length === 5],
        ['/en/about/safety', async (p) => /D9/.test(await p.textContent('main'))],
      ];
      for (const [url, test] of checks) {
        const { p, ctx } = await open(browser, url, VPS.phone, { js: false });
        const alt = await p.$$eval('link[rel=alternate][hreflang]', (l) => l.map((x) => x.hreflang).join());
        ok(`Prerendered without JavaScript: ${url}`, await test(p) && alt === 'en,sr-Cyrl,sr-Latn', alt);
        await ctx.close();
      }
    }
    {
      const { p, ctx } = await open(browser, '/en/', VPS.phone);
      const items = await p.$$eval('.bottom-nav a', (as) => as.map((a) => a.textContent.trim()));
      ok('Phone: bottom bar has the five sections', items.join() === 'Learn,Practice,Explore,Library,Me', items.join());
      ok('Phone: top section links hidden', !(await p.isVisible('.main-nav')));
      await ctx.close();
    }

    // 3. Home hero.
    {
      const { p, requests, ctx } = await open(browser, '/en/', VPS.desktop);
      await setRange(p, '#water', 300); await p.waitForTimeout(700);
      const live = await p.textContent('#hero-live');
      ok('Hero: water 300 m → 15 shorelines and two areas', /15 shorelines/.test(live) && /2 separate/.test(live), live);
      await setRange(p, '#water', 420); await p.waitForTimeout(700);
      ok('Hero: above the summit → island under water', /under water/.test(await p.textContent('#hero-live')));
      ok('Hero desktop: 3D loaded', await p.evaluate(() => !!window.__topo.twin.t3d) && threeRequested(requests));
      const hs = await p.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--hillshade-opacity').trim());
      ok('P3-1: hillshade opacity token is 0.2', parseFloat(hs) === 0.2, hs);
      await ctx.close();
    }
    {
      const { p, requests, ctx } = await open(browser, '/en/', VPS.phone);
      ok('Hero phone: three.js not requested on load', !threeRequested(requests) && await p.evaluate(() => !window.__topo.twin.t3d));
      await p.click('#toggle3d'); await p.waitForTimeout(2500);
      ok('Hero phone: “See in 3D” loads 3D on demand', threeRequested(requests) && await p.evaluate(() => window.__topo.twin.mode === '3d' && !!window.__topo.twin.t3d));
      await ctx.close();
    }
    {
      const { p, requests, errors, ctx } = await open(browser, '/en/', VPS.desktop, { noWebGL: true });
      ok('No WebGL: hero map works, 3D says it is unavailable, three.js not requested', await p.isVisible('.view-map canvas') && /not available/.test(await p.textContent('#hero-twin')) && !threeRequested(requests));
      ok('No WebGL: no console errors on home', !errors.length, errors.join(' | ').slice(0, 160));
      await ctx.close();
    }

    // 4. The full lesson, three ways.
    await walkLesson(browser, 'Lesson desktop', VPS.desktop);
    await walkLesson(browser, 'Lesson phone', VPS.phone);
    await walkLesson(browser, 'Lesson no-WebGL', VPS.desktop, { noWebGL: true });

    // 5. Lesson: resume, deep link, keyboard, drawers, Serbian.
    {
      const { p, ctx } = await open(browser, '/en/learn/contour-lines', VPS.desktop, { storage: { 'topo.progress.v1': JSON.stringify({ version: 1, lessons: { 'lesson.contour-lines.understanding': { step: 'interval', answers: {} } } }) } });
      ok('Resume: start step offers to continue', await p.isVisible('[data-resume]'));
      await p.click('[data-resume]'); await p.waitForTimeout(300);
      ok('Resume: continues at the saved step', (await stepId(p)) === 'interval');
      await p.goto("about:blank"); await p.goto(`${BASE}/en/learn/contour-lines#explain-200`); await p.waitForTimeout(800);
      ok('Deep link opens the step', (await stepId(p)) === 'explain-200');
      const before = await p.evaluate(() => window.__topo.store.get().pin.x);
      await p.focus('.view-map .view-canvas'); await p.keyboard.press('ArrowRight'); await p.waitForTimeout(200);
      ok('Keyboard: arrow keys move the map pin', (await p.evaluate(() => window.__topo.store.get().pin.x)) > before);
      await p.focus('#ps'); await p.keyboard.press('ArrowRight'); await p.waitForTimeout(250);
      ok('Keyboard: → goes to the next step', (await stepId(p)) === 'explain-300');
      await p.click('#btn-gloss'); await p.waitForTimeout(200);
      ok('Glossary drawer lists all 10 terms in three languages', (await p.$$eval('#drawer .gloss-list > li', (l) => l.length)) === 10 && /izohipsa/.test(await p.textContent('#drawer')));
      await p.keyboard.press('Escape'); await p.waitForTimeout(150);
      ok('Glossary drawer closes with Escape and focus returns', !(await p.$eval('#drawer', (d) => d.open)) && await p.evaluate(() => document.activeElement.id === 'btn-gloss'));
      await p.click('#btn-src'); await p.waitForTimeout(200);
      ok('Sources drawer lists cited sources with publishers', /USGS/.test(await p.textContent('#drawer')) && (await p.$$eval('#drawer .src-list li', (l) => l.length)) >= 8);
      await p.keyboard.press('Escape');
      await ctx.close();
    }
    {
      const { p, ctx } = await open(browser, '/sr-latn/learn/contour-lines#explain-interval', VPS.desktop);
      const txt = await p.textContent('#ps');
      ok('Serbian Latin lesson: generated from Cyrillic, no Cyrillic left', !CYR.test(txt) && /ekvidistanca/i.test(txt), txt.slice(0, 80));
      ok('Serbian Latin: exceptions kept verbatim (USGS, swisstopo)', /USGS/.test(txt) && /swisstopo/.test(txt));
      await p.click('.term[data-term="contour-interval"]'); await p.waitForTimeout(200);
      ok('Term card shows EN / SR / СР forms', /contour interval/.test(await p.textContent('.term-pop')) && /еквидистанца/.test(await p.textContent('.term-pop')));
      await ctx.close();
    }

    // 6. Search, Me, fonts.
    {
      const { p, ctx } = await open(browser, '/en/', VPS.desktop);
      await p.click('.search-field'); await p.fill('#search-q', 'izohips'); await p.waitForTimeout(150);
      ok('Search: Latin Serbian query finds the lesson and terms', /Understanding contour lines/.test(await p.textContent('#search-r')));
      await p.click('#search-r a'); await p.waitForTimeout(800);
      ok('Search: result opens the lesson', p.url().includes('/en/learn/contour-lines'));
      const fonts = await p.evaluate(async () => { await document.fonts.ready; return ['Source Serif 4', 'Source Sans 3'].map((f) => document.fonts.check(`16px "${f}"`)); });
      ok('Fonts: Source Serif 4 and Source Sans 3 loaded (self-hosted)', fonts.every(Boolean));
      await p.goto(`${BASE}/en/me`); await p.waitForTimeout(500);
      ok('Me: says nothing is saved yet', /Nothing saved yet/.test(await p.textContent('main')));
      await ctx.close();
    }
  } finally {
    await browser.close();
    server?.kill();
  }
  console.log(results.join('\n'));
  console.log(`\n${results.length - fails} of ${results.length} checks passed`);
  process.exit(fails ? 1 : 0);
})();
