// Terrain3D: WebGL view of the same elevation grid, loaded on demand (D-P11).
// This module is only ever imported dynamically; nothing else depends on three.js.
import * as THREE from 'three';
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import { hillshade, isoline, type ElevationGrid, type Line, type Pt } from './engine.ts';
import type { Store } from './store.ts';
import type { Palette } from './map2d.ts';
import { getContours, readPalette, HILLSHADE_OPACITY, HILLSHADE_FLOOR } from './map2d.ts';

const toLin = (c: number): number => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const rgb = (hex: string): [number, number, number] => { const n = parseInt(hex.replace('#', ''), 16); return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; };

export function webglAvailable(): boolean {
  try { const c = document.createElement('canvas'); return !!(window.WebGL2RenderingContext && c.getContext('webgl2')) || !!c.getContext('webgl'); } catch { return false; }
}

export type Terrain3DOptions = { preserve?: boolean; step?: number; pad?: number; orbit?: boolean; onPick?: (w: Pt) => void };
type V3 = [number, number, number];

export class Terrain3D {
  readonly el: HTMLElement; readonly grid: ElevationGrid; readonly store: Store; readonly opts: Terrain3DOptions;
  pal: Palette;
  readonly renderer: THREE.WebGLRenderer; readonly scene: THREE.Scene; readonly camera: THREE.OrthographicCamera;
  readonly W2: number; readonly H2: number; readonly step: number;
  private lineMats: LineMaterial[] = [];
  private groups: Record<string, LineSegments2> = {};
  private cols = 0; private rows = 0;
  private hs!: Float32Array;
  private terrainGeo!: THREE.BufferGeometry;
  private terrain!: THREE.Mesh;
  private sides!: THREE.Mesh;
  private waterTop!: THREE.Mesh;
  private ruler!: THREE.Group;
  private curtainMesh: THREE.Mesh | null = null;
  private pin: THREE.Sprite | null = null;
  private ve = 0; private base = 0; private lift = 0; private pxPerM = 1;
  private Wpx = 0; private Hpx = 0;
  private sunAz: number | null = null;
  private sideKey: string | null = null; private shadeKey: string | null = null;
  private _iso: Map<string, Line[]> | null = null;
  private _raf = 0;
  private ro: ResizeObserver; private unsub: () => void;
  constructor(el: HTMLElement, grid: ElevationGrid, store: Store, opts: Terrain3DOptions = {}) {
    this.el = el; this.grid = grid; this.store = store; this.opts = opts;
    this.pal = readPalette();
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, preserveDrawingBuffer: !!opts.preserve });
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    this.renderer.setClearColor(new THREE.Color(this.pal.paper));
    el.appendChild(this.renderer.domElement);
    this.scene = new THREE.Scene();
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -20000, 20000);
    this.W2 = grid.width / 2; this.H2 = grid.height / 2;
    this.step = opts.step || (Math.min(window.innerWidth, window.innerHeight) < 600 ? 2 : 1);
    this.buildTerrain();
    this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(el);
    this.unsub = store.subscribe(() => this.update());
    this.bindPointer();
    this.resize();
  }
  destroy(): void { this.ro.disconnect(); this.unsub(); this.renderer.dispose(); this.renderer.domElement.remove(); }

  // grid → three coordinates
  P(x: number, y: number, z: number): V3 { return [x - this.W2, z * this.ve, this.H2 - y]; }

  buildTerrain(): void {
    const g = this.grid, s = this.step;
    const cols = Math.floor((g.nx - 1) / s) + 1, rows = Math.floor((g.ny - 1) / s) + 1;
    this.cols = cols; this.rows = rows;
    const pos = new Float32Array(cols * rows * 3), col = new Float32Array(cols * rows * 3);
    const idx: number[] = [];
    for (let r = 0; r < rows - 1; r++) for (let c = 0; c < cols - 1; c++) {
      const a = r * cols + c, b = a + 1, d = a + cols, e = d + 1;
      idx.push(a, d, b, b, d, e);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.setIndex(idx);
    this.hs = hillshade(g, 315, 45);
    this.terrainGeo = geo;
    const mat = new THREE.MeshBasicMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1, side: THREE.DoubleSide });
    this.terrain = new THREE.Mesh(geo, mat);
    this.scene.add(this.terrain);
    this.sides = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));
    this.scene.add(this.sides);
    this.waterTop = new THREE.Mesh(new THREE.PlaneGeometry(g.width, g.height), new THREE.MeshBasicMaterial({ color: new THREE.Color(this.pal['water-fill-strong']), transparent: true, opacity: 0.62, depthWrite: false }));
    this.waterTop.rotation.x = -Math.PI / 2; this.waterTop.renderOrder = 2;
    this.scene.add(this.waterTop);
    this.ruler = new THREE.Group(); this.scene.add(this.ruler);
  }

  setVE(ve: number): void {
    if (this.ve === ve) return;
    this.ve = ve;
    const g = this.grid, s = this.step, pos = this.terrainGeo.attributes.position!.array as Float32Array;
    let k = 0;
    for (let r = 0; r < this.rows; r++) for (let c = 0; c < this.cols; c++) {
      const i = Math.min(g.nx - 1, c * s), j = Math.min(g.ny - 1, r * s);
      const p = g.nodeXY(i, j); const z = g.node(i, j);
      const [X, Y, Z] = this.P(p.x, p.y, z);
      pos[k++] = X; pos[k++] = Y; pos[k++] = Z;
    }
    this.terrainGeo.attributes.position!.needsUpdate = true;
    this.terrainGeo.computeBoundingSphere(); this.terrainGeo.computeBoundingBox();
    this.base = (g.min - 40) * ve;
    this.buildRuler();
    this.sideKey = null;
  }

  shade(strength: number): void {
    const key = strength.toFixed(3) + this.pal.paper;
    if (this.shadeKey === key) return; this.shadeKey = key;
    const g = this.grid, s = this.step, colA = this.terrainGeo.attributes.color!.array as Float32Array;
    const paper = rgb(this.pal.paper!), sea = rgb(this.pal['water-fill']!);
    let k = 0;
    for (let r = 0; r < this.rows; r++) for (let c = 0; c < this.cols; c++) {
      const i = Math.min(g.nx - 1, c * s), j = Math.min(g.ny - 1, r * s);
      const z = g.node(i, j), h = Math.max(HILLSHADE_FLOOR, Math.min(1, this.hs[j * g.nx + i]! / 0.7071));
      const m = 1 - strength + strength * h;
      const base = z <= 0 ? sea : paper;
      colA[k++] = toLin(base[0] * m); colA[k++] = toLin(base[1] * m); colA[k++] = toLin(base[2] * m);
    }
    this.terrainGeo.attributes.color!.needsUpdate = true;
  }

  buildSides(level: number): void {
    const key = `${level}|${this.ve}`; if (this.sideKey === key) return; this.sideKey = key;
    const g = this.grid, pos: number[] = [], col: number[] = [];
    const earth = rgb(this.pal.panel!).map((v) => toLin(v * 0.86)), earthTop = rgb(this.pal.panel!).map((v) => toLin(v * 0.95)), wat = rgb(this.pal['water-fill-strong']!).map(toLin);
    const sidesList: [number, number][][] = [
      Array.from({ length: Math.ceil(g.nx / this.step) }, (_, n) => [Math.min(g.nx - 1, n * this.step), g.ny - 1]),
      Array.from({ length: Math.ceil(g.ny / this.step) }, (_, n) => [g.nx - 1, Math.min(g.ny - 1, n * this.step)]),
      Array.from({ length: Math.ceil(g.nx / this.step) }, (_, n) => [Math.min(g.nx - 1, n * this.step), 0]),
      Array.from({ length: Math.ceil(g.ny / this.step) }, (_, n) => [0, Math.min(g.ny - 1, n * this.step)]),
    ];
    for (const side of sidesList) {
      for (let n = 1; n < side.length; n++) {
        const [i0, j0] = side[n - 1]!, [i1, j1] = side[n]!;
        const p0 = g.nodeXY(i0, j0), p1 = g.nodeXY(i1, j1);
        const z0 = g.node(i0, j0) * this.ve, z1 = g.node(i1, j1) * this.ve;
        const A = [p0.x - this.W2, this.H2 - p0.y], B = [p1.x - this.W2, this.H2 - p1.y];
        const push = (ya0: number, ya1: number, yb0: number, yb1: number, c0: number[], c1: number[]) => {
          pos.push(A[0]!, ya0, A[1]!, B[0]!, yb0, B[1]!, A[0]!, ya1, A[1]!, B[0]!, yb0, B[1]!, B[0]!, yb1, B[1]!, A[0]!, ya1, A[1]!);
          col.push(...c0, ...c0, ...c1, ...c0, ...c1, ...c1);
        };
        push(this.base, z0, this.base, z1, earth, earthTop);
        const L = level * this.ve;
        if (L > z0 || L > z1) push(Math.min(z0, L), Math.max(z0, L), Math.min(z1, L), Math.max(z1, L), wat, wat);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    this.sides.geometry.dispose(); this.sides.geometry = geo;
  }

  buildRuler(): void {
    for (const c of [...this.ruler.children]) { this.ruler.remove(c); (c as THREE.Mesh).geometry?.dispose?.(); }
    const x = -this.W2 - 40, z = this.H2 + 40;
    const pts = [x, 0, z, x, 400 * this.ve, z];
    for (let h = 0; h <= 400; h += 100) pts.push(x, h * this.ve, z, x - 30, h * this.ve, z);
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    this.ruler.add(new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: new THREE.Color(this.pal.ink) })));
    for (let h = 0; h <= 400; h += 100) {
      const spr = textSprite(h === 0 ? '0 m' : String(h), this.pal);
      spr.position.set(x - 90, h * this.ve, z); this.ruler.add(spr);
    }
  }

  lineSet(name: string, segments: number[] | null, color?: string, width = 1, order = 3): void {
    let obj = this.groups[name];
    if (!segments || !segments.length) { if (obj) obj.visible = false; return; }
    if (!obj) {
      const mat = new LineMaterial({ color: new THREE.Color(color).getHex(), linewidth: width, worldUnits: false, transparent: true, depthTest: true });
      this.lineMats.push(mat);
      obj = new LineSegments2(new LineSegmentsGeometry(), mat);
      obj.renderOrder = order; this.groups[name] = obj; this.scene.add(obj);
    }
    obj.visible = true;
    obj.material.color.set(color ?? 0); obj.material.linewidth = width;
    obj.geometry.dispose(); obj.geometry = new LineSegmentsGeometry(); obj.geometry.setPositions(segments);
    obj.computeLineDistances();
  }

  flatToSegs(lines: Line[], zFn: (x: number, y: number) => number, out: number[] = []): number[] {
    for (const l of lines) for (let i = 2; i < l.length; i += 2) {
      const x0 = l[i - 2]!, y0 = l[i - 1]!, x1 = l[i]!, y1 = l[i + 1]!;
      const a = this.P(x0, y0, zFn(x0, y0)), b = this.P(x1, y1, zFn(x1, y1));
      out.push(a[0], a[1] + this.lift, a[2], b[0], b[1] + this.lift, b[2]);
    }
    return out;
  }
  ptsToSegs(pts: Pt[], out: number[] = []): number[] {
    for (let i = 1; i < pts.length; i++) {
      const p = pts[i - 1]!, q = pts[i]!;
      const a = this.P(p.x, p.y, this.grid.elevation(p.x, p.y)), b = this.P(q.x, q.y, this.grid.elevation(q.x, q.y));
      out.push(a[0], a[1] + this.lift * 1.5, a[2], b[0], b[1] + this.lift * 1.5, b[2]);
    }
    return out;
  }

  update(): void {
    const st = this.store.get(), g = this.grid, P = this.pal;
    this.setVE(st.ve || 1);
    this.lift = 2.5 * this.ve;
    const tilt = st.tilt ?? 60;
    const az = st.sunAz ?? 315;
    if (az !== this.sunAz) { this.sunAz = az; this.hs = hillshade(g, az, 45); this.shadeKey = null; }
    // P3-1: at tilt 0 the surface is shaded exactly like the 2D map; tilting adds shading for depth.
    this.shade(HILLSHADE_OPACITY + 0.32 * Math.min(1, tilt / 60));
    const level = Math.max(0, st.water || 0);
    this.buildSides(level);
    this.waterTop.position.y = level * this.ve + 0.2;
    // Contours (same polylines as the 2D map)
    const levels = getContours(g, st.interval, st.indexEvery);
    const maxLevel = st.contourMode === 'history' ? level : Infinity;
    const hl = new Set(st.highlightLevels || []);
    const idx: number[] = [], inter: number[] = [];
    if (st.contourMode !== 'none') for (const c of levels) {
      if (c.level > maxLevel + 1e-6 || hl.has(c.level)) continue;
      this.flatToSegs(c.lines, () => c.level, c.index ? idx : inter);
    }
    this.lineSet('inter', inter, P['contour-2'], 1.1);
    this.lineSet('index', idx, P.contour, 2.0);
    this.lineSet('coast', this.flatToSegs(this.iso(0.001), () => 0), P.water, 1.4);
    const hlSegs: number[] = []; for (const z of hl) this.flatToSegs(this.iso(z), () => z, hlSegs);
    if (level > 0 && st.showShoreline !== false) this.flatToSegs(this.iso(level), () => level, hlSegs);
    this.lineSet('signal', hlSegs, P.signal, 3.2, 5);
    // Marks
    const drops: number[] = []; for (const d of st.drops || []) this.ptsToSegs(d.path, drops);
    this.lineSet('drops', drops, P.water, 3, 6);
    const routes: number[] = [], active: number[] = [];
    for (const r of st.routes || []) this.ptsToSegs(r.pts, r.active ? active : routes);
    this.lineSet('routes', routes, P.ink, 2, 6);
    this.lineSet('routeActive', active, P.signal, 3, 6);
    if (st.slice && Math.hypot(st.slice.b.x - st.slice.a.x, st.slice.b.y - st.slice.a.y) > 20) {
      const n = 120, pts: Pt[] = [];
      for (let k = 0; k <= n; k++) { const t = k / n; pts.push({ x: st.slice.a.x + (st.slice.b.x - st.slice.a.x) * t, y: st.slice.a.y + (st.slice.b.y - st.slice.a.y) * t }); }
      this.lineSet('slice', this.ptsToSegs(pts), P.signal, 3.2, 7);
      this.curtain(pts);
    } else { this.lineSet('slice', null); if (this.curtainMesh) this.curtainMesh.visible = false; }
    this.placePin(st.pin);
    this.ruler.visible = tilt > 8;
    this.placeCamera(tilt, st.azimuth ?? 200);
    // Orthographic sprites are sized in world units: convert from screen pixels.
    const k = 1 / this.pxPerM;
    if (this.pin) this.pin.scale.set(48 * k, 48 * k, 1);
    for (const c of this.ruler.children) if ((c as THREE.Sprite).isSprite) { c.scale.set(96 * k, 28 * k, 1); c.position.x = -this.W2 - 40 - 58 * k; }
    this.render();
  }

  iso(z: number): Line[] {
    this._iso = this._iso || new Map(); const k = z.toFixed(3);
    if (!this._iso.has(k)) { this._iso.set(k, isoline(this.grid, z)); if (this._iso.size > 120) this._iso.delete(this._iso.keys().next().value!); }
    return this._iso.get(k)!;
  }

  curtain(pts: Pt[]): void {
    const pos: number[] = [];
    for (let i = 1; i < pts.length; i++) {
      const p = pts[i - 1]!, q = pts[i]!;
      const a = this.P(p.x, p.y, this.grid.elevation(p.x, p.y)), b = this.P(q.x, q.y, this.grid.elevation(q.x, q.y));
      pos.push(a[0], this.base, a[2], b[0], this.base, b[2], a[0], a[1], a[2], b[0], this.base, b[2], b[0], b[1], b[2], a[0], a[1], a[2]);
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    if (!this.curtainMesh) {
      this.curtainMesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: new THREE.Color(this.pal.signal), transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false }));
      this.curtainMesh.renderOrder = 8; this.scene.add(this.curtainMesh);
    } else { this.curtainMesh.geometry.dispose(); this.curtainMesh.geometry = geo; }
    this.curtainMesh.visible = true;
  }

  placePin(pin: Pt | null | undefined): void {
    if (!pin) { if (this.pin) this.pin.visible = false; return; }
    if (!this.pin) {
      this.pin = pinSprite(this.pal); this.scene.add(this.pin);
    }
    const [X, Y, Z] = this.P(pin.x, pin.y, this.grid.elevation(pin.x, pin.y));
    this.pin.position.set(X, Y + this.lift, Z); this.pin.visible = true;
  }

  placeCamera(tiltDeg: number, azDeg: number): void {
    // At tilt 0 the view must be exactly the map: north up. Blend the azimuth toward 180° (camera south, looking north).
    const blend = Math.min(1, tiltDeg / 25);
    const az = (180 + (azDeg - 180) * blend) * Math.PI / 180;
    const phi = Math.max(0.0001, tiltDeg) * Math.PI / 180;
    const dir = new THREE.Vector3(Math.sin(phi) * Math.sin(az), Math.cos(phi), Math.sin(phi) * -Math.cos(az));
    const target = new THREE.Vector3(0, 0, 0);
    const R = 8000;
    this.camera.position.copy(target).addScaledVector(dir, R);
    const fwd = new THREE.Vector3(-Math.sin(az), 0, Math.cos(az)); // horizontal look direction
    const up = new THREE.Vector3(0, 1, 0).multiplyScalar(Math.sin(phi)).addScaledVector(fwd, Math.cos(phi)).normalize();
    this.camera.up.copy(up); this.camera.lookAt(target);
    this.camera.updateMatrixWorld();
    // Fit the block (terrain box + plinth) into the viewport with the same padding as the 2D map.
    const box: THREE.Vector3[] = [];
    for (const x of [-this.W2, this.W2]) for (const z of [-this.H2, this.H2]) for (const y of [this.base, Math.max(this.grid.max * this.ve, (this.store.get().water || 0) * this.ve)]) box.push(new THREE.Vector3(x, tiltDeg < 1 ? 0 : y, z));
    const inv = this.camera.matrixWorldInverse;
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const v of box) { const p = v.clone().applyMatrix4(inv); minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x); minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y); }
    const pad = this.opts.pad ?? 10;
    const w = maxX - minX, h = maxY - minY;
    const rulerPx = tiltDeg < 1 ? 0 : 64; // room for the elevation ruler on the left
    const s = Math.min((this.Wpx - 2 * pad - rulerPx) / w, (this.Hpx - 2 * pad) / h); // px per metre
    this.pxPerM = s;
    const cx = (minX + maxX) / 2 - rulerPx / 2 / s, cy = (minY + maxY) / 2;
    const hw = this.Wpx / 2 / s, hh = this.Hpx / 2 / s;
    Object.assign(this.camera, { left: cx - hw, right: cx + hw, top: cy + hh, bottom: cy - hh });
    this.camera.updateProjectionMatrix();
  }

  resize(): void {
    const r = this.el.getBoundingClientRect(); if (!r.width || !r.height) return;
    this.Wpx = r.width; this.Hpx = r.height;
    this.renderer.setSize(r.width, r.height, false);
    this.renderer.domElement.style.width = '100%'; this.renderer.domElement.style.height = '100%';
    for (const m of this.lineMats) m.resolution.set(r.width, r.height);
    this.update();
  }
  render(): void {
    if (this._raf) return;
    this._raf = requestAnimationFrame(() => { this._raf = 0; for (const m of this.lineMats) m.resolution.set(this.Wpx, this.Hpx); this.renderer.render(this.scene, this.camera); });
  }

  pick(clientX: number, clientY: number): Pt | null {
    const r = this.renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    const ray = new THREE.Raycaster(); ray.setFromCamera(ndc, this.camera);
    const hit = ray.intersectObject(this.terrain, false)[0];
    if (!hit) return null;
    return { x: hit.point.x + this.W2, y: this.H2 - hit.point.z };
  }
  /** Screen position (CSS px, relative to the canvas) of a map point; used by tests to verify 2D/3D agreement. */
  project(x: number, y: number): [number, number] {
    const [X, Y, Z] = this.P(x, y, this.grid.elevation(x, y));
    const v = new THREE.Vector3(X, Y, Z).project(this.camera);
    return [(v.x + 1) / 2 * this.Wpx, (1 - v.y) / 2 * this.Hpx];
  }

  bindPointer(): void {
    const el = this.renderer.domElement; let down: { x: number; y: number; az: number; moved: boolean } | null = null;
    el.style.touchAction = 'none';
    el.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY, az: this.store.get().azimuth ?? 200, moved: false }; el.setPointerCapture(e.pointerId); });
    el.addEventListener('pointermove', (e) => {
      if (!down) return;
      const dx = e.clientX - down.x;
      if (Math.abs(dx) > 4) down.moved = true;
      if (down.moved && (this.store.get().tilt ?? 60) > 3 && this.opts.orbit !== false) this.store.set({ azimuth: (down.az - dx * 0.4 + 360) % 360 });
    });
    el.addEventListener('pointerup', (e) => {
      if (down && !down.moved) { const w = this.pick(e.clientX, e.clientY); if (w) this.opts.onPick?.(w); }
      down = null;
    });
  }
}

