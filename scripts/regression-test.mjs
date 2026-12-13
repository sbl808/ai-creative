#!/usr/bin/env node
/**
 * AI Creative Studio V2 — Route-level regression test (rule 12)
 * --------------------------------------------------------------
 * Imports the real worker (worker/src/index.js) and exercises page + auth +
 * basic API routes with a mocked D1 environment. No external network calls
 * are made (AI endpoints are not invoked).
 *
 * Run: node --experimental-default-type=module scripts/regression-test.mjs
 */
import { signToken } from '../worker/src/core/auth.js';
import { readFile } from 'node:fs/promises';
import { checkFeature } from '../worker/src/core/featureSettings.js';
import { listEnabledModels, resolveModel, getAiModelById, resolveAiModel } from '../worker/src/core/aiModels.js';
import { isStudioEnabled } from '../worker/src/core/studioSettings.js';
import { BRAIN_LAYER_ORDER, buildBrainPrompt } from '../worker/src/core/cmsBrain.js';
import { STUDIO_REGISTRY } from '../worker/src/config/studios.js';
import { FEATURE_REGISTRY } from '../worker/src/config/features.js';
import { validateContactUrl, normalizePlanInput } from '../worker/src/core/planCatalog.js';
import { appendOAuthProfileName } from '../worker/src/routes/auth.routes.js';
import { isAiGenerationRoute } from '../worker/src/middleware/requestGuards.js';

// Node-only HTMLRewriter shim for route regression tests.
// Production requests use Cloudflare Worker's native HTMLRewriter implementation.
if (typeof globalThis.HTMLRewriter === 'undefined') {
  globalThis.HTMLRewriter = class TestHTMLRewriter {
    constructor() { this.rules = []; }
    on(selector, handler) {
      this.rules.push({ selector, handler });
      return this;
    }
    transform(response) {
      const rules = this.rules;
      const body = new ReadableStream({
        async start(controller) {
          try {
            let html = await response.text();
            for (const rule of rules) {
              const tag = rule.selector;
              const pattern = new RegExp('<' + tag + '\\b([^>]*)>', 'gi');
              html = html.replace(pattern, (match, attributes) => {
                const element = {
                  attributes,
                  setAttribute(name, value) {
                    if (!this.attributes.includes(name + '=')) {
                      this.attributes += ' ' + name + '="' + value + '"';
                    }
                  },
                };
                rule.handler.element(element);
                return '<' + tag + element.attributes + '>';
              });
            }
            controller.enqueue(new TextEncoder().encode(html));
            controller.close();
          } catch (error) {
            controller.error(error);
          }
        },
      });
      return new Response(body, {
        status: response.status,
        statusText: response.statusText,
        headers: response.headers,
      });
    }
  };
}

const worker = (await import('../worker/src/index.js?r=' + Date.now())).default;

// ---------------------------------------------------------------- mock env
class MockD1 {
  constructor(rows = {}) {
    this.rows = { ...rows, users: rows.users || {} };
    this.aiModels = rows.aiModels || [
      { id: 'gemini-3.5-flash-lite', name: 'သာမန်', category: 'text', enabled: 1, is_default: 1, plan_access: 'FREE', provider: 'gemini', capabilities_json: '["text-generation","text-revision","multimodal-input"]', supported_tasks_json: '["story.text","content.text","short.text","image.text","shop.text"]', status: 'active' },
      { id: 'gemini-3.1-flash-lite-image', name: 'သာမန်', category: 'image', enabled: 1, is_default: 1, plan_access: 'FREE', provider: 'gemini', capabilities_json: '["image-generation"]', supported_tasks_json: '["story.image","content.image","short.image","image.image","shop.image"]', status: 'active' },
      { id: 'gemini-2.5-flash-preview-tts', name: 'သာမန်', category: 'voice', enabled: 1, is_default: 1, plan_access: 'FREE', provider: 'gemini', capabilities_json: '["text-to-speech"]', supported_tasks_json: '["content.voice","voice.voice"]', status: 'active' },
      { id: 'gemini-3.5-transcribe', name: 'သာမန်', category: 'transcribe', enabled: 1, is_default: 1, plan_access: 'FREE', provider: 'gemini', capabilities_json: '["audio-transcription","subtitle-generation","text-translation"]', supported_tasks_json: '["content.transcribe","voice.transcribe","subtitle.transcribe"]', status: 'active' },
    ];
    this.cmsPrompts = rows.cmsPrompts || [];
    this.featureSettings = new Map(); this.studioSettings = new Map();
    this.planCatalog = new Map((rows.planCatalog || [
      { plan_key: 'FREE', name: 'Free', icon: 'sparkles', description: '', price_amount: null, price_currency: null, billing_period: '', features_json: '[]', enabled: 1, sort_order: 0 },
      { plan_key: 'PRO', name: 'Pro', icon: 'crown', description: '', price_amount: null, price_currency: null, billing_period: '', features_json: '[]', enabled: 1, sort_order: 1 },
    ]).map(row => [row.plan_key, { ...row }]));
    this.planContacts = new Map([['facebook_messenger_url', ''], ['telegram_url', '']]);
  }
  prepare(sql) {
    const self = this;
    return {
      bind(...args) { this._args = args; return this; },
      async first() {
        if (/SELECT COUNT\(\*\) AS count FROM users WHERE plan=\?/.test(sql)) {
          const plan = String(this._args[0]);
          return { count: Object.values(self.rows.users || {}).filter(row => String(row.plan || '') === plan).length };
        }
        if (sql.startsWith('SELECT plan, expiry FROM users WHERE id = ?')) {
          const id = this._args && this._args[0];
          return (self.rows.users || {})[id] || null;
        }
        if (sql.startsWith('SELECT enabled, access, limit_value FROM feature_settings WHERE feature_id=?')) {
          return self.featureSettings.get(String(this._args && this._args[0])) || null;
        }
        return null;
      },
      async all() {
        if (/FROM ai_models/.test(sql)) return { results: self.aiModels.map(row => ({ ...row })) };
        if (/FROM cms_prompts/.test(sql)) {
          const [studio, plan, type] = this._args || [];
          const results = self.cmsPrompts.filter(row =>
            String(row.studio || '').toLowerCase() === String(studio || '').toLowerCase() &&
            String(row.plan || '').toLowerCase() === String(plan || '').toLowerCase() &&
            String(row.type || '') === String(type || '')
          );
          return { results: results.map(row => ({ ...row })) };
        }
        if (/FROM plan_catalog/.test(sql)) {
          let items = [...self.planCatalog.values()];
          if (/WHERE enabled=1/.test(sql)) items = items.filter(row => Number(row.enabled) === 1);
          items.sort((a,b) => Number(a.sort_order || 0) - Number(b.sort_order || 0) || String(a.plan_key).localeCompare(String(b.plan_key)));
          return { results: items.map(row => ({ ...row })) };
        }
        if (/FROM plan_contact_settings/.test(sql)) return { results: [...self.planContacts.entries()].map(([setting_key,setting_value]) => ({ setting_key, setting_value })) };
        if (/FROM studio_settings/.test(sql)) return { results: [...self.studioSettings.entries()].map(([studio_id, enabled]) => ({ studio_id, enabled })) };
        if (/FROM feature_settings/.test(sql)) return { results: [...self.featureSettings.entries()].map(([feature_id, row]) => ({ feature_id, ...row })) };
        if (/FROM users/.test(sql)) return { results: Object.values(self.rows.users || {}) };
        if (/FROM projects/.test(sql)) return { results: [] };
        return { results: [] };
      },
      async run() {
        let changes = 0;
        if (/INSERT INTO plan_catalog/.test(sql)) {
          const [plan_key,name,icon,description,price_amount,price_currency,billing_period,features_json,enabled,sort_order] = this._args;
          if (self.planCatalog.has(String(plan_key))) throw new Error('UNIQUE constraint failed: plan_catalog.plan_key');
          self.planCatalog.set(String(plan_key), { plan_key,name,icon,description,price_amount,price_currency,billing_period,features_json,enabled,sort_order });
          changes = 1;
        }
        if (/UPDATE plan_catalog SET/.test(sql)) {
          const [name,icon,description,price_amount,price_currency,billing_period,features_json,enabled,sort_order,plan_key] = this._args;
          if (self.planCatalog.has(String(plan_key))) {
            self.planCatalog.set(String(plan_key), { ...self.planCatalog.get(String(plan_key)), name,icon,description,price_amount,price_currency,billing_period,features_json,enabled,sort_order });
            changes = 1;
          }
        }
        if (/DELETE FROM plan_catalog WHERE plan_key=\?/.test(sql)) changes = self.planCatalog.delete(String(this._args[0])) ? 1 : 0;
        if (/INSERT INTO plan_contact_settings/.test(sql)) {
          self.planContacts.set(String(this._args[0]), String(this._args[1] || ''));
          changes = 1;
        }
        if (/INSERT OR IGNORE INTO studio_settings/.test(sql)) {
          const id = String(this._args[0]);
          if (!self.studioSettings.has(id)) { self.studioSettings.set(id, Number(this._args[1])); changes = 1; }
        }
        if (/INSERT OR IGNORE INTO feature_settings/.test(sql)) {
          const id = String(this._args[0]);
          if (!self.featureSettings.has(id)) { self.featureSettings.set(id, { enabled: 1, access: String(this._args[1]), limit_value: 0 }); changes = 1; }
        }
        return { success: true, meta: { changes } };
      },
    };
  }
}

