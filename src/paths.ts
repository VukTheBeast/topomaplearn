// URLs. Every page is prerendered per language: /{lang}/{path}, e.g. /en/learn/contour-lines.
// The site is a set of static pages (Astro, output: 'static'); navigation is ordinary page loads.
import { langFromSlug, langInfo, type LangCode } from './i18n/index.ts';

/** Every page path below the language prefix. The 404 page uses it to redirect unprefixed URLs. */
export const PAGE_PATHS = [
  '', 'learn', 'learn/contour-lines', 'practice', 'explore', 'library', 'me',
  'about/safety', 'about/accessibility', 'about/credits',
] as const;
export type PagePath = (typeof PAGE_PATHS)[number];

/** Curriculum lesson id → built lesson page. Only the pilot exists in milestone 1. */
export const BUILT_LESSONS: Record<string, PagePath> = { 'understanding-contour-lines': 'learn/contour-lines' };

/** Path for a page in a language: href('learn') → /en/learn, href('') → /en/ */
export function href(path = '', lang?: LangCode): string {
  const slug = langInfo(lang).slug;
  return path ? `/${slug}/${path}` : `/${slug}/`;
}

/** Split a pathname into language and page path. */
export function parse(pathname: string): { lang: LangCode | null; path: string } {
  const parts = pathname.replace(/^\/+|\/+$/g, '').split('/');
  const lang = langFromSlug(parts[0]);
  if (!lang) return { lang: null, path: parts.join('/') };
  return { lang, path: parts.slice(1).join('/') };
}
