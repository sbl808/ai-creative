// Studio → Active Model mapping with explicit M3 legacy compatibility.
// M1/M2 are the only active generation stages. M3 metadata is retained so
// existing artifacts can still be identified and read without advertising M3
// as a current workflow stage.
export const STUDIO_MODEL_REGISTRY = Object.freeze({
  story: {
    m1: { label: 'Story Input', mainInput: true, enabled: true, outputKind: 'story_brief' },
    m2: { label: 'Story Script', mainInput: false, enabled: true, outputKind: 'story_script' },
    m3: { label: 'Video Plan', mainInput: false, enabled: false, outputKind: 'video_plan_v1' },
  },
  content: {
    m1: { label: 'Content Input', mainInput: true, enabled: true, outputKind: 'content_brief' },
    m2: { label: 'Content Script', mainInput: false, enabled: true, outputKind: 'content_script' },
    m3: { label: 'Video Plan', mainInput: false, enabled: false, outputKind: 'video_plan_v1' },
  },
  short: {
    m1: { label: 'Short Input', mainInput: true, enabled: true, outputKind: 'short_brief' },
    m2: { label: 'Short Script', mainInput: false, enabled: true, outputKind: 'short_script' },
    m3: { label: 'Video Plan', mainInput: false, enabled: false, outputKind: 'video_plan_v1' },
  },
  image: {
    m1: { label: 'Image Input', mainInput: true, enabled: true, outputKind: 'image_brief' },
    m2: { label: 'Prompt Set', mainInput: false, enabled: true, outputKind: 'image_prompt_set' },
    m3: { label: 'Image Plan', mainInput: false, enabled: false, outputKind: 'image_production_plan' },
  },
  voice: {
    m1: { label: 'Voice Input', mainInput: true, enabled: true, outputKind: 'voice_brief' },
    m2: { label: 'Voice Script', mainInput: false, enabled: true, outputKind: 'voice_script' },
    m3: { label: 'Voice Plan', mainInput: false, enabled: false, outputKind: 'voice_production_plan' },
  },
  subtitle: {
    // Pilot remains disabled; M3 is retained as legacy metadata only.
    m1: { label: 'Subtitle Input', mainInput: true, enabled: false, outputKind: 'subtitle_source' },
    m2: { label: 'Transcript', mainInput: false, enabled: false, outputKind: 'transcript_script' },
    m3: { label: 'Subtitle Plan', mainInput: false, enabled: false, outputKind: 'subtitle_production_plan' },
  },
  shop: {
    m1: { label: 'Product Input', mainInput: true, enabled: true, outputKind: 'product_brief' },
    m2: { label: 'Product Script', mainInput: false, enabled: true, outputKind: 'shop_script' },
    m3: { label: 'Product Video Plan', mainInput: false, enabled: false, outputKind: 'video_plan_v1' },
  },
});

export const MODEL_STAGE_KEYS = Object.freeze(['M1', 'M2']);
export const LEGACY_MODEL_STAGE_KEYS = Object.freeze(['M3']);
export const ALL_MODEL_STAGE_KEYS = Object.freeze([...MODEL_STAGE_KEYS, ...LEGACY_MODEL_STAGE_KEYS]);

const STAGE_SUFFIX_BY_MODEL = Object.freeze({ M1: 'm1', M2: 'm2', M3: 'm3' });

/** Compatibility view retaining M3 output-kind metadata; M3 is never enabled. */
export const STUDIO_MODEL_STAGES = Object.freeze(
  Object.keys(STUDIO_MODEL_REGISTRY).reduce((all, studioId) => {
    const entry = STUDIO_MODEL_REGISTRY[studioId];
    all[studioId] = Object.freeze({
      m1: { enabled: entry.m1.enabled, outputKind: entry.m1.outputKind },
      m2: { enabled: entry.m2.enabled, outputKind: entry.m2.outputKind },
      m3: { enabled: entry.m3.enabled, outputKind: entry.m3.outputKind },
    });
    return all;
  }, {}),
);

export function getStudioModelStages(studioId) {
  return STUDIO_MODEL_STAGES[studioId] || null;
}

/** Current generation stages only: M1 and M2. */
export function getStudioModels(studioId) {
  const entry = STUDIO_MODEL_REGISTRY[studioId];
  if (!entry) return null;
  return MODEL_STAGE_KEYS.map((modelId) => {
    const stage = entry[STAGE_SUFFIX_BY_MODEL[modelId]];
    return {
      modelId,
      label: stage.label,
      mainInput: stage.mainInput,
      enabled: stage.enabled,
      outputKind: stage.outputKind,
      upstreamModel: modelId === 'M2' ? 'M1' : null,
    };
  });
}

/** Read-only metadata for historical M3 artifacts; not an active stage. */
export function getStudioLegacyModels(studioId) {
  const entry = STUDIO_MODEL_REGISTRY[studioId];
  if (!entry) return null;
  return LEGACY_MODEL_STAGE_KEYS.map((modelId) => {
    const stage = entry[STAGE_SUFFIX_BY_MODEL[modelId]];
    return {
      modelId,
      label: stage.label,
      mainInput: stage.mainInput,
      enabled: false,
      legacy: true,
      outputKind: stage.outputKind,
      upstreamModel: 'M2',
    };
  });
}

export function getStudioOutputKind(studioId, modelId) {
  const entry = STUDIO_MODEL_REGISTRY[studioId];
  if (!entry) return null;
  const stage = entry[String(modelId).toLowerCase()];
  return stage ? stage.outputKind : null;
}

export function isKnownStudio(studioId) {
  return Object.prototype.hasOwnProperty.call(STUDIO_MODEL_REGISTRY, studioId);
}

/** Public contract: active stages and legacy metadata are explicitly separated. */
export function describeModelContract() {
  return {
    contractVersion: 1,
    stages: MODEL_STAGE_KEYS,
    legacyStages: LEGACY_MODEL_STAGE_KEYS,
    studios: Object.keys(STUDIO_MODEL_REGISTRY).map((studioId) => ({
      studioId,
      // Keep the historical `models` collection shape for API consumers.
      // `activeModels` is authoritative for generation; M3 is explicitly legacy.
      models: [...getStudioModels(studioId), ...getStudioLegacyModels(studioId)],
      activeModels: getStudioModels(studioId),
      legacyModels: getStudioLegacyModels(studioId),
    })),
  };
}
