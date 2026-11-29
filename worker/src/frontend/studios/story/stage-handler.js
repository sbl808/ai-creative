// Story Studio — stage handler (Phase B T9).
// Studio-owned mapping from stage fields + approved upstream to the Story APIs.
// Shared stage shell stays generic: it only calls window.AICS_STAGE_HANDLERS.story.
export function buildStoryStageInput({ stage, fields, upstream }) {
  const f = fields || {};
  const modelId = String(stage || 'M1').toUpperCase();
  const upstreamPayload = (upstream && upstream.payload) || {};
  const upstreamText = String(upstreamPayload.text || upstreamPayload.output || '').trim();
  const type = String(upstreamPayload.type || f.storyType || '1');

  if (modelId === 'M1') {
    const idea = String(f.idea || '').trim();
    if (!idea) throw new Error('idea_required');
    return { endpoint: '/api/studio/story/generate', body: { idea: idea, type: String(f.storyType || '1') }, outputKind: 'story_brief' };
  }

  if (modelId === 'M2') {
    if (!upstreamText) throw new Error('approved_m1_required');
    const idea = '[Approved Brief]\n' + upstreamText
      + (f.tone ? '\nTone: ' + f.tone : '')
      + (f.length ? '\nLength: ' + f.length : '');
    return { endpoint: '/api/studio/story/generate', body: { idea: idea, type: type }, outputKind: 'story_script' };
  }

  if (!upstreamText) throw new Error('approved_m2_required');
  return {
    endpoint: '/api/studio/story/video',
    body: { story: upstreamText, type: type, style: f.style || 'Cinematic', workflow: f.workflow || 'story' },
    outputKind: 'video_plan_v1',
  };
}

/** Browser: registers AICS_STAGE_HANDLERS.story.generate (contract name). */
export function stageHandlerScript() {
  return String.raw`(function () {
  window.AICS_STAGE_HANDLERS = window.AICS_STAGE_HANDLERS || {};
  window.AICS_STAGE_HANDLERS.story = window.AICS_STAGE_HANDLERS.story || {};
  window.AICS_STAGE_HANDLERS.story.generate = function (input) {
    var f = (input && input.fields) || {};
    var stage = String((input && input.stage) || 'M1').toUpperCase();
    var up = (input && input.upstream) || null;
    var upText = up && up.payload ? String(up.payload.text || up.payload.output || '').trim() : '';
    var token = '';
    try { token = localStorage.getItem('aics_token') || ''; } catch (error) { token = ''; }
    var endpoint = '/api/studio/story/generate';
    var body = {};
    if (stage === 'M1') {
      if (!String(f.idea || '').trim()) return Promise.reject(new Error('idea_required'));
      body = { idea: String(f.idea), type: String(f.storyType || '1') };
    } else if (stage === 'M2') {
      if (!upText) return Promise.reject(new Error('approved_m1_required'));
      body = { idea: '[Approved Brief]\n' + upText + (f.tone ? '\nTone: ' + f.tone : '') + (f.length ? '\nLength: ' + f.length : ''), type: String(up.payload && up.payload.type ? up.payload.type : '1') };
    } else {
      if (!upText) return Promise.reject(new Error('approved_m2_required'));
      endpoint = '/api/studio/story/video';
      body = { story: upText, type: '1', style: f.style || 'Cinematic', workflow: f.workflow || 'story' };
    }
    return fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token },
      body: JSON.stringify(body)
    }).then(function (response) {
      return response.json().catch(function () { return { ok: false, error: 'invalid_response' }; });
    }).then(function (data) {
      if (!data || data.error) throw new Error((data && (data.error || data.detail)) || 'story_error');
      return { text: String(data.output || data.story || data.result || ''), meta: data };
    });
  };
})();`;
}
