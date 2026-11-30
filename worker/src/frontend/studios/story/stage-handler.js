// Story Studio — stage handler. Story owns its API mapping; the shared kit owns browser fetch plumbing.
import { handlerScript } from '../../models/stage-handler-kit.js';

function mapStoryStageInput(input) {
  const f = (input && input.fields) || {};
  const modelId = String((input && input.stage) || 'M1').toUpperCase();
  const upstreamPayload = (input && input.upstream && input.upstream.payload) || {};
  const upstreamText = String(upstreamPayload.text || upstreamPayload.output || '').trim();
  const type = String(upstreamPayload.type || f.storyType || '1');

  if (modelId === 'M1') {
    const idea = String(f.idea || '').trim();
    if (!idea) throw new Error('idea_required');
    return { endpoint: '/api/studio/story/generate', body: { idea, type: String(f.storyType || '1') }, outputKind: 'story_brief' };
  }

  if (modelId === 'M2') {
    if (!upstreamText) throw new Error('approved_m1_required');
    const newline = String.fromCharCode(10);
    const idea = '[Approved Brief]' + newline + upstreamText
      + (f.tone ? newline + 'Tone: ' + f.tone : '')
      + (f.length ? newline + 'Length: ' + f.length : '');
    return { endpoint: '/api/studio/story/generate', body: { idea, type }, outputKind: 'story_script' };
  }

  if (modelId !== 'M3') throw new Error('invalid_stage');
  if (!upstreamText) throw new Error('approved_m2_required');
  return {
    endpoint: '/api/studio/story/video',
    body: { story: upstreamText, type, style: f.style || 'Cinematic', workflow: f.workflow || 'story' },
    outputKind: 'video_plan_v1',
  };
}

export function buildStoryStageInput(input) {
  return mapStoryStageInput(input || {});
}

export function stageHandlerScript() {
  return handlerScript('story', mapStoryStageInput);
}
