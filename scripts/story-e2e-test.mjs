// T9 — Story three-stage flow (mapping + page wiring; manual run under wrangler dev).
import assert from 'node:assert/strict';
import { buildStoryStageInput } from '../worker/src/frontend/studios/story/stage-handler.js';
import { getStagePage } from '../worker/src/frontend/studioPages.js';

const failures = [];
async function check(name, fn) {
  try { await fn(); console.log('  ✔ ' + name); }
  catch (error) { failures.push(name + ': ' + error.message); console.log('  ✘ ' + name); }
}

const upstream = (text, type) => ({ artifactId: 'a1', version: 1, contentHash: 'h', payload: { text, type } });

async function main() {
  await check('M1 maps idea + type to the generate API', () => {
    const out = buildStoryStageInput({ stage: 'M1', fields: { idea: 'ဇာတ်လမ်း', storyType: '3' } });
    assert.equal(out.endpoint, '/api/studio/story/generate');
    assert.deepEqual(out.body, { idea: 'ဇာတ်လမ်း', type: '3' });
    assert.equal(out.outputKind, 'story_brief');
  });

  await check('M1 without an idea is rejected', () => {
    assert.throws(() => buildStoryStageInput({ stage: 'M1', fields: {} }), /idea_required/);
  });

  await check('M2 needs an approved M1 and carries tone/length', () => {
    assert.throws(() => buildStoryStageInput({ stage: 'M2', fields: {}, upstream: null }), /approved_m1_required/);
    const out = buildStoryStageInput({
      stage: 'M2', fields: { tone: 'Dark (မှောင်မိုက်)', length: 'Short' }, upstream: upstream('BRIEF TEXT', '2'),
    });
    assert.equal(out.endpoint, '/api/studio/story/generate');
    assert.match(out.body.idea, /BRIEF TEXT/);
    assert.match(out.body.idea, /Tone: Dark/);
    assert.match(out.body.idea, /Length: Short/);
    assert.equal(out.body.type, '2');
    assert.equal(out.outputKind, 'story_script');
  });

  await check('M3 uses the video API with the approved script', () => {
    assert.throws(() => buildStoryStageInput({ stage: 'M3', fields: {}, upstream: null }), /approved_m2_required/);
    const out = buildStoryStageInput({ stage: 'M3', fields: { style: 'Anime', workflow: 'short' }, upstream: upstream('SCRIPT TEXT') });
    assert.equal(out.endpoint, '/api/studio/story/video');
    assert.equal(out.body.story, 'SCRIPT TEXT');
    assert.equal(out.body.style, 'Anime');
    assert.equal(out.body.workflow, 'short');
    assert.equal(out.outputKind, 'video_plan_v1');
  });

  await check('story stage pages carry the studio handler', async () => {
    const m1 = await getStagePage('story', 'm1');
    assert.ok(m1.includes("window.AICS_STAGE_HANDLERS['story']"));
    assert.match(m1, /\/api\/studio\/story\/video/);
    const m2 = await getStagePage('story', 'm2');
    assert.doesNotMatch(m2, /data-field="idea"/);
    assert.ok(m2.includes("window.AICS_STAGE_HANDLERS['story']"));
  });

  await check('other studios do not receive the story handler', async () => {
    const content = await getStagePage('content', 'm1');
    assert.doesNotMatch(content, /\/api\/studio\/story\/video/);
  });

  if (failures.length) {
    console.error('\n' + failures.length + ' failure(s):');
    for (const failure of failures) console.error(' - ' + failure);
    process.exit(1);
  }
  console.log('\nstory-e2e-test: all checks passed');
}

main();
