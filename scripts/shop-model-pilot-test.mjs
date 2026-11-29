// Phase 8 rollout — Shop Studio 3-model pilot contract test.
import assert from 'node:assert/strict';
import { SHOP_HTML } from '../worker/src/frontend/studios/shop/page.js';
import { STUDIO_MODEL_STAGES, getStudioModelStages } from '../worker/src/config/studios.js';
import { SHOP_MODEL_PILOT_SCRIPT } from '../worker/src/frontend/studios/shop/model-pilot.js';

const failures = [];
let passed = 0;
function test(name, fn) {
  try { fn(); passed += 1; console.log(`  ✔ ${name}`); }
  catch (error) { failures.push(`${name}: ${error.message}`); console.log(`  ✘ ${name}`); }
}

test('shop pilot flag is rendered as true', () => {
  assert.match(SHOP_HTML, /window\.AICS_SHOP_MODEL_PILOT=true/);
});

test('pilot card exists for shop', () => {
  assert.ok(SHOP_MODEL_PILOT_SCRIPT.includes("card.id='aicsShopModelPilot'"));
  for (const id of ['shopPilotM1', 'shopPilotM2', 'shopPilotM3']) {
    assert.ok(SHOP_MODEL_PILOT_SCRIPT.includes(id), `missing ${id}`);
  }
});

test('existing shop branches are untouched', () => {
  for (const marker of ['genImageBtn', 'contentPurposeSel', 'prodName', 'videoText', 'resultContent']) {
    assert.ok(SHOP_HTML.includes(marker), `existing field removed: ${marker}`);
  }
});

test('shop hooks rely on saved state, not new API calls', () => {
  assert.ok(SHOP_MODEL_PILOT_SCRIPT.includes('window.autoSave'));
  assert.ok(SHOP_MODEL_PILOT_SCRIPT.includes('window.shopState'));
  assert.ok(!SHOP_MODEL_PILOT_SCRIPT.includes('/api/studio/'));
  assert.ok(!SHOP_MODEL_PILOT_SCRIPT.includes('fetch('));
});

test('shop gates: M1 → M2 → M3 with stale propagation', () => {
  assert.ok(SHOP_MODEL_PILOT_SCRIPT.includes('state.m1Approved'));
  assert.ok(SHOP_MODEL_PILOT_SCRIPT.includes('state.m2Approved'));
  assert.ok(SHOP_MODEL_PILOT_SCRIPT.includes('markStale'));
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

test('shop pilot records Video Plan through shared recorder', () => {
  assert.ok(SHOP_MODEL_PILOT_SCRIPT.includes('AICS_PLAN_RECORDER'));
  assert.ok(SHOP_MODEL_PILOT_SCRIPT.includes("outputKind:'video_plan_v1'"));
});

console.log(failures.length ? `RESULT: shop pilot failed (${failures.length})` : 'RESULT: shop pilot passed');
if (failures.length) { failures.forEach((f) => console.error(f)); process.exit(1); }
