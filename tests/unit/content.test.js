// D11: lesson content is valid against its schema and internally consistent (see scripts/validate-content.mjs).
import { it, expect } from 'vitest';
import { execFileSync } from 'node:child_process';

it('content/ passes schema and consistency checks', () => {
  const out = execFileSync(process.execPath, ['scripts/validate-content.mjs'], { encoding: 'utf8' });
  expect(out).toMatch(/Content valid/);
});
