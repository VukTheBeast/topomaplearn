// Exports every Serbian string with its generated Latin form and the English version, for the
// Serbian editorial reviewer (D-P6, D10). Output: i18n-review/sr-review.tsv (not committed).
// Run: npm run i18n:latin
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { cyrToLat, stripMarks } from '../src/i18n/translit.ts';
import { STR } from '../src/i18n/strings.ts';

const read = (p: string): unknown => JSON.parse(readFileSync(new URL(`../${p}`, import.meta.url), 'utf8'));
const rows: string[][] = [];
const walk = (v: unknown, where: string): void => {
  if (!v || typeof v !== 'object') return;
  const o = v as Record<string, unknown>;
  if (typeof o.en === 'string' && typeof o.sr === 'string') { rows.push([where, stripMarks(o.sr), cyrToLat(o.sr), o.en]); return; }
  for (const [k, x] of Object.entries(o)) walk(x, where ? `${where}.${k}` : k);
};
walk(STR, 'ui');
walk(read('content/lessons/contour-lines.json'), 'lesson.contour-lines');
walk((read('content/glossary.json') as { terms: unknown }).terms, 'glossary');
walk(read('content/curriculum.json'), 'curriculum');
const clean = (s: string) => s.replace(/[\t\n]/g, ' ');
mkdirSync(new URL('../i18n-review/', import.meta.url), { recursive: true });
writeFileSync(new URL('../i18n-review/sr-review.tsv', import.meta.url), ['id\tsr-Cyrl (source)\tsr-Latn (generated)\ten', ...rows.map((r) => r.map(clean).join('\t'))].join('\n') + '\n');
console.log(`${rows.length} strings → i18n-review/sr-review.tsv`);
