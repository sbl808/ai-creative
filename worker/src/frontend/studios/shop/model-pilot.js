// Shop Studio — Universal 3-Model pilot (Phase 8 rollout).
// Additive card + hooks; existing Shop main/content/video/audio/image flows untouched.
export const SHOP_MODEL_PILOT_SCRIPT = String.raw`(function(){
  if(!window.AICS_SHOP_MODEL_PILOT)return;
  if(!window.AICS_ARTIFACTS||!window.AICS_MODEL_CLIENT)return;

  var STUDIO='shop';
  var state={m1:null,m2:null,m3:null,m1Approved:null,m2Approved:null,m3Approved:null};
  var lastScriptHash=null;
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
    if(window.showToast){window.showToast(message,isError?'error':'success');return;}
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
  function hashOf(value){
    try{if(window.AICS_MODEL_CLIENT.hashPayload)return window.AICS_MODEL_CLIENT.hashPayload(value);}catch(error){}
    return JSON.stringify(value);
  }
  function val(id){var el=document.getElementById(id);return el?String(el.value||''):'';}
  function readBrief(){
    return {
      productName:val('prodName'),
      description:val('prodDesc'),
      category:val('prodCategory'),
      brand:val('prodBrand'),
      price:val('prodPrice')+' '+val('prodCurrency'),
      purpose:val('contentPurposeSel'),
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
    var card=document.getElementById('aicsShopModelPilot');if(!card)return;
    var set=function(id,text){var node=document.getElementById(id);if(node)node.textContent=text;};
    set('shopPilotM1',statusText(state.m1,state.m1Approved));
    set('shopPilotM2',statusText(state.m2,state.m2Approved));
    set('shopPilotM3',statusText(state.m3,state.m3Approved));
    var m1Approve=card.querySelector('[data-pilot="m1-approve"]');
    if(m1Approve)m1Approve.disabled=!(state.m1&&state.m1.status==='generated');
    var m2Approve=card.querySelector('[data-pilot="m2-approve"]');
    if(m2Approve)m2Approve.disabled=!(state.m2&&state.m2.status==='generated');
    var hint=card.querySelector('[data-pilot-hint]');
    if(hint){
      hint.textContent=!state.m1Approved
        ?'Product Brief ကို Create → Approve လုပ်ပြီးမှ Shop Content (Model 2) ကို မှတ်တမ်းတင်မည်။'
        :(!state.m2Approved
          ?'Shop Content ကို Approve လုပ်ပြီးမှ Video Plan (Model 3) ကို မှတ်တမ်းတင်မည်။'
          :'အဆင့်သုံးဆင့်လုံး အတည်ပြုပြီး — Production Ready။');
    }
  }
  function createBrief(){
    var brief=readBrief();
    if(!brief.productName.trim()&&!brief.description.trim()){
      notify('Product Name သို့မဟုတ် Description ဖြည့်ပြီးမှ Brief ဖန်တီးပါ',true);return;
    }
    var payload={studio:'shop',productName:brief.productName,description:brief.description,
      category:brief.category,brand:brief.brand,price:brief.price,purpose:brief.purpose};
    var previous=state.m1&&state.m1.status!=='approved'?state.m1:null;
    upsert(previous,payload,{modelId:'M1',outputKind:'product_brief',config:{purpose:brief.purpose}})
      .then(loadAll)
      .then(function(){notify('Product Brief ဖန်တီးပြီး');})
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
    if(!state.m1Approved)return;
    var shop=window.shopState;
    var text=shop&&shop.content?String(shop.content.result||''):'';
    if(!text)return;
    var hash=hashOf({text:text});
    if(hash===lastScriptHash)return;
    lastScriptHash=hash;
    var upstream={artifactId:state.m1Approved.artifactId,version:state.m1Approved.version,contentHash:state.m1Approved.contentHash};
    var previous=state.m2&&state.m2.status!=='approved'?state.m2:null;
    upsert(previous,{content:text},{modelId:'M2',outputKind:'shop_script',upstream:upstream,config:{}})
      .then(loadAll)
      .then(function(){notify('Model 2 (Shop Content) မှတ်တမ်းတင်ပြီး — Approve လုပ်ပါ');})
      .catch(function(error){notify('Model 2 မှတ်တမ်းတင်၍ မရပါ: '+((error&&error.code)||'error'),true);});
  }
  function recordPlan(){
    if(!state.m2Approved)return;
    var shop=window.shopState;
    var result=shop&&shop.video?shop.video.result:null;
    if(!result||!result.scenes||!result.scenes.length)return;
    var payload={product:result.product||null,characters:result.characters||[],scenes:result.scenes||[]};
    var hash=hashOf(payload);
    if(hash===lastPlanHash)return;
    lastPlanHash=hash;
    if(window.AICS_PLAN_RECORDER){
      window.AICS_PLAN_RECORDER.record(payload,{studioId:STUDIO,outputKind:'video_plan_v1'}).then(loadAll);
    }
  }
  function installHooks(){
    // Shop has no single result-render hook: autoSave() runs after every
    // content/video completion, so both models are recorded from saved state.
    var originalSave=window.autoSave;
    if(typeof originalSave==='function'){
      window.autoSave=function(){
        var result=originalSave.apply(this,arguments);
        try{recordScript();recordPlan();}catch(error){}
        return result;
      };
    }
  }
  function mount(){
    installHooks();
    if(document.getElementById('aicsShopModelPilot'))return;
    var host=document.querySelector('.aics-work');if(!host)return;
    var card=document.createElement('section');
    card.className='card';card.id='aicsShopModelPilot';
    card.innerHTML=''
      +'<div class="card-title">Universal 3-Model <span class="card-title-sub">PILOT</span></div>'
      +'<p style="font-size:13px;opacity:.8;margin:0 0 10px" data-pilot-hint></p>'
      +'<div style="display:flex;flex-direction:column;gap:10px">'
      +'<div style="display:flex;gap:8px;align-items:center;justify-content:space-between;flex-wrap:wrap">'
      +'<div><strong>M1 · Product Brief</strong><div style="font-size:12px;opacity:.75" id="shopPilotM1">Not created</div></div>'
      +'<div style="display:flex;gap:8px"><button type="button" class="btn btn-secondary" data-pilot="m1-create">Create Brief</button>'
      +'<button type="button" class="btn btn-primary" data-pilot="m1-approve" disabled>Approve</button></div></div>'
      +'<div style="display:flex;gap:8px;align-items:center;justify-content:space-between;flex-wrap:wrap">'
      +'<div><strong>M2 · Shop Content</strong><div style="font-size:12px;opacity:.75" id="shopPilotM2">Not created</div></div>'
      +'<div style="display:flex;gap:8px"><button type="button" class="btn btn-primary" data-pilot="m2-approve" disabled>Approve</button></div></div>'
      +'<div style="display:flex;gap:8px;align-items:center;justify-content:space-between;flex-wrap:wrap">'
      +'<div><strong>M3 · Video Plan</strong><div style="font-size:12px;opacity:.75" id="shopPilotM3">Not created</div></div>'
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

  window.AICS_SHOP_MODEL={refresh:loadAll,state:state};
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount);
  else mount();
})();`;
