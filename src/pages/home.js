// Homepage. The hero is the flooding island: raise the water and every shoreline it leaves
// behind is a contour line (screen-specifications.md, Home). 2D always works; 3D is lazy.
import { t, L, num } from '../i18n/index.js';
import { href } from '../router.js';
import { icon } from '../ui/icons.js';
import { mapMargin, bindMargin, sizeScaleBar } from '../ui/margin.js';
import { getIsland } from '../terrain/island.js';
import { isoline, lineIsClosed, profile, meanSlope } from '../terrain/engine.js';
import { createStore } from '../terrain/store.js';
import { mountTwin } from '../terrain/twin.js';
import { ContourMap2D } from '../terrain/map2d.js';
import { renderProfile } from '../terrain/profile.js';
import { miniContours, miniBearing, miniDEM, miniRoute } from '../terrain/minis.js';
import CURRICULUM from '../../content/curriculum.json';
import { BP } from '../config.js';

const MINIS = { route: miniRoute, contours: miniContours, bearing: miniBearing, dem: miniDEM };

export default {
  title: () => `${t('brand')} · ${t('heroTitle').replace(/\.$/, '')}`,
  section: () => null,
  mount(main) {
    const grid = getIsland();
    const desktop = matchMedia(`(min-width: ${BP.desktop}px)`).matches;
    const disposers = [];

    main.innerHTML = `
<section class="hero"><div class="wrap"><div class="hero-grid">
  <div class="hero-text">
    <p class="eyebrow">${t('heroEyebrow')}</p>
    <h1 class="display" tabindex="-1">${t('heroTitle')}</h1>
    <p class="lede">${t('heroLede')}</p>
    <div class="hero-actions">
      <a class="btn btn-primary" href="${href('learn/contour-lines')}">${t('heroCta')} ${icon('arrowR', 'icon-sm')}</a>
      <a class="link-arrow" href="${href('learn')}">${t('heroAll')}</a>
    </div>
  </div>
  <figure class="hero-figure figure" aria-labelledby="hero-cap">
    <div id="hero-twin"></div>
    <div class="hero-water control">
      ${icon('water')}
      <input id="water" class="range water" type="range" min="0" max="420" step="20" value="120" aria-label="${t('waterLevel')}" aria-describedby="hero-cap">
      <span class="control-value" id="water-v" aria-hidden="true">120 m</span>
    </div>
    <div class="hero-toggle"><button class="btn btn-quiet btn-sm" id="toggle3d" type="button" aria-pressed="false" hidden></button></div>
    <div id="hero-margin"></div>
    <figcaption class="hero-caption" id="hero-cap"></figcaption>
    <p class="visually-hidden" aria-live="polite" id="hero-live"></p>
  </figure>
</div></div></section>

<section class="section rule-top" aria-labelledby="ab-t"><div class="wrap spread">
  <div class="spread-head"><h2 id="ab-t">${t('abilitiesTitle')}</h2></div>
  <div class="spread-body abilities">
    ${[['ab1', 'fig-contours', 1], ['ab2', 'fig-bearing', 2], ['ab3', 'fig-dem', 3]].map(([k, id, n]) => `
      <article class="ability"><figure><div id="${id}"></div><figcaption id="${id}-cap"></figcaption></figure>
      <p class="eyebrow">${t('levelN', { n })}</p><h3>${t(`${k}t`)}</h3><p>${t(`${k}d`)}</p></article>`).join('')}
  </div>
</div></section>

<section class="section rule-top" aria-labelledby="paths-t"><div class="wrap spread">
  <div class="spread-head"><h2 id="paths-t">${t('pathsTitle')}</h2><p class="muted small">${t('pathsLede')}</p></div>
  <div class="spread-body"><div class="paths">
    ${CURRICULUM.paths.map((p) => `<article class="card path-card"><div class="pc-fig" data-fig="${p.fig}"></div><div class="pc-body"><h3><a class="stretched" href="${href('learn')}#path-${p.id}">${L(p.title)}</a></h3><p class="small muted" style="margin:0">${L(p.for)}</p><div class="meta"><span class="chip chip-lens">${icon(p.lens === 'why' ? 'deeper' : 'field')}${t(p.lens === 'why' ? 'lensWhy' : 'lensField')}</span><span class="small muted">${L(p.time)}</span></div></div></article>`).join('')}
  </div><p style="margin-top:var(--s-5)"><a class="link-arrow" href="${href('learn')}">${t('fullCurriculum')} ${icon('arrowR')}</a></p></div>
</div></section>

<section class="section rule-top" aria-labelledby="how-t"><div class="wrap spread">
  <div class="spread-head"><h2 id="how-t">${t('howTitle')}</h2></div>
  <div class="spread-body how">
    <div><h3>${t('how1t')}</h3><p class="muted">${t('how1d')}</p><div class="mini" id="mini-predict"></div></div>
    <div><h3>${t('how2t')}</h3><p class="muted">${t('how2d')}</p><div class="mini" id="mini-linked"></div></div>
    <div><h3>${t('how3t')}</h3><p class="muted">${t('how3d')}</p>
      <div class="mini callout-pending" style="margin:0" data-open-decision="D-P10"><p class="small" style="margin:0"><b>${t('realMapPendingT')}</b><br>${t('realMapPendingD')}</p></div></div>
  </div>
</div></section>

<section class="section rule-top" aria-labelledby="ex-t"><div class="wrap teaser">
  <div><h2 id="ex-t" style="margin:0 0 10px">${t('exploreTeaserT')}</h2><p class="muted">${t('exploreTeaserD')}</p><a class="btn btn-secondary" href="${href('explore')}">${t('openExplore')} ${icon('arrowR', 'icon-sm')}</a></div>
  <div class="figure"><div id="fig-teaser" style="border:1px solid var(--rule)"></div></div>
</div></section>

<section class="section honest" aria-labelledby="hon-t"><div class="wrap spread">
  <div class="spread-head">${icon('info')}</div>
  <div class="spread-body" data-open-decision="D9"><h2 id="hon-t" style="margin-bottom:10px">${t('honestTitle')}</h2><p class="prose">${t('honestBody')}</p><a class="link-arrow" href="${href('about/safety')}">${t('honestLink')} ${icon('arrowR')}</a></div>
</div></section>`;

    // ---------- Hero: flood the island ----------
    const store = createStore({ interval: 20, indexEvery: 5, water: 120, contourMode: 'history', hillshade: true, labels: true, tilt: 62, azimuth: 160, tool: 'pin', ve: 1, names: true, waterName: true });
    const twin = mountTwin(main.querySelector('#hero-twin'), { grid, store, mode: desktop ? 'both' : 'map', preload3D: desktop, orbit: true });
    disposers.push(() => twin.destroy());
    const water = main.querySelector('#water'), wv = main.querySelector('#water-v');
    const marginEl = main.querySelector('#hero-margin'); bindMargin(marginEl);
    const live = main.querySelector('#hero-live');
    const separateAreas = (level) => (level <= 0 ? 1 : isoline(grid, level).filter((f) => lineIsClosed(f) && f.length > 16).length);
    let liveTimer = 0;
    function syncHero() {
      const st = store.get();
      const n = Math.floor(st.water / st.interval);
      wv.textContent = `${st.water} m`;
      water.style.setProperty('--pct', `${(st.water / 420) * 100}%`);
      let text;
      if (st.water > grid.max) text = t('heroLiveFlooded', { w: st.water, n });
      else {
        const areas = separateAreas(st.water);
        text = t(areas === 1 ? 'heroLiveOne' : 'heroLiveMany', { w: st.water, n, a: areas });
      }
      water.setAttribute('aria-valuetext', text);
      clearTimeout(liveTimer); liveTimer = setTimeout(() => { live.textContent = text; }, 400);
      marginEl.innerHTML = mapMargin(st, { compact: !desktop, ve: twin.mode !== 'map' ? 1 : null, maxZ: grid.max });
      sizeScaleBar(marginEl, twin.map.scale);
    }
    water.addEventListener('input', () => store.set({ water: +water.value }));
    disposers.push(store.subscribe(syncHero));
    const cap = main.querySelector('#hero-cap');
    const tg = main.querySelector('#toggle3d');
    const setCap = () => { cap.textContent = twin.mode === 'both' ? t('heroCaption') : twin.mode === '3d' ? t('heroCaption3d') : t('heroCaptionPhone'); };
    if (!desktop && twin.can3D) {
      const label = () => { tg.innerHTML = `${icon('layers', 'icon-sm')} ${twin.mode === '3d' ? t('seeMap') : t('see3d')}`; tg.setAttribute('aria-pressed', String(twin.mode === '3d')); };
      tg.hidden = false;
      tg.addEventListener('click', () => { twin.setMode(twin.mode === '3d' ? 'map' : '3d'); if (twin.mode === '3d') twin.ensure3D(); label(); setCap(); syncHero(); });
      label();
    }
    setCap(); syncHero();

    // ---------- Small figures, all computed from the island ----------
    miniContours(main.querySelector('#fig-contours'), grid);
    main.querySelector('#fig-contours-cap').textContent = `${t('marginScene')} · ${t('marginCI', { v: 20 })}`;
    const brg = miniBearing(main.querySelector('#fig-bearing'), grid);
    main.querySelector('#fig-bearing-cap').textContent = t('bearingCap', { b: brg });
    miniDEM(main.querySelector('#fig-dem'), grid);
    main.querySelector('#fig-dem-cap').textContent = t('demCap');
    for (const el of main.querySelectorAll('[data-fig]')) MINIS[el.dataset.fig](el, grid, { w: 300, h: 150 });
    miniContours(main.querySelector('#fig-teaser'), grid, { w: 600, h: 400, interval: 10 });

    // ---------- How it teaches A: predict, then see ----------
    {
      const el = main.querySelector('#mini-predict');
      const e = meanSlope(grid, { x: 2250, y: 1270 }, { x: 2775, y: 1270 });
      const w = meanSlope(grid, { x: 2250, y: 1270 }, { x: 245, y: 1270 });
      el.innerHTML = `<div id="mp-map"></div><p class="small" style="margin:10px 0 8px" id="mp-q"><b>${t('miniPredictQ')}</b></p>
        <div class="options" role="group" aria-labelledby="mp-q" style="grid-template-columns:1fr 1fr">${['E', 'W'].map((k) => `<button class="option" type="button" data-k="${k}"><span class="key">${t(k === 'E' ? 'dirE' : 'dirW')}</span>${t(k === 'E' ? 'sideE' : 'sideW')}</button>`).join('')}</div><div id="mp-fb" aria-live="polite" style="margin-top:10px"></div>`;
      miniContours(el.querySelector('#mp-map'), grid, { w: 300, h: 140 });
      el.addEventListener('click', (ev) => {
        const b = ev.target.closest('.option'); if (!b) return;
        el.querySelectorAll('.option').forEach((o) => { o.disabled = true; o.classList.toggle('is-correct', o.dataset.k === 'E'); o.classList.toggle('is-incorrect', o === b && b.dataset.k !== 'E'); });
        const ok = b.dataset.k === 'E';
        el.querySelector('#mp-fb').innerHTML = `<div class="feedback ${ok ? 'correct' : 'incorrect'}">${icon(ok ? 'check' : 'cross')}<div><div class="feedback-title">${ok ? t('correct') : t('notQuite')}</div><p class="small">${t('miniPredictFb', { er: num(Math.abs(e.rise)), ed: num(e.run), eg: num(e.deg), wd: num(w.run), wg: num(w.deg) })}</p></div></div>`;
      });
    }

    // ---------- How it teaches B: linked map and profile ----------
    {
      const el = main.querySelector('#mini-linked');
      el.innerHTML = `<div class="view-canvas" id="ml-map" style="height:130px;min-height:0"></div><div id="ml-prof" style="margin-top:8px"></div>
        <label class="control" style="margin-top:4px"><span class="control-label small">${t('miniLinkedR')}</span><input class="range" type="range" min="0" max="1000" value="560" id="ml-r"></label>`;
      const a = { x: 250, y: 1270 }, b = { x: 2850, y: 1270 };
      const prof = profile(grid, a, b, 20);
      const st = createStore({ interval: 20, indexEvery: 5, water: 0, contourMode: 'all', hillshade: false, labels: false, tool: 'none', slice: { a, b }, spotHeights: false, stream: false });
      const map = new ContourMap2D(el.querySelector('#ml-map'), grid, st, { pad: 4 });
      disposers.push(() => map.destroy());
      const r = el.querySelector('#ml-r');
      const upd = () => {
        const u = r.value / 1000; const x = a.x + (b.x - a.x) * u, y = a.y;
        st.set({ pin: { x, y } });
        renderProfile(el.querySelector('#ml-prof'), [{ prof }], { ve: 1, maxH: 120, minH: 90, marker: { d: prof.length * u, z: grid.elevation(x, y) } });
        r.style.setProperty('--pct', `${u * 100}%`);
        r.setAttribute('aria-valuetext', `${Math.round(grid.elevation(x, y))} m`);
      };
      r.addEventListener('input', upd); upd();
      const ro = new ResizeObserver(upd); ro.observe(el.querySelector('#ml-prof'));
      disposers.push(() => ro.disconnect());
    }

    window.__topo = { twin, store, grid }; // inspection hook for the end-to-end tests
    return () => { clearTimeout(liveTimer); disposers.forEach((d) => d()); };
  },
};
