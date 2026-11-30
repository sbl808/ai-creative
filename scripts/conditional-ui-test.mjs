// Task 5 — conditional UI schema, resolver and Studio regression tests.
import assert from 'node:assert/strict';
import { normalizeCondition, evaluateCondition } from '../worker/src/frontend/models/conditions.js';
import { normalizeStageConfig } from '../worker/src/frontend/models/stage-schema.js';
import { resolveStageUI } from '../worker/src/frontend/models/resolver.js';
import { stageUiScript } from '../worker/src/frontend/models/stage-ui.js';
import { renderStagePage } from '../worker/src/frontend/models/stage-page.js';
const failures = [];
function check(name, fn) { try { fn(); console.log('  ✔ ' + name); } catch (error) { failures.push(name + ': ' + error.message); console.log('  ✘ ' + name); } }
check('all eight states resolve to expected visibility and action gates', () => {
  const expected = {
    empty: ['input','advanced','commandBar'], ready: ['input','advanced','commandBar'],
    generating: ['progress','commandBar'], generated: ['result','stateStatus','commandBar'],
    editing: ['result','stateStatus','commandBar'], approved: ['result','stateStatus','commandBar'],
    stale: ['input','advanced','result','stateStatus','commandBar'], error: ['input','advanced','stateStatus','commandBar'],
  };
  Object.entries(expected).forEach(([state, visible]) => {
    const ui = resolveStageUI({ stage: 'M1', state });
    Object.keys(ui.visible).forEach((key) => assert.equal(ui.visible[key], visible.includes(key), state + ':' + key));
  });
  assert.equal(resolveStageUI({ stage:'M3',state:'approved' }).visible.plans, true);
  assert.equal(resolveStageUI({ stage:'M3',state:'generated' }).visible.plans, false);
  assert.equal(resolveStageUI({ stage:'M2',state:'empty' }).actions.generate, false);
  assert.equal(resolveStageUI({ stage:'M2',state:'empty',upstreamApproved:true }).actions.generate, true);
  assert.equal(resolveStageUI({ stage:'M1',state:'generating' }).actions.generate, false);
});
check('allowlisted state, stage, upstream and field conditions combine safely', () => {
  const rule = normalizeCondition({ state:['empty','ready'], stage:'M1', upstreamApproved:true, field:{name:'kind',equals:'video'} });
  assert.equal(evaluateCondition(rule,{state:'ready',stage:'M1',upstreamApproved:true,fields:{kind:'video'}}),true);
  assert.equal(evaluateCondition(rule,{state:'generated',stage:'M1',upstreamApproved:true,fields:{kind:'video'}}),false);
  assert.equal(evaluateCondition(rule,{state:'ready',stage:'M2',upstreamApproved:true,fields:{kind:'video'}}),false);
  assert.equal(evaluateCondition(rule,{state:'ready',stage:'M1',upstreamApproved:false,fields:{kind:'video'}}),false);
  assert.equal(evaluateCondition(rule,{state:'ready',stage:'M1',upstreamApproved:true,fields:{kind:'image'}}),false);
});
check('unknown condition keys and injected HTML or script keys are rejected', () => {
  assert.throws(() => normalizeCondition({script:'alert(1)'}),/not supported/);
  assert.throws(() => normalizeCondition({html:'<img>'}),/not supported/);
  assert.throws(() => normalizeCondition({field:{name:'idea',equals:'x',onClick:'run'}}),/must be/);
  assert.throws(() => normalizeCondition({state:'unknown'}),/supported stage states/);
});
check('schema preserves field, advanced-group and plan conditions', () => {
  const cfg = normalizeStageConfig({
    fields:[{name:'kind',label:'Kind',type:'select',options:['video','image'],when:{state:['empty','ready']}}],
    advanced:[{title:'Video settings',when:{field:{name:'kind',equals:'video'}},fields:[{name:'ratio',label:'Ratio',when:{stage:'M1'}}]}],
  },{stage:'M1'});
  assert.deepEqual(cfg.fields[0].when.state,['empty','ready']);
  assert.equal(cfg.advanced[0].when.field.name,'kind');
  assert.deepEqual(cfg.advanced[0].fields[0].when.stage,['M1']);
  const plans=normalizeStageConfig({plans:[{planId:'image',label:'Image Plan',when:{state:'approved'}}]},{stage:'M3'});
  assert.deepEqual(plans.plans[0].when.state,['approved']);
});
check('M2 and M3 cannot declare new main input fields', () => {
  assert.throws(()=>normalizeStageConfig({fields:[{name:'idea',label:'Idea'}]},{stage:'M2'}),/only on M1/);
  assert.throws(()=>normalizeStageConfig({fields:[{name:'idea',label:'Idea'}]},{stage:'M3'}),/only on M1/);
});
check('Studio conditions are evaluated independently', () => {
  const story=normalizeStageConfig({fields:[{name:'idea',label:'Story',when:{field:{name:'kind',equals:'story'}}}]},{stage:'M1'});
  const content=normalizeStageConfig({fields:[{name:'idea',label:'Content',when:{field:{name:'kind',equals:'content'}}}]},{stage:'M1'});
  assert.equal(evaluateCondition(story.fields[0].when,{fields:{kind:'content'}}),false);
  assert.equal(evaluateCondition(content.fields[0].when,{fields:{kind:'content'}}),true);
});
check('rendered page exposes conditional hooks and keeps M2 main input absent', () => {
  const html=renderStagePage({studioId:'story',studioName:'Story',stage:'M1',models:[],config:{fields:[{name:'idea',label:'Idea',when:{state:'empty'}}],advanced:[{title:'Options',when:{stage:'M1'},fields:[{name:'tone',label:'Tone'}]}]}});
  assert.match(html,/data-ui-role="input"/);
  assert.match(html,/data-ui-condition=/);
  assert.match(html,/data-ui-role="advanced"/);
  const m2=renderStagePage({studioId:'story',studioName:'Story',stage:'M2',models:[],config:{fields:[]}});
  assert.doesNotMatch(m2,/data-field="idea"/);
});
check('browser script reevaluates on input and change and includes the resolver', () => {
  const script=stageUiScript();
  assert.match(script,/window\.AICS_UI_CONDITIONS/);
  assert.match(script,/window\.AICS_UI_RESOLVER/);
  assert.match(script,/document\.addEventListener\('input', apply\)/);
  assert.match(script,/document\.addEventListener\('change', apply\)/);
});
check('production plan status renders untrusted values as text without HTML parsing', () => {
  const script = stageUiScript();
  assert.match(script,/function setPlanStatus\\(panel, message\\)/);
  assert.match(script,/status\\.textContent = String\\(message \\|\\| ''\\)/);
  assert.match(script,/var panel = host\\.querySelector\\('.aics-plan-body'\\)/);
  assert.match(script,/if \\(host\\) runPlan\\(host\\)/);
  assert.doesNotMatch(script,/\\.innerHTML\\s*=/);
  assert.doesNotMatch(script,/document\\.querySelector\\('\\[data-plan=/);
});
if(failures.length){console.error('\\n'+failures.length+' failure(s):');failures.forEach((failure)=>console.error(' - '+failure));process.exit(1);}
console.log('conditional-ui-test: all checks passed');
