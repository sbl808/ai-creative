// Stable public error taxonomy (Phase 2 — additive).
// Existing routes keep their current strings; new modules use these codes so the
// client can distinguish retryable failures from permanent ones without seeing
// provider or storage internals.
export const ERROR_CODES = Object.freeze({
  invalid_request: { status: 400, retryable: false },
  unauthorized: { status: 401, retryable: false },
  invalid_token: { status: 401, retryable: false },
  forbidden: { status: 403, retryable: false },
  not_found: { status: 404, retryable: false },
  rate_limited: { status: 429, retryable: true },
  upstream_timeout: { status: 504, retryable: true },
  upstream_unavailable: { status: 503, retryable: true },
  stream_incomplete: { status: 502, retryable: true },
  invalid_model_stage: { status: 400, retryable: false },
  invalid_model_artifact: { status: 400, retryable: false },
  invalid_handoff: { status: 400, retryable: false },
  upstream_hash_mismatch: { status: 409, retryable: false },
  main_input_not_allowed: { status: 400, retryable: false },
  approval_required: { status: 409, retryable: false },
  stale_upstream: { status: 409, retryable: false },
  storage_quota_exceeded: { status: 507, retryable: false },
  storage_unavailable: { status: 503, retryable: true },
  invalid_plan: { status: 400, retryable: false },
  unsupported_plan: { status: 400, retryable: false },
});

export const RETRYABLE_CODES = Object.freeze(
  Object.keys(ERROR_CODES).filter((code) => ERROR_CODES[code].retryable),
);

export function isKnownErrorCode(code) {
  return typeof code === 'string' && Object.prototype.hasOwnProperty.call(ERROR_CODES, code);
}

/** Map an internal code to the public shape. Unknown errors stay generic. */
export function publicError(code) {
  if (!isKnownErrorCode(code)) {
    return { error: 'error', status: 500, retryable: false };
  }
  return { error: code, status: ERROR_CODES[code].status, retryable: ERROR_CODES[code].retryable };
}
