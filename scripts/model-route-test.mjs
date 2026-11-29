import assert from 'node:assert/strict';
import { handleModelRoutes } from '../worker/src/routes/models.routes.js';
import { canonicalJson, sha256Hex } from '../worker/src/models/contracts/model.v1.js';

const deps = {
  bearer: () => 'test-token',
  verifyTokenSafe: async () => ({ sub: 'user-1' }),
  json: (body, status) => ({ body, status }),
};

const failures = [];
async function check(name, fn) {
  try { await fn(); console.log('  ✔ ' + name); }
  catch (error) { failures.push(name + ': ' + error.message); console.log('  ✘ ' + name); }
}

async function main() {
  await check('unauthenticated request is rejected', async () => {
    const response = await handleModelRoutes(new Request('https://app.local/api/models/registry'), {}, {}, {
      ...deps, bearer: () => null,
    });
    assert.equal(response.status, 401);
  });

  await check('registry exposes seven studios', async () => {
    const response = await handleModelRoutes(new Request('https://app.local/api/models/registry'), {}, {}, deps);
    assert.equal(response.status, 200);
    assert.equal(response.body.studios.length, 7);
  });

  await check('registry filters by studio', async () => {
    const response = await handleModelRoutes(new Request('https://app.local/api/models/registry?studio=story'), {}, {}, deps);
    assert.equal(response.status, 200);
    assert.equal(response.body.studioId, 'story');
    assert.equal(response.body.models.length, 3);
  });

  await check('unknown studio returns 400', async () => {
    const response = await handleModelRoutes(new Request('https://app.local/api/models/registry?studio=music'), {}, {}, deps);
    assert.equal(response.status, 400);
    assert.equal(response.body.error, 'unknown_studio');
  });

  await check('valid handoff returns ok', async () => {
    const payload = { script: 'story text' };
    const hash = await sha256Hex(canonicalJson(payload));
    const request = new Request('https://app.local/api/models/handoff/validate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        studioId: 'story', fromModel: 'M1', toModel: 'M2',
        artifact: { version: 1, contentHash: hash, payload },
        upstream: { artifactId: 'a1', version: 1, contentHash: 'b'.repeat(64) },
      }),
    });
    const response = await handleModelRoutes(request, {}, {}, deps);
    assert.equal(response.status, 200);
    assert.equal(response.body.ok, true);
    assert.equal(response.body.contentHash, hash);
  });

  await check('main input on M2 is rejected', async () => {
    const payload = { script: 'story text' };
    const hash = await sha256Hex(canonicalJson(payload));
    const request = new Request('https://app.local/api/models/handoff/validate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        studioId: 'story', fromModel: 'M1', toModel: 'M2',
        artifact: { version: 1, contentHash: hash, payload },
        upstream: { artifactId: 'a1', version: 1, contentHash: 'b'.repeat(64) },
        mainInput: { idea: 'new' },
      }),
    });
    const response = await handleModelRoutes(request, {}, {}, deps);
    assert.equal(response.status, 400);
    assert.ok(response.body.details.includes('main_input_not_allowed'));
  });

  await check('non-model paths fall through', async () => {
    const response = await handleModelRoutes(new Request('https://app.local/api/ai-models'), {}, {}, deps);
    assert.equal(response, null);
  });

  if (failures.length) {
    console.error('\nFAILED:\n' + failures.join('\n'));
    process.exit(1);
  }
  console.log('\nRESULT: model routes passed');
}

main();
