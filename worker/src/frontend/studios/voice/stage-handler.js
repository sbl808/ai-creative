// Voice Studio — stage handler (Phase B T10). Studio-owned mapping to the Voice APIs.
// Contract: window.AICS_STAGE_HANDLERS.voice.generate({ stage, fields, upstream }).
import { handlerScript, upstreamTextOf, composeIdea } from '../../models/stage-handler-kit.js';

export function buildVoiceStageInput({ stage, fields, upstream }) {
  const f = fields || {};
  const modelId = String(stage || 'M1').toUpperCase();
  const up = upstreamTextOf(upstream);

  if (modelId === 'M1') {
    if (!String(f.text || '').trim()) throw new Error('text_required');
    return { endpoint: '/api/studio/voice/tts', body: { text: String(f.text), voiceName: f.voiceName || 'Kore', type: f.language || 'my' }, outputKind: 'voice_brief' };
  }

  if (modelId === 'M2') {
    if (!up) throw new Error('approved_m1_required');
    return { endpoint: '/api/studio/voice/tts', body: { text: up, voiceName: f.voiceName || 'Kore', type: f.language || 'my' }, outputKind: 'voice_script' };
  }

  if (!up) throw new Error('approved_m2_required');
  return { endpoint: '/api/studio/voice/tts', body: { text: up, voiceName: f.voiceNamePlan || f.voiceName || 'Kore', type: f.language || 'my' }, outputKind: 'voice_production_plan' };
}

/** Browser: registers AICS_STAGE_HANDLERS.voice.generate. */
export function stageHandlerScript() {
  const mapper = function (input) {
    var f = (input && input.fields) || {};
    var stage = String((input && input.stage) || 'M1').toUpperCase();
    var payload = (input && input.upstream && input.upstream.payload) || {};
    var up = String(payload.text || payload.output || '').trim();
    function compose(lines) { return lines.filter(function (l) { return !!l; }).join('\n'); }

    if (stage === 'M1') {
      if (!String(f.text || '').trim()) throw new Error('text_required');
      return { endpoint: '/api/studio/voice/tts', body: { text: String(f.text), voiceName: f.voiceName || 'Kore', type: f.language || 'my' } };
    }
    if (stage === 'M2') {
      if (!up) throw new Error('approved_m1_required');
      return { endpoint: '/api/studio/voice/tts', body: { text: up, voiceName: f.voiceName || 'Kore', type: f.language || 'my' } };
    }
    if (!up) throw new Error('approved_m2_required');
    return { endpoint: '/api/studio/voice/tts', body: { text: up, voiceName: f.voiceNamePlan || f.voiceName || 'Kore', type: f.language || 'my' } };
  };
  return handlerScript('voice', mapper);
}
