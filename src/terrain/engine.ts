// Terrain engine (prototype). Framework-free: no DOM, no three.js.
// One elevation grid feeds every view (2D map, 3D surface, profile),
// so all representations of a scene are computed from the same numbers.
//
// Conventions:
//   x = easting in metres from the west edge, y = northing in metres from the south edge.
//   Grid rows run north → south (row 0 is the northern edge), like an image.
//   Elevations in metres above the scene's declared datum ("sea level").

export type Pt = { x: number; y: number };
/** A contour polyline, flattened: x0, y0, x1, y1, … */
export type Line = Float32Array;
export type GridMeta = { id: string; synthetic: boolean; crs: string; verticalDatum: string; resolution: string; extent: string; source: string };
export type Contour = { level: number; index: boolean; lines: Line[] };
export type Sample = { d: number; x: number; y: number; z: number };
export type Profile = { length: number; samples: Sample[]; crossings: Sample[] };
export type PointSample = { x: number; y: number; z: number; slopeDeg: number; slopePct: number; aspect: number | null };

export class ElevationGrid {
  readonly nx: number; readonly ny: number; readonly cell: number; readonly data: Float32Array; readonly meta: GridMeta;
  readonly width: number; readonly height: number; readonly min: number; readonly max: number; readonly maxAt: Pt;
  constructor({ nx, ny, cell, data, meta }: { nx: number; ny: number; cell: number; data: Float32Array; meta: GridMeta }) {
    this.nx = nx; this.ny = ny; this.cell = cell; this.data = data; this.meta = meta;
    this.width = (nx - 1) * cell; this.height = (ny - 1) * cell;
    let min = Infinity, max = -Infinity, imax = 0;
    for (let k = 0; k < data.length; k++) {
      const v = data[k]!;
      if (v < min) min = v;
      if (v > max) { max = v; imax = k; }
    }
    this.min = min; this.max = max;
    this.maxAt = this.nodeXY(imax % nx, Math.floor(imax / nx));
  }
  idx(i: number, j: number): number { return j * this.nx + i; }
  node(i: number, j: number): number {
    i = Math.max(0, Math.min(this.nx - 1, i)); j = Math.max(0, Math.min(this.ny - 1, j));
    return this.data[j * this.nx + i]!;
  }
  nodeXY(i: number, j: number): Pt { return { x: i * this.cell, y: this.height - j * this.cell }; }
  /** Bilinear elevation at a map position (metres). */
  elevation(x: number, y: number): number {
    const fi = Math.max(0, Math.min(this.nx - 1.0001, x / this.cell));
    const fj = Math.max(0, Math.min(this.ny - 1.0001, (this.height - y) / this.cell));
    const i = Math.floor(fi), j = Math.floor(fj), u = fi - i, v = fj - j;
    const a = this.node(i, j), b = this.node(i + 1, j), c = this.node(i, j + 1), d = this.node(i + 1, j + 1);
    return a * (1 - u) * (1 - v) + b * u * (1 - v) + c * (1 - u) * v + d * u * v;
  }
  inside(x: number, y: number): boolean { return x >= 0 && y >= 0 && x <= this.width && y <= this.height; }
}

// ---------------------------------------------------------------------------
// Synthetic teaching island (scene.teaching-island), pilot-lesson §3.1.
// 3.0 × 2.0 km, 10 m nodes. Built from simple, documented shapes so every
// feature appears clearly once. The values below were tuned so the measured
// grid matches the lesson's stated numbers; tests/engine.test.mjs verifies them.
// ---------------------------------------------------------------------------
function smoothMax(a: number, b: number, k: number): number {
  const h = Math.max(0, Math.min(1, 0.5 + 0.5 * (a - b) / k));
  return b * (1 - h) + a * h + k * h * (1 - h);
}
function cone(x: number, y: number, cx: number, cy: number, top: number, sxW: number, sxE: number, syS: number, syN: number, soft: number): number {
  const dx = x - cx, dy = y - cy;
  const sx = dx < 0 ? sxW : sxE, sy = dy < 0 ? syS : syN;
  const r = Math.hypot(dx / sx, dy / sy);
  // Soft rounded top, linear flanks (so mean slopes are predictable).
  const rr = Math.sqrt(r * r + soft * soft) - soft;
  return top * (1 - rr);
}
function segDist(px: number, py: number, ax: number, ay: number, bx: number, by: number): { d: number; t: number } {
  const vx = bx - ax, vy = by - ay;
  const t = Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy) / (vx * vx + vy * vy)));
  return { d: Math.hypot(px - ax - t * vx, py - ay - t * vy), t };
}

