// AI Creative Studio — Content Studio / fragments.js (V2 refactor)
// Additional HTML step fragments — extracted VERBATIM from frontend/content.js (v1).
// Split from ui.js so no generated file exceeds 500 lines (rule 9).
import { STEP1_HTML } from './ui.js';
import { STEP3_HTML } from './ui.js';
import { STEP12_HTML } from './ui.js';
import { STEP14_HTML } from './ui.js';import { aicsResultLoadingHtml } from '../../shared.js';
import { CONTENT_MODEL_PILOT_SCRIPT } from './model-pilot.js';
import { PLAN_RECORDER_SCRIPT } from '../../models/plan-recorder.js';
import { getStudioModelStages } from '../../../config/studios.js';
const CONTENT_MODEL_PILOT_ENABLED = !!(getStudioModelStages('content') && getStudioModelStages('content').m1.enabled);
const STEP22_HTML = `
<div class="aics-step" data-step="22">
<div class="card">
<div class="card-title"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M11 5 6 9H3v6h3l5 4Z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"/></svg> Audio ပြင်ဆင်ရန် (Audio Setup)</div>
<div class="aics-transfer-note">&#10003; Content Result ကို အလိုအလျောက် ထည့်ထားသည်</div>
<div class="aics-transfer-box" id="audioContentPreview" style="display:none;"></div>
<div class="form-group">
<label for="ttsText">အသံပြောင်းရန် Text (Text for Voice)</label>
<textarea id="ttsText" class="auto-expand" placeholder="Voice ပြောင်းလိုသော Text ကို အလိုအလျောက် ထည့်ပေးပါမည် — ကိုယ်တိုင်လည်း ပြင်နိုင်ပါသည်" data-aics-input="auto-grow"></textarea>
</div>
<div class="studio-form-grid">
<div class="form-group">
<label>Gender (ကျား / မ)</label>
<div class="gender-toggle" id="audioGender">
<label class="gender-opt"><input type="radio" name="audioGender" value="male" checked data-aics-change="voice-gender-male"><span>&#9794; Male</span></label>
<label class="gender-opt"><input type="radio" name="audioGender" value="female" data-aics-change="voice-gender-female"><span>&#9792; Female</span></label>
</div>
</div>
<div class="form-group">
<label for="voiceSel">အသံ (Voice)</label>
<select id="voiceSel" data-aics-change="effective-voice"></select>
</div>
<div class="form-group">
<label for="audioVoiceStyleSel">အသံပုံစံ (Voice Style)</label>
<select id="audioVoiceStyleSel">
<option>Natural</option>
<option>Animated</option>
<option>Calm</option>
<option>Energetic</option>
<option>Professional</option>
<option>Friendly</option>
<option>Serious</option>
<option>Warm</option>
</select>
</div>
<div class="form-group">
<label for="audioLangSel">ဘာသာစကား (Language)</label>
<select id="audioLangSel">
<option value="မြန်မာ" selected>မြန်မာ (Myanmar)</option>
<option value="English">English</option>
<option value="မြန်မာ + English">မြန်မာ + English</option>
<option value="中文">中文 (Chinese)</option>
<option value="ไทย">Thai</option>
</select>
</div>
<div class="form-group">
<label for="audioSpeed">Speed (အမြန်နှုန်း)</label>
<input id="audioSpeed" type="number" min="0.5" max="2" step="0.1" value="1" placeholder="1.0" />
</div>
<div class="form-group">
<label for="audioPitch">Pitch (အသံအနိမ့်အမြင့်)</label>
<input id="audioPitch" type="number" min="-10" max="10" step="1" value="0" placeholder="0" />
</div>
</div>
<div class="form-group" style="margin-top:2px;">
<label>လက်ရှိရွေးထားသော အသံ (Selected Voice)</label>
<div class="selected-voice-chip" id="effectiveVoiceLabel">Kore</div>
</div>
<button type="button" class="aics-advanced-toggle" id="audioAdvToggle" data-aics-action="toggle-audio-advanced" aria-expanded="false"><span>&#9881; Advanced Settings (Voice Direction / Emotion / Pronunciation)</span><span class="aics-adv-arrow">&#9660;</span></button>
<div id="audioAdvFields" class="studio-form-grid aics-adv-panel">
<div class="form-group">
<label for="audioDirection">Voice Direction (အသံလမ်းညွှန်)</label>
<textarea id="audioDirection" placeholder="ဥပမာ — နှေးနှေးနဲ့ ရှင်းရှင်းပြောပါ / စိတ်လှုပ်ရှားနေသလို ပြောပါ..."></textarea>
</div>
<div class="form-group">
<label for="audioEmotion">Emotion (စိတ်ခံစားမှု)</label>
<select id="audioEmotion">
<option value="Neutral" selected>Neutral</option>
<option value="Happy">Happy</option>
<option value="Sad">Sad</option>
<option value="Excited">Excited</option>
<option value="Calm">Calm</option>
<option value="Serious">Serious</option>
<option value="Warm">Warm</option>
</select>
</div>
<div class="form-group" style="grid-column:1/-1;">
<label for="audioPronunciation">Pronunciation (အသံထွက်)</label>
<textarea id="audioPronunciation" placeholder="အထူးထွက်ရမည့် စကားလုံးများ / အသံထွက်မှတ်စုများ..."></textarea>
</div>
</div>
<button class="btn btn-secondary" id="voiceBtn" data-aics-action="generate-voice">&#127908; Generate Voice</button>
<div class="loading" id="voiceGenLoading" role="status" aria-live="polite" aria-atomic="true"><div class="spinner"></div> အသံဖန်တီးနေပါသည်...</div>
<div class="error-box" id="voiceError" role="alert" aria-live="assertive"></div>
</div>
</div>`;

