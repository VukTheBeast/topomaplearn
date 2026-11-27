// ProfileChart: elevation against distance, equal horizontal and vertical scales × stated exaggeration.
import { readPalette } from './map2d.ts';
import { t, num } from '../i18n/index.ts';
import type { Profile } from './engine.ts';

export type Series = { prof: Profile; color?: 'signal' | 'ink'; label?: string; upTo?: number | null };
export type ProfileOptions = { ve?: number; interval?: number; maxH?: number; minH?: number; ticks?: boolean; maxD?: number; marker?: { d: number; z: number } };

/** series: [{prof, color?, label?, upTo?}] where prof = engine.profile(...) */
export function renderProfile(el: HTMLElement, series: Series[], { ve = 1, maxH = 230, minH = 110, ticks = true, maxD, marker }: ProfileOptions = {}): void {
  const P = readPalette();
  const W = Math.max(240, el.clientWidth || 600);
  const ml = 44, mr = 12, mt = 26, mb = 28;
  const maxDist = maxD || Math.max(...series.map((s) => s.prof.length), 1);
  const zMax = Math.max(100, Math.ceil(Math.max(...series.flatMap((s) => s.prof.samples.map((p) => p.z))) / 100) * 100);
  const zMin = 0;
  // px per metre horizontally; vertical = same × VE (true scale when ve = 1)
  let s = (W - ml - mr) / maxDist;
  let plotH = (zMax - zMin) * s * ve;
  if (plotH > maxH - mt - mb) { s = (maxH - mt - mb) / ((zMax - zMin) * ve); plotH = (zMax - zMin) * s * ve; }
  const H = Math.max(minH, plotH + mt + mb);
  const y0 = H - mb;
  const X = (d: number) => ml + d * s, Y = (z: number) => y0 - (z - zMin) * s * ve;
  const parts: string[] = [];
  // grid + axes
  const zStep = (100 * s * ve) < 16 ? 200 : 100;
  for (let z = 0; z <= zMax; z += zStep) {
    parts.push(`<line x1="${ml}" x2="${X(maxDist)}" y1="${Y(z)}" y2="${Y(z)}" stroke="${P.rule}" stroke-width="1"/>`);
    parts.push(`<text x="${ml - 6}" y="${Y(z) + 4}" text-anchor="end" font-size="12" fill="${P['ink-2']}">${z}</text>`);
  }
  parts.push(`<text x="${ml - 6}" y="${mt - 12}" text-anchor="end" font-size="12" fill="${P['ink-2']}">m</text>`);
  const stepD = maxDist > 2500 ? 1000 : maxDist > 1000 ? 500 : 250;
  for (let d = 0; d <= maxDist + 1; d += stepD) parts.push(`<line x1="${X(d)}" x2="${X(d)}" y1="${y0}" y2="${y0 + 4}" stroke="${P['ink-2']}"/><text x="${X(d)}" y="${y0 + 17}" text-anchor="middle" font-size="12" fill="${P['ink-2']}">${d === 0 ? '0' : num(d / 1000, d % 1000 ? 1 : 0) + ' km'}</text>`);
  parts.push(`<line x1="${ml}" x2="${X(maxDist)}" y1="${y0}" y2="${y0}" stroke="${P['ink-2']}"/>`);
  for (const sr of series) {
    const pts = sr.prof.samples.filter((p) => sr.upTo == null || p.d <= sr.upTo * sr.prof.length);
    if (pts.length < 2) continue;
    const line = pts.map((p, i) => `${i ? 'L' : 'M'}${X(p.d).toFixed(1)},${Y(Math.max(p.z, zMin)).toFixed(1)}`).join('');
    const area = line + `L${X(pts[pts.length - 1]!.d).toFixed(1)},${y0}L${X(pts[0]!.d).toFixed(1)},${y0}Z`;
    const col = sr.color === 'signal' ? P.signal : P.ink;
    parts.push(`<path d="${area}" fill="${P.panel}" opacity="${series.length > 1 ? 0.55 : 1}"/>`);
    // water below sea level
    parts.push(`<path d="${line}" fill="none" stroke="${col}" stroke-width="${sr.color === 'signal' ? 2.4 : 1.6}" stroke-linejoin="round"/>`);
    if (ticks) for (const c of sr.prof.crossings) {
      if (sr.upTo != null && c.d > sr.upTo * sr.prof.length) continue;
      const big = c.z % 100 === 0;
      parts.push(`<line x1="${X(c.d)}" x2="${X(c.d)}" y1="${Y(c.z) - (big ? 6 : 4)}" y2="${Y(c.z) + (big ? 6 : 4)}" stroke="${P.contour}" stroke-width="${big ? 1.6 : 1}"/>`);
    }
    if (sr.label) { const e = pts[pts.length - 1]!; parts.push(`<text x="${Math.min(X(e.d) + 6, W - 40)}" y="${Y(e.z) - 6}" font-size="12.5" font-weight="700" fill="${col}">${sr.label}</text>`); }
  }
 if (marker) parts.push(`<line x1="${X(marker.d)}" x2="${X(marker.d)}" y1="${mt - 4}" y2="${y0}" stroke="${P.ink}" stroke-dasharray="2 3"/><circle cx="${X(marker.d)}" cy="${Y(marker.z)}" r="6" fill="${P.sheet}" stroke="${P.ink}" stroke-width="2"/><text x="${X(marker.d) + 9}" y="${Y(marker.z) - 9}" font-size="12" font-weight="600" fill="${P.ink}">${Math.round(marker.z)} m</text>`);
  parts.push(`<text x="${W - mr}" y="16" text-anchor="end" font-size="12" font-weight="700" fill="${P.ink}">${t('vex', { v: ve })}</text>`);
  el.innerHTML = `<svg class="profile-chart" viewBox="0 0 ${W} ${H}" width="100%" height="${H}" role="img" aria-label="${t('profileTitle')}">${parts.join('')}</svg>`;
}

export function profileTable(prof: Profile): string {
  const rows = prof.crossings.map((c) => `<tr><td class="num">${num(c.d)} m</td><td class="num">${c.z} m</td></tr>`).join('');
  return `<details class="small" style="margin-top:6px"><summary>${t('tableView')}</summary><table style="border-collapse:collapse;margin-top:6px" class="small"><thead><tr><th style="text-align:left;padding-right:16px">${t('distance')}</th><th style="text-align:left">${t('elevation')}</th></tr></thead><tbody>${rows}</tbody></table></details>`;
}
