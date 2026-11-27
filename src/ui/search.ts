// Search (D-P3: in the header on every screen). Milestone 1 searches lesson titles and glossary
// terms in all three languages, so a reader can type "изохипса", "izohipsa" or "contour".
import { t, L, localize, LANGUAGES, type LText } from '../i18n/index.ts';
import { href, BUILT_LESSONS } from '../paths.ts';
import { icon } from './icons.ts';
import { GLOSSARY, openTerm } from './glossary.ts';
import CURRICULUM from '../../content/curriculum.json' with { type: 'json' };

const fold = (s: string): string => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'dj');
const forms = (v: LText): string => LANGUAGES.map((l) => fold(localize(v, l.code))).join(' ');

type Hit = { kind: 'lesson' | 'term'; id: string; n?: string; title: LText; def?: LText; hay: string };
function index(): Hit[] {
  const out: Hit[] = [];
  for (const lv of CURRICULUM.levels) for (const m of lv.modules) for (const ls of m.lessons) {
    out.push({ kind: 'lesson', id: ls.id, n: ls.n, title: ls.title, hay: `${ls.n} ${forms(ls.title)}` });
  }
  for (const [id, g] of Object.entries(GLOSSARY)) out.push({ kind: 'term', id, title: g.term, def: g.def, hay: forms(g.term) });
  return out;
}

let dlg: HTMLDialogElement | null = null;
export function openSearch(opener: HTMLElement): void {
  dlg?.remove();
  const items = index();
  let keepFocus = false;
  const d = document.createElement('dialog');
  dlg = d;
  d.className = 'search-dialog';
  d.setAttribute('aria-labelledby', 'search-h');
  d.innerHTML = `<form method="dialog" class="search-head"><h2 id="search-h" class="visually-hidden">${t('search')}</h2>
      <label class="search-input">${icon('search', 'icon-sm')}<span class="visually-hidden">${t('search')}</span><input type="search" id="search-q" autocomplete="off" placeholder="${t('searchPlaceholder')}" aria-controls="search-r"></label>
      <button class="icon-btn" value="close" aria-label="${t('close')}">${icon('close')}</button></form>
    <p class="small muted search-hint">${t('searchHint')}</p>
    <ul id="search-r" class="search-results" aria-live="polite"></ul>`;
  document.body.append(d);
  const q = d.querySelector<HTMLInputElement>('#search-q')!, list = d.querySelector<HTMLElement>('#search-r')!;
  const draw = () => {
    const v = fold(q.value.trim());
    if (!v) { list.innerHTML = ''; return; }
    const hits = items.filter((it) => it.hay.includes(v)).slice(0, 12);
    list.innerHTML = hits.length ? hits.map((h) => {
      if (h.kind === 'term') return `<li><button type="button" class="search-hit" data-term="${h.id}"><span class="sh-kind">${t('glossary')}</span><span class="sh-title">${L(h.title)}</span><span class="small muted">${L(h.def)}</span></button></li>`;
      const path = BUILT_LESSONS[h.id];
      return path ? `<li><a class="search-hit" href="${href(path)}"><span class="sh-kind">${t('lesson')} ${h.n}</span><span class="sh-title">${L(h.title)}</span></a></li>`
        : `<li><div class="search-hit is-later"><span class="sh-kind">${t('lesson')} ${h.n}</span><span class="sh-title">${L(h.title)}</span><span class="small muted">${t('statusLater')}</span></div></li>`;
    }).join('') : `<li class="muted small">${t('searchNone')}</li>`;
  };
  q.addEventListener('input', draw);
  list.addEventListener('click', (e) => {
    const el = e.target as Element;
    const b = el.closest<HTMLElement>('[data-term]');
    if (b) { const id = b.dataset.term!; keepFocus = true; d.close(); openTerm(id, opener); }
    if (el.closest('a')) { keepFocus = true; d.close(); }
  });
  d.addEventListener('close', () => { d.remove(); if (dlg === d) dlg = null; if (!keepFocus) opener.focus(); });
  d.addEventListener('click', (e) => { if (e.target === d) d.close(); });
  d.showModal();
  q.focus();
}
