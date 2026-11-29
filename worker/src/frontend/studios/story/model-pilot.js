// Browser script payload for the Story 3-model pilot (embedded into the page).
export const MODEL_PILOT_SCRIPT = String.raw`// Story Studio — Universal 3-Model pilot (Phase 6).
// Additive card + hooks. Existing Story steps and API calls stay untouched;
// when the pilot flag is off this script returns immediately.
(function () {
  if (!window.AICS_STORY_MODEL_PILOT) return;
  if (!window.AICS_ARTIFACTS || !window.AICS_MODEL_CLIENT) return;

  var STUDIO = 'story';
  var state = { m1: null, m2: null, m3: null };

  function token() {
    try { return localStorage.getItem('aics_token') || ''; } catch (e) { return ''; }
  }

  function toast(message, isError) {
    try {
      if (typeof window.showToastMsg === 'function') { window.showToastMsg((isError ? '⚠️ ' : '✅ ') + message); return; }
    } catch (e) {}
    try { console.log('[model pilot] ' + message); } catch (e) {}
  }

  function latest(rows) {
    return (rows || []).slice().sort(function (a, b) { return b.version - a.version; })[0] || null;
  }

  function approvedOf(rows) {
    return (rows || []).filter(function (r) { return r.status === 'approved'; })
      .sort(function (a, b) {
        var byUpdate = String(b.updatedAt || '').localeCompare(String(a.updatedAt || ''));
        return byUpdate !== 0 ? byUpdate : b.version - a.version;
      })[0] || null;
  }

  function statusText(record, approved) {
    if (!record) return 'Not created';
    if (record.status === 'stale') return 'Stale v' + record.version;
    if (record.status === 'revoked') return 'Revoked v' + record.version;
    if (record.status === 'approved') return 'Approved v' + record.version;
    if (approved && approved.version !== record.version) return 'Generated v' + record.version + ' (approved v' + approved.version + ')';
    return 'Generated v' + record.version;
  }

  function hashShort(record) {
    return record && record.contentHash ? record.contentHash.slice(0, 10) : '—';
  }

  function readBrief() {
    var idea = '';
    try {
      if (typeof window.collectIdeaText === 'function') idea = String(window.collectIdeaText().text || '');
    } catch (e) {}
    if (!idea) {
      var el = document.getElementById('field_0');
      if (el) idea = String(el.value || '');
    }
    var type = String(window.selectedStoryType || '1');
    var audience = '';
    try { audience = String(window.aichAud || ''); } catch (e) {}
    return { idea: idea, type: type, audience: audience };
  }

  function upsert(previous, payload, extra) {
    if (previous && previous.status !== 'approved') {
      return window.AICS_MODEL_CLIENT.addVersion(previous.artifactId, {
        payload: payload, config: extra.config, upstream: extra.upstream, outputKind: extra.outputKind,
      });
    }
    return window.AICS_MODEL_CLIENT.createArtifact({
      studioId: STUDIO,
      modelId: extra.modelId,
      payload: payload,
      config: extra.config,
      upstream: extra.upstream,
      outputKind: extra.outputKind,
    });
  }

  function loadAll() {
    return Promise.all([
      window.AICS_ARTIFACTS.list({ studioId: STUDIO, modelId: 'M1', limit: 50 }),
      window.AICS_ARTIFACTS.list({ studioId: STUDIO, modelId: 'M2', limit: 50 }),
      window.AICS_ARTIFACTS.list({ studioId: STUDIO, modelId: 'M3', limit: 50 }),
    ]).then(function (rows) {
      state.m1 = latest(rows[0]);
      state.m2 = latest(rows[1]);
      state.m3 = latest(rows[2]);
      state.m1Approved = approvedOf(rows[0]);
      state.m2Approved = approvedOf(rows[1]);
      if (state.m2 && state.m2.status !== 'stale' && state.m1Approved && state.m2.upstreamRef &&
          state.m2.upstreamRef.contentHash !== state.m1Approved.contentHash) {
        return window.AICS_ARTIFACTS.markStale(state.m2.id).then(function () { return loadAll(); });
      }
      if (state.m3 && state.m2Approved && state.m3.status !== 'stale' &&
          (state.m3.upstreamRef && (state.m3.upstreamRef.artifactId !== state.m2Approved.artifactId ||
           state.m3.upstreamRef.version !== state.m2Approved.version ||
           state.m3.upstreamRef.contentHash !== state.m2Approved.contentHash))) {
        return window.AICS_ARTIFACTS.markStale(state.m3.id).then(function () { return loadAll(); });
      }
      return null;
    }).then(paint);
  }

  function paint() {
    var card = document.getElementById('aicsStoryModelPilot');
    if (!card) return;
    var m1s = document.getElementById('pilotM1Status');
    var m2s = document.getElementById('pilotM2Status');
    var m3s = document.getElementById('pilotM3Status');
    if (m1s) m1s.textContent = statusText(state.m1, state.m1Approved) + ' · ' + hashShort(state.m1);
    if (m2s) m2s.textContent = statusText(state.m2, state.m2Approved) + ' · ' + hashShort(state.m2);
    if (m3s) m3s.textContent = statusText(state.m3, null) + ' · ' + (state.m3 ? 'upstream v' + (state.m3.upstreamRef ? state.m3.upstreamRef.version : '?') : '—');

    var m1Approve = card.querySelector('[data-pilot="m1-approve"]');
    if (m1Approve) m1Approve.disabled = !(state.m1 && state.m1.status === 'generated');
    var m2Approve = card.querySelector('[data-pilot="m2-approve"]');
    if (m2Approve) m2Approve.disabled = !(state.m2 && state.m2.status === 'generated');
    var open = card.querySelector('[data-pilot="m3-open"]');
    if (open) open.disabled = !state.m2Approved;
    var hint = card.querySelector('[data-pilot-hint]');
    if (hint) {
      hint.textContent = !state.m1
        ? '၁။ Story Brief ကို Create လုပ်ပါ → ၂။ Approve လုပ်ပါ → ၃။ Story Generate လုပ်ပါ → ၄။ Story ကို Approve → ၅။ Video Plan ဖွင့်ပါ။'
        : (!state.m1Approved
          ? 'Story Brief ကို Approve မလုပ်ရသေးပါ — Model 2 ကို မှတ်တမ်းတင်မည်မဟုတ်။'
          : (!state.m2
            ? 'Brief အတည်ပြုပြီး။ Story Generate လုပ်လျှင် Model 2 အလိုအလျောက် မှတ်တမ်းတင်မည်။'
            : (!state.m2Approved
              ? 'Story ကို Approve လုပ်ပြီးမှ Video Plan (Model 3) ဖွင့်နိုင်မည်။'
              : 'အဆင့်သုံးဆင့်လုံး အတည်ပြုပြီး — Production Ready။')));
    }
  }

  function createBrief() {
    var brief = readBrief();
    if (!brief.idea) { toast('ဇာတ်လမ်းအကြောင်း ဖြည့်ပြီးမှ Brief ဖန်တီးပါ', true); return; }
    var payload = { studio: 'story', idea: brief.idea, type: brief.type, audience: brief.audience };
    var previous = state.m1 && state.m1.status !== 'approved' ? state.m1 : null;
    upsert(previous, payload, { modelId: 'M1', outputKind: 'story_brief', config: { type: brief.type } })
      .then(loadAll)
      .then(function () { toast('Story Brief ဖန်တီးပြီး'); })
      .catch(function (error) { toast('Brief ဖန်တီး၍ မရပါ: ' + (error && error.code ? error.code : 'error'), true); });
  }

  function approve(modelId) {
    var record = modelId === 'M1' ? state.m1 : state.m2;
    if (!record || record.status !== 'generated') { toast('Approve လုပ်ရန် generated version မရှိပါ', true); return; }
    window.AICS_MODEL_CLIENT.approve(record.id)
      .then(loadAll)
      .then(function () { toast('Model ' + modelId.slice(1) + ' အတည်ပြုပြီး'); })
      .catch(function (error) { toast('Approve မအောင်မြင်ပါ: ' + (error && error.code ? error.code : 'error'), true); });
  }

  function onStoryGenerated(story, meta) {
    if (!state.m1Approved) {
      toast('Story Brief ကို အရင်အတည်ပြုပါ — Model 2 ကို မှတ်တမ်းမတင်ရသေး', true);
      return Promise.resolve(null);
    }
    var payload = { story: String(story || ''), storyFacts: (meta && meta.storyFacts) || {} };
    var upstream = {
      artifactId: state.m1Approved.artifactId,
      version: state.m1Approved.version,
      contentHash: state.m1Approved.contentHash,
    };
    var previous = state.m2 && state.m2.status !== 'approved' ? state.m2 : null;
    return upsert(previous, payload, { modelId: 'M2', outputKind: 'story_script', upstream: upstream, config: { type: meta && meta.type } })
      .then(loadAll)
      .then(function () { toast('Model 2 (Story) မှတ်တမ်းတင်ပြီး — Approve လုပ်ပါ'); })
      .catch(function (error) { toast('Model 2 မှတ်တမ်းတင်၍ မရပါ: ' + (error && error.code ? error.code : 'error'), true); });
  }

  function onVideoPlanGenerated(plan) {
    if (!state.m2Approved) { toast('Story (Model 2) ကို Approve မလုပ်ရသေးပါ — Model 3 ကို မှတ်တမ်းမတင်ရသေး', true); return Promise.resolve(null); }
    var payload = {
      contractVersion: plan && plan.contractVersion,
      characters: (plan && plan.characters) || [],
      scenes: (plan && plan.scenes) || [],
    };
    var upstream = {
      artifactId: state.m2Approved.artifactId,
      version: state.m2Approved.version,
      contentHash: state.m2Approved.contentHash,
    };
    var previous = state.m3 && state.m3.status !== 'approved' ? state.m3 : null;
    return upsert(previous, payload, { modelId: 'M3', outputKind: 'video_plan_v1', upstream: upstream, config: {} })
      .then(function (record) {
        return window.AICS_MODEL_CLIENT.validateHandoff({
          studioId: STUDIO, fromModel: 'M2', toModel: 'M3',
          version: record.version, contentHash: record.contentHash, payload: payload, upstream: upstream,
        }, token()).then(function (result) {
          if (!result || result.ok !== true) {
            return Promise.reject(Object.assign(new Error('handoff_rejected'), { code: (result && result.error) || 'handoff_rejected' }));
          }
          return record;
        });
      })
      .then(loadAll)
      .then(function () { toast('Model 3 (Video Plan) မှတ်တမ်းတင်ပြီး — Handoff အတည်ပြု'); })
      .catch(function (error) { toast('Model 3 မှတ်တမ်းတင်၍ မရပါ: ' + (error && error.code ? error.code : 'error'), true); });
  }

  function mount() {
    installHooks();
    if (document.getElementById('aicsStoryModelPilot')) return;
    var host = document.querySelector('.aics-work');
    if (!host) return;
    var card = document.createElement('section');
    card.className = 'card';
    card.id = 'aicsStoryModelPilot';
    card.innerHTML = ''
      + '<div class="card-title">Universal 3-Model <span class="card-title-sub">PILOT</span></div>'
      + '<p class="story-intro" data-pilot-hint></p>'
      + '<div style="display:flex;flex-direction:column;gap:10px">'
      + '  <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between">'
      + '    <div><strong>M1 · Input</strong><div style="font-size:12px;opacity:.75" id="pilotM1Status">Not created</div></div>'
      + '    <div style="display:flex;gap:8px"><button type="button" class="btn btn-secondary" data-pilot="m1-create">Create Brief</button>'
      + '    <button type="button" class="btn btn-primary" data-pilot="m1-approve" disabled>Approve</button></div>'
      + '  </div>'
      + '  <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between">'
      + '    <div><strong>M2 · Script</strong><div style="font-size:12px;opacity:.75" id="pilotM2Status">Not created</div></div>'
      + '    <div style="display:flex;gap:8px"><button type="button" class="btn btn-primary" data-pilot="m2-approve" disabled>Approve</button></div>'
      + '  </div>'
      + '  <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between">'
      + '    <div><strong>M3 · Video Plan</strong><div style="font-size:12px;opacity:.75" id="pilotM3Status">Not created</div></div>'
      + '    <div style="display:flex;gap:8px"><button type="button" class="btn btn-secondary" data-pilot="m3-open" disabled>Open Video Plan</button></div>'
      + '  </div>'
      + '</div>';
    host.insertBefore(card, host.firstChild);

    card.addEventListener('click', function (event) {
      var button = event.target && event.target.closest ? event.target.closest('[data-pilot]') : null;
      if (!button || button.disabled) return;
      var action = button.getAttribute('data-pilot');
      if (action === 'm1-create') createBrief();
      else if (action === 'm1-approve') approve('M1');
      else if (action === 'm2-approve') approve('M2');
      else if (action === 'm3-open') {
        if (!state.m2Approved) { toast('Story ကို Approve လုပ်ပြီးမှ ဖွင့်နိုင်သည်', true); return; }
        if (typeof window.goToVideoForm === 'function') window.goToVideoForm();
        else window.location.href = '/app/story-video-plan';
      }
    });
    loadAll().catch(function () {});
  }

  window.AICS_STORY_MODEL = {
    refresh: loadAll,
    onStoryGenerated: onStoryGenerated,
    onVideoPlanGenerated: onVideoPlanGenerated,
    state: state,
  };

  // Record Model 2 after any successful Story generate/revise without touching
  // the 500-line actions module: autoSave() already runs on completion.
  function installHooks() {
    var lastRecordedStory = null;
    ['generateStory', 'reviseStory'].forEach(function (name) {
      var original = window[name];
      if (typeof original !== 'function') return;
      window[name] = function () {
        window.__aicsStoryRecordArmed = true;
        return original.apply(this, arguments);
      };
    });
    var originalAutoSave = window.autoSave;
    if (typeof originalAutoSave === 'function') {
      window.autoSave = function () {
        var result = originalAutoSave.apply(this, arguments);
        try {
          var story = String(window.currentStory || '');
          if (story && story !== lastRecordedStory && window.__aicsStoryRecordArmed === true) {
            window.__aicsStoryRecordArmed = false;
            lastRecordedStory = story;
            window.AICS_STORY_MODEL.onStoryGenerated(story, {
              storyFacts: window.currentStoryFacts || {},
              type: window.selectedStoryType,
            });
          }
        } catch (e) {}
        return result;
      };
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount);
  else mount();
})();
`;
