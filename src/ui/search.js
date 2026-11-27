// Search (D-P3: in the header on every screen). Milestone 1 searches lesson titles and glossary
// terms in all three languages, so a reader can type "изохипса", "izohipsa" or "contour".
import { t, L, localize, LANGUAGES } from '../i18n/index.js';
import { href } from '../router.js';
import { icon } from './icons.js';
import { GLOSSARY, openTerm } from './glossary.js';
import CURRICULUM from '../../content/curriculum.json';

const BUILT = { 'understanding-contour-lines': 'learn/contour-lines' };
const fold = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'dj');
const forms = (v) => LANGUAGES.map((l) => fold(localize(v, l.code))).join(' ');

function index() {
  const out = [];
  for (const lv of CURRICULUM.levels) for (const m of lv.modules) for (const ls of m.lessons) {
    out.push({ kind: 'lesson', id: ls.id, n: ls.n, title: ls.title, hay: `${ls.n} ${forms(ls.title)}` });
  }
  for (const [id, g] of Object.entries(GLOSSARY)) out.push({ kind: 'term', id, title: g.term, def: g.def, hay: forms(g.term) });
  return out;
}

let dlg = null;
export function openSearch(opener) {
  dlg?.remove();
  const items = index();
  let keepFocus = false;
  dlg = document.createElement('dialog');
  dlg.className = 'search-dialog';
  dlg.setAttribute('aria-labelledby', 'search-h');
  dlg.innerHTML = `<form method="dialog" class="search-head"><h2 id="search-h" class="visually-hidden">${t('search')}</h2>
      <label class="search-input">${icon('search', 'icon-sm')}<span class="visually-hidden">${t('search')}</span><input type="search" id="search-q" autocomplete="off" placeholder="${t('searchPlaceholder')}" aria-controls="search-r"></label>
      <button class="icon-btn" value="close" aria-label="${t('close')}">${icon('close')}</button></form>
    <p class="small muted search-hint">${t('searchHint')}</p>
    <ul id="search-r" class="search-results" aria-live="polite"></ul>`;
  document.body.append(dlg);
  const q = dlg.querySelector('#search-q'), list = dlg.querySelector('#search-r');
  const draw = () => {
    const v = fold(q.value.trim());
    if (!v) { list.innerHTML = ''; return; }
    const hits = items.filter((it) => it.hay.includes(v)).slice(0, 12);
    list.innerHTML = hits.length ? hits.map((h) => {
      if (h.kind === 'term') return `<li><button type="button" class="search-hit" data-term="${h.id}"><span class="sh-kind">${t('glossary')}</span><span class="sh-title">${L(h.title)}</span><span class="small muted">${L(h.def)}</span></button></li>`;
      const path = BUILT[h.id];
      return path ? `<li><a class="search-hit" href="${href(path)}"><span class="sh-kind">${t('lesson')} ${h.n}</span><span class="sh-title">${L(h.title)}</span></a></li>`
        : `<li><div class="search-hit is-later"><span class="sh-kind">${t('lesson')} ${h.n}</span><span class="sh-title">${L(h.title)}</span><span class="small muted">${t('statusLater')}</span></div></li>`;
    }).join('') : `<li class="muted small">${t('searchNone')}</li>`;
  };
  q.addEventListener('input', draw);
  list.addEventListener('click', (e) => {
    const b = e.target.closest('[data-term]');
    if (b) { const id = b.dataset.term; keepFocus = true; dlg.close(); openTerm(id, opener); }
    if (e.target.closest('a')) { keepFocus = true; dlg.close(); }
  });
  dlg.addEventListener('close', () => { dlg?.remove(); dlg = null; if (!keepFocus) opener?.focus?.(); });
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
  dlg.showModal();
  q.focus();
}
