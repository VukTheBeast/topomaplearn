// D11: lesson content is valid against its Zod schema and internally consistent (src/content/check.ts).
import { describe, it, expect } from 'vitest';
import { checkContent } from '../../src/content/check.ts';
import { Lesson } from '../../src/content/lesson-schema.ts';
import { schemaFiles } from '../../src/content/json-schemas.ts';
import { readContent } from '../../scripts/content-files.ts';
import { readFileSync } from 'node:fs';

const files = readContent();
const lesson = files.lessons['content/lessons/contour-lines.json'] as Record<string, unknown> & { steps: Record<string, unknown>[] };
const clone = <T>(v: T): T => structuredClone(v);

describe('content', () => {
  it('passes the schemas and the consistency checks', () => {
    const { problems, passed } = checkContent(files);
    expect(problems).toEqual([]);
    expect(passed).toHaveLength(1);
  });

  it('rejects unknown fields (the schema is strict)', () => {
    const bad = clone(lesson); bad.steps[0]!.colour = 'red';
    expect(Lesson.safeParse(bad).success).toBe(false);
  });

  it('rejects a scored choice without an answer', () => {
    const bad = clone(lesson);
    const step = bad.steps.find((s) => (s.item as { kind?: string; unscored?: boolean } | undefined)?.kind === 'choice' && !(s.item as { unscored?: boolean }).unscored)!;
    delete (step.item as Record<string, unknown>).answer;
    expect(Lesson.safeParse(bad).success).toBe(false);
  });

  it('reports an objective with no practice item', () => {
    const bad = clone(lesson) as unknown as { objectives: { id: string; text: unknown }[] };
    bad.objectives.push({ id: 'O9', text: { en: 'x', sr: 'х' } });
    const { problems } = checkContent({ ...files, lessons: { 'x.json': bad } });
    expect(problems.map((p) => p.msg)).toContain('objective O9 has no practice item');
  });

  it('content/schema/*.json is generated from the Zod schemas and up to date (npm run content:schema)', () => {
    for (const [file, json] of Object.entries(schemaFiles())) expect(readFileSync(new URL(`../../${file}`, import.meta.url), 'utf8'), file).toBe(json);
  });
});