function createMockRateLimiter(limit = 3) {
  const attempts = new Map();
  return {
    async limit({ key }) {
      const count = (attempts.get(String(key)) || 0) + 1;
      attempts.set(String(key), count);
      return { success: count <= limit };
    },
  };
}

const env = {
  AI_GENERATION_RATE_LIMITER: createMockRateLimiter(1000),
  AI_CONNECTION_TEST_RATE_LIMITER: createMockRateLimiter(1000),
  SESSION_SIGNING_KEY: 'regression-test-secret-key',
  GOOGLE_OAUTH_CLIENT_ID: 'test-client',
  GOOGLE_OAUTH_CLIENT_SECRET: 'test-secret',
  ALLOWED_ORIGINS: 'https://test.local',
  ADMIN_EMAIL: 'a@b.com',
  DB: new MockD1({}),
};

// ---------------------------------------------------------------- helpers
let passed = 0;
let failed = 0;
const failures = [];

async function check(name, fn) {
  try {
    const result = await fn();
    if (result.ok) { passed++; console.log('  ✔ ' + name); }
    else { failed++; failures.push({ name, msg: result.msg }); console.log('  ✘ ' + name + ' — ' + result.msg); }
  } catch (e) {
    failed++; failures.push({ name, msg: 'THREW: ' + e.message }); console.log('  ✘ ' + name + ' — THREW: ' + e.message);
  }
}

const TEST_BROWSER_CLIENT_ID = '123e4567-e89b-42d3-a456-426614174000';
const get = (path, headers = {}) => worker.fetch(new Request('https://test.local' + path, { method: 'GET', headers }), env, {});

const withToken = async (extra = {}) => {
  const t = await signToken(env, { sub: 'user-1', email: 'a@b.com', name: 'Test' });
  return {
    Authorization: 'Bearer ' + t,
    Cookie: 'aics_token=' + encodeURIComponent(t),
    'X-AICS-Client-ID': TEST_BROWSER_CLIENT_ID,
    'CF-Connecting-IP': '203.0.113.10',
    ...extra,
  };
};

// ---------------------------------------------------------------- tests
console.log('— AI model task compatibility —');
await check('Model dropdown filters by Studio task and category', async () => {
  const story = await listEnabledModels(env, 'text', 'FREE', 'story.text');
  const voice = await listEnabledModels(env, 'voice', 'FREE', 'voice.voice');
  const incompatible = await listEnabledModels(env, 'voice', 'FREE', 'story.text');
  return {
    ok: story.length > 0 && story.every(m => m.category === 'text' && m.supported_tasks.includes('story.text')) &&
      voice.length > 0 && voice.every(m => m.supported_tasks.includes('voice.voice')) && incompatible.length === 0,
    msg: `story=${story.length} voice=${voice.length} incompatible=${incompatible.length}`,
  };
});
await check('Resolver rejects task-incompatible user choices and defaults', async () => {
  const valid = await resolveModel(env, 'text', 'FREE', 'gemini-3.5-flash-lite', 'story.text');
  const invalid = await resolveModel(env, 'voice', 'FREE', 'gemini-2.5-flash-preview-tts', 'story.text');
  return { ok: valid === 'gemini-3.5-flash-lite' && invalid === '', msg: `valid=${valid} invalid=${invalid}` };
});
await check('AI model metadata resolver exposes provider and enforces active task support', async () => {
  const model = await getAiModelById(env, 'gemini-3.5-flash-lite');
  const compatible = await resolveAiModel(env, 'gemini-3.5-flash-lite', 'story.text');
  const incompatible = await resolveAiModel(env, 'gemini-3.5-flash-lite', 'voice.voice');
  return {
    ok: model?.provider === 'gemini' && compatible?.id === model.id && incompatible === null,
    msg: 'provider=' + model?.provider + ' compatible=' + !!compatible + ' incompatible=' + !!incompatible,
  };
});


await check('AI model API applies Studio task filtering', async () => {
  const compatible = await get('/api/ai-models?category=text&task=story.text', await withToken());
  const incompatible = await get('/api/ai-models?category=voice&task=story.text', await withToken());
  const subtitleCompatible = await get('/api/ai-models?category=transcribe&task=subtitle.transcribe', await withToken());
  const voiceCompatible = await get('/api/ai-models?category=transcribe&task=voice.transcribe', await withToken());
  const subtitleIncompatible = await get('/api/ai-models?category=transcribe&task=voice.voice', await withToken());
  const good = await compatible.json();
  const bad = await incompatible.json();
  const subtitleGood = await subtitleCompatible.json();
  const voiceGood = await voiceCompatible.json();
  const subtitleBad = await subtitleIncompatible.json();
  return {
    ok: compatible.status === 200 && incompatible.status === 200 &&
      good.items.length > 0 && good.items.every(m => m.category === 'text') &&
      bad.items.length === 0 &&
      subtitleCompatible.status === 200 && voiceCompatible.status === 200 &&
      subtitleIncompatible.status === 200 &&
      subtitleGood.items.length > 0 && subtitleGood.items.every(m => m.category === 'transcribe') &&
      voiceGood.items.length > 0 && voiceGood.items.every(m => m.category === 'transcribe') &&
      subtitleBad.items.length === 0,
    msg: `compatible=${good.items.length} incompatible=${bad.items.length} subtitleCompatible=${subtitleGood.items.length} voiceCompatible=${voiceGood.items.length} subtitleWrongTask=${subtitleBad.items.length}`,
  };
});

console.log('— Plan Catalog validation —');
await check('Plan Catalog keeps display data separate from permissions', async () => {
  const p = normalizePlanInput({ plan_key: 'PRO', name: 'PRO', features: ['More tools'] }, null);
  return { ok: p.plan_key === 'PRO' && p.enabled === 1 && JSON.parse(p.features_json)[0] === 'More tools', msg: JSON.stringify(p) };
});
await check('Plan Catalog rejects malformed feature JSON', async () => {
  try { normalizePlanInput({ plan_key: 'TEAM', name: 'Team', features: '{bad' }, null); return { ok: false, msg: 'accepted malformed JSON' }; }
  catch (e) { return { ok: e.message === 'invalid_features', msg: e.message }; }
});
await check('Contact URL requires HTTPS', async () => {
  try { validateContactUrl('telegram_url', 'http://t.me/support'); return { ok: false, msg: 'accepted HTTP' }; }
  catch (e) { return { ok: e.message === 'invalid_contact_url', msg: e.message }; }
});
await check('Contact URL rejects lookalike Telegram host', async () => {
  try { validateContactUrl('telegram_url', 'https://t.me.example.test/support'); return { ok: false, msg: 'accepted lookalike host' }; }
  catch (e) { return { ok: e.message === 'invalid_contact_url', msg: e.message }; }
});
await check('Contact URL accepts valid Messenger and Telegram destinations', async () => {
  const fb = validateContactUrl('facebook_messenger_url', 'https://m.me/aics_support');
  const tg = validateContactUrl('telegram_url', 'https://t.me/aics_support');
  return { ok: fb === 'https://m.me/aics_support' && tg === 'https://t.me/aics_support', msg: fb + ' / ' + tg };
});

console.log('— Page routes (no session) —');
await check('GET / → 200 API home', async () => {
  const r = await get('/');
  return { ok: r.status === 200 && (await r.text()).includes('API is running'), msg: `status=${r.status}` };
});
await check('GET /login → 200 login page', async () => {
  const r = await get('/login');
  return { ok: r.status === 200, msg: `status=${r.status}` };
});
await check('GET /app → 302 to /login (no session)', async () => {
  const r = await get('/app');
  return { ok: r.status === 302 && r.headers.get('Location').endsWith('/login'), msg: `status=${r.status} loc=${r.headers.get('Location')}` };
});
await check('GET /app/story → 302 to /login (no session)', async () => {
  const r = await get('/app/story');
  return { ok: r.status === 302 && r.headers.get('Location').endsWith('/login'), msg: `status=${r.status}` };
});

console.log('— Studio pages (with session) —');
for (const slug of ['story', 'content', 'short', 'image', 'voice', 'shop']) {
  await check(`GET /app/${slug} → 200 (lazy-loaded page)`, async () => {
    const r = await get('/app/' + slug, await withToken());
    const html = await r.text();
    return {
      ok: r.status === 200 && html.includes('<html') && /<script\b/i.test(html),
      msg: `status=${r.status} len=${html.length}`,
    };
  });
}
await check('GET /app/bogus → 404 STUDIO_NOT_FOUND (unknown studio)', async () => {
  const r = await get('/app/bogus', await withToken());
  const body = await r.text();
  return { ok: r.status === 404 && body === 'STUDIO_NOT_FOUND', msg: `status=${r.status} body=${JSON.stringify(body)}` };
});