export const ISLAND = {
  id: 'scene.teaching-island',
  north: { x: 2250, y: 1270, top: 412 },
  south: { x: 2030, y: 610, top: 313 },
  valley: { ax: 1700, ay: 890, bx: 250, by: 830, depth: 34, width: 230 },
  spur: { ax: 2030, ay: 610, bx: 1000, by: 190, lift: 40, width: 200 },
};

export function islandHeight(x: number, y: number, S = ISLAND): number {
  const n = S.north, s = S.south;
  const hN = cone(x, y, n.x, n.y, n.top, 1800, 470, 885, 640, 0.12);
  const hS = cone(x, y, s.x, s.y, s.top, 1250, 470, 520, 600, 0.12);
  let h = smoothMax(hN, hS, 70);
  // West valley: a V-shaped channel cut into the west slope.
  const v = S.valley;
  const dv = segDist(x, y, v.ax, v.ay, v.bx, v.by);
  const headTaper = Math.min(1, dv.t / 0.12);
  const cut = v.depth * headTaper * Math.max(0, 1 - dv.d / v.width);
  if (h > -10) h -= cut;
  // South-west spur: a low ridge running downhill from South Knoll.
  const sp = S.spur;
  const ds = segDist(x, y, sp.ax, sp.ay, sp.bx, sp.by);
  const along = Math.sin(Math.PI * Math.min(1, ds.t * 1.05));
  const q = Math.max(0, 1 - (ds.d / sp.width) ** 2);
  h += sp.lift * along * q;
  // Gentle, low-amplitude irregularity so lines don't look machine-drawn.
  const w = 3.0 * Math.sin(x / 173 + 1.3) * Math.cos(y / 211 - 0.4) + 2.0 * Math.sin((x + y) / 97);
  h += h > 0 ? w * Math.min(1, h / 60) : 0;
  // Shallow sea floor: below 0 m the cones would keep falling; flatten smoothly towards −30 m.
  if (h < 0) h = -30 * (1 - Math.exp(h / 30));
  return h;
}

export function makeIsland(): ElevationGrid {
  const cell = 10, nx = 301, ny = 201;
  const data = new Float32Array(nx * ny);
  const H = (ny - 1) * cell;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) data[j * nx + i] = islandHeight(i * cell, H - j * cell);
  return new ElevationGrid({
    nx, ny, cell, data,
    meta: {
      id: ISLAND.id, synthetic: true, crs: 'Local grid (synthetic), metres', verticalDatum: 'Scene “sea level” (0 m)',
      resolution: '10 m', extent: '3.0 × 2.0 km', source: 'Synthetic teaching terrain, generated',
    },
  });
}

// ---------------------------------------------------------------------------
// Contours: marching squares on the node grid, then segments chained into polylines.
// Returns [{level, index, lines:[[x,y,x,y,...], ...]}]
// ---------------------------------------------------------------------------
export function contourLevels(grid: ElevationGrid, interval: number, base = 0): number[] {
  const levels: number[] = [];
  const start = Math.floor((Math.max(grid.min, 0) - base) / interval + 1) * interval + base;
  for (let z = start; z <= grid.max; z += interval) if (z > 0) levels.push(+z.toFixed(6));
  return levels;
}

export function contours(grid: ElevationGrid, interval: number, { indexEvery = 5, base = 0, levels }: { indexEvery?: number; base?: number; levels?: number[] } = {}): Contour[] {
  return (levels || contourLevels(grid, interval, base)).map((z) => ({
    level: z,
    index: indexEvery > 0 && Math.abs(Math.round((z - base) / interval) % indexEvery) === 0,
    lines: isoline(grid, z),
  }));
}

