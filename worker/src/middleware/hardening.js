// Shared request-hardening helpers (Phase 1 — flag guarded).
// These functions are pure/stateless and never log request data.
export const CSRF_SAFE_METHODS = Object.freeze(['GET', 'HEAD', 'OPTIONS']);

function toHex(buffer) {
  const bytes = new Uint8Array(buffer);
  let out = '';
  for (let i = 0; i < bytes.length; i++) {
    out += bytes[i].toString(16).padStart(2, '0');
  }
  return out;
}

async function hmacHex(secret, message) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(String(secret)),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const signature = await crypto.subtle.sign('HMAC', key, enc.encode(message));
  return toHex(signature);
}

/**
 * Derive a server-bound rate-limit key from verified user + client IP + browser id.
 * Missing identity fields or signing secrets are errors; raw fallback keys are unsafe.
 */
export async function deriveRateLimitKey(env, { clientId = '', sub = '', ip = '' } = {}) {
  const browserId = String(clientId || '').trim();
  const userId = String(sub || '').trim();
  const clientIp = String(ip || '').trim();
  const secret = String((env && (env.RATE_LIMIT_SALT || env.SESSION_SIGNING_KEY)) || '').trim();

  if (!browserId || !userId || !clientIp) throw new Error('rate_limit_identity_missing');
  if (!secret) throw new Error('rate_limit_secret_missing');

  const material = [userId, clientIp, browserId].join('|');
  const digest = await hmacHex(secret, material);
  return 'rl_' + digest.slice(0, 32);
}

function originAllowed(origin, allowedOrigins) {
  if (!origin) return false;
  if (origin === 'null') return false;
  return allowedOrigins.indexOf(origin) !== -1;
}

/**
 * Origin / fetch-metadata check for cookie-authenticated unsafe requests.
 * Returns null when the request passes, or a stable error code string.
 */
export function checkSameOrigin(request, env) {
  const method = String(request.method || 'GET').toUpperCase();
  if (CSRF_SAFE_METHODS.indexOf(method) !== -1) return null;

  const allowed = String((env && env.ALLOWED_ORIGINS) || '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);

  let requestOrigin = '';
  try { requestOrigin = new URL(request.url).origin; } catch (_) { return 'invalid_request_url'; }

  const fetchSite = String(request.headers.get('Sec-Fetch-Site') || '').toLowerCase();
  if (fetchSite === 'cross-site') return 'csrf_cross_site';

  const origin = String(request.headers.get('Origin') || '').trim();
  if (origin) {
    if (origin === requestOrigin) return null;
    if (originAllowed(origin, allowed)) return null;
    return 'csrf_origin_mismatch';
  }

  const referer = String(request.headers.get('Referer') || '').trim();
  if (referer) {
    if (referer.indexOf(requestOrigin + '/') === 0 || referer === requestOrigin) return null;
    if (allowed.some((item) => referer.indexOf(item + '/') === 0 || referer === item)) return null;
    return 'csrf_referer_mismatch';
  }

  // No Origin and no Referer: allow only non-browser style requests.
  return null;
}
