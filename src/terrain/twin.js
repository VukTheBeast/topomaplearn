// TerrainTwin (C1): linked 2D map + lazily loaded 3D view of one elevation grid.
import { ContourMap2D } from './map2d.js';
import { steepestDescent } from './engine.js';
import { t } from '../i18n/index.js';

export const ISLAND_FEATURES = {
  spotHeights: [
    { x: 2250, y: 1270, name: () => t('peakN') },
    { x: 1960, y: 600, name: () => t('peakS') },
  ],
  streamStart: { x: 1560, y: 885 },
  bayLabel: { x: 330, y: 700, name: () => t('bay') },
};

let three = null; // module promise, shared by all twins on a page
export function load3D() {
  if (!three) three = import('./terrain3d.js');
  return three;
}

export function mountTwin(root, { grid, store, mode = 'both', allow3D = true, preload3D = false, onPick, onRain, onHotspot, onSliceEnd, orbit = true, hint } = {}) {
  root.classList.add('twin');
  root.innerHTML = `
    <div class="view view-3d"><div class="view-canvas" data-v="3d"><span class="view-label">${t('view3d')}</span><span class="ve-badge" hidden></span>
      <div class="view-3d-placeholder"><div><p class="small muted" style="margin:0 0 10px" data-msg>${t('loading3d')}</p><div class="loading-line" data-bar><i></i></div><button class="btn btn-secondary btn-sm" data-load hidden>${t('load3d')}</button></div></div></div></div>
    <div class="view view-map"><div class="view-canvas" data-v="map"><span class="view-label">${t('viewMap')}</span>${hint ? `<span class="view-hint"><span>${hint}</span></span>` : ''}</div></div>`;
  const mapEl = root.querySelector('[data-v="map"]'), el3 = root.querySelector('[data-v="3d"]');
  const apply = (w) => {
    const st = store.get();
    if (st.tool === 'rain') { onRain ? onRain(w) : store.set({ drops: [...(st.drops || []), { path: steepestDescent(grid, w.x, w.y) }].slice(-8) }); }
    else if (st.tool !== 'none' && st.tool !== 'slice') store.set({ pin: w });
    onPick?.(w);
  };
  const map = new ContourMap2D(mapEl, grid, store, { ...ISLAND_FEATURES, onRain, onHotspot, onSliceEnd });
  const api = { map, t3d: null, mode: null, root };
  const can3D = allow3D && (() => { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; } })();
  api.can3D = can3D;

  api.ensure3D = async () => {
    if (api.t3d || !can3D || api.destroyed) return api.t3d;
    try {
      const mod = await load3D();
      if (api.destroyed || api.t3d) return api.t3d;
      el3.querySelector('.view-3d-placeholder')?.remove();
      api.t3d = new mod.Terrain3D(el3, grid, store, { onPick: apply, orbit });
      const badge = el3.querySelector('.ve-badge');
      const upd = () => { const v = store.get().ve || 1; badge.hidden = false; badge.textContent = t('vex', { v }); };
      store.subscribe(upd); upd();
      root.dispatchEvent(new CustomEvent('twin:3d-ready'));
    } catch (err) {
      console.error(err);
      el3.querySelector('[data-msg]').textContent = t('no3d'); el3.querySelector('[data-bar]').hidden = true;
    }
    return api.t3d;
  };

  api.setMode = (m) => {
    if (!can3D && m !== 'map') m = 'map';
    api.mode = m;
    root.classList.toggle('both', m === 'both');
    root.querySelector('.view-3d').hidden = m === 'map';
    root.querySelector('.view-map').hidden = m === '3d';
    root.dataset.mode = m;
    if (m !== 'map') {
      if (preload3D || api.t3d) api.ensure3D();
      else { const b = el3.querySelector('[data-load]'); if (b) { b.hidden = false; el3.querySelector('[data-bar]').hidden = true; el3.querySelector('[data-msg]').hidden = true; b.onclick = () => { b.hidden = true; el3.querySelector('[data-bar]').hidden = false; el3.querySelector('[data-msg]').hidden = false; api.ensure3D(); }; } }
    }
    requestAnimationFrame(() => { map.resize(); api.t3d?.resize(); });
  };
  // Stack the two views when the figure is not wide enough for side by side.
  const ro = new ResizeObserver(() => { const r = root.getBoundingClientRect(); if (r.height) root.classList.toggle('stack', r.width / r.height < 1.7 && r.width >= 600); });
  ro.observe(root);
  api.destroy = () => {
    api.destroyed = true;
    ro.disconnect(); map.destroy();
    if (api.t3d) { api.t3d.renderer?.forceContextLoss?.(); api.t3d.destroy(); api.t3d = null; }
  };
  if (!can3D) { el3.querySelector('[data-msg]').textContent = t('no3d'); el3.querySelector('[data-bar]').hidden = true; }
  api.setMode(mode);
  return api;
}
