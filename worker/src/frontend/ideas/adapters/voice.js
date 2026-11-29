// Idea → Voice Studio draft adapter.
export const voiceAdapter = Object.freeze({
  id: 'voice',
  legacyDraftKeys: Object.freeze([
    'aics_voice_workflow_v3',
    'aics_voice_workflow_v2',
    'aics_draft_voice',
    'aics_voice_transfer',
  ]),
  build({ payload, fullPayload, now }) {
    return {
      step: 1,
      savedAt: now,
      data: {
        state: {
          voiceMode: 'text-to-voice',
          voiceStep: 1,
          view: 'input',
          resultKind: null,
          voiceInput: null,
          voiceResult: null,
          audioResult: null,
          srtResult: null,
          translationDirection: 'MY_TO_CN',
          translationResult: null,
          mediaOutput: 'text',
          srtSource: null,
          transSource: null,
          processingState: null,
          errorState: null,
          source: 'ideas',
        },
        inputs: {
          tts: payload,
          speaking: '',
          voice: 'Kore',
          instruction: '',
          audience: 'လူတိုင်း',
          srt: '',
        },
        mediaAudio: { base64: '', mime: '', fileName: '' },
        translation: '',
        ideaHandoff: fullPayload,
      },
    };
  },
});
