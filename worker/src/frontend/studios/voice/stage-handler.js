// Voice Studio — stage handler. Studio-owned mapping; shared kit owns browser fetch plumbing.
import { handlerScript } from '../../models/stage-handler-kit.js';

function mapVoiceStageInput(input) {
  const f = (input && input.fields) || {};
  const modelId = String((input && input.stage) || 'M1').toUpperCase();
  const payload = (input && input.upstream && input.upstream.payload) || {};
  const up = String(payload.text || payload.output || '').trim();

  if (modelId === 'M1') {
    if (!String(f.text || '').trim()) throw new Error('text_required');
    return { endpoint: '/api/studio/voice/tts', body: { text: String(f.text), voiceName: f.voiceName || 'Kore', type: f.language || 'my' }, outputKind: 'voice_brief' };
  }

  if (modelId === 'M2') {
    if (!up) throw new Error('approved_m1_required');
    return { endpoint: '/api/studio/voice/tts', body: { text: up, voiceName: f.voiceName || 'Kore', type: f.language || 'my' }, outputKind: 'voice_script' };
  }

  if (modelId !== 'M3') throw new Error('invalid_stage');
  if (!up) throw new Error('approved_m2_required');
  return { endpoint: '/api/studio/voice/tts', body: { text: up, voiceName: f.voiceNamePlan || f.voiceName || 'Kore', type: f.language || 'my' }, outputKind: 'voice_production_plan' };
}

export function buildVoiceStageInput(input) {
  return mapVoiceStageInput(input || {});
}

export function stageHandlerScript() {
  return handlerScript('voice', mapVoiceStageInput);
}
