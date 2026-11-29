// Short Studio — Universal 3-Model pilot (Phase 8 rollout).
// Additive card + hooks; existing Short steps, streaming and API stay untouched.
export const SHORT_MODEL_PILOT_SCRIPT = String.raw`(function(){
  if(!window.AICS_SHORT_MODEL_PILOT)return;
  if(!window.AICS_ARTIFACTS||!window.AICS_MODEL_CLIENT)return;

  var STUDIO='short';
  var state={m1:null,m2:null,m3:null,m1Approved:null,m2Approved:null,m3Approved:null};
  var lastRecordedScript=null;
  var lastPlanHash=null;

  function latest(rows){return (rows||[]).slice().sort(function(a,b){return b.version-a.version;})[0]||null;}
  function approvedOf(rows){
    return (rows||[]).filter(function(row){return row.status==='approved';})
      .sort(function(a,b){
        var byUpdate=String(b.updatedAt||'').localeCompare(String(a.updatedAt||''));
        return byUpdate!==0?byUpdate:b.version-a.version;
      })[0]||null;
  }
  function statusText(record,approved){
    if(!record)return 'Not created';
    if(record.status==='stale')return 'Stale v'+record.version;
    if(record.status==='revoked')return 'Revoked v'+record.version;
    if(record.status==='approved')return 'Approved v'+record.version;
    if(approved&&approved.version!==record.version)return 'Generated v'+record.version+' (approved v'+approved.version+')';
    return 'Generated v'+record.version;
  }
  function notify(message,isError){
    if(window.showToastMsg){window.showToastMsg((isError?'⚠️ ':'✅ ')+message);return;}
    var node=document.getElementById('toast');
    if(!node){node=document.createElement('div');node.id='toast';node.className='toast';document.body.appendChild(node);}
    node.textContent=(isError?'⚠️ ':'✅ ')+message;node.classList.add('show');
    setTimeout(function(){node.classList.remove('show');},2600);
  }
  function upsert(previous,payload,extra){
    if(previous&&previous.status!=='approved'){
      return window.AICS_MODEL_CLIENT.addVersion(previous.artifactId,{payload:payload,config:extra.config,upstream:extra.upstream});
    }
    return window.AICS_MODEL_CLIENT.createArtifact({
      studioId:STUDIO,modelId:extra.modelId,payload:payload,
      config:extra.config,upstream:extra.upstream,outputKind:extra.outputKind,
    });
  }
  function readBrief(){
    function val(id){var el=document.getElementById(id);return el?String(el.value||''):'';}
    return {
      idea:val('field_0'),
      type:val('shortTypeSel'),
      duration:val('durSel'),
      tone:val('toneSel'),
      language:val('langSel'),
      audience:val('audInput'),
      message:val('mainMsg'),
    };
  }
  function loadAll(){
    return Promise.all([
      window.AICS_ARTIFACTS.list({studioId:STUDIO,modelId:'M1',limit:50}),
      window.AICS_ARTIFACTS.list({studioId:STUDIO,modelId:'M2',limit:50}),
      window.AICS_ARTIFACTS.list({studioId:STUDIO,modelId:'M3',limit:50}),
    ]).then(function(rows){
      state.m1=latest(rows[0]);state.m2=latest(rows[1]);state.m3=latest(rows[2]);
      state.m1Approved=approvedOf(rows[0]);state.m2Approved=approvedOf(rows[1]);state.m3Approved=approvedOf(rows[2]);
      if(state.m2&&state.m2.status!=='stale'&&state.m1Approved&&state.m2.upstreamRef&&
          state.m2.upstreamRef.contentHash!==state.m1Approved.contentHash){
        return window.AICS_ARTIFACTS.markStale(state.m2.id).then(function(){return loadAll();});
      }
      if(state.m3&&state.m3.status!=='stale'&&state.m2Approved&&state.m3.upstreamRef&&
          state.m3.upstreamRef.contentHash!==state.m2Approved.contentHash){
        return window.AICS_ARTIFACTS.markStale(state.m3.id).then(function(){return loadAll();});
      }
      return null;
    }).then(paint);
  }
  function paint(){
    var card=document.getElementById('aicsShortModelPilot');if(!card)return;
    var set=function(id,text){var node=document.getElementById(id);if(node)node.textContent=text;};
    set('shortPilotM1',statusText(state.m1,state.m1Approved));
    set('shortPilotM2',statusText(state.m2,state.m2Approved));
    set('shortPilotM3',statusText(state.m3,state.m3Approved));
    var m1Approve=card.querySelector('[data-pilot="m1-approve"]');
    if(m1Approve)m1Approve.disabled=!(state.m1&&state.m1.status==='generated');
    var m2Approve=card.querySelector('[data-pilot="m2-approve"]');
    if(m2Approve)m2Approve.disabled=!(state.m2&&state.m2.status==='generated');
    var hint=card.querySelector('[data-pilot-hint]');
    if(hint){
      hint.textContent=!state.m1Approved
        ?'Short Brief ကို Create → Approve လုပ်ပြီးမှ Short Script ကို မှတ်တမ်းတင်မည်။'
        :(!state.m2Approved
          ?'Short Script ကို Approve လုပ်ပြီးမှ Video Plan (Model 3) ကို မှတ်တမ်းတင်မည်။'
          :'အဆင့်သုံးဆင့်လုံး အတည်ပြုပြီး — Production Ready။');
    }
  }
  function createBrief(){
    var brief=readBrief();
    if(!brief.idea.trim()){notify('Topic / Idea ဖြည့်ပြီးမှ Brief ဖန်တီးပါ',true);return;}
    var payload={studio:'short',idea:brief.idea.trim(),type:brief.type,duration:brief.duration,
      tone:brief.tone,language:brief.language,audience:brief.audience,message:brief.message};
    var previous=state.m1&&state.m1.status!=='approved'?state.m1:null;
    upsert(previous,payload,{modelId:'M1',outputKind:'short_brief',config:{type:brief.type}})
      .then(loadAll)
      .then(function(){notify('Short Brief ဖန်တီးပြီး');})
      .catch(function(error){notify('Brief ဖန်တီး၍ မရပါ: '+((error&&error.code)||'error'),true);});
  }
  function approve(modelId){
    var record=modelId==='M1'?state.m1:state.m2;
    if(!record||record.status!=='generated'){notify('Approve လုပ်ရန် generated version မရှိပါ',true);return;}
    window.AICS_MODEL_CLIENT.approve(record.id)
      .then(loadAll)
      .then(function(){notify('Model '+(modelId==='M1'?'1':'2')+' အတည်ပြုပြီး');})
      .catch(function(error){notify('Approve မအောင်မြင်ပါ: '+((error&&error.code)||'error'),true);});
  }
  function recordScript(){
    if(!state.m1Approved){notify('Short Brief ကို အရင်အတည်ပြုပါ — Model 2 မှတ်တမ်း မတင်ရသေး',true);return;}
    var el=document.getElementById('shortResult');
    var script=el?String(el.value||''):'';
    if(!script||script===lastRecordedScript)return;
    lastRecordedScript=script;
    var payload={short:script};
    var upstream={artifactId:state.m1Approved.artifactId,version:state.m1Approved.version,contentHash:state.m1Approved.contentHash};
    var previous=state.m2&&state.m2.status!=='approved'?state.m2:null;
    upsert(previous,payload,{modelId:'M2',outputKind:'short_script',upstream:upstream,config:{}})
      .then(loadAll)
      .then(function(){notify('Model 2 (Short Script) မှတ်တမ်းတင်ပြီး — Approve လုပ်ပါ');})
      .catch(function(error){notify('Model 2 မှတ်တမ်းတင်၍ မရပါ: '+((error&&error.code)||'error'),true);});
  }
  function recordPlan(){
    if(!state.m2Approved){
      if(window.currentScenes&&window.currentScenes.length)notify('Short Script ကို Approve လုပ်ပြီးမှ Video Plan မှတ်တမ်းတင်မည်',true);
      return;
    }
    var draft=null;
    try{if(window.studioCollectDraft)draft=window.studioCollectDraft();}catch(error){}
    if(!draft||!draft.scenes||!draft.scenes.length)return;
    var payload={scenes:draft.scenes,characters:draft.characters||[],videoForm:draft.videoForm||{}};
    var hash=null;
    try{hash=window.AICS_MODEL_CLIENT.hashPayload?window.AICS_MODEL_CLIENT.hashPayload(payload):JSON.stringify(payload);}
    catch(error){hash=JSON.stringify(payload);}
    if(hash===lastPlanHash)return;
    lastPlanHash=hash;
    if(window.AICS_PLAN_RECORDER){
      window.AICS_PLAN_RECORDER.record(payload,{studioId:STUDIO,outputKind:'video_plan_v1'}).then(loadAll);
    }
  }
  function installHooks(){
    // Model 2 — intercept the Short result box completion (generate + revise).
    var boxCreate=window.aicsResultBox&&window.aicsResultBox.create;
    if(typeof boxCreate==='function'){
      window.aicsResultBox.create=function(opts){
        var inst=boxCreate.apply(this,arguments);
        if(inst&&opts&&opts.id==='shortResult'&&!inst.__aicsModelHooked&&typeof inst.complete==='function'){
          var original=inst.complete;
          inst.complete=function(){
            var result=original.apply(this,arguments);
            try{recordScript();}catch(error){}
            return result;
          };
          inst.__aicsModelHooked=true;
        }
        return inst;
      };
    }
    // Model 3 — after MAP (scenes) render completes.
    var originalFinal=window.renderFinalResult;
    if(typeof originalFinal==='function'){
      window.renderFinalResult=function(){
        var result=originalFinal.apply(this,arguments);
        try{recordPlan();}catch(error){}
        return result;
      };
    }
  }
  function mount(){
    installHooks();
    if(document.getElementById('aicsShortModelPilot'))return;
    var host=document.querySelector('.aics-work');if(!host)return;
    var card=document.createElement('section');
    card.className='card';card.id='aicsShortModelPilot';
    card.innerHTML=''
      +'<div class="card-title">Universal 3-Model <span class="card-title-sub">PILOT</span></div>'
      +'<p class="story-intro" data-pilot-hint></p>'
      +'<div style="display:flex;flex-direction:column;gap:10px">'
      +'<div style="display:flex;gap:8px;align-items:center;justify-content:space-between;flex-wrap:wrap">'
      +'<div><strong>M1 · Brief</strong><div style="font-size:12px;opacity:.75" id="shortPilotM1">Not created</div></div>'
      +'<div style="display:flex;gap:8px"><button type="button" class="btn btn-secondary" data-pilot="m1-create">Create Brief</button>'
      +'<button type="button" class="btn btn-primary" data-pilot="m1-approve" disabled>Approve</button></div></div>'
      +'<div style="display:flex;gap:8px;align-items:center;justify-content:space-between;flex-wrap:wrap">'
      +'<div><strong>M2 · Short Script</strong><div style="font-size:12px;opacity:.75" id="shortPilotM2">Not created</div></div>'
      +'<div style="display:flex;gap:8px"><button type="button" class="btn btn-primary" data-pilot="m2-approve" disabled>Approve</button></div></div>'
      +'<div style="display:flex;gap:8px;align-items:center;justify-content:space-between;flex-wrap:wrap">'
      +'<div><strong>M3 · Video Plan</strong><div style="font-size:12px;opacity:.75" id="shortPilotM3">Not created</div></div>'
      +'<div style="font-size:12px;opacity:.75">MAP ထုတ်ပြီးချိန် အလိုအလျောက် မှတ်တမ်းတင်မည်</div></div>'
      +'</div>';
    host.insertBefore(card,host.firstChild);
    card.addEventListener('click',function(event){
      var button=event.target&&event.target.closest?event.target.closest('[data-pilot]'):null;
      if(!button||button.disabled)return;
      var action=button.getAttribute('data-pilot');
      if(action==='m1-create')createBrief();
      else if(action==='m1-approve')approve('M1');
      else if(action==='m2-approve')approve('M2');
    });
    loadAll().catch(function(){});
  }

  window.AICS_SHORT_MODEL={refresh:loadAll,state:state};
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount);
  else mount();
})();`;
