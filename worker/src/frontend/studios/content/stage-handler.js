// Content Studio — stage handler (Phase B T10). Studio-owned mapping to the Content APIs.
// Contract: window.AICS_STAGE_HANDLERS.content.generate({ stage, fields, upstream }).
import { handlerScript, upstreamTextOf, composeIdea } from '../../models/stage-handler-kit.js';

export function buildContentStageInput({ stage, fields, upstream }) {
  const f = fields || {};
  const modelId = String(stage || 'M1').toUpperCase();
  const up = upstreamTextOf(upstream);

  if (modelId === 'M1') {
    const idea = composeIdea([
      String(f.idea || '').trim(),
      f.audience ? 'Audience: ' + f.audience : '',
      f.tone ? 'Tone: ' + f.tone : '',
      f.language ? 'Language: ' + f.language : '',
    ]);
    if (!String(f.idea || '').trim()) throw new Error('idea_required');
    return {
      endpoint: '/api/studio/content/generate',
      body: { idea: idea, contentType: f.contentType || 'Social Media Post', platform: f.platform || 'Facebook', goal: f.goal || '', cta: f.cta || '' },
      outputKind: 'content_brief',
    };
  }

  if (modelId === 'M2') {
    if (!up) throw new Error('approved_m1_required');
    const instruction = [f.length ? 'Length: ' + f.length : '', f.goal ? 'Goal: ' + f.goal : ''].filter(Boolean).join(' | ');
    return { endpoint: '/api/studio/content/revise', body: { originalContent: up, instruction: instruction }, outputKind: 'content_script' };
  }

  if (!up) throw new Error('approved_m2_required');
  return { endpoint: '/api/studio/content/video', body: { idea: up, type: f.videoType || 'Social Short' }, outputKind: 'video_plan_v1' };
}

/** Browser: registers AICS_STAGE_HANDLERS.content.generate. */
export function stageHandlerScript() {
  const mapper = function (input) {
    var f = (input && input.fields) || {};
    var stage = String((input && input.stage) || 'M1').toUpperCase();
    var payload = (input && input.upstream && input.upstream.payload) || {};
    var up = String(payload.text || payload.output || '').trim();
    function compose(lines) { return lines.filter(function (l) { return !!l; }).join('\n'); }

    if (stage === 'M1') {
      var idea = compose([String(f.idea || '').trim(), f.audience ? 'Audience: ' + f.audience : '', f.tone ? 'Tone: ' + f.tone : '', f.language ? 'Language: ' + f.language : '']);
      if (!String(f.idea || '').trim()) throw new Error('idea_required');
      return { endpoint: '/api/studio/content/generate', body: { idea: idea, contentType: f.contentType || 'Social Media Post', platform: f.platform || 'Facebook', goal: f.goal || '', cta: f.cta || '' } };
    }
    if (stage === 'M2') {
      if (!up) throw new Error('approved_m1_required');
      var instruction = [f.length ? 'Length: ' + f.length : '', f.goal ? 'Goal: ' + f.goal : ''].filter(function (x) { return !!x; }).join(' | ');
      return { endpoint: '/api/studio/content/revise', body: { originalContent: up, instruction: instruction } };
    }
    if (!up) throw new Error('approved_m2_required');
    return { endpoint: '/api/studio/content/video', body: { idea: up, type: f.videoType || 'Social Short' } };
  };
  return handlerScript('content', mapper);
}
