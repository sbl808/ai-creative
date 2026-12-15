import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { enforceSharedAiRateLimit, isAiGenerationRoute } from '../worker/src/middleware/requestGuards.js';
import { deriveRateLimitKey } from '../worker/src/middleware/hardening.js';
import { buildCors } from '../worker/src/middleware/cors.js';

const CLIENT_ID = '123e4567-e89b-42d3-a456-426614174000';
const CLIENT_IP = '203.0.113.10';
const USER_ID = 'account-987';
const SECRET = 'test-session-signing-secret';
const PATH = '/api/studio/voice/tts';

function makeRequest(path = PATH, clientId = CLIENT_ID, token = 'test-token', ip = CLIENT_IP) {
  const headers = {};
  if (clientId) headers['X-AICS-Client-ID'] = clientId;
  if (token) headers.Authorization = 'Bearer ' + token;
  if (ip) headers['CF-Connecting-IP'] = ip;
  return new Request('https://studio.test' + path, { method: 'POST', headers });
}

function makeDeps(overrides = {}) {
  return {
    cookieToken: () => '',
    verifyTokenSafe: async () => ({ sub: USER_ID }),
    json(data, status = 200, headers = {}) {
      return new Response(JSON.stringify(data), {
        status,
        headers: { 'Content-Type': 'application/json', ...headers },
      });
    },
    ...overrides,
  };
}

assert.equal(isAiGenerationRoute(PATH, 'POST'), true);
assert.equal(isAiGenerationRoute('/api/studio/generate', 'POST'), true);
assert.equal(isAiGenerationRoute('/api/ideas/revise', 'POST'), true);
assert.equal(isAiGenerationRoute('/api/ideas/revise', 'GET'), false);
assert.equal(isAiGenerationRoute('/api/cms/prompt', 'POST'), false);
const sharedUiSource = await readFile('worker/src/frontend/shared-ui.js', 'utf8');
assert.match(sharedUiSource, /pathname === '\/api\/studio\/generate'/);
assert.doesNotMatch(sharedUiSource, /pathname === '\/api\/cms\/prompt'/);
assert.match(sharedUiSource, /requestHeaders\['X-AICS-Client-ID'\]/);
assert.match(sharedUiSource, /streamHeaders\['X-AICS-Client-ID'\]/);
assert.equal(isAiGenerationRoute(PATH, 'GET'), false);
assert.equal(isAiGenerationRoute('/api/users/me', 'POST'), false);

const formsSource = await readFile('worker/src/frontend/ideas/forms.js', 'utf8');
assert.match(formsSource, /headers\['X-AICS-Client-ID'\] = window\.aicsRateLimitClientId\(\)/);
assert.match(formsSource, /path\.indexOf\('\/api\/ideas\/'\) !== 0/);

// The limiter key is HMAC-bound to verified user, Cloudflare IP and browser ID.
{
  const calls = [];
  const env = {
    SESSION_SIGNING_KEY: SECRET,
    AI_GENERATION_RATE_LIMITER: {
      limit: async (args) => { calls.push(args); return { success: true }; },
    },
  };
  const response = await enforceSharedAiRateLimit(makeRequest(), env, PATH, makeDeps());
  assert.equal(response, null);
  const expected = await deriveRateLimitKey(env, { clientId: CLIENT_ID, sub: USER_ID, ip: CLIENT_IP });
  assert.deepEqual(calls, [{ key: expected }]);
  assert.match(calls[0].key, /^rl_[0-9a-f]{32}$/);
}

// Changing any identity component changes the signed key.
{
  const env = { SESSION_SIGNING_KEY: SECRET };
  const base = await deriveRateLimitKey(env, { clientId: CLIENT_ID, sub: USER_ID, ip: CLIENT_IP });
  const otherUser = await deriveRateLimitKey(env, { clientId: CLIENT_ID, sub: 'other-user', ip: CLIENT_IP });
  const otherIp = await deriveRateLimitKey(env, { clientId: CLIENT_ID, sub: USER_ID, ip: '203.0.113.11' });
  const otherClient = await deriveRateLimitKey(env, { clientId: '223e4567-e89b-42d3-a456-426614174000', sub: USER_ID, ip: CLIENT_IP });
  assert.notEqual(base, otherUser);
  assert.notEqual(base, otherIp);
  assert.notEqual(base, otherClient);
}

