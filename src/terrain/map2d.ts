// ContourMap2D: plan view of the elevation grid. Canvas for the raster and linework,
// SVG overlay for interactive marks (pin, slice, raindrops, routes, hotspots).
// Works without WebGL (D-P11). Reads colours only from CSS tokens.
import { contours, hillshade, steepestDescent, type ElevationGrid, type Contour, type Line, type Pt } from './engine.ts';
import type { Store, ViewState } from './store.ts';
// P3-1 (approved 2026-11-27): relief shading strength and floor, kept in step with tokens.css.
export const HILLSHADE_OPACITY = 0.2, HILLSHADE_FLOOR = 0.6;

const SVGNS = 'http://www.w3.org/2000/svg';
const css = (name: string): string => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
function hexToRgb(h: string): [number, number, number] { h = h.replace('#', ''); if (h.length === 3) h = h.split('').map((c) => c + c).join(''); const n = parseInt(h, 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }

export type Palette = Record<string, string>;
export function readPalette(): Palette {
  const keys = ['paper', 'sheet', 'panel', 'ink', 'ink-2', 'rule', 'contour', 'contour-2', 'water', 'water-fill', 'water-fill-strong', 'forest', 'signal', 'correct', 'incorrect', 'focus'];
  const p: Palette = {}; for (const k of keys) p[k] = css('--' + k); return p;
}

// Contour cache per (interval, indexEvery): contours are geometry, not style.
const cache = new Map<string, Contour[]>();
export function getContours(grid: ElevationGrid, interval: number, indexEvery = 5): Contour[] {
  const k = `${grid.meta.id}|${interval}|${indexEvery}`;
  if (!cache.has(k)) cache.set(k, contours(grid, interval, { indexEvery }));
  return cache.get(k)!;
}
let streamCache: { x: number; y: number }[] | null = null;
export function getStream(grid: ElevationGrid, start: Pt): { x: number; y: number }[] {
  if (!streamCache) streamCache = steepestDescent(grid, start.x, start.y);
  return streamCache;
}

export type MapOptions = {
  pad?: number;
  streamStart?: Pt;
  spotHeights?: { x: number; y: number; name?: () => string }[];
  bayLabel?: { x: number; y: number; name: () => string };
  onHotspot?: (id: string) => void;
  onRain?: (w: Pt) => void;
  onSliceEnd?: (slice: ViewState['slice']) => void;
};

export class ContourMap2D {
  readonly el: HTMLElement; readonly grid: ElevationGrid; readonly store: Store; readonly opts: MapOptions;
  readonly canvas: HTMLCanvasElement; readonly svg: SVGSVGElement;
  pal: Palette;
  W = 0; H = 0; dpr = 1; scale = 1; ox = 0; oy = 0;
  private hsCache: Record<number, HTMLCanvasElement> = {};
  private floodCanvas: HTMLCanvasElement | null = null;
  private floodKey: string | null = null;
  private _iso: Map<string, Line[]> | null = null;
  private _kSlice = false;
  private ro: ResizeObserver; private unsub: () => void; private abort: AbortController;
  constructor(el: HTMLElement, grid: ElevationGrid, store: Store, opts: MapOptions = {}) {
    this.el = el; this.grid = grid; this.store = store; this.opts = opts;
    this.canvas = document.createElement('canvas');
    this.svg = document.createElementNS(SVGNS, 'svg') as SVGSVGElement; this.svg.classList.add('overlay');
    el.append(this.canvas, this.svg);
    this.pal = readPalette();
    this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(el);
    this.unsub = store.subscribe(() => this.draw());
    this.abort = new AbortController();
    matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { this.pal = readPalette(); this.floodKey = null; this.draw(); }, { signal: this.abort.signal });
    this.bindPointer();
    this.resize();
  }
  destroy(): void { this.ro.disconnect(); this.unsub(); this.abort.abort(); this.el.replaceChildren(); }

  resize(): void {
    const r = this.el.getBoundingClientRect();
    if (!r.width || !r.height) return;
    this.W = r.width; this.H = r.height;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = Math.round(r.width * dpr); this.canvas.height = Math.round(r.height * dpr);
    this.dpr = dpr;
    this.svg.setAttribute('viewBox', `0 0 ${r.width} ${r.height}`);
    const pad = this.opts.pad ?? 10;
    const s = Math.min((r.width - 2 * pad) / this.grid.width, (r.height - 2 * pad) / this.grid.height);
    this.scale = s;
    this.ox = (r.width - this.grid.width * s) / 2; this.oy = (r.height - this.grid.height * s) / 2;
    this.draw();
  }
  toScreen(x: number, y: number): [number, number] { return [this.ox + x * this.scale, this.oy + (this.grid.height - y) * this.scale]; }
  toWorld(px: number, py: number): Pt { return { x: (px - this.ox) / this.scale, y: this.grid.height - (py - this.oy) / this.scale }; }

  // ---------- raster layers at grid resolution ----------
  hillshadeImage(az: number): HTMLCanvasElement {
    if (this.hsCache[az]) return this.hsCache[az];
    const { nx, ny } = this.grid; const hs = hillshade(this.grid, az, 45);
    const c = document.createElement('canvas'); c.width = nx; c.height = ny;
    const ctx = c.getContext('2d')!; const img = ctx.createImageData(nx, ny);
    for (let k = 0; k < hs.length; k++) {
      // Multiply layer: 255 = no darkening. Normalise so flat ground (cos 45° ≈ 0.707) is untouched.
      const v = Math.max(HILLSHADE_FLOOR, Math.min(1, hs[k]! / 0.7071));
      const g = Math.round(255 * v);
      img.data[4 * k] = g; img.data[4 * k + 1] = g; img.data[4 * k + 2] = g; img.data[4 * k + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    return (this.hsCache[az] = c);
  }
  waterImage(level: number, tint: boolean): HTMLCanvasElement {
    const key = `${level}|${tint}|${this.pal.paper}`;
    if (this.floodKey === key && this.floodCanvas) return this.floodCanvas;
    const { nx, ny, data } = this.grid;
    const c = this.floodCanvas || document.createElement('canvas'); c.width = nx; c.height = ny;
    const ctx = c.getContext('2d')!; const img = ctx.createImageData(nx, ny);
    const paper = hexToRgb(this.pal.paper!), sea = hexToRgb(this.pal['water-fill']!), flood = hexToRgb(this.pal['water-fill-strong']!);
    const tints = TINTS.map(hexToRgb);
    for (let k = 0; k < data.length; k++) {
      const z = data[k]!; let col = paper;
      if (z <= 0) col = sea;
      else if (level > 0 && z < level) col = flood;
      else if (tint) col = tints[Math.min(tints.length - 1, Math.floor(z / 60))]!;
      img.data[4 * k] = col[0]; img.data[4 * k + 1] = col[1]; img.data[4 * k + 2] = col[2]; img.data[4 * k + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    this.floodCanvas = c; this.floodKey = key;
    return c;
  }

  // ---------- drawing ----------
  draw(): void {
    if (!this.W) return;
    const st = this.store.get();
    const ctx = this.canvas.getContext('2d')!;
    const P = this.pal as Record<string, string> & { paper: string }, s = this.scale, dpr = this.dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = P.paper; ctx.fillRect(0, 0, this.W, this.H);
    const gx = this.ox, gy = this.oy, gw = this.grid.width * s, gh = this.grid.height * s;
    const half = this.grid.cell * s / 2;
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(this.waterImage(st.water || 0, !!st.tint), gx - half, gy - half, gw + 2 * half, gh + 2 * half);
    if (st.hillshade) {
      ctx.globalCompositeOperation = 'multiply'; ctx.globalAlpha = HILLSHADE_OPACITY;
      ctx.drawImage(this.hillshadeImage(st.sunAz ?? 315), gx - half, gy - half, gw + 2 * half, gh + 2 * half);
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    }
    // neatline
    ctx.strokeStyle = P.rule!; ctx.lineWidth = 1; ctx.strokeRect(gx + 0.5, gy + 0.5, gw - 1, gh - 1);

    const levels = getContours(this.grid, st.interval, st.indexEvery);
    const maxLevel = st.contourMode === 'history' ? (st.water || 0) : Infinity;
    const hl = new Set(st.highlightLevels || []);
    const dim = st.highlightLevels && st.highlightLevels.length && st.dimOthers;
    const path = (flat: Line) => {
      ctx.beginPath();
      for (let i = 0; i < flat.length; i += 2) {
        const X = gx + flat[i]! * s, Y = gy + (this.grid.height - flat[i + 1]!) * s;
        if (i === 0) ctx.moveTo(X, Y); else ctx.lineTo(X, Y);
      }
    };
    if (st.contourMode !== 'none') {
      for (const c of levels) {
        if (c.level > maxLevel + 1e-6) continue;
        if (hl.has(c.level)) continue;
        ctx.globalAlpha = dim ? 0.45 : 1;
        ctx.strokeStyle = (c.index ? P.contour : P['contour-2'])!;
        ctx.lineWidth = c.index ? 1.3 : 0.7;
        ctx.lineJoin = 'round';
        for (const l of c.lines) { path(l); ctx.stroke(); }
      }
      ctx.globalAlpha = 1;
    }
    // Coastline at 0 m (always, it is the water's edge of the sea)
    ctx.strokeStyle = P.water!; ctx.lineWidth = 1.1;
    for (const l of this.isoCache(0.001)) { path(l); ctx.stroke(); }
    // Stream along the west valley (computed with the raindrop model)
    if (st.stream !== false && this.opts.streamStart) {
      const sp = getStream(this.grid, this.opts.streamStart);
      ctx.strokeStyle = P.water!; ctx.lineWidth = 1.4; ctx.beginPath();
      sp.forEach((p, i) => { const [X, Y] = this.toScreen(p.x, p.y); i ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y); }); ctx.stroke();
    }
    // Highlighted levels: signal, 2× weight, paper halo (never colour alone)
    for (const z of hl) {
      const lines = this.isoCache(z);
      for (const l of lines) { path(l); ctx.strokeStyle = P.paper; ctx.lineWidth = 5; ctx.stroke(); ctx.strokeStyle = P.signal!; ctx.lineWidth = 2.4; ctx.stroke(); }
    }
    // Current water shoreline
    if (st.water > 0 && st.showShoreline !== false) {
      for (const l of this.isoCache(st.water)) { path(l); ctx.strokeStyle = P.paper; ctx.lineWidth = 5; ctx.stroke(); ctx.strokeStyle = P.signal!; ctx.lineWidth = 2.4; ctx.stroke(); }
    }
    // Index labels, reading uphill
    if (st.labels !== false && st.contourMode !== 'none') this.drawLabels(ctx, levels, maxLevel);
    // Spot heights
    if (st.spotHeights !== false && this.opts.spotHeights) {
      ctx.font = `500 12px ${css('--font-mono')}`; ctx.textBaseline = 'middle';
      for (const sh of this.opts.spotHeights) {
        const [X, Y] = this.toScreen(sh.x, sh.y);
        ctx.fillStyle = P.ink!; ctx.beginPath(); ctx.arc(X, Y, 2.2, 0, Math.PI * 2); ctx.fill();
        const txt = String(Math.round(this.grid.elevation(sh.x, sh.y)));
        ctx.lineWidth = 3; ctx.strokeStyle = P.paper; ctx.strokeText(txt, X + 5, Y - 1); ctx.fillText(txt, X + 5, Y - 1);
        if (sh.name && st.names !== false) {
          ctx.font = `600 12px ${css('--font-sans')}`;
          ctx.strokeText(sh.name(), X + 5, Y + 13); ctx.fillText(sh.name(), X + 5, Y + 13);
          ctx.font = `500 12px ${css('--font-mono')}`;
        }
      }
    }
    if (st.waterName && st.names !== false && this.opts.bayLabel) {
      const [X, Y] = this.toScreen(this.opts.bayLabel.x, this.opts.bayLabel.y);
      ctx.font = `italic 500 12px ${css('--font-sans')}`; ctx.fillStyle = P.water!; ctx.textAlign = 'center';
      ctx.fillText(this.opts.bayLabel.name(), X, Y); ctx.textAlign = 'left';
    }
    this.drawOverlay(st);
  }

  isoCache(z: number): Line[] {
    this._iso = this._iso || new Map();
    const k = z.toFixed(3);
    if (!this._iso.has(k)) {
      // Reuse engine isoline via a 1-level contours call
      this._iso.set(k, contours(this.grid, 1, { levels: [z], indexEvery: 0 })[0]!.lines);
      if (this._iso.size > 120) this._iso.delete(this._iso.keys().next().value!);
    }
    return this._iso.get(k)!;
  }

  drawLabels(ctx: CanvasRenderingContext2D, levels: Contour[], maxLevel: number): void {
    const P = this.pal, s = this.scale;
    const minLenPx = 120;
    ctx.font = `600 12px ${css('--font-sans')}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const placed: [number, number][] = [];
    for (const c of levels) {
      if (!c.index || c.level > maxLevel + 1e-6) continue;
      for (const l of c.lines) {
        // measure length in px
        let len = 0; for (let i = 2; i < l.length; i += 2) len += Math.hypot(l[i]! - l[i - 2]!, l[i + 1]! - l[i - 1]!) * s;
        if (len < minLenPx) continue;
        const nLabels = Math.max(1, Math.min(3, Math.floor(len / 520)));
        for (let n = 0; n < nLabels; n++) {
          const target = len * ((n + 0.5) / nLabels + 0.07);
          let acc = 0, idx = 2;
          for (; idx < l.length; idx += 2) { acc += Math.hypot(l[idx]! - l[idx - 2]!, l[idx + 1]! - l[idx - 1]!) * s; if (acc >= target) break; }
          if (idx >= l.length - 2) idx = l.length - 4;
          const x = l[idx]!, y = l[idx + 1]!;
          const [X, Y] = this.toScreen(x, y);
          if (placed.some((p) => Math.hypot(p[0] - X, p[1] - Y) < 46)) continue;
          // tangent in screen space (use a few points for stability)
          const j0 = Math.max(0, idx - 6), j1 = Math.min(l.length - 2, idx + 6);
          const tx = (l[j1]! - l[j0]!) * s, ty = -(l[j1 + 1]! - l[j0 + 1]!) * s;
          let th = Math.atan2(ty, tx);
          // uphill in screen space: gradient (dz/dx, -dz/dy)
          const e = 15; const gxw = this.grid.elevation(x + e, y) - this.grid.elevation(x - e, y), gyw = this.grid.elevation(x, y + e) - this.grid.elevation(x, y - e);
          const ux = gxw, uy = -gyw; // screen uphill
          // text "up" after rotate(th) is (sin th, -cos th)
          if (Math.sin(th) * ux + -Math.cos(th) * uy < 0) th += Math.PI;
          ctx.save(); ctx.translate(X, Y); ctx.rotate(th);
          const txt = String(c.level);
          ctx.lineWidth = 4; ctx.strokeStyle = P.paper!; ctx.strokeText(txt, 0, 0);
          ctx.fillStyle = P.contour!; ctx.fillText(txt, 0, 0);
          ctx.restore();
          placed.push([X, Y]);
        }
      }
    }
    ctx.textAlign = 'left';
  }

  // ---------- SVG overlay ----------
  drawOverlay(st: ViewState): void {
    const P = this.pal;
    const parts: string[] = [];
    const pt = (p: Pt) => this.toScreen(p.x, p.y).map((v) => v.toFixed(1)).join(',');
    const halo = (d: string, color: string | undefined, w: number, extra = '') => `<path d="${d}" fill="none" stroke="${P.paper}" stroke-width="${w + 3}" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`;
    const poly = (pts: Pt[]) => 'M' + pts.map(pt).join('L');
    for (const r of st.routes || []) {
      const d = poly(r.pts);
      parts.push(halo(d, r.active ? P.signal : P.ink, r.active ? 3 : 2, r.active ? '' : 'stroke-dasharray="6 4"'));
      if (r.progress != null) {
        const p = pointAlong(r.pts, r.progress);
        const done = slicePts(r.pts, r.progress);
        parts.push(halo(poly(done), P.signal, 3.5));
        const [X, Y] = this.toScreen(p.x, p.y);
        parts.push(`<circle cx="${X}" cy="${Y}" r="7" fill="${P.sheet}" stroke="${P.signal}" stroke-width="2.5"/>`);
      }
      if (r.label) {
        const end = r.labelAt ? r.labelAt : r.pts[0]!;
        const [X, Y] = this.toScreen(end.x, end.y);
        parts.push(labelTag(X, Y, r.label, r.active ? P.signal : P.ink, P));
      }
    }
    for (const d of st.drops || []) {
      parts.push(halo(poly(d.path), P.water, 2.2));
      const [X, Y] = this.toScreen(d.path[0]!.x, d.path[0]!.y);
      parts.push(`<path d="M${X},${Y - 9} C${X + 5},${Y - 3} ${X + 5},${Y + 3} ${X},${Y + 3} C${X - 5},${Y + 3} ${X - 5},${Y - 3} ${X},${Y - 9}Z" fill="${P.water}" stroke="${P.paper}" stroke-width="1.5"/>`);
      const e = d.path[d.path.length - 1]!; const [EX, EY] = this.toScreen(e.x, e.y);
      parts.push(`<circle cx="${EX}" cy="${EY}" r="3" fill="${P.water}"/>`);
    }
    if (st.slice) {
      const [ax, ay] = this.toScreen(st.slice.a.x, st.slice.a.y), [bx, by] = this.toScreen(st.slice.b.x, st.slice.b.y);
      parts.push(halo(`M${ax},${ay}L${bx},${by}`, P.signal, 2.5));
      parts.push(endTick(ax, ay, 'A', P), endTick(bx, by, 'B', P));
    }
    for (const h of st.hotspots || []) {
      const [X, Y] = this.toScreen(h.x, h.y);
      const sel = (st.selected || []).includes(h.id);
      const stateCol = h.state === 'correct' ? P.correct : h.state === 'incorrect' ? P.incorrect : sel ? P.signal : P.ink;
      parts.push(`<g class="hotspot" data-id="${h.id}" style="cursor:pointer"><circle cx="${X}" cy="${Y}" r="22" fill="transparent"/><circle cx="${X}" cy="${Y}" r="${sel ? 13 : 12}" fill="${sel ? stateCol : P.sheet}" stroke="${stateCol}" stroke-width="2"/><text x="${X}" y="${Y + 4.5}" text-anchor="middle" font-size="13" font-weight="700" fill="${sel ? '#fff' : P.ink}" font-family="Source Sans 3, sans-serif">${h.label}</text></g>`);
    }
    for (const a of st.annotations || []) {
      const [X, Y] = this.toScreen(a.x, a.y);
      const dx = a.dx ?? 30, dy = a.dy ?? -30;
      parts.push(`<path d="M${X},${Y}L${X + dx},${Y + dy}" stroke="${P.ink}" stroke-width="1"/><circle cx="${X}" cy="${Y}" r="2.5" fill="${P.ink}"/>`);
      parts.push(labelTag(X + dx, Y + dy, a.text, a.signal ? P.signal : P.ink, P, dx < 0 ? 'end' : 'start'));
    }
    if (st.pin) {
      const [X, Y] = this.toScreen(st.pin.x, st.pin.y);
      parts.push(pinGlyph(X, Y, P));
    }
    this.svg.innerHTML = parts.join('');
  }

  // ---------- input ----------
  bindPointer(): void {
    const el = this.el;
    let drag: { a?: Pt; pin?: boolean } | null = null;
    const pos = (e: PointerEvent): [number, number] => { const r = el.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    el.addEventListener('pointerdown', (e) => {
      const st = this.store.get();
      const [px, py] = pos(e); const w = this.toWorld(px, py);
      if (!this.grid.inside(w.x, w.y)) return;
      const hs = (e.target as Element | null)?.closest<SVGGElement>('.hotspot');
      if (hs) { this.opts.onHotspot?.(hs.dataset.id!); return; }
      if (st.tool === 'none') return;
      el.setPointerCapture(e.pointerId);
      if (st.tool === 'slice') { drag = { a: w }; this.store.set({ slice: { a: w, b: w } }); }
      else if (st.tool === 'rain') { this.opts.onRain ? this.opts.onRain(w) : this.store.set({ drops: [...(st.drops || []), { path: steepestDescent(this.grid, w.x, w.y) }].slice(-8) }); }
      else { drag = { pin: true }; this.store.set({ pin: w }); }
    });
    el.addEventListener('pointermove', (e) => {
      const st = this.store.get();
      const [px, py] = pos(e); const w = this.toWorld(px, py);
      if (drag?.a) { const a = drag.a, b = clampToGrid(w, this.grid); this.store.set({ slice: { a, b } }); }
      else if (drag?.pin && this.grid.inside(w.x, w.y)) this.store.set({ pin: w });
      else if (e.pointerType === 'mouse' && st.hoverPin && this.grid.inside(w.x, w.y)) this.store.set({ pin: w });
    });
    const end = () => { if (drag?.a) this.opts.onSliceEnd?.(this.store.get().slice); drag = null; };
    el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
    // Keyboard: arrows move the pin, Enter drops rain at the pin, L starts a slice from the pin
    el.tabIndex = 0;
    el.addEventListener('keydown', (e) => {
      const st = this.store.get();
      const p = st.pin || { x: this.grid.width / 2, y: this.grid.height / 2 };
      const step = e.shiftKey ? 200 : 50;
      const mv = ({ ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] } as Record<string, [number, number]>)[e.key];
      if (mv) { e.preventDefault(); const q = clampToGrid({ x: p.x + mv[0], y: p.y + mv[1] }, this.grid); if (st.slice && st.tool === 'slice' && this._kSlice) this.store.set({ slice: { a: st.slice.a, b: q }, pin: q }); else this.store.set({ pin: q }); }
      else if (e.key === 'Enter' && st.tool === 'rain') { e.preventDefault(); this.opts.onRain ? this.opts.onRain(p) : this.store.set({ drops: [...(st.drops || []), { path: steepestDescent(this.grid, p.x, p.y) }] }); }
      else if ((e.key === 'l' || e.key === 'L') && st.tool === 'slice') { e.preventDefault(); if (!this._kSlice) { this._kSlice = true; this.store.set({ slice: { a: p, b: p } }); } else { this._kSlice = false; this.opts.onSliceEnd?.(st.slice); } }
    });
  }
}

export const TINTS: readonly string[] = ['#DCE3D2', '#E6E4CC', '#ECE0C4', '#E8D3B7', '#E2C6AC', '#EDE3D6', '#F6F1EA'];

function clampToGrid(w: Pt, g: ElevationGrid): Pt { return { x: Math.max(0, Math.min(g.width, w.x)), y: Math.max(0, Math.min(g.height, w.y)) }; }
export function pointAlong(pts: Pt[], t: number): Pt {
  const segs: number[] = []; let total = 0;
  for (let i = 1; i < pts.length; i++) { const d = Math.hypot(pts[i]!.x - pts[i - 1]!.x, pts[i]!.y - pts[i - 1]!.y); segs.push(d); total += d; }
  let target = t * total;
  for (let i = 0; i < segs.length; i++) {
    const sg = segs[i]!, p0 = pts[i]!, p1 = pts[i + 1]!;
    if (target <= sg || i === segs.length - 1) { const u = Math.min(1, target / sg); return { x: p0.x + (p1.x - p0.x) * u, y: p0.y + (p1.y - p0.y) * u }; }
    target -= sg;
  }
  return pts[pts.length - 1]!;
}
function slicePts(pts: Pt[], t: number): Pt[] {
  const out: Pt[] = [pts[0]!]; let total = 0; const segs: number[] = [];
  for (let i = 1; i < pts.length; i++) { const d = Math.hypot(pts[i]!.x - pts[i - 1]!.x, pts[i]!.y - pts[i - 1]!.y); segs.push(d); total += d; }
  let target = t * total;
  for (let i = 0; i < segs.length; i++) { const sg = segs[i]!, p1 = pts[i + 1]!; if (target <= sg) { out.push(pointAlong([pts[i]!, p1], target / sg)); return out; } out.push(p1); target -= sg; }
  return out;
}
function esc(s: unknown): string { return String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' } as Record<string, string>)[c]!); }
function labelTag(x: number, y: number, text: string, color: string | undefined, P: Palette, anchor = 'start'): string {
  const w = Math.max(20, text.length * 6.6 + 12), h = 20;
  const rx = anchor === 'end' ? x - w : x;
  return `<g><rect x="${rx}" y="${y - h / 2}" width="${w}" height="${h}" fill="${P.sheet}" stroke="${color}" stroke-width="1"/><text x="${rx + 6}" y="${y + 4.5}" font-size="12.5" font-weight="600" fill="${color}" font-family="Source Sans 3, sans-serif">${esc(text)}</text></g>`;
}
function endTick(x: number, y: number, t: string, P: Palette): string { return `<circle cx="${x}" cy="${y}" r="9" fill="${P.sheet}" stroke="${P.signal}" stroke-width="2"/><text x="${x}" y="${y + 4}" text-anchor="middle" font-size="11" font-weight="700" fill="${P.signal}" font-family="Source Sans 3, sans-serif">${t}</text>`; }
export function pinGlyph(X: number, Y: number, P: Palette): string {
  return `<g pointer-events="none"><circle cx="${X}" cy="${Y}" r="11" fill="none" stroke="${P.paper}" stroke-width="5"/><circle cx="${X}" cy="${Y}" r="11" fill="none" stroke="${P.ink}" stroke-width="2"/><path d="M${X - 17},${Y}H${X - 5}M${X + 5},${Y}H${X + 17}M${X},${Y - 17}V${Y - 5}M${X},${Y + 5}V${Y + 17}" stroke="${P.paper}" stroke-width="4"/><path d="M${X - 17},${Y}H${X - 5}M${X + 5},${Y}H${X + 17}M${X},${Y - 17}V${Y - 5}M${X},${Y + 5}V${Y + 17}" stroke="${P.ink}" stroke-width="1.6"/><circle cx="${X}" cy="${Y}" r="1.8" fill="${P.ink}"/></g>`;
}