type XY = [number, number];
export function isoline(grid: ElevationGrid, z: number): Line[] {
  const { nx, ny, data } = grid;
  const segs: [XY, XY][] = [];
  const P = (i: number, j: number) => grid.nodeXY(i, j);
  const lerp = (i0: number, j0: number, i1: number, j1: number): XY => {
    const a = data[j0 * nx + i0]!, b = data[j1 * nx + i1]!;
    const t = (z - a) / (b - a);
    const p = P(i0, j0), q = P(i1, j1);
    return [p.x + (q.x - p.x) * t, p.y + (q.y - p.y) * t];
  };
  for (let j = 0; j < ny - 1; j++) {
    for (let i = 0; i < nx - 1; i++) {
      const a = data[j * nx + i]!, b = data[j * nx + i + 1]!, c = data[(j + 1) * nx + i + 1]!, d = data[(j + 1) * nx + i]!;
      // corners: a=top-left, b=top-right, c=bottom-right, d=bottom-left
      const code = (a >= z ? 8 : 0) | (b >= z ? 4 : 0) | (c >= z ? 2 : 0) | (d >= z ? 1 : 0);
      if (code === 0 || code === 15) continue;
      const T = () => lerp(i, j, i + 1, j), R = () => lerp(i + 1, j, i + 1, j + 1);
      const B = () => lerp(i, j + 1, i + 1, j + 1), L = () => lerp(i, j, i, j + 1);
      const center = (a + b + c + d) / 4;
      switch (code) {
        case 1: case 14: segs.push([L(), B()]); break;
        case 2: case 13: segs.push([B(), R()]); break;
        case 3: case 12: segs.push([L(), R()]); break;
        case 4: case 11: segs.push([T(), R()]); break;
        case 6: case 9: segs.push([T(), B()]); break;
        case 7: case 8: segs.push([L(), T()]); break;
        case 5: // a,c below; b,d above... resolve saddle by centre value
          if (center >= z) { segs.push([L(), T()]); segs.push([B(), R()]); } else { segs.push([T(), R()]); segs.push([L(), B()]); }
          break;
        case 10:
          if (center >= z) { segs.push([T(), R()]); segs.push([L(), B()]); } else { segs.push([L(), T()]); segs.push([B(), R()]); }
          break;
      }
    }
  }
  return chain(segs);
}

function chain(segs: [XY, XY][]): Line[] {
  const key = (p: XY) => Math.round(p[0] * 100) + ',' + Math.round(p[1] * 100);
  const ends = new Map<string, number[]>();
  const used = new Uint8Array(segs.length);
  segs.forEach((s, k) => {
    for (const e of [0, 1]) {
      const kk = key(s[e]);
      if (!ends.has(kk)) ends.set(kk, []);
      ends.get(kk)!.push(k);
    }
  });
  const lines: Line[] = [];
  const next = (p: XY) => {
    const list = ends.get(key(p)) || [];
    for (const k of list) if (!used[k]) return k;
    return -1;
  };
  for (let s0 = 0; s0 < segs.length; s0++) {
    if (used[s0]) continue;
    used[s0] = 1;
    const pts: XY[] = [segs[s0]![0], segs[s0]![1]];
    // extend forward
    for (;;) {
      const tail = pts[pts.length - 1]!;
      const k = next(tail); if (k < 0) break;
      used[k] = 1;
      const s = segs[k]!;
      pts.push(key(s[0]) === key(tail) ? s[1] : s[0]);
    }
    // extend backward
    for (;;) {
      const head = pts[0]!;
      const k = next(head); if (k < 0) break;
      used[k] = 1;
      const s = segs[k]!;
      pts.unshift(key(s[0]) === key(head) ? s[1] : s[0]);
    }
    const flat = new Float32Array(pts.length * 2);
    pts.forEach((p, n) => { flat[2 * n] = p[0]; flat[2 * n + 1] = p[1]; });
    lines.push(flat);
  }
  return lines;
}

export function lineIsClosed(flat: Line): boolean {
  const n = flat.length;
  return n > 4 && Math.hypot(flat[0]! - flat[n - 2]!, flat[1]! - flat[n - 1]!) < 0.5;
}

