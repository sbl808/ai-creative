// Studio → Universal Model mapping (Phase 3).
// Declarative only: Studios read these flags to decide which stages to render.
// Adding a Studio here is the only change needed to opt into the 3-model flow.
export const STUDIO_MODEL_REGISTRY = Object.freeze({
  story: {
    m1: { label: 'Story Input', mainInput: true, outputKind: 'story_brief' },
    m2: { label: 'Story Script', mainInput: false, outputKind: 'story_script' },
    m3: { label: 'Video Plan', mainInput: false, outputKind: 'video_plan_v1' },
  },
  content: {
    m1: { label: 'Content Input', mainInput: true, outputKind: 'content_brief' },
    m2: { label: 'Content Script', mainInput: false, outputKind: 'content_script' },
    m3: { label: 'Video Plan', mainInput: false, outputKind: 'video_plan_v1' },
  },
  short: {
    m1: { label: 'Short Input', mainInput: true, outputKind: 'short_brief' },
    m2: { label: 'Short Script', mainInput: false, outputKind: 'short_script' },
    m3: { label: 'Video Plan', mainInput: false, outputKind: 'video_plan_v1' },
  },
  image: {
    m1: { label: 'Image Input', mainInput: true, outputKind: 'image_brief' },
    m2: { label: 'Prompt Set', mainInput: false, outputKind: 'image_prompt_set' },
    m3: { label: 'Image Plan', mainInput: false, outputKind: 'image_production_plan' },
  },
  voice: {
    m1: { label: 'Voice Input', mainInput: true, outputKind: 'voice_brief' },
    m2: { label: 'Voice Script', mainInput: false, outputKind: 'voice_script' },
    m3: { label: 'Voice Plan', mainInput: false, outputKind: 'voice_production_plan' },
  },
  subtitle: {
    m1: { label: 'Subtitle Input', mainInput: true, outputKind: 'subtitle_source' },
    m2: { label: 'Transcript', mainInput: false, outputKind: 'transcript_script' },
    m3: { label: 'Subtitle Plan', mainInput: false, outputKind: 'subtitle_production_plan' },
  },
  shop: {
    m1: { label: 'Product Input', mainInput: true, outputKind: 'product_brief' },
    m2: { label: 'Product Script', mainInput: false, outputKind: 'shop_script' },
    m3: { label: 'Product Video Plan', mainInput: false, outputKind: 'video_plan_v1' },
  },
});

export const MODEL_STAGE_KEYS = Object.freeze(['M1', 'M2', 'M3']);

export function getStudioModels(studioId) {
  const entry = STUDIO_MODEL_REGISTRY[studioId];
  if (!entry) return null;
  return MODEL_STAGE_KEYS.map((modelId) => {
    const stage = entry[modelId.toLowerCase()];
    return {
      modelId,
      label: stage.label,
      mainInput: stage.mainInput,
      outputKind: stage.outputKind,
      upstreamModel: modelId === 'M2' ? 'M1' : modelId === 'M3' ? 'M2' : null,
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
    studios: Object.keys(STUDIO_MODEL_REGISTRY).map((studioId) => ({
      studioId,
      models: getStudioModels(studioId),
    })),
  };
}
