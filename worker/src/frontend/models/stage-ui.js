// Stage UI behavior (Phase B T6): pure gate rules + browser wiring.
// Rules (spec §2 / §4):
//   M1 owns the main input; M2 needs an APPROVED M1; M3 needs an APPROVED M2.
//   Approve is possible only for a generated (or stale) artifact.
//   Edit/Regenerate always produce a NEW version — approved records never change.
export const STAGE_STATES = Object.freeze(['empty', 'generated', 'approved', 'stale']);

function recordStatus(record) {
  return record && (record.status || record.state) || '';
}

function recordTime(record) {
  const value = record && (record.updatedAt || record.createdAt);
  const time = value ? Date.parse(value) : NaN;
  return Number.isFinite(time) ? time : 0;
}

function latestRecord(records) {
  const list = Array.isArray(records) ? records : [];
  return list.reduce((latest, candidate) => {
    if (!latest) return candidate;
    const latestTime = recordTime(latest);
    const candidateTime = recordTime(candidate);
    if (candidateTime !== latestTime) return candidateTime > latestTime ? candidate : latest;
    const latestVersion = Number(latest.version) || 0;
    const candidateVersion = Number(candidate.version) || 0;
    return candidateVersion > latestVersion ? candidate : latest;
  }, null);
}

export function stageStateFor(records) {
  const latest = latestRecord(records);
  if (!latest) return 'empty';
  const status = recordStatus(latest);
  if (status === 'revoked') return 'empty';
  if (status === 'approved') return 'approved';
  if (status === 'stale') return 'stale';
  return 'generated';
}

export function canGenerate({ modelId, states }) {
  const st = states || {};
  if (modelId === 'M1') return true;
  if (modelId === 'M2') return st.M1 === 'approved';
  if (modelId === 'M3') return st.M2 === 'approved';
  return false;
}

export function canApprove({ modelId, state }) {
  if (!modelId) return false;
  return state === 'generated' || state === 'stale';
}

export function canEdit({ state }) {
  return state === 'generated' || state === 'approved' || state === 'stale';
}

export function nextVersion(record) {
  const current = record && record.version ? Number(record.version) : 0;
  return current + 1;
}

/** A downstream result is stale once its upstream reference no longer matches. */
export function isStaleRecord(record, currentUpstream) {
  if (!record || !record.upstreamRef || !currentUpstream) return false;
  return record.upstreamRef.artifactId !== currentUpstream.artifactId ||
    record.upstreamRef.version !== currentUpstream.version ||
    record.upstreamRef.contentHash !== currentUpstream.contentHash;
}

/** Downstream records whose approved upstream changed and must go stale. */
export function cascadeTargets({ records, upstream }) {
  if (!upstream) return [];
  const list = Array.isArray(records) ? records : [];
  return list.filter((record) => {
    const ref = record && record.upstreamRef;
    if (!ref) return false;
    if (ref.artifactId !== upstream.artifactId) return false;
    return ref.version !== upstream.version || ref.contentHash !== upstream.contentHash;
  }).map((record) => record.id || record.artifactId);
}

export function splitByModel(records) {
  return (Array.isArray(records) ? records : []).reduce((all, record) => {
    const key = String(record.modelId || '').toUpperCase();
    (all[key] = all[key] || []).push(record);
    return all;
  }, {});
}

