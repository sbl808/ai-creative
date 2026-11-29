// Phase 7 — Story Model 3 (Video Plan) recording contract test.
import assert from 'node:assert/strict';
import { STORY_VIDEO_PLAN_HTML } from '../worker/src/frontend/studios/story-video-plan/page.js';
import { STORY_VIDEO_PLAN_ACTIONS_SCRIPT } from '../worker/src/frontend/studios/story-video-plan/actions.js';
import { PLAN_RECORDER_SCRIPT } from '../worker/src/frontend/models/plan-recorder.js';

const failures = [];
let passed = 0;
function test(name, fn) {
  try { fn(); passed += 1; console.log(`  ✔ ${name}`); }
  catch (error) { failures.push(`${name}: ${error.message}`); console.log(`  ✘ ${name}`); }
}

test('video plan page enables the story pilot flag', () => {
  assert.match(STORY_VIDEO_PLAN_HTML, /window\.AICS_STORY_MODEL_PILOT=true/);
});

test('video plan page ships the shared plan recorder', () => {
  assert.ok(STORY_VIDEO_PLAN_HTML.includes('AICS_PLAN_RECORDER'));
  assert.ok(STORY_VIDEO_PLAN_HTML.includes('function record(plan,options)'));
});

test('plan generation calls the recorder before persisting the session', () => {
  assert.ok(STORY_VIDEO_PLAN_ACTIONS_SCRIPT.includes("window.AICS_PLAN_RECORDER.record(data"));
  const planIndex = STORY_VIDEO_PLAN_ACTIONS_SCRIPT.indexOf('s.scenes=Array.isArray(data.scenes)');
  const recordIndex = STORY_VIDEO_PLAN_ACTIONS_SCRIPT.indexOf('AICS_PLAN_RECORDER.record(data');
  assert.ok(planIndex >= 0 && recordIndex > planIndex, 'recorder must run right after scenes are assigned');
  assert.ok(STORY_VIDEO_PLAN_ACTIONS_SCRIPT.indexOf('return api.save();', recordIndex) > recordIndex);
});

test('recorder requires an approved Model 2 artifact', () => {
  assert.ok(PLAN_RECORDER_SCRIPT.includes("modelId:'M2'"));
  assert.ok(PLAN_RECORDER_SCRIPT.includes("row.status==='approved'"));
  assert.ok(PLAN_RECORDER_SCRIPT.includes('Approve မလုပ်ရသေးပါ'));
});

test('recorder validates the handoff with the stateless endpoint', () => {
  assert.ok(PLAN_RECORDER_SCRIPT.includes('validateHandoff'));
  assert.ok(PLAN_RECORDER_SCRIPT.includes("fromModel:'M2',toModel:'M3'"));
});

test('recorder never calls generation or storage APIs directly', () => {
  assert.ok(!PLAN_RECORDER_SCRIPT.includes('/api/studio/'));
  assert.ok(!PLAN_RECORDER_SCRIPT.includes('fetch('));
});

console.log(failures.length ? `RESULT: video plan model failed (${failures.length})` : 'RESULT: video plan model passed');
if (failures.length) { failures.forEach((f) => console.error(f)); process.exit(1); }
