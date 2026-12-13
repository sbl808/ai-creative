import assert from 'node:assert/strict';
import { adminApi } from '../worker/src/admin/api.js';

const verifyToken = async (_env, token) => token === 'valid'
  ? { email: 'admin@example.com' }
  : null;
const env = { ADMIN_EMAIL: 'admin@example.com' };

async function call(path, { method = 'POST', auth = 'cookie', origin } = {}) {
  const headers = {};
  if (auth === 'cookie') headers.Cookie = 'aics_token=valid';
  if (auth === 'bearer') headers.Authorization = 'Bearer valid';
  if (origin !== undefined) headers.Origin = origin;
  const request = new Request('https://studio.example' + path, { method, headers });
  return adminApi(request, path, env, verifyToken);
}

for (const path of [
  '/api/cms',
  '/api/brain',
  '/api/admin/plans',
  '/api/admin/plan-contacts',
  '/api/admin/settings/initialize',
  '/api/admin/features/test-feature',
  '/api/admin/studios/story',
  '/api/admin/models',
  '/api/admin/users/123',
  '/api/admin/tasks',
]) {
  const response = await call(path, { origin: undefined });
  assert.equal(response.status, 403, 'cookie mutation without Origin rejected: ' + path);
  assert.equal((await response.json()).error, 'csrf_origin_check_failed');
}

const wrongOrigin = await call('/api/cms', { origin: 'https://evil.example' });
assert.equal(wrongOrigin.status, 403, 'wrong Origin rejected');

const sameOrigin = await call('/api/cms', { origin: 'https://studio.example' });
assert.equal(sameOrigin.status, 400, 'same-origin request passes CSRF and reaches route validation');
assert.equal((await sameOrigin.json()).error, 'missing_fields');

const bearerWithoutOrigin = await call('/api/cms', { auth: 'bearer' });
assert.equal(bearerWithoutOrigin.status, 400, 'Bearer auth is not blocked by cookie CSRF check');

const safeGet = await call('/api/admin/logs', { method: 'GET', origin: undefined });
assert.equal(safeGet.status, 200, 'safe GET does not require Origin');

console.log('Admin CSRF boundary contract: PASS');
