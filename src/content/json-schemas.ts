// JSON Schema output of the Zod content schemas, for editor autocompletion and outside tools.
import { z } from 'zod';
import { Lesson } from './lesson-schema.ts';
import { Glossary, Curriculum } from './data-schema.ts';

const out = (schema: z.ZodType, id: string, title: string) =>
  `${JSON.stringify({ $id: id, title, $comment: 'Generated from src/content/*.ts by npm run content:schema. Do not edit.', ...z.toJSONSchema(schema, { io: 'input', unrepresentable: 'any' }) }, null, 2)}\n`;

export const schemaFiles = (): Record<string, string> => ({
  'content/schema/lesson.schema.json': out(Lesson, 'https://topo.example/schema/lesson.schema.json', 'Topo lesson (D11)'),
  'content/schema/glossary.schema.json': out(Glossary, 'https://topo.example/schema/glossary.schema.json', 'Topo glossary'),
  'content/schema/curriculum.schema.json': out(Curriculum, 'https://topo.example/schema/curriculum.schema.json', 'Topo curriculum'),
});
