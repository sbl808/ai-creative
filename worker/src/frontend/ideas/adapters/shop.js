// Idea → Shop Studio draft adapter.
export const shopAdapter = Object.freeze({
  id: 'shop',
  legacyDraftKeys: Object.freeze(['aics_draft_shop']),
  build({ payload, fullPayload, now }) {
    return {
      step: 1,
      savedAt: now,
      data: {
        shopState: {
          mainStep: 1,
          view: 'content',
          content: { input: { idea: payload, type: '1', images: [] }, result: '' },
          video: {
            step: 1,
            input: { text: '', type: '1', images: [], purpose: 'Product Promotion' },
            result: { product: null, characters: [], scenes: [] },
          },
          audio: {
            step: 1,
            input: {
              text: '',
              voiceName: 'Puck',
              voiceGender: 'male',
              purpose: 'Product Description',
              settings: '',
            },
            result: { data: '', mimeType: 'audio/wav', url: '', voiceName: '' },
            srt: { text: '' },
            translation: { dir: 'MY_TO_CN', srt: '', text: '' },
          },
          image: {
            step: 1,
            input: { text: '', images: [], purpose: 'Product Image' },
            result: { data: '', mimeType: 'image/png', url: '', prompt: '' },
          },
        },
        contentType: '1',
        videoType: '1',
        fields: { prodDesc: payload },
        purpose: '1',
        ideaHandoff: fullPayload,
      },
    };
  },
});
