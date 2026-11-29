// Phase 8 rollout — Image Studio 3-model pilot contract test.
import assert from 'node:assert/strict';
import { IMAGE_HTML } from '../worker/src/frontend/studios/image/page.js';
import { STUDIO_MODEL_STAGES, getStudioModelStages } from '../worker/src/config/studios.js';
import { IMAGE_MODEL_PILOT_SCRIPT } from '../worker/src/frontend/studios/image/model-pilot.js';

const failures = [];
let passed = 0;
function test(name, fn) {
  try { fn(); passed += 1; console.log(`  ✔ ${name}`); }
  catch (error) { failures.push(`${name}: ${error.message}`); console.log(`  ✘ ${name}`); }
}

test('image pilot flag is rendered as true', () => {
  assert.match(IMAGE_HTML, /window\.AICS_IMAGE_MODEL_PILOT=true/);
});

test('pilot card exists for image', () => {
  assert.ok(IMAGE_MODEL_PILOT_SCRIPT.includes("card.id='aicsImageModelPilot'"));
  for (const id of ['imagePilotM1', 'imagePilotM2', 'imagePilotM3']) {
    assert.ok(IMAGE_MODEL_PILOT_SCRIPT.includes(id), `missing ${id}`);
  }
});

test('existing image flow is untouched', () => {
  for (const marker of ['ideaInput', 'audSel', 'preparePrompt', 'prepPromptInput', 'startGenerate']) {
    assert.ok(IMAGE_HTML.includes(marker), `existing marker removed: ${marker}`);
  }
});

test('image uses autoSave hook, no new API calls', () => {
  assert.ok(IMAGE_MODEL_PILOT_SCRIPT.includes('window.autoSave'));
  assert.ok(!IMAGE_MODEL_PILOT_SCRIPT.includes('/api/studio/'));
  assert.ok(!IMAGE_MODEL_PILOT_SCRIPT.includes('fetch('));
});

test('image M3 records a production plan without storing the bitmap', () => {
  assert.ok(IMAGE_MODEL_PILOT_SCRIPT.includes("outputKind:'image_production_plan'"));
  assert.ok(IMAGE_MODEL_PILOT_SCRIPT.includes('hasImage:true'));
  assert.ok(!IMAGE_MODEL_PILOT_SCRIPT.includes('base64'));
});

test('image gates M1 → M2 → M3 with stale propagation', () => {
  assert.ok(IMAGE_MODEL_PILOT_SCRIPT.includes('state.m1Approved'));
  assert.ok(IMAGE_MODEL_PILOT_SCRIPT.includes('state.m2Approved'));
  assert.ok(IMAGE_MODEL_PILOT_SCRIPT.includes('markStale'));
});

test('four video studios and image enabled; voice/subtitle disabled', () => {
  for (const studioId of Object.keys(STUDIO_MODEL_STAGES)) {
    const stages = getStudioModelStages(studioId);
    const expected = ['story', 'content', 'short', 'shop', 'image'].includes(studioId);
    for (const modelId of ['m1', 'm2', 'm3']) {
      assert.equal(stages[modelId].enabled, expected, `${studioId}.${modelId}`);
    }
  }
});

console.log(failures.length ? `RESULT: image pilot failed (${failures.length})` : 'RESULT: image pilot passed');
if (failures.length) { failures.forEach((f) => console.error(f)); process.exit(1); }
