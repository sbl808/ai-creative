// Phase 4: stateless handoff validation.
// Approval state and artifact content stay in the browser (IndexedDB).
// The Worker only checks structure, stage order and the declared content hash.
import { canonicalJson, isValidHash, sha256Hex, validateHandoffRequest } from './contracts/model.v1.js';
import { isKnownStudio } from './registry.js';

export async function validateHandoff(input) {
  const request = validateHandoffRequest(input);
  if (!request.ok) return { ok: false, code: request.code, details: request.details };
  if (!isKnownStudio(input.studioId)) {
    return { ok: false, code: 'invalid_model_stage', details: ['unknown_studio'] };
  }

  const computed = await sha256Hex(canonicalJson(input.artifact.payload));
  if (!isValidHash(computed) || computed !== input.artifact.contentHash) {
    return { ok: false, code: 'upstream_hash_mismatch', details: ['artifact_content_hash_mismatch'] };
  }
  if (input.upstream && input.upstream.contentHash === input.artifact.contentHash) {
    // Downstream output must not reuse the upstream hash as its own identity.
    return { ok: false, code: 'invalid_handoff', details: ['downstream_hash_reuses_upstream'] };
  }
  return { ok: true, contentHash: computed };
}
