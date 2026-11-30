import assert from 'node:assert/strict';
import vm from 'node:vm';
import { handoffsRepositoryScript } from '../worker/src/frontend/storage/repositories/handoffs.js';
import {
  STUDIO_HANDOFF_CONTRACT_VERSION,
  STUDIO_HANDOFF_TARGETS,
  STUDIO_REGISTRY,
  createStudioHandoff,
  getStudioDefinition,
  validateStudioHandoff,
} from '../worker/src/core/contracts/studio-handoff.js';

assert.equal(STUDIO_HANDOFF_CONTRACT_VERSION, 1);
assert.equal(getStudioDefinition('story').route, '/app/story');
assert.equal(getStudioDefinition('unknown'), null);
assert.deepEqual(
  STUDIO_HANDOFF_TARGETS.map((studio) => studio.id),
  ['story', 'content', 'short', 'image', 'voice', 'shop'],
);
assert.ok(Object.isFrozen(STUDIO_REGISTRY));
assert.ok(Object.isFrozen(STUDIO_HANDOFF_TARGETS));

const handoff = createStudioHandoff({
  source: 'ideas',
  target: 'story',
  payload: { title: 'A test idea', concept: 'A test concept' },
  sourceRecordId: 'idea-123',
});
assert.equal(handoff.contractVersion, 1);
assert.equal(handoff.source, 'ideas');
assert.equal(handoff.target, 'story');
assert.equal(validateStudioHandoff(handoff).ok, true);

assert.throws(() => createStudioHandoff({
  source: 'unknown',
  target: 'story',
  payload: {},
}), /invalid_handoff_source/);
assert.throws(() => createStudioHandoff({
  source: 'ideas',
  target: 'unknown',
  payload: {},
}), /invalid_handoff_target/);
assert.throws(() => createStudioHandoff({
  source: 'ideas',
  target: 'story',
  payload: [],
}), /invalid_handoff_payload/);
assert.equal(
  validateStudioHandoff({ ...handoff, contractVersion: 99 }).error,
  'unsupported_contract_version',
);
assert.equal(
  validateStudioHandoff({ ...handoff, createdAt: 'not-a-date' }).error,
  'invalid_handoff_timestamp',
);

assert.equal(validateStudioHandoff({ ...handoff, source: 'unknown' }).error, 'invalid_handoff_source');
assert.equal(validateStudioHandoff({ ...handoff, target: 'ideas' }).error, 'invalid_handoff_target');
assert.equal(validateStudioHandoff({ ...handoff, payload: [] }).error, 'invalid_handoff_payload');
assert.equal(validateStudioHandoff({ ...handoff, sourceRecordId: 'x'.repeat(201) }).error, 'invalid_handoff_source_record_id');

const browserContext = {
  window: {},
  __aicsStorageError: (code) => new Error(code),
  Date,
  Math,
  Object,
  Array,
  Number,
  String,
  Promise,
};
vm.runInNewContext(handoffsRepositoryScript(), browserContext, { filename: 'handoffs-repository.js' });
function browserBuild(input) {
  browserContext.inputJson = JSON.stringify(input);
  return vm.runInContext('window.AICS_HANDOFFS.build(JSON.parse(inputJson))', browserContext);
}
const browserHandoff = browserBuild({
  source: 'ideas',
  target: 'content',
  payload: { kind: 'idea-workspace', schemaVersion: 1 },
  createdAt: '2026-11-30T00:00:00.000Z',
});
assert.equal(browserHandoff.contractVersion, STUDIO_HANDOFF_CONTRACT_VERSION);
assert.equal(browserHandoff.source, 'ideas');
assert.equal(browserHandoff.target, 'content');
assert.equal(browserHandoff.payload.kind, 'idea-workspace');
assert.equal(browserBuild({
  source: 'ideas',
  target: 'story',
  payload: {},
}).contractVersion, STUDIO_HANDOFF_CONTRACT_VERSION);
assert.throws(() => browserBuild({
  source: 'unknown',
  target: 'story',
  payload: {},
}), /invalid_handoff_source/);
assert.throws(() => browserBuild({
  source: 'ideas',
  target: 'ideas',
  payload: {},
}), /invalid_handoff_target/);
assert.throws(() => browserBuild({
  source: 'ideas',
  target: 'story',
  payload: [],
}), /invalid_handoff_payload/);

console.log('Studio handoff contract tests passed.');
