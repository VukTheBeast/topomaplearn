// Lesson player for pilot lesson 2.1 "Understanding contour lines".
// The lesson is data (content/lessons/contour-lines.json, validated by content/schema/lesson.schema.json, D11).
// The player knows step types, item kinds and task kinds; it knows nothing about this lesson's content.
// Every task works on the 2D map without WebGL; 3D loads on demand (D-P11, P3-4).
import { t, L, num, getLang } from '../i18n/index.js';
import { href, navigate } from '../router.js';
import { icon } from '../ui/icons.js';
import { term, GLOSSARY, termCard } from '../ui/glossary.js';
import { mapMargin, bindMargin, sizeScaleBar } from '../ui/margin.js';
import { langSelect, bindLangSelects } from '../ui/shell.js';
import { getIsland } from '../terrain/island.js';
import { profile, sampleAt, betweenContours, contourLevels, steepestDescent } from '../terrain/engine.js';
import { createStore } from '../terrain/store.js';
import { mountTwin } from '../terrain/twin.js';
import { pointAlong } from '../terrain/map2d.js';
import { renderProfile, profileTable } from '../terrain/profile.js';
import { getLesson, saveLesson, resetLesson, mastery } from '../progress.js';
import LESSON from '../../content/lessons/contour-lines.json';
import SOURCES from '../../content/sources.json';
import { BP } from '../config.js';

const STEPS = LESSON.steps;
const PARTS = LESSON.parts;
const ROUTES = LESSON.routes;
const SCORED = STEPS.filter((s) => s.item && !s.item.unscored).map((s) => ({ id: s.id, objective: s.item.objective }));

// ---------- text helpers ----------
const SRC_RE = /\[(S\d\d(?:, S\d\d)*)\]/g;
function rich(v, vars) {
  let s = L(v, vars);
  s = s.replace(/\{\{t:([\w-]+)(?:\|([^}]+))?\}\}/g, (_, id, txt) => term(id, txt));
  s = s.replace(SRC_RE, (_, ids) => `<button type="button" class="src" data-src="${ids}" aria-label="${t('sourcesFor', { ids })}">[${ids}]</button>`);
  return s;
}
const stepState = (s) => {
  const st = { ...LESSON.figureDefaults, ...(s.figure.state || {}) };
  st.routes = (st.routes || []).map((r) => ({ id: r.ref, pts: ROUTES[r.ref].pts, label: L(ROUTES[r.ref].label), active: !!r.active }));
  st.annotations = (st.annotations || []).map((a) => ({ ...a, text: L(a.text) }));
  st.drops = [];
  return st;
};

