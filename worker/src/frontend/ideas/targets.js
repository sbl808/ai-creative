// Idea Workspace → Studio target registry.
// ------------------------------------------------------------
// Single source for "which Studio an idea can be handed to", in which order,
// and whether that Studio is ready to receive it. UI, server validation and
// tests all read this file instead of keeping their own lists.
//
// Browser-safe: plain data and pure functions only (no DOM, storage or network).
import { STUDIO_REGISTRY, STUDIO_ORDER } from '../../config/studios.js';
import {
  STUDIO_HANDOFF_CONTRACT_VERSION,
  STUDIO_HANDOFF_TARGETS,
} from '../../core/contracts/studio-handoff.js';

const HANDOFF_TARGET_IDS = new Set(STUDIO_HANDOFF_TARGETS.map((studio) => studio.id));

// Stage readiness is a product decision, kept beside the target list instead of
// scattered through the UI. Subtitle stays off until its M1–M3 pilot is approved.
const STAGE_READY = Object.freeze({
  story: true,
  content: true,
  short: true,
  image: true,
  voice: true,
  shop: true,
  subtitle: false,
});

function isReady(target) {
  return target.canReceiveHandoff === true && target.stageReady === true;
}

export const IDEA_TARGETS = Object.freeze(
  STUDIO_ORDER
    .filter((id) => STUDIO_REGISTRY[id] && STUDIO_REGISTRY[id].enabled === true)
    .map((id) => {
      const studio = STUDIO_REGISTRY[id];
      const canReceiveHandoff = HANDOFF_TARGET_IDS.has(id);
      const stageReady = STAGE_READY[id] === true;
      const transport = !canReceiveHandoff || !stageReady
        ? 'none'
        : (id === 'story' ? 'handoff-record' : 'draft');
      const reason = !canReceiveHandoff
        ? 'handoff_not_supported'
        : (!stageReady ? 'stage_not_ready' : null);
      return Object.freeze({
        id,
        label: studio.name,
        route: studio.route,
        canReceiveHandoff,
        stageReady,
        transport,
        reason,
      });
    }),
);

const BY_ID = new Map(IDEA_TARGETS.map((target) => [target.id, target]));

export function listIdeaTargets() {
  return IDEA_TARGETS;
}

export function getIdeaTarget(id) {
  return BY_ID.get(String(id == null ? '' : id).toLowerCase()) || null;
}

export function isIdeaTargetReady(id) {
  const target = getIdeaTarget(id);
  return !!target && isReady(target);
}

/** Studios the AI may suggest and the server may accept as `suggestedStudio`. */
export function listSuggestableStudioIds() {
  return IDEA_TARGETS.filter(isReady).map((target) => target.id);
}

/** Studios the UI may offer as a handoff destination right now. */
export function listHandoffTargetIds() {
  return IDEA_TARGETS.filter(isReady).map((target) => target.id);
}

/** Public view injected into the Idea Workspace page (no server data). */
export function ideaTargetView() {
  return {
    contractVersion: STUDIO_HANDOFF_CONTRACT_VERSION,
    targets: IDEA_TARGETS.map((target) => ({
      id: target.id,
      label: target.label,
      route: target.route,
      transport: target.transport,
      reason: target.reason,
    })),
  };
}
