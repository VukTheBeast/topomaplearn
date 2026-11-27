// Homepage figures: the flooding-island hero, the small island figures and the two
// "how it teaches" demos. Hydrates the markup from src/views/home.ts.
import { t, num } from '../i18n/index.ts';
import { icon } from '../ui/icons.ts';
import { mapMargin, bindMargin, sizeScaleBar } from '../ui/margin.ts';
import { getIsland } from '../terrain/island.ts';
import { isoline, lineIsClosed, profile, meanSlope } from '../terrain/engine.ts';
import { createStore } from '../terrain/store.ts';
import { mountTwin } from '../terrain/twin.ts';
import { ContourMap2D } from '../terrain/map2d.ts';
import { renderProfile } from '../terrain/profile.ts';
import { miniContours, miniBearing, miniDEM, miniRoute } from '../terrain/minis.ts';
import { BP } from '../config.ts';

const MINIS = { route: miniRoute, contours: miniContours, bearing: miniBearing, dem: miniDEM };

export function hydrateHome(main: HTMLElement): () => void {
  const $ = <T extends HTMLElement = HTMLElement>(sel: string) => main.querySelector<T>(sel)!;
  const grid = getIsland();
  const desktop = matchMedia(`(min-width: ${BP.desktop}px)`).matches;
  const disposers: (() => void)[] = [];

  // ---------- Hero: flood the island ----------
  const store = createStore({ interval: 20, indexEvery: 5, water: 120, contourMode: 'history', hillshade: true, labels: true, tilt: 62, azimuth: 160, tool: 'pin', ve: 1, names: true, waterName: true });
  const twin = mountTwin($('#hero-twin'), { grid, store, mode: desktop ? 'both' : 'map', preload3D: desktop, orbit: true });
  disposers.push(() => twin.destroy());
  const water = $<HTMLInputElement>('#water'), wv = $('#water-v');
  const marginEl = $('#hero-margin'); bindMargin(marginEl);
  const live = $('#hero-live');
  const separateAreas = (level: number) => (level <= 0 ? 1 : isoline(grid, level).filter((f) => lineIsClosed(f) && f.length > 16).length);
  let liveTimer: ReturnType<typeof setTimeout> | undefined;
  function syncHero() {
    const st = store.get();
    const n = Math.floor(st.water / st.interval);
    wv.textContent = `${st.water} m`;
    water.style.setProperty('--pct', `${(st.water / 420) * 100}%`);
    let text: string;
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
  const cap = $('#hero-cap');
  const tg = $<HTMLButtonElement>('#toggle3d');
  const setCap = () => { cap.textContent = twin.mode === 'both' ? t('heroCaption') : twin.mode === '3d' ? t('heroCaption3d') : t('heroCaptionPhone'); };
  if (!desktop && twin.can3D) {
    const label = () => { tg.innerHTML = `${icon('layers', 'icon-sm')} ${twin.mode === '3d' ? t('seeMap') : t('see3d')}`; tg.setAttribute('aria-pressed', String(twin.mode === '3d')); };
    tg.hidden = false;
    tg.addEventListener('click', () => { twin.setMode(twin.mode === '3d' ? 'map' : '3d'); if (twin.mode === '3d') void twin.ensure3D(); label(); setCap(); syncHero(); });
    label();
  }
  setCap(); syncHero();

  // ---------- Small figures, all computed from the island ----------
  miniContours($('#fig-contours'), grid);
  $('#fig-contours-cap').textContent = `${t('marginScene')} · ${t('marginCI', { v: 20 })}`;
  const brg = miniBearing($('#fig-bearing'), grid);
  $('#fig-bearing-cap').textContent = t('bearingCap', { b: brg });
  miniDEM($('#fig-dem'), grid);
  $('#fig-dem-cap').textContent = t('demCap');
  for (const el of main.querySelectorAll<HTMLElement>('[data-fig]')) MINIS[el.dataset.fig as keyof typeof MINIS](el, grid, { w: 300, h: 150 });
  miniContours($('#fig-teaser'), grid, { w: 600, h: 400, interval: 10 });

  // ---------- How it teaches A: predict, then see ----------
  {
    const el = $('#mini-predict');
    const e = meanSlope(grid, { x: 2250, y: 1270 }, { x: 2775, y: 1270 });
    const w = meanSlope(grid, { x: 2250, y: 1270 }, { x: 245, y: 1270 });
    el.innerHTML = `<div id="mp-map"></div><p class="small" style="margin:10px 0 8px" id="mp-q"><b>${t('miniPredictQ')}</b></p>
      <div class="options" role="group" aria-labelledby="mp-q" style="grid-template-columns:1fr 1fr">${['E', 'W'].map((k) => `<button class="option" type="button" data-k="${k}"><span class="key">${t(k === 'E' ? 'dirE' : 'dirW')}</span>${t(k === 'E' ? 'sideE' : 'sideW')}</button>`).join('')}</div><div id="mp-fb" aria-live="polite" style="margin-top:10px"></div>`;
    miniContours(el.querySelector<HTMLElement>('#mp-map')!, grid, { w: 300, h: 140 });
    el.addEventListener('click', (ev) => {
      const b = (ev.target as Element).closest<HTMLButtonElement>('.option'); if (!b) return;
      el.querySelectorAll<HTMLButtonElement>('.option').forEach((o) => { o.disabled = true; o.classList.toggle('is-correct', o.dataset.k === 'E'); o.classList.toggle('is-incorrect', o === b && b.dataset.k !== 'E'); });
      const ok = b.dataset.k === 'E';
      el.querySelector('#mp-fb')!.innerHTML = `<div class="feedback ${ok ? 'correct' : 'incorrect'}">${icon(ok ? 'check' : 'cross')}<div><div class="feedback-title">${ok ? t('correct') : t('notQuite')}</div><p class="small">${t('miniPredictFb', { er: num(Math.abs(e.rise)), ed: num(e.run), eg: num(e.deg), wd: num(w.run), wg: num(w.deg) })}</p></div></div>`;
    });
  }

  // ---------- How it teaches B: linked map and profile ----------
  {
    const el = $('#mini-linked');
    el.innerHTML = `<div class="view-canvas" id="ml-map" style="height:130px;min-height:0"></div><div id="ml-prof" style="margin-top:8px"></div>
      <label class="control" style="margin-top:4px"><span class="control-label small">${t('miniLinkedR')}</span><input class="range" type="range" min="0" max="1000" value="560" id="ml-r"></label>`;
    const a = { x: 250, y: 1270 }, b = { x: 2850, y: 1270 };
    const prof = profile(grid, a, b, 20);
    const st = createStore({ interval: 20, indexEvery: 5, water: 0, contourMode: 'all', hillshade: false, labels: false, tool: 'none', slice: { a, b }, spotHeights: false, stream: false });
    const map = new ContourMap2D(el.querySelector<HTMLElement>('#ml-map')!, grid, st, { pad: 4 });
    disposers.push(() => map.destroy());
    const r = el.querySelector<HTMLInputElement>('#ml-r')!;
    const profEl = el.querySelector<HTMLElement>('#ml-prof')!;
    const upd = () => {
      const u = +r.value / 1000; const x = a.x + (b.x - a.x) * u, y = a.y;
      st.set({ pin: { x, y } });
      renderProfile(profEl, [{ prof }], { ve: 1, maxH: 120, minH: 90, marker: { d: prof.length * u, z: grid.elevation(x, y) } });
      r.style.setProperty('--pct', `${u * 100}%`);
      r.setAttribute('aria-valuetext', `${Math.round(grid.elevation(x, y))} m`);
    };
    r.addEventListener('input', upd); upd();
    const ro = new ResizeObserver(upd); ro.observe(profEl);
    disposers.push(() => ro.disconnect());
  }

  window.__topo = { twin, store, grid }; // inspection hook for the end-to-end tests
  return () => { clearTimeout(liveTimer); disposers.forEach((d) => d()); };
}
