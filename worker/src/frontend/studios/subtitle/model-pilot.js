// AI Creative Studio — Subtitle Studio / model-pilot.js
// 3-model pilot: M1 Subtitle Source → M2 Transcript Script → M3 Subtitle Production Plan.
// Browser memory only; the pilot renders the card after the existing workflow and never
// rewrites the existing subtitle actions, API routes or DOM ids.
export const SUBTITLE_MODEL_PILOT_SCRIPT = `
(function () {
  if (window.AICS_SUBTITLE_MODEL_PILOT_ARMED) return;
  window.AICS_SUBTITLE_MODEL_PILOT_ARMED = true;

  var CLIENT = null;
  var state = { m1ArtifactId: null, m2ArtifactId: null, m3ArtifactId: null };

  function client() {
    if (!CLIENT && window.AICS_MODEL_CLIENT) CLIENT = window.AICS_MODEL_CLIENT;
    return CLIENT;
  }
  function status(id, message, tone) {
    var node = document.getElementById(id);
    if (!node) return;
    node.textContent = message || '';
    node.setAttribute('data-tone', tone || 'muted');
  }
  function srtSegments(text) {
    var blocks = String(text || '').split(/\\n\\s*\\n/).filter(function (block) {
      return /-->/.test(block);
    });
    return blocks.length;
  }
  function refresh() {
    var m1 = state.m1ArtifactId ? statusOf('m1') : 'none';
    var m2 = state.m2ArtifactId ? statusOf('m2') : 'none';
  }
  function statusOf(key) { return 'unknown'; }

  function brief() {
    var inputs = window.SUBTITLE_INPUTS || {};
    var media = window.SUBTITLE_MEDIA || {};
    return {
      mode: (window.SUBTITLE_STATE && window.SUBTITLE_STATE.mode) || 'media-to-srt',
      sourceLanguage: inputs.sourceLanguage || 'auto',
      targetLanguage: inputs.targetLanguage || 'zh-CN',
      translationDirection: inputs.translationDirection || 'MY_TO_CN',
      mediaFileName: media.fileName || '',
      mediaMimeType: media.mimeType || '',
      hasMedia: !!media.file
    };
  }

  function openM3() {
    if (!state.m2ArtifactId) return false;
    return !!(client() && client().isStale(state.m2ArtifactId) === false);
  }

  function cardHtml() {
    return [
      '<section class="subtitle-card" id="aicsSubtitleModelPilot" aria-labelledby="subtitlePilotTitle">',
      '<h2 id="subtitlePilotTitle">🧭 3-Model Pilot (Subtitle)</h2>',
      '<p>Model 1 Source → Model 2 Transcript Script → Model 3 Subtitle Production Plan။ လက်ရှိ workflow ကို မပြောင်းလဲဘဲ အတည်ပြုချက် ကွင်းဆက် ထပ်ထည့်ထားသည်။</p>',
      '<div class="subtitle-actions">',
      '<button type="button" class="subtitle-button" data-subtitle-pilot="m1-create">M1 Source အသစ်</button>',
      '<button type="button" class="subtitle-button secondary" data-subtitle-pilot="m1-approve">M1 Approve</button>',
      '<button type="button" class="subtitle-button secondary" data-subtitle-pilot="m2-approve">M2 Approve</button>',
      '<button type="button" class="subtitle-button secondary" data-subtitle-pilot="m3-create">M3 Plan</button>',
      '<button type="button" class="subtitle-button secondary" data-subtitle-pilot="m3-approve">M3 Approve</button>',
      '</div>',
      '<p class="subtitle-note" id="subtitlePilotM1" role="status">M1: —</p>',
      '<p class="subtitle-note" id="subtitlePilotM2" role="status">M2: —</p>',
      '<p class="subtitle-note" id="subtitlePilotM3" role="status">M3: —</p>',
      '</section>'
    ].join('');
  }

  function mount() {
    var workflow = document.getElementById('subtitleWorkflow');
    if (!workflow || document.getElementById('aicsSubtitleModelPilot')) return;
    var grid = workflow.querySelector('.subtitle-grid');
    if (!grid) return;
    grid.insertAdjacentHTML('beforeend', cardHtml());
  }

  function recordM2() {
    if (!state.m1ArtifactId || !client()) return Promise.resolve(null);
    var st = window.SUBTITLE_STATE || {};
    var text = st.editedSrt || st.sourceSrt || st.transcribedText || '';
    if (!String(text).trim()) return Promise.resolve(null);
    return client().addVersion(state.m1ArtifactId, 'm2', {
      mode: st.mode || 'media-to-srt',
      sourceLanguage: (window.SUBTITLE_INPUTS || {}).sourceLanguage || 'auto',
      segmentCount: srtSegments(text),
      hasTimestamps: /-->/.test(text)
    }).then(function (record) {
      state.m2ArtifactId = record.id;
      status('subtitlePilotM2', 'M2 v' + record.version + ' — အတည်ပြုရန် လိုသည်', 'warn');
      return record;
    }).catch(function (error) {
      status('subtitlePilotM2', 'M2 မှတ်တမ်းတင် မရပါ: ' + (error && error.message || 'failed'), 'error');
    });
  }

  function bind() {
    var card = document.getElementById('aicsSubtitleModelPilot');
    if (!card) return;
    card.addEventListener('click', function (event) {
      var action = event.target && event.target.getAttribute('data-subtitle-pilot');
      if (!action || !client()) return;
      event.preventDefault();
      if (action === 'm1-create') {
        client().createArtifact({ studioId: 'subtitle', modelId: 'm1', outputKind: 'subtitle_source', payload: brief() })
          .then(function (record) {
            state.m1ArtifactId = record.id;
            state.m2ArtifactId = null;
            state.m3ArtifactId = null;
            status('subtitlePilotM1', 'M1 v' + record.version + ' — အတည်ပြုရန် လိုသည်', 'warn');
          })
          .catch(function (error) { status('subtitlePilotM1', 'M1 ဖန်တီး မရပါ: ' + (error && error.message || 'failed'), 'error'); });
      } else if (action === 'm1-approve') {
        if (!state.m1ArtifactId) return status('subtitlePilotM1', 'M1 အရင်ဖန်တီးပါ', 'error');
        client().approve(state.m1ArtifactId).then(function (result) {
          status('subtitlePilotM1', 'M1 v' + result.record.version + ' အတည်ပြုပြီး', 'ok');
        }).catch(function (error) { status('subtitlePilotM1', 'M1 approve မရပါ: ' + (error && error.message || 'failed'), 'error'); });
      } else if (action === 'm2-approve') {
        if (!state.m2ArtifactId) return status('subtitlePilotM2', 'M2 မှတ်တမ်း မရှိသေးပါ', 'error');
        client().approve(state.m2ArtifactId).then(function (result) {
          state.m2ArtifactId = result.record.id;
          status('subtitlePilotM2', 'M2 v' + result.record.version + ' အတည်ပြုပြီး — M3 ဖွင့်နိုင်', 'ok');
        }).catch(function (error) { status('subtitlePilotM2', 'M2 approve မရပါ: ' + (error && error.message || 'failed'), 'error'); });
      } else if (action === 'm3-create') {
        if (!openM3()) return status('subtitlePilotM3', 'M2 အတည်ပြုပြီးမှသာ M3 ဖွင့်နိုင်သည်', 'error');
        var st = window.SUBTITLE_STATE || {};
        var text = st.editedSrt || st.sourceSrt || st.transcribedText || '';
        var inputs = window.SUBTITLE_INPUTS || {};
        client().createArtifact({
          studioId: 'subtitle', modelId: 'm3', outputKind: 'subtitle_production_plan',
          upstreamRef: state.m2ArtifactId,
          payload: {
            targetLanguage: inputs.targetLanguage || 'zh-CN',
            translationDirection: inputs.translationDirection || 'MY_TO_CN',
            outputFormat: 'srt',
            segmentCount: srtSegments(text),
            translated: !!(st.translatedSrt && String(st.translatedSrt).trim())
          }
        }).then(function (record) {
          state.m3ArtifactId = record.id;
          status('subtitlePilotM3', 'M3 v' + record.version + ' plan ဖန်တီးပြီး — အတည်ပြုရန်', 'warn');
        }).catch(function (error) { status('subtitlePilotM3', 'M3 plan မရပါ: ' + (error && error.message || 'failed'), 'error'); });
      } else if (action === 'm3-approve') {
        if (!state.m3ArtifactId) return status('subtitlePilotM3', 'M3 plan အရင်ဖန်တီးပါ', 'error');
        client().approve(state.m3ArtifactId).then(function (result) {
          status('subtitlePilotM3', 'M3 v' + result.record.version + ' အတည်ပြုပြီး', 'ok');
        }).catch(function (error) { status('subtitlePilotM3', 'M3 approve မရပါ: ' + (error && error.message || 'failed'), 'error'); });
      }
    });
  }

  function wrapDraftPersist() {
    var original = window.studioPersistDraft;
    if (typeof original !== 'function' || original.__aicsSubtitleRecordArmed) return;
    var wrapped = function () {
      var args = arguments;
      var result = original.apply(this, args);
      var st = window.SUBTITLE_STATE || {};
      if (st.processingState === 'done') {
        if (st.mode === 'media-to-text' && String(st.transcribedText || '').trim()) recordM2();
        else if (String(st.sourceSrt || '').trim()) recordM2();
      }
      return result;
    };
    wrapped.__aicsSubtitleRecordArmed = true;
    window.studioPersistDraft = wrapped;
  }

  function start() {
    mount();
    bind();
    wrapDraftPersist();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
`;
