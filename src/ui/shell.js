// App shell: header, five-section navigation (D-P3), footer, language switcher.
// Phone: top bar with wordmark, search and language, plus a bottom bar with the five sections.
// ≥ 600 px: the sections move into the top bar (Me stays as an icon button on the right).
import { t, getLang, LANGUAGES } from '../i18n/index.js';
import { href, switchLanguage } from '../router.js';
import { icon } from './icons.js';
import { MARK } from './mark.js';
import { bindTerms } from './glossary.js';

export const SECTIONS = [
  { id: 'learn', path: 'learn', key: 'navLearn' },
  { id: 'practice', path: 'practice', key: 'navPractice' },
  { id: 'explore', path: 'explore', key: 'navExplore' },
  { id: 'library', path: 'library', key: 'navLibrary' },
  { id: 'me', path: 'me', key: 'navMe' },
];

export function langSelect(id, { compact = false } = {}) {
  const cur = getLang();
  const info = LANGUAGES.find((l) => l.code === cur);
  return `<label class="lang-select"><span class="visually-hidden">${t('language')}</span><span class="lang-code" aria-hidden="true">${info.short}</span>
    <select id="${id}" data-lang-select>${LANGUAGES.map((l) => `<option value="${l.code}" lang="${l.html}" ${l.code === cur ? 'selected' : ''}>${compact ? l.short : `${l.short} · ${l.label}`}</option>`).join('')}</select></label>`;
}

function bindLangSelects(root) {
  root.querySelectorAll('[data-lang-select]').forEach((s) => s.addEventListener('change', () => switchLanguage(s.value)));
}

const cur = (id, active) => (id === active ? 'aria-current="page"' : '');

function header(active) {
  const phone = matchMedia('(max-width: 599px)').matches;
  return `<header class="app-header"><a class="skip-link" href="#main" data-skip>${t('skip')}</a><div class="wrap">
    <a class="wordmark" href="${href('')}" aria-label="${t('brand')}, ${t('brandSub')}: ${t('home')}">${MARK}<span>${t('brand')}</span><small>${t('brandSub')}</small></a>
    <nav class="main-nav" aria-label="${t('navMain')}"><ul>${SECTIONS.filter((n) => n.id !== 'me').map((n) => `<li><a href="${href(n.path)}" ${cur(n.id, active)}>${t(n.key)}</a></li>`).join('')}</ul></nav>
    <div class="header-tools">
      <button class="search-field" type="button" data-search aria-haspopup="dialog">${icon('search', 'icon-sm')}<span>${t('searchPlaceholder')}</span></button>
      <button class="icon-btn search-btn" type="button" data-search aria-haspopup="dialog" aria-label="${t('search')}">${icon('search')}</button>
      ${langSelect('lang-header', { compact: phone })}
      <a class="icon-btn me-btn" href="${href('me')}" ${cur('me', active)}>${icon('me')}<span>${t('navMe')}</span></a>
    </div></div></header>`;
}

function bottomNav(active) {
  return `<nav class="bottom-nav" aria-label="${t('navMain')}"><ul>${SECTIONS.map((n) => `<li><a href="${href(n.path)}" ${cur(n.id, active)}>${icon(n.id)}<span>${t(n.key)}</span></a></li>`).join('')}</ul></nav>`;
}

function footer() {
  return `<footer class="app-footer"><div class="wrap"><span class="proto-flag">${t('previewFlag')}</span>
    <a href="${href('about/safety')}">${t('footerSafety')}</a><a href="${href('about/accessibility')}">${t('footerAccess')}</a><a href="${href('about/credits')}">${t('footerCredits')}</a>
    ${getLang() !== 'en' ? `<span>${t('unreviewed')}</span>` : ''}
    <span class="footer-lang">${langSelect('lang-footer')}</span></div></footer>`;
}

/**
 * Render the frame for a page and return the element the page mounts into.
 * chrome 'app': header, main, footer, bottom nav. chrome 'lesson': a bare root; the lesson
 * player draws its own focused header (lesson-experience.md: no app navigation inside a lesson).
 */
export function renderShell({ chrome, active }) {
  const body = document.body;
  body.className = chrome === 'lesson' ? 'lesson-page' : 'has-bottom-nav';
  if (chrome === 'lesson') {
    body.innerHTML = '<div id="app" class="lesson-app"></div>';
    const root = body.firstElementChild;
    bindTerms(root);
    return root;
  }
  body.innerHTML = `${header(active)}<main id="main" tabindex="-1"></main>${footer()}${bottomNav(active)}`;
  bindLangSelects(body);
  bindTerms(body);
  body.querySelector('[data-skip]').addEventListener('click', (e) => { e.preventDefault(); body.querySelector('#main').focus(); });
  body.querySelectorAll('[data-search]').forEach((b) => b.addEventListener('click', async () => (await import('./search.js')).openSearch(b)));
  return body.querySelector('#main');
}

export { bindLangSelects };
