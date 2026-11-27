// Serbian Cyrillic → Latin transliteration (D-P6, approved with modifications).
// Serbian is authored in Cyrillic (canonical). Latin is generated, never hand-written.
// Text inside [[ ]] is an explicit exception (acronyms, URLs, brands, units, notation) and is kept verbatim.
const C2L: Record<string, string> = {
  'а': 'a', 'б': 'b', 'в': 'v', 'г': 'g', 'д': 'd', 'ђ': 'đ', 'е': 'e', 'ж': 'ž', 'з': 'z', 'и': 'i', 'ј': 'j', 'к': 'k',
  'л': 'l', 'љ': 'lj', 'м': 'm', 'н': 'n', 'њ': 'nj', 'о': 'o', 'п': 'p', 'р': 'r', 'с': 's', 'т': 't', 'ћ': 'ć', 'у': 'u',
  'ф': 'f', 'х': 'h', 'ц': 'c', 'ч': 'č', 'џ': 'dž', 'ш': 'š',
};
const DIGRAPH_UP: Record<string, [string, string]> = { 'Љ': ['Lj', 'LJ'], 'Њ': ['Nj', 'NJ'], 'Џ': ['Dž', 'DŽ'] };

function translitRun(s: string): string {
  let out = '';
  for (let i = 0; i < s.length; i++) {
    const ch = s[i]!;
    if (DIGRAPH_UP[ch]) {
      // All-caps context (next or previous letter is uppercase Cyrillic) → "LJ"; otherwise title case "Lj".
      const nx = s[i + 1] || '', pv = s[i - 1] || '';
      const isUp = (c: string) => /[А-ЯЂЈЉЊЋЏ]/.test(c);
      out += DIGRAPH_UP[ch]![isUp(nx) || (isUp(pv) && !/[a-zа-я]/.test(nx)) ? 1 : 0];
      continue;
    }
    const lower = ch.toLowerCase();
    if (C2L[lower] !== undefined) {
      const l = C2L[lower]!;
      out += ch === lower ? l : l.charAt(0).toUpperCase() + l.slice(1);
    } else out += ch;
  }
  return out;
}

/** Cyrillic → Latin, keeping [[exceptions]] verbatim. */
export function cyrToLat(s: string): string {
  return s.split(/(\[\[[\s\S]*?\]\])/).map((part: string) => (part.startsWith('[[') ? part.slice(2, -2) : translitRun(part))).join('');
}

/** Remove exception markers without transliterating (for English and Cyrillic output). */
export const stripMarks = (s: string): string => s.replace(/\[\[([\s\S]*?)\]\]/g, '$1');
