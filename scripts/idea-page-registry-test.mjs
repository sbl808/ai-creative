// T2 — the Idea Workspace page renders categories and handoff targets from the
// injected registry, so the UI cannot drift from what the server accepts.
import assert from 'node:assert/strict';
import { IDEAS_HTML } from '../worker/src/frontend/ideas.js';
import { IDEA_CATEGORIES } from '../worker/src/frontend/ideas/categories.js';
import { ideaTargetView } from '../worker/src/frontend/ideas/targets.js';

const match = IDEAS_HTML.match(/window\.AICS_IDEA_PAGE_DATA=(.*?);<\/script>/s);
assert.ok(match, 'page data must be embedded in a script tag');

const data = JSON.parse(match[1]);
assert.equal(data.contractVersion, 1);
assert.deepEqual(data.targets, ideaTargetView().targets);
assert.deepEqual(
  data.categories,
  IDEA_CATEGORIES.map((category) => ({ id: category.id, label: category.label })),
);
assert.equal(data.targets.length, 7);
assert.equal(data.targets.find((target) => target.id === 'subtitle').transport, 'none');

// Category select only offers the five real categories.
const categoryBlock = IDEAS_HTML.match(/<select id="ideaCategory">([\s\S]*?)<\/select>/)[1];
assert.equal((categoryBlock.match(/<option/g) || []).length, 5);
assert.ok(!categoryBlock.includes('value="voice"'));
for (const category of IDEA_CATEGORIES) {
  assert.ok(categoryBlock.includes(`value="${category.id}"`), `missing option ${category.id}`);
}

// The editor's suggestedStudio select offers only Studios the server accepts.
const studioBlock = IDEAS_HTML.match(/<select id="editStudio">([\s\S]*?)<\/select>/)[1];
assert.equal((studioBlock.match(/<option/g) || []).length, 6);
assert.ok(studioBlock.includes('value="voice"'));
assert.ok(!studioBlock.includes('value="subtitle"'));

// No second hardcoded target list; the page reads the injected one.
assert.ok(!/var TARGET_STUDIOS=\[/.test(IDEAS_HTML));
assert.ok(IDEAS_HTML.includes('var TARGET_STUDIOS=PAGE_DATA.targets'));
assert.ok(
  IDEAS_HTML.indexOf('window.AICS_IDEA_PAGE_DATA=') < IDEAS_HTML.indexOf('var generated=[]'),
  'page data must load before the page script',
);

// A disabled target can never reach the handoff function.
assert.ok(IDEAS_HTML.includes("target.transport==='none'"));
assert.ok(IDEAS_HTML.includes('off?\' disabled'));

console.log('Idea page registry tests passed.');
