// Validates lesson content against the D11 schema, then checks what a schema cannot:
// unique step IDs, objectives that exist and are all practised, glossary terms and sources that resolve,
// route references, and answers that are consistent with their options. Run: npm run test:content
import { readFileSync, readdirSync } from 'node:fs';
import Ajv2020 from 'ajv/dist/2020.js';

const read = (p) => JSON.parse(readFileSync(new URL(`../${p}`, import.meta.url), 'utf8'));
const schema = read('content/schema/lesson.schema.json');
const glossary = read('content/glossary.json').terms;
const sources = read('content/sources.json').sources;
const ajv = new Ajv2020({ allErrors: true, strict: true, strictRequired: false, allowUnionTypes: true });
const validate = ajv.compile(schema);

let problems = 0;
const fail = (file, msg) => { problems++; console.log(`FAIL  ${file}: ${msg}`); };

for (const f of readdirSync(new URL('../content/lessons/', import.meta.url)).filter((x) => x.endsWith('.json'))) {
  const file = `content/lessons/${f}`;
  const L = read(file);
  if (!validate(L)) { for (const e of validate.errors) fail(file, `${e.instancePath} ${e.message}`); continue; }
  const ids = L.steps.map((s) => s.id);
  ids.filter((id, i) => ids.indexOf(id) !== i).forEach((id) => fail(file, `duplicate step id "${id}"`));
  if (L.steps[0].type !== 'start') fail(file, 'first step must be "start"');
  if (L.steps.at(-1).type !== 'summary') fail(file, 'last step must be "summary"');
  const parts = new Set(L.parts.map((p) => p.n));
  L.steps.forEach((s) => { if (!parts.has(s.part)) fail(file, `${s.id}: unknown part ${s.part}`); });
  const objectives = new Set(L.objectives.map((o) => o.id));
  const practised = new Set();
  for (const s of L.steps) {
    const it = s.item;
    if (it?.objective) { if (!objectives.has(it.objective)) fail(file, `${s.id}: unknown objective ${it.objective}`); practised.add(it.objective); }
    if (it?.kind === 'choice' && it.answer && !it.options.some((o) => o.k === it.answer)) fail(file, `${s.id}: answer "${it.answer}" is not an option`);
    if (it?.kind === 'hotspot') {
      const hs = new Set((s.figure.state?.hotspots || []).map((h) => h.id));
      it.answer.forEach((a) => { if (!hs.has(a)) fail(file, `${s.id}: hotspot answer "${a}" not on the figure`); });
      if (it.answer.length !== it.select) fail(file, `${s.id}: select (${it.select}) differs from the number of answers`);
    }
    for (const r of s.figure.state?.routes || []) if (!L.routes?.[r.ref]) fail(file, `${s.id}: unknown route "${r.ref}"`);
    if (s.figure.controls?.includes('walk') && s.task?.kind !== 'walk-both') fail(file, `${s.id}: walk control without a walk task`);
  }
  L.objectives.forEach((o) => { if (!practised.has(o.id)) fail(file, `objective ${o.id} has no practice item`); });
  const text = JSON.stringify(L);
  for (const m of text.matchAll(/\{\{t:([\w-]+)/g)) if (!glossary[m[1]]) fail(file, `glossary term "${m[1]}" not in content/glossary.json`);
  for (const m of text.matchAll(/\[(S\d\d(?:, S\d\d)*)\]/g)) for (const id of m[1].split(', ')) if (!sources[id]) fail(file, `source ${id} not in the register`);
  for (const [lang, k] of [['en', 'en'], ['sr', 'sr']]) {
    for (const s of L.steps) for (const field of ['title', 'body']) {
      const v = s[field]?.[k]; if (!v) continue;
      const tags = v.replace(/<\/?(b|i)>|<span class="data">|<\/span>/g, '');
      if (/<[a-z/]/i.test(tags)) fail(file, `${s.id}.${field}.${lang}: HTML outside the allowed inline tags`);
    }
  }
  console.log(`PASS  ${file}: ${L.steps.length} steps, ${L.objectives.length} objectives, all practised`);
}
for (const [id, g] of Object.entries(glossary)) {
  if (!g.term?.en || !g.term?.sr || !g.def?.en || !g.def?.sr) fail('content/glossary.json', `${id}: missing text`);
  g.sources.forEach((s) => { if (!sources[s]) fail('content/glossary.json', `${id}: source ${s} not in the register`); });
  if (!g.sources.length && !g.sourceNeeded) fail('content/glossary.json', `${id}: no source and no "sourceNeeded" note`);
}
console.log(problems ? `\n${problems} content problems` : '\nContent valid');
process.exit(problems ? 1 : 0);
