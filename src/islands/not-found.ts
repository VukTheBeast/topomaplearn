// 404: redirect unprefixed page paths, otherwise show the page in the URL's language.
import { preferredLang, withLang, langInfo } from '../i18n/index.ts';
import { parse, href, PAGE_PATHS } from '../paths.ts';
import { shellParts } from '../ui/shell.ts';
import view from '../views/not-found.ts';

export function hydrateNotFound(boot: () => void): void {
  const { lang, path } = parse(location.pathname);
  if (!lang && (PAGE_PATHS as readonly string[]).includes(path)) {
    location.replace(href(path, preferredLang()) + location.search + location.hash);
    return;
  }
  const code = lang ?? 'en';
  if (code !== 'en') {
    document.documentElement.lang = langInfo(code).html;
    const { before, after, html, title } = withLang(code, () => ({ ...shellParts(null), html: view.render(), title: view.title() }));
    document.body.innerHTML = `${before}<main id="main" tabindex="-1">${html}</main>${after}`;
    document.title = title;
  }
  boot();
}
