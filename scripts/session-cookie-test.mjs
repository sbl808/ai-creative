// Phase 9 — cookie-first session helper contract test (additive, not wired).
import assert from 'node:assert/strict';
import {
  SESSION_COOKIE_NAME, hasSessionCookie, sessionFetch, rememberSessionHint, clearSessionHint, SESSION_HINT_KEY,
} from '../worker/src/frontend/session-cookie.js';

const failures = [];
function test(name, fn) {
  try { fn(); console.log(`  ✔ ${name}`); }
  catch (error) { failures.push(`${name}: ${error.message}`); console.log(`  ✘ ${name}`); }
}

function recorder() {
  const calls = [];
  const impl = (url, init) => { calls.push({ url, init }); return Promise.resolve(new Response(null, { status: 204 })); };
  return { calls, impl };
}

test('cookie presence is detected', () => {
  assert.equal(hasSessionCookie(`${SESSION_COOKIE_NAME}=abc`), true);
  assert.equal(hasSessionCookie('other=1'), false);
  assert.equal(hasSessionCookie(''), false);
});

test('same-origin credentials are always sent', async () => {
  const { calls, impl } = recorder();
  await sessionFetch(impl, '/api/users/me');
  assert.equal(calls[0].init.credentials, 'same-origin');
  assert.equal(calls[0].init.cache, 'no-store');
});

test('authorization header is dropped in cookie-first mode', async () => {
  const { calls, impl } = recorder();
  await sessionFetch(impl, '/api/users/me', { headers: { Authorization: 'Bearer old' } });
  assert.equal(calls[0].init.headers.get('authorization'), null);
});

test('csrf header is attached only to mutating requests', async () => {
  const { calls, impl } = recorder();
  await sessionFetch(impl, '/api/users/me', { method: 'POST' }, { csrfToken: 't1' });
  await sessionFetch(impl, '/api/users/me', { method: 'GET' }, { csrfToken: 't1' });
  assert.equal(calls[0].init.headers.get('x-aics-csrf'), 't1');
  assert.equal(calls[1].init.headers.get('x-aics-csrf'), null);
});

test('session hint stores only an expiry, never a token', () => {
  const store = new Map();
  rememberSessionHint({ setItem: (k, v) => store.set(k, v), removeItem: (k) => store.delete(k) }, 123);
  assert.equal(store.get(SESSION_HINT_KEY), '123');
  clearSessionHint({ setItem: (k, v) => store.set(k, v), removeItem: (k) => store.delete(k) });
  assert.equal(store.has(SESSION_HINT_KEY), false);
});

console.log(failures.length ? `RESULT: session cookie failed (${failures.length})` : 'RESULT: session cookie passed');
if (failures.length) { failures.forEach((f) => console.error(f)); process.exit(1); }
