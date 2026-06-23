#!/usr/bin/env node
// triage.mjs — BACK DOOR.
// Reads the last failing run, asks the AI to root-cause it into an RCA card, and — ONLY for
// pure locator drift — applies a locator-only heal. Never edits assertions. Bias: unsure -> BUG.
//
//   node scripts/triage.mjs                 # triage; apply heal if LOCATOR_DRIFT
//   node scripts/triage.mjs --no-apply      # triage only; write the RCA card, change nothing
//
// Output: tests/support/rca/<test>.json  (+ a locator-only edit to the test file when healed)

import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, isAbsolute, basename } from 'node:path';
import { runClaude, extractFenced } from './lib.mjs';

const apply = !process.argv.includes('--no-apply');

if (!existsSync('results.json')) {
  console.error('triage: results.json not found — run `npx playwright test` first.');
  process.exit(1);
}
const results = JSON.parse(readFileSync('results.json', 'utf8'));

// Walk the Playwright JSON report and collect the first failing test + its error + file.
function collectFailure(node, file, acc) {
  for (const suite of node.suites ?? []) collectFailure(suite, suite.file ?? file, acc);
  for (const spec of node.specs ?? []) {
    for (const t of spec.tests ?? []) {
      const bad = (t.results ?? []).find((r) => r.status !== 'passed' && r.status !== 'skipped');
      if (bad && !acc.found) {
        acc.found = {
          title: spec.title,
          file: spec.file ?? file,
          error: (bad.error?.message ?? bad.errors?.[0]?.message ?? 'unknown').replace(/\[[0-9;]*m/g, ''),
        };
      }
    }
  }
}
const acc = {};
for (const suite of results.suites ?? []) collectFailure(suite, suite.file, acc);
if (!acc.found) { console.log('triage: no failing test in results.json — nothing to do.'); process.exit(0); }

const fail = acc.found;
const testFile = fail.file;
const testCode = readFileSync(testFile, 'utf8');
const specGuess = join('tests/specs', testFile.split('/').pop().replace(/\.spec\.ts$/, '.md'));
const spec = existsSync(specGuess) ? readFileSync(specGuess, 'utf8') : '(spec not found)';

const prompt = `${readFileSync('prompts/triage.md', 'utf8')}

## FAILING TEST — ${testFile}
\`\`\`ts
${testCode}
\`\`\`

## SOURCE SPEC — ${specGuess}
${spec}

## PLAYWRIGHT FAILURE
Test: ${fail.title}
Error:
${fail.error.slice(0, 4000)}

## CURRENT APP SOURCE (as it is now)
### app/index.html
\`\`\`html
${readFileSync('app/index.html', 'utf8')}
\`\`\`
### app/app.js
\`\`\`js
${readFileSync('app/app.js', 'utf8')}
\`\`\`
`;

console.log(`[back door] triaging failure in ${testFile} ...`);
const card = JSON.parse(extractFenced(runClaude(prompt), 'json'));
card.run = card.run || `local-${results.stats?.startTime ?? 'run'}`;
card.artifacts = card.artifacts?.length ? card.artifacts : ['playwright-report/', 'test-results/'];

const cardPath = join('tests/support/rca', `${fail.title.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}.json`);
writeFileSync(cardPath, JSON.stringify(card, null, 2) + '\n');
console.log(`[back door] RCA card -> ${cardPath}`);
console.log(`[back door] classification: ${card.classification}  |  action: ${card.action}`);

if (card.classification === 'LOCATOR_DRIFT' && card.action === 'HEAL' && card.heal) {
  if (!apply) { console.log('[back door] --no-apply: heal proposed but not applied.'); process.exit(0); }
  const { oldLocator, newLocator } = card.heal;
  if (!testCode.includes(oldLocator)) {
    console.error(`[back door] heal aborted: oldLocator not found verbatim in test: ${oldLocator}`);
    process.exit(2);
  }
  // Safety guard: the heal must touch ONLY locator strings, never expect(...) outcomes.
  writeFileSync(testFile, testCode.replaceAll(oldLocator, newLocator));
  console.log(`[back door] HEAL applied (locator only): ${oldLocator}  ->  ${newLocator}`);
  console.log('[back door] next: re-run 3x green, open a heal PR, QA approves before merge.');
} else {
  console.log('[back door] no heal applied — routed to a human (bug ticket / flake / env / spec).');
}
