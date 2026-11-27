// Client-side router. URLs are /{language}/{section}[/{lesson}], e.g. /en/learn/contour-lines.
// Every page is a lazily loaded module: { chrome, title(), mount(main, ctx) → cleanup? }.
// Hosting note: a static host must rewrite unknown paths to /index.html (SPA fallback). No deploy is set up.
import { LANGUAGES, DEFAULT_LANGUAGE } from './config.js';
import { langFromSlug, langInfo, setLang, preferredLang, rememberLang } from './i18n/index.js';

const ROUTES = [
  { path: '', page: () => import('./pages/home.js') },
  { path: 'learn', page: () => import('./pages/learn.js') },
  { path: 'learn/contour-lines', page: () => import('./pages/lesson.js') },
  { path: 'practice', page: () => import('./pages/section.js'), params: { section: 'practice' } },
  { path: 'explore', page: () => import('./pages/section.js'), params: { section: 'explore' } },
  { path: 'library', page: () => import('./pages/section.js'), params: { section: 'library' } },
  { path: 'me', page: () => import('./pages/me.js') },
  { path: 'about/safety', page: () => import('./pages/info.js'), params: { topic: 'safety' } },
  { path: 'about/accessibility', page: () => import('./pages/info.js'), params: { topic: 'access' } },
  { path: 'about/credits', page: () => import('./pages/info.js'), params: { topic: 'credits' } },
];
const NOT_FOUND = { page: () => import('./pages/not-found.js') };

/** Path for a route in a language: href('learn') → /en/learn */
export function href(path = '', lang) {
  const slug = langInfo(lang)?.slug ?? langInfo()?.slug ?? 'en';
  return `/${slug}/${path}`.replace(/\/+$/, '/').replace(/(.)\/$/, '$1');
}

/** Split a pathname into language and route path. */
export function parse(pathname) {
  const parts = pathname.replace(/^\/+|\/+$/g, '').split('/');
  const lang = langFromSlug(parts[0]);
  if (!lang) return { lang: null, path: parts.join('/') };
  return { lang, path: parts.slice(1).join('/') };
}

let cleanup = null;
let renderShell = null;
let token = 0;

export function startRouter(shell) {
  renderShell = shell;
  document.addEventListener('click', (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target.closest('a[href]');
    if (!a || a.target || a.hasAttribute('download') || a.dataset.reload !== undefined) return;
    const url = new URL(a.href, location.href);
    if (url.origin !== location.origin) return;
    if (url.pathname === location.pathname && url.hash) return; // in-page anchor
    e.preventDefault();
    navigate(url.pathname + url.search + url.hash);
  });
  addEventListener('popstate', () => render());
  return render();
}

export function navigate(to, { replace = false } = {}) {
  history[replace ? 'replaceState' : 'pushState'](null, '', to);
  return render();
}

/** Same page in another language. */
export function switchLanguage(code) {
  rememberLang(code);
  const { path } = parse(location.pathname);
  return navigate(href(path, code) + location.hash, { replace: true });
}

async function render() {
  const my = ++token;
  const { lang, path } = parse(location.pathname);
  if (!lang) {
    // "/" or an unprefixed path: send the reader to their language.
    const code = preferredLang();
    history.replaceState(null, '', href(path, code) + location.search + location.hash);
    return render();
  }
  setLang(lang);
  const route = ROUTES.find((r) => r.path === path) ?? NOT_FOUND;
  const mod = await route.page();
  if (my !== token) return; // a newer navigation started
  try { cleanup?.(); } catch (err) { console.error(err); }
  cleanup = null;
  const page = mod.default;
  const main = renderShell({ chrome: page.chrome ?? 'app', active: page.section?.(route.params) ?? null, path });
  document.title = page.title(route.params);
  cleanup = (await page.mount(main, { params: route.params ?? {}, path, lang })) ?? null;
  if (my === token) {
    if (!location.hash) window.scrollTo(0, 0);
    document.dispatchEvent(new CustomEvent('topo:page', { detail: { path, lang } }));
  }
}

export { LANGUAGES, DEFAULT_LANGUAGE };
