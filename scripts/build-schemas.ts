// Writes JSON Schemas for editors from the Zod schemas, which are the source of truth.
// Run: npm run content:schema. A unit test fails when the committed files are out of date.
import { writeFileSync } from 'node:fs';
import { schemaFiles } from '../src/content/json-schemas.ts';

for (const [file, json] of Object.entries(schemaFiles())) {
  writeFileSync(new URL(`../${file}`, import.meta.url), json);
  console.log(`wrote ${file}`);
}