function textSprite(text: string, P: Palette): THREE.Sprite {
  const c = document.createElement('canvas'); const dpr = 2; c.width = 96 * dpr; c.height = 28 * dpr;
  const ctx = c.getContext('2d')!; ctx.scale(dpr, dpr);
  ctx.font = '600 13px "Source Sans 3", sans-serif'; ctx.fillStyle = P.ink!; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
  ctx.fillText(text, 90, 14);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, sizeAttenuation: false, depthTest: false, transparent: true }));
  spr.renderOrder = 20; spr.center.set(0.5, 0.5);
  return spr;
}
function pinSprite(P: Palette): THREE.Sprite {
  const c = document.createElement('canvas'); const S = 96; c.width = S; c.height = S;
  const ctx = c.getContext('2d')!; const m = S / 2;
  const ring = (w: number, col = '') => { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); ctx.arc(m, m, 22, 0, Math.PI * 2); ctx.stroke(); };
  const cross = (w: number, col = '') => { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(m - 34, m); ctx.lineTo(m - 10, m); ctx.moveTo(m + 10, m); ctx.lineTo(m + 34, m); ctx.moveTo(m, m - 34); ctx.lineTo(m, m - 10); ctx.moveTo(m, m + 10); ctx.lineTo(m, m + 34); ctx.stroke(); };
  ring(10, P.paper); ring(4, P.ink); cross(8, P.paper); cross(3.2, P.ink);
  ctx.fillStyle = P.ink!; ctx.beginPath(); ctx.arc(m, m, 3.5, 0, Math.PI * 2); ctx.fill();
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, sizeAttenuation: false, depthTest: false, transparent: true }));
  spr.renderOrder = 30; spr.userData.px = 48;
  return spr;
}
