// Stage UI behavior (Phase B T3): shared state manager + browser wiring.
// M1 owns the main input; M2 needs an APPROVED M1; M3 needs an APPROVED M2.
import {
  STAGE_STATES, stageStateFor, resolveStageStates, canGenerate, canApprove,
  canEdit, nextVersion, isStaleRecord, cascadeTargets, splitByModel,
  stageStateBrowserScript,
} from './stage-state.js';
import { conditionBrowserScript } from './conditions.js';
import { stageResolverBrowserScript } from './resolver.js';

export {
  STAGE_STATES, stageStateFor, resolveStageStates, canGenerate, canApprove,
  canEdit, nextVersion, isStaleRecord, cascadeTargets, splitByModel,
};

/** Browser glue: state, buttons, generate/edit/regenerate/approve. */
export function stageUiScript() {
  return stageStateBrowserScript() + conditionBrowserScript() + stageResolverBrowserScript() + String.raw`(function () {
  var studio = document.body.getAttribute('data-studio');
  var stage = (document.body.getAttribute('data-stage') || 'M1').toUpperCase();
  if (!studio || !window.AICS_STAGE_STATE) return;
  var stateManager = window.AICS_STAGE_STATE;
  var conditions = window.AICS_UI_CONDITIONS;
  var resolver = window.AICS_UI_RESOLVER;
  var handlers = (window.AICS_STAGE_HANDLERS || {})[studio] || {};
  var records = [];
  var states = {};
  var runtimeStates = {};

  function modelIds() { return ['M1', 'M2', 'M3']; }

  function collect() {
    var fields = {};
    var inputs = document.querySelectorAll('[data-field]');
    for (var i = 0; i < inputs.length; i++) fields[inputs[i].getAttribute('data-field')] = inputs[i].value;
    return fields;
  }

  function latestOf(modelId) {
    return stateManager.latestArtifactForModel(records, modelId);
  }

  function approvedOf(modelId) {
    var latest = latestOf(modelId);
    return latest && (latest.status || latest.state) === 'approved' ? latest : null;
  }

  function upstreamApproved() {
    if (stage === 'M2') return !!approvedOf('M1');
    if (stage === 'M3') return !!approvedOf('M2');
    return true;
  }
  function apply() {
    var state = states[stage] || 'empty';
    var ui = resolver.resolve({ stage: stage, state: state, upstreamApproved: upstreamApproved() });
    modelIds().forEach(function (modelId) {
      var tab = document.querySelector('[data-model="' + modelId + '"]');
      if (tab) tab.setAttribute('data-state', states[modelId] || 'empty');
    });
    Object.keys(ui.visible).forEach(function (role) {
      var nodes = document.querySelectorAll('[data-ui-role="' + role + '"]');
      for (var i = 0; i < nodes.length; i++) nodes[i].hidden = !ui.visible[role];
    });
    var context = { stage: stage, state: state, states: states, fields: collect(), upstreamApproved: upstreamApproved() };
    var conditional = document.querySelectorAll('[data-ui-condition]');
    for (var c = 0; c < conditional.length; c++) {
      try {
        var rule = JSON.parse(conditional[c].getAttribute('data-ui-condition'));
        conditional[c].hidden = !conditions.evaluate(rule, context);
      } catch (_) { conditional[c].hidden = true; }
    }
    var actions = { generate: ui.actions.generate, regenerate: ui.actions.regenerate, edit: ui.actions.edit, approve: ui.actions.approve, 'plan-generate': ui.actions.planGenerate };
    Object.keys(actions).forEach(function (action) {
      var nodes = document.querySelectorAll('[data-action="' + action + '"]');
      for (var j = 0; j < nodes.length; j++) nodes[j].disabled = !actions[action];
    });
    var statusNodes = document.querySelectorAll('[data-ui-state]');
    for (var k = 0; k < statusNodes.length; k++) statusNodes[k].hidden = statusNodes[k].getAttribute('data-ui-state') !== state;
  }

  function refresh() {
    return AICS_ARTIFACTS.list({ studioId: studio, limit: 200 }).then(function (rows) {
      records = rows || [];
      states = stateManager.resolveStageStates(records, runtimeStates);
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
    if (!stateManager.canGenerate({ modelId: stage, states: states })) {
      window.alert('အရင်အဆင့်ကို Approve လုပ်ရန် လိုအပ်သည်။');
      return Promise.resolve();
    }
    var upstream = upstreamRecord();
    if (stage !== 'M1' && !upstream) { window.alert('Approved upstream လိုအပ်သည်။'); return Promise.resolve(); }
    if (typeof handlers.generate !== 'function') {
      window.alert('ဤ Studio အတွက် Generate handler မချိတ်ရသေးပါ။');
      return Promise.resolve();
    }
    var existing = latestOf(stage);
    runtimeStates[stage] = 'generating';
    states = stateManager.resolveStageStates(records, runtimeStates);
    apply();
    return handlers.generate({
      studioId: studio, stage: stage, fields: collect(),
      upstream: upstream ? { artifactId: upstream.artifactId || upstream.id, version: upstream.version, contentHash: upstream.contentHash, payload: upstream.payload } : null
    }).then(function (payload) {
      if (!payload) {
        delete runtimeStates[stage];
        return refresh();
      }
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
    }).then(function () {
      delete runtimeStates[stage];
      return refresh();
    }).catch(function (error) {
      runtimeStates[stage] = 'error';
      states = stateManager.resolveStageStates(records, runtimeStates);
      apply();
      window.alert('Generate မအောင်မြင်ပါ: ' + (error && error.message ? error.message : error));
    });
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
    if (!target || !stateManager.canApprove({ modelId: stage, state: states[stage] })) return Promise.resolve();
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
    if (!target || !stateManager.canEdit({ state: states[stage] })) {
      window.alert('Edit လုပ်ရန် ရလဒ် မရှိသေးပါ။');
      return Promise.resolve();
    }
    var body = document.querySelector('.aics-result-body');
    var text = body ? body.textContent : '';
    var edited = window.prompt('ပြင်ဆင်ပါ', text);
    if (edited === null || edited === text) return Promise.resolve();
    runtimeStates[stage] = 'editing';
    states = stateManager.resolveStageStates(records, runtimeStates);
    apply();
    return AICS_MODEL_CLIENT.addVersion(target.artifactId || target.id, {
      payload: { text: edited }, config: {}, upstream: target.upstreamRef || null
    }).then(function () {
      delete runtimeStates[stage];
      return refresh();
    }).catch(function (error) {
      runtimeStates[stage] = 'error';
      states = stateManager.resolveStageStates(records, runtimeStates);
      apply();
      window.alert('Edit မအောင်မြင်ပါ: ' + (error && error.message ? error.message : error));
    });
  }

  function setPlanStatus(panel, message) {
    if (!panel) return;
    var status = document.createElement('p');
    status.className = 'aics-command-bar-note';
    status.textContent = String(message || '');
    while (panel.firstChild) panel.removeChild(panel.firstChild);
    panel.appendChild(status);
  }

  function runPlan(host) {
    if (!window.AICS_PLAN_CLIENT) { window.alert('Plan client မချိတ်ရသေးပါ။'); return Promise.resolve(); }
    if (!host) return Promise.resolve();
    var planId = String(host.getAttribute('data-plan') || '');
    if (!planId) return Promise.resolve();
    var body = document.querySelector('.aics-result-body');
    var prompt = body ? String(body.textContent || '').slice(0, 4000) : '';
    var panel = host.querySelector('.aics-plan-body');
    setPlanStatus(panel, planId + ' plan မောင်းနေသည်…');
    return window.AICS_PLAN_CLIENT.run({
      planId: planId, studioId: studio, attachTo: stage, prompt: prompt || collect().idea || '',
      text: prompt, config: {}
    }).then(function (out) {
      if (out && out.ok) {
        setPlanStatus(panel, planId + ' plan ပြီးပါပြီ — ရလဒ်ကို browser ထဲ သိမ်းထားသည်။');
      } else {
        setPlanStatus(panel, planId + ' plan မအောင်မြင်ပါ: ' + String((out && out.error) || 'error'));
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
      if (host) runPlan(host);
    }
  });

  document.addEventListener('input', apply);
  document.addEventListener('change', apply);
  refresh();
})();`;
}
