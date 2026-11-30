// Phase B T10 — per-studio stage handler mapping (pure, no network).
import assert from 'node:assert';
import { buildContentStageInput } from '../worker/src/frontend/studios/content/stage-handler.js';
import { buildShortStageInput } from '../worker/src/frontend/studios/short/stage-handler.js';
import { buildShopStageInput } from '../worker/src/frontend/studios/shop/stage-handler.js';
import { buildImageStageInput } from '../worker/src/frontend/studios/image/stage-handler.js';
import { buildVoiceStageInput } from '../worker/src/frontend/studios/voice/stage-handler.js';
import { STAGE_HANDLER_LOADERS, getStagePage } from '../worker/src/frontend/studioPages.js';
import { getStudioOutputKind } from '../worker/src/models/registry.js';

const up = { payload: { text: 'APPROVED' } };
const failures = [];

function check(name, fn) {
  try { fn(); } catch (error) { failures.push(name + ' — ' + error.message); }
}

check('Content, Short and Shop handler output kinds match the central registry', () => {
  assert.equal(buildContentStageInput({ stage: 'M1', fields: { idea: 'x' } }).outputKind, getStudioOutputKind('content', 'M1'));
  assert.equal(buildContentStageInput({ stage: 'M2', fields: {}, upstream: up }).outputKind, getStudioOutputKind('content', 'M2'));
  assert.equal(buildShortStageInput({ stage: 'M1', fields: { idea: 'x' } }).outputKind, getStudioOutputKind('short', 'M1'));
  assert.equal(buildShortStageInput({ stage: 'M2', fields: {}, upstream: up }).outputKind, getStudioOutputKind('short', 'M2'));
  assert.equal(buildShopStageInput({ stage: 'M1', fields: { product: 'x' } }).outputKind, getStudioOutputKind('shop', 'M1'));
  assert.equal(buildShopStageInput({ stage: 'M2', fields: {}, upstream: up }).outputKind, getStudioOutputKind('shop', 'M2'));
});

check('content M1 builds generate body', () => {
  const out = buildContentStageInput({ stage: 'M1', fields: { idea: 'hello', platform: 'TikTok', tone: 'Friendly' } });
  assert.equal(out.endpoint, '/api/studio/content/generate');
  assert.ok(out.body.idea.includes('hello'));
  assert.ok(out.body.idea.includes('Tone: Friendly'));
});
check('content M2 needs approved M1 and revises', () => {
  assert.throws(() => buildContentStageInput({ stage: 'M2', fields: {} }), /approved_m1_required/);
  const out = buildContentStageInput({ stage: 'M2', fields: { length: 'Short' }, upstream: up });
  assert.equal(out.endpoint, '/api/studio/content/revise');
  assert.equal(out.body.originalContent, 'APPROVED');
});
check('short M1 requires idea, M3 builds video', () => {
  assert.throws(() => buildShortStageInput({ stage: 'M1', fields: {} }), /idea_required/);
  const out = buildShortStageInput({ stage: 'M3', fields: { ratio: '16:9' }, upstream: up });
  assert.equal(out.endpoint, '/api/studio/short/video');
  assert.equal(out.body.aspectRatio, '16:9');
});
check('shop M1 requires product', () => {
  assert.throws(() => buildShopStageInput({ stage: 'M1', fields: {} }), /product_required/);
  const out = buildShopStageInput({ stage: 'M1', fields: { product: 'Bag', platform: 'TikTok' } });
  assert.equal(out.endpoint, '/api/studio/shop/content/generate');
});
check('image stages map to generate / prompt / ad-prompt', () => {
  assert.equal(buildImageStageInput({ stage: 'M1', fields: { idea: 'cat' } }).endpoint, '/api/studio/image/generate');
  assert.equal(buildImageStageInput({ stage: 'M2', fields: {}, upstream: up }).endpoint, '/api/studio/image/prompt');
  assert.equal(buildImageStageInput({ stage: 'M3', fields: {}, upstream: up }).endpoint, '/api/studio/image/ad-prompt');
});
check('voice M1 requires text and hits tts', () => {
  assert.throws(() => buildVoiceStageInput({ stage: 'M1', fields: {} }), /text_required/);
  assert.equal(buildVoiceStageInput({ stage: 'M1', fields: { text: 'hi' } }).endpoint, '/api/studio/voice/tts');
});
check('every rolled-out studio has a handler loader', () => {
  for (const studio of ['story', 'content', 'short', 'shop', 'image', 'voice']) {
    assert.equal(typeof STAGE_HANDLER_LOADERS[studio], 'function', studio + ' handler loader missing');
  }
  assert.equal(STAGE_HANDLER_LOADERS.subtitle, undefined);
});

const pages = await Promise.all(['content', 'short', 'shop', 'image', 'voice'].map((s) => getStagePage(s, 'm3')));
pages.forEach((page, index) => {
  if (!page) failures.push('m3 page missing for studio #' + index);
  else if (!/AICS_STAGE_HANDLERS/.test(page)) failures.push('m3 page lacks handler script for studio #' + index);
});

if (failures.length) {
  console.error('studio-handlers-test failed:');
  failures.forEach((f) => console.error('  - ' + f));
  process.exit(1);
}
console.log('studio-handlers-test: all checks passed');
