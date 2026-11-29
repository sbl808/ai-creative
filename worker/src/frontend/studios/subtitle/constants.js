// AI Creative Studio — Subtitle Studio / constants.js
// Browser-side workflow constants. No API calls or persistence are performed here.
import { SUBTITLE_MODEL_PILOT_SCRIPT } from './model-pilot.js';

export const CONSTANTS_SCRIPT = `
var SUBTITLE_MODES = [
  { id: 'media-to-text', icon: '🎧', label: 'အသံ/ဗီဒီယိုမှ စာသား' },
  { id: 'media-to-srt', icon: '📄', label: 'အသံ/ဗီဒီယိုမှ SRT' },
  { id: 'edit-srt', icon: '📝', label: 'SRT တည်းဖြတ်ရန်' },
  { id: 'translate-srt', icon: '🌐', label: 'စာတန်းထိုး ဘာသာပြန်ရန်' }
];

var SUBTITLE_STEPS = [
  { n: 1, label: 'Input' },
  { n: 2, label: 'Edit' },
  { n: 3, label: 'Translate' },
  { n: 4, label: 'Result' }
];

var SUBTITLE_DEFAULTS = {
  sourceLanguage: 'auto',
  targetLanguage: 'zh-CN',
  translationDirection: 'MY_TO_CN',
  outputFormat: 'srt'
};

var SUBTITLE_LANGUAGES = [
  { id: 'my', label: 'မြန်မာ' },
  { id: 'zh-CN', label: 'တရုတ် (ရိုးရှင်း)' }
];

window.AICS_SUBTITLE_MODEL_PILOT = true;
${SUBTITLE_MODEL_PILOT_SCRIPT}
`;
