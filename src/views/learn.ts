// Learn: the curriculum (D1 approved: 28 MVP lessons). Only the pilot, 2.1, is built in
// milestone 1; the other lessons are listed so the route map is real, and say so.
// Prerendered as "not started"; src/islands/learn.ts fills in this device's progress and the figures.
import { t, L, num, type StrKey } from '../i18n/index.ts';
import { href, BUILT_LESSONS } from '../paths.ts';
import { icon } from '../ui/icons.ts';
import type { LessonStatus } from '../progress.ts';
import type { LessonT } from '../content/lesson-schema.ts';
import CURRICULUM from '../../content/curriculum.json' with { type: 'json' };
import type { View } from './types.ts';

type Level = (typeof CURRICULUM.levels)[number];
type CLesson = Level['modules'][number]['lessons'][number] & { taster?: boolean; lenses?: string[] };

const count = (n: number) => (n === 1 ? t('lessons1') : t('lessonsN', { n }));
const sumMin = (lv: Level) => lv.modules.reduce((a, m) => a + m.lessons.reduce((b, l) => b + (l.min || 0), 0), 0);

export function statusChip(status: LessonStatus): string {
  if (status === 'complete') return `<span class="chip status-complete">${icon('check')}${t('statusComplete')}</span>`;
  if (status === 'in-progress') return `<span class="chip status-progress">${icon('task')}${t('statusInProgress')}</span>`;
  return `<span class="chip">${t('statusNotStarted')}</span>`;
}

function lessonRow(ls: CLesson, lessonId: string): string {
  const path = BUILT_LESSONS[ls.id];
  const chip = path ? `<span data-status-for="${lessonId}">${statusChip('not-started')}</span>`
    : ls.taster ? `<span class="chip status-later">${t('tasterChip')}</span>`
      : `<span class="chip status-later">${t('statusLater')}</span>`;
  const lenses = (ls.lenses || []).map((k) => `<span class="visually-hidden">${t(k === 'why' ? 'lensWhy' : 'lensField')}</span>${icon(k === 'why' ? 'deeper' : 'field', 'icon-sm')}`).join('');
  return `<li class="lesson-row ${path ? 'pilot' : ''}"><span class="lnum">${ls.n}</span>
    ${path ? `<a href="${href(path)}">${L(ls.title)}</a>` : `<span class="ltitle">${L(ls.title)}</span>`}
    <span class="lmeta">${lenses}${ls.min ? `<span class="num">${t('minutes', { n: ls.min })}</span>` : `<span>${t('timeTbd')}</span>`}${chip}</span></li>`;
}

export const ctaFor = (status: LessonStatus) => (status === 'in-progress' ? t('resume') : status === 'complete' ? t('review') : t('start'));
export const eyebrowFor = (status: LessonStatus) => `${status === 'not-started' ? t('continueT') : t('continueResume')} · ${t('levelN', { n: 1 })} › M2 › 2.1`;

const view: View<LessonT> = {
  title: () => `${t('navLearn')} · ${t('brand')}`,
  section: () => 'learn',
  render(LESSON) {
    const total = CURRICULUM.levels.reduce((n, lv) => n + lv.modules.reduce((m, md) => m + md.lessons.length, 0), 0);
    return `
<div class="wrap">
  <header class="page-head"><h1 tabindex="-1">${t('learnH1')}</h1><p>${t('learnLede')}</p></header>

  <article class="card continue-card is-active" aria-labelledby="cc-t">
    <div class="cc-fig" id="cc-fig"></div>
    <div class="cc-body">
      <p class="eyebrow" id="cc-eyebrow">${eyebrowFor('not-started')}</p>
      <h2 id="cc-t" style="margin:6px 0 8px"><a class="stretched" href="${href('learn/contour-lines')}">${L(LESSON.title)}</a></h2>
      <p class="muted">${t('pilotBlurb')}</p>
      <div class="meta" style="display:flex;gap:10px;flex-wrap:wrap;align-items:center"><span class="chip">${t('minutes', { n: LESSON.minutes })} · ${t('partsN', { n: LESSON.parts.length })}</span><span data-status-for="${LESSON.id}">${statusChip('not-started')}</span><span class="chip chip-lens">${icon('deeper')}${t('lensWhy')}</span><span class="btn btn-primary btn-sm" aria-hidden="true" style="margin-left:auto"><span id="cc-cta">${ctaFor('not-started')}</span> ${icon('arrowR', 'icon-sm')}</span></div>
    </div>
  </article>
  <p class="small muted" style="margin-top:8px">${t('progressLocal')} <a href="${href('me')}">${t('progressManage')}</a></p>

  <section class="section" aria-labelledby="paths-t">
    <div style="display:flex;justify-content:space-between;align-items:baseline;gap:16px;flex-wrap:wrap;margin-bottom:var(--s-5)"><h2 id="paths-t">${t('pathsTitle')}</h2><p class="small muted" style="margin:0">${t('pathsLede')}</p></div>
    <div class="paths">${CURRICULUM.paths.map((p) => `<article class="card path-card" id="path-${p.id}"><div class="pc-fig" data-fig="${p.fig}"></div><div class="pc-body"><h3><a class="stretched" href="#curriculum">${L(p.title)}</a></h3><p class="small muted" style="margin:0">${L(p.for)}</p><div class="meta"><span class="chip chip-lens">${icon(p.lens === 'why' ? 'deeper' : 'field')}${t(p.lens === 'why' ? 'lensWhy' : 'lensField')}</span><span class="small muted">${L(p.time)}</span></div></div></article>`).join('')}</div>
  </section>

  <section id="curriculum" aria-labelledby="cur-t" class="grid curriculum" style="padding-bottom:var(--s-9)">
    <div style="grid-column:1/-1;display:flex;justify-content:space-between;align-items:baseline;flex-wrap:wrap;gap:12px;margin-bottom:var(--s-3)">
      <h2 id="cur-t">${t('curriculumTitle')}</h2>
      <p class="small muted" style="margin:0">${t('mvpCount', { n: total })}</p>
    </div>
    <div class="cur-list">
      ${CURRICULUM.levels.map((lv) => `<section class="level" aria-labelledby="${lv.id}">
        <div class="level-head"><p class="eyebrow">${t('levelN', { n: lv.n })} · ${L(lv.tag)}</p><h2 id="${lv.id}">${L(lv.title)}</h2><p>${count(lv.modules.reduce((a, m) => a + m.lessons.length, 0))} · ${sumMin(lv) ? `≈ ${num(sumMin(lv) / 60, 1)} h` : t('timeTbd')} ${lv.later ? `· ${L(lv.later)}` : ''}</p></div>
        ${lv.modules.map((m) => `<details class="module" ${m.id === 'm2' ? 'open' : ''}><summary><span class="mnum">${m.n}</span><span class="mtitle">${L(m.title)}</span><span class="mmeta">${count(m.lessons.length)}${m.lessons.some((x) => x.min) ? ` · ${t('minutes', { n: m.lessons.reduce((a, x) => a + (x.min || 0), 0) })}` : ''}</span></summary><ol class="lesson-rows">${m.lessons.map((ls) => lessonRow(ls, LESSON.id)).join('')}</ol></details>`).join('')}
        ${lv.capstone ? `<div class="lesson-row" style="border-top:1px solid var(--rule)"><span class="lnum">C1</span><span class="ltitle">${L(lv.capstone.title)}</span><span class="lmeta"><span>${t('minutes', { n: lv.capstone.min })}</span><span class="chip status-later">${t('statusLater')}</span></span></div>` : ''}
      </section>`).join('')}
      <p class="small muted">${t('laterNote')}</p>
    </div>
    <aside class="cmap-aside"><div class="cmap-wrap"><h2 class="h3" style="margin:var(--s-6) 0 8px">${t('cmapTitle')}</h2><div class="cmap" id="cmap"></div><p class="small muted" style="margin-top:8px">${t('cmapKey')}</p></div></aside>
  </section>
</div>`;

  },
};
export default view;

