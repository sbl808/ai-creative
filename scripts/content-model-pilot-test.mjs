// Phase 8 — Content Studio 3-model pilot contract test.
import assert from 'node:assert/strict';
import { CONTENT_HTML } from '../worker/src/frontend/studios/content/page.js';
import { STUDIO_MODEL_STAGES, getStudioModelStages } from '../worker/src/config/studios.js';
import { CONTENT_MODEL_PILOT_SCRIPT } from '../worker/src/frontend/studios/content/model-pilot.js';

const failures = [];
let passed = 0;
function test(name, fn) {
  try { fn(); passed += 1; console.log(`  ✔ ${name}`); }
  catch (error) { failures.push(`${name}: ${error.message}`); console.log(`  ✘ ${name}`); }
}

test('content pilot flag is rendered as true', () => {
  assert.match(CONTENT_HTML, /window\.AICS_CONTENT_MODEL_PILOT=true/);
});

test('pilot card is created at runtime for content', () => {
  assert.ok(CONTENT_MODEL_PILOT_SCRIPT.includes("card.id='aicsContentModelPilot'"));
  assert.ok(CONTENT_MODEL_PILOT_SCRIPT.includes('Create Brief'));
});

test('existing content steps are preserved', () => {
  assert.equal((CONTENT_HTML.match(/data-step=/g) || []).length, 9);
  for (const action of ['generate-content', 'generate-video', 'save-content-result']) {
    assert.ok(CONTENT_HTML.includes(action), `missing original action ${action}`);
  }
  const pilotIndex = CONTENT_HTML.indexOf('window.AICS_CONTENT_MODEL_PILOT');
  const lastStepMarker = CONTENT_HTML.indexOf('save-content-result');
  assert.ok(pilotIndex > lastStepMarker, 'pilot block must follow the last existing step');
});

test('content hooks wrap render completion instead of editing api.js', () => {
  assert.ok(CONTENT_MODEL_PILOT_SCRIPT.includes('window.renderContentResult'));
  assert.ok(CONTENT_MODEL_PILOT_SCRIPT.includes('window.renderVideoPlan'));
  assert.ok(CONTENT_MODEL_PILOT_SCRIPT.includes('AICS_PLAN_RECORDER'));
});

test('content gates follow story semantics', () => {
  assert.ok(CONTENT_MODEL_PILOT_SCRIPT.includes('state.m1Approved'));
  assert.ok(CONTENT_MODEL_PILOT_SCRIPT.includes('state.m2Approved'));
  assert.ok(CONTENT_MODEL_PILOT_SCRIPT.includes('markStale'));
});

test('story, content, short, shop and image have model stages enabled', () => {
  for (const studioId of Object.keys(STUDIO_MODEL_STAGES)) {
    const stages = getStudioModelStages(studioId);
    const expected = ['story', 'content', 'short', 'shop', 'image'].includes(studioId);
    for (const modelId of ['m1', 'm2', 'm3']) {
      assert.equal(stages[modelId].enabled, expected, `${studioId}.${modelId}`);
    }
  }
});

test('content pilot never calls generation APIs', () => {
  assert.ok(!CONTENT_MODEL_PILOT_SCRIPT.includes('/api/studio/'));
  assert.ok(!CONTENT_MODEL_PILOT_SCRIPT.includes('fetch('));
});

console.log(failures.length ? `RESULT: content pilot failed (${failures.length})` : 'RESULT: content pilot passed');
if (failures.length) { failures.forEach((f) => console.error(f)); process.exit(1); }
