// Phase 3/4 routes: model contract discovery + stateless handoff validation.
// No artifact content is written to D1, KV, R2, Durable Objects or logs.
import { describeModelContract } from '../models/registry.js';
import { validateHandoff } from '../models/handoff.js';
import { publicError } from '../core/errors/taxonomy.js';

export async function handleModelRoutes(request, env, cors, deps) {
  const path = new URL(request.url).pathname;
  const { bearer, verifyTokenSafe, json } = deps;
  if (!path.startsWith('/api/models/')) return null;

  const token = bearer(request);
  if (!token) return json({ error: 'unauthorized' }, 401, cors);
  const payload = await verifyTokenSafe(env, token);
  if (!payload) return json({ error: 'invalid_token' }, 401, cors);

  if (path === '/api/models/registry' && request.method === 'GET') {
    const studioId = new URL(request.url).searchParams.get('studio') || '';
    const contract = describeModelContract();
    if (studioId) {
      const studio = contract.studios.find((item) => item.studioId === studioId);
      if (!studio) return json({ ok: false, error: 'unknown_studio' }, 400, cors);
      return json({ ok: true, contractVersion: contract.contractVersion, stages: contract.stages, ...studio }, 200, cors);
    }
    return json({ ok: true, ...contract }, 200, cors);
  }

  if (path === '/api/models/handoff/validate' && request.method === 'POST') {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return json({ ok: false, error: 'invalid_handoff', details: ['body_must_be_object'] }, 400, cors);
    }
    const result = await validateHandoff(body);
    if (result.ok) return json({ ok: true, contentHash: result.contentHash }, 200, cors);
    const mapped = publicError(result.code);
    return json({ ok: false, error: result.code, details: result.details || [], retryable: mapped.retryable }, 400, cors);
  }

  return json({ error: 'not_found' }, 404, cors);
}
