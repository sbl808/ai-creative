import assert from 'node:assert/strict';
import {
  PLAN_ENTITY_CONTRACT_VERSION,
  PLAN_ENTITY_TYPES,
  PLAN_ENTITY_STUDIO_IDS,
  PLAN_ENTITY_STUDIO_MAP,
  validatePlanEntityV1,
} from '../worker/src/production-plans/plan-entity.v1.js';

const hash = 'a'.repeat(64);
const source = {
  sourceMetadata: {
    studioId: 'story',
    modelId: 'M2',
    approvedResultId: 'artifact_1',
    approvedSourceVersionId: 'artifact_1:v3',
    approvalState: 'approved',
  },
  originalData: { original: true },
};

function validEntity(overrides = {}) {
  return {
    contractVersion: PLAN_ENTITY_CONTRACT_VERSION,
    id: 'plan_1',
    planType: 'video',
    studioId: 'story',
    schemaVersion: 1,
    version: 1,
    sourceReferences: [source],
    payload: { studioPayload: true },
    validation: { status: 'base_valid', errors: [], blockers: ['plan_payload_schema_open', 'source_mapping_open'] },
    approval: { status: 'pending', approvedVersion: null, approvedAt: null },
    ...overrides,
  };
}

assert.deepEqual(PLAN_ENTITY_TYPES, ['video', 'image', 'voice', 'subtitle']);
assert.deepEqual(PLAN_ENTITY_STUDIO_IDS, ['story', 'content', 'short', 'image', 'voice', 'subtitle', 'shop']);
assert.deepEqual(PLAN_ENTITY_STUDIO_MAP.video, ['story', 'content', 'short', 'shop']);
assert.deepEqual(PLAN_ENTITY_STUDIO_MAP.image, ['image']);
assert.deepEqual(PLAN_ENTITY_STUDIO_MAP.voice, ['voice']);
assert.deepEqual(PLAN_ENTITY_STUDIO_MAP.subtitle, ['subtitle']);
assert.ok(validatePlanEntityV1(validEntity({ studioId: 'image' })).errors.includes('invalid_plan_type_studio_pair'));
assert.ok(validatePlanEntityV1(validEntity({ validation: { status: 'unknown' } })).errors.includes('invalid_validation_state'));
assert.deepEqual(validatePlanEntityV1(validEntity()), { ok: true, errors: [] });
assert.deepEqual(validatePlanEntityV1(null), { ok: false, errors: ['invalid_plan_entity'] });
assert.ok(validatePlanEntityV1(validEntity({ contractVersion: 2 })).errors.includes('unsupported_contract_version'));
assert.ok(validatePlanEntityV1(validEntity({ planType: 'unknown' })).errors.includes('invalid_plan_type'));
assert.ok(validatePlanEntityV1(validEntity({ studioId: 'unknown' })).errors.includes('invalid_studio_id'));
assert.ok(validatePlanEntityV1(validEntity({ schemaVersion: 0 })).errors.includes('invalid_schema_version'));
assert.ok(validatePlanEntityV1(validEntity({ version: 0 })).errors.includes('invalid_plan_version'));
assert.ok(validatePlanEntityV1(validEntity({ sourceReferences: [] })).errors.includes('source_references_required'));
assert.ok(validatePlanEntityV1(validEntity({ sourceReferences: [{ ...source, sourceMetadata: { ...source.sourceMetadata, approvalState: 'generated' } }] })).errors.includes('source_references[0]_source_not_approved'));
assert.ok(validatePlanEntityV1(validEntity({ sourceReferences: [{ sourceMetadata: source.sourceMetadata }] })).errors.includes('source_references[0]_original_data_required'));
assert.ok(validatePlanEntityV1(validEntity({ sourceReferences: [{ ...source, sourceMetadata: { ...source.sourceMetadata, modelId: 'M1' } }] })).ok);

assert.ok(validatePlanEntityV1(validEntity({ payload: [] })).errors.includes('payload_must_be_object'));

console.log('Independent Plan Entity contract tests passed.');
