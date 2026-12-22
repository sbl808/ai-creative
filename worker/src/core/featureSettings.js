// ============================================================
// AI CREATIVE STUDIO — Feature Settings Service
// Registry defaults + D1 overrides. Admin list reads all overrides in one query.
// ============================================================

import { FEATURE_REGISTRY } from '../config/configRegistry.js';

async function getFeatureSetting(env, featureId) {
  const def = FEATURE_REGISTRY[featureId];
  if (!def) return null;
  const base = { enabled: true, access: def.access, limit_value: 0 };
  if (!env || !env.DB) return { ...base, enabled: false, unavailable: true };
  try {
    const row = await env.DB.prepare(
      'SELECT enabled, access, limit_value FROM feature_settings WHERE feature_id=?'
    ).bind(featureId).first();
    if (!row) {
      const existing = await env.DB.prepare('SELECT feature_id FROM feature_settings LIMIT 1').all();
      if ((existing.results || []).length > 0) return { ...base, enabled: false, missing: true };
      return base;
    }
    return {
      enabled: row.enabled !== 0,
      access: (row.access === 'PRO' || row.access === 'FREE') ? row.access : def.access,
      limit_value: Number(row.limit_value) > 0 ? Number(row.limit_value) : 0,
    };
  } catch (_) {
    return { ...base, enabled: false, unavailable: true };
  }
}

// Admin Feature list: read the complete override set once, then merge with the
// registry. An empty table is a fresh install; a partially populated table
// fails closed for missing rows, matching getFeatureSetting().
async function getFeatureSettings(env) {
  const ids = Object.keys(FEATURE_REGISTRY);
  const out = {};
  if (!env || !env.DB) {
    for (const id of ids) {
      out[id] = { enabled: false, access: FEATURE_REGISTRY[id].access, limit_value: 0, unavailable: true };
    }
    return out;
  }
  try {
    const result = await env.DB.prepare(
      'SELECT feature_id, enabled, access, limit_value FROM feature_settings'
    ).all();
    const rows = result && Array.isArray(result.results) ? result.results : [];
    const byId = new Map(rows.map((row) => [row.feature_id, row]));
    const hasPersistedSettings = rows.length > 0;
    for (const id of ids) {
      const def = FEATURE_REGISTRY[id];
      const row = byId.get(id);
      if (!row) {
        out[id] = hasPersistedSettings
          ? { enabled: false, access: def.access, limit_value: 0, missing: true }
          : { enabled: true, access: def.access, limit_value: 0 };
        continue;
      }
      out[id] = {
        enabled: row.enabled !== 0,
        access: (row.access === 'PRO' || row.access === 'FREE') ? row.access : def.access,
        limit_value: Number(row.limit_value) > 0 ? Number(row.limit_value) : 0,
      };
    }
    return out;
  } catch (_) {
    for (const id of ids) {
      out[id] = { enabled: false, access: FEATURE_REGISTRY[id].access, limit_value: 0, unavailable: true };
    }
    return out;
  }
}

async function checkFeature(env, featureId, userPlan, reqType) {
  const f = await getFeatureSetting(env, featureId);
  if (!f) return { ok: false, reason: 'unknown_feature' };
  if (f.unavailable) return { ok: false, reason: 'settings_unavailable' };
  if (!f.enabled) return { ok: false, reason: 'disabled' };
  if (f.access === 'PRO' && userPlan !== 'PRO') return { ok: false, reason: 'pro_only' };
  if (f.access !== 'PRO' && userPlan === 'FREE' && String(reqType || '1') !== '1') {
    return { ok: false, reason: 'pro_type' };
  }
  return { ok: true };
}

async function setFeatureSetting(env, featureId, data) {
  const def = FEATURE_REGISTRY[featureId];
  if (!def) throw new Error('unknown_feature');
  if (!env || !env.DB) throw new Error('db_missing');
  const enabled = (data && data.enabled !== undefined) ? (data.enabled ? 1 : 0) : 1;
  const access = (data && (data.access === 'PRO' || data.access === 'FREE')) ? data.access : def.access;
  const limit = (data && Number(data.limit_value) > 0) ? Math.floor(Number(data.limit_value)) : 0;
  await env.DB.prepare(
    'INSERT INTO feature_settings (feature_id, enabled, access, limit_value, updated_at) VALUES (?, ?, ?, ?, datetime(\'now\')) ' +
    'ON CONFLICT(feature_id) DO UPDATE SET enabled=excluded.enabled, access=excluded.access, limit_value=excluded.limit_value, updated_at=excluded.updated_at'
  ).bind(featureId, enabled, access, limit).run();
  return { id: featureId, enabled: enabled === 1, access, limit_value: limit };
}

export { getFeatureSetting, getFeatureSettings, checkFeature, setFeatureSetting };
