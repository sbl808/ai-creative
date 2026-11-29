// T6 — Subtitle is a visible Studio but not an Idea handoff target. Readiness
// is derived from one registry; this test locks that decision and its UI effect.
import assert from 'node:assert/strict';
import { IDEAS_HTML } from '../worker/src/frontend/ideas.js';
import { getIdeaTarget } from '../worker/src/frontend/ideas/targets.js';
import { listIdeaDraftAdapterIds } from '../worker/src/frontend/ideas/adapters/index.js';

const subtitle = getIdeaTarget('subtitle');
assert.ok(subtitle, 'subtitle must stay in the target list so the UI can explain why it is off');
assert.equal(subtitle.transport, 'none');
assert.equal(subtitle.stageReady, false);
assert.equal(subtitle.canReceiveHandoff, false);
assert.equal(subtitle.reason, 'handoff_not_supported');

// No adapter may exist for a target that cannot receive a draft.
assert.ok(!listIdeaDraftAdapterIds().includes('subtitle'));

// The page still offers the button, but disabled and with its reason.
assert.ok(IDEAS_HTML.includes("var off=s.transport==='none'"), 'handoff buttons must derive disabled from transport');
assert.ok(IDEAS_HTML.includes('disabled title='), 'disabled handoff must carry a reason tooltip');
assert.ok(IDEAS_HTML.includes('function targetReason('), 'page must explain why a target is off');

// Every other target is ready and has a transport.
for (const id of ['story', 'content', 'short', 'image', 'voice', 'shop']) {
  const target = getIdeaTarget(id);
  assert.ok(target && target.transport !== 'none', `${id} must remain usable`);
}

console.log('idea-subtitle-readiness-test: PASS');
