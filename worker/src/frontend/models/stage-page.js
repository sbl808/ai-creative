// Shared stage page template (T3) — one page per Model stage (/app/<studio>/<m1|m2|m3>).
// Presentation only: no IndexedDB, no fetch. Behavior lives in stage-ui.js (T6).
import { renderSidebar } from '../shared.js';
import { modelsStorageScript } from '../storage/models.js';
import { storageErrorsScript } from '../storage/storage-errors.js';
import { storageOwnerScript } from '../storage/storage-owner.js';
import { databaseScript } from '../storage/database.js';
import { draftsRepositoryScript } from '../storage/repositories/drafts.js';
import { studioDraftsAdapterScript } from '../storage/studio-drafts.js';
import { stageRestoreScript } from './stage-restore.js';
import { modelClientScript } from './client.js';
import { stageUiScript } from './stage-ui.js';
import { planClientScript } from './plan-client.js';
import { normalizeStageConfig } from './stage-schema.js';
import {
  MODEL_SHELL_CSS, renderModelHeader, renderWorkflowNav, renderModelSelect,
  renderStageLock, renderStageFields, renderAdvancedSection, renderCommandBar,
  renderResultPane, renderPlanSection,
} from './model-shell.js';

export const STAGE_PAGE_CSS = `
.aics-stage-wrap{max-width:900px;margin:0 auto;padding:16px 14px 40px;display:flex;flex-direction:column;gap:14px}
.aics-stage-title{margin:0;font-size:19px;font-weight:700;color:#e2e8f0}
.aics-stage-sub{margin:0;font-size:12.5px;line-height:1.6;color:#94a3b8}
.aics-stage-back{align-self:flex-start;display:inline-flex;align-items:center;gap:6px;min-height:44px;padding:8px 12px;border-radius:10px;border:1px solid rgba(148,163,184,.25);color:#cbd5e1;font-size:12.5px;font-weight:600;text-decoration:none}
.aics-stage-plans{display:flex;flex-direction:column;gap:10px}
@media (min-width:768px){.aics-stage-wrap{padding:22px 24px 48px}}
`;

function escapeHtml(value) {
  return String(value === undefined || value === null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * config = {
 *   title, subtitle,
 *   fields:   [ … ]   // M1 only
 *   advanced: [ { title, fields } ]   // M2/M3 stage params
 *   plans:    [ { planId, label, attachedTo } ]
 *   emptyHint
 * }
 */
export function renderStagePage({
  studioId, studioName, stage, models, config, states, plans, stageRoutes, handlerScript,
}) {
  const modelId = String(stage || '').toUpperCase();
  const cfg = normalizeStageConfig(config, { stage: modelId });
  const model = (models || []).find((entry) => entry.modelId === modelId) || null;
  const st = states || {};
  const planList = plans || cfg.plans || [];
  const routes = stageRoutes || {};

  const body = '<div class="aics-stage-wrap">'
    + '<a class="aics-stage-back" href="' + escapeHtml(routes.home || ('/app/' + studioId)) + '">&larr; '
    + escapeHtml(studioName || studioId) + '</a>'
    + '<div><h1 class="aics-stage-title">' + escapeHtml(cfg.title || (modelId + ' · ' + (model ? model.label : 'Stage'))) + '</h1>'
    + '<p class="aics-stage-sub">' + escapeHtml(cfg.subtitle || (studioName || studioId) + ' · Universal Model ' + modelId.replace('M', '')) + '</p></div>'
    + (models ? renderModelSelect({ models, activeModel: modelId }) : '')
    + renderWorkflowNav({ models: models || [], activeModel: modelId, states: st })
    + '<section class="aics-model-section">'
    + renderStageLock({ modelId, upstreamLabel: cfg.upstreamLabel || 'M1', stale: st[modelId] === 'stale' })
    + renderStageFields({ modelId, fields: cfg.fields })
    + renderAdvancedSection({ groups: cfg.advanced, open: false })
    + renderResultPane({ modelId, outputKind: model ? model.outputKind : '', artifact: cfg.artifact, emptyHint: cfg.emptyHint })
    + (planList.length
      ? '<div class="aics-stage-plans">' + planList.map((plan) => renderPlanSection(plan)).join('') + '</div>'
      : '')
    + renderCommandBar({
      canGenerate: cfg.canGenerate === undefined ? true : cfg.canGenerate,
      canApprove: !!cfg.canApprove,
      approved: st[modelId] === 'approved',
      note: cfg.note || '',
    })
    + '</section></div>';

  const navScript = '<script>(function(){var s=document.querySelector("[data-model-select]");'
    + 'if(!s)return;s.addEventListener("change",function(){if(s.value)location.href="/app/'
    + String(studioId).replace(/"/g, '') + '/"+s.value.toLowerCase();});})();</script>';

  return '<!DOCTYPE html>\n<html lang="my">\n<head>\n<meta charset="UTF-8">\n'
    + '<meta name="viewport" content="width=device-width, initial-scale=1.0">\n'
    + '<title>' + escapeHtml((cfg.title || (studioId + ' ' + modelId)) + ' — AI Creative Studio') + '</title>\n'
    + '<style>' + MODEL_SHELL_CSS + STAGE_PAGE_CSS
    + 'body{margin:0;font-family:"Noto Sans Myanmar","Roboto","Segoe UI",Arial,sans-serif;background:var(--aics-bg,#0b1020);color:var(--aics-text,#edf2fa);font-size:14px;line-height:1.6}'
    + '</style>\n</head>\n'
    + '<body data-studio="' + escapeHtml(studioId) + '" data-stage="' + escapeHtml(modelId) + '" data-output-kind="' + escapeHtml(model ? model.outputKind : '') + '">'
    + '<div class="aics-app"><header class="header aics-header"><div class="aics-brand"><span class="aics-title">'
    + escapeHtml(studioName || studioId) + '</span></div></header>'
    + '<div class="layout">' + renderSidebar(studioId, { variant: 'studio' })
    + '<main class="main aics-main">' + body + '</main></div></div>\n'
    + '<script>' + storageErrorsScript() + databaseScript() + storageOwnerScript() + draftsRepositoryScript() + studioDraftsAdapterScript() + modelsStorageScript() + modelClientScript() + planClientScript() + String(handlerScript || '') + stageUiScript() + stageRestoreScript() + '</script>\n'
    + navScript + '\n</body>\n</html>';
}
