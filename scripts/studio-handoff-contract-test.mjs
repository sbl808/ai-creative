import assert from 'node:assert/strict';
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

console.log('Studio handoff contract tests passed.');