console.log('— Phase 1 loader error contract —');
// Known studio whose module fails to load must be 500 STUDIO_PAGE_LOAD_FAILED,
// NEVER 404. We mutate the shared loader map (same module instance index.js
// uses — imported WITHOUT a cache-buster) and restore it afterwards.
{
  const studioPages = await import('../worker/src/frontend/studioPages.js');
  const original = studioPages.STUDIO_LOADERS.story;
  studioPages.STUDIO_LOADERS.story = async () => { throw new Error('simulated module import failure'); };
  await check('GET /app/story (module load fails) → 500 STUDIO_PAGE_LOAD_FAILED', async () => {
    const r = await get('/app/story', await withToken());
    const body = await r.text();
    return { ok: r.status === 500 && body === 'STUDIO_PAGE_LOAD_FAILED', msg: `status=${r.status} body=${JSON.stringify(body)}` };
  });
  studioPages.STUDIO_LOADERS.story = original;
}
await check('GET /app/story after loader restore → 200 (no regression)', async () => {
  const r = await get('/app/story', await withToken());
  return { ok: r.status === 200, msg: `status=${r.status}` };
});

console.log('— Plan Catalog public API —');
await check('GET /api/plans → public read-only catalog without auth', async () => {
  const r = await get('/api/plans');
  const d = await r.json();
  return { ok: r.status === 200 && d.ok === true && Array.isArray(d.items) && !!d.contacts, msg: 'status=' + r.status + ' ' + JSON.stringify(d).slice(0, 180) };
});
await check('GET /api/admin/plans remains admin-authenticated', async () => {
  const r = await get('/api/admin/plans');
  return { ok: r.status === 401, msg: 'status=' + r.status };
});

