// Localisation. English is its own localised version. Serbian is authored in Cyrillic (canonical)
// and Serbian Latin is generated with cyrToLat() (D-P6). Every Serbian string is an unreviewed draft (D10).
import { LANGUAGES, DEFAULT_LANGUAGE } from '../config.js';
import { cyrToLat, stripMarks } from './translit.js';
import { STR } from './strings.js';

export { cyrToLat, stripMarks, STR, LANGUAGES };

let current = DEFAULT_LANGUAGE;
export const getLang = () => current;
export const langInfo = (code = current) => LANGUAGES.find((l) => l.code === code);
export const langFromSlug = (slug) => LANGUAGES.find((l) => l.slug === slug)?.code ?? null;

const STORE_KEY = 'topo.lang';
export function setLang(code) {
  if (!langInfo(code)) code = DEFAULT_LANGUAGE;
  current = code;
  document.documentElement.lang = langInfo(code).html;
}
/** Remember the reader's choice. A per-viewer convenience only; the URL always wins. */
export function rememberLang(code) { try { localStorage.setItem(STORE_KEY, code); } catch { /* storage unavailable */ } }
export function preferredLang() {
  try { const s = localStorage.getItem(STORE_KEY); if (langInfo(s)) return s; } catch { /* storage unavailable */ }
  const nav = (navigator.languages || [navigator.language || '']).map((x) => x.toLowerCase());
  if (nav.some((x) => x.startsWith('sr'))) return nav.some((x) => x.includes('latn')) ? 'sr-Latn' : 'sr-Cyrl';
  return DEFAULT_LANGUAGE;
}

/** Resolve a localised value {en, sr} (sr = Cyrillic) for a language. Plain strings pass through. */
export function localize(v, lang = current, vars) {
  if (v == null) return '';
  let s;
  if (typeof v === 'string') s = stripMarks(v);
  else {
    s = lang === 'en' ? v.en : (v.sr ?? v.en);
    s = lang === 'sr-Latn' && v.sr ? cyrToLat(s) : stripMarks(s);
  }
  if (vars) s = s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));
  return s;
}
export const L = (v, vars) => localize(v, current, vars);

export function t(key, vars) {
  const v = STR[key];
  if (!v) { if (import.meta.env?.DEV) console.warn('missing string', key); return key; }
  return localize(v, current, vars);
}

/** Localised numbers: decimal comma and dot grouping in Serbian. */
export function num(n, digits = 0) {
  return new Intl.NumberFormat(current === 'en' ? 'en-GB' : 'sr-Latn-RS', { maximumFractionDigits: digits, minimumFractionDigits: digits }).format(n);
}
