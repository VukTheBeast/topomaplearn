// Small static figures, all computed from the teaching-island grid (no decorative contours).
import { getContours, readPalette, TINTS } from './map2d.ts';
import { hillshade, type ElevationGrid } from './engine.ts';
import type { Palette } from './map2d.ts';

type Frame = { s: number; X: (x: number) => number; Y: (y: number) => number; ox: number; oy: number };
type Size = { w?: number; h?: number };

function canvasFor(el: HTMLElement, w: number, h: number): CanvasRenderingContext2D {
  const c = document.createElement('canvas'); const dpr = Math.min(2, devicePixelRatio || 1);
  c.width = w * dpr; c.height = h * dpr; c.style.width = '100%'; c.style.height = 'auto'; c.style.aspectRatio = `${w}/${h}`;
  el.innerHTML = ''; el.append(c);
  const ctx = c.getContext('2d')!; ctx.scale(dpr, dpr); return ctx;
}
function frame(grid: ElevationGrid, w: number, h: number, pad = 6): Frame {
  const s = Math.min((w - 2 * pad) / grid.width, (h - 2 * pad) / grid.height);
  const ox = (w - grid.width * s) / 2, oy = (h - grid.height * s) / 2;
  return { s, X: (x: number) => ox + x * s, Y: (y: number) => oy + (grid.height - y) * s, ox, oy };
}
function drawContours(ctx: CanvasRenderingContext2D, grid: ElevationGrid, f: Frame, P: Palette, interval = 20, idx = 5): void {
  for (const c of getContours(grid, interval, idx)) {
    ctx.strokeStyle = (c.index ? P.contour : P['contour-2'])!; ctx.lineWidth = c.index ? 1.1 : 0.55;
    for (const l of c.lines) { ctx.beginPath(); for (let i = 0; i < l.length; i += 2) { const x = f.X(l[i]!), y = f.Y(l[i + 1]!); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.stroke(); }
  }
}
function seaRaster(ctx: CanvasRenderingContext2D, grid: ElevationGrid, f: Frame, P: Palette, tint = false, cellStep = 1): void {
  const { nx, ny } = grid;
  const c = document.createElement('canvas'); c.width = nx; c.height = ny;
  const cx = c.getContext('2d')!; const img = cx.createImageData(nx, ny);
  const hex = (h: string): number[] => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  const paper = hex(P.paper!), sea = hex(P['water-fill']!), tints = TINTS.map(hex);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const ii = Math.floor(i / cellStep) * cellStep, jj = Math.floor(j / cellStep) * cellStep;
    const z = grid.node(ii, jj); const k = j * nx + i;
    const col = z <= 0 ? sea : tint ? tints[Math.min(tints.length - 1, Math.floor(z / 60))]! : paper;
    img.data.set([...col, 255], 4 * k);
  }
  cx.putImageData(img, 0, 0);
  ctx.imageSmoothingEnabled = cellStep === 1;
  ctx.drawImage(c, f.ox, f.oy, grid.width * f.s, grid.height * f.s);
}

export function miniContours(el: HTMLElement, grid: ElevationGrid, { w = 300, h = 200, interval = 20 }: Size & { interval?: number } = {}): void {
  const P = readPalette(); const ctx = canvasFor(el, w, h); const f = frame(grid, w, h);
  ctx.fillStyle = P.paper!; ctx.fillRect(0, 0, w, h); seaRaster(ctx, grid, f, P); drawContours(ctx, grid, f, P, interval);
}

