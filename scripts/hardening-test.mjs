import assert from 'node:assert/strict';
import { deriveRateLimitKey, checkSameOrigin } from '../worker/src/middleware/hardening.js';
import { runWithTimeout } from '../worker/src/core/ai/timeout.js';
import { publicError, ERROR_CODES, RETRYABLE_CODES } from '../worker/src/core/errors/taxonomy.js';

const failures = [];
function check(name, fn) {
  return Promise.resolve().then(fn).then(() => console.log('  ✔ ' + name))
    .catch((error) => { failures.push(name + ': ' + error.message); console.log('  ✘ ' + name); });
}

async function main() {
  await check('rate key is deterministic for identical signed inputs', async () => {
    const env = { SESSION_SIGNING_KEY: 'test-secret' };
    const a = await deriveRateLimitKey(env, { clientId: 'c1', sub: 'u1', ip: '1.1.1.1' });
    const b = await deriveRateLimitKey(env, { clientId: 'c1', sub: 'u1', ip: '1.1.1.1' });
    assert.equal(a, b);
    assert.match(a, /^rl_[0-9a-f]{32}$/);
  });

  await check('rate key changes when IP changes', async () => {
    const env = { SESSION_SIGNING_KEY: 'test-secret' };
    const a = await deriveRateLimitKey(env, { clientId: 'c1', sub: 'u1', ip: '1.1.1.1' });
    const b = await deriveRateLimitKey(env, { clientId: 'c1', sub: 'u1', ip: '2.2.2.2' });
    assert.notEqual(a, b);
  });

  await check('rate key changes when user or browser changes', async () => {
    const env = { SESSION_SIGNING_KEY: 'test-secret' };
    const a = await deriveRateLimitKey(env, { clientId: 'c1', sub: 'u1', ip: '1.1.1.1' });
    const b = await deriveRateLimitKey(env, { clientId: 'c1', sub: 'u2', ip: '1.1.1.1' });
    const c = await deriveRateLimitKey(env, { clientId: 'c2', sub: 'u1', ip: '1.1.1.1' });
    assert.notEqual(a, b);
    assert.notEqual(a, c);
  });

  await check('rate key refuses missing signing secret', async () => {
    await assert.rejects(
      deriveRateLimitKey({}, { clientId: 'c1', sub: 'u1', ip: '1.1.1.1' }),
      /rate_limit_secret_missing/,
    );
  });

  await check('rate key refuses incomplete identity', async () => {
    await assert.rejects(
      deriveRateLimitKey({ SESSION_SIGNING_KEY: 'test-secret' }, { clientId: 'c1', sub: 'u1' }),
      /rate_limit_identity_missing/,
    );
  });

  await check('same-origin POST passes', () => {
    const request = new Request('https://app.example.com/api/studio/story/generate', {
      method: 'POST',
      headers: { Origin: 'https://app.example.com' },
    });
    assert.equal(checkSameOrigin(request, { ALLOWED_ORIGINS: '' }), null);
  });

  await check('cross-site POST is rejected', () => {
    const request = new Request('https://app.example.com/api/studio/story/generate', {
      method: 'POST',
      headers: { Origin: 'https://evil.example', 'Sec-Fetch-Site': 'cross-site' },
    });
    assert.equal(checkSameOrigin(request, { ALLOWED_ORIGINS: '' }), 'csrf_cross_site');
  });

  await check('allowlisted origin passes', () => {
    const request = new Request('https://app.example.com/api/x', {
      method: 'POST',
      headers: { Origin: 'https://cdn.example.net' },
    });
    assert.equal(checkSameOrigin(request, { ALLOWED_ORIGINS: 'https://cdn.example.net' }), null);
  });

  await check('timeout rejects with stable code', async () => {
    const running = runWithTimeout(() => new Promise(() => {}), { milliseconds: 25, code: 'upstream_timeout' });
    await assert.rejects(running, (error) => error.code === 'upstream_timeout');
  });

  await check('timeout resolves fast work', async () => {
    const value = await runWithTimeout(async () => 'ok', { milliseconds: 1000 });
    assert.equal(value, 'ok');
  });

  await check('taxonomy exposes retryable codes', () => {
    assert.equal(publicError('rate_limited').status, 429);
    assert.equal(publicError('rate_limited').retryable, true);
    assert.equal(publicError('does_not_exist').error, 'error');
    assert.ok(RETRYABLE_CODES.includes('upstream_timeout'));
    assert.equal(Object.isFrozen(ERROR_CODES), true);
  });

  if (failures.length) {
    console.error('\nFAILED:\n' + failures.join('\n'));
    process.exit(1);
  }
  console.log('\nRESULT: hardening contract passed');
}

main();
