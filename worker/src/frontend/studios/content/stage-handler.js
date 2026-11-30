// Content Studio — stage handler. Studio-owned mapping; shared kit owns browser fetch plumbing.
import { handlerScript } from '../../models/stage-handler-kit.js';

function mapContentStageInput(input) {
  const f = (input && input.fields) || {};
  const modelId = String((input && input.stage) || 'M1').toUpperCase();
  const payload = (input && input.upstream && input.upstream.payload) || {};
  const up = String(payload.text || payload.output || '').trim();
  const compose = (lines) => lines.filter(Boolean).join(String.fromCharCode(10));

  if (modelId === 'M1') {
    const idea = compose([
      String(f.idea || '').trim(),
      f.audience ? 'Audience: ' + f.audience : '',
      f.tone ? 'Tone: ' + f.tone : '',
      f.language ? 'Language: ' + f.language : '',
    ]);
    if (!String(f.idea || '').trim()) throw new Error('idea_required');
    return {
      endpoint: '/api/studio/content/generate',
      body: { idea, contentType: f.contentType || 'Social Media Post', platform: f.platform || 'Facebook', goal: f.goal || '', cta: f.cta || '' },
      outputKind: 'content_brief',
    };
  }

  if (modelId === 'M2') {
    if (!up) throw new Error('approved_m1_required');
    const instruction = [f.length ? 'Length: ' + f.length : '', f.goal ? 'Goal: ' + f.goal : ''].filter(Boolean).join(' | ');
    return { endpoint: '/api/studio/content/revise', body: { originalContent: up, instruction }, outputKind: 'content_script' };
  }

  if (modelId !== 'M3') throw new Error('invalid_stage');
  if (!up) throw new Error('approved_m2_required');
  return { endpoint: '/api/studio/content/video', body: { idea: up, type: f.videoType || 'Social Short' }, outputKind: 'video_plan_v1' };
}

export function buildContentStageInput(input) {
  return mapContentStageInput(input || {});
}

export function stageHandlerScript() {
  return handlerScript('content', mapContentStageInput);
}
