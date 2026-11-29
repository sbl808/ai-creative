// Phase 9 — CSRF helper contract test (additive module, not wired into routes).
import assert from 'node:assert/strict';
import { isSafeMethod, createCsrfCookie, readCsrfCookie, verifyCsrf, CSRF_CONFIG } from '../worker/src/middleware/csrf.js';

const failures = [];
function test(name, fn) {
  try { fn(); console.log(`  ✔ ${name}`); }
  catch (error) { failures.push(`${name}: ${error.message}`); console.log(`  ✘ ${name}`); }
}

function request(method, { cookie = '', header = '' } = {}) {
  return {
    method,
    headers: {
      get(name) {
        if (name === 'cookie') return cookie || null;
        if (name === 'x-aics-csrf') return header || null;
        return null;
      },
    },
  };
}

test('safe methods skip the check', () => {
  assert.equal(isSafeMethod('GET'), true);
  assert.equal(isSafeMethod('HEAD'), true);
  assert.equal(verifyCsrf(request('GET')).ok, true);
});

test('state-changing request without tokens is rejected', () => {
  const result = verifyCsrf(request('POST'));
  assert.equal(result.ok, false);
  assert.equal(result.code, 'csrf_missing');
});

test('cookie/header mismatch is rejected', () => {
  const result = verifyCsrf(request('POST', { cookie: 'aics_csrf=abc', header: 'xyz' }));
  assert.equal(result.ok, false);
  assert.equal(result.code, 'csrf_mismatch');
});

test('matching double-submit token passes', () => {
  const { token, cookie } = createCsrfCookie(true);
  const cookieHeader = cookie.split(';')[0];
  assert.equal(readCsrfCookie(cookieHeader), token);
  assert.equal(verifyCsrf(request('POST', { cookie: cookieHeader, header: token })).ok, true);
});

test('cookie is Secure and SameSite', () => {
  const { cookie } = createCsrfCookie(true);
  assert.ok(cookie.includes('Secure'));
  assert.ok(cookie.includes('SameSite=Lax'));
});

test('tokens are random per call', () => {
  assert.notEqual(createCsrfCookie().token, createCsrfCookie().token);
  assert.equal(CSRF_CONFIG.headerName, 'x-aics-csrf');
});

console.log(failures.length ? `RESULT: csrf failed (${failures.length})` : 'RESULT: csrf passed');
if (failures.length) { failures.forEach((f) => console.error(f)); process.exit(1); }
