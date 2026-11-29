// AI Creative Studio — CSRF helpers (Phase 9 security tranche, additive only).
// Nothing in this module is wired into routes yet: cookie-first sessions must land
// first, otherwise a CSRF check adds friction without real protection.

const TOKEN_BYTES = 24;
const COOKIE_NAME = 'aics_csrf';
const HEADER_NAME = 'x-aics-csrf';
const SAFE_METHODS = ['GET', 'HEAD', 'OPTIONS'];

function randomToken() {
  const bytes = new Uint8Array(TOKEN_BYTES);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function isSafeMethod(method) {
  return SAFE_METHODS.includes(String(method || '').toUpperCase());
}

export function createCsrfCookie(secure = true) {
  const token = randomToken();
  return {
    token,
    cookie: `${COOKIE_NAME}=${token}; Path=/; ${secure ? 'Secure; ' : ''}SameSite=Lax`,
  };
}

export function readCsrfCookie(cookieHeader) {
  const raw = String(cookieHeader || '');
  for (const part of raw.split(';')) {
    const trimmed = part.trim();
    if (trimmed.startsWith(`${COOKIE_NAME}=`)) return trimmed.slice(COOKIE_NAME.length + 1);
  }
  return '';
}

export function verifyCsrf(request) {
  const method = String(request && request.method || 'GET');
  if (isSafeMethod(method)) return { ok: true, skipped: true };
  const cookieToken = readCsrfCookie(request.headers.get('cookie'));
  const headerToken = request.headers.get(HEADER_NAME) || request.headers.get('X-AICS-CSRF') || '';
  if (!cookieToken || !headerToken) return { ok: false, code: 'csrf_missing' };
  let diff = cookieToken.length ^ headerToken.length;
  const len = Math.max(cookieToken.length, headerToken.length);
  for (let i = 0; i < len; i += 1) {
    diff |= (cookieToken.charCodeAt(i) || 0) ^ (headerToken.charCodeAt(i) || 0);
  }
  if (diff !== 0) return { ok: false, code: 'csrf_mismatch' };
  return { ok: true };
}

export const CSRF_CONFIG = { cookieName: COOKIE_NAME, headerName: HEADER_NAME };
