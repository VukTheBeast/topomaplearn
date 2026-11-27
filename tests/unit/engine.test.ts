// The teaching island against the numbers in pilot-lesson-contour-lines.md §3.1 (ported from the Phase 3 prototype).
import { describe, it, expect } from 'vitest';
import { makeIsland, contourLevels, saddleBetween, steepestDescent, lineIsClosed, ISLAND, isoline } from '../../src/terrain/engine.ts';
const g = makeIsland();
const out: { name: string; ok: boolean; detail: string }[] = [];
const check = (name: string, ok: boolean, detail: string) => out.push({ name, ok, detail });
// Summits
const peakN = g.maxAt;
check('North Peak 412 m (±3)', Math.abs(g.max - 412) <= 3, `max=${g.max.toFixed(1)} at (${peakN.x},${peakN.y})`);
let knoll = { x: 0, y: 0, z: -1 };
for (let x = 1700; x <= 2400; x += 10) for (let y = 300; y <= 800; y += 10) { const z = g.elevation(x, y); if (z > knoll.z) knoll = { x, y, z }; }
check('South Knoll 318 m (±3)', Math.abs(knoll.z - 318) <= 3, `max=${knoll.z.toFixed(1)} at (${knoll.x},${knoll.y})`);
const sad = saddleBetween(g, peakN, knoll);
check('Saddle 252 m (±4)', Math.abs(sad.z - 252) <= 4, `z=${sad.z.toFixed(1)} at (${sad.x.toFixed(0)},${sad.y.toFixed(0)})`);
// East face and west slope: from summit to the 0 m shoreline along the E–W line through the peak
const shore = (dir: number): number => { for (let d = 0; d < 3000; d += 5) { const x = peakN.x + dir * d; if (x < 0 || x > g.width) return NaN; if (g.elevation(x, peakN.y) <= 0) return d; } return NaN; };
const dE = shore(1), dW = shore(-1);
const eDeg = Math.atan(g.max / dE) * 180 / Math.PI, wDeg = Math.atan(g.max / dW) * 180 / Math.PI;
check('East face ≈ 400 m over ≈ 500 m (mean 33–42°)', eDeg > 33 && eDeg < 42, `run=${dE} m, mean=${eDeg.toFixed(1)}° (${(g.max / dE * 100).toFixed(0)}%)`);
check('West slope ≈ 400 m over ≈ 2,000 m (mean 9–13°)', wDeg > 9 && wDeg < 13, `run=${dW} m, mean=${wDeg.toFixed(1)}° (${(g.max / dW * 100).toFixed(0)}%)`);
// Contour level counts (pilot §6 part 2.1)
for (const [ci, n] of [[10, 41], [20, 20], [50, 8], [100, 4]]) {
  const L = contourLevels(g, ci).length; check(`CI ${ci} m gives ${n} levels`, L === n, `got ${L}`);
}
// At 300 m the island splits into two high areas
const l300 = isoline(g, 300).filter(lineIsClosed);
check('300 m contour = two closed loops', l300.length === 2, `closed loops=${l300.length}`);
const l250 = isoline(g, 250).filter(lineIsClosed);
check('250 m contour = one loop (below saddle)', l250.length === 1, `closed loops=${l250.length}`);
// Shoreline closed (island fully inside the grid)
const l0 = isoline(g, 0.01).filter((f) => f.length > 8);
check('Shoreline closed inside grid', l0.length >= 1 && l0.every(lineIsClosed), `lines=${l0.length}`);
// Valley: raindrop from the valley flanks converges to the axis
const v = ISLAND.valley;
const mid = { x: (v.ax + v.bx) / 2 + 200, y: (v.ay + v.by) / 2 };
const ends = [-150, 150].map((o) => { const p = steepestDescent(g, mid.x, mid.y + o); return p[p.length - 1]!; });
check('Raindrops on valley flanks reach the sea near the bay', ends.every((e) => e.z <= 0.5 && Math.abs(e.y - v.by) < 260), ends.map((e) => `(${e.x.toFixed(0)},${e.y.toFixed(0)},${e.z.toFixed(1)})`).join(' '));
const sp = ISLAND.spur; const spL = Math.hypot(sp.bx - sp.ax, sp.by - sp.ay);
const nrm = { x: -(sp.by - sp.ay) / spL, y: (sp.bx - sp.ax) / spL };
const spurOk = [0.35, 0.55, 0.75].map((t) => {
  const cx = sp.ax + (sp.bx - sp.ax) * t, cy = sp.ay + (sp.by - sp.ay) * t;
  let crest = { s: 0, z: -1 }; for (let s = -250; s <= 250; s += 5) { const z = g.elevation(cx + nrm.x * s, cy + nrm.y * s); if (z > crest.z) crest = { s, z }; }
  const isCrest = crest.s > -250 && crest.s < 250; // a local maximum across the spur
  const moved = [-1, 1].map((side) => { const s0 = crest.s + side * 40; const p = steepestDescent(g, cx + nrm.x * s0, cy + nrm.y * s0); const q = p[Math.min(p.length - 1, 20)]!; return side * (((q.x - cx) * nrm.x + (q.y - cy) * nrm.y) - crest.s); });
  return { t, crestOffset: crest.s, isCrest, moved };
});
check('Spur has a crest; raindrops either side run away from it', spurOk.every((r) => r.isCrest && r.moved.every((m) => m > 40)), JSON.stringify(spurOk.map((r) => [r.t, r.crestOffset, r.moved.map((m) => Math.round(m))])));

describe('teaching island', () => { for (const r of out) it(r.name, () => expect(r.ok, r.detail).toBe(true)); });
