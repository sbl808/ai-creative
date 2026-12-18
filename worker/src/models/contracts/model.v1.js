// Universal Model contract v1 (Phase 3).
// Pure module: no Worker, D1, provider, browser or logging dependencies.
// Active workflow: Model 1 = Input → Model 2 = Script.
// M3 remains a recognized legacy artifact identifier, not an active stage.
export const MODEL_CONTRACT_VERSION = 1;
export const ACTIVE_MODEL_IDS = Object.freeze(['M1', 'M2']);
export const LEGACY_MODEL_IDS = Object.freeze(['M3']);
// Includes legacy IDs so historical M3 artifacts remain readable/validatable.
export const MODEL_IDS = Object.freeze([...ACTIVE_MODEL_IDS, ...LEGACY_MODEL_IDS]);
export const ARTIFACT_STATUSES = Object.freeze([
  'draft', 'generated', 'approved', 'stale', 'superseded', 'revoked',
]);
export const ACTIVE_MODEL_ID_BY_STAGE = Object.freeze({ input: 'M1', script: 'M2' });
// Historical mapping retained for consumers that need to identify old M3 artifacts.
export const LEGACY_MODEL_ID_BY_STAGE = Object.freeze({ plan: 'M3' });
export const MODEL_ID_BY_STAGE = Object.freeze({ ...ACTIVE_MODEL_ID_BY_STAGE, ...LEGACY_MODEL_ID_BY_STAGE });
export const NEXT_MODEL = Object.freeze({ M1: 'M2', M2: null, M3: null });

const RESERVED_KEYS = new Set(['__proto__', 'prototype', 'constructor']);
const HASH_PATTERN = /^[0-9a-f]{64}$/;

function fail(code, details) {
  return { ok: false, code, details: details || [] };
}

function isPlainObject(value) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function isFinitePositiveInteger(value) {
  return Number.isInteger(value) && value >= 1;
}

function assertJsonSafe(value, path, errors, depth) {
  if (depth > 64) {
    errors.push('payload_too_deep');
    return;
  }
  if (value === null) return;
  const type = typeof value;
  if (type === 'string') return;
  if (type === 'number') {
    if (!Number.isFinite(value)) errors.push(path + '_not_finite');
    return;
  }
  if (type === 'boolean') return;
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i++) assertJsonSafe(value[i], path + '[' + i + ']', errors, depth + 1);
    return;
  }
  if (type === 'object') {
    const keys = Object.keys(value);
    for (let i = 0; i < keys.length; i++) {
      const key = keys[i];
      if (RESERVED_KEYS.has(key) || !/^[A-Za-z0-9_.:-]{1,64}$/.test(key)) {
        errors.push('payload_key_invalid');
        return;
      }
      assertJsonSafe(value[key], path + '.' + key, errors, depth + 1);
    }
    return;
  }
  errors.push(path + '_unsupported_type');
}

/** Deterministic JSON: sorted object keys, no whitespace. */
export function canonicalJson(value) {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return '[' + value.map((item) => canonicalJson(item)).join(',') + ']';
  const keys = Object.keys(value).sort();
  return '{' + keys.map((key) => JSON.stringify(key) + ':' + canonicalJson(value[key])).join(',') + '}';
}

export async function sha256Hex(value) {
  const text = typeof value === 'string' ? value : canonicalJson(value);
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  const bytes = new Uint8Array(digest);
  let hex = '';
  for (let i = 0; i < bytes.length; i++) hex += bytes[i].toString(16).padStart(2, '0');
  return hex;
}

export function isValidHash(value) {
  return typeof value === 'string' && HASH_PATTERN.test(value);
}

/** Validate a handoff request for the next stage. */
export function validateHandoffRequest(input) {
  const errors = [];
  if (!isPlainObject(input)) return fail('invalid_handoff', ['request_must_be_object']);
  if (typeof input.studioId !== 'string' || !/^[a-z][a-z0-9-]{0,31}$/.test(input.studioId)) {
    errors.push('invalid_studio_id');
  }
  if (!ACTIVE_MODEL_IDS.includes(input.fromModel)) {
    errors.push(MODEL_IDS.includes(input.fromModel) ? 'legacy_from_model_not_allowed' : 'invalid_from_model');
  }
  if (!ACTIVE_MODEL_IDS.includes(input.toModel)) {
    errors.push(MODEL_IDS.includes(input.toModel) ? 'legacy_to_model_not_allowed' : 'invalid_to_model');
  }
  if (ACTIVE_MODEL_IDS.includes(input.fromModel) && ACTIVE_MODEL_IDS.includes(input.toModel)
    && NEXT_MODEL[input.fromModel] !== input.toModel) {
    errors.push('invalid_stage_transition');
  }
  if (input.toModel === 'M1') errors.push('m1_is_entry_stage');
  const artifact = input.artifact;
  if (!isPlainObject(artifact)) {
    errors.push('artifact_must_be_object');
  } else {
    if (!isFinitePositiveInteger(artifact.version)) errors.push('artifact_version_invalid');
    if (!isValidHash(artifact.contentHash)) errors.push('artifact_hash_invalid');
    if (!isPlainObject(artifact.payload)) errors.push('artifact_payload_must_be_object');
    else assertJsonSafe(artifact.payload, 'artifact.payload', errors, 0);
    if (artifact.contentHashValid === false) errors.push('artifact_hash_mismatch');
  }
  if (input.toModel === 'M2') {
    if (!isPlainObject(input.upstream)) {
      errors.push('upstream_required');
    } else {
      if (typeof input.upstream.artifactId !== 'string' || !input.upstream.artifactId.trim()) {
        errors.push('upstream_artifact_id_required');
      }
      if (!isFinitePositiveInteger(input.upstream.version)) errors.push('upstream_version_invalid');
      if (!isValidHash(input.upstream.contentHash)) errors.push('upstream_hash_invalid');
    }
  }
  if (input.mainInput !== undefined && input.mainInput !== null) {
    errors.push('main_input_not_allowed');
  }
  return errors.length ? fail('invalid_handoff', errors) : { ok: true };
}

/** Validate the normalized artifact envelope returned by a Studio generator. */
export function validateModelArtifact(value) {
  const errors = [];
  if (!isPlainObject(value)) return fail('invalid_model_artifact', ['artifact_must_be_object']);
  if (value.modelContractVersion !== MODEL_CONTRACT_VERSION) errors.push('unsupported_contract_version');
  if (typeof value.studioId !== 'string' || !value.studioId) errors.push('invalid_studio_id');
  if (!MODEL_IDS.includes(value.modelId)) errors.push('invalid_model_id');
  if (!ARTIFACT_STATUSES.includes(value.status)) errors.push('invalid_status');
  if (!isPlainObject(value.output)) errors.push('output_must_be_object');
  else if (!isValidHash(value.output.contentHash)) errors.push('output_hash_invalid');
  if (value.modelId !== 'M1' && value.mainInput !== null && value.mainInput !== undefined) {
    errors.push('main_input_not_allowed');
  }
  if (value.modelId !== 'M1' && !isPlainObject(value.upstreamRef)) errors.push('upstream_ref_required');
  if (value.upstreamRef !== null && value.upstreamRef !== undefined) {
    if (!isPlainObject(value.upstreamRef)) errors.push('upstream_ref_must_be_object');
    else if (!isValidHash(value.upstreamRef.contentHash)) errors.push('upstream_ref_hash_invalid');
  }
  return errors.length ? fail('invalid_model_artifact', errors) : { ok: true };
}
