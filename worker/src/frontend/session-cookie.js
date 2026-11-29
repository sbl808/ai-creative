// AI Creative Studio — cookie-first session helper (Phase 9 security tranche).
// Additive module. Nothing imports it yet: pages keep using the existing token path
// until the login flow is migrated. It exists so the migration can be done in
// small steps without rewriting the 600+ line shared UI modules.
export const SESSION_COOKIE_NAME = 'aics_session';
export const SESSION_HINT_KEY = 'aics_session_hint';

const MUTATING = ['POST', 'PUT', 'PATCH', 'DELETE'];

function readCookie(name, cookieHeader) {
  const raw = String(cookieHeader || '');
  for (const part of raw.split(';')) {
    const trimmed = part.trim();
    if (trimmed.startsWith(`${name}=`)) return trimmed.slice(name.length + 1);
  }
  return '';
}

// True when the browser may rely on the HttpOnly session cookie alone.
export function hasSessionCookie(cookieHeader) {
  return readCookie(SESSION_COOKIE_NAME, cookieHeader) !== '';
}

// fetch() wrapper that always sends same-origin cookies and refuses to attach
// an Authorization header when a cookie session exists (avoids two auth paths).
export function sessionFetch(fetchImpl, url, init = {}, options = {}) {
  if (typeof fetchImpl !== 'function') throw new TypeError('fetch_unavailable');
  const method = String(init.method || 'GET').toUpperCase();
  const headers = new Headers(init.headers || {});
  const cookieFirst = options.cookieFirst !== false;
  if (cookieFirst) headers.delete('authorization');
  if (MUTATING.includes(method) && options.csrfToken) headers.set('x-aics-csrf', options.csrfToken);
  return fetchImpl(url, { ...init, method, headers, credentials: 'same-origin', cache: 'no-store' });
}

// Non-sensitive UI hint only. The real session token never leaves the cookie.
export function rememberSessionHint(store, expiresAt) {
  try { store.setItem(SESSION_HINT_KEY, String(expiresAt || '')); } catch (e) {}
}

export function clearSessionHint(store) {
  try { store.removeItem(SESSION_HINT_KEY); } catch (e) {}
}