// Module prerequisite map. P3-10 (open): the current module stays magenta, as in the approved
// prototype, until Vuk decides. The proposal is to set NAV_CURRENT to '--ink'.
const NAV_CURRENT = '--signal';
export function drawMap(el: HTMLElement): void {
  const css = (n: string) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  const N: Record<string, [number, number, string, StrKey]> = {
    m1: [40, 40, 'M1', 'cmM1'], m2: [40, 100, 'M2', 'cmM2'], m3: [40, 160, 'M3', 'cmM3'], m4: [40, 220, 'M4', 'cmM4'],
    m5: [40, 280, 'M5', 'cmM5'], l3: [210, 100, 'L3', 'cmL3'], m9: [210, 160, 'M9', 'cmM9'], m6: [210, 220, 'M6', 'cmM6'], m8: [210, 280, 'M8', 'cmM8'],
  };
  const E: [string, string, number][] = [['m1', 'm2', 0], ['m2', 'm3', 1], ['m2', 'm4', 0], ['m4', 'm5', 1], ['m5', 'm8', 1], ['m2', 'm9', 1], ['m4', 'm6', 0], ['m2', 'l3', 1]];
  const parts: string[] = [];
  for (const [a, b, req] of E) {
    const [x1, y1] = N[a]!, [x2, y2] = N[b]!;
    let d: string;
    if (x1 === x2 && Math.abs(y2 - y1) > 60) d = `M${x1},${y1} C${x1 - 34},${y1 + 20} ${x2 - 34},${y2 - 20} ${x2},${y2}`;
    else if (x1 === x2) d = `M${x1},${y1} L${x2},${y2}`;
    else d = `M${x1},${y1} C${(x1 + x2) / 2},${y1} ${(x1 + x2) / 2},${y2} ${x2},${y2}`;
    parts.push(`<path d="${d}" fill="none" stroke="${req ? css('--ink') : css('--ink-2')}" stroke-width="${req ? 2 : 1}"/>`);
  }
  const head = (x: number, n: number | string) => `<text x="${x}" y="14" text-anchor="middle" font-size="12" font-weight="700" fill="${css('--ink-2')}" font-family="Source Sans 3, sans-serif">${t('levelN', { n })}</text>`;
  parts.push(head(40, 1), head(210, '2–3'));
  for (const [k, [x, y, lab, key]] of Object.entries(N)) {
    const cur = k === 'm2';
    parts.push(`<g><circle cx="${x}" cy="${y}" r="15" fill="${cur ? css(NAV_CURRENT) : css('--sheet')}" stroke="${cur ? css(NAV_CURRENT) : css('--ink')}" stroke-width="2"/><text x="${x}" y="${y + 4}" text-anchor="middle" font-size="11" font-weight="700" fill="${cur ? css('--paper') : css('--ink')}" font-family="Source Code Pro, monospace">${lab}</text><text x="${x + 21}" y="${y + 4}" font-size="12.5" font-weight="${cur ? 700 : 400}" fill="${css('--ink')}" font-family="Source Sans 3, sans-serif"><tspan stroke="${css('--sheet')}" stroke-width="4" paint-order="stroke">${t(key)}</tspan></text></g>`);
  }
  el.innerHTML = `<svg viewBox="0 0 330 310" width="100%" role="img" aria-label="${t('cmapTitle')}">${parts.join('')}</svg>`;
}
