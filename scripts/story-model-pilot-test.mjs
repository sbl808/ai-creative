// Phase 6 — Story 3-model pilot wiring contract test.
import assert from 'node:assert/strict';
import { STORY_HTML } from '../worker/src/frontend/studios/story/page.js';
import { STUDIO_MODEL_STAGES, getStudioModelStages } from '../worker/src/config/studios.js';
import { MODEL_PILOT_SCRIPT } from '../worker/src/frontend/studios/story/model-pilot.js';

let passed = 0;
const failures = [];
function test(name, fn) {
  try { fn(); passed += 1; console.log(`  ✔ ${name}`); }
  catch (error) { failures.push(`${name}: ${error.message}`); console.log(`  ✘ ${name}`); }
}

test('story pilot flag is rendered as true', () => {
  assert.match(STORY_HTML, /window\.AICS_STORY_MODEL_PILOT=true/);
});

test('pilot card is mounted with M1/M2/M3 controls', () => {
  for (const id of ['aicsStoryModelPilot', 'pilotM1Status', 'pilotM2Status', 'pilotM3Status']) {
    assert.ok(STORY_HTML.includes(id), `missing ${id}`);
  }
  for (const action of ['m1-create', 'm1-approve', 'm2-approve', 'm3-open']) {
    assert.ok(STORY_HTML.includes(`data-pilot="${action}"`), `missing action ${action}`);
  }
});

test('existing Story UI order is unchanged (pilot script appended last)', () => {
  const pilotIndex = STORY_HTML.indexOf('window.AICS_STORY_MODEL_PILOT');
  const step2Index = STORY_HTML.lastIndexOf('data-step="2"');
  assert.ok(pilotIndex > step2Index, 'pilot block must follow the existing steps');
  for (const marker of ['data-aics-action="generate-story"', 'data-aics-action="go-to-video-plan"', 'data-aics-action="save-story"']) {
    assert.ok(STORY_HTML.includes(marker), `existing action removed: ${marker}`);
  }
});

test('story, content, short, shop and image have model stages enabled', () => {
  for (const studioId of Object.keys(STUDIO_MODEL_STAGES)) {
    const stages = getStudioModelStages(studioId);
    for (const modelId of ['m1', 'm2', 'm3']) {
      const expected = ['story', 'content', 'short', 'shop', 'image'].includes(studioId);
      assert.equal(stages[modelId].enabled, expected, `${studioId}.${modelId}`);
    }
  }
});

test('pilot script declares gates for M1 → M2 and M2 → M3', () => {
  assert.ok(MODEL_PILOT_SCRIPT.includes("state.m1Approved"), 'M1 approval gate missing');
  assert.ok(MODEL_PILOT_SCRIPT.includes("state.m2Approved"), 'M2 approval gate missing');
  assert.ok(MODEL_PILOT_SCRIPT.includes('onStoryGenerated'), 'M2 hook missing');
  assert.ok(MODEL_PILOT_SCRIPT.includes('markStale'), 'stale propagation missing');
});

test('pilot records Model 2 through autoSave, not by editing actions', () => {
  assert.ok(MODEL_PILOT_SCRIPT.includes('window.autoSave'), 'autoSave hook missing');
  assert.ok(MODEL_PILOT_SCRIPT.includes('__aicsStoryRecordArmed'), 'generation guard missing');
});

test('pilot never writes user content to server storage itself', () => {
  assert.ok(!MODEL_PILOT_SCRIPT.includes('fetch(') || MODEL_PILOT_SCRIPT.indexOf('validateHandoff') >= 0);
  assert.ok(!MODEL_PILOT_SCRIPT.includes('/api/studio/'), 'pilot must not call generation APIs');
});

console.log(failures.length ? `RESULT: story pilot failed (${failures.length})` : 'RESULT: story pilot passed');
if (failures.length) { failures.forEach((f) => console.error(f)); process.exit(1); }
