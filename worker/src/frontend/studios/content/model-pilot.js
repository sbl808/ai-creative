// Content Studio — Universal 3-Model pilot (Phase 8).
// Additive card + hooks; existing Content steps, streaming and API stay untouched.
export const CONTENT_MODEL_PILOT_SCRIPT = String.raw`(function(){
  if(!window.AICS_CONTENT_MODEL_PILOT)return;
  if(!window.AICS_ARTIFACTS||!window.AICS_MODEL_CLIENT)return;

  var STUDIO='content';
  var state={m1:null,m2:null,m3:null,m1Approved:null,m2Approved:null,m3Approved:null};
  var lastRecordedContent=null;

  function token(){try{return localStorage.getItem('aics_token')||'';}catch(error){return '';}}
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
    var idea='';
    try{var el=document.getElementById('ideaInput');if(el)idea=String(el.value||'');}catch(error){}
    var type='';
    try{var typeEl=document.getElementById('contentTypeSel');if(typeEl)type=String(typeEl.value||'');}catch(error){}
    var level='';
    try{var levelEl=document.getElementById('generationLevelSel');if(levelEl)level=String(levelEl.value||'');}catch(error){}
    return {idea:idea,type:type,level:level};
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
    var card=document.getElementById('aicsContentModelPilot');if(!card)return;
    var set=function(id,text){var node=document.getElementById(id);if(node)node.textContent=text;}
    set('contentPilotM1',statusText(state.m1,state.m1Approved));
    set('contentPilotM2',statusText(state.m2,state.m2Approved));
    set('contentPilotM3',statusText(state.m3,state.m3Approved));
    var m1Approve=card.querySelector('[data-pilot="m1-approve"]');
    if(m1Approve)m1Approve.disabled=!(state.m1&&state.m1.status==='generated');
    var m2Approve=card.querySelector('[data-pilot="m2-approve"]');
    if(m2Approve)m2Approve.disabled=!(state.m2&&state.m2.status==='generated');
    var hint=card.querySelector('[data-pilot-hint]');
    if(hint){
      hint.textContent=!state.m1Approved
        ?'Content Brief ကို Create → Approve လုပ်ပြီးမှ Content (Model 2) ကို မှတ်တမ်းတင်မည်။'
        :(!state.m2Approved
          ?'Content ကို Approve လုပ်ပြီးမှ Video Plan (Model 3) ကို မှတ်တမ်းတင်မည်။'
          :'အဆင့်သုံးဆင့်လုံး အတည်ပြုပြီး — Production Ready။');
    }
  }
  function createBrief(){
    var brief=readBrief();
    if(!brief.idea){notify('Content Idea ဖြည့်ပြီးမှ Brief ဖန်တီးပါ',true);return;}
    var payload={studio:'content',idea:brief.idea,type:brief.type,level:brief.level};
    var previous=state.m1&&state.m1.status!=='approved'?state.m1:null;
    upsert(previous,payload,{modelId:'M1',outputKind:'content_brief',config:{type:brief.type}})
      .then(loadAll)
      .then(function(){notify('Content Brief ဖန်တီးပြီး');})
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
    if(!state.m1Approved){notify('Content Brief ကို အရင်အတည်ပြုပါ — Model 2 မှတ်တမ်း မတင်ရသေး',true);return;}
    var content='';
    try{content=String((window.lastResult&&window.lastResult.content)||'');}catch(error){}
    if(!content||content===lastRecordedContent)return;
    lastRecordedContent=content;
    var payload={content:content};
    var upstream={artifactId:state.m1Approved.artifactId,version:state.m1Approved.version,contentHash:state.m1Approved.contentHash};
    var previous=state.m2&&state.m2.status!=='approved'?state.m2:null;
    upsert(previous,payload,{modelId:'M2',outputKind:'content_script',upstream:upstream,config:{}})
      .then(loadAll)
      .then(function(){notify('Model 2 (Content) မှတ်တမ်းတင်ပြီး — Approve လုပ်ပါ');})
      .catch(function(error){notify('Model 2 မှတ်တမ်းတင်၍ မရပါ: '+((error&&error.code)||'error'),true);});
  }
  function recordPlan(plan){
    if(!plan)return;
    if(window.AICS_PLAN_RECORDER){
      window.AICS_PLAN_RECORDER.record(plan,{studioId:STUDIO,outputKind:'video_plan_v1'}).then(loadAll);
    }
  }
  function installHooks(){
    var originalRender=window.renderContentResult;
    if(typeof originalRender==='function'){
      window.renderContentResult=function(){
        var result=originalRender.apply(this,arguments);
        try{recordScript();}catch(error){}
        return result;
      };
    }
    var originalPlan=window.renderVideoPlan;
    if(typeof originalPlan==='function'){
      window.renderVideoPlan=function(data){
        var result=originalPlan.apply(this,arguments);
        try{recordPlan(data);}catch(error){}
        return result;
      };
    }
  }
  function mount(){
    installHooks();
    if(document.getElementById('aicsContentModelPilot'))return;
    var host=document.querySelector('.aics-work');if(!host)return;
    var card=document.createElement('section');
    card.className='card';card.id='aicsContentModelPilot';
    card.innerHTML=''
      +'<div class="card-title">Universal 3-Model <span class="card-title-sub">PILOT</span></div>'
      +'<p class="story-intro" data-pilot-hint></p>'
      +'<div style="display:flex;flex-direction:column;gap:10px">'
      +'<div style="display:flex;gap:8px;align-items:center;justify-content:space-between;flex-wrap:wrap">'
      +'<div><strong>M1 · Brief</strong><div style="font-size:12px;opacity:.75" id="contentPilotM1">Not created</div></div>'
      +'<div style="display:flex;gap:8px"><button type="button" class="btn btn-secondary" data-pilot="m1-create">Create Brief</button>'
      +'<button type="button" class="btn btn-primary" data-pilot="m1-approve" disabled>Approve</button></div></div>'
      +'<div style="display:flex;gap:8px;align-items:center;justify-content:space-between;flex-wrap:wrap">'
      +'<div><strong>M2 · Content</strong><div style="font-size:12px;opacity:.75" id="contentPilotM2">Not created</div></div>'
      +'<div style="display:flex;gap:8px"><button type="button" class="btn btn-primary" data-pilot="m2-approve" disabled>Approve</button></div></div>'
      +'<div style="display:flex;gap:8px;align-items:center;justify-content:space-between;flex-wrap:wrap">'
      +'<div><strong>M3 · Video Plan</strong><div style="font-size:12px;opacity:.75" id="contentPilotM3">Not created</div></div>'
      +'<div style="font-size:12px;opacity:.75">Video Plan ထုတ်ပြီးချိန် အလိုအလျောက် မှတ်တမ်းတင်မည်</div></div>'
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

  window.AICS_CONTENT_MODEL={refresh:loadAll,state:state};
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount);
  else mount();
})();`;
