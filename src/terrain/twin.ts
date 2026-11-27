// TerrainTwin (C1): linked 2D map + lazily loaded 3D view of one elevation grid.
import { ContourMap2D, type MapOptions } from './map2d.ts';
import { steepestDescent, type ElevationGrid, type Pt } from './engine.ts';
import type { Store } from './store.ts';
import type { Terrain3D } from './terrain3d.ts';
import { t } from '../i18n/index.ts';

export type TwinMode = 'both' | 'map' | '3d';
export type TwinOptions = {
  grid: ElevationGrid; store: Store; mode?: TwinMode; allow3D?: boolean; preload3D?: boolean; orbit?: boolean; hint?: string;
  onPick?: (w: Pt) => void; onRain?: MapOptions['onRain']; onHotspot?: MapOptions['onHotspot']; onSliceEnd?: MapOptions['onSliceEnd'];
};
export type Twin = {
  readonly root: HTMLElement; readonly map: ContourMap2D; readonly can3D: boolean;
  t3d: Terrain3D | null; mode: TwinMode; destroyed: boolean;
  ensure3D(): Promise<Terrain3D | null>; setMode(m: TwinMode): void; destroy(): void;
};

export const ISLAND_FEATURES = {
  spotHeights: [
    { x: 2250, y: 1270, name: () => t('peakN') },
    { x: 1960, y: 600, name: () => t('peakS') },
  ],
  streamStart: { x: 1560, y: 885 },
  bayLabel: { x: 330, y: 700, name: () => t('bay') },
};

let three: Promise<typeof import('./terrain3d.ts')> | null = null; // module promise, shared by all twins on a page
export function load3D(): Promise<typeof import('./terrain3d.ts')> {
  if (!three) three = import('./terrain3d.ts');
  return three;
}

export function mountTwin(root: HTMLElement, { grid, store, mode = 'both', allow3D = true, preload3D = false, onPick, onRain, onHotspot, onSliceEnd, orbit = true, hint }: TwinOptions): Twin {
  root.classList.add('twin');
  root.innerHTML = `
    <div class="view view-3d"><div class="view-canvas" data-v="3d"><span class="view-label">${t('view3d')}</span><span class="ve-badge" hidden></span>
      <div class="view-3d-placeholder"><div><p class="small muted" style="margin:0 0 10px" data-msg>${t('loading3d')}</p><div class="loading-line" data-bar><i></i></div><button class="btn btn-secondary btn-sm" data-load hidden>${t('load3d')}</button></div></div></div></div>
    <div class="view view-map"><div class="view-canvas" data-v="map"><span class="view-label">${t('viewMap')}</span>${hint ? `<span class="view-hint"><span>${hint}</span></span>` : ''}</div></div>`;
  const mapEl = root.querySelector<HTMLElement>('[data-v="map"]')!, el3 = root.querySelector<HTMLElement>('[data-v="3d"]')!;
  const q = <T extends HTMLElement = HTMLElement>(sel: string) => el3.querySelector<T>(sel)!;
  const apply = (w: Pt) => {
    const st = store.get();
    if (st.tool === 'rain') { onRain ? onRain(w) : store.set({ drops: [...(st.drops || []), { path: steepestDescent(grid, w.x, w.y) }].slice(-8) }); }
    else if (st.tool !== 'none' && st.tool !== 'slice') store.set({ pin: w });
    onPick?.(w);
  };
  const map = new ContourMap2D(mapEl, grid, store, { ...ISLAND_FEATURES, onRain, onHotspot, onSliceEnd });
  const can3D = allow3D && (() => { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; } })();
  const api: Twin = { map, t3d: null, mode, root, can3D, destroyed: false, ensure3D, setMode, destroy };

  async function ensure3D(): Promise<Terrain3D | null> {
    if (api.t3d || !can3D || api.destroyed) return api.t3d;
    try {
      const mod = await load3D();
      if (api.destroyed || api.t3d) return api.t3d;
      el3.querySelector('.view-3d-placeholder')?.remove();
      api.t3d = new mod.Terrain3D(el3, grid, store, { onPick: apply, orbit });
      const badge = q('.ve-badge');
      const upd = () => { const v = store.get().ve || 1; badge.hidden = false; badge.textContent = t('vex', { v }); };
      store.subscribe(upd); upd();
      root.dispatchEvent(new CustomEvent('twin:3d-ready'));
    } catch (err) {
      console.error(err);
      q('[data-msg]').textContent = t('no3d'); q('[data-bar]').hidden = true;
    }
    return api.t3d;
  }

  function setMode(m: TwinMode): void {
    if (!can3D && m !== 'map') m = 'map';
    api.mode = m;
    root.classList.toggle('both', m === 'both');
    root.querySelector<HTMLElement>('.view-3d')!.hidden = m === 'map';
    root.querySelector<HTMLElement>('.view-map')!.hidden = m === '3d';
    root.dataset.mode = m;
    if (m !== 'map') {
      if (preload3D || api.t3d) void ensure3D();
      else { const b = el3.querySelector<HTMLButtonElement>('[data-load]'); if (b) { b.hidden = false; q('[data-bar]').hidden = true; q('[data-msg]').hidden = true; b.onclick = () => { b.hidden = true; q('[data-bar]').hidden = false; q('[data-msg]').hidden = false; void ensure3D(); }; } }
    }
    requestAnimationFrame(() => { map.resize(); api.t3d?.resize(); });
  }
  // Stack the two views when the figure is not wide enough for side by side.
  const ro = new ResizeObserver(() => { const r = root.getBoundingClientRect(); if (r.height) root.classList.toggle('stack', r.width / r.height < 1.7 && r.width >= 600); });
  ro.observe(root);
  function destroy(): void {
    api.destroyed = true;
    ro.disconnect(); map.destroy();
    if (api.t3d) { api.t3d.renderer.forceContextLoss(); api.t3d.destroy(); api.t3d = null; }
  }
  if (!can3D) { q('[data-msg]').textContent = t('no3d'); q('[data-bar]').hidden = true; }
  setMode(mode);
  return api;
}
