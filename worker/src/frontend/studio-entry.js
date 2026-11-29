// AI Creative Studio — Studio entry routing (R1)
// ----------------------------------------------
// Single source of truth for "where does a Studio card / link land".
//
// A Studio enters the new M1 → M2 → M3 flow only when its M1 stage is enabled
// in the model registry. Everything else (e.g. Subtitle, whose three stages are
// still switched off) keeps its legacy single page — we never send a user to a
// route that would 404 just because the new flow exists.
//
// Handoff surfaces (Ideas → Studio, History → Draft) keep using the legacy
// pages for now: AICS_HANDOFFS / AICS_STUDIO_DRAFTS are only consumed there.
// Switching them is the follow-up task (stage pages must read those stores first).
import { STUDIO_REGISTRY } from '../config/studios.js';
import { getStudioModels } from '../models/registry.js';

/** Studios that have an enabled M1 stage, i.e. can start the M1 → M2 → M3 flow. */
export function stageReadyStudios() {
  return Object.keys(STUDIO_REGISTRY).filter((slug) => {
    const studio = STUDIO_REGISTRY[slug];
    if (!studio || studio.enabled !== true) return false;
    const models = getStudioModels(slug) || [];
    return models.some((entry) => entry.modelId === 'M1' && entry.enabled === true);
  });
}

/** Route to open for a Studio id: the M1 stage when ready, else the legacy page. */
export function studioEntryPath(slug) {
  const id = String(slug == null ? '' : slug).toLowerCase();
  const studio = STUDIO_REGISTRY[id];
  if (!studio) return '/app';
  if (stageReadyStudios().indexOf(id) === -1) return studio.route;
  return studio.route.replace(/\/+$/, '') + '/m1';
}

/**
 * Browser-friendly table { studioId: entryPath } for every registered Studio.
 * Inlined into page scripts so the client never hardcodes studio lists.
 */
export function studioEntryMap() {
  const map = {};
  Object.keys(STUDIO_REGISTRY).forEach((slug) => {
    map[slug] = studioEntryPath(slug);
  });
  return map;
}