console.log('— Plan Catalog admin CRUD and contact security —');
await check('Unauthenticated admin plan create/update/delete and contact update are rejected', async () => {
  const cases = [
    ['/api/admin/plans','POST',{plan_key:'TEAM',name:'Team'}],
    ['/api/admin/plans/PRO','PUT',{name:'Changed'}],
    ['/api/admin/plans/TEAM','DELETE',undefined],
    ['/api/admin/plan-contacts','PUT',{facebook_messenger_url:'https://m.me/support',telegram_url:''}],
  ];
  const statuses = [];
  for (const [path,method,body] of cases) {
    const response = await worker.fetch(new Request('https://test.local' + path, {
      method,
      ...(body === undefined ? {} : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
    }), env, {});
    statuses.push(response.status);
  }
  return { ok: statuses.every(status => status === 401), msg: 'statuses=' + statuses.join(',') };
});
await check('Admin can create, update, list and archive a display-only plan', async () => {
  const db = new MockD1({});
  const testEnv = { ...env, DB: db };
  const headers = await withToken();
  const create = await worker.fetch(new Request('https://test.local/api/admin/plans', { method:'POST', headers:{...headers,'Content-Type':'application/json'}, body:JSON.stringify({plan_key:'TEAM',name:'Team',icon:'users',price_amount:12,price_currency:'USD',features:['Team tools']}) }), testEnv, {});
  const created = await create.json();
  const update = await worker.fetch(new Request('https://test.local/api/admin/plans/TEAM', { method:'PUT', headers:{...headers,'Content-Type':'application/json'}, body:JSON.stringify({name:'Team Plus',icon:'users',enabled:0,features:['Team tools','Priority support']}) }), testEnv, {});
  const updated = await update.json();
  const listed = await worker.fetch(new Request('https://test.local/api/admin/plans', { headers }), testEnv, {});
  const listBody = await listed.json();
  const row = db.planCatalog.get('TEAM');
  return { ok:create.status===200 && created.ok && update.status===200 && updated.ok && listed.status===200 && listBody.items.some(x=>x.plan_key==='TEAM' && x.enabled===false) && row.name==='Team Plus' && JSON.parse(row.features_json).length===2, msg:`create=${create.status} update=${update.status} list=${listed.status} row=${row && row.name} enabled=${row && row.enabled}` };
});
await check('Admin cannot delete FREE/PRO or a plan assigned to a user', async () => {
  const db = new MockD1({ users: { 'u1': { plan:'TEAM', expiry:null } } });
  db.planCatalog.set('TEAM',{plan_key:'TEAM',name:'Team',icon:'users',description:'',price_amount:null,price_currency:null,billing_period:'',features_json:'[]',enabled:1,sort_order:2});
  const testEnv = { ...env, DB: db };
  const headers = await withToken();
  const delFree = await worker.fetch(new Request('https://test.local/api/admin/plans/FREE',{method:'DELETE',headers}),testEnv,{});
  const delPro = await worker.fetch(new Request('https://test.local/api/admin/plans/PRO',{method:'DELETE',headers}),testEnv,{});
  const delAssigned = await worker.fetch(new Request('https://test.local/api/admin/plans/TEAM',{method:'DELETE',headers}),testEnv,{});
  return { ok:delFree.status===409 && delPro.status===409 && delAssigned.status===409 && db.planCatalog.has('FREE') && db.planCatalog.has('PRO') && db.planCatalog.has('TEAM'), msg:`FREE=${delFree.status} PRO=${delPro.status} assigned=${delAssigned.status}` };
});
await check('Admin contact update accepts allowed HTTPS destinations and rejects invalid hosts', async () => {
  const db = new MockD1({});
  const testEnv = { ...env, DB: db };
  const headers = await withToken();
  const good = await worker.fetch(new Request('https://test.local/api/admin/plan-contacts',{method:'PUT',headers:{...headers,'Content-Type':'application/json'},body:JSON.stringify({facebook_messenger_url:'https://m.me/aics_support',telegram_url:'https://t.me/aics_support'})}),testEnv,{});
  const bad = await worker.fetch(new Request('https://test.local/api/admin/plan-contacts',{method:'PUT',headers:{...headers,'Content-Type':'application/json'},body:JSON.stringify({facebook_messenger_url:'https://evil.example/aics',telegram_url:'https://t.me/aics_support'})}),testEnv,{});
  const got = await worker.fetch(new Request('https://test.local/api/admin/plan-contacts',{headers}),testEnv,{});
  const contacts = await got.json();
  return { ok:good.status===200 && bad.status===400 && got.status===200 && contacts.contacts.facebook_messenger_url==='https://m.me/aics_support' && contacts.contacts.telegram_url==='https://t.me/aics_support', msg:`good=${good.status} bad=${bad.status} read=${got.status} contacts=${JSON.stringify(contacts.contacts)}` };
});
await check('Public plan catalog excludes archived plans and exposes only validated contact URLs', async () => {
  const db = new MockD1({});
  db.planCatalog.set('HIDDEN',{plan_key:'HIDDEN',name:'Hidden',icon:'eye-off',description:'',price_amount:null,price_currency:null,billing_period:'',features_json:'[]',enabled:0,sort_order:3});
  db.planContacts.set('facebook_messenger_url','https://m.me/aics_support');
  db.planContacts.set('telegram_url','javascript:alert(1)');
  const r = await worker.fetch(new Request('https://test.local/api/plans'),{...env,DB:db},{});
  const body = await r.json();
  return { ok:r.status===200 && body.ok && body.items.every(item=>item.plan_key!=='HIDDEN') && body.contacts.facebook_messenger_url==='https://m.me/aics_support' && body.contacts.telegram_url==='', msg:`status=${r.status} plans=${body.items.map(x=>x.plan_key).join(',')} contacts=${JSON.stringify(body.contacts)}` };
});
await check('Plan Catalog metadata does not grant PRO-only Feature Gate access to FREE users', async () => {
  const db = new MockD1({ users: { 'user-1': { plan:'FREE', expiry:null } } });
  const result = await checkFeature({DB:db},'story.video_image','FREE','1');
  return { ok:result.ok===false && result.reason==='pro_only', msg:JSON.stringify(result) };
});

console.log('— Google OAuth browser-local profile name —');
await check('OAuth profile name is URL-encoded in the same-origin redirect fragment and existing fragment values are preserved', async () => {
  const redirect = appendOAuthProfileName('https://test.local/app?from=google#tab=home', 'Sai & Lin');
  const target = new URL(redirect);
  const params = new URLSearchParams(target.hash.replace(/^#/, ''));
  return {
    ok: target.origin === 'https://test.local' && target.pathname === '/app' &&
      target.searchParams.get('from') === 'google' && params.get('tab') === 'home' &&
      params.get('aics_profile_name') === 'Sai & Lin',
    msg: 'redirect=' + redirect,
  };
});
await check('OAuth profile name is bounded and empty names do not add a fragment parameter', async () => {
  const longName = appendOAuthProfileName('https://test.local/app', 'N'.repeat(80));
  const emptyName = appendOAuthProfileName('https://test.local/app#tab=home', '   ');
  const longParams = new URLSearchParams(new URL(longName).hash.replace(/^#/, ''));
  const emptyParams = new URLSearchParams(new URL(emptyName).hash.replace(/^#/, ''));
  return {
    ok: longParams.get('aics_profile_name') === 'N'.repeat(60) &&
      emptyParams.get('tab') === 'home' && !emptyParams.has('aics_profile_name'),
    msg: 'longNameLength=' + (longParams.get('aics_profile_name') || '').length + ' empty=' + emptyName,
  };
});
await check('Google profile name is consumed once, URL fragment is cleaned, and custom IndexedDB names are preserved', async () => {
  const sharedSource = await readFile(new URL('../worker/src/frontend/shared.js', import.meta.url), 'utf8');
  const settingsSource = await readFile(new URL('../worker/src/frontend/storage/repositories/user-settings.js', import.meta.url), 'utf8');
  return {
    ok: sharedSource.includes("params.has('aics_profile_name')") &&
      sharedSource.includes("params.delete('aics_profile_name')") &&
      sharedSource.includes("window.history.replaceState(window.history.state, '', nextUrl)") &&
      sharedSource.includes("AICS_OAUTH_PROFILE_NAME && !String(record && record.profile && record.profile.name") &&
      sharedSource.includes("window.AICS_USER_SETTINGS.save({ profile: { name: AICS_OAUTH_PROFILE_NAME } })") &&
      !sharedSource.includes("migrateLegacy") &&
      !settingsSource.includes("migrateLegacy") &&
      !settingsSource.includes("legacySettingsMigration") &&
      settingsSource.includes("profile: Object.assign({}, current && current.profile || {}, clean.profile)") &&
      settingsSource.includes("profile.name !== undefined") &&
      settingsSource.includes("profile.name = input.profile.name"),
    msg: 'fragment cleanup, IndexedDB seed and existing-name guard checked',
  };
});
await check('Google profile name is not added to D1 user columns or server-side profile endpoints', async () => {
  const authSource = await readFile(new URL('../worker/src/routes/auth.routes.js', import.meta.url), 'utf8');
  const usersSource = await readFile(new URL('../worker/src/routes/users.routes.js', import.meta.url), 'utf8');
  const hasNameColumnWrite = /INSERT INTO users\s*\([^)]*\bname\b/i.test(authSource) ||
    /UPDATE users SET[^;]*\bname\s*=/i.test(authSource);
  return {
    ok: !hasNameColumnWrite &&
      authSource.includes('Location: appendOAuthProfileName(statePayload.redirectTo, user.name)') &&
      usersSource.includes("'/api/users/me'") &&
      !usersSource.includes('profile_name'),
    msg: 'D1 user writes remain account metadata only; no profile-name endpoint added',
  };
});

console.log('— Auth / user API —');
await check('GET /api/users/me → 200 user (token)', async () => {
  const r = await get('/api/users/me', await withToken());
  const j = await r.json();
  return { ok: r.status === 200 && j.user_id === 'user-1', msg: `status=${r.status} ${JSON.stringify(j).slice(0, 120)}` };
});
await check('GET /api/users/me → 401 (no token)', async () => {
  const r = await get('/api/users/me');
  return { ok: r.status === 401, msg: `status=${r.status}` };
});

console.log('— CMS prompt Admin authorization —');
await check('CMS prompt lookup is not an AI-generation rate-limit route', async () => ({
  ok: isAiGenerationRoute('/api/cms/prompt', 'POST') === false &&
    isAiGenerationRoute('/api/studio/story/generate', 'POST') === true,
  msg: 'CMS prompt excluded; Studio generation remains protected',
}));
// Use a local helper here so these tests do not depend on the later generic send() declaration.
const cmsSend = (headers = {}, body = { studio: 'STORY', type: '1' }) => worker.fetch(new Request('https://test.local/api/cms/prompt', {
  method: 'POST',
  headers: { ...headers, 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
}), env, {});
await check('POST /api/cms/prompt → 401 without token', async () => {
  const r = await cmsSend();
  return { ok: r.status === 401, msg: 'status=' + r.status };
});
await check('POST /api/cms/prompt → 401 for invalid token', async () => {
  const r = await cmsSend({ Authorization: 'Bearer not-a-valid-token' });
  return { ok: r.status === 401, msg: 'status=' + r.status };
});
await check('POST /api/cms/prompt → 403 for a valid non-Admin user', async () => {
  const token = await signToken(env, { sub: 'ordinary-user', email: 'user@example.com', plan: 'FREE' });
  const r = await cmsSend({ Authorization: 'Bearer ' + token }, { studio: 'SHOP', type: '5' });
  return { ok: r.status === 403, msg: 'status=' + r.status };
});
await check('POST /api/cms/prompt → Admin can read prompt; non-Admin cannot', async () => {
  const prompt = {
    studio: 'STORY', plan: 'FREE', type: '1',
    core: 'CMS_PROMPT_AUTH_TEST_SENTINEL', memory: '', knowledge: '', workflow: '',
    template: '', prompt: '', quality_check: '', final_output: '',
  };
  const db = new MockD1({ users: { 'user-1': { plan: 'FREE', expiry: null } }, cmsPrompts: [prompt] });
  const testEnv = { ...env, DB: db };
  const adminHeaders = await withToken();
  const adminResponse = await worker.fetch(new Request('https://test.local/api/cms/prompt', {
    method: 'POST', headers: { ...adminHeaders, 'Content-Type': 'application/json' },
    body: JSON.stringify({ studio: 'STORY', type: '1' }),
  }), testEnv, {});
  const adminBody = await adminResponse.json();
  const userToken = await signToken(testEnv, { sub: 'ordinary-user', email: 'user@example.com', plan: 'FREE' });
  const userResponse = await worker.fetch(new Request('https://test.local/api/cms/prompt', {
    method: 'POST', headers: { Authorization: 'Bearer ' + userToken, 'Content-Type': 'application/json' },
    body: JSON.stringify({ studio: 'STORY', type: '1' }),
  }), testEnv, {});
  const userBody = await userResponse.json();
  return {
    ok: adminResponse.status === 200 && adminBody.found === true &&
      adminBody.system_prompt.includes('CMS_PROMPT_AUTH_TEST_SENTINEL') &&
      userResponse.status === 403 && !JSON.stringify(userBody).includes('CMS_PROMPT_AUTH_TEST_SENTINEL'),
    msg: 'admin=' + adminResponse.status + ' found=' + adminBody.found + ' user=' + userResponse.status,
  };
});
await check('GET /cms-test stays unavailable in production', async () => {
  const prodEnv = { ...env, ENVIRONMENT: 'prod' };
  const r = await worker.fetch(new Request('https://test.local/cms-test'), prodEnv, {});
  const body = await r.text();
  return { ok: r.status !== 200 && !body.includes('<title>CMS Test</title>'), msg: 'status=' + r.status };
});

console.log('— BYOK API security contracts —');
const send = (path, method, headers = {}, body) => worker.fetch(new Request('https://test.local' + path, {
  method,
  headers: { ...headers, ...(body === undefined ? {} : { 'Content-Type': 'application/json' }) },
  ...(body === undefined ? {} : { body: JSON.stringify(body) }),
}), env, {});
await check('POST /api/user/apikey → 410 browser_storage_only', async () => {
  const r = await send('/api/user/apikey', 'POST', {}, { key: 'test-key' });
  const body = await r.json();
  return { ok: r.status === 410 && body.error === 'browser_storage_only', msg: `status=${r.status} error=${body.error}` };
});
await check('GET /api/user/apikey/status → 410 browser_storage_only', async () => {
  const r = await send('/api/user/apikey/status', 'GET');
  const body = await r.json();
  return { ok: r.status === 410 && body.error === 'browser_storage_only', msg: `status=${r.status} error=${body.error}` };
});
await check('DELETE /api/user/apikey → 410 browser_storage_only', async () => {
  const r = await send('/api/user/apikey', 'DELETE');
  const body = await r.json();
  return { ok: r.status === 410 && body.error === 'browser_storage_only', msg: `status=${r.status} error=${body.error}` };
});
await check('POST /api/ai/test → 401 without token', async () => {
  const r = await send('/api/ai/test', 'POST', {}, { prompt: 'Reply OK' });
  return { ok: r.status === 401, msg: `status=${r.status}` };
});
await check('POST /api/user/apikey → 410 for blank key (authenticated)', async () => {
  const r = await send('/api/user/apikey', 'POST', await withToken(), { key: '   ' });
  const body = await r.json();
  return { ok: r.status === 410 && body.error === 'browser_storage_only', msg: `status=${r.status} error=${body.error}` };
});
await check('POST /api/user/apikey → 410 when encryption secret is missing', async () => {
  // The legacy endpoint is intentionally retired; browser storage is now the
  // only API-key storage path, so server-side encryption configuration is not
  // relevant to this endpoint contract.
  const headers = await withToken();
  const missingSecretEnv = { ...env, KEY_ENCRYPTION_SECRET: '' };
  const r = await worker.fetch(new Request('https://test.local/api/user/apikey', {
    method: 'POST',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({ key: 'test-key' }),
  }), missingSecretEnv, {});
  const body = await r.json();
  return { ok: r.status === 410 && body.error === 'browser_storage_only', msg: `status=${r.status} error=${body.error}` };
});

console.log('— API connection-test rate limit —');
await check('POST /api/ai/test → 503 when dedicated rate-limit binding is unavailable', async () => {
  const headers = await withToken();
  const noLimiterEnv = { ...env, AI_CONNECTION_TEST_RATE_LIMITER: undefined };
  const r = await worker.fetch(new Request('https://test.local/api/ai/test', {
    method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' }, body: '{}',
  }), noLimiterEnv, {});
  const body = await r.json();
  return { ok: r.status === 503 && body.error === 'rate_limit_unavailable', msg: `status=${r.status} error=${body.error}` };
});
await check('POST /api/ai/test → 503 when Cloudflare rate-limit binding throws', async () => {
  const headers = await withToken();
  const throwingEnv = { ...env, AI_CONNECTION_TEST_RATE_LIMITER: { async limit() { throw new Error('simulated'); } } };
  const r = await worker.fetch(new Request('https://test.local/api/ai/test', {
    method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' }, body: '{}',
  }), throwingEnv, {});
  const body = await r.json();
  return { ok: r.status === 503 && body.error === 'rate_limit_unavailable', msg: `status=${r.status} error=${body.error}` };
});
await check('POST /api/ai/test → allows five attempts, blocks sixth per user', async () => {
  const rateEnv = { ...env, AI_CONNECTION_TEST_RATE_LIMITER: createMockRateLimiter(5) };
  const headers = await withToken();
  const statuses = [];
  // Invalid JSON stops after the rate-limit check, so this never calls Gemini.
  for (let i = 0; i < 6; i++) {
    const r = await worker.fetch(new Request('https://test.local/api/ai/test', {
      method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' }, body: '{',
    }), rateEnv, {});
    statuses.push(r.status);
  }
  return { ok: statuses.slice(0, 5).every(status => status === 400) && statuses[5] === 429,
    msg: `statuses=${statuses.join(',')}` };
});

console.log('— STEP 10: shared AI generation rate-limit runtime tests —');
await check('Six Studios share one three-request bucket; request four is blocked', async () => {
  const rateEnv = { ...env, AI_GENERATION_RATE_LIMITER: createMockRateLimiter(3) };
  const headers = await withToken();
  const paths = [
    '/api/studio/story/generate',
    '/api/studio/content/generate',
    '/api/studio/short/video',
    '/api/studio/image/prompt',
    '/api/studio/voice/tts',
    '/api/studio/shop/content/generate',
  ];
  const statuses = [];
  for (let i = 0; i < 3; i++) {
    const path = paths[i % paths.length];
    const r = await worker.fetch(new Request('https://test.local' + path, {
      method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' }, body: '{}',
    }), rateEnv, {});
    statuses.push(r.status);
  }
  const blocked = await worker.fetch(new Request('https://test.local/api/studio/voice/tts', {
    method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' }, body: '{}',
  }), rateEnv, {});
  const blockedBody = await blocked.json();
  return {
    ok: statuses.every(status => status === 400) &&
      blocked.status === 429 &&
      blockedBody.error === 'rate_limited' &&
      blockedBody.limit === 3 &&
      blockedBody.window_seconds === 60,
    msg: `first3=${[...new Set(statuses)].join(',')} blocked=${blocked.status} error=${blockedBody.error}`,
  };
});
await check('all Subtitle API endpoints share the same three-request rate-limit bucket', async () => {
  const rateEnv = { ...env, AI_GENERATION_RATE_LIMITER: createMockRateLimiter(3) };
  const headers = await withToken();
  const paths = [
    '/api/studio/subtitle/transcribe',
    '/api/studio/subtitle/srt',
    '/api/studio/subtitle/translate-srt',
  ];
  const statuses = [];
  for (const path of paths) {
    const r = await worker.fetch(new Request('https://test.local' + path, {
      method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' }, body: '{}',
    }), rateEnv, {});
    statuses.push(r.status);
  }
  const blocked = await worker.fetch(new Request('https://test.local/api/studio/subtitle/transcribe', {
    method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' }, body: '{}',
  }), rateEnv, {});
  const body = await blocked.json();
  return {
    ok: statuses.every(status => status === 400) &&
      blocked.status === 429 &&
      body.error === 'rate_limited' &&
      body.limit === 3 &&
      body.window_seconds === 60,
    msg: `subtitle=${statuses.join(',')} blocked=${blocked.status} error=${body.error}`,
  };
});
await check('shared generation limit is keyed by verified user, IP, and browser identity', async () => {
  const rateEnv = { ...env, AI_GENERATION_RATE_LIMITER: createMockRateLimiter(3) };
  const userOne = await signToken(env, { sub: 'rate-user-one', email: 'one@example.test' });
  const userTwo = await signToken(env, { sub: 'rate-user-two', email: 'two@example.test' });
  const browserOne = '123e4567-e89b-42d3-a456-426614174001';
  const browserTwo = '123e4567-e89b-42d3-a456-426614174002';
  const post = (token, clientId) => worker.fetch(new Request('https://test.local/api/studio/story/generate', {
    method: 'POST',
    headers: {
      Authorization: 'Bearer ' + token,
      'X-AICS-Client-ID': clientId,
      'CF-Connecting-IP': '203.0.113.10',
      'Content-Type': 'application/json',
    },
    body: '{}',
  }), rateEnv, {});
  const first = await post(userOne, browserOne);
  const second = await post(userOne, browserOne);
  const third = await post(userOne, browserOne);
  const blocked = await post(userOne, browserOne);
  const separateUser = await post(userTwo, browserOne);
  const separateBrowser = await post(userOne, browserTwo);
  const blockedBody = await blocked.json();
  return {
    ok: [first.status, second.status, third.status].every(status => status === 400) &&
      blocked.status === 429 && blockedBody.error === 'rate_limited' &&
      separateUser.status === 400 && separateBrowser.status === 400,
    msg: `same-identity=[${first.status},${second.status},${third.status},${blocked.status}] separate-user=${separateUser.status} separate-browser=${separateBrowser.status}`,
  };
});
await check('shared generation limit fails closed when Cloudflare binding is unavailable', async () => {
  const headers = await withToken();
  const noBindingEnv = { ...env, AI_GENERATION_RATE_LIMITER: null };
  const r = await worker.fetch(new Request('https://test.local/api/studio/story/generate', {
    method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' }, body: '{}',
  }), noBindingEnv, {});
  const body = await r.json();
  return { ok: r.status === 503 && body.error === 'rate_limit_unavailable', msg: `status=${r.status} error=${body.error}` };
});
await check('shared generation limit fails closed when Cloudflare binding throws', async () => {
  const headers = await withToken();
  const brokenLimiter = { async limit() { throw new Error('simulated rate limiter outage'); } };
  const r = await worker.fetch(new Request('https://test.local/api/studio/story/generate', {
    method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' }, body: '{}',
  }), { ...env, AI_GENERATION_RATE_LIMITER: brokenLimiter }, {});
  const body = await r.json();
  return { ok: r.status === 503 && body.error === 'rate_limit_unavailable', msg: `status=${r.status} error=${body.error}` };
});

console.log('— Feature gate regression —');
async function makeFullyInitializedSettingsDb() {
  const db = new MockD1({});
  for (const studioId of Object.keys(STUDIO_REGISTRY)) db.studioSettings.set(studioId, 1);
  for (const [featureId, def] of Object.entries(FEATURE_REGISTRY)) {
    db.featureSettings.set(featureId, { enabled: 1, access: def.access, limit_value: 0 });
  }
  return db;
}
async function requestWithMockedProvider(envForRequest, path, body) {
  const headers = await withToken();
  const originalFetch = globalThis.fetch;
  // If a missing gate lets the request reach a provider, return a local mock response.
  // This prevents all external network calls during this regression test.
  globalThis.fetch = async () => new Response(JSON.stringify({ error: 'mock_provider_block' }), {
    status: 503, headers: { 'Content-Type': 'application/json' },
  });
  try {
    return await worker.fetch(new Request('https://test.local' + path, {
      method: 'POST',
      headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }), envForRequest, {});
  } finally {
    globalThis.fetch = originalFetch;
  }
}
await check('FREE user is blocked from PRO-only Story Video Image before AI call', async () => {
  env.DB.rows.users['user-1'] = { plan: 'FREE', expiry: null };
  env.DB.featureSettings.delete('story.video_image');
  const r = await send('/api/studio/story/video-image', 'POST', await withToken(), { prompt: 'test prompt' });
  const body = await r.json();
  return { ok: r.status === 403 && body.error === 'pro_only', msg: `status=${r.status} error=${body.error}` };
});
await check('Expired PRO account is treated as FREE for PRO-only Story Video Image', async () => {
  env.DB.rows.users['user-1'] = { plan: 'PRO', expiry: '2000-01-01T00:00:00.000Z' };
  env.DB.featureSettings.delete('story.video_image');
  const r = await send('/api/studio/story/video-image', 'POST', await withToken(), { prompt: 'test prompt' });
  const body = await r.json();
  env.DB.rows.users['user-1'] = { plan: 'FREE', expiry: null };
  return { ok: r.status === 403 && body.error === 'pro_only', msg: `status=${r.status} error=${body.error}` };
});
await check('Admin-disabled Story Generate feature returns 403 before AI call', async () => {
  const db = await makeFullyInitializedSettingsDb();
  db.rows.users['user-1'] = { plan: 'FREE', expiry: null };
  db.featureSettings.set('story.generate', { enabled: 0, access: 'FREE', limit_value: 0 });
  const r = await requestWithMockedProvider({ ...env, DB: db }, '/api/studio/story/generate', { idea: 'test idea', type: '1' });
  const body = await r.json();
  return { ok: r.status === 403 && body.error === 'feature_disabled', msg: `status=${r.status} error=${body.error}` };
});
await check('Generic Generate honors Admin-disabled content.generate when all settings rows exist', async () => {
  const db = await makeFullyInitializedSettingsDb();
  db.rows.users['user-1'] = { plan: 'FREE', expiry: null };
  db.featureSettings.set('content.generate', { enabled: 0, access: 'FREE', limit_value: 0 });
  const r = await requestWithMockedProvider({ ...env, DB: db }, '/api/studio/generate', {
    studio: 'CONTENT', type: '1', idea: 'test idea', apiKey: 'mock-key',
  });
  const body = await r.json();
  return { ok: r.status === 403 && body.error === 'feature_disabled', msg: `status=${r.status} error=${body.error}` };
});
await check('Generic Generate honors Admin-disabled story.generate when all settings rows exist', async () => {
  const db = await makeFullyInitializedSettingsDb();
  db.rows.users['user-1'] = { plan: 'FREE', expiry: null };
  db.featureSettings.set('story.generate', { enabled: 0, access: 'FREE', limit_value: 0 });
  const r = await requestWithMockedProvider({ ...env, DB: db }, '/api/studio/generate', {
    studio: 'STORY', type: '1', idea: 'test idea', apiKey: 'mock-key',
  });
  const body = await r.json();
  return { ok: r.status === 403 && body.error === 'feature_disabled', msg: `status=${r.status} error=${body.error}` };
});
await check('Admin-disabled Content Generate feature returns 403 before AI call', async () => {
  env.DB.rows.users['user-1'] = { plan: 'FREE', expiry: null };
  env.DB.featureSettings.set('content.generate', { enabled: 0, access: 'FREE', limit_value: 0 });
  const r = await send('/api/studio/content/generate', 'POST', await withToken(), { idea: 'test idea', type: '1' });
  const body = await r.json();
  env.DB.featureSettings.delete('content.generate');
  return { ok: r.status === 403 && body.error === 'feature_disabled', msg: `status=${r.status} error=${body.error}` };
});
await check('FREE user cannot use Type 2 on a FREE-registry Content Generate feature', async () => {
  env.DB.rows.users['user-1'] = { plan: 'FREE', expiry: null };
  env.DB.featureSettings.delete('content.generate');
  const r = await send('/api/studio/content/generate', 'POST', await withToken(), { idea: 'test idea', type: '2' });
  const body = await r.json();
  return { ok: r.status === 403 && body.error === 'pro_only', msg: `status=${r.status} error=${body.error}` };
});

console.log('— Admin settings initialization —');
await check('Settings initialization requires admin authorization', async () => {
  const r = await send('/api/admin/settings/initialize', 'POST', {}, {});
  return { ok: r.status === 401, msg: 'status=' + r.status };
});
await check('Initialization fills missing rows and preserves existing OFF overrides; repeat is idempotent', async () => {
  const db = new MockD1({});
  db.studioSettings.set('story', 0);
  db.featureSettings.set('content.generate', { enabled: 0, access: 'PRO', limit_value: 7 });
  const testEnv = { ...env, DB: db };
  const headers = await withToken();
  const first = await worker.fetch(new Request('https://test.local/api/admin/settings/initialize', {
    method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' }, body: '{}',
  }), testEnv, {});
  const firstBody = await first.json();
  const second = await worker.fetch(new Request('https://test.local/api/admin/settings/initialize', {
    method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' }, body: '{}',
  }), testEnv, {});
  const secondBody = await second.json();
  const expectedStudioAdds = Object.keys(STUDIO_REGISTRY).length - 1;
  const expectedFeatureAdds = Object.keys(FEATURE_REGISTRY).length - 1;
  const preserve = db.studioSettings.get('story') === 0 &&
    db.featureSettings.get('content.generate').enabled === 0 &&
    db.featureSettings.get('content.generate').access === 'PRO' &&
    db.featureSettings.get('content.generate').limit_value === 7;
  return {
    ok: first.status === 200 && firstBody.ok === true &&
      firstBody.studiosAdded === expectedStudioAdds &&
      firstBody.featuresAdded === expectedFeatureAdds &&
      second.status === 200 && secondBody.studiosAdded === 0 && secondBody.featuresAdded === 0 &&
      db.studioSettings.size === Object.keys(STUDIO_REGISTRY).length &&
      db.featureSettings.size === Object.keys(FEATURE_REGISTRY).length && preserve,
    msg: 'first=' + JSON.stringify(firstBody) + ' second=' + JSON.stringify(secondBody) + ' preserve=' + preserve,
  };
});
await check('Non-admin cannot initialize settings', async () => {
  const token = await signToken(env, { sub: 'user-2', email: 'not-admin@example.test' });
  const r = await worker.fetch(new Request('https://test.local/api/admin/settings/initialize', {
    method: 'POST', headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' }, body: '{}',
  }), { ...env, DB: new MockD1({}) }, {});
  return { ok: r.status === 403, msg: 'status=' + r.status };
});

console.log('— Studio gate missing-row policy —');
await check('Fresh empty Studio settings table uses registry defaults', async () => {
  const enabled = await isStudioEnabled({ DB: new MockD1({}) }, 'story');
  return { ok: enabled === true, msg: 'enabled=' + enabled };
});
await check('Missing Studio row fails closed after settings have been persisted', async () => {
  const db = new MockD1({});
  db.studioSettings.set('content', 1);
  const enabled = await isStudioEnabled({ DB: db }, 'story');
  return { ok: enabled === false, msg: 'enabled=' + enabled };
});

console.log('— Studio gate database failure safety —');
await check('Studio Gate denies access when the settings database is missing', async () => {
  const enabled = await isStudioEnabled({}, 'story');
  return { ok: enabled === false, msg: 'enabled=' + enabled };
});
await check('Studio Gate denies access when the settings database query throws', async () => {
  const brokenDb = { prepare() { throw new Error('simulated D1 outage'); } };
  const enabled = await isStudioEnabled({ DB: brokenDb }, 'story');
  return { ok: enabled === false, msg: 'enabled=' + enabled };
});

console.log('— AI Brain canonical 12-layer order —');
await check('Brain prompt follows the canonical 12-layer order regardless of object insertion order', async () => {
  const config = {};
  [...BRAIN_LAYER_ORDER].reverse().forEach((layer) => { config[layer] = 'content for ' + layer; });
  const prompt = buildBrainPrompt(config);
  const positions = BRAIN_LAYER_ORDER.map((layer) => prompt.indexOf(layer + ':'));
  return {
    ok: positions.every((pos, i) => pos >= 0 && (i === 0 || pos > positions[i - 1])),
    msg: 'layers=' + positions.join(','),
  };
});
await check('Brain prompt preserves legacy CMS key ordering when no canonical layer IDs exist', async () => {
  const prompt = buildBrainPrompt({ final_output: 'out', prompt: 'prompt', role: 'role', knowledge: 'knowledge' });
  const positions = ['ROLE:', 'KNOWLEDGE:', 'PROMPT:', 'FINAL_OUTPUT:'].map((label) => prompt.indexOf(label));
  return {
    ok: positions.every((pos) => pos >= 0) && positions.every((pos, i) => i === 0 || pos > positions[i - 1]),
    msg: 'legacy=' + positions.join(','),
  };
});

await check('Brain prompt preserves legacy keys alongside canonical 12-layer keys', async () => {
  const prompt = buildBrainPrompt({
    '11_POST_NOTE': 'post-note content',
    '00_GATEKEEPER': 'gate content',
    role: 'legacy role content',
    prompt: 'legacy prompt content',
  });
  const canonicalPos = prompt.indexOf('00_GATEKEEPER:');
  const legacyRolePos = prompt.indexOf('ROLE:');
  const legacyPromptPos = prompt.indexOf('PROMPT:');
  const postNotePos = prompt.indexOf('11_POST_NOTE:');
  return {
    ok: canonicalPos >= 0 && canonicalPos < postNotePos &&
      legacyRolePos > postNotePos && legacyPromptPos > legacyRolePos &&
      prompt.includes('legacy role content') && prompt.includes('legacy prompt content'),
    msg: `canonical=${canonicalPos},post=${postNotePos},role=${legacyRolePos},prompt=${legacyPromptPos}`,
  };
});

await check('Generic generation endpoint blocks a disabled Studio before Feature Gate or AI call', async () => {
  const headers = await withToken();
  const testEnv = { ...env, DB: new MockD1({}) };
  testEnv.DB.studioSettings.set('story', 0);
  const r = await worker.fetch(new Request('https://test.local/api/studio/generate', {
    method: 'POST',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({ studio: 'STORY', type: '1', idea: 'test idea' }),
  }), testEnv, {});
  const body = await r.json();
  return { ok: r.status === 403 && body.error === 'studio_disabled', msg: `status=${r.status} error=${body.error}` };
});

console.log('— Feature gate missing-row policy —');
await check('Fresh empty Feature settings table uses registry defaults', async () => {
  const result = await checkFeature({ DB: new MockD1({}) }, 'content.generate', 'FREE', '1');
  return { ok: result.ok === true, msg: JSON.stringify(result) };
});
await check('Missing Feature row fails closed after settings have been persisted', async () => {
  const db = new MockD1({});
  db.featureSettings.set('content.revise', { enabled: 1, access: 'FREE', limit_value: 0 });
  const result = await checkFeature({ DB: db }, 'content.generate', 'FREE', '1');
  return { ok: !result.ok && result.reason === 'disabled', msg: JSON.stringify(result) };
});

console.log('— Feature gate database failure safety —');
await check('Feature Gate denies access when the settings database is missing', async () => {
  const result = await checkFeature({}, 'content.generate', 'FREE', '1');
  return { ok: !result.ok && result.reason === 'settings_unavailable', msg: JSON.stringify(result) };
});
await check('Feature Gate denies access when the settings database query throws', async () => {
  const brokenDb = { prepare() { throw new Error('simulated D1 outage'); } };
  const result = await checkFeature({ DB: brokenDb }, 'content.generate', 'FREE', '1');
  return { ok: !result.ok && result.reason === 'settings_unavailable', msg: JSON.stringify(result) };
});

console.log('— Stage 13: feature-gate coverage for image and SRT routes —');
const stage13Cases = [
  { path: '/api/studio/content/video-image', feature: 'content.video_image', body: { prompt: 'test prompt', type: '1' } },
  { path: '/api/studio/content/srt', feature: 'content.srt', body: { audioBase64: 'YWJj' } },
  { path: '/api/studio/content/translate-srt', feature: 'content.translate_srt', body: { srtText: '1\\n00:00:00,000 --> 00:00:01,000\\nHello' } },
  { path: '/api/studio/short/video-image', feature: 'short.video_image', body: { prompt: 'test prompt', type: '1' } },
  { path: '/api/studio/image/generate', feature: 'image.generate', body: { prompt: 'test prompt', type: '1' } },
  { path: '/api/studio/shop/video-image', feature: 'shop.video_image', body: { prompt: 'test prompt', type: '1' } },
];
await check('all six Stage 13 routes reject requests without a valid token', async () => {
  const statuses = [];
  for (const item of stage13Cases) {
    const r = await send(item.path, 'POST', {}, item.body);
    statuses.push(r.status);
  }
  return { ok: statuses.every(status => status === 401), msg: `statuses=${statuses.join(',')}` };
});
await check('Admin-disabled Stage 13 features are blocked before any AI/provider call', async () => {
  env.DB.rows.users['user-1'] = { plan: 'FREE', expiry: null };
  const failures = [];
  for (const item of stage13Cases) {
    env.DB.featureSettings.set(item.feature, { enabled: 0, access: 'FREE', limit_value: 0 });
    const r = await send(item.path, 'POST', await withToken(), item.body);
    const body = await r.json();
    env.DB.featureSettings.delete(item.feature);
    if (r.status !== 403 || body.error !== 'feature_disabled') {
      failures.push(item.path + ': status=' + r.status + ' error=' + body.error);
    }
  }
  return { ok: failures.length === 0, msg: failures.join('; ') || 'all six returned 403 feature_disabled' };
});

console.log('— Admin page —');
await check('GET /admin → 200 admin page', async () => {
  const r = await get('/admin', await withToken());
  return { ok: r.status === 200 && (await r.text()).includes('Admin'), msg: `status=${r.status}` };
});

console.log('— Backward compatibility: old import paths still export HTML —');
for (const [slug, exp] of [['story', 'STORY_HTML'], ['content', 'CONTENT_HTML'], ['short', 'SHORT_HTML'], ['image', 'IMAGE_HTML'], ['voice', 'VOICE_HTML'], ['shop', 'SHOP_HTML']]) {
  await check(`frontend/${slug}.js exports ${exp} (shim)`, async () => {
    const mod = await import(`../worker/src/frontend/${slug}.js?c=${Date.now()}`);
    const pageMod = await import(`../worker/src/frontend/studios/${slug}/page.js?c=${Date.now()}`);
    const okType = typeof mod[exp] === 'string';
    return { ok: okType && mod[exp] === pageMod[exp], msg: `type=${typeof mod[exp]}` };
  });
}


console.log('— AI Core hardening contracts —');
await check('AI Service requires task metadata for normal generation calls', async () => {
  const source = await readFile(new URL('../worker/src/core/ai/aiService.js', import.meta.url), 'utf8');
  return { ok: source.includes("if (!task) throw new AIServiceError('task_required'") &&
    source.includes("validationMode === 'connection_test'"), msg: 'task required; connection test has separate mode' };
});
await check('Connection test uses the explicit validation mode', async () => {
  const source = await readFile(new URL('../worker/src/routes/ai.routes.js', import.meta.url), 'utf8');
  return { ok: source.includes("validationMode: 'connection_test'"), msg: 'connection test mode forwarded' };
});
await check('Gemini retry policy avoids retrying uncertain POST outcomes', async () => {
  const source = await readFile(new URL('../worker/src/core/ai/providers/gemini.js', import.meta.url), 'utf8');
  return { ok: source.includes("response.status!==429") &&
    source.includes("AbortController") &&
    source.includes("buffer+=decoder.decode();"), msg: '429-only retry, timeout and final decoder flush' };
});

console.log('— AI Studio task forwarding contracts —');
// Studio-owned tasks remain in their Studio implementation files.
// Shared Image/Audio Engine task IDs are verified in their respective engine checks below.
const studioTaskContracts={
 story:['story.text'],
 content:['content.text'],
 short:['short.text'],
 image:['image.text'],
 shop:['shop.text'],
};
for(const [studio,tasks] of Object.entries(studioTaskContracts)){
 await check(studio+' forwards Studio-owned task IDs to the AI Service',async()=>{
  let source=await readFile(new URL('../worker/src/studios/'+studio+'.js',import.meta.url),'utf8');
  // Story Video Plan image execution is verified through the Shared Image Engine below.
  if(studio==='story'){
   source+='\\n'+await readFile(new URL('../worker/src/studios/story-video-plan.js',import.meta.url),'utf8');
  }
  const missing=tasks.filter(task=>!source.includes("task: '"+task+"'"));
  return {ok:missing.length===0,msg:missing.length?'missing='+missing.join(','):'all Studio-owned task IDs forwarded'};
 });
}

await check('Story Video Plan delegates final image generation to its shared Story adapter', async () => {
 const source=await readFile(new URL('../worker/src/studios/story-video-plan.js',import.meta.url),'utf8');
 return {
  ok:source.includes("from '../media-adapters/story/image.adapter.js'") &&
   source.includes('return generateStoryVideoImageShared(env, {') &&
   source.includes("resolveModel(env, 'image', plan, model, 'story.image')") &&
   !source.includes("import { generateText, generateImage }") &&
   !source.includes('return generateImage(env,'),
  msg:'Story prompt workflow remains Studio-owned; final image execution uses the shared adapter',
 };
});

await check('Shared Image Engine maps Studio image task IDs and Studio adapters are connected',async()=>{
 const engine=await readFile(new URL('../worker/src/media-production/image/engine.js',import.meta.url),'utf8');
 const expected={
  image:'image.image',
  content:'content.image',
  short:'short.image',
  shop:'shop.image',
  story:'story.image',
 };
 const missing=[];
 for(const [studio,task] of Object.entries(expected)){
  const mapping=studio+": '"+task+"'";
  if(!engine.includes(mapping)) missing.push(studio+'='+task);
  const sourcePath=studio==='story'?'../worker/src/studios/story-video-plan.js':'../worker/src/studios/'+studio+'.js';
  const source=await readFile(new URL(sourcePath,import.meta.url),'utf8');
  const adapterImport="from '../media-adapters/"+studio+"/image.adapter.js'";
  if(!source.includes(adapterImport)){
   missing.push(studio+' adapter export');
  }
 }
 return {ok:missing.length===0,msg:missing.length?'missing='+missing.join(','):'all shared image task mappings and Studio adapter exports found'};
});


await check('Shared Audio Engine maps Content and Voice audio task IDs', async () => {
  const engine = await readFile(new URL('../worker/src/media-production/audio/engine.js', import.meta.url), 'utf8');
  const expected = [
    "content: Object.freeze({ tts: 'content.voice' })",
    "tts: 'voice.voice'",
    "transcribe: 'voice.transcribe'",
  ];
  const missing = expected.filter(mapping => !engine.includes(mapping));
  return {
    ok: missing.length === 0,
    msg: missing.length ? 'missing=' + missing.join(', ') : 'all shared audio task mappings found',
  };
});

await check('Content Studio routes Audio → SRT through the shared Content SRT adapter', async () => {
  const source = await readFile(new URL('../worker/src/studios/content.js', import.meta.url), 'utf8');
  return {
    ok: source.includes("from '../media-adapters/content/srt.adapter.js'") &&
      source.includes('generateContentSrtShared(env, {') &&
      !source.includes('generateMultimodal(env,'),
    msg: 'Content SRT uses the shared adapter; direct multimodal execution is removed from the Studio',
  };
});

await check('Voice Studio no longer owns Audio → SRT after Subtitle separation', async () => {
  const voice = await readFile(new URL('../worker/src/studios/voice.js', import.meta.url), 'utf8');
  const subtitle = await readFile(new URL('../worker/src/studios/subtitle.js', import.meta.url), 'utf8');
  return {
    ok: !voice.includes('generateVoiceSrt') &&
      !voice.includes('buildVoiceSrtPrompt') &&
      subtitle.includes("from '../media-adapters/subtitle/srt.adapter.js'") &&
      subtitle.includes('export async function generateSubtitleSrt('),
    msg: 'Voice no longer owns SRT; Subtitle owns SRT generation through its adapter',
  };
});

console.log('— Shared Audio Studio integration contracts —');
await check('Content Studio routes TTS through the shared Content audio adapter', async () => {
  const source = await readFile(new URL('../worker/src/studios/content.js', import.meta.url), 'utf8');
  return {
    ok: source.includes("from '../media-adapters/content/audio.adapter.js'") &&
      source.includes('return generateSharedContentVoice(env, { text, voiceName, plan, apiKey, model });') &&
      !source.includes('generateSpeech(env,'),
    msg: 'Content TTS uses the shared adapter while preserving its public function signature',
  };
});
await check('Voice Studio is TTS-only while Subtitle owns transcription', async () => {
  const voice = await readFile(new URL('../worker/src/studios/voice.js', import.meta.url), 'utf8');
  const subtitle = await readFile(new URL('../worker/src/studios/subtitle.js', import.meta.url), 'utf8');
  return {
    ok: voice.includes("from '../media-adapters/voice/audio.adapter.js'") &&
      voice.includes('return generateSharedVoiceAudio(env, { text, voiceName, apiKey, model, plan });') &&
      !voice.includes('transcribeAudio') &&
      !voice.includes('transcribeVoiceAudio') &&
      subtitle.includes("from '../media-adapters/subtitle/audio.adapter.js'") &&
      subtitle.includes('export async function transcribeAudio('),
    msg: 'Voice exposes TTS only; Subtitle handles transcription through its own adapter',
  };
});
await check('Content and Subtitle retain SRT ownership while Voice stays TTS-only', async () => {
  const content = await readFile(new URL('../worker/src/studios/content.js', import.meta.url), 'utf8');
  const subtitle = await readFile(new URL('../worker/src/studios/subtitle.js', import.meta.url), 'utf8');
  const voice = await readFile(new URL('../worker/src/studios/voice.js', import.meta.url), 'utf8');
  return {
    ok: content.includes('export async function generateContentSrt(') &&
      content.includes('export async function translateContentSrt(') &&
      subtitle.includes('export async function generateSubtitleSrt(') &&
      subtitle.includes('export async function translateSubtitleSrt(') &&
      !voice.includes('generateVoiceSrt') &&
      !voice.includes('translateVoiceSrt'),
    msg: 'Content and Subtitle own their SRT workflows; Voice has no SRT exports',
  };
});

console.log('— Shared Translation Studio integration contracts —');
await check('Content Studio routes SRT translation through the shared Content translation adapter', async () => {
  const source = await readFile(new URL('../worker/src/studios/content.js', import.meta.url), 'utf8');
  return {
    ok: source.includes("from '../media-adapters/content/translation.adapter.js'") &&
      source.includes('return translateContentSrtShared(env, { srtText, direction, apiKey, model });') &&
      !source.includes("task: 'content.transcribe'"),
    msg: 'Content SRT translation uses the shared adapter and preserves its public arguments',
  };
});
await check('Subtitle Studio owns SRT translation after Voice separation', async () => {
  const voice = await readFile(new URL('../worker/src/studios/voice.js', import.meta.url), 'utf8');
  const subtitle = await readFile(new URL('../worker/src/studios/subtitle.js', import.meta.url), 'utf8');
  return {
    ok: !voice.includes('translateVoiceSrt') &&
      subtitle.includes("from '../media-adapters/subtitle/translation.adapter.js'") &&
      subtitle.includes('export async function translateSubtitleSrt('),
    msg: 'Subtitle uses its own translation adapter; Voice has no SRT translation export',
  };
});

await check('History opens Subtitle Draft in Subtitle Studio', async () => {
  const source = await readFile(new URL('../worker/src/frontend/history.js', import.meta.url), 'utf8');
  return {
    ok: source.includes('var STUDIO_RESUME=') && source.includes('studioResumeMap') &&
      source.includes("if(item.kind==='result'||item.kind==='session'||item.kind==='draft')return studioPath(item.studio);"),
    msg: 'Subtitle is allowed by History studioPath and Draft items use that route',
  };
});

console.log('— Subtitle Studio frontend integration contracts —');
await check('GET /app/subtitle renders Subtitle UI with BYOK and IndexedDB save actions', async () => {
  const r = await get('/app/subtitle', await withToken());
  const body = await r.text();
  const sharedSource = await readFile(new URL('../worker/src/frontend/shared.js', import.meta.url), 'utf8');
  const actionSource = await readFile(new URL('../worker/src/frontend/studios/subtitle/actions.js', import.meta.url), 'utf8');
  const audioRequestStart = actionSource.indexOf('subtitleApiPost(path, {');
  const audioRequestEnd = actionSource.indexOf('}).then(function (result)', audioRequestStart);
  const translationRequestStart = actionSource.indexOf("subtitleApiPost('/api/studio/subtitle/translate-srt', {");
  const translationRequestEnd = actionSource.indexOf('}).then(function (result)', translationRequestStart);
  const audioRequest = audioRequestStart >= 0 && audioRequestEnd > audioRequestStart ? actionSource.slice(audioRequestStart, audioRequestEnd) : '';
  const translationRequest = translationRequestStart >= 0 && translationRequestEnd > translationRequestStart ? actionSource.slice(translationRequestStart, translationRequestEnd) : '';
  return {
    ok: r.status === 200 && body.includes('Subtitle Studio') &&
      body.includes('data-task="subtitle.transcribe"') &&
      sharedSource.includes('data-task') && sharedSource.includes('opts.modelTask') &&
      actionSource.includes('function subtitleSelectedModel()') &&
      audioRequest.includes('model: subtitleSelectedModel()') &&
      translationRequest.includes('model: subtitleSelectedModel()') &&
      body.includes('subtitleMediaFile') && body.includes('subtitleTranslateBtn') &&
      body.includes('subtitleSaveSrtBtn') && body.includes('aicsApiFetch') &&
      body.includes('AICS_CREATIONS.save') && body.includes('studioCollectDraft') &&
      body.includes('studioRestoreDraft') && body.includes('AICS_STUDIO_DRAFTS.save'),
    msg: 'status=' + r.status + ' UI, translation, BYOK bridge and IndexedDB save hooks checked',
  };
});
await check('Home page exposes Subtitle Studio navigation', async () => {
  const r = await get('/app', await withToken());
  const body = await r.text();
  return {
    ok: r.status === 200 && body.includes('data-studio="subtitle"') &&
      body.includes('var STUDIO_ENTRY = ') && body.includes('"subtitle":"/app/subtitle"'),
    msg: 'status=' + r.status + ' Subtitle card and studio entry map checked',
  };
});

console.log('\n=== RESULT: ' + passed + ' passed, ' + failed + ' failed ===');
if (failed > 0) {
  console.log('\nFailures:');
  failures.forEach((f) => console.log('  - ' + f.name + ': ' + f.msg));
  process.exit(1);
}
