// T3 — every Studio uses one mapper for pure tests and browser execution.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { buildStoryStageInput, stageHandlerScript as storyScript } from '../worker/src/frontend/studios/story/stage-handler.js';
import { buildContentStageInput, stageHandlerScript as contentScript } from '../worker/src/frontend/studios/content/stage-handler.js';
import { buildShortStageInput, stageHandlerScript as shortScript } from '../worker/src/frontend/studios/short/stage-handler.js';
import { buildShopStageInput, stageHandlerScript as shopScript } from '../worker/src/frontend/studios/shop/stage-handler.js';
import { buildImageStageInput, stageHandlerScript as imageScript } from '../worker/src/frontend/studios/image/stage-handler.js';
import { buildVoiceStageInput, stageHandlerScript as voiceScript } from '../worker/src/frontend/studios/voice/stage-handler.js';
import { STAGE_HANDLER_LOADERS, getStagePage, getWorkspacePage } from '../worker/src/frontend/studioPages.js';
import { getStudioOutputKind } from '../worker/src/models/registry.js';

const failures = [];
function check(name, fn) {
  try { fn(); } catch (error) { failures.push(name + ' — ' + error.message); }
}
async function checkAsync(name, fn) {
  try { await fn(); } catch (error) { failures.push(name + ' — ' + error.message); }
}

const studios = {
  story: { build: buildStoryStageInput, script: storyScript },
  content: { build: buildContentStageInput, script: contentScript },
  short: { build: buildShortStageInput, script: shortScript },
  shop: { build: buildShopStageInput, script: shopScript },
  image: { build: buildImageStageInput, script: imageScript },
  voice: { build: buildVoiceStageInput, script: voiceScript },
};

const cases = {
  story: {
    M1: { fields: { idea: 'A story', storyType: '2' } },
    M2: { fields: { tone: 'Emotional', length: 'Long' }, upstream: { payload: { text: 'Approved brief', type: '2' } } },
    M3: { fields: { style: 'Realistic', workflow: 'story' }, upstream: { payload: { text: 'Approved script', type: '2' } } },
  },
  content: {
    M1: { fields: { idea: 'A post', audience: 'လူငယ်', tone: 'Friendly', language: 'မြန်မာ', platform: 'Facebook' } },
    M2: { fields: { length: 'Long', goal: 'Inform' }, upstream: { payload: { text: 'Approved brief' } } },
    M3: { fields: { videoType: 'Explainer' }, upstream: { payload: { text: 'Approved script' } } },
  },
  short: {
    M1: { fields: { idea: 'A short', audience: 'လူငယ်', mainMsg: 'Learn', shortType: '2', duration: '45' } },
    M2: { fields: { duration: '45' }, upstream: { payload: { text: 'Approved brief' } } },
    M3: { fields: { ratio: '16:9', duration: '60' }, upstream: { payload: { text: 'Approved script' } } },
  },
  shop: {
    M1: { fields: { product: 'Bag', audience: 'လူငယ်', platform: 'TikTok', contentPurpose: '2' } },
    M2: { fields: { length: 'Long' }, upstream: { payload: { text: 'Approved product brief' } } },
    M3: { fields: { videoPurpose: 'Product Promotion' }, upstream: { payload: { text: 'Approved shop script' } } },
  },
  image: {
    M1: { fields: { idea: 'A cat', audience: 'လူငယ်', imgType: '2' } },
    M2: { fields: { imgType: '2' }, upstream: { payload: { text: 'Approved brief' } } },
    M3: { fields: { imgType: '2' }, upstream: { payload: { text: 'Approved prompt set' } } },
  },
  voice: {
    M1: { fields: { text: 'မင်္ဂလာပါ', voiceName: 'Kore', language: 'my' } },
    M2: { fields: { voiceName: 'Kore', language: 'my' }, upstream: { payload: { text: 'Approved brief' } } },
    M3: { fields: { voiceNamePlan: 'Kore', language: 'my' }, upstream: { payload: { text: 'Approved script' } } },
  },
};

