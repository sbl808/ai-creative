// Idea → Image Studio draft adapter.
export const imageAdapter = Object.freeze({
  id: 'image',
  legacyDraftKeys: Object.freeze(['aics_draft_image']),
  build({ payload, fullPayload, now }) {
    return {
      step: 1,
      savedAt: now,
      data: {
        stepNow: 1,
        mode: 'main',
        imageType: '1',
        aud: '',
        idea: payload,
        ideaText: payload,
        refCount: 0,
        latestPrompt: '',
        prepPrompt: '',
        resultText: '',
        map: {
          subject: '',
          style: '',
          environment: '',
          lighting: '',
          camera: '',
          finalPrompt: '',
        },
        finalPromptManual: false,
        hasFinalImage: false,
        finalImage: null,
        ideaHandoff: fullPayload,
      },
    };
  },
});
