import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const ideas = readFileSync(new URL('../worker/src/frontend/ideas.js', import.meta.url), 'utf8');
const BROKEN = "+'\")':''";
const FIXED = "+'\"':''";

assert.equal(ideas.includes(BROKEN), false, 'no stray ) may terminate a generated attribute value');
assert.ok(ideas.includes(FIXED), 'disabled handoff buttons close the title attribute correctly');
assert.ok(ideas.includes('data-handoff'), 'handoff buttons are rendered');

console.log('Idea markup quote checks passed.');
