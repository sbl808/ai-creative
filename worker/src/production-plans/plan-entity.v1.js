/**
 * Independent Plan Entity shared base envelope (v1).
 *
 * This module deliberately validates metadata and pinned approved Model 2
 * references only. Studio-specific payload schemas, eligibility, generation
 * triggers and lifecycle transitions remain owned by their approved specs.
 */
export const PLAN_ENTITY_CONTRACT_VERSION = 1;

export const PLAN_ENTITY_TYPES = Object.freeze([
  'video',
  'image',
  'voice',
  'subtitle',
]);

export const PLAN_ENTITY_STUDIO_IDS = Object.freeze([
  'story',
  'content',
  'short',
  'image',
  'voice',
  'subtitle',
  'shop',
]);

export const PLAN_ENTITY_STUDIO_MAP = Object.freeze({
  video: Object.freeze(['story', 'content', 'short', 'shop']),
  image: Object.freeze(['image']),
  voice: Object.freeze(['voice']),
  subtitle: Object.freeze(['subtitle']),
});

function isPlainObject(value) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

/**
 * Validate the shared envelope without inspecting, returning or logging the
 * user-created Plan payload. Error values contain field names only.
 */
export function validatePlanEntityV1(value) {
  const errors = [];
  if (!isPlainObject(value)) return { ok: false, errors: ['invalid_plan_entity'] };

  if (value.contractVersion !== PLAN_ENTITY_CONTRACT_VERSION) {
    errors.push('unsupported_contract_version');
  }
  if (typeof value.id !== 'string' || !value.id.trim()) errors.push('plan_id_required');
  if (!PLAN_ENTITY_TYPES.includes(value.planType)) errors.push('invalid_plan_type');
  if (!PLAN_ENTITY_STUDIO_IDS.includes(value.studioId)) errors.push('invalid_studio_id');
  if (PLAN_ENTITY_STUDIO_MAP[value.planType] && !PLAN_ENTITY_STUDIO_MAP[value.planType].includes(value.studioId)) {
    errors.push('invalid_plan_type_studio_pair');
  }
  if (!Number.isInteger(value.schemaVersion) || value.schemaVersion < 1) {
    errors.push('invalid_schema_version');
  }
  if (!Number.isInteger(value.version) || value.version < 1) {
    errors.push('invalid_plan_version');
  }
  if (!isPlainObject(value.payload)) errors.push('payload_must_be_object');
  if (!isPlainObject(value.validation) || !['pending', 'base_valid', 'valid', 'invalid'].includes(value.validation.status)) {
    errors.push('invalid_validation_state');
  }
  if (!isPlainObject(value.approval) || !['pending', 'approved'].includes(value.approval.status)) {
    errors.push('invalid_approval_state');
  }
  if (value.approval && value.approval.status === 'approved' && value.approval.approvedVersion !== value.version) {
    errors.push('approved_version_mismatch');
  }

  if (!Array.isArray(value.sourceReferences) || value.sourceReferences.length === 0) {
    errors.push('source_references_required');
  } else {
    value.sourceReferences.forEach((source, index) => {
      const prefix = `source_references[${index}]`;
      if (!isPlainObject(source)) {
        errors.push(`${prefix}_must_be_object`);
        return;
      }
      if (typeof source.artifactId !== 'string' || !source.artifactId.trim()) {
        errors.push(`${prefix}_artifact_id_required`);
      }
      if (source.modelId !== 'M2') errors.push(`${prefix}_must_reference_model_2`);
      if (!Number.isInteger(source.version) || source.version < 1) {
        errors.push(`${prefix}_invalid_version`);
      }
      if (typeof source.contentHash !== 'string' || !/^[0-9a-f]{64}$/.test(source.contentHash)) {
        errors.push(`${prefix}_invalid_content_hash`);
      }
      if (source.status !== 'approved') errors.push(`${prefix}_source_not_approved`);
      if (source.approvedVersion !== source.version) errors.push(`${prefix}_approved_version_mismatch`);
      if (source.approvedHash !== source.contentHash) errors.push(`${prefix}_approved_hash_mismatch`);
    });
  }

  return { ok: errors.length === 0, errors };
}
