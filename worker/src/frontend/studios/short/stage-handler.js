// Short Studio — stage handler. Studio-owned mapping; shared kit owns browser fetch plumbing.
import { handlerScript } from '../../models/stage-handler-kit.js';

function mapShortStageInput(input) {
  const f = (input && input.fields) || {};
  const modelId = String((input && input.stage) || 'M1').toUpperCase();
  const payload = (input && input.upstream && input.upstream.payload) || {};
  const up = String(payload.text || payload.output || '').trim();
  const compose = (lines) => lines.filter(Boolean).join(String.fromCharCode(10));

  if (modelId === 'M1') {
    if (!String(f.idea || '').trim()) throw new Error('idea_required');
    const idea = compose([String(f.idea || '').trim(), f.audience ? 'Audience: ' + f.audience : '', f.mainMsg ? 'Main message: ' + f.mainMsg : '']);
    return { endpoint: '/api/studio/short/generate', body: { idea, type: f.shortType || '1', duration: f.duration || '30' }, outputKind: 'short_brief' };
  }

  if (modelId === 'M2') {
    if (!up) throw new Error('approved_m1_required');
    return { endpoint: '/api/studio/short/revise', body: { currentShort: up, instruction: f.duration ? 'Duration: ' + f.duration : '' }, outputKind: 'short_script' };
  }

  if (modelId !== 'M3') throw new Error('invalid_stage');
  if (!up) throw new Error('approved_m2_required');
  return {
    endpoint: '/api/studio/short/video',
    body: { prompt: up, aspectRatio: f.ratio || '9:16', duration: f.duration || '30' },
    outputKind: 'video_plan_v1',
  };
}

export function buildShortStageInput(input) {
  return mapShortStageInput(input || {});
}

export function stageHandlerScript() {
  return handlerScript('short', mapShortStageInput);
}