/** A grid bearing from A to B drawn on the island, with the value computed from the coordinates. */
export function miniBearing(el: HTMLElement, grid: ElevationGrid, { w = 300, h = 200 }: Size = {}): number {
  const P = readPalette(); const ctx = canvasFor(el, w, h); const f = frame(grid, w, h);
  ctx.fillStyle = P.paper!; ctx.fillRect(0, 0, w, h); seaRaster(ctx, grid, f, P); drawContours(ctx, grid, f, P, 50, 2);
  const A = { x: 900, y: 600 }, B = { x: 2250, y: 1270 };
  const brg = (Math.atan2(B.x - A.x, B.y - A.y) * 180 / Math.PI + 360) % 360;
  // grid north lines
  ctx.strokeStyle = P.rule!; ctx.lineWidth = 1;
  for (let x = 500; x < grid.width; x += 500) { ctx.beginPath(); ctx.moveTo(f.X(x), f.Y(0)); ctx.lineTo(f.X(x), f.Y(grid.height)); ctx.stroke(); }
  ctx.strokeStyle = P.paper!; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(f.X(A.x), f.Y(A.y)); ctx.lineTo(f.X(B.x), f.Y(B.y)); ctx.stroke();
  ctx.strokeStyle = P.signal!; ctx.lineWidth = 2.2; ctx.stroke();
  // angle arc from grid north
  const r = 26; ctx.strokeStyle = P.ink!; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(f.X(A.x), f.Y(A.y)); ctx.lineTo(f.X(A.x), f.Y(A.y) - r - 8); ctx.stroke();
  ctx.beginPath(); ctx.arc(f.X(A.x), f.Y(A.y), r, -Math.PI / 2, -Math.PI / 2 + brg * Math.PI / 180); ctx.stroke();
  ctx.fillStyle = P.ink!; ctx.font = '600 12px "Source Code Pro", monospace';
  ctx.fillText(`${Math.round(brg)}°`, f.X(A.x) + 8, f.Y(A.y) - r - 2);
  for (const [p, t] of [[A, 'A'], [B, 'B']] as const) { ctx.fillStyle = P.sheet!; ctx.strokeStyle = P.signal!; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(f.X(p.x), f.Y(p.y), 8, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.fillStyle = P.signal!; ctx.font = '700 11px "Source Sans 3", sans-serif'; ctx.textAlign = 'center'; ctx.fillText(t, f.X(p.x), f.Y(p.y) + 4); ctx.textAlign = 'left'; }
  return Math.round(brg);
}

/** Elevation cells (100 m) with hillshade and the contours generated from them. */
export function miniDEM(el: HTMLElement, grid: ElevationGrid, { w = 300, h = 200 }: Size = {}): void {
  const P = readPalette(); const ctx = canvasFor(el, w, h); const f = frame(grid, w, h);
  ctx.fillStyle = P.paper!; ctx.fillRect(0, 0, w, h); seaRaster(ctx, grid, f, P, true, 10);
  const hs = hillshade(grid); const { nx, ny } = grid;
  const c = document.createElement('canvas'); c.width = nx; c.height = ny; const cx = c.getContext('2d')!; const img = cx.createImageData(nx, ny);
  for (let k = 0; k < hs.length; k++) { const g = Math.round(255 * Math.max(0.6, Math.min(1, hs[k]! / 0.7071))); img.data.set([g, g, g, 255], 4 * k); }
  cx.putImageData(img, 0, 0);
  ctx.globalCompositeOperation = 'multiply'; ctx.globalAlpha = 0.45; ctx.drawImage(c, f.ox, f.oy, grid.width * f.s, grid.height * f.s); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  ctx.strokeStyle = P.rule!; ctx.lineWidth = 0.5;
  for (let x = 0; x <= grid.width; x += 100) { ctx.beginPath(); ctx.moveTo(f.X(x), f.Y(0)); ctx.lineTo(f.X(x), f.Y(grid.height)); ctx.stroke(); }
  for (let y = 0; y <= grid.height; y += 100) { ctx.beginPath(); ctx.moveTo(f.X(0), f.Y(y)); ctx.lineTo(f.X(grid.width), f.Y(y)); ctx.stroke(); }
  drawContours(ctx, grid, f, P, 100, 1);
}

export function miniRoute(el: HTMLElement, grid: ElevationGrid, { w = 300, h = 200 }: Size = {}): void {
  const P = readPalette(); const ctx = canvasFor(el, w, h); const f = frame(grid, w, h);
  ctx.fillStyle = P.paper!; ctx.fillRect(0, 0, w, h); seaRaster(ctx, grid, f, P); drawContours(ctx, grid, f, P);
  const route = [{ x: 330, y: 1300 }, { x: 900, y: 1330 }, { x: 1500, y: 1290 }, { x: 2250, y: 1270 }];
  ctx.setLineDash([5, 4]); ctx.strokeStyle = P.ink!; ctx.lineWidth = 1.6; ctx.beginPath(); route.forEach((p, i) => i ? ctx.lineTo(f.X(p.x), f.Y(p.y)) : ctx.moveTo(f.X(p.x), f.Y(p.y))); ctx.stroke(); ctx.setLineDash([]);
}
