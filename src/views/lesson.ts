// Lesson page: the frame of the lesson player and its start step, prerendered per language.
// The lesson is data (content/lessons/*.json, validated by the Zod schema in
// src/content/lesson-schema.ts, D11). src/islands/lesson.ts runs the player over this markup.
import { t, L, type LText } from '../i18n/index.ts';
import { href } from '../paths.ts';
import { icon } from '../ui/icons.ts';
import { term } from '../ui/glossary.ts';
import { langSelect } from '../ui/shell.ts';
import type { LessonT } from '../content/lesson-schema.ts';
import type { View } from './types.ts';

// ---------- text helpers ----------
const SRC_RE = /\[(S\d\d(?:, S\d\d)*)\]/g;
/** Lesson text: {{t:term}} becomes a glossary term, [S01] a source button. */
export function rich(v: LText | string | undefined, vars?: Record<string, string | number>): string {
  let s = L(v, vars);
  s = s.replace(/\{\{t:([\w-]+)(?:\|([^}]+))?\}\}/g, (_: string, id: string, txt?: string) => term(id, txt));
  s = s.replace(SRC_RE, (_: string, ids: string) => `<button type="button" class="src" data-src="${ids}" aria-label="${t('sourcesFor', { ids })}">[${ids}]</button>`);
  return s;
}

/** The part indicator in the lesson header. */
export function partsHTML(LESSON: LessonT, part: number): string {
  const PARTS = LESSON.parts;
  return PARTS.map((p) => {
    const state = p.n < part ? 'done' : p.n === part ? 'current' : '';
    const first = LESSON.steps.findIndex((s) => s.part === p.n);
    return `<li class="${state}"><button type="button" data-go="${first}" aria-label="${t('partOf', { n: p.n, m: PARTS.length })}: ${L(p.name)}" ${state === 'current' ? 'aria-current="step"' : ''}><span class="dot"></span><span class="name">${L(p.name)}</span></button></li>`;
  }).join('') + `<li class="small muted part-count">${t('partOf', { n: part, m: PARTS.length })}</li>`;
}

/** The start step. A returning learner (resumed) is offered Resume or Start over. */
export function startPanel(LESSON: LessonT, resumed: boolean): string {
  return `<p class="eyebrow">${t('levelN', { n: LESSON.level ?? 1 })} › ${LESSON.module ?? ''} › ${LESSON.number}</p><h1 class="h2" style="margin:6px 0 10px">${L(LESSON.title)}</h1><p>${L(LESSON.summary)}</p>
          <div class="chips-row"><span class="chip">${t('minutes', { n: LESSON.minutes })}</span><span class="chip">${t('partsResumable', { n: LESSON.parts.length })}</span><span class="chip chip-lens">${icon('deeper')}${t('lensWhy')}</span></div>
          ${resumed ? `<div class="callout callout-safety"><div class="callout-label">${icon('info', 'icon-sm')} ${t('resumeT')}</div><p class="small">${t('resumeD')}</p><p style="margin:8px 0 0;display:flex;gap:8px;flex-wrap:wrap"><button class="btn btn-primary btn-sm" type="button" data-resume>${t('resume')} ${icon('arrowR', 'icon-sm')}</button><button class="btn btn-quiet btn-sm" type="button" data-restart>${t('restart')}</button></p></div>` : ''}
          <h2 class="h3" style="margin-bottom:10px">${t('youWill')}</h2><ol class="objectives">${LESSON.objectives.map((o) => `<li>${L(o.text)}</li>`).join('')}</ol>
          <div class="callout callout-safety"><div class="callout-label">${icon('info', 'icon-sm')} ${t('teachingTerrain')}</div><p class="small">${t('teachingTerrainD')}</p></div>`;
}

const view: View<LessonT> = {
  chrome: 'lesson',
  title: (LESSON) => `${L(LESSON.title)} · ${t('brand')}`,
  section: () => 'learn',
  render: (LESSON) => `<header class="lesson-header">
  <div class="bar">
    <a class="icon-btn" href="${href('learn')}" aria-label="${t('exit')}">${icon('close')}</a>
    <span class="title">${L(LESSON.title)}</span>
    <ol class="part-indicator" id="parts" aria-label="${t('lessonParts')}">${partsHTML(LESSON, 1)}</ol>
    <div class="tools">
      <button class="icon-btn" type="button" id="btn-gloss" aria-haspopup="dialog">${icon('glossary')}<span class="hide-phone">${t('glossary')}</span><span class="visually-hidden show-phone">${t('glossary')}</span></button>
      <button class="icon-btn" type="button" id="btn-src" aria-haspopup="dialog">${icon('sources')}<span class="hide-phone">${t('sources')}</span><span class="visually-hidden show-phone">${t('sources')}</span></button>
      ${langSelect('lang-lesson', { compact: true })}
    </div>
  </div>
  <div class="step-progress" aria-hidden="true"><i id="prog"></i></div>
</header>
<main id="main" class="lesson-layout" tabindex="-1">
  <section class="lesson-figure" aria-label="${t('figure')}">
    <div id="twin" class="lesson-twin"></div>
    <div class="figure-controls" id="fc"></div>
    <div id="prof"></div>
    <div id="margin"></div>
    <p class="visually-hidden" aria-live="polite" id="fig-live"></p>
  </section>
  <aside class="lesson-panel" id="panel" aria-label="${t('lessonText')}">
    <button class="sheet-handle" type="button" id="handle" aria-label="${t('resizePanel')}"><span></span></button>
    <div class="panel-scroll" id="ps" tabindex="-1">${startPanel(LESSON, false)}</div>
    <div class="panel-actions">
      <button class="btn btn-secondary btn-sm" type="button" id="back" disabled>${icon('arrowL', 'icon-sm')} ${t('back')}</button>
      <span class="why" id="why" aria-live="polite"></span>
      <button class="btn btn-primary btn-sm" type="button" id="next">${t('start')} ${icon('arrowR', 'icon-sm')}</button>
    </div>
  </aside>
</main>
<dialog class="drawer" id="drawer" aria-labelledby="drawer-h"><div class="drawer-head"><h2 id="drawer-h" class="h3"></h2><form method="dialog"><button class="icon-btn" aria-label="${t('close')}">${icon('close')}</button></form></div><div class="drawer-body" id="drawer-body"></div></dialog>`,
};
export default view;
