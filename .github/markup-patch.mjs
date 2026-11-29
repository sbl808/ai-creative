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

const BROKEN = `+'" )':''`;
const FIXED = `+'":''`;

let js = readFileSync('worker/src/frontend/ideas.js', 'utf8');
js = replaceOnce(js, BROKEN, FIXED, 'disabled handoff title attribute');
if (js.includes(`+\'" )')`)) fail('broken attribute still present');
writeFileSync('worker/src/frontend/ideas.js', js);

const testSource = [
  "import assert from 'node:assert/strict';",
  "import { readFileSync } from 'node:fs';",
  '',
  "const ideas = readFileSync(new URL('../worker/src/frontend/ideas.js', import.meta.url), 'utf8');",
  '',
  '// Regression guard: a stray ) used to close the generated title attribute of',
  '// the disabled handoff button, producing title="reason") in the DOM.',
  `assert.equal(ideas.includes(${JSON.stringify(BROKEN)}), false,`,
  "  'no stray ) may terminate a generated attribute value');",
  "assert.match(ideas, /title=\"'\\+esc\\(targetReason\\(s\\)\\)\\+'\"/,",
  "  'disabled handoff buttons keep a well-formed title attribute');",
  '',
  "const button = ideas.match(/<button[^>]*data-handoff/);",
  "assert.ok(button, 'handoff buttons are rendered');",
  '',
  "console.log('Idea markup quote checks passed.');",
  ''
].join('\n');
writeFileSync('scripts/idea-markup-quote-test.mjs', testSource);

console.log('markup patch applied');
