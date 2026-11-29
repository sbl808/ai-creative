// T4 — the Idea Workspace entry is a four-step wizard, and saved ideas carry an
// explicit draft|approved state instead of an implicit one.
import assert from 'node:assert/strict';
import { IDEAS_HTML } from '../worker/src/frontend/ideas.js';
import { IDEA_WIZARD_STEPS, IDEA_WIZARD_LABELS, ideaWizardScript } from '../worker/src/frontend/ideas/wizard.js';

assert.equal(IDEA_WIZARD_STEPS.length, 4);
assert.deepEqual(IDEA_WIZARD_STEPS, ['category', 'brief', 'review', 'generate']);
assert.equal(IDEA_WIZARD_LABELS.length, 4);

const script = ideaWizardScript();
assert.ok(script.includes('window.AICS_IDEA_WIZARD'), 'wizard must expose its API');
assert.ok(script.includes('data-wizard-next'), 'wizard must wire next buttons');
assert.ok(script.includes('data-wizard-prev'), 'wizard must wire previous buttons');

for (const step of ['1', '2', '3', '4']) {
  assert.ok(
    IDEAS_HTML.includes(`data-step="${step}"`),
    `wizard step ${step} must be rendered`,
  );
}
assert.ok(IDEAS_HTML.includes('window.AICS_IDEA_WIZARD'));
assert.ok(IDEAS_HTML.includes('id="wizardReview"'), 'review step must have a summary target');
assert.ok(IDEAS_HTML.includes('id="wizardCount"'));
assert.ok(IDEAS_HTML.includes('id="wizardFill"'));

// Saved ideas expose an approve/draft toggle.
assert.ok(IDEAS_HTML.includes('data-approve='));
assert.ok(IDEAS_HTML.includes('data-next-status='));
assert.ok(IDEAS_HTML.includes("status==='approved'"));

// The storage layer normalises status and rejects anything else.
const raw = (await import('node:fs')).readFileSync(
  new URL('../worker/src/frontend/storage/repositories/ideas.js', import.meta.url), 'utf8');
assert.ok(raw.includes("input.status === 'approved' ? 'approved' : 'draft'"));
assert.ok(raw.includes('invalid_idea_status'));
assert.ok(raw.includes("hasOwnProperty.call(changes, 'status')"));

// Wizard order: forms load before the wizard, wizard before the page script.
const formsAt = IDEAS_HTML.indexOf('window.AICS_IDEA_FORMS');
const wizardAt = IDEAS_HTML.indexOf('window.AICS_IDEA_WIZARD');
const pageAt = IDEAS_HTML.indexOf('var generated=[]');
assert.ok(formsAt > -1 && wizardAt > -1 && pageAt > -1);
assert.ok(formsAt < wizardAt, 'forms must be available before the wizard validates');
assert.ok(wizardAt < pageAt, 'wizard must load before the page script binds events');

console.log('idea-wizard-test: PASS');
