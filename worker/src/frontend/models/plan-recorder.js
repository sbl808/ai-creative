// Shared browser recorder: turn an approved Model 2 artifact + a generated plan
// into a Model 3 artifact (Phase 7). Additive only; no server writes.
export const PLAN_RECORDER_SCRIPT = String.raw`(function(){
  if(!window.AICS_ARTIFACTS||!window.AICS_MODEL_CLIENT)return;

  function token(){try{return localStorage.getItem('aics_token')||'';}catch(error){return '';}}
  function latest(rows){
    return (rows||[]).slice().sort(function(a,b){return b.version-a.version;})[0]||null;
  }
  function approvedOf(rows){
    return (rows||[]).filter(function(row){return row.status==='approved';})
      .sort(function(a,b){
        var byUpdate=String(b.updatedAt||'').localeCompare(String(a.updatedAt||''));
        return byUpdate!==0?byUpdate:b.version-a.version;
      })[0]||null;
  }
  function notify(message,isError){
    var node=document.getElementById('toast');
    if(!node){node=document.createElement('div');node.id='toast';node.className='toast';document.body.appendChild(node);}
    node.textContent=(isError?'⚠️ ':'✅ ')+message;node.classList.add('show');
    setTimeout(function(){node.classList.remove('show');},2600);
  }
  function upsert(previous,payload,extra){
    if(previous&&previous.status!=='approved'){
      return window.AICS_MODEL_CLIENT.addVersion(previous.artifactId,{
        payload:payload,config:extra.config,upstream:extra.upstream,
      });
    }
    return window.AICS_MODEL_CLIENT.createArtifact({
      studioId:extra.studioId,modelId:extra.modelId,payload:payload,
      config:extra.config,upstream:extra.upstream,outputKind:extra.outputKind,
    });
  }

  function record(plan,options){
    var studioId=String((options&&options.studioId)||'story');
    var outputKind=String((options&&options.outputKind)||'video_plan_v1');
    if(!plan||(!(plan.scenes&&plan.scenes.length)&&!(plan.characters&&plan.characters.length))){
      return Promise.resolve(null);
    }
    return window.AICS_ARTIFACTS.list({studioId:studioId,modelId:'M2',limit:50}).then(function(rows){
      var approved=approvedOf(rows);
      if(!approved){notify('Story (Model 2) ကို Approve မလုပ်ရသေးပါ — Model 3 မှတ်တမ်း မတင်ပါ',true);return null;}
      return window.AICS_ARTIFACTS.list({studioId:studioId,modelId:'M3',limit:50}).then(function(m3Rows){
        var previous=latest(m3Rows);
        var payload={
          contractVersion:plan.contractVersion===undefined?null:plan.contractVersion,
          characters:plan.characters||[],
          scenes:plan.scenes||[],
        };
        var upstream={artifactId:approved.artifactId,version:approved.version,contentHash:approved.contentHash};
        return upsert(previous,payload,{studioId:studioId,modelId:'M3',outputKind:outputKind,upstream:upstream,config:{}})
          .then(function(created){
            return window.AICS_MODEL_CLIENT.validateHandoff({
              studioId:studioId,fromModel:'M2',toModel:'M3',
              version:created.version,contentHash:created.contentHash,payload:payload,upstream:upstream,
            },token()).then(function(result){
              if(!result||result.ok!==true){
                return Promise.reject(Object.assign(new Error('handoff_rejected'),{code:(result&&result.error)||'handoff_rejected'}));
              }
              notify('Model 3 (Video Plan) မှတ်တမ်းတင်ပြီး — Handoff အတည်ပြု');
              return created;
            });
          });
      });
    }).catch(function(error){
      notify('Model 3 မှတ်တမ်းတင်၍ မရပါ: '+((error&&error.code)||'error'),true);
      return null;
    });
  }

  window.AICS_PLAN_RECORDER=Object.freeze({record:record});
})();`;
