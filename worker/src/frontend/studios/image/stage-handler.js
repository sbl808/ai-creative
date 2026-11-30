// Image Studio — stage handler. Studio-owned mapping; shared kit owns browser fetch plumbing.
import { handlerScript } from '../../models/stage-handler-kit.js';

function mapImageStageInput(input) {
  const f = (input && input.fields) || {};
  const modelId = String((input && input.stage) || 'M1').toUpperCase();
  const payload = (input && input.upstream && input.upstream.payload) || {};
  const up = String(payload.text || payload.output || '').trim();

  if (modelId === 'M1') {
    if (!String(f.idea || '').trim()) throw new Error('idea_required');
    const idea = [String(f.idea || '').trim(), f.audience ? 'Audience: ' + f.audience : ''].filter(Boolean).join(String.fromCharCode(10));
    return { endpoint: '/api/studio/image/generate', body: { idea, type: f.imgType || '1' }, outputKind: 'image_brief' };
  }

  if (modelId === 'M2') {
    if (!up) throw new Error('approved_m1_required');
    return { endpoint: '/api/studio/image/prompt', body: { idea: up, type: f.imgType || '1' }, outputKind: 'image_prompt_set' };
  }

  if (modelId !== 'M3') throw new Error('invalid_stage');
  if (!up) throw new Error('approved_m2_required');
  return { endpoint: '/api/studio/image/ad-prompt', body: { prompt: up, type: f.imgType || '1' }, outputKind: 'image_production_plan' };
}

export function buildImageStageInput(input) {
  return mapImageStageInput(input || {});
}

export function stageHandlerScript() {
  return handlerScript('image', mapImageStageInput);
}
