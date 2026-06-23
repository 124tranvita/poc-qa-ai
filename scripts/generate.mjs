#!/usr/bin/env node
// generate.mjs — FRONT DOOR.
// Spec (markdown) -> AI -> committed-quality Playwright test, with assertions traced to ACs.
//
//   node scripts/generate.mjs tests/specs/inventory.md
//
// Output: tests/e2e/<spec-name>.spec.ts (written, NOT auto-committed — QA reviews & commits).

import { readFileSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { runClaude, extractFenced } from './lib.mjs';

const specPath = process.argv[2];
if (!specPath) { console.error('usage: node scripts/generate.mjs <spec.md>'); process.exit(1); }

const spec = readFileSync(specPath, 'utf8');
const promptTemplate = readFileSync('prompts/generate.md', 'utf8');
const appMarkup = readFileSync('app/index.html', 'utf8');

const prompt = `${promptTemplate}

## INPUT SPEC — ${specPath}
${spec}

## APP MARKUP (reference for real locators — do not modify the app)
\`\`\`html
${appMarkup}
\`\`\`
`;

console.log(`[front door] generating test from ${specPath} ...`);
const out = runClaude(prompt);
const code = extractFenced(out, 'ts');

const name = basename(specPath).replace(/\.md$/, '');
const outPath = join('tests/e2e', `${name}.spec.ts`);
writeFileSync(outPath, code.endsWith('\n') ? code : code + '\n');

const acTags = (code.match(/\/\/\s*AC-\d+/g) || []).length;
console.log(`[front door] wrote ${outPath} (${code.split('\n').length} lines, ${acTags} AC-traced assertions)`);
console.log('[front door] next: npx playwright test  ->  QA review  ->  commit via PR');
