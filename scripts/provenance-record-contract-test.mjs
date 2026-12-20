import assert from 'node:assert/strict';
import {
  PROVENANCE_RECORD_CONTRACT_VERSION,
  PROVENANCE_RECORD_STATUSES,
  createProvenanceRecordId,
  validateProvenanceRecordV1,
} from '../worker/src/production-plans/provenance-record.v1.js';

const hash = 'a'.repeat(64);
const timestamp = '2026-12-21T00:00:00.000Z';

function validRecord(overrides = {}) {
  return {
    contractVersion: PROVENANCE_RECORD_CONTRACT_VERSION,
    id: 'prov:owner_1:m2_artifact_1:v2',
    ownerId: 'owner_1',
    studioId: 'story',
    m1ArtifactId: 'm1_artifact_1',
    m1Version: 3,
    m1ContentHash: hash,
    m2ArtifactId: 'm2_artifact_1',
    m2Version: 2,
    m2ContentHash: hash,
    status: 'CURRENT',
    createdAt: timestamp,
    updatedAt: timestamp,
    lastVerifiedAt: timestamp,
    ...overrides,
  };
}

assert.deepEqual(PROVENANCE_RECORD_STATUSES, [
  'CURRENT', 'NEEDS_UPDATE', 'SOURCE_UNAVAILABLE', 'VERIFICATION_REQUIRED',
]);
assert.equal(createProvenanceRecordId('owner_1', 'm2_artifact_1', 2), 'prov:owner_1:m2_artifact_1:v2');
assert.equal(createProvenanceRecordId('', 'm2_artifact_1', 2), null);
assert.equal(createProvenanceRecordId('owner_1', 'm2_artifact_1', 0), null);
assert.deepEqual(validateProvenanceRecordV1(validRecord()), { ok: true, errors: [] });
assert.deepEqual(validateProvenanceRecordV1(null), { ok: false, errors: ['invalid_provenance_record'] });
assert.ok(validateProvenanceRecordV1(validRecord({ contractVersion: 2 })).errors.includes('unsupported_contract_version'));
assert.ok(validateProvenanceRecordV1(validRecord({ id: '' })).errors.includes('provenance_id_required'));
assert.ok(validateProvenanceRecordV1(validRecord({ ownerId: '' })).errors.includes('owner_id_required'));
assert.ok(validateProvenanceRecordV1(validRecord({ studioId: '' })).errors.includes('studio_id_required'));
assert.ok(validateProvenanceRecordV1(validRecord({ m1ArtifactId: '' })).errors.includes('m1_artifact_id_required'));
assert.ok(validateProvenanceRecordV1(validRecord({ m1Version: 0 })).errors.includes('invalid_m1_version'));
assert.ok(validateProvenanceRecordV1(validRecord({ m1ContentHash: 'bad' })).errors.includes('invalid_m1_content_hash'));
assert.ok(validateProvenanceRecordV1(validRecord({ m2ArtifactId: '' })).errors.includes('m2_artifact_id_required'));
assert.ok(validateProvenanceRecordV1(validRecord({ m2Version: 0 })).errors.includes('invalid_m2_version'));
assert.ok(validateProvenanceRecordV1(validRecord({ m2ContentHash: 'bad' })).errors.includes('invalid_m2_content_hash'));
assert.ok(validateProvenanceRecordV1(validRecord({ m1ArtifactId: 'm2_artifact_1' })).errors.includes('m1_m2_artifact_identity_mismatch'));
assert.ok(validateProvenanceRecordV1(validRecord({ status: 'UNKNOWN' })).errors.includes('invalid_provenance_status'));
assert.ok(validateProvenanceRecordV1(validRecord({ createdAt: 'not-a-date' })).errors.includes('invalid_created_at'));
assert.ok(validateProvenanceRecordV1(validRecord({ updatedAt: 'not-a-date' })).errors.includes('invalid_updated_at'));
assert.ok(validateProvenanceRecordV1(validRecord({ lastVerifiedAt: 'not-a-date' })).errors.includes('invalid_last_verified_at'));
assert.ok(validateProvenanceRecordV1(validRecord({ id: 'other-id' })).errors.includes('provenance_id_mismatch'));

const sourcePayload = { secret: 'must-not-be-copied' };
const input = validRecord({ sourcePayload });
const before = structuredClone(input);
const result = validateProvenanceRecordV1(input);
assert.deepEqual(input, before, 'validation must not mutate its input');
assert.equal(JSON.stringify(result).includes('must-not-be-copied'), false, 'errors must not leak payload data');

console.log('Provenance Record contract tests passed.');
