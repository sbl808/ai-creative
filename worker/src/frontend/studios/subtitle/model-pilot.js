// AI Creative Studio — Subtitle Studio / model-pilot.js
// 3-model pilot: M1 Subtitle Source → M2 Transcript Script → M3 Subtitle Production Plan.
// Browser memory only. The card is appended after the existing workflow; existing
// subtitle actions, API routes and DOM ids are left untouched.
export const SUBTITLE_MODEL_PILOT_SCRIPT = `
(function () {
  if (window.AICS_SUBTITLE_MODEL_PILOT_ARMED) return;
  window.AICS_SUBTITLE_MODEL_PILOT_ARMED = true;
  var state = { m1: null, m2: null, m3: null, m1Approved: false, m2Approved: false };

  function client() { return window.AICS_MODEL_CLIENT || null; }
  function say(id, text, tone) {
    var node = document.getElementById(id);
    if (node) { node.textContent = text; node.setAttribute('data-tone', tone || 'muted'); }
  }
  function srtBlocks(text) {
    return String(text || '').split(/\\n\\s*\\n/).filter(function (b) { return /-->/.test(b); }).length;
  }
  function currentText() {
    var st = window.SUBTITLE_STATE || {};
    return st.editedSrt || st.sourceSrt || st.transcribedText || '';
  }
  function brief() {
    var inputs = window.SUBTITLE_INPUTS || {};
    var media = window.SUBTITLE_MEDIA || {};
    var st = window.SUBTITLE_STATE || {};
    return {
      mode: st.mode || 'media-to-srt',
      sourceLanguage: inputs.sourceLanguage || 'auto',
      targetLanguage: inputs.targetLanguage || 'zh-CN',
      translationDirection: inputs.translationDirection || 'MY_TO_CN',
      mediaFileName: media.fileName || '',
      mediaMimeType: media.mimeType || '',
      hasMedia: !!media.file
    };
  }

  function card() {
    return '<section class="subtitle-card" id="aicsSubtitleModelPilot">' +
      '<h2>🧭 3-Model Pilot (Subtitle)</h2>' +
      '<p>M1 Source → M2 Transcript Script → M3 Subtitle Production Plan။ လက်ရှိ workflow အတိုင်း အလုပ်လုပ်ပြီး အတည်ပြုချက် ကွင်းဆက်သာ ထပ်ဆောင်းထားသည်။</p>' +
      '<div class="subtitle-actions">' +
      '<button type="button" class="subtitle-button" data-subtitle-pilot="m1-create">M1 Source အသစ်</button>' +
      '<button type="button" class="subtitle-button secondary" data-subtitle-pilot="m1-approve">M1 Approve</button>' +
      '<button type="button" class="subtitle-button secondary" data-subtitle-pilot="m2-approve">M2 Approve</button>' +
      '<button type="button" class="subtitle-button secondary" data-subtitle-pilot="m3-create">M3 Plan</button>' +
      '<button type="button" class="subtitle-button secondary" data-subtitle-pilot="m3-approve">M3 Approve</button>' +
      '</div>' +
      '<p class="subtitle-note" id="subtitlePilotM1" role="status">M1: —</p>' +
      '<p class="subtitle-note" id="subtitlePilotM2" role="status">M2: —</p>' +
      '<p class="subtitle-note" id="subtitlePilotM3" role="status">M3: —</p>' +
      '</section>';
  }
  function mount() {
    var workflow = document.getElementById('subtitleWorkflow');
    if (!workflow || document.getElementById('aicsSubtitleModelPilot')) return;
    var grid = workflow.querySelector('.subtitle-grid');
    if (grid) grid.insertAdjacentHTML('beforeend', card());
  }

  function recordM2() {
    if (!state.m1 || !state.m1Approved || !client()) return Promise.resolve(null);
    var text = currentText();
    if (!String(text).trim()) return Promise.resolve(null);
    var st = window.SUBTITLE_STATE || {};
    return client().addVersion(state.m1.id, {
      studioId: 'subtitle', modelId: 'm2', outputKind: 'transcript_script',
      payload: {
        mode: st.mode || 'media-to-srt',
        sourceLanguage: (window.SUBTITLE_INPUTS || {}).sourceLanguage || 'auto',
        segmentCount: srtBlocks(text),
        hasTimestamps: /-->/.test(text)
      }
    }).then(function (record) {
      state.m2 = record;
      state.m2Approved = false;
      say('subtitlePilotM2', 'M2 v' + record.version + ' — အတည်ပြုရန် လိုသည်', 'warn');
      return record;
    }).catch(function (error) {
      say('subtitlePilotM2', 'M2 မှတ်တမ်းတင် မရပါ: ' + (error && error.message || 'failed'), 'error');
    });
  }

  function onClick(event) {
    var action = event.target && event.target.getAttribute('data-subtitle-pilot');
    if (!action || !client()) return;
    event.preventDefault();
    var c = client();
    if (action === 'm1-create') {
      c.createArtifact({ studioId: 'subtitle', modelId: 'm1', outputKind: 'subtitle_source', payload: brief() })
        .then(function (record) {
          state.m1 = record; state.m1Approved = false; state.m2 = null; state.m3 = null;
          say('subtitlePilotM1', 'M1 v' + record.version + ' — အတည်ပြုရန် လိုသည်', 'warn');
          say('subtitlePilotM2', 'M2: —', 'muted');
          say('subtitlePilotM3', 'M3: —', 'muted');
        })
        .catch(function (e) { say('subtitlePilotM1', 'M1 ဖန်တီး မရပါ: ' + (e && e.message || 'failed'), 'error'); });
    } else if (action === 'm1-approve') {
      if (!state.m1) return say('subtitlePilotM1', 'M1 အရင်ဖန်တီးပါ', 'error');
      c.approve(state.m1.id).then(function (r) {
        state.m1Approved = true;
        say('subtitlePilotM1', 'M1 v' + r.record.version + ' အတည်ပြုပြီး', 'ok');
      }).catch(function (e) { say('subtitlePilotM1', 'approve မရပါ: ' + (e && e.message || 'failed'), 'error'); });
    } else if (action === 'm2-approve') {
      if (!state.m2) return say('subtitlePilotM2', 'M2 မှတ်တမ်း မရှိသေးပါ', 'error');
      c.approve(state.m2.id).then(function (r) {
        state.m2Approved = true;
        say('subtitlePilotM2', 'M2 v' + r.record.version + ' အတည်ပြုပြီး — M3 ဖွင့်နိုင်', 'ok');
      }).catch(function (e) { say('subtitlePilotM2', 'approve မရပါ: ' + (e && e.message || 'failed'), 'error'); });
    } else if (action === 'm3-create') {
      if (!state.m1Approved || !state.m2Approved) return say('subtitlePilotM3', 'M1 + M2 အတည်ပြုပြီးမှသာ M3 ဖွင့်နိုင်သည်', 'error');
      var inputs = window.SUBTITLE_INPUTS || {};
      var st = window.SUBTITLE_STATE || {};
      c.createArtifact({
        studioId: 'subtitle', modelId: 'm3', outputKind: 'subtitle_production_plan',
        upstreamRef: state.m2.id,
        payload: {
          targetLanguage: inputs.targetLanguage || 'zh-CN',
          translationDirection: inputs.translationDirection || 'MY_TO_CN',
          outputFormat: 'srt',
          segmentCount: srtBlocks(currentText()),
          translated: !!(st.translatedSrt && String(st.translatedSrt).trim())
        }
      }).then(function (record) {
        state.m3 = record;
        say('subtitlePilotM3', 'M3 v' + record.version + ' plan ဖန်တီးပြီး — အတည်ပြုရန်', 'warn');
      }).catch(function (e) { say('subtitlePilotM3', 'M3 plan မရပါ: ' + (e && e.message || 'failed'), 'error'); });
    } else if (action === 'm3-approve') {
      if (!state.m3) return say('subtitlePilotM3', 'M3 plan အရင်ဖန်တီးပါ', 'error');
      c.approve(state.m3.id).then(function (r) {
        say('subtitlePilotM3', 'M3 v' + r.record.version + ' အတည်ပြုပြီး', 'ok');
      }).catch(function (e) { say('subtitlePilotM3', 'approve မရပါ: ' + (e && e.message || 'failed'), 'error'); });
    }
  }

  function wrapPersist() {
    var original = window.studioPersistDraft;
    if (typeof original !== 'function' || original.__aicsSubtitleRecordArmed) return;
    var wrapped = function () {
      var result = original.apply(this, arguments);
      var st = window.SUBTITLE_STATE || {};
      if (st.processingState === 'done') recordM2();
      return result;
    };
    wrapped.__aicsSubtitleRecordArmed = true;
    window.studioPersistDraft = wrapped;
  }

  function start() {
    mount();
    var node = document.getElementById('aicsSubtitleModelPilot');
    if (node) node.addEventListener('click', onClick);
    wrapPersist();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
`;
