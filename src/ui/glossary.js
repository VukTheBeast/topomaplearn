// Glossary terms in running text, and the term card that opens when one is tapped.
// The card shows the term in all three languages; Serbian Latin is generated from Cyrillic (D-P6).
import GLOSSARY_DATA from '../../content/glossary.json';
import { L, t, cyrToLat, stripMarks } from '../i18n/index.js';
import { icon } from './icons.js';

export const GLOSSARY = GLOSSARY_DATA.terms;

export function term(id, text) {
  const g = GLOSSARY[id];
  if (!g) return text ?? id;
  return `<button type="button" class="term" data-term="${id}" aria-haspopup="dialog">${text ?? L(g.term)}</button>`;
}

let pop = null;
let opener = null;
function close({ restore = true } = {}) {
  if (!pop) return;
  pop.remove(); pop = null;
  if (restore) opener?.focus?.();
  opener = null;
}
addEventListener('keydown', (e) => { if (e.key === 'Escape' && pop) close(); });
document.addEventListener('topo:page', () => close({ restore: false }));

export function termCard(id) {
  const g = GLOSSARY[id];
  const sources = g.sources.length ? g.sources.join(', ') : `${t('sourceNeeded')}`;
  return `<h4>${L(g.term)}</h4><p style="margin:0">${L(g.def)}</p>
    <dl class="forms"><dt>EN</dt><dd lang="en">${g.term.en}</dd><dt>SR</dt><dd lang="sr-Latn">${cyrToLat(g.term.sr)}</dd><dt>СР</dt><dd lang="sr-Cyrl">${stripMarks(g.term.sr)}</dd></dl>
    <div class="review">${t('source')}: ${sources} · ${t('termUnreviewed')}</div>`;
}

export function openTerm(id, anchor) {
  close({ restore: false });
  if (!GLOSSARY[id]) return;
  opener = anchor;
  pop = document.createElement('div');
  pop.className = 'term-pop';
  pop.setAttribute('role', 'dialog');
  pop.setAttribute('aria-label', L(GLOSSARY[id].term));
  pop.innerHTML = `${termCard(id)}<button class="btn btn-quiet btn-sm term-close" type="button">${icon('close', 'icon-sm')} ${t('close')}</button>`;
  document.body.append(pop);
  const r = anchor.getBoundingClientRect(), pw = pop.offsetWidth, ph = pop.offsetHeight;
  const x = Math.min(innerWidth - pw - 16, Math.max(16, r.left));
  let y = r.bottom + 8;
  if (y + ph > innerHeight - 16) y = Math.max(16, r.top - ph - 8);
  pop.style.left = `${x}px`; pop.style.top = `${y}px`;
  const btn = pop.querySelector('.term-close');
  btn.addEventListener('click', () => close());
  btn.focus();
}

export function bindTerms(root) {
  root.addEventListener('click', (e) => {
    const b = e.target.closest('.term');
    if (!b) return;
    e.preventDefault();
    openTerm(b.dataset.term, b);
  });
}
document.addEventListener('click', (e) => {
  if (pop && !e.target.closest('.term-pop') && !e.target.closest('[data-term]')) close({ restore: false });
});
