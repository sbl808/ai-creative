// T8 — POST /api/production-plans/run contract (auth, plan whitelist, H6).
import assert from 'node:assert/strict';
import { handleProductionPlanRoutes } from '../worker/src/routes/productionPlans.routes.js';

const failures = [];
async function check(name, fn) {
  try { await fn(); console.log('  ✔ ' + name); }
  catch (error) { failures.push(name + ': ' + error.message); console.log('  ✘ ' + name); }
}

const deps = {
  bearer: () => 'test-token',
  verifyTokenSafe: async () => ({ sub: 'user-1' }),
  json: (body, status) => ({ body, status }),
};

async function post(path, body, overrides = {}) {
  const request = new Request('https://app.local' + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  return handleProductionPlanRoutes(request, {}, {}, { ...deps, ...overrides });
}

async function main() {
  await check('unrelated path is not handled', async () => {
    const request = new Request('https://app.local/api/other', { method: 'POST' });
    assert.equal(await handleProductionPlanRoutes(request, {}, {}, deps), null);
  });

  await check('unauthenticated request is rejected', async () => {
    const response = await post('/api/production-plans/run', { planId: 'image', studioId: 'story' }, { bearer: () => null });
    assert.equal(response.status, 401);
    assert.equal(response.body.error, 'unauthorized');
  });

  await check('invalid token is rejected', async () => {
    const response = await post('/api/production-plans/run', { planId: 'image', studioId: 'story' }, { verifyTokenSafe: async () => null });
    assert.equal(response.status, 401);
    assert.equal(response.body.error, 'invalid_token');
  });

  await check('GET is not allowed', async () => {
    const request = new Request('https://app.local/api/production-plans/run', { method: 'GET' });
    const response = await handleProductionPlanRoutes(request, {}, {}, deps);
    assert.equal(response.status, 405);
  });

  await check('unknown plan is rejected', async () => {
    const response = await post('/api/production-plans/run', { planId: 'video', studioId: 'story' });
    assert.equal(response.status, 400);
    assert.equal(response.body.error, 'unsupported_plan');
  });

  await check('studio that cannot use the plan is rejected', async () => {
    const response = await post('/api/production-plans/run', { planId: 'image', studioId: 'voice', prompt: 'x' });
    assert.equal(response.status, 400);
    assert.equal(response.body.error, 'invalid_plan');
    assert.deepEqual(response.body.details, ['unsupported_studio_for_plan']);
  });

  await check('image plan needs a prompt', async () => {
    const response = await post('/api/production-plans/run', { planId: 'image', studioId: 'story' });
    assert.equal(response.status, 400);
    assert.deepEqual(response.body.details, ['prompt_required']);
  });

  await check('subtitle plan needs audio', async () => {
    const response = await post('/api/production-plans/run', { planId: 'subtitle', studioId: 'story', prompt: 'bilingual' });
    assert.equal(response.status, 400);
    assert.deepEqual(response.body.details, ['audio_required']);
  });

  if (failures.length) {
    console.error('\n' + failures.length + ' failure(s):');
    for (const failure of failures) console.error(' - ' + failure);
    process.exit(1);
  }
  console.log('\nproduction-plan-route-test: all checks passed');
}

main();
