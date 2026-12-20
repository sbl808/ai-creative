/**
 * Independent Plan M1 -> M2 provenance record contract (v1).
 *
 * This module validates references and lifecycle metadata only. It deliberately
 * does not accept or retain source payloads. Persistence and lifecycle updates
 * are implemented by separate, independently approved tasks.
 */
export const PROVENANCE_RECORD_CONTRACT_VERSION = 1;

export const PROVENANCE_RECORD_STATUSES = Object.freeze([
  'CURRENT',
  'NEEDS_UPDATE',
  'SOURCE_UNAVAILABLE',
  'VERIFICATION_REQUIRED',
]);

const HASH_PATTERN = /^[0-9a-f]{64}$/;
const ISO_TIMESTAMP_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/;

function isNonEmptyString(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

function isPositiveInteger(value) {
  return Number.isInteger(value) && value > 0;
}

function isSha256Hex(value) {
  return typeof value === 'string' && HASH_PATTERN.test(value);
}

function isIsoTimestamp(value) {
  return typeof value === 'string' &&
    ISO_TIMESTAMP_PATTERN.test(value) &&
    Number.isFinite(Date.parse(value));
}

/**
 * Stable identity for one owner-scoped M2 artifact version.
 * The artifact ID is already generated uniquely by the artifact store.
 */
export function createProvenanceRecordId(ownerId, m2ArtifactId, m2Version) {
  if (!isNonEmptyString(ownerId) || !isNonEmptyString(m2ArtifactId) || !isPositiveInteger(m2Version)) {
    return null;
  }
  return `prov:${ownerId.trim()}:${m2ArtifactId.trim()}:v${m2Version}`;
}

/**
 * Validate without mutating, cloning, returning, or logging source payloads.
 * Error values contain reason codes only.
 */
export function validateProvenanceRecordV1(value) {
  const errors = [];
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    return { ok: false, errors: ['invalid_provenance_record'] };
  }

  if (value.contractVersion !== PROVENANCE_RECORD_CONTRACT_VERSION) {
    errors.push('unsupported_contract_version');
  }
  if (!isNonEmptyString(value.id)) errors.push('provenance_id_required');
  if (!isNonEmptyString(value.ownerId)) errors.push('owner_id_required');
  if (!isNonEmptyString(value.studioId)) errors.push('studio_id_required');
  if (!isNonEmptyString(value.m1ArtifactId)) errors.push('m1_artifact_id_required');
  if (!isPositiveInteger(value.m1Version)) errors.push('invalid_m1_version');
  if (!isSha256Hex(value.m1ContentHash)) errors.push('invalid_m1_content_hash');
  if (!isNonEmptyString(value.m2ArtifactId)) errors.push('m2_artifact_id_required');
  if (!isPositiveInteger(value.m2Version)) errors.push('invalid_m2_version');
  if (!isSha256Hex(value.m2ContentHash)) errors.push('invalid_m2_content_hash');

  if (isNonEmptyString(value.m1ArtifactId) &&
      isNonEmptyString(value.m2ArtifactId) &&
      value.m1ArtifactId === value.m2ArtifactId) {
    errors.push('m1_m2_artifact_identity_mismatch');
  }

  if (!PROVENANCE_RECORD_STATUSES.includes(value.status)) {
    errors.push('invalid_provenance_status');
  }
  if (!isIsoTimestamp(value.createdAt)) errors.push('invalid_created_at');
  if (!isIsoTimestamp(value.updatedAt)) errors.push('invalid_updated_at');
  if (value.lastVerifiedAt !== null && !isIsoTimestamp(value.lastVerifiedAt)) {
    errors.push('invalid_last_verified_at');
  }

  if (isNonEmptyString(value.ownerId) &&
      isNonEmptyString(value.m2ArtifactId) &&
      isPositiveInteger(value.m2Version)) {
    const expectedId = createProvenanceRecordId(value.ownerId, value.m2ArtifactId, value.m2Version);
    if (value.id !== expectedId) errors.push('provenance_id_mismatch');
  }

  return { ok: errors.length === 0, errors };
}
