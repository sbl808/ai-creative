// Phase 8 rollout — Voice Studio 3-model pilot contract test.
import assert from 'node:assert/strict';
import { VOICE_HTML } from '../worker/src/frontend/studios/voice/page.js';
import { STUDIO_MODEL_STAGES, getStudioModelStages } from '../worker/src/config/studios.js';
import { VOICE_MODEL_PILOT_SCRIPT } from '../worker/src/frontend/studios/voice/model-pilot.js';

const failures = [];
let passed = 0;
function test(name, fn) {
  try { fn(); passed += 1; console.log(`  ✔ ${name}`); }
  catch (error) { failures.push(`${name}: ${error.message}`); console.log(`  ✘ ${name}`); }
}

test('voice pilot flag is rendered as true', () => {
  assert.match(VOICE_HTML, /window\.AICS_VOICE_MODEL_PILOT=true/);
});

test('pilot card exists for voice', () => {
  assert.ok(VOICE_MODEL_PILOT_SCRIPT.includes("card.id='aicsVoiceModelPilot'"));
  for (const id of ['voicePilotM1', 'voicePilotM2', 'voicePilotM3']) {
    assert.ok(VOICE_MODEL_PILOT_SCRIPT.includes(id), `missing ${id}`);
  }
});

test('existing voice flow markers survive', () => {
  for (const marker of ['vRunTts', 'VOICE_INPUTS', 'vRenderResult']) {
    assert.ok(VOICE_HTML.includes(marker), `existing marker removed: ${marker}`);
  }
});

test('voice hook wraps vRenderResult, no new API calls', () => {
  assert.ok(VOICE_MODEL_PILOT_SCRIPT.includes('window.vRenderResult'));
  assert.ok(!VOICE_MODEL_PILOT_SCRIPT.includes('/api/studio/'));
  assert.ok(!VOICE_MODEL_PILOT_SCRIPT.includes('fetch('));
});

test('voice gates M1 → M2 → M3 with stale propagation', () => {
  assert.ok(VOICE_MODEL_PILOT_SCRIPT.includes('state.m1Approved'));
  assert.ok(VOICE_MODEL_PILOT_SCRIPT.includes('state.m2Approved'));
  assert.ok(VOICE_MODEL_PILOT_SCRIPT.includes('markStale'));
});

test('voice M3 records plan without audio bytes', () => {
  assert.ok(VOICE_MODEL_PILOT_SCRIPT.includes("outputKind:'voice_production_plan'"));
  assert.ok(!VOICE_MODEL_PILOT_SCRIPT.includes('audio.data,'));
});

test('six studios enabled; only subtitle remains disabled', () => {
  for (const studioId of Object.keys(STUDIO_MODEL_STAGES)) {
    const stages = getStudioModelStages(studioId);
    const expected = ['story', 'content', 'short', 'shop', 'image', 'voice'].includes(studioId);
    for (const modelId of ['m1', 'm2', 'm3']) {
      assert.equal(stages[modelId].enabled, expected, `${studioId}.${modelId}`);
    }
  }
});

console.log(failures.length ? `RESULT: voice pilot failed (${failures.length})` : 'RESULT: voice pilot passed');
if (failures.length) { failures.forEach((f) => console.error(f)); process.exit(1); }
