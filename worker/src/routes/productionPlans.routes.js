// Production plan HTTP entry (Phase B T8).
// POST /api/production-plans/run — one shared plan (image / voice / subtitle).
// H6: the request passes through memory only. Nothing is persisted server-side
// and no user content is logged; the client stores the result in IndexedDB.
import { runProductionPlan, PLAN_IDS } from '../production-plans/plans.js';

export async function handleProductionPlanRoutes(request, env, cors, deps) {
  const path = new URL(request.url).pathname;
  if (path !== '/api/production-plans/run') return null;
  const { bearer, verifyTokenSafe, json } = deps;

  if (request.method !== 'POST') return json({ error: 'method_not_allowed' }, 405, cors);
  const token = bearer(request);
  if (!token) return json({ error: 'unauthorized' }, 401, cors);
  const payload = await verifyTokenSafe(env, token);
  if (!payload) return json({ error: 'invalid_token' }, 401, cors);

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return json({ ok: false, error: 'invalid_plan', details: ['body_must_be_object'] }, 400, cors);
  }

  const planId = String(body.planId || '');
  if (!PLAN_IDS.includes(planId)) {
    return json({ ok: false, error: 'unsupported_plan', details: ['unknown_plan'] }, 400, cors);
  }

  const result = await runProductionPlan(planId, env, {
    studioId: body.studioId,
    config: body.config,
    prompt: body.prompt,
    text: body.text,
    audioBase64: body.audioBase64,
    apiKey: body.apiKey,
    model: body.model,
    plan: body.plan,
  });

  if (!result.ok) {
    return json({ ok: false, error: result.code, details: result.details || [] }, 400, cors);
  }
  return json({
    ok: true,
    planId: result.planId,
    config: result.config,
    planContractVersion: result.planContractVersion,
    result: result.result,
  }, 200, cors);
}
