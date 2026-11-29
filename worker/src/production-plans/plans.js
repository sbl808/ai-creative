// Shared Production Plans v2 (Phase 5).
// A Plan owns config, prompt intent and result shape. It never re-implements
// rendering: execution is delegated to the existing shared engines.
export const PLAN_CONTRACT_VERSION = 1;
export const PLAN_IDS = Object.freeze(['image', 'voice', 'subtitle']);

const PLAN_STUDIOS = Object.freeze({
  image: ['story', 'content', 'short', 'image', 'shop'],
  voice: ['story', 'content', 'short', 'voice', 'shop'],
  subtitle: ['story', 'content', 'short', 'subtitle', 'shop'],
});

const DEFAULT_CONFIG = Object.freeze({
  image: { aspect: '16:9', style: '', shotCount: 1 },
  voice: { voiceName: 'Kore', language: 'my', speed: 1 },
  subtitle: { lineRule: 42, translateTo: '' },
});

function fail(code, details) {
  return { ok: false, code, details: details || [] };
}

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

export function normalizePlanConfig(planId, config) {
  const base = DEFAULT_CONFIG[planId];
  if (!base) return null;
  const input = isPlainObject(config) ? config : {};
  const merged = Object.assign({}, base);
  Object.keys(base).forEach((key) => {
    if (input[key] !== undefined) merged[key] = input[key];
  });
  if (planId === 'image') {
    const shotCount = Number(merged.shotCount);
    merged.shotCount = Number.isInteger(shotCount) && shotCount >= 1 && shotCount <= 12 ? shotCount : 1;
    merged.aspect = /^[0-9]{1,2}:[0-9]{1,2}$/.test(String(merged.aspect)) ? String(merged.aspect) : '16:9';
  }
  if (planId === 'voice') {
    merged.voiceName = String(merged.voiceName || 'Kore').slice(0, 64);
    merged.language = String(merged.language || 'my').slice(0, 8);
  }
  if (planId === 'subtitle') {
    const rule = Number(merged.lineRule);
    merged.lineRule = Number.isInteger(rule) && rule >= 10 && rule <= 80 ? rule : 42;
  }
  return merged;
}

export function validatePlanInput(planId, input) {
  if (!PLAN_IDS.includes(planId)) return fail('unsupported_plan', ['unknown_plan']);
  if (!isPlainObject(input)) return fail('invalid_plan', ['input_must_be_object']);
  const studios = PLAN_STUDIOS[planId] || [];
  if (!studios.includes(input.studioId)) return fail('invalid_plan', ['unsupported_studio_for_plan']);
  if (planId === 'image' && typeof input.prompt !== 'string') return fail('invalid_plan', ['prompt_required']);
  if (planId === 'voice' && typeof input.text !== 'string') return fail('invalid_plan', ['text_required']);
  if (planId === 'subtitle') {
    if (typeof input.audioBase64 !== 'string' || !input.audioBase64) return fail('invalid_plan', ['audio_required']);
    if (!input.prompt) return fail('invalid_plan', ['prompt_required']);
  }
  return { ok: true };
}

function buildRequest(planId, input, config) {
  if (planId === 'image') {
    const request = {
      contractVersion: 1,
      studioId: input.studioId,
      operation: 'generate',
      input: { prompt: input.prompt },
    };
    if (Array.isArray(input.images) && input.images.length) request.input.images = input.images;
    if (input.model) request.input.model = input.model;
    return request;
  }
  if (planId === 'voice') {
    const request = {
      contractVersion: 1,
      studioId: input.studioId,
      operation: 'tts',
      input: { text: input.text, voiceName: config.voiceName, type: String(config.language || 'my') },
    };
    if (input.model) request.input.model = input.model;
    return request;
  }
  return {
    contractVersion: 1,
    studioId: 'subtitle',
    operation: 'audio-to-srt',
    input: {
      audioBase64: input.audioBase64,
      mimeType: input.mimeType || 'audio/mpeg',
      knownText: input.knownText || '',
    },
  };
}

function normalizeResult(planId, input, config, engineResult) {
  const result = isPlainObject(engineResult) && isPlainObject(engineResult.result)
    ? engineResult.result
    : engineResult;
  if (!isPlainObject(result)) throw Object.assign(new Error('invalid_plan_result'), { code: 'invalid_plan_result' });
  if (planId === 'image') {
    if (!result.data || !result.mimeType) throw Object.assign(new Error('invalid_plan_result'), { code: 'invalid_plan_result' });
    return {
      shots: [{
        id: 'shot_1',
        order: 1,
        prompt: input.prompt,
        aspect: config.aspect,
        mimeType: result.mimeType,
        data: result.data,
      }],
    };
  }
  if (planId === 'voice') {
    if (!result.data || !result.mimeType) throw Object.assign(new Error('invalid_plan_result'), { code: 'invalid_plan_result' });
    return {
      segments: [{
        id: 'seg_1',
        order: 1,
        text: input.text,
        voiceName: config.voiceName,
        mimeType: result.mimeType,
        data: result.data,
      }],
    };
  }
  const srt = typeof result.srt === 'string' ? result.srt : '';
  if (!srt.trim()) throw Object.assign(new Error('invalid_plan_result'), { code: 'invalid_plan_result' });
  return { srt, cues: countSrtCues(srt), translation: null, translateTo: config.translateTo || '' };
}

function countSrtCues(srt) {
  const blocks = String(srt).split(/\r?\n\r?\n/).filter(Boolean);
  return blocks.map((block, index) => {
    const lines = block.split(/\r?\n/);
    return { index: index + 1, timing: lines[1] || '', text: lines.slice(2).join(' ').trim() };
  });
}

async function defaultExecute(planId, request, context) {
  if (planId === 'image') {
    const { createSharedImageEngine } = await import('../../media-production/image/engine.js');
    const engine = createSharedImageEngine();
    return engine(context.env, request, { apiKey: context.apiKey, plan: context.plan, model: context.model });
  }
  if (planId === 'voice') {
    const { createSharedAudioEngine } = await import('../../media-production/audio/engine.js');
    const engine = createSharedAudioEngine();
    return engine(context.env, request, { apiKey: context.apiKey, plan: context.plan, model: context.model });
  }
  const { createSharedSrtEngine } = await import('../../media-production/srt/engine.js');
  const engine = createSharedSrtEngine();
  return engine(context.env, request, { apiKey: context.apiKey, plan: context.plan, model: context.model, prompt: context.prompt });
}

/**
 * Run one production plan.
 * services.execute is injectable so tests and future adapters can reuse the
 * same contract without touching the shared engines.
 */
export async function runProductionPlan(planId, env, input, options = {}) {
  const validation = validatePlanInput(planId, input);
  if (!validation.ok) return validation;
  const config = normalizePlanConfig(planId, input.config);
  const request = buildRequest(planId, input, config);
  const execute = options.execute || ((req) => defaultExecute(planId, req, {
    env,
    apiKey: input.apiKey,
    plan: input.plan,
    model: input.model,
    prompt: input.prompt,
  }));

  try {
    const engineResult = await execute(request, config, input);
    return {
      ok: true,
      planContractVersion: PLAN_CONTRACT_VERSION,
      planId,
      request,
      result: normalizeResult(planId, input, config, engineResult),
      config,
    };
  } catch (error) {
    return fail(error && error.code ? error.code : 'invalid_plan', ['plan_execution_failed']);
  }
}