/** Browser glue: state, buttons, generate/edit/regenerate/approve. */
export function stageUiScript() {
  return String.raw`(function () {
  var studio = document.body.getAttribute('data-studio');
  var stage = (document.body.getAttribute('data-stage') || 'M1').toUpperCase();
  if (!studio) return;
  var handlers = (window.AICS_STAGE_HANDLERS || {})[studio] || {};
  var records = [];
  var states = {};

  function recordStatus(record) { return record && (record.status || record.state) || ''; }
  function modelIds() { return ['M1', 'M2', 'M3']; }

  function collect() {
    var fields = {};
    var inputs = document.querySelectorAll('[data-field]');
    for (var i = 0; i < inputs.length; i++) fields[inputs[i].getAttribute('data-field')] = inputs[i].value;
    return fields;
  }

  function recordTime(record) {
    var value = record && (record.updatedAt || record.createdAt);
    var time = value ? Date.parse(value) : NaN;
    return isFinite(time) ? time : 0;
  }

  function latestOf(modelId) {
    var list = records.filter(function (r) { return String(r.modelId).toUpperCase() === modelId; });
    return list.sort(function (a, b) {
      var timeDiff = recordTime(b) - recordTime(a);
      return timeDiff || ((Number(b.version) || 0) - (Number(a.version) || 0));
    })[0] || null;
  }

  function approvedOf(modelId) {
    var latest = latestOf(modelId);
    return latest && recordStatus(latest) === 'approved' ? latest : null;
  }

  function apply() {
    var generateBtn = document.querySelector('[data-action="generate"]');
    var approveBtn = document.querySelector('[data-action="approve"]');
    modelIds().forEach(function (modelId) {
      var state = states[modelId] || 'empty';
      var tab = document.querySelector('[data-model="' + modelId + '"]');
      if (tab) tab.setAttribute('data-state', state);
    });
    if (generateBtn) generateBtn.disabled = !(stage === 'M1' || (stage === 'M2' && states.M1 === 'approved') || (stage === 'M3' && states.M2 === 'approved'));
    if (approveBtn) approveBtn.disabled = !(states[stage] === 'generated' || states[stage] === 'stale');
    var approveLabel = approveBtn;
    if (approveLabel) approveLabel.setAttribute('data-approved', states[stage] === 'approved' ? 'true' : 'false');
  }

  function refresh() {
    return AICS_ARTIFACTS.list({ studioId: studio, limit: 200 }).then(function (rows) {
      records = rows || [];
      states = {};
      modelIds().forEach(function (modelId) {
        var list = records.filter(function (r) { return String(r.modelId).toUpperCase() === modelId; });
        if (!list.length) { states[modelId] = 'empty'; return; }
        var latest = latestOf(modelId);
        var status = recordStatus(latest);
        states[modelId] = status === 'revoked' ? 'empty' : (status === 'approved' ? 'approved' : (status === 'stale' ? 'stale' : 'generated'));
      });
      apply();
      return states;
    });
  }

  function upstreamRecord() {
    if (stage === 'M2') return approvedOf('M1');
    if (stage === 'M3') return approvedOf('M2');
    return null;
  }

  function generate() {
    var upstream = upstreamRecord();
    if (stage !== 'M1' && !upstream) { window.alert('Approved upstream လိုအပ်သည်။'); return Promise.resolve(); }
    if (typeof handlers.generate !== 'function') {
      window.alert('ဤ Studio အတွက် Generate handler မချိတ်ရသေးပါ။');
      return Promise.resolve();
    }
    var existing = latestOf(stage);
    return handlers.generate({
      studioId: studio, stage: stage, fields: collect(),
      upstream: upstream ? { artifactId: upstream.artifactId || upstream.id, version: upstream.version, contentHash: upstream.contentHash, payload: upstream.payload } : null
    }).then(function (payload) {
      if (!payload) return null;
      if (existing) {
        return AICS_MODEL_CLIENT.addVersion(existing.artifactId || existing.id, {
          payload: payload, config: {},
          upstream: upstream ? {
            artifactId: upstream.artifactId || upstream.id,
            version: upstream.version,
            contentHash: upstream.contentHash
          } : null
        });
      }
      return AICS_MODEL_CLIENT.createArtifact({
        studioId: studio, modelId: stage, payload: payload, config: {},
        upstream: upstream ? { artifactId: upstream.artifactId || upstream.id, version: upstream.version, contentHash: upstream.contentHash } : null,
        outputKind: document.body.getAttribute('data-output-kind') || ''
      });
    }).then(function () { return refresh(); }).catch(function (error) { window.alert('Generate မအောင်မြင်ပါ: ' + (error && error.message ? error.message : error)); });
  }

  function toast(text) {
    var box = document.getElementById('aicsToast');
    if (!box) {
      box = document.createElement('div');
      box.id = 'aicsToast';
      box.style.cssText = 'position:fixed;left:50%;bottom:76px;transform:translateX(-50%);z-index:20;padding:10px 14px;border-radius:10px;background:rgba(251,191,36,.16);border:1px solid rgba(251,191,36,.55);color:#fcd34d;font-size:12.5px;max-width:90vw';
      document.body.appendChild(box);
    }
    box.textContent = text;
    box.style.display = 'block';
    setTimeout(function () { box.style.display = 'none'; }, 3200);
  }

  function approve() {
    var target = latestOf(stage);
    if (!target) return Promise.resolve();
    return AICS_MODEL_CLIENT.approve(target.id || target.artifactId).then(function () {
      return AICS_MODEL_CLIENT.cascadeStale(studio, {
        artifactId: target.artifactId || target.id,
        version: target.version,
        contentHash: target.contentHash
      });
    }).then(function (cascaded) {
      if (cascaded && cascaded.length) toast('M1/M2 အသစ် approve ဖြစ်လို့ downstream ' + cascaded.length + ' ခု stale ဖြစ်သွားသည်။');
      return refresh();
    });
  }

  function edit() {
    var target = latestOf(stage);
    if (!target) { window.alert('Edit လုပ်ရန် ရလဒ် မရှိသေးပါ။'); return Promise.resolve(); }
    var body = document.querySelector('.aics-result-body');
    var text = body ? body.textContent : '';
    var edited = window.prompt('ပြင်ဆင်ပါ', text);
    if (edited === null || edited === text) return Promise.resolve();
    return AICS_MODEL_CLIENT.addVersion(target.artifactId || target.id, {
      payload: { text: edited }, config: {}, upstream: target.upstreamRef || null
    }).then(refresh);
  }

  function runPlan(planId) {
    if (!window.AICS_PLAN_CLIENT) { window.alert('Plan client မချိတ်ရသေးပါ။'); return Promise.resolve(); }
    var body = document.querySelector('.aics-result-body');
    var prompt = body ? String(body.textContent || '').slice(0, 4000) : '';
    var panel = document.querySelector('[data-plan="' + planId + '"] .aics-plan-body');
    if (panel) panel.innerHTML = '<p class="aics-command-bar-note">' + planId + ' plan မောင်းနေသည်…</p>';
    return window.AICS_PLAN_CLIENT.run({
      planId: planId, studioId: studio, attachTo: stage, prompt: prompt || collect().idea || '',
      text: prompt, config: {}
    }).then(function (out) {
      if (panel) {
        panel.innerHTML = out && out.ok
          ? '<p class="aics-command-bar-note">' + planId + ' plan ပြီးပါပြီ — ရလဒ်ကို browser ထဲ သိမ်းထားသည်။</p>'
          : '<p class="aics-command-bar-note">' + planId + ' plan မအောင်မြင်ပါ: ' + ((out && out.error) || 'error') + '</p>';
      }
      return out;
    });
  }

  document.addEventListener('click', function (event) {
    var btn = event.target && event.target.closest ? event.target.closest('[data-action]') : null;
    if (!btn) return;
    var action = btn.getAttribute('data-action');
    if (action === 'generate' || action === 'regenerate') { event.preventDefault(); generate(); }
    if (action === 'approve') { event.preventDefault(); approve(); }
    if (action === 'edit') { event.preventDefault(); edit(); }
    if (action === 'plan-generate') {
      event.preventDefault();
      var host = btn.closest ? btn.closest('[data-plan]') : null;
      if (host) runPlan(host.getAttribute('data-plan'));
    }
  });

  refresh();
})();`;
}
