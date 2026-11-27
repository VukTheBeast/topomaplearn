// App shell: header, five-section navigation (D-P3), footer, language switcher.
// Phone: top bar with wordmark, search and language, plus a bottom bar with the five sections.
// ≥ 600 px: the sections move into the top bar (Me stays as an icon button on the right).
// The markup is rendered at build time (shellParts); bindShell() wires it up in the browser.
import { t, getLang, LANGUAGES, rememberLang, isLang, type StrKey } from '../i18n/index.ts';
import { href } from '../paths.ts';
import { icon, type IconName } from './icons.ts';
import { MARK } from './mark.ts';
import { bindTerms } from './glossary.ts';

export type SectionId = 'learn' | 'practice' | 'explore' | 'library' | 'me';
export const SECTIONS: { id: SectionId & IconName; path: string; key: StrKey }[] = [
  { id: 'learn', path: 'learn', key: 'navLearn' },
  { id: 'practice', path: 'practice', key: 'navPractice' },
  { id: 'explore', path: 'explore', key: 'navExplore' },
  { id: 'library', path: 'library', key: 'navLibrary' },
  { id: 'me', path: 'me', key: 'navMe' },
];

/** compact: options show only the language code (the lesson header on phones and tablets). */
export function langSelect(id: string, { compact = false } = {}): string {
  const cur = getLang();
  const info = LANGUAGES.find((l) => l.code === cur)!;
  return `<label class="lang-select"><span class="visually-hidden">${t('language')}</span><span class="lang-code" aria-hidden="true">${info.short}</span>
    <select id="${id}" data-lang-select>${LANGUAGES.map((l) => `<option value="${l.code}" lang="${l.html}" data-long="${l.short} · ${l.label}" ${l.code === cur ? 'selected' : ''}>${compact ? l.short : `${l.short} · ${l.label}`}</option>`).join('')}</select></label>`;
}
/** Show full language names in a compact select (when there is room). */
export function expandLangSelect(select: HTMLSelectElement): void {
  for (const o of select.options) if (o.dataset.long) o.textContent = o.dataset.long;
}

const cur = (id: string, active: string | null) => (id === active ? 'aria-current="page"' : '');

function header(active: string | null): string {
  return `<header class="app-header"><a class="skip-link" href="#main" data-skip>${t('skip')}</a><div class="wrap">
    <a class="wordmark" href="${href('')}" aria-label="${t('brand')}, ${t('brandSub')}: ${t('home')}">${MARK}<span>${t('brand')}</span><small>${t('brandSub')}</small></a>
    <nav class="main-nav" aria-label="${t('navMain')}"><ul>${SECTIONS.filter((n) => n.id !== 'me').map((n) => `<li><a href="${href(n.path)}" ${cur(n.id, active)}>${t(n.key)}</a></li>`).join('')}</ul></nav>
    <div class="header-tools">
      <button class="search-field" type="button" data-search aria-haspopup="dialog">${icon('search', 'icon-sm')}<span>${t('searchPlaceholder')}</span></button>
      <button class="icon-btn search-btn" type="button" data-search aria-haspopup="dialog" aria-label="${t('search')}">${icon('search')}</button>
      ${langSelect('lang-header')}
      <a class="icon-btn me-btn" href="${href('me')}" ${cur('me', active)}>${icon('me')}<span>${t('navMe')}</span></a>
    </div></div></header>`;
}

function bottomNav(active: string | null): string {
  return `<nav class="bottom-nav" aria-label="${t('navMain')}"><ul>${SECTIONS.map((n) => `<li><a href="${href(n.path)}" ${cur(n.id, active)}>${icon(n.id)}<span>${t(n.key)}</span></a></li>`).join('')}</ul></nav>`;
}

function footer(): string {
  return `<footer class="app-footer"><div class="wrap"><span class="proto-flag">${t('previewFlag')}</span>
    <a href="${href('about/safety')}">${t('footerSafety')}</a><a href="${href('about/accessibility')}">${t('footerAccess')}</a><a href="${href('about/credits')}">${t('footerCredits')}</a>
    ${getLang() !== 'en' ? `<span>${t('unreviewed')}</span>` : ''}
    <span class="footer-lang">${langSelect('lang-footer')}</span></div></footer>`;
}

/** The frame around a page with app chrome: everything before and after <main>. */
export function shellParts(active: string | null): { before: string; after: string } {
  return { before: header(active), after: footer() + bottomNav(active) };
}

/** Language selects go to the same page in the chosen language (the page path is on <body>). */
export function bindLangSelects(root: ParentNode): void {
  root.querySelectorAll<HTMLSelectElement>('[data-lang-select]').forEach((s) => s.addEventListener('change', () => {
    if (!isLang(s.value)) return;
    rememberLang(s.value);
    location.assign(href(document.body.dataset.path ?? '', s.value) + location.hash);
  }));
}

/** Wire up the prerendered shell: language, skip link, search, glossary terms. */
export function bindShell(body: HTMLElement = document.body): void {
  bindLangSelects(body);
  bindTerms(body);
  body.querySelector('[data-skip]')?.addEventListener('click', (e) => { e.preventDefault(); body.querySelector<HTMLElement>('#main')?.focus(); });
  body.querySelectorAll<HTMLButtonElement>('[data-search]').forEach((b) => b.addEventListener('click', async () => (await import('./search.ts')).openSearch(b)));
}