export default {
  chrome: 'lesson',
  title: () => `${L(LESSON.title)} · ${t('brand')}`,
  section: () => 'learn',
  mount(root) {
    const desktop = matchMedia(`(min-width: ${BP.desktop}px)`).matches;
    const phone = matchMedia(`(max-width: ${BP.tablet - 1}px)`).matches;
    const grid = getIsland();
    const saved = getLesson(LESSON.id);
    // Session memory. Answers persist locally (D7); task progress is per visit.
    const mem = { answers: { ...(saved?.answers || {}) }, taskDone: {}, intervals: new Set(), visited: new Set(), walked: { east: 0, west: 0 }, walkRoute: 'east', walkPos: 0, rainHit: new Set() };
    const disposers = [];

    root.innerHTML = `
<header class="lesson-header">
  <div class="bar">
    <a class="icon-btn" href="${href('learn')}" aria-label="${t('exit')}">${icon('close')}</a>
    <span class="title">${L(LESSON.title)}</span>
    <ol class="part-indicator" id="parts" aria-label="${t('lessonParts')}"></ol>
    <div class="tools">
      <button class="icon-btn" type="button" id="btn-gloss" aria-haspopup="dialog">${icon('glossary')}<span class="hide-phone">${t('glossary')}</span><span class="visually-hidden show-phone">${t('glossary')}</span></button>
      <button class="icon-btn" type="button" id="btn-src" aria-haspopup="dialog">${icon('sources')}<span class="hide-phone">${t('sources')}</span><span class="visually-hidden show-phone">${t('sources')}</span></button>
      ${langSelect('lang-lesson', { compact: !desktop })}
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
    <div class="panel-scroll" id="ps" tabindex="-1"></div>
    <div class="panel-actions">
      <button class="btn btn-secondary btn-sm" type="button" id="back">${icon('arrowL', 'icon-sm')} ${t('back')}</button>
      <span class="why" id="why" aria-live="polite"></span>
      <button class="btn btn-primary btn-sm" type="button" id="next">${t('next')} ${icon('arrowR', 'icon-sm')}</button>
    </div>
  </aside>
</main>
<dialog class="drawer" id="drawer" aria-labelledby="drawer-h"><div class="drawer-head"><h2 id="drawer-h" class="h3"></h2><form method="dialog"><button class="icon-btn" aria-label="${t('close')}">${icon('close')}</button></form></div><div class="drawer-body" id="drawer-body"></div></dialog>`;
    bindLangSelects(root);
    const $ = (sel) => root.querySelector(sel);
    const fc = $('#fc'), prof = $('#prof'), marginEl = $('#margin'), ps = $('#ps'), live = $('#fig-live');

    const store = createStore(stepState(STEPS[0]));
    const twin = mountTwin($('#twin'), {
      grid, store, mode: desktop ? 'both' : 'map', preload3D: desktop,
      onHotspot: (id) => hotspotTap(id),
      onRain: (w) => rainAt(w),
      onSliceEnd: () => evalTask(),
    });
    disposers.push(() => twin.destroy());
    twin.root.addEventListener('twin:3d-ready', () => { if (!desktop && cur.figure.view === 'auto') applyView(); renderControls(); });
    bindMargin(marginEl);

    const fromHash = STEPS.findIndex((s) => `#${s.id}` === location.hash);
    // A returning learner lands on the start step, which offers Resume or Start over.
    let idx = Math.max(0, fromHash);
    let cur = STEPS[idx];

    // ---------- view ----------
    function viewFor(v) {
      if (desktop) return { auto: 'both', '3d': 'both', 'map-inset': 'both', both: 'both', map: 'map' }[v];
      return { auto: twin.t3d ? '3d' : 'map', '3d': twin.t3d ? '3d' : 'map', 'map-inset': 'map', both: 'map', map: 'map' }[v];
    }
    function applyView() {
      twin.setMode(viewFor(cur.figure.view));
      // Phones: a step that teaches with 3D offers it, but never loads it unasked (performance budget, D3).
      if (!desktop && twin.can3D && !twin.t3d && cur.figure.view === '3d') twin.setMode('3d');
    }

    // ---------- render a step ----------
    function go(i, { focus = true } = {}) {
      idx = Math.max(0, Math.min(STEPS.length - 1, i)); cur = STEPS[idx];
      history.replaceState(null, '', `#${cur.id}`);
      const st = stepState(cur);
      if (cur.task?.kind === 'walk-both') st.routes = st.routes.map((r) => ({ ...r, progress: mem.walked[r.id] || 0, active: r.id === mem.walkRoute }));
      store.set({ ...st, selected: [] });
      applyView();
      renderParts(); renderControls(); renderPanel(); renderProfileArea(); updateMargin(); evalTask();
      $('#prog').style.width = `${(idx / (STEPS.length - 1)) * 100}%`;
      if (idx > 0) saveLesson(LESSON.id, { step: cur.id }); // the start step never overwrites a saved place
      if (focus) ps.focus({ preventScroll: true });
      ps.scrollTop = 0;
    }

    function renderParts() {
      $('#parts').innerHTML = PARTS.map((p) => {
        const state = p.n < cur.part ? 'done' : p.n === cur.part ? 'current' : '';
        const first = STEPS.findIndex((s) => s.part === p.n);
        return `<li class="${state}"><button type="button" data-go="${first}" aria-label="${t('partOf', { n: p.n, m: PARTS.length })}: ${L(p.name)}" ${state === 'current' ? 'aria-current="step"' : ''}><span class="dot"></span><span class="name">${L(p.name)}</span></button></li>`;
      }).join('') + `<li class="small muted part-count">${t('partOf', { n: cur.part, m: PARTS.length })}</li>`;
    }
    $('#parts').addEventListener('click', (e) => { const b = e.target.closest('[data-go]'); if (b) go(+b.dataset.go); });

    function renderControls() {
      const c = cur.figure.controls || [];
      const st = store.get();
      const parts = [];
      if (c.includes('water')) parts.push(`<label class="control"><span class="control-label">${icon('water', 'icon-sm')} ${t('waterLevel')} <span class="control-value" id="wv">${st.water} m</span></span><input class="range water" id="c-water" type="range" min="0" max="420" step="${st.interval}" value="${st.water}"></label>`);
      if (c.includes('tilt') && twin.can3D) {
        const off = !twin.t3d && !desktop;
        parts.push(`<label class="control"><span class="control-label">${t('tilt')} <span class="control-value" id="tv">${st.tilt}°</span></span><input class="range" id="c-tilt" type="range" min="0" max="60" step="1" value="${st.tilt}" ${off ? 'disabled aria-describedby="tilt-off"' : ''}><span class="range-ticks"><span>${t('tiltMap')} 0°</span><span>${t('tilt3d')} 60°</span></span>${off ? `<span class="small muted" id="tilt-off">${t('tiltNeeds3d')}</span>` : ''}</label>`);
      }
      if (c.includes('interval')) parts.push(`<div class="control"><span class="control-label" id="int-l">${t('interval')} <span class="control-value" id="lv"></span></span><div class="segmented" role="radiogroup" aria-labelledby="int-l">${[10, 20, 50, 100].map((v) => `<button type="button" role="radio" aria-checked="${st.interval === v}" tabindex="${st.interval === v ? 0 : -1}" data-int="${v}">${v} m</button>`).join('')}</div></div>`);
      if (c.includes('walk')) {
        const r = mem.walkRoute;
        parts.push(`<div class="control"><span class="control-label" id="route-l">${t('route')}</span><div class="segmented text" role="radiogroup" aria-labelledby="route-l">${Object.keys(ROUTES).map((k) => `<button type="button" role="radio" aria-checked="${r === k}" tabindex="${r === k ? 0 : -1}" data-route="${k}">${L(ROUTES[k].name)}</button>`).join('')}</div></div>
          <label class="control"><span class="control-label">${icon('walk', 'icon-sm')} ${t('walkUp')} <span class="control-value" id="walkv"></span></span><input class="range" id="c-walk" type="range" min="0" max="100" value="${Math.round((mem.walked[r] || 0) * 100)}"></label>`);
      }
      fc.className = `figure-controls${parts.length > 1 ? ' two' : ''}`;
      fc.innerHTML = `${parts.join('')}<div id="readout"></div>`;
      fc.querySelector('#c-water')?.addEventListener('input', (e) => store.set({ water: +e.target.value }));
      fc.querySelector('#c-tilt')?.addEventListener('input', (e) => store.set({ tilt: +e.target.value }));
      fc.querySelectorAll('[data-int]').forEach((b) => b.addEventListener('click', () => { mem.intervals.add(+b.dataset.int); store.set({ interval: +b.dataset.int }); radio(b); }));
      fc.querySelectorAll('[data-route]').forEach((b) => b.addEventListener('click', () => { mem.walkRoute = b.dataset.route; mem.walkPos = mem.walked[mem.walkRoute] || 0; renderControls(); syncRoutes(); fc.querySelector(`[data-route="${mem.walkRoute}"]`)?.focus(); }));
      fc.querySelector('#c-walk')?.addEventListener('input', (e) => { const u = +e.target.value / 100; mem.walked[mem.walkRoute] = Math.max(mem.walked[mem.walkRoute] || 0, u); mem.walkPos = u; syncRoutes(u); });
      fc.querySelectorAll('[role=radiogroup]').forEach(bindRadioKeys);
    }
    // Segmented controls follow the ARIA radio pattern: one tab stop, arrow keys move and select.
    function radio(b) { b.parentElement.querySelectorAll('[role=radio]').forEach((x) => { x.setAttribute('aria-checked', String(x === b)); x.tabIndex = x === b ? 0 : -1; }); }
    function bindRadioKeys(group) {
      group.addEventListener('keydown', (e) => {
        const keys = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };
        if (!(e.key in keys)) return;
        e.preventDefault();
        const items = [...group.querySelectorAll('[role=radio]')];
        const i = items.indexOf(document.activeElement);
        const nx = items[(i + keys[e.key] + items.length) % items.length];
        nx.focus(); nx.click();
      });
    }

    function syncRoutes(pos) {
      const r = mem.walkRoute;
      const p = pos ?? mem.walked[r] ?? 0;
      const routes = store.get().routes.map((x) => ({ ...x, active: x.id === r, progress: x.id === r ? p : (mem.walked[x.id] || null) }));
      store.set({ routes, pin: pointAlong(ROUTES[r].pts, p) });
    }

    // ---------- panel ----------
    const KIND = { start: '', predict: 'kPredict', explore: 'kExplore', explain: 'kExplain', worked: 'kWorked', practice: 'kPractice', misconception: 'kMisconception', deeper: 'lensWhy', transfer: 'kTransfer', check: 'kCheck', summary: 'kSummary' };
    function renderPanel() {
      const s = cur; const P = PARTS[s.part - 1];
      const kind = KIND[s.type] ? t(KIND[s.type]) : '';
      let h = '';
      if (s.type === 'start') {
        const resumed = saved?.step && saved.step !== 'start';
        h = `<p class="eyebrow">${t('levelN', { n: LESSON.level })} › ${LESSON.module} › ${LESSON.number}</p><h1 class="h2" style="margin:6px 0 10px">${L(LESSON.title)}</h1><p>${L(LESSON.summary)}</p>
          <div class="chips-row"><span class="chip">${t('minutes', { n: LESSON.minutes })}</span><span class="chip">${t('partsResumable', { n: PARTS.length })}</span><span class="chip chip-lens">${icon('deeper')}${t('lensWhy')}</span></div>
          ${resumed ? `<div class="callout callout-safety"><div class="callout-label">${icon('info', 'icon-sm')} ${t('resumeT')}</div><p class="small">${t('resumeD')}</p><p style="margin:8px 0 0;display:flex;gap:8px;flex-wrap:wrap"><button class="btn btn-primary btn-sm" type="button" data-resume>${t('resume')} ${icon('arrowR', 'icon-sm')}</button><button class="btn btn-quiet btn-sm" type="button" data-restart>${t('restart')}</button></p></div>` : ''}
          <h2 class="h3" style="margin-bottom:10px">${t('youWill')}</h2><ol class="objectives">${LESSON.objectives.map((o) => `<li>${L(o.text)}</li>`).join('')}</ol>
          <div class="callout callout-safety"><div class="callout-label">${icon('info', 'icon-sm')} ${t('teachingTerrain')}</div><p class="small">${t('teachingTerrainD')}</p></div>`;
      } else {
        const task = ['explore', 'practice', 'check', 'predict'].includes(s.type);
        h = `<div class="step-kicker"><span class="block-type ${task ? 'task' : ''}">${kind}</span><span class="small muted">· ${L(P.name)}</span></div>`;
        if (s.type === 'misconception') h += `<div class="callout callout-misconception" style="margin-top:0"><div class="callout-label">${icon('misconception', 'icon-sm')} ${kind}</div><h2 class="h3" style="margin:2px 0 6px">${L(s.title)}</h2><p>${rich(s.body)}</p></div>`;
        else if (s.type === 'deeper') h += `<div class="callout callout-deeper" style="margin-top:0"><div class="callout-label">${icon('deeper', 'icon-sm')} ${t('lensWhy')} · ${t('optional5')}</div><h2 class="h3" style="margin:2px 0 6px">${L(s.title)}</h2><p class="prose deeper-prose">${rich(s.body)}</p>${s.calc ? calcHTML() : ''}</div>`;
        else {
          h += `<h2 class="h3" style="margin-bottom:8px">${L(s.title)}</h2>`;
          if (s.body) h += `<p>${rich(s.body, { prediction: predictionText() })}</p>`;
        }
        if (s.task) h += `<div class="task-box" id="taskbox">${icon('task')}<div><div class="task-text">${L(s.task.text)}</div><div id="taskprog"></div>${s.task.keys ? `<p class="small muted" style="margin:6px 0 0">${L(s.task.keys)}</p>` : ''}</div></div>`;
        if (s.note) h += `<div class="callout callout-pending"><div class="callout-label">${icon('info', 'icon-sm')} ${t('openItem')}</div><p class="small">${L(s.note)}</p></div>`;
        if (s.pending) h += `<div class="callout callout-pending" data-open-decision="D-P10"><div class="callout-label">${icon('info', 'icon-sm')} ${t('openDecision', { id: 'D-P10' })}</div><p class="small">${L(s.pending)}</p></div>`;
        if (s.item) h += itemHTML(s);
        if (s.type === 'summary') h += summaryHTML(s);
      }
      ps.innerHTML = h;
      ps.querySelector('[data-resume]')?.addEventListener('click', () => go(STEPS.findIndex((x) => x.id === saved.step)));
      ps.querySelector('[data-restart]')?.addEventListener('click', () => { resetLesson(LESSON.id); mem.answers = {}; saved.step = null; go(1); });
      ps.querySelector('[data-finish]')?.addEventListener('click', () => { saveLesson(LESSON.id, { completedAt: new Date().toISOString() }); navigate(href('learn')); });
      bindItem();
      if (s.calc) bindCalc();
      updateNav();
    }
    function predictionText() {
      const p = mem.answers.prediction;
      return p === 'east' ? t('predEast') : p === 'west' ? t('predWest') : t('predUnsure');
    }
    function summaryHTML(s) {
      const m = mastery({ answers: mem.answers }, SCORED);
      const done = Object.keys(m.perObjective).length;
      return `<ol class="objectives" style="margin:var(--s-4) 0 var(--s-5)">${s.takeaways.map((x) => `<li>${L(x)}</li>`).join('')}</ol>
        <div class="callout callout-deeper"><div class="callout-label">${icon('check', 'icon-sm')} ${t('yourResult')}</div>
          <p class="small">${t('resultLine', { ok: Object.values(m.perObjective).reduce((a, o) => a + o.ok, 0), n: SCORED.length, objectives: done })}</p>
          <p class="small muted" style="margin:4px 0 0">${t('masteryNote', { p: Math.round(m.threshold * 100) })}</p></div>
        <div class="summary-actions"><button class="btn btn-primary" type="button" data-finish>${t('finish')} ${icon('check', 'icon-sm')}</button>
          <span class="btn btn-secondary" aria-disabled="true">${t('nextLessonLater')}</span>
          <a class="link-arrow" href="${href('explore')}">${t('tryExplore')} ${icon('arrowR')}</a></div>
        <div class="callout callout-field" data-open-decision="D-P10"><div class="callout-label">${icon('field', 'icon-sm')} ${t('lensField')} · 5 min</div><p class="small">${t('fieldPending')}</p></div>
        <div class="callout callout-safety" data-open-decision="D9"><div class="callout-label">${icon('info', 'icon-sm')} ${t('simNotTraining')}</div><p class="small">${t('honestBody')}</p></div>`;
    }

    // ---------- items ----------
    function record(id, patch) {
      const prev = mem.answers[id];
      const a = { ...prev, ...patch, tries: (prev?.tries || 0) + 1 };
      if (prev?.firstOk === undefined && 'ok' in patch) a.firstOk = !!patch.ok;
      mem.answers[id] = a;
      saveLesson(LESSON.id, { answers: { [id]: a } });
    }
    function itemHTML(s) {
      const it = s.item; const a = mem.answers[s.id];
      if (it.kind === 'choice') return `<fieldset class="options item"><legend class="visually-hidden">${L(s.title)}</legend>${it.options.map((o, n) => `<button type="button" class="option" data-k="${o.k}" aria-pressed="${a?.value === o.k}"><span class="key">${String.fromCharCode(65 + n)}</span>${L(o.label)}</button>`).join('')}</fieldset><div id="fb" aria-live="polite" class="fb"></div>`;
      if (it.kind === 'profile-match') return `<fieldset class="options item profile-options"><legend class="visually-hidden">${L(s.title)}</legend>${it.order.map((k, n) => `<button type="button" class="option" data-k="${k}" aria-pressed="${a?.value === k}"><span class="key">${n + 1}</span><span class="visually-hidden">${t('profileOption', { n: n + 1 })}</span><span class="po-chart" data-chart="${k}" aria-hidden="true"></span></button>`).join('')}</fieldset><div id="fb" aria-live="polite" class="fb"></div>`;
      if (it.kind === 'numeric') return `<div class="item"><label class="numeric"><span class="visually-hidden">${t('yourAnswer')}</span><span class="input-unit"><input id="num" inputmode="decimal" autocomplete="off" value="${a?.raw ?? ''}" aria-describedby="fb"><span class="unit">${it.unit}</span></span><button class="btn btn-primary" type="button" id="chk">${t('check')}</button></label><div id="fb" aria-live="polite"></div></div>`;
      if (it.kind === 'hotspot') return `<p class="small muted" style="margin:8px 0">${t('tapOrChoose')}</p><div class="tool-group" id="hs-list" role="group" aria-label="${L(s.title)}">${store.get().hotspots.map((hs) => `<button type="button" class="tool" data-hs="${hs.id}" aria-pressed="false">${hs.label}</button>`).join('')}</div><div style="margin-top:12px"><button class="btn btn-primary btn-sm" type="button" id="chk" disabled>${t('check')}</button></div><div id="fb" aria-live="polite" class="fb"></div>`;
      return '';
    }
    function fbHTML(ok, text, extra = '') {
      return `<div class="feedback ${ok === null ? 'neutral' : ok ? 'correct' : 'incorrect'}">${icon(ok === null ? 'info' : ok ? 'check' : 'cross')}<div><div class="feedback-title">${ok === null ? t('noted') : ok ? t('correct') : t('notQuite')}</div><p class="small">${text}</p>${extra}</div></div>`;
    }
    function bindItem() {
      const s = cur, it = s.item; if (!it) return;
      if (it.kind === 'profile-match') drawProfileOptions(it);
      if (it.kind === 'choice' || it.kind === 'profile-match') {
        ps.querySelectorAll('.option').forEach((b) => b.addEventListener('click', () => {
          const k = b.dataset.k;
          if (it.saveAs) { mem.answers[it.saveAs] = k; saveLesson(LESSON.id, { answers: { [it.saveAs]: k } }); }
          if (it.unscored) {
            record(s.id, { value: k, done: true });
            ps.querySelectorAll('.option').forEach((o) => o.setAttribute('aria-pressed', String(o === b)));
            ps.querySelector('#fb').innerHTML = fbHTML(null, L(it.after)); updateNav(); return;
          }
          const ok = k === it.answer;
          record(s.id, { value: k, done: true, ok });
          if (it.kind === 'profile-match') ps.querySelectorAll('.option').forEach((o) => o.insertAdjacentHTML('beforeend', `<span class="visually-hidden">${t(o.dataset.k === it.answer ? 'correct' : 'notQuite')}</span>`));
          ps.querySelectorAll('.option').forEach((o) => { o.disabled = true; o.removeAttribute('aria-pressed'); o.classList.toggle('is-correct', o.dataset.k === it.answer); o.classList.toggle('is-incorrect', o === b && !ok); });
          const text = ok ? L(it.correct) : L(it.byOption?.[k] || it.correct);
          let extra = '';
          const mc = it.misconception;
          if (mc && k === mc.ifSelf && Object.entries(mc.ifSaved || {}).every(([key, v]) => mem.answers[key] === v)) extra = `<div class="callout callout-misconception" style="margin:10px 0 0"><div class="callout-label">${icon('misconception', 'icon-sm')} ${t('kMisconception')}</div><p class="small">${rich(mc.text)}</p></div>`;
          ps.querySelector('#fb').innerHTML = fbHTML(ok, rich(text), extra);
          store.set({ hotspots: store.get().hotspots.map((hs) => ({ ...hs, state: hs.id === it.answer ? 'correct' : hs.id === k ? 'incorrect' : null })), selected: [k] });
          updateNav();
        }));
      }
      if (it.kind === 'numeric') {
        const inp = ps.querySelector('#num');
        const check = () => {
          const raw = inp.value.trim(); const v = parseFloat(raw.replace(',', '.'));
          if (Number.isNaN(v)) { ps.querySelector('#fb').innerHTML = `<div class="fb">${fbHTML(false, t('enterNumber'))}</div>`; return; }
          const ok = Math.abs(v - it.answer) <= it.tol + 1e-9;
          const w = it.wrong?.find((x) => Math.abs(x.v - v) < 0.6);
          record(s.id, { raw, done: true, ok });
          ps.querySelector('#fb').innerHTML = `<div class="fb">${fbHTML(ok, ok ? rich(it.correct) : rich(w ? w.fb : it.generic))}</div>`;
          updateNav();
        };
        ps.querySelector('#chk').addEventListener('click', check);
        inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') check(); });
      }
      if (it.kind === 'hotspot') {
        ps.querySelectorAll('[data-hs]').forEach((b) => b.addEventListener('click', () => hotspotTap(b.dataset.hs)));
        ps.querySelector('#chk').addEventListener('click', () => {
          const sel = store.get().selected || [];
          const ok = sel.length === it.answer.length && it.answer.every((x) => sel.includes(x));
          const wrong = sel.find((x) => !it.answer.includes(x));
          record(s.id, { done: true, ok, value: sel.join(',') });
          // Results carry a mark as well as a colour (non-colour cue: ✓ / ✕ on the map marker).
          store.set({ hotspots: store.get().hotspots.map((hs) => ({ ...hs, state: it.answer.includes(hs.id) ? 'correct' : sel.includes(hs.id) ? 'incorrect' : null })) });
          ps.querySelectorAll('[data-hs]').forEach((b) => { b.disabled = true; const r = it.answer.includes(b.dataset.hs) ? 'correct' : sel.includes(b.dataset.hs) ? 'incorrect' : ''; if (r) { b.classList.add(`is-${r}`); b.insertAdjacentHTML('beforeend', ` ${icon(r === 'correct' ? 'check' : 'cross', 'icon-sm')}<span class="visually-hidden">${t(r === 'correct' ? 'correct' : 'notQuite')}</span>`); } });
          ps.querySelector('#fb').innerHTML = fbHTML(ok, ok ? L(it.correct) : L(it.byOption?.[wrong] || it.correct));
          updateNav();
        });
      }
    }
    // Pilot K7: the true section, its mirror image (read Y → X), and an even-slope version with the same heights.
    function drawProfileOptions(it) {
      const tru = profile(grid, it.line.a, it.line.b, 20);
      const Lm = tru.length;
      const peak = tru.samples.reduce((m, p) => (p.z > m.z ? p : m), tru.samples[0]);
      const z0 = tru.samples[0].z, z1 = tru.samples.at(-1).z;
      const variants = {
        true: tru,
        mirror: { length: Lm, crossings: [], samples: tru.samples.map((p) => ({ d: Lm - p.d, z: p.z })).reverse() },
        uniform: { length: Lm, crossings: [], samples: tru.samples.map((p) => ({ d: p.d, z: p.d <= Lm / 2 ? z0 + (peak.z - z0) * (p.d / (Lm / 2)) : peak.z + (z1 - peak.z) * ((p.d - Lm / 2) / (Lm / 2)) })) },
      };
      ps.querySelectorAll('[data-chart]').forEach((el) => renderProfile(el, [{ prof: variants[el.dataset.chart] }], { ve: 1, ticks: false, maxH: 96, minH: 70 }));
    }
    function hotspotTap(id) {
      const it = cur.item;
      if (!it) return;
      if (it.kind === 'choice') { ps.querySelector(`.option[data-k="${id}"]:not(:disabled)`)?.click(); return; }
      if (it.kind !== 'hotspot' || ps.querySelector('[data-hs]:disabled')) return; // already checked
      let sel = [...(store.get().selected || [])];
      sel = sel.includes(id) ? sel.filter((x) => x !== id) : [...sel, id].slice(-it.select);
      store.set({ selected: sel });
      ps.querySelectorAll('[data-hs]').forEach((b) => b.setAttribute('aria-pressed', String(sel.includes(b.dataset.hs))));
      ps.querySelector('#chk').disabled = sel.length !== it.select;
    }

    // ---------- tasks ----------
    function rainAt(w) {
      const path = steepestDescent(grid, w.x, w.y);
      store.set({ drops: [...(store.get().drops || []), { path }].slice(-6), pin: w });
      if (cur.task?.kind === 'rain-zones') for (const z of cur.task.zones) {
        const vx = z.bx - z.ax, vy = z.by - z.ay, tt = Math.max(0, Math.min(1, ((w.x - z.ax) * vx + (w.y - z.ay) * vy) / (vx * vx + vy * vy)));
        if (Math.hypot(w.x - z.ax - tt * vx, w.y - z.ay - tt * vy) < z.r) mem.rainHit.add(z.id);
      }
      evalTask();
    }
    function taskState() {
      const tk = cur.task, st = store.get(); if (!tk) return { done: true };
      switch (tk.kind) {
        case 'water-levels':
          if (tk.levels.includes(st.water)) mem.visited.add(st.water);
          return { done: tk.levels.every((l) => mem.visited.has(l)), list: tk.levels.map((l) => [`${l} m`, mem.visited.has(l)]) };
        case 'tilt-zero':
          if (!twin.can3D || (!desktop && !twin.t3d)) return { done: true, note: L(tk.fallback), optional: twin.can3D };
          if (st.tilt === 0) mem.taskDone.tilt = true;
          return { done: !!mem.taskDone.tilt, list: [[`${st.tilt}°`, st.tilt === 0]] };
        case 'intervals-tried':
          mem.intervals.add(st.interval);
          return { done: mem.intervals.size >= tk.n, list: [10, 20, 50, 100].map((v) => [`${v} m`, mem.intervals.has(v)]) };
        case 'walk-both':
          return { done: Object.keys(ROUTES).every((k) => mem.walked[k] >= 0.99), list: Object.keys(ROUTES).map((k) => [L(ROUTES[k].name), mem.walked[k] >= 0.99]) };
        case 'rain-zones':
          return { done: tk.zones.every((z) => mem.rainHit.has(z.id)), list: tk.zones.map((z) => [L(z.label), mem.rainHit.has(z.id)]) };
        case 'slice-min': {
          const n = st.slice ? profile(grid, st.slice.a, st.slice.b, st.interval).crossings.length : 0;
          if (n >= tk.crossings) mem.taskDone.slice = true;
          return { done: !!mem.taskDone.slice, list: [[t('crossingsN', { n }), n >= tk.crossings]] };
        }
        default: return { done: true };
      }
    }
    function evalTask() {
      if (!cur.task) return;
      const ts = taskState();
      const box = ps.querySelector('#taskbox'); if (!box) return;
      box.classList.toggle('done', ts.done);
      const tp = ps.querySelector('#taskprog');
      if (tp) tp.innerHTML = ts.note ? `<p class="small" style="margin:6px 0 0">${ts.note}${ts.optional ? ` <button class="btn btn-quiet btn-sm" type="button" data-load3d>${t('load3d')}</button>` : ''}</p>` : `<ul class="task-list">${(ts.list || []).map(([l, ok]) => `<li class="${ok ? 'hit' : ''}">${l}${ok ? `<span class="visually-hidden"> ${t('done')}</span>` : ''}</li>`).join('')}</ul>`;
      tp?.querySelector('[data-load3d]')?.addEventListener('click', async () => { await twin.ensure3D(); twin.setMode('3d'); renderControls(); evalTask(); });
      box.querySelector('.icon path')?.setAttribute('d', ts.done ? 'M5 12.5l4.5 4.5L19 7.5' : 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 12h.01');
      updateNav();
    }
    function updateNav() {
      const back = $('#back'), next = $('#next'), why = $('#why');
      back.disabled = idx === 0;
      let block = null;
      if (cur.task && !taskState().done) block = L(cur.task.text);
      if (cur.item && !mem.answers[cur.id]?.done) block = t('answerToContinue');
      const last = idx === STEPS.length - 1;
      next.disabled = !!block || last;
      next.hidden = last;
      next.innerHTML = idx === 0 ? `${t('start')} ${icon('arrowR', 'icon-sm')}` : `${t('next')} ${icon('arrowR', 'icon-sm')}`;
      why.textContent = block || '';
    }
    $('#back').addEventListener('click', () => go(idx - 1));
    $('#next').addEventListener('click', () => go(idx + 1));
    const onKey = (e) => {
      if (e.target.closest('input, textarea, select, .view-canvas, [role=radiogroup], dialog')) return;
      if (e.key === 'ArrowRight' && !$('#next').disabled) go(idx + 1);
      if (e.key === 'ArrowLeft' && idx > 0) go(idx - 1);
    };
    document.addEventListener('keydown', onKey);
    disposers.push(() => document.removeEventListener('keydown', onKey));

    // ---------- profile, margin, readout ----------
    function routeProfile(pts, interval) {
      const out = { length: 0, samples: [], crossings: [] };
      for (let i = 1; i < pts.length; i++) {
        const p = profile(grid, pts[i - 1], pts[i], interval);
        p.samples.forEach((s, k) => { if (i > 1 && k === 0) return; out.samples.push({ ...s, d: s.d + out.length }); });
        p.crossings.forEach((c) => out.crossings.push({ ...c, d: c.d + out.length }));
        out.length += p.length;
      }
      return out;
    }
    function renderProfileArea() {
      const st = store.get(); const mode = cur.figure.profile;
      // Reserve the chart's height in slice mode so the map does not move under the pointer while a line is drawn.
      prof.style.minHeight = mode === 'slice' ? (phone ? '220px' : '296px') : '';
      if (!mode) { prof.innerHTML = ''; return; }
      if (mode === 'slice') {
        if (!st.slice || Math.hypot(st.slice.b.x - st.slice.a.x, st.slice.b.y - st.slice.a.y) < 30) { prof.innerHTML = `<div class="profile-empty small muted">${t('profileEmpty')}</div>`; return; }
        const p = profile(grid, st.slice.a, st.slice.b, st.interval);
        prof.innerHTML = `<p class="small profile-h">${t('profileTitle')} · A → B</p><div id="pc"></div>${profileTable(p)}`;
        renderProfile(prof.querySelector('#pc'), [{ prof: p, color: 'signal' }], { ve: 1, interval: st.interval, maxH: desktop ? 200 : 140 });
      } else {
        const series = Object.keys(ROUTES).map((k) => ({ prof: routeProfile(ROUTES[k].pts, st.interval), color: (mode === 'routes-full' ? st.routes.find((r) => r.id === k)?.active : k === mem.walkRoute) ? 'signal' : 'ink', label: L(ROUTES[k].label), upTo: mode === 'routes-full' ? null : (mem.walked[k] || 0) }));
        prof.innerHTML = `<p class="small profile-h">${t('bothProfiles')}</p><div id="pc"></div>`;
        renderProfile(prof.querySelector('#pc'), series, { ve: 1, interval: st.interval, maxH: desktop ? 190 : 130, maxD: 2060 });
      }
    }
    function updateMargin() {
      const st = store.get();
      marginEl.innerHTML = mapMargin(st, { compact: !desktop, ve: twin.mode !== 'map' ? st.ve || 1 : null, maxZ: grid.max });
      sizeScaleBar(marginEl, twin.map.scale);
    }
    let liveTimer = 0;
    function readout() {
      const st = store.get(); const el = fc.querySelector('#readout'); if (!el) return;
      if (!st.pin) { el.innerHTML = ''; return; }
      const s = sampleAt(grid, st.pin.x, st.pin.y); const b = betweenContours(s.z, st.interval);
      const onTxt = s.z <= 0 ? t('sea') : b.on ? `${t('onContour')} ${b.onLevel} m` : `${t('between')} ${b.lo}–${b.hi} m`;
      el.innerHTML = `<dl class="readout" aria-label="${t('readoutTitle')}"><div><dt>${t('elevation')}</dt><dd>${Math.round(s.z)} <small>m</small></dd></div><div><dt>${t('contours')}</dt><dd class="readout-text">${onTxt}</dd></div><div><dt>${t('slope')}</dt><dd>${Math.round(s.slopeDeg)}° <small>${Math.round(s.slopePct)}%</small></dd></div></dl>`;
      clearTimeout(liveTimer);
      liveTimer = setTimeout(() => { live.textContent = `${t('elevation')} ${Math.round(s.z)} m. ${onTxt}.`; }, 300);
    }

    let lastKey = '';
    disposers.push(store.subscribe((st) => {
      const w = fc.querySelector('#wv'); if (w) { w.textContent = `${st.water} m`; const r = fc.querySelector('#c-water'); r.style.setProperty('--pct', `${(st.water / 420) * 100}%`); r.setAttribute('aria-valuetext', `${st.water} m`); }
      const tv = fc.querySelector('#tv'); if (tv) { tv.textContent = `${st.tilt}°`; fc.querySelector('#c-tilt').style.setProperty('--pct', `${(st.tilt / 60) * 100}%`); }
      const lv = fc.querySelector('#lv'); if (lv) lv.textContent = t('levelsCount', { n: contourLevels(grid, st.interval).length });
      const wk = fc.querySelector('#walkv'); if (wk) { const p = pointAlong(ROUTES[mem.walkRoute].pts, mem.walkPos); wk.textContent = `${Math.max(0, Math.round(grid.elevation(p.x, p.y)))} m`; fc.querySelector('#c-walk').style.setProperty('--pct', `${mem.walkPos * 100}%`); }
      readout();
      const key = JSON.stringify([st.slice, st.interval, st.routes?.map((r) => [r.progress, r.active])]);
      if (key !== lastKey) { lastKey = key; renderProfileArea(); }
      updateMargin();
      evalTask();
    }));

    // UNDERSTAND+ calculator (d = CI / tan θ)
    function calcHTML() {
      return `<div class="item calc"><div class="calc-in">
        <label class="control"><span class="control-label small">${t('interval')}</span><span class="numeric"><span class="input-unit"><input id="cci" value="20" inputmode="decimal"><span class="unit">m</span></span></span></label>
        <label class="control"><span class="control-label small">${t('slope')}</span><span class="numeric"><span class="input-unit"><input id="cth" value="20" inputmode="decimal"><span class="unit">°</span></span></span></label></div>
        <dl id="cout" class="readout" aria-live="polite"></dl><p class="small muted" style="margin:0">${t('calcScale')}</p></div>`;
    }
    function bindCalc() {
      const f = () => {
        const ci = parseFloat(ps.querySelector('#cci').value.replace(',', '.')), th = parseFloat(ps.querySelector('#cth').value.replace(',', '.'));
        const ok = ci > 0 && th > 0 && th < 90;
        const d = ok ? ci / Math.tan((th * Math.PI) / 180) : NaN;
        ps.querySelector('#cout').innerHTML = ok ? `<div><dt>${t('groundSpacing')}</dt><dd>${num(d, 0)} <small>m</small></dd></div><div><dt>${t('onMap')}</dt><dd>${num(d / 25, 1)} <small>mm</small></dd></div><div><dt>${t('gradient')}</dt><dd>${num(Math.tan((th * Math.PI) / 180) * 100, 1)} <small>%</small></dd></div>` : `<div><dd class="small">${t('calcInvalid')}</dd></div>`;
      };
      ps.querySelectorAll('#cci, #cth').forEach((i) => i.addEventListener('input', f)); f();
    }

    // ---------- glossary and sources drawers ----------
    const drawer = $('#drawer');
    let drawerOpener = null;
    function openDrawer(title, body, opener) {
      drawerOpener = opener;
      $('#drawer-h').textContent = title;
      $('#drawer-body').innerHTML = body;
      drawer.showModal();
    }
    drawer.addEventListener('close', () => drawerOpener?.focus?.());
    drawer.addEventListener('click', (e) => { if (e.target === drawer) drawer.close(); });
    $('#btn-gloss').addEventListener('click', (e) => {
      openDrawer(t('glossary'), `<p class="small muted">${t('glossaryLede')}</p><ul class="gloss-list">${Object.keys(GLOSSARY).map((id) => `<li class="term-pop static">${termCard(id)}</li>`).join('')}</ul>`, e.currentTarget);
    });
    const sourceList = (ids) => `<ul class="src-list">${ids.map((id) => { const s = SOURCES.sources[id]; return s ? `<li><span class="src-id">${id}</span><span><b>${s.url ? `<a href="${s.url}" target="_blank" rel="noopener">${s.title}</a>` : s.title}</b><br><span class="small muted">${s.publisher} · ${s.status}</span></span></li>` : `<li><span class="src-id">${id}</span><span class="small muted">${t('sourceNotInRegister')}</span></li>`; }).join('')}</ul>`;
    const lessonSources = () => [...new Set(JSON.stringify(LESSON).match(/S\d\d/g))].filter((id) => SOURCES.sources[id]).sort();
    $('#btn-src').addEventListener('click', (e) => openDrawer(t('sources'), `<p class="small muted">${t('sourcesLede')}</p>${sourceList(lessonSources())}`, e.currentTarget));
    ps.addEventListener('click', (e) => {
      const b = e.target.closest('[data-src]'); if (!b) return;
      openDrawer(t('sources'), sourceList(b.dataset.src.split(/,\s*/)), b);
    });

    // ---------- phone bottom sheet: three heights (half, full, peek) ----------
    const panel = $('#panel');
    $('#handle').addEventListener('click', () => {
      const states = ['', 'sheet-full', 'sheet-peek'];
      const now = states.findIndex((c) => (c ? panel.classList.contains(c) : !panel.classList.contains('sheet-full') && !panel.classList.contains('sheet-peek')));
      panel.classList.remove('sheet-full', 'sheet-peek');
      const nx = states[(now + 1) % 3]; if (nx) panel.classList.add(nx);
      $('#handle').setAttribute('aria-label', `${t('resizePanel')}: ${t(nx === 'sheet-full' ? 'sheetFull' : nx === 'sheet-peek' ? 'sheetPeek' : 'sheetHalf')}`);
      requestAnimationFrame(() => { twin.map.resize(); twin.t3d?.resize(); });
    });

    window.__topo = { twin, store, grid, mem, go: (i) => go(i), steps: STEPS, lang: getLang() }; // inspection hook for the end-to-end tests
    go(idx, { focus: false });
    return () => { clearTimeout(liveTimer); if (drawer.open) drawer.close(); disposers.forEach((d) => d()); };
  },
};