const STEP24_HTML = `
<div class="aics-step" data-step="24">
<div class="card">
<div class="card-title"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M11 5 6 9H3v6h3l5 4Z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"/></svg> Audio ရလဒ်</div>
${aicsResultLoadingHtml('audioLoading','AI က သင့်အတွက် အသံကို ပြင်ဆင်နေသည်...')}
<div class="audio-container" id="audioContainer"></div>
<div class="error-box" id="voiceError2" role="alert" aria-live="assertive"></div>
<div class="btn-row" id="voiceRetryRow" style="display:none;justify-content:center;">
<button class="btn btn-secondary" data-aics-action="content-nav-audio">&#8592; ပြန်ပြင်ရန်</button>
<button class="btn btn-primary" data-aics-action="generate-voice">&#128260; ပြန်လည်ကြိုးစားရန်</button>
</div>
<div class="btn-row">
<button class="btn-ghost" data-aics-action="download-audio">&#128190; Save Audio</button>
</div>
</div>
<div class="card">
<div class="card-title"><svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15.3 15.3 0 0 1 0 20M12 2a15.3 15.3 0 0 0 0 20"/></svg> SRT &amp; ဘာသာပြန်</div>
<p class="voice-hint">Generate Voice နှိပ်ပြီးပြီးရင် SRT ကို အလိုအလျောက် ထုတ်နိုင်ပါတယ်။ Box ထဲမှာ တိုက်ရိုက် ပြင်ဆင်နိုင်ပါတယ်။</p>
<div class="btn-row" style="margin-top:12px;">
<button class="btn btn-secondary" id="srtBtn" data-aics-action="generate-srt">&#128221; Generate SRT (မူရင်း)</button>
</div>
<div class="loading" id="srtLoading" role="status" aria-live="polite" aria-atomic="true"><div class="spinner"></div> SRT ထုတ်နေပါသည်...</div>
<div class="error-box" id="srtError" role="alert" aria-live="assertive"></div>
<textarea class="srt-box" id="resultSrt" placeholder="Generate Voice ပြီးရင် (သို့) ဒီခလုတ်ကို နှိပ်ရင် SRT ဒီနေရာမှာ ပေါ်ပါမယ်"></textarea>
<div class="btn-row">
<button class="btn-ghost" data-aics-action="copy-result-srt">&#128203; Copy SRT</button>
<button class="btn-ghost" data-aics-action="download-result-srt">&#128190; Save .srt</button>
</div>
<hr class="divider">
<p class="voice-hint">ဘာသာပြန်လိုသော ဘက်ကို ရွေးပြီး "ဘာသာပြန်ရန်" နှိပ်ပါ —</p>
<div class="direction-row">
<button class="btn btn-secondary" id="translateBtn" data-aics-action="translate-srt">&#127760; ဘာသာပြန်ရန်</button>
<button type="button" class="direction-chip selected" data-dir="my-to-cn" aria-pressed="true" data-aics-action="select-direction">မြန်မာ → တရုတ်</button>
<button type="button" class="direction-chip" data-dir="cn-to-my" aria-pressed="false" data-aics-action="select-direction">တရုတ် → မြန်မာ</button>
</div>
<div class="loading" id="translateLoading" role="status" aria-live="polite" aria-atomic="true"><div class="spinner"></div> ဘာသာပြန်နေပါသည်...</div>
<div class="error-box" id="translateError" role="alert" aria-live="assertive"></div>
<div class="result-label" id="translatedLabel" style="display:none;">&#9989; ဘာသာပြန်ထားသော SRT</div>
<textarea class="srt-box" id="resultSrtTranslated" placeholder="('ဘာသာပြန်ရန်' ခလုတ်ကို နှိပ်ပါက ဒီနေရာတွင် ပေါ်ပါမည်)"></textarea>
<div class="btn-row">
<button class="btn-ghost" data-aics-action="copy-translated-srt">&#128203; Copy SRT</button>
<button class="btn-ghost" data-aics-action="download-translated-srt">&#128190; Save .srt</button>
</div>
</div>
<div class="btn-row">
<button class="btn btn-secondary" data-aics-action="back-to-content-result">&#8592; Content ရလဒ်သို့ ပြန်ရန်</button>
<button class="btn btn-purple" data-aics-action="save-content-result">&#128190; ဖန်တီးမှုသိမ်းပါ</button>
</div>
</div>`;

// 3-Model pilot card script — appended after the existing steps only, and
// executed on DOMContentLoaded so model storage and page actions exist.
// Pilot bootstrap is handed to the shared shell (single injection point).
export const CONTENT_PILOT_BOOTSTRAP = `window.AICS_CONTENT_MODEL_PILOT=${CONTENT_MODEL_PILOT_ENABLED ? 'true' : 'false'};document.addEventListener('DOMContentLoaded',function(){${CONTENT_MODEL_PILOT_SCRIPT}${PLAN_RECORDER_SCRIPT}});`;

const STEPS_HTML = STEP1_HTML + STEP3_HTML + STEP12_HTML + STEP14_HTML + STEP22_HTML + STEP24_HTML;

export { STEPS_HTML };
