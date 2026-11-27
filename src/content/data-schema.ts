// Schemas for the shared content files: glossary, curriculum and the source register.
// Like the lesson schema, these are the source for the generated JSON Schemas in content/schema/.
import { z } from 'zod';
import { Text } from './lesson-schema.ts';

export const Glossary = z.strictObject({
  $schema: z.string().optional(),
  terms: z.record(z.string().regex(/^[a-z0-9-]+$/), z.strictObject({
    term: Text,
    def: Text,
    sources: z.array(z.string().regex(/^S\d\d$/)),
    review: z.enum(['unreviewed', 'reviewed']).describe('Expert and Serbian editorial review (D10)'),
    sourceNeeded: z.string().optional().describe('Why the definition has no source yet'),
  })),
});

const CurriculumLesson = z.strictObject({
  id: z.string(),
  n: z.string(),
  title: Text,
  min: z.number().int().min(1).nullable().optional().describe("Minutes; null until the lesson is designed"),
  pilot: z.boolean().optional(),
  lenses: z.array(z.enum(['why', 'field'])).optional(),
  taster: z.boolean().optional(),
});

export const Curriculum = z.strictObject({
  $schema: z.string().optional(),
  levels: z.array(z.strictObject({
    id: z.string(),
    n: z.number().int(),
    title: Text,
    tag: Text,
    later: Text.optional(),
    capstone: z.strictObject({ title: Text, min: z.number().int() }).optional(),
    modules: z.array(z.strictObject({ id: z.string(), n: z.string(), title: Text, lessons: z.array(CurriculumLesson) })),
  })),
  paths: z.array(z.strictObject({
    id: z.string(), title: Text, for: Text, lens: z.enum(['why', 'field']), time: Text, fig: z.enum(['route', 'contours', 'bearing', 'dem']),
  })),
});

export const Sources = z.strictObject({
  $comment: z.string().optional(),
  sources: z.record(z.string().regex(/^S\d\d$/), z.strictObject({
    title: z.string(), publisher: z.string(), url: z.url().nullable(), status: z.string(),
  })),
});
