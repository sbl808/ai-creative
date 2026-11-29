// Short Studio — stage handler (Phase B T10). Studio-owned mapping to the Short APIs.
// Contract: window.AICS_STAGE_HANDLERS.short.generate({ stage, fields, upstream }).
import { handlerScript, upstreamTextOf, composeIdea } from '../../models/stage-handler-kit.js';

export function buildShortStageInput({ stage, fields, upstream }) {
  const f = fields || {};
  const modelId = String(stage || 'M1').toUpperCase();
  const up = upstreamTextOf(upstream);

  if (modelId === 'M1') {
    if (!String(f.idea || '').trim()) throw new Error('idea_required');
    const idea = composeIdea([String(f.idea || '').trim(), f.audience ? 'Audience: ' + f.audience : '', f.mainMsg ? 'Main message: ' + f.mainMsg : '']);
    return { endpoint: '/api/studio/short/generate', body: { idea: idea, type: f.shortType || '1', duration: f.duration || '30' }, outputKind: 'story_brief' };
  }

  if (modelId === 'M2') {
    if (!up) throw new Error('approved_m1_required');
    return { endpoint: '/api/studio/short/revise', body: { currentShort: up, instruction: f.duration ? 'Duration: ' + f.duration : '' }, outputKind: 'story_script' };
  }

  if (!up) throw new Error('approved_m2_required');
  return {
    endpoint: '/api/studio/short/video',
    body: { prompt: up, aspectRatio: f.ratio || '9:16', duration: f.duration || '30', videoStyle: f.ratio ? '' : '' },
    outputKind: 'video_plan_v1',
  };
}

/** Browser: registers AICS_STAGE_HANDLERS.short.generate. */
export function stageHandlerScript() {
  const mapper = function (input) {
    var f = (input && input.fields) || {};
    var stage = String((input && input.stage) || 'M1').toUpperCase();
    var payload = (input && input.upstream && input.upstream.payload) || {};
    var up = String(payload.text || payload.output || '').trim();
    function compose(lines) { return lines.filter(function (l) { return !!l; }).join('\n'); }

    if (stage === 'M1') {
      if (!String(f.idea || '').trim()) throw new Error('idea_required');
      var idea = compose([String(f.idea || '').trim(), f.audience ? 'Audience: ' + f.audience : '', f.mainMsg ? 'Main message: ' + f.mainMsg : '']);
      return { endpoint: '/api/studio/short/generate', body: { idea: idea, type: f.shortType || '1', duration: f.duration || '30' } };
    }
    if (stage === 'M2') {
      if (!up) throw new Error('approved_m1_required');
      return { endpoint: '/api/studio/short/revise', body: { currentShort: up, instruction: f.duration ? 'Duration: ' + f.duration : '' } };
    }
    if (!up) throw new Error('approved_m2_required');
    return { endpoint: '/api/studio/short/video', body: { prompt: up, aspectRatio: f.ratio || '9:16', duration: f.duration || '30' } };
  };
  return handlerScript('short', mapper);
}