async function runBrowserHandler(studioId, scriptFactory, input) {
  let request = null;
  const context = {
    window: {},
    localStorage: { getItem: () => 'test-session-token' },
    fetch: (endpoint, options) => {
      request = { endpoint, body: JSON.parse(options.body), headers: options.headers };
      return Promise.resolve({ json: () => Promise.resolve({ output: 'browser-result' }) });
    },
    Promise, String, JSON, Error,
  };
  vm.runInNewContext(scriptFactory(), context);
  await context.window.AICS_STAGE_HANDLERS[studioId].generate(input);
  return request;
}

check('all rolled-out studios have isolated handler loaders', () => {
  for (const studioId of Object.keys(studios)) assert.equal(typeof STAGE_HANDLER_LOADERS[studioId], 'function', studioId + ' handler loader missing');
  assert.equal(STAGE_HANDLER_LOADERS.subtitle, undefined);
});

check('every Studio maps M1/M2/M3 to its central output kind', () => {
  for (const [studioId, handler] of Object.entries(studios)) {
    for (const stage of ['M1', 'M2', 'M3']) {
      const input = { stage, ...cases[studioId][stage] };
      assert.equal(handler.build(input).outputKind, getStudioOutputKind(studioId, stage), studioId + ' ' + stage + ' output kind mismatch');
    }
  }
});

await checkAsync('browser and pure mappings send identical requests for all 18 stage combinations', async () => {
  for (const [studioId, handler] of Object.entries(studios)) {
    for (const stage of ['M1', 'M2', 'M3']) {
      const input = { stage, ...cases[studioId][stage] };
      const pure = handler.build(input);
      const browser = await runBrowserHandler(studioId, handler.script, input);
      assert.equal(browser.endpoint, pure.endpoint, studioId + ' ' + stage + ' endpoint differs');
      assert.equal(JSON.stringify(browser.body), JSON.stringify(pure.body), studioId + ' ' + stage + ' body differs');
      assert.equal(browser.headers.Authorization, 'Bearer test-session-token');
    }
  }
});

check('M1 validation and approved-upstream gates are consistent', () => {
  assert.throws(() => buildStoryStageInput({ stage: 'M1', fields: {} }), /idea_required/);
  assert.throws(() => buildContentStageInput({ stage: 'M2', fields: {} }), /approved_m1_required/);
  assert.throws(() => buildShortStageInput({ stage: 'M3', fields: {} }), /approved_m2_required/);
  assert.throws(() => buildShopStageInput({ stage: 'M1', fields: {} }), /product_required/);
  assert.throws(() => buildImageStageInput({ stage: 'M2', fields: {} }), /approved_m1_required/);
  assert.throws(() => buildVoiceStageInput({ stage: 'M1', fields: {} }), /text_required/);
  for (const handler of Object.values(studios)) {
    assert.throws(() => handler.build({ stage: 'M9', fields: {} }), /invalid_stage/);
  }
});

await checkAsync('active M1/M2 pages include their own handler script and each Studio has an independent Plan Area', async () => {
  for (const studioId of Object.keys(studios)) {
    for (const stage of ['m1', 'm2']) {
      const page = await getStagePage(studioId, stage);
      assert.ok(page, studioId + ' ' + stage.toUpperCase() + ' page missing');
      assert.ok(page.includes("window.AICS_STAGE_HANDLERS['" + studioId + "']"), studioId + ' ' + stage.toUpperCase() + ' browser handler missing');
    }

    assert.equal(await getStagePage(studioId, 'm3'), null, studioId + ' legacy M3 page should not be active');

    const plan = await getWorkspacePage(studioId, 'plan');
    assert.ok(plan, studioId + ' independent Plan Area missing');
    assert.ok(plan.includes('Independent Plan Area'), studioId + ' independent Plan Area title missing');
  }
});

if (failures.length) {
  console.error('studio-handlers-test failed:');
  failures.forEach((failure) => console.error('  - ' + failure));
  process.exit(1);
}
console.log('studio-handlers-test: all 18 browser/pure stage mappings passed');
