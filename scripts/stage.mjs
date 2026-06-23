#!/usr/bin/env node
// stage.mjs — flip the sample app between three deterministic states.
//
//   node scripts/stage.mjs baseline   restore the correct, working app
//   node scripts/stage.mjs drift      rename a locator (app still works) -> must HEAL
//   node scripts/stage.mjs bug        break "add item" behaviour          -> must FILE A BUG
//
// The pristine source lives in app/variants/*.baseline.*; this script always
// rebuilds app/index.html and app/app.js from it, so states never compound.

import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const variant = process.argv[2];

if (!['baseline', 'drift', 'bug'].includes(variant)) {
  console.error('usage: node scripts/stage.mjs <baseline|drift|bug>');
  process.exit(1);
}

let html = readFileSync(join(root, 'app/variants/index.baseline.html'), 'utf8');
let js = readFileSync(join(root, 'app/variants/app.baseline.js'), 'utf8');

if (variant === 'drift') {
  // The app moved: the add button's test id was renamed. Behaviour is unchanged
  // (renamed in BOTH the markup and the handler), so only the TEST's locator is stale.
  html = html.replaceAll('add-item-btn', 'add-item-button');
  js = js.replaceAll('add-item-btn', 'add-item-button');
}

if (variant === 'bug') {
  // A real defect: clicking "Add item" no longer appends the item to the list.
  // Locators are all intact; only the expected OUTCOME is violated.
  const appendBlock = `    const li = document.createElement('li');
    li.textContent = value;
    document.querySelector('[data-testid="item-list"]').appendChild(li);
`;
  if (!js.includes(appendBlock)) {
    console.error('stage.mjs: could not find the append block to break — baseline changed?');
    process.exit(1);
  }
  js = js.replace(appendBlock, '    // BUG: append removed — item is never added to the list.\n');
}

writeFileSync(join(root, 'app/index.html'), html);
writeFileSync(join(root, 'app/app.js'), js);
console.log(`app staged: ${variant}`);
