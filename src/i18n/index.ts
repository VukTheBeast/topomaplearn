// Localisation. English is its own localised version. Serbian is authored in Cyrillic (canonical)
// and Serbian Latin is generated with cyrToLat() (D-P6). Every Serbian string is an unreviewed draft (D10).
//
// The current language is module state. At build time each page renders synchronously inside
// withLang(); in the browser, boot() sets it once from <html lang>. Each page has one language,
// so the state never changes while a page is open.
import { LANGUAGES, DEFAULT_LANGUAGE, type LangCode, type Language } from '../config.ts';
import { cyrToLat, stripMarks } from './translit.ts';
import { STR } from './strings.ts';

export { cyrToLat, stripMarks, STR, LANGUAGES };
export type { LangCode };
/** A localised value: English and Serbian Cyrillic. */
export type LText = { en: string; sr?: string };
export type StrKey = keyof typeof STR;
type Vars = Record<string, string | number>;

let current: LangCode = DEFAULT_LANGUAGE;
export const getLang = (): LangCode => current;
export const isLang = (code: unknown): code is LangCode => LANGUAGES.some((l) => l.code === code);
export const langInfo = (code: LangCode = current): Language => LANGUAGES.find((l) => l.code === code) ?? LANGUAGES[0]!;
export const langFromSlug = (slug: string | undefined): LangCode | null => LANGUAGES.find((l) => l.slug === slug)?.code ?? null;

const STORE_KEY = 'topo.lang';
export function setLang(code: string): void {
  current = isLang(code) ? code : DEFAULT_LANGUAGE;
  if (typeof document !== 'undefined') document.documentElement.lang = langInfo(current).html;
}
/** Run a synchronous render in a language (build time), restoring the previous one. */
export function withLang<T>(code: LangCode, fn: () => T): T {
  const prev = current;
  current = code;
  try { return fn(); } finally { current = prev; }
}
/** Remember the reader's choice. A per-viewer convenience only; the URL always wins. */
export function rememberLang(code: LangCode): void { try { localStorage.setItem(STORE_KEY, code); } catch { /* storage unavailable */ } }
export function preferredLang(): LangCode {
  try { const s = localStorage.getItem(STORE_KEY); if (isLang(s)) return s; } catch { /* storage unavailable */ }
  const nav = (navigator.languages?.length ? navigator.languages : [navigator.language || '']).map((x) => x.toLowerCase());
  if (nav.some((x) => x.startsWith('sr'))) return nav.some((x) => x.includes('latn')) ? 'sr-Latn' : 'sr-Cyrl';
  return DEFAULT_LANGUAGE;
}

/** Resolve a localised value {en, sr} (sr = Cyrillic) for a language. Plain strings pass through. */
export function localize(v: LText | string | null | undefined, lang: LangCode = current, vars?: Vars): string {
  if (v == null) return '';
  let s: string;
  if (typeof v === 'string') s = stripMarks(v);
  else {
    s = lang === 'en' ? v.en : (v.sr ?? v.en);
    s = lang === 'sr-Latn' && v.sr ? cyrToLat(s) : stripMarks(s);
  }
  if (vars) s = s.replace(/\{(\w+)\}/g, (m: string, k: string) => (k in vars ? String(vars[k]) : m));
  return s;
}
export const L = (v: LText | string | null | undefined, vars?: Vars): string => localize(v, current, vars);

export function t(key: StrKey, vars?: Vars): string {
  const v = STR[key];
  if (!v) { if (import.meta.env?.DEV) console.warn('missing string', key); return key; }
  return localize(v, current, vars);
}

/** Localised numbers: decimal comma and dot grouping in Serbian. */
export function num(n: number, digits = 0): string {
  return new Intl.NumberFormat(current === 'en' ? 'en-GB' : 'sr-Latn-RS', { maximumFractionDigits: digits, minimumFractionDigits: digits }).format(n);
}
