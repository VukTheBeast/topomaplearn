// Exports every Serbian string with its generated Latin form and the English version, for the
// Serbian editorial reviewer (D-P6, D10). Output: i18n-review/sr-review.tsv (not committed).
// Run: npm run i18n:latin
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { cyrToLat, stripMarks } from '../src/i18n/translit.js';
import { STR } from '../src/i18n/strings.js';

const read = (p) => JSON.parse(readFileSync(new URL(`../${p}`, import.meta.url), 'utf8'));
const rows = [];
const walk = (v, where) => {
  if (v && typeof v === 'object' && typeof v.en === 'string' && typeof v.sr === 'string') { rows.push([where, stripMarks(v.sr), cyrToLat(v.sr), v.en]); return; }
  if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) walk(x, where ? `${where}.${k}` : k);
};
walk(STR, 'ui');
walk(read('content/lessons/contour-lines.json'), 'lesson.contour-lines');
walk(read('content/glossary.json').terms, 'glossary');
walk(read('content/curriculum.json'), 'curriculum');
const clean = (s) => s.replace(/[\t\n]/g, ' ');
mkdirSync(new URL('../i18n-review/', import.meta.url), { recursive: true });
writeFileSync(new URL('../i18n-review/sr-review.tsv', import.meta.url), ['id\tsr-Cyrl (source)\tsr-Latn (generated)\ten', ...rows.map((r) => r.map(clean).join('\t'))].join('\n') + '\n');
console.log(`${rows.length} strings → i18n-review/sr-review.tsv`);
