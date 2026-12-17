// AI Creative Studio — Studio Pages lazy loader (V2 refactor, rule 10)
// -------------------------------------------------------------------
// Each Studio's page code is loaded ONLY when that studio is opened.
// Dynamic import with static literal specifiers is bundled by wrangler and
// defers module evaluation/parse to first use (no behavior change; the same
// HTML string is produced as before — byte-identical, verified by
// scripts/verify-split.mjs).
//
// API contract unchanged: same routes, same HTML output, same responses.
import { getStudio } from '../config/studios.js';
import { getStudioModels } from '../models/registry.js';
import { renderStagePage, renderPlanAreaPage } from './models/stage-page.js';

export const STUDIO_LOADERS = {
  story: () => import('./studios/story/page.js'),
  'story-video-plan': () => import('./studios/story-video-plan/page.js'),
  content: () => import('./studios/content/page.js'),
  short: () => import('./studios/short/page.js'),
  image: () => import('./studios/image/page.js'),
  voice: () => import('./studios/voice/page.js'),
  subtitle: () => import('./studios/subtitle/page.js'),
  shop: () => import('./studios/shop/page.js'),
};

/**
 * Returns the studio page HTML (string) for a studio slug, or null when the
 * slug is not a registered studio. Never throws for unknown slugs.
 *
 * NOTE (Phase 1 — loader error contract): a KNOWN studio whose module fails to
 * load must NOT be reported as "unknown". Import errors are intentionally NOT
 * swallowed here — they propagate to index.js, which maps them to
 * 500 STUDIO_PAGE_LOAD_FAILED (with server-side logging of slug + message +
 * error id). Unknown slugs still return null → 404 STUDIO_NOT_FOUND.
 */
export async function getStudioPage(slug) {
  const loader = STUDIO_LOADERS[slug];
  if (!loader) return null;
  const mod = await loader();
  return (mod && mod.default) || null;
}

// ---- Stage pages (T3): /app/<studio>/<m1|m2|m3> -------------------------
// Per-studio stage config is imported lazily, so a Studio without a stages.js
// still serves a valid (generic) stage page. Studio-to-studio imports are
// forbidden: each loader points only at that Studio's own folder.
export const STAGE_KEYS = ['m1', 'm2', 'm3'];

export const STAGE_CONFIG_LOADERS = {
  story: () => import('./studios/story/stages.js'),
  content: () => import('./studios/content/stages.js'),
  short: () => import('./studios/short/stages.js'),
  shop: () => import('./studios/shop/stages.js'),
  image: () => import('./studios/image/stages.js'),
  voice: () => import('./studios/voice/stages.js'),
};

// Per-studio browser handler (studio-owned). Absent studio → page still renders,
// Generate simply reports that no handler is wired yet (no fake output).
export const STAGE_HANDLER_LOADERS = {
  story: () => import('./studios/story/stage-handler.js'),
  content: () => import('./studios/content/stage-handler.js'),
  short: () => import('./studios/short/stage-handler.js'),
  shop: () => import('./studios/shop/stage-handler.js'),
  image: () => import('./studios/image/stage-handler.js'),
  voice: () => import('./studios/voice/stage-handler.js'),
};

/**
 * Returns the stage page HTML for (studio, stage), or null when the stage key
 * is unknown or the stage is switched off in the registry (no guessing).
 */
export async function getStagePage(slug, stage) {
  const studio = getStudio(slug);
  if (!studio) return null;
  const stageKey = String(stage || '').toLowerCase();
  if (STAGE_KEYS.indexOf(stageKey) === -1) return null;

  const models = getStudioModels(slug);
  // Active Workspace exposes M1/M2 only; legacy M3 artifacts remain stored.
  const workspaceModels = (models || []).filter((entry) => entry.modelId === 'M1' || entry.modelId === 'M2');
  const model = workspaceModels.find((entry) => entry.modelId === stageKey.toUpperCase());
  if (!model || model.enabled !== true) return null;

  const loader = STAGE_CONFIG_LOADERS[slug];
  let config = null;
  if (loader) {
    const mod = await loader();
    config = (mod && (mod.STAGES && mod.STAGES[stageKey])) || (mod && mod.default && mod.default[stageKey]) || null;
  }

  const handlerLoader = STAGE_HANDLER_LOADERS[slug];
  let handlerScript = '';
  if (handlerLoader) {
    const handlerMod = await handlerLoader();
    if (handlerMod && typeof handlerMod.stageHandlerScript === 'function') handlerScript = handlerMod.stageHandlerScript();
  }

  return renderStagePage({
    studioId: slug,
    studioName: studio.name,
    stage: stageKey,
    models: workspaceModels,
    config,
    states: {},
    stageRoutes: { home: '/app', workspace: '/app/' + slug + '/workspace' },
    handlerScript,
  });
}


// ---- Shared Workspace (T-01) ---------------------------------------------
const WORKSPACE_PLAN_TYPES = Object.freeze({
  story: 'video', content: 'video', short: 'video', shop: 'video',
  image: 'image', voice: 'voice', subtitle: 'subtitle',
});
const WORKSPACE_PLAN_LABELS = Object.freeze({
  video: 'Video Plan', image: 'Image Plan', voice: 'Voice Plan', subtitle: 'Subtitle Plan',
});

/** Map old stage URLs to the canonical Workspace area. */
export function resolveLegacyWorkspaceArea(stage) {
  const key = String(stage || '').toLowerCase();
  if (key === 'm1' || key === 'm2') return key;
  if (key === 'm3') return 'plan';
  return null;
}

/** Render the canonical Workspace route with M1, M2, and Independent Plan Area. */
export async function getWorkspacePage(slug, area) {
  const studio = getStudio(slug);
  if (!studio) return null;
  const requested = String(area || '').toLowerCase();
  const activeArea = ['m1', 'm2', 'plan'].indexOf(requested) >= 0 ? requested : 'm1';
  if (activeArea === 'plan') {
    const planType = WORKSPACE_PLAN_TYPES[slug];
    if (!planType) return null;
    return renderPlanAreaPage({
      studioId: slug, studioName: studio.name, planType,
      planLabel: WORKSPACE_PLAN_LABELS[planType],
      workspaceBase: '/app/' + slug + '/workspace',
    });
  }
  return getStagePage(slug, activeArea);
}
