import { readFileSync, writeFileSync } from 'node:fs';

function fail(message) {
  console.error('markup patch failed: ' + message);
  process.exit(1);
}

function replaceOnce(text, from, to, label) {
  const parts = text.split(from);
  if (parts.length !== 2) fail('anchor not unique (' + (parts.length - 1) + ' hits): ' + label);
  return parts[0] + to + parts[1];
}

const SQ = String.fromCharCode(39);
const DQ = String.fromCharCode(34);
const BROKEN = '+' + SQ + DQ + ')' + SQ + ':' + SQ + SQ;
const FIXED = '+' + SQ + DQ + SQ + ':' + SQ + SQ;

let js = readFileSync('worker/src/frontend/ideas.js', 'utf8');
js = replaceOnce(js, BROKEN, FIXED, 'disabled handoff title attribute');
if (js.includes(BROKEN)) fail('broken attribute still present');
writeFileSync('worker/src/frontend/ideas.js', js);

const testSource = [
  "import assert from 'node:assert/strict';",
  "import { readFileSync } from 'node:fs';",
  '',
  "const ideas = readFileSync(new URL('../worker/src/frontend/ideas.js', import.meta.url), 'utf8');",
  `const BROKEN = ${JSON.stringify(BROKEN)};`,
  `const FIXED = ${JSON.stringify(FIXED)};`,
  '',
  "assert.equal(ideas.includes(BROKEN), false, 'no stray ) may terminate a generated attribute value');",
  "assert.ok(ideas.includes(FIXED), 'disabled handoff buttons close the title attribute correctly');",
  "assert.ok(ideas.includes('data-handoff'), 'handoff buttons are rendered');",
  '',
  "console.log('Idea markup quote checks passed.');",
  ''
].join('\n');
writeFileSync('scripts/idea-markup-quote-test.mjs', testSource);

console.log('markup patch applied');
