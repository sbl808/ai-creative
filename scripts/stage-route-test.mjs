// T4 — /app/<studio>/(m1|m2|m3) route and gate (no wrangler needed).
// Authenticated 200 checks are covered manually in T9 (wrangler dev); here we
// assert route resolution: stage paths reach the stage gate, unknown stages
// still fall through to the Studio 404, and disabled stages are not served.
import assert from 'node:assert/strict';
import app from '../worker/src/index.js';
import { getWorkspacePage, resolveLegacyWorkspaceArea } from '../worker/src/frontend/studioPages.js';

const failures = [];
async function check(name, fn) {
  try { await fn(); console.log('  ✔ ' + name); }
  catch (error) { failures.push(name + ': ' + error.message); console.log('  ✘ ' + name); }
}

async function get(path) {
  return app.fetch(new Request('https://app.local' + path, { method: 'GET' }), {}, {});
}

async function main() {
  await check('legacy M1/M2/M3 routes map into Workspace areas', () => {
    assert.equal(resolveLegacyWorkspaceArea('m1'), 'm1');
    assert.equal(resolveLegacyWorkspaceArea('m2'), 'm2');
    assert.equal(resolveLegacyWorkspaceArea('m3'), 'plan');
    assert.equal(resolveLegacyWorkspaceArea('m9'), null);
  });
  await check('Workspace M1 and M2 share the canonical workspace route', async () => {
    const m1 = await getWorkspacePage('story', 'm1');
    const m2 = await getWorkspacePage('story', 'm2');
    assert.match(m1, /data-stage="M1"/);
    assert.match(m2, /data-stage="M2"/);
    assert.match(m1, /workspace\?area=m2/);
    assert.match(m2, /workspace\?area=plan/);
  });
  await check('Independent Plan Area uses the fixed Studio Plan Type', async () => {
    const plan = await getWorkspacePage('story', 'plan');
    assert.match(plan, /Independent Plan Area/);
    assert.match(plan, /Video Plan/);
    assert.match(plan, /workspace\?area=m2/);
  });
  await check('stage path is recognised and session-guarded', async () => {
    const response = await get('/app/story/m1');
    assert.equal(response.status, 302);
    assert.match(response.headers.get('Location') || '', /\/login$/);
  });

  await check('Workspace route is session-guarded', async () => {
    const response = await get('/app/story/workspace?area=m1');
    assert.equal(response.status, 302);
    assert.match(response.headers.get('Location') || '', /\/login$/);
  });

  await check('stage path works with a trailing slash', async () => {
    const response = await get('/app/story/m3/');
    assert.equal(response.status, 302);
  });

  await check('unknown stage falls through to STUDIO_NOT_FOUND', async () => {
    const response = await get('/app/story/m9');
    assert.equal(response.status, 404);
    assert.equal(await response.text(), 'STUDIO_NOT_FOUND');
  });

  await check('unknown studio stage path is 404, not a crash', async () => {
    const response = await get('/app/nope/m1');
    assert.equal(response.status, 404);
  });

  await check('disabled stage is never served', async () => {
    const response = await get('/app/subtitle/m1');
    assert.equal(response.status, 404);
    assert.equal(await response.text(), 'STUDIO_NOT_FOUND');
  });

  await check('legacy studio route is untouched', async () => {
    const response = await get('/app/story');
    assert.equal(response.status, 302);
  });

  await check('unrelated /app route still resolves', async () => {
    const response = await get('/app/settings');
    assert.equal(response.status, 302);
  });

  if (failures.length) {
    console.error('\n' + failures.length + ' failure(s):');
    for (const failure of failures) console.error(' - ' + failure);
    process.exit(1);
  }
  console.log('\nstage-route-test: all checks passed');
}

main();