// ---------------------------------------------------------------------------
// Point analysis: slope by Horn's 3×3 method (as documented for ArcGIS Slope, S27),
// aspect clockwise from north (S28).
// ---------------------------------------------------------------------------
export function gradientAt(grid: ElevationGrid, x: number, y: number, h = grid.cell): { dzdx: number; dzdy: number } {
  const e = (dx: number, dy: number) => grid.elevation(x + dx * h, y + dy * h);
  const a = e(-1, 1), b = e(0, 1), c = e(1, 1), d = e(-1, 0), f = e(1, 0), g = e(-1, -1), hh = e(0, -1), i = e(1, -1);
  const dzdx = ((c + 2 * f + i) - (a + 2 * d + g)) / (8 * h); // east
  const dzdy = ((a + 2 * b + c) - (g + 2 * hh + i)) / (8 * h); // north
  return { dzdx, dzdy };
}

export function sampleAt(grid: ElevationGrid, x: number, y: number): PointSample {
  const z = grid.elevation(x, y);
  const { dzdx, dzdy } = gradientAt(grid, x, y);
  const rise = Math.hypot(dzdx, dzdy);
  const slopeDeg = Math.atan(rise) * 180 / Math.PI;
  // Aspect = direction the slope faces (downhill), clockwise from north.
  let aspect = Math.atan2(-dzdx, -dzdy) * 180 / Math.PI; if (aspect < 0) aspect += 360;
  return { x, y, z, slopeDeg, slopePct: rise * 100, aspect: rise < 1e-4 ? null : aspect };
}

/** Contour level just below/above an elevation for a given interval. */
export function betweenContours(z: number, interval: number): { lo: number; hi: number; on: boolean; onLevel: number } {
  const lo = Math.floor(z / interval) * interval;
  const on = Math.abs(z - Math.round(z / interval) * interval) < Math.max(0.5, interval * 0.03);
  return { lo, hi: lo + interval, on, onLevel: Math.round(z / interval) * interval };
}

// ---------------------------------------------------------------------------
// Profile along a polyline: samples every ≤ cell metres; contour crossings.
// ---------------------------------------------------------------------------
export function profile(grid: ElevationGrid, a: Pt, b: Pt, interval: number): Profile {
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  const n = Math.max(2, Math.ceil(len / (grid.cell / 2)) + 1);
  const samples: Sample[] = [];
  for (let k = 0; k < n; k++) {
    const t = k / (n - 1);
    const x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t;
    samples.push({ d: len * t, x, y, z: grid.elevation(x, y) });
  }
  const crossings: Sample[] = [];
  for (let k = 1; k < samples.length; k++) {
    const p = samples[k - 1]!, q = samples[k]!;
    const lo = Math.min(p.z, q.z), hi = Math.max(p.z, q.z);
    for (let z = Math.ceil(lo / interval) * interval; z < hi; z += interval) {
      if (z <= 0 || z === lo) continue;
      const t = (z - p.z) / (q.z - p.z);
      crossings.push({ d: p.d + (q.d - p.d) * t, z, x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t });
    }
  }
  return { length: len, samples, crossings };
}

// ---------------------------------------------------------------------------
// Raindrop: follow the local downhill gradient (steepest descent) until the sea,
// a pit, or the grid edge.
// ---------------------------------------------------------------------------
export function steepestDescent(grid: ElevationGrid, x: number, y: number, { step = 4, maxSteps = 4000 } = {}): { x: number; y: number; z: number }[] {
  const path = [{ x, y, z: grid.elevation(x, y) }];
  let stalled = 0;
  for (let k = 0; k < maxSteps; k++) {
    const { dzdx, dzdy } = gradientAt(grid, x, y, grid.cell / 2);
    const g = Math.hypot(dzdx, dzdy);
    const z = grid.elevation(x, y);
    if (z <= 0) break;
    if (g < 1e-4) { stalled++; if (stalled > 3) break; }
    x -= (dzdx / (g || 1)) * step; y -= (dzdy / (g || 1)) * step;
    if (!grid.inside(x, y)) break;
    const nz = grid.elevation(x, y);
    // Inside a channel the path can zig-zag across the V; damp by checking descent.
    path.push({ x, y, z: nz });
  }
  return path;
}

