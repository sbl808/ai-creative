// Studio → Universal Model mapping (Phase 3; consolidated in Phase B T1).
// Single source of truth for M1/M2/M3 stage flags, labels and output kinds.
// The declarative `enabled` flag lives here only; config/studios.js re-exports
// STUDIO_MODEL_STAGES / getStudioModelStages so existing imports stay unchanged.
export const STUDIO_MODEL_REGISTRY = Object.freeze({
  story: {
    m1: { label: 'Story Input', mainInput: true, enabled: true, outputKind: 'story_brief' },
    m2: { label: 'Story Script', mainInput: false, enabled: true, outputKind: 'story_script' },
    m3: { label: 'Video Plan', mainInput: false, enabled: true, outputKind: 'video_plan_v1' },
  },
  content: {
    m1: { label: 'Content Input', mainInput: true, enabled: true, outputKind: 'content_brief' },
    m2: { label: 'Content Script', mainInput: false, enabled: true, outputKind: 'content_script' },
    m3: { label: 'Video Plan', mainInput: false, enabled: true, outputKind: 'video_plan_v1' },
  },
  short: {
    m1: { label: 'Short Input', mainInput: true, enabled: true, outputKind: 'short_brief' },
    m2: { label: 'Short Script', mainInput: false, enabled: true, outputKind: 'short_script' },
    m3: { label: 'Video Plan', mainInput: false, enabled: true, outputKind: 'video_plan_v1' },
  },
  image: {
    m1: { label: 'Image Input', mainInput: true, enabled: true, outputKind: 'image_brief' },
    m2: { label: 'Prompt Set', mainInput: false, enabled: true, outputKind: 'image_prompt_set' },
    m3: { label: 'Image Plan', mainInput: false, enabled: true, outputKind: 'image_production_plan' },
  },
  voice: {
    m1: { label: 'Voice Input', mainInput: true, enabled: true, outputKind: 'voice_brief' },
    m2: { label: 'Voice Script', mainInput: false, enabled: true, outputKind: 'voice_script' },
    m3: { label: 'Voice Plan', mainInput: false, enabled: true, outputKind: 'voice_production_plan' },
  },
  subtitle: {
    // Stage flags stay off until the pilot is reviewed (STUDIOS.md).
    m1: { label: 'Subtitle Input', mainInput: true, enabled: false, outputKind: 'subtitle_source' },
    m2: { label: 'Transcript', mainInput: false, enabled: false, outputKind: 'transcript_script' },
    m3: { label: 'Subtitle Plan', mainInput: false, enabled: false, outputKind: 'subtitle_production_plan' },
  },
  shop: {
    m1: { label: 'Product Input', mainInput: true, enabled: true, outputKind: 'product_brief' },
    m2: { label: 'Product Script', mainInput: false, enabled: true, outputKind: 'shop_script' },
    m3: { label: 'Product Video Plan', mainInput: false, enabled: true, outputKind: 'video_plan_v1' },
  },
});

export const MODEL_STAGE_KEYS = Object.freeze(['M1', 'M2', 'M3']);

const STAGE_SUFFIX_BY_MODEL = Object.freeze({ M1: 'm1', M2: 'm2', M3: 'm3' });

// Lifecycle policy is additive metadata: `enabled` above continues to mean
// studio availability, while generation and legacy-read permissions are explicit.
const MODEL_STAGE_POLICIES = Object.freeze({
  M1: Object.freeze({ lifecycle: 'active', generationEnabled: true, legacyReadable: false }),
  M2: Object.freeze({ lifecycle: 'active', generationEnabled: true, legacyReadable: false }),
  M3: Object.freeze({ lifecycle: 'legacy', generationEnabled: false, legacyReadable: true }),
});

/** Legacy-compatible view: { studioId: { m1: {enabled, outputKind}, … } } */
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

export function getStudioModels(studioId) {
  const entry = STUDIO_MODEL_REGISTRY[studioId];
  if (!entry) return null;
  return MODEL_STAGE_KEYS.map((modelId) => {
    const stage = entry[STAGE_SUFFIX_BY_MODEL[modelId]];
    const policy = MODEL_STAGE_POLICIES[modelId];
    return {
      modelId,
      label: stage.label,
      mainInput: stage.mainInput,
      enabled: stage.enabled,
      outputKind: stage.outputKind,
      upstreamModel: modelId === 'M2' ? 'M1' : modelId === 'M3' ? 'M2' : null,
      ...policy,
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

/** Snapshot for the public contract endpoint (no secrets, no user data). */
export function describeModelContract() {
  return {
    contractVersion: 1,
    stages: MODEL_STAGE_KEYS,
    stagePolicies: MODEL_STAGE_POLICIES,
    studios: Object.keys(STUDIO_MODEL_REGISTRY).map((studioId) => ({
      studioId,
      models: getStudioModels(studioId),
    })),
  };
}
