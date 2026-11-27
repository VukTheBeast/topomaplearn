// Checks all content: Zod schemas plus consistency rules (src/content/check.ts). Run: npm run test:content
import { checkContent } from '../src/content/check.ts';
import { readContent } from './content-files.ts';

const { problems, passed } = checkContent(readContent());
for (const p of passed) console.log(`PASS  ${p}`);
for (const p of problems) console.log(`FAIL  ${p.file}: ${p.msg}`);
console.log(problems.length ? `\n${problems.length} content problems` : '\nContent valid');
process.exit(problems.length ? 1 : 0);