// ---------------------------------------------------------------------------
// Hillshade (illumination 0..1), standard formula with Horn gradients.
// Default light from 315° (NW) at 45°, the cartographic convention (S29, S30).
// ---------------------------------------------------------------------------
export function hillshade(grid: ElevationGrid, azimuthDeg = 315, altitudeDeg = 45, zFactor = 1): Float32Array {
  const { nx, ny, cell } = grid;
  const out = new Float32Array(nx * ny);
  const zen = (90 - altitudeDeg) * Math.PI / 180;
  let az = 360 - azimuthDeg + 90; if (az >= 360) az -= 360; az = az * Math.PI / 180;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const e = (di: number, dj: number) => grid.node(i + di, j + dj);
    // Note: j increases southward. "North" neighbour is j-1.
    const a = e(-1, -1), b = e(0, -1), c = e(1, -1), d = e(-1, 0), f = e(1, 0), g = e(-1, 1), h = e(0, 1), ii = e(1, 1);
    const dzdx = (((c + 2 * f + ii) - (a + 2 * d + g)) / (8 * cell)) * zFactor;
    const dzdy = (((g + 2 * h + ii) - (a + 2 * b + c)) / (8 * cell)) * zFactor; // positive = rising southward (Esri's raster convention)
    const slope = Math.atan(Math.hypot(dzdx, dzdy));
    let aspect: number;
    if (dzdx !== 0) { aspect = Math.atan2(dzdy, -dzdx); if (aspect < 0) aspect += 2 * Math.PI; }
    else aspect = dzdy > 0 ? Math.PI / 2 : (dzdy < 0 ? 1.5 * Math.PI : 0);
    const v = Math.cos(zen) * Math.cos(slope) + Math.sin(zen) * Math.sin(slope) * Math.cos(az - aspect);
    out[j * nx + i] = Math.max(0, v);
  }
  return out;
}

/** Mean slope between two points measured on the grid (rise/run). */
export function meanSlope(grid: ElevationGrid, a: Pt, b: Pt): { run: number; rise: number; pct: number; deg: number } {
  const run = Math.hypot(b.x - a.x, b.y - a.y);
  const rise = grid.elevation(b.x, b.y) - grid.elevation(a.x, a.y);
  return { run, rise, pct: (rise / run) * 100, deg: Math.atan2(Math.abs(rise), run) * 180 / Math.PI };
}

export function pointInLine(flat: Line, x: number, y: number): boolean {
  let inside = false;
  for (let i = 0, j = flat.length - 2; i < flat.length; j = i, i += 2) {
    const xi = flat[i]!, yi = flat[i + 1]!, xj = flat[j]!, yj = flat[j + 1]!;
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** Saddle between two summits: the highest level at which one closed contour still encloses both
 *  (found by bisection), located at the closest approach of the two loops just above it. */
export function saddleBetween(grid: ElevationGrid, a: Pt, b: Pt): { x: number; y: number; z: number } {
  const together = (z: number) => isoline(grid, z).some((f) => lineIsClosed(f) && pointInLine(f, a.x, a.y) && pointInLine(f, b.x, b.y));
  let lo = 0, hi = Math.min(grid.elevation(a.x, a.y), grid.elevation(b.x, b.y));
  for (let k = 0; k < 30; k++) { const m = (lo + hi) / 2; if (together(m)) lo = m; else hi = m; }
  const loops = isoline(grid, hi + 0.05).filter(lineIsClosed);
  const la = loops.find((f) => pointInLine(f, a.x, a.y)), lb = loops.find((f) => pointInLine(f, b.x, b.y));
  let best = { d: Infinity, x: 0, y: 0 };
  if (la && lb) for (let i = 0; i < la.length; i += 2) for (let j = 0; j < lb.length; j += 2) {
    const d = Math.hypot(la[i]! - lb[j]!, la[i + 1]! - lb[j + 1]!);
    if (d < best.d) best = { d, x: (la[i]! + lb[j]!) / 2, y: (la[i + 1]! + lb[j + 1]!) / 2 };
  }
  return { x: best.x, y: best.y, z: lo };
}
