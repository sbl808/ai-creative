// Image Studio — stage handler (Phase B T10). Studio-owned mapping to the Image APIs.
// Contract: window.AICS_STAGE_HANDLERS.image.generate({ stage, fields, upstream }).
import { handlerScript, upstreamTextOf, composeIdea } from '../../models/stage-handler-kit.js';

export function buildImageStageInput({ stage, fields, upstream }) {
  const f = fields || {};
  const modelId = String(stage || 'M1').toUpperCase();
  const up = upstreamTextOf(upstream);

  if (modelId === 'M1') {
    if (!String(f.idea || '').trim()) throw new Error('idea_required');
    const idea = composeIdea([String(f.idea || '').trim(), f.audience ? 'Audience: ' + f.audience : '']);
    return { endpoint: '/api/studio/image/generate', body: { idea: idea, type: f.imgType || '1' }, outputKind: 'image_brief' };
  }

  if (modelId === 'M2') {
    if (!up) throw new Error('approved_m1_required');
    return { endpoint: '/api/studio/image/prompt', body: { idea: up, type: f.imgType || '1' }, outputKind: 'image_prompt_set' };
  }

  if (!up) throw new Error('approved_m2_required');
  return { endpoint: '/api/studio/image/ad-prompt', body: { prompt: up, type: f.imgType || '1' }, outputKind: 'image_production_plan' };
}

/** Browser: registers AICS_STAGE_HANDLERS.image.generate. */
export function stageHandlerScript() {
  const mapper = function (input) {
    var f = (input && input.fields) || {};
    var stage = String((input && input.stage) || 'M1').toUpperCase();
    var payload = (input && input.upstream && input.upstream.payload) || {};
    var up = String(payload.text || payload.output || '').trim();
    function compose(lines) { return lines.filter(function (l) { return !!l; }).join('\n'); }

    if (stage === 'M1') {
      if (!String(f.idea || '').trim()) throw new Error('idea_required');
      var idea = compose([String(f.idea || '').trim(), f.audience ? 'Audience: ' + f.audience : '']);
      return { endpoint: '/api/studio/image/generate', body: { idea: idea, type: f.imgType || '1' } };
    }
    if (stage === 'M2') {
      if (!up) throw new Error('approved_m1_required');
      return { endpoint: '/api/studio/image/prompt', body: { idea: up, type: f.imgType || '1' } };
    }
    if (!up) throw new Error('approved_m2_required');
    return { endpoint: '/api/studio/image/ad-prompt', body: { prompt: up, type: f.imgType || '1' } };
  };
  return handlerScript('image', mapper);
}