// Missing or malformed browser IDs are rejected before calling the limiter.
for (const invalidId of ['', 'not-a-uuid']) {
  const calls = [];
  const response = await enforceSharedAiRateLimit(
    makeRequest(PATH, invalidId),
    { SESSION_SIGNING_KEY: SECRET, AI_GENERATION_RATE_LIMITER: { limit: async () => { calls.push(true); return { success: true }; } } },
    PATH,
    makeDeps(),
  );
  assert.equal(response.status, 400);
  assert.equal((await response.json()).error, 'client_id_required');
  assert.equal(calls.length, 0);
}

// Missing binding, signing secret, or Cloudflare IP fails closed.
{
  const missingBinding = await enforceSharedAiRateLimit(makeRequest(), { SESSION_SIGNING_KEY: SECRET }, PATH, makeDeps());
  assert.equal(missingBinding.status, 503);
  assert.equal((await missingBinding.json()).error, 'rate_limit_unavailable');

  const noSecret = await enforceSharedAiRateLimit(makeRequest(), {
    AI_GENERATION_RATE_LIMITER: { limit: async () => ({ success: true }) },
  }, PATH, makeDeps());
  assert.equal(noSecret.status, 503);
  assert.equal((await noSecret.json()).error, 'rate_limit_unavailable');

  const noIp = await enforceSharedAiRateLimit(makeRequest(PATH, CLIENT_ID, 'test-token', ''), {
    SESSION_SIGNING_KEY: SECRET,
    AI_GENERATION_RATE_LIMITER: { limit: async () => ({ success: true }) },
  }, PATH, makeDeps());
  assert.equal(noIp.status, 503);
  assert.equal((await noIp.json()).error, 'rate_limit_unavailable');

  const broken = await enforceSharedAiRateLimit(makeRequest(), {
    SESSION_SIGNING_KEY: SECRET,
    AI_GENERATION_RATE_LIMITER: { limit: async () => { throw new Error('private provider detail'); } },
  }, PATH, makeDeps());
  assert.equal(broken.status, 503);
  assert.equal((await broken.json()).error, 'rate_limit_unavailable');
}

// A denied request includes the selected retry interval.
{
  const denied = await enforceSharedAiRateLimit(makeRequest(), {
    SESSION_SIGNING_KEY: SECRET,
    AI_GENERATION_RATE_LIMITER: { limit: async () => ({ success: false }) },
  }, PATH, makeDeps());
  assert.equal(denied.status, 429);
  assert.equal(denied.headers.get('Retry-After'), '60');
  assert.deepEqual(await denied.json(), {
    error: 'rate_limited',
    limit: 3,
    window_seconds: 60,
  });
}

// Unauthenticated requests keep route-owned auth responses; unrelated paths bypass.
{
  const unauthenticated = await enforceSharedAiRateLimit(makeRequest(), {
    AI_GENERATION_RATE_LIMITER: { limit: async () => { throw new Error('must not run'); } },
  }, PATH, makeDeps({ verifyTokenSafe: async () => null }));
  assert.equal(unauthenticated, null);

  const unrelated = await enforceSharedAiRateLimit(makeRequest('/api/users/me'), {
    AI_GENERATION_RATE_LIMITER: { limit: async () => { throw new Error('must not run'); } },
  }, '/api/users/me', makeDeps());
  assert.equal(unrelated, null);
}

const corsHeaders = buildCors(
  new Request('https://studio.test', { headers: { Origin: 'https://frontend.test' } }),
  { ALLOWED_ORIGINS: 'https://frontend.test' },
);
assert.match(corsHeaders['Access-Control-Allow-Headers'], /X-AICS-Client-ID/);

console.log('Browser-keyed AI rate-limit contract tests passed.');
