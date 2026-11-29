// Phase 8 rollout — Subtitle Studio 3-model pilot contract test.
// Subtitle pilot code is wired but its stage flags stay disabled in config until review.
import assert from 'node:assert/strict';
import { SUBTITLE_HTML } from '../worker/src/frontend/studios/subtitle/page.js';
import { STUDIO_MODEL_STAGES, getStudioModelStages } from '../worker/src/config/studios.js';
import { SUBTITLE_MODEL_PILOT_SCRIPT } from '../worker/src/frontend/studios/subtitle/model-pilot.js';

const failures = [];
let passed = 0;
function test(name, fn) {
  try { fn(); passed += 1; console.log(`  ✔ ${name}`); }
  catch (error) { failures.push(`${name}: ${error.message}`); console.log(`  ✘ ${name}`); }
}

test('subtitle pilot flag is rendered as true', () => {
  assert.match(SUBTITLE_HTML, /window\.AICS_SUBTITLE_MODEL_PILOT=true/);
});

test('pilot card is injected after the existing workflow', () => {
  assert.ok(SUBTITLE_MODEL_PILOT_SCRIPT.includes("getElementById('subtitleWorkflow')"));
  assert.ok(SUBTITLE_MODEL_PILOT_SCRIPT.includes("querySelector('.subtitle-grid')"));
  assert.ok(SUBTITLE_MODEL_PILOT_SCRIPT.includes('insertAdjacentHTML'));
});

test('existing subtitle controls are untouched', () => {
  for (const id of ['subtitleMediaFile', 'subtitleGenerateBtn', 'subtitleSrtInput', 'subtitleTranslateBtn', 'subtitleTranslatedOutput', 'subtitleStatus']) {
    assert.ok(SUBTITLE_HTML.includes(id), `existing control removed: ${id}`);
  }
});

test('hooks wrap studioPersistDraft instead of editing actions.js', () => {
  assert.ok(SUBTITLE_MODEL_PILOT_SCRIPT.includes('window.studioPersistDraft'));
  assert.ok(SUBTITLE_MODEL_PILOT_SCRIPT.includes('__aicsSubtitleRecordArmed'));
  assert.ok(!SUBTITLE_MODEL_PILOT_SCRIPT.includes('/api/studio/'));
  assert.ok(!SUBTITLE_MODEL_PILOT_SCRIPT.includes('fetch('));
});

test('subtitle gates: M1 → M2 → M3', () => {
  assert.ok(SUBTITLE_MODEL_PILOT_SCRIPT.includes('state.m1Approved'));
  assert.ok(SUBTITLE_MODEL_PILOT_SCRIPT.includes('state.m2Approved'));
  assert.ok(SUBTITLE_MODEL_PILOT_SCRIPT.includes("outputKind: 'subtitle_production_plan'"));
});

test('subtitle stages stay disabled pending review', () => {
  const stages = getStudioModelStages('subtitle');
  for (const modelId of ['m1', 'm2', 'm3']) {
    assert.equal(stages[modelId].enabled, false, `subtitle.${modelId}`);
  }
});

test('other studios keep their rollout flags', () => {
  for (const studioId of Object.keys(STUDIO_MODEL_STAGES)) {
    if (studioId === 'subtitle') continue;
    const stages = getStudioModelStages(studioId);
    for (const modelId of ['m1', 'm2', 'm3']) {
      assert.equal(stages[modelId].enabled, true, `${studioId}.${modelId}`);
    }
  }
});

console.log(failures.length ? `RESULT: subtitle pilot failed (${failures.length})` : 'RESULT: subtitle pilot passed');
if (failures.length) { failures.forEach((f) => console.error(f)); process.exit(1); }
