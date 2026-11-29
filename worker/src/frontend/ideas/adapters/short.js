// Idea → Short Studio draft adapter.
export const shortAdapter = Object.freeze({
  id: 'short',
  legacyDraftKeys: Object.freeze(['aics_draft_short']),
  build({ payload, fullPayload, now }) {
    return {
      step: 1,
      savedAt: now,
      data: {
        stepNow: 1,
        mode: 'main',
        shortType: '1',
        fields: { 0: payload },
        aud: '',
        dur: '',
        tone: '',
        lang: '',
        mainMsg: '',
        extraInstr: '',
        adv: {},
        short: '',
        shortIdea: payload,
        videoStarted: false,
        characters: [],
        scenes: [],
        ideaHandoff: fullPayload,
      },
    };
  },
});
