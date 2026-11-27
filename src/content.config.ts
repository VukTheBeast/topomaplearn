// Content collections. Lessons are validated with the Zod schema at build time (D11);
// the cross-reference checks run in CI (npm run test:content).
import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { Lesson } from './content/lesson-schema.ts';

const lessons = defineCollection({
  loader: glob({ pattern: '*.json', base: './content/lessons', generateId: ({ data }) => String(data.slug) }),
  schema: Lesson,
});

export const collections = { lessons };
