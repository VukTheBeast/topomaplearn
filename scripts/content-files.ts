// Reads every content file from disk, for the checker and the schema generator.
import { readFileSync, readdirSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const read = (p: string): unknown => JSON.parse(readFileSync(new URL(p, root), 'utf8'));

export function readContent() {
  const lessons: Record<string, unknown> = {};
  for (const f of readdirSync(new URL('content/lessons/', root)).filter((x) => x.endsWith('.json'))) lessons[`content/lessons/${f}`] = read(`content/lessons/${f}`);
  return { lessons, glossary: read('content/glossary.json'), curriculum: read('content/curriculum.json'), sources: read('content/sources.json') };
}
