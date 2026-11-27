// Content checks (D11). Parses every content file with its Zod schema, then checks what a schema
// cannot: unique step ids, objectives that exist and are all practised, glossary terms and sources
// that resolve, route references and answers that agree with their options.
// Used by scripts/validate-content.ts (npm run test:content) and the unit tests.
import { Lesson, type LessonT } from './lesson-schema.ts';
import { Glossary, Curriculum, Sources } from './data-schema.ts';
import type { z } from 'zod';

export type Problem = { file: string; msg: string };
type Files = { lessons: Record<string, unknown>; glossary: unknown; curriculum: unknown; sources: unknown };

const ALLOWED_INLINE = /<\/?(b|i)>|<span class="data">|<\/span>/g;

function parse<T extends z.ZodType>(schema: T, data: unknown, file: string, out: Problem[]): z.infer<T> | null {
  const r = schema.safeParse(data);
  if (r.success) return r.data;
  for (const i of r.error.issues) out.push({ file, msg: `/${i.path.join('/')} ${i.message}` });
  return null;
}

export function checkLesson(L: LessonT, file: string, glossary: Record<string, unknown>, sources: Record<string, unknown>): Problem[] {
  const out: Problem[] = [];
  const fail = (msg: string) => out.push({ file, msg });
  const ids = L.steps.map((s) => s.id);
  ids.filter((id, i) => ids.indexOf(id) !== i).forEach((id) => fail(`duplicate step id "${id}"`));
  if (L.steps[0]?.type !== 'start') fail('first step must be "start"');
  if (L.steps.at(-1)?.type !== 'summary') fail('last step must be "summary"');
  const parts = new Set(L.parts.map((p) => p.n));
  L.steps.forEach((s) => { if (!parts.has(s.part)) fail(`${s.id}: unknown part ${s.part}`); });
  const objectives = new Set(L.objectives.map((o) => o.id));
  const practised = new Set<string>();
  for (const s of L.steps) {
    const it = s.item;
    if (it?.objective) { if (!objectives.has(it.objective)) fail(`${s.id}: unknown objective ${it.objective}`); practised.add(it.objective); }
    if (it?.kind === 'choice' && it.answer && !it.options.some((o) => o.k === it.answer)) fail(`${s.id}: answer "${it.answer}" is not an option`);
    if (it?.kind === 'hotspot') {
      const hs = new Set((s.figure.state?.hotspots ?? []).map((h) => h.id));
      it.answer.forEach((a) => { if (!hs.has(a)) fail(`${s.id}: hotspot answer "${a}" not on the figure`); });
      if (it.answer.length !== it.select) fail(`${s.id}: select (${it.select}) differs from the number of answers`);
    }
    for (const r of s.figure.state?.routes ?? []) if (!L.routes?.[r.ref]) fail(`${s.id}: unknown route "${r.ref}"`);
    if (s.figure.controls?.includes('walk') && s.task?.kind !== 'walk-both') fail(`${s.id}: walk control without a walk task`);
    for (const field of ['title', 'body'] as const) for (const k of ['en', 'sr'] as const) {
      const v = s[field]?.[k];
      if (v && /<[a-z/]/i.test(v.replace(ALLOWED_INLINE, ''))) fail(`${s.id}.${field}.${k}: HTML outside the allowed inline tags`);
    }
  }
  L.objectives.forEach((o) => { if (!practised.has(o.id)) fail(`objective ${o.id} has no practice item`); });
  const text = JSON.stringify(L);
  for (const m of text.matchAll(/\{\{t:([\w-]+)/g)) if (!glossary[m[1]!]) fail(`glossary term "${m[1]}" not in content/glossary.json`);
  for (const m of text.matchAll(/\[(S\d\d(?:, S\d\d)*)\]/g)) for (const id of m[1]!.split(', ')) if (!sources[id]) fail(`source ${id} not in the register`);
  return out;
}

export function checkContent(files: Files): { problems: Problem[]; passed: string[] } {
  const problems: Problem[] = [];
  const passed: string[] = [];
  const g = parse(Glossary, files.glossary, 'content/glossary.json', problems);
  const src = parse(Sources, files.sources, 'content/sources.json', problems);
  parse(Curriculum, files.curriculum, 'content/curriculum.json', problems);
  const terms = g?.terms ?? {};
  const sources = src?.sources ?? {};
  for (const [id, t] of Object.entries(terms)) {
    t.sources.forEach((s) => { if (!sources[s]) problems.push({ file: 'content/glossary.json', msg: `${id}: source ${s} not in the register` }); });
    if (!t.sources.length && !t.sourceNeeded) problems.push({ file: 'content/glossary.json', msg: `${id}: no source and no "sourceNeeded" note` });
  }
  for (const [file, data] of Object.entries(files.lessons)) {
    const L = parse(Lesson, data, file, problems);
    if (!L) continue;
    const p = checkLesson(L, file, terms, sources);
    problems.push(...p);
    if (!p.length) passed.push(`${file}: ${L.steps.length} steps, ${L.objectives.length} objectives, all practised`);
  }
  return { problems, passed };
}
