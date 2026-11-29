// Phase 8 rollout — Short Studio 3-model pilot contract test.
import assert from 'node:assert/strict';
import { SHORT_HTML } from '../worker/src/frontend/studios/short/page.js';
import { STUDIO_MODEL_STAGES, getStudioModelStages } from '../worker/src/config/studios.js';
import { SHORT_MODEL_PILOT_SCRIPT } from '../worker/src/frontend/studios/short/model-pilot.js';

const failures = [];
let passed = 0;
function test(name, fn) {
  try { fn(); passed += 1; console.log(`  ✔ ${name}`); }
  catch (error) { failures.push(`${name}: ${error.message}`); console.log(`  ✘ ${name}`); }
}

test('short pilot flag is rendered as true', () => {
  assert.match(SHORT_HTML, /window\.AICS_SHORT_MODEL_PILOT=true/);
});

test('pilot card exists for short', () => {
  assert.ok(SHORT_MODEL_PILOT_SCRIPT.includes("card.id='aicsShortModelPilot'"));
  for (const id of ['shortPilotM1', 'shortPilotM2', 'shortPilotM3']) {
    assert.ok(SHORT_MODEL_PILOT_SCRIPT.includes(id), `missing ${id}`);
  }
});

test('existing short actions survive', () => {
  for (const marker of ['generate-short', 'generate-video-plan', 'save-short', 'revise-short']) {
    assert.ok(SHORT_HTML.includes(marker), `existing action removed: ${marker}`);
  }
  assert.ok(SHORT_HTML.includes('id="shortResult"'), 'result textarea missing');
  assert.ok(SHORT_HTML.includes('id="shortVideoBtn"'), 'video button missing');
});

test('hooks wrap existing globals only', () => {
  assert.ok(SHORT_MODEL_PILOT_SCRIPT.includes('aicsResultBox'));
  assert.ok(SHORT_MODEL_PILOT_SCRIPT.includes('window.renderFinalResult'));
  assert.ok(SHORT_MODEL_PILOT_SCRIPT.includes('studioCollectDraft'));
});

test('short gates: M1 → M2 → M3', () => {
  assert.ok(SHORT_MODEL_PILOT_SCRIPT.includes('state.m1Approved'));
  assert.ok(SHORT_MODEL_PILOT_SCRIPT.includes('state.m2Approved'));
  assert.ok(SHORT_MODEL_PILOT_SCRIPT.includes('markStale'));
});

test('story, content, short, shop and image enabled; voice/subtitle disabled', () => {
  for (const studioId of Object.keys(STUDIO_MODEL_STAGES)) {
    const stages = getStudioModelStages(studioId);
    const expected = ['story', 'content', 'short', 'shop', 'image'].includes(studioId);
    for (const modelId of ['m1', 'm2', 'm3']) {
      assert.equal(stages[modelId].enabled, expected, `${studioId}.${modelId}`);
    }
  }
});

test('short pilot never calls generation APIs', () => {
  assert.ok(!SHORT_MODEL_PILOT_SCRIPT.includes('/api/studio/'));
  assert.ok(!SHORT_MODEL_PILOT_SCRIPT.includes('fetch('));
});

console.log(failures.length ? `RESULT: short pilot failed (${failures.length})` : 'RESULT: short pilot passed');
if (failures.length) { failures.forEach((f) => console.error(f)); process.exit(1); }
