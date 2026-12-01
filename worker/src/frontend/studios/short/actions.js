// AI Creative Studio — Short Studio / actions.js (V2 refactor)
// Browser-side actions — extracted VERBATIM from frontend/short.js (v1, byte-identical slice).
// The whole <script> is reassembled in page.js in the original source order.
export const ACTIONS_SCRIPT = `// ===================== Step 01 → 02 → 03 (Short Generate — GLOBAL RESULT UI Streaming) =====================
function collectShortIdea(){
  var lines=[],valid=true;
  var topic=document.getElementById('field_0').value.trim();
  if(!topic)valid=false;
  function add(label,val){if(val&&String(val).trim())lines.push(label+': '+String(val).trim());}
  var stMeta=SHORT_TYPES[parseInt(selectedShortType,10)-1];
  add('Short Type',stMeta?stMeta.label:selectedShortType);
  add('Duration',sel('durSel'));
  add('Tone',sel('toneSel'));
  add('Language',sel('langSel'));
  add('Target Audience',document.getElementById('audInput')?document.getElementById('audInput').value:'');
  add('Topic',topic);
  add('Main Message',document.getElementById('mainMsg')?document.getElementById('mainMsg').value:'');
  add('Additional Instructions',document.getElementById('extraInstr')?document.getElementById('extraInstr').value:'');
  add('Hook',document.getElementById('advHook')?document.getElementById('advHook').value:'');
  add('Call To Action',document.getElementById('advCta')?document.getElementById('advCta').value:'');
  add('Character Information',document.getElementById('advCharInfo')?document.getElementById('advCharInfo').value:'');
  add('Location',document.getElementById('advLocation')?document.getElementById('advLocation').value:'');
  add('Visual Style',document.getElementById('advVisualStyle')?document.getElementById('advVisualStyle').value:'');
  add('Ending Style',document.getElementById('advEnding')?document.getElementById('advEnding').value:'');
  return{text:lines.join('\\n'),valid:valid};
}

function generateShort(){
  if(shortBusy)return;
  var collected=collectShortIdea();
  if(!collected.valid){showError('genError','Short အကြောင်းအရာကို အနည်းဆုံး ဖြည့်ရေးပါ။');return;}
  var stMeta=SHORT_TYPES[parseInt(selectedShortType,10)-1];
  if(stMeta&&stMeta.pro&&!isPro){showToastMsg('ဒီ Type ကို Pro User သာ အသုံးပြုနိုင်ပါသည်။');return;}
  var idea=collected.text;
  hideError('genError');hideStepError('genError2','genRetry2');
  shortBusy=true;
  currentShort='';
  studioMarkDone(1);
  // GLOBAL RESULT UI — Result Box ကို ချက်ချင်းပြပြီး AI chunks များကို progressive ပြသည်
  var sb=document.getElementById('shortResultBody');if(sb)sb.style.display='';
  var rbox=shortResultBox();
  rbox.start('AI က သင့်အတွက် Short Script ကို ရေးသားနေသည်...');
  if(window.studioForceGoStep)window.studioForceGoStep(2);
  else window.studioGoStep(2);
  if(window.studioSetLoading)window.studioSetLoading({on:true});
  streamCall('/api/studio/short/generate',{idea:idea,type:selectedShortType},{
    onChunk:function(t){rbox.appendChunk(t);},
    onDone:function(data){
      currentShort=data.short||'';
      currentShortIdea=idea;
      if(window.studioSetLoading)window.studioSetLoading({on:false});
      rbox.complete({content:data.short||''});
      studioMarkDone(1);studioMarkDone(2);
      document.getElementById('reviseHistory').innerHTML='';
      shortBusy=false;
      if(window.studioForceGoStep)window.studioForceGoStep(2);
      else window.studioGoStep(2);
      showToastMsg('✓ Short Script ရေးပြီးပါပြီ');
      autoSave();
    },
    onError:function(err){
      console.error('Short Generate Error:', err);
      if(window.studioSetLoading)window.studioSetLoading({on:false});
      rbox.setError(friendlyMsg(err,'short'));
      shortBusy=false;
      var sb3=document.getElementById('shortResultBody');if(sb3)sb3.style.display='';
      showStepError('genError2','genRetry2',friendlyMsg(err,'short'));
      // Error → Result section အတွင်းတွင် error + retry ပြသည် (existing error UI ကို ထိန်းထားသည်)
      if(window.studioUnmarkDone)window.studioUnmarkDone(2);
      showToastMsg('⚠️ '+(friendlyMsg(err,'short').replace(/\\n/g,' ')));
    }
  });
}

// ===================== Auto Expand (Global Result Box handles streaming display) =====================
function autoExpand(ta){if(!ta)return;ta.style.height='auto';ta.style.height=(ta.scrollHeight+2)+'px';}
function onShortEdit(){
  var ta=document.getElementById('shortResult');
  if(ta){currentShort=ta.value;autoExpand(ta);}
}

// ===================== Step 03 — Revise (GLOBAL RESULT UI Streaming) =====================
function reviseShort(){
  var instruction=document.getElementById('feedbackInput').value.trim();
  if(!instruction){showError('revError','ဘယ်လိုပြင်ချင်လဲ ရေးပါ');return;}
  if(!currentShort){showError('revError','အရင် Short Script ကို ဖန်တီးပါ');return;}
  hideError('revError');
  document.getElementById('revLoading').classList.add('show');
  document.getElementById('reviseBtn').disabled=true;
  addHistory('user',instruction);
  document.getElementById('feedbackInput').value='';
  var latestShort=document.getElementById('shortResult').value;
  var rbox=shortResultBox();
  rbox.start('AI ပြန်ပြင်နေသည်...');
  streamCall('/api/studio/short/revise',{idea:currentShortIdea,type:selectedShortType,currentShort:latestShort,instruction:instruction},{
    onChunk:function(t){rbox.appendChunk(t);},
    onDone:function(data){
      currentShort=data.short||'';
      rbox.complete({content:data.short||''});
      addHistory('ai','ပြင်ဆင်ပြီးပါပြီ — အထက်က Short Script ထဲမှာ ကြည့်ပါ');
      autoSave();
    },
    onError:function(err){
      rbox.setError(friendlyMsg(err,'short'));
      showError('revError',friendlyMsg(err,'short'));
    }
  }).finally(function(){document.getElementById('revLoading').classList.remove('show');document.getElementById('reviseBtn').disabled=false;});
}
function addHistory(role,text){
  var div=document.createElement('div');div.className='revise-msg '+role;
  div.innerHTML='<div class="role">'+(role==='user'?'သင် (User)':'AI')+'</div>'+escapeHtml(text);
  document.getElementById('reviseHistory').appendChild(div);
  document.getElementById('reviseHistory').scrollTop=document.getElementById('reviseHistory').scrollHeight;
}
function focusRevise(){
  var r=document.getElementById('revise-section');
  if(r)r.scrollIntoView({behavior:'smooth',block:'center'});
  var f=document.getElementById('feedbackInput');
  if(f)f.focus();
}

// ===================== 03 → 04 (User နောက်ဆုံးပြင်ထားသော Final Short Script ကို ပို့သည်) =====================
function goToVideoForm(){
  var ta=document.getElementById('shortResult');
  if(ta)currentShort=ta.value;
  if(!currentShort||!currentShort.trim()){showToastMsg('ဗီဒီယို ဖန်တီးရန် Short Script မရှိသေးပါ');return;}
  stMarkDone(2);
  videoStarted=true;
  fillVideoScriptField();
  stSetMode('video');
  stGoForce(3);
  autoSave();
}
function fillVideoScriptField(){
  var ta=document.getElementById('videoScriptInput');
  if(!ta)return;
  ta.value=currentShort||'';
  autoExpand(ta);
}

// ===================== Step 04 → 05 → 06 (Short Video Plan) =====================
function generateShortVideoPlan(){
  if(planBusy)return;
  var script=document.getElementById('videoScriptInput').value.trim();
  if(!script){showError('planError','Short Script ထည့်ရန် လိုအပ်ပါသည် — Step 02 မှာ Script ရေးပြီးမှ ဆက်လုပ်ပါ');return;}
  hideError('planError');hideStepError('planError5','planRetry5');
  planBusy=true;
  var btn=document.getElementById('shortVideoBtn');
  if(btn)btn.disabled=true;
  studioMarkDone(3);
  // Unified: Video Result section အတွင်း loading ပြသည်
  if(window.aicsResultLoading)window.aicsResultLoading.show('planLoading','AI က သင့်အတွက် Short Video ကို ပြင်ဆင်နေသည်...',script);
  if(window.studioForceGoStep)window.studioForceGoStep(4);
  else window.studioGoStep(4);
  if(window.studioSetLoading)window.studioSetLoading({on:true});
  var continuity=document.getElementById('vidContinuity');
  var body={
    idea:script,
    type:selectedShortType,
    videoStyle:sel('vidStyleSel'),
    aspectRatio:sel('vidRatioSel'),
    duration:sel('vidDurationSel'),
    sceneDuration:sel('vidSceneSel'),
    visualStyle:sel('vidVisualSel'),
    cameraStyle:sel('vidCamSel'),
    language:sel('vidLangSel'),
    characterContinuity:(continuity&&continuity.checked)?'true':'false',
    additionalInstructions:document.getElementById('vidExtra')?document.getElementById('vidExtra').value.trim():''
  };
  if(refImages.length>0){
    body.images=refImages.map(function(img){return{base64:img.base64,mimeType:img.mimeType};});
  }
  apiCall('/api/studio/short/video',body)
    .then(function(data){
      currentScenes=data.scenes||[];
      currentCharacters=data.characters||[];
      if(window.aicsResultLoading)window.aicsResultLoading.hide('planLoading');
      if(window.studioSetLoading)window.studioSetLoading({on:false});
      studioMarkDone(3);studioMarkDone(4);
      planBusy=false;
      if(btn)btn.disabled=false;
      if(window.studioForceGoStep)window.studioForceGoStep(4);
      else window.studioGoStep(4);
      renderFinalResult();
      showToastMsg('✓ Short Video ပြင်ဆင်ပြီးပါပြီ');
      autoSave();
    })
    .catch(function(err){
      console.error('Short Video Plan Error:', err);
      if(window.aicsResultLoading)window.aicsResultLoading.hide('planLoading');
      if(window.studioSetLoading)window.studioSetLoading({on:false});
      planBusy=false;
      if(btn)btn.disabled=false;
      showStepError('planError5','planRetry5',friendlyMsg(err,'video'));
      // Error → Result section အတွင်းတွင် error + retry ပြသည် (existing error UI ကို ထိန်းထားသည်)
      if(window.studioUnmarkDone)window.studioUnmarkDone(4);
      showToastMsg('⚠️ '+(friendlyMsg(err,'video').replace(/\\n/g,' ')));
    });
}

// ===================== Reference Images (Short-specific) =====================
function onRefImageSelected(){
  var fileInput=document.getElementById('refImageInput');
  var files=fileInput.files;
  for(var i=0;i<files.length;i++){
    if(refImages.length>=MAX_REF_IMAGES){
      showToastMsg('Reference ပုံ အများဆုံး '+MAX_REF_IMAGES+' ပုံပဲ တင်လို့ရပါတယ်။');
      break;
    }
    var file=files[i];
    if(file.size>5*1024*1024){
      showToastMsg("'"+file.name+"' ပုံသည် 5MB ထက် ကျော်နေလို့ ကျော်သွားပါမည်။");
      continue;
    }
    addRefImageFile(file);
  }
  fileInput.value='';
}
function addRefImageFile(file){
  var reader=new FileReader();
  reader.onload=function(e){
    refImages.push({
      dataUrl:e.target.result,
      base64:e.target.result.split(',')[1],
      mimeType:file.type
    });
    renderRefPreviews();
    autoSave();
  };
  reader.readAsDataURL(file);
}
function renderRefPreviews(){
  var container=document.getElementById('refPreview');
  if(!container)return;
  container.innerHTML='';
  refImages.forEach(function(img,idx){
    var thumb=document.createElement('div');
    thumb.className='ref-thumb';
    var imgEl=document.createElement('img');
    imgEl.src=img.dataUrl;
    var removeBtn=document.createElement('button');
    removeBtn.className='remove-x';
    removeBtn.textContent='✕';
    removeBtn.dataset.aicsAction='remove-ref-image';
    removeBtn.dataset.aicsIndex=String(idx);
    thumb.appendChild(imgEl);
    thumb.appendChild(removeBtn);
    container.appendChild(thumb);
  });
}
function removeRefImage(idx){
  refImages.splice(idx,1);
  renderRefPreviews();
  autoSave();
}

// ===================== Step 06 — Short MAP (Characters + Scenes) =====================
function durText(d){
  if(d===undefined||d===null||d==='')return '';
  if(typeof d==='number')return d+' sec';
  var s=String(d).trim();
  return /sec/i.test(s)?s:(s+' sec');
}
function resolveSceneCharacters(idx){
  var s=currentScenes[idx];if(!s)return '-';
  var ids=(s.characterIds&&s.characterIds.length)?s.characterIds:(Array.isArray(s.characters)?s.characters:[]);
  if(!ids.length)return '-';
  var names=[];
  for(var i=0;i<ids.length;i++){
    var id=ids[i],found=null;
    for(var k=0;k<currentCharacters.length;k++){
      if(currentCharacters[k].id===id||currentCharacters[k].name===id){found=currentCharacters[k];break;}
    }
    names.push(found?(found.name||id):id);
  }
  return names.join(', ');
}
function shortPngDataUrl(value){
  if(typeof value!=='string'||!value)return '';
  var payload=value;
  var prefix='data:image/png;base64,';
  if(value.slice(0,5).toLowerCase()==='data:'){
    if(value.slice(0,prefix.length).toLowerCase()!==prefix)return '';
    payload=value.slice(prefix.length);
  }
  if(!payload||payload.length%4!==0||!/^[A-Za-z0-9+/]*={0,2}$/.test(payload))return '';
  var binary='';
  try{binary=atob(payload);}catch(error){return '';}
  if(binary.length<8)return '';
  var signature=[137,80,78,71,13,10,26,10];
  for(var i=0;i<signature.length;i++){
    if(binary.charCodeAt(i)!==signature[i])return '';
  }
  return prefix+payload;
}
function shortAppendText(parent,tag,className,value){
  var node=document.createElement(tag);
  if(className)node.className=className;
  node.textContent=value===undefined||value===null?'':String(value);
  parent.appendChild(node);
  return node;
}
function shortActionButton(label,action,index,className){
  var button=document.createElement('button');
  button.type='button';
  button.className=className||'btn-ghost';
  button.textContent=label;
  button.dataset.aicsAction=action;
  button.dataset.aicsIndex=String(index);
  return button;
}
function shortRenderImage(area,value,imageClass,emptyText,downloadName){
  if(!area)return false;
  area.replaceChildren();
  var src=shortPngDataUrl(value);
  if(!src){
    shortAppendText(area,'div','empty-note',emptyText||'ရုပ်ပုံ မရှိသေးပါ');
    return false;
  }
  var image=document.createElement('img');
  if(imageClass)image.className=imageClass;
  image.src=src;
  image.alt='Generated reference image';
  area.appendChild(image);
  if(downloadName){
    var saveRow=shortAppendText(area,'div','scene-image-save','');
    var link=document.createElement('a');
    link.className='btn-ghost';
    link.href=src;
    link.download=downloadName;
    link.textContent='💾 Save Image';
    saveRow.appendChild(link);
  }
  return true;
}
function shortRenderImageLoading(area,isEnvironment){
  if(!area)return;
  area.replaceChildren();
  var loading=shortAppendText(area,'div',isEnvironment?'scene-image-loading scene-image-loading-env':'scene-image-loading','');
  shortAppendText(loading,'div','spinner','');
  shortAppendText(loading,'span','scene-image-loading-text','ရုပ်ပုံ ဖန်တီးနေပါသည်...');
}
function shortRenderImageError(area,message,action,index){
  if(!area)return;
  area.replaceChildren();
  shortAppendText(area,'div','scene-image-error',message||'ရုပ်ပုံ ဖန်တီးမှု မအောင်မြင်ပါ။');
  var retry=shortAppendText(area,'div','scene-image-retry','');
  retry.appendChild(shortActionButton('↻ ထပ်စမ်းပါ',action,index));
}
function renderFinalResult(){
  var container=document.getElementById('finalResult');
  if(!container)return;
  container.replaceChildren();

  if(currentCharacters&&currentCharacters.length){
    var characterCard=shortAppendText(container,'div','card','');
    shortAppendText(characterCard,'div','card-title','🎭 Characters');
    for(var i=0;i<currentCharacters.length;i++){
      var character=currentCharacters[i]||{};
      var characterCardItem=shortAppendText(characterCard,'div','final-char-card','');
      var header=shortAppendText(characterCardItem,'div','final-char-head','');
      shortAppendText(header,'span','final-char-name','👤 '+(character.name||'Character '+(i+1)));
      shortAppendText(header,'span','final-char-id',character.id||('char_'+String(i+1).padStart(2,'0')));

      var meta=shortAppendText(characterCardItem,'div','final-char-meta','');
      if(character.age)shortAppendText(meta,'div','','🎂 အသက် '+character.age);
      if(character.role)shortAppendText(meta,'div','','🎭 Role: '+character.role);
      if(character.description)shortAppendText(meta,'div','','📝 '+character.description);
      if(!meta.childNodes.length)meta.remove();

      var imageArea=shortAppendText(characterCardItem,'div','final-char-img','');
      imageArea.id='charImg_'+i;
      shortRenderImage(imageArea,imgCache['char_'+i]||character.referenceImage||'','aics-pv-img','ရုပ်ပုံ မရှိသေးပါ');

      shortAppendText(characterCardItem,'div','final-prompt-label','Character Reference Prompt');
      shortAppendText(characterCardItem,'div','final-prompt-text',character.characterPrompt||character.prompt||'(မရှိပါ)');
      var buttons=shortAppendText(characterCardItem,'div','btn-row','');
      buttons.appendChild(shortActionButton('📋 Copy Prompt','copy-char-prompt',i));
      buttons.appendChild(shortActionButton('🎨 Character Image ဖန်တီးရန်','generate-char-image',i));
    }
  }

  if(currentScenes&&currentScenes.length){
    var sceneCard=shortAppendText(container,'div','card','');
    shortAppendText(sceneCard,'div','card-title','🎬 Scenes');
    for(var j=0;j<currentScenes.length;j++){
      var scene=currentScenes[j]||{};
      var sceneItem=shortAppendText(sceneCard,'div','final-scene-card','');
      shortAppendText(sceneItem,'div','final-scene-title','🎬 SCENE '+String(scene.number||(j+1))+(scene.title?' — '+scene.title:''));

      var videoBox=shortAppendText(sceneItem,'div','final-scene-box','');
      shortAppendText(videoBox,'div','final-box-label','🎬 Video Prompt');
      shortAppendText(videoBox,'div','final-prompt-text',scene.videoPrompt||'(မရှိပါ)');
      var videoButtons=shortAppendText(videoBox,'div','btn-row','');
      videoButtons.appendChild(shortActionButton('📋 Copy Video Prompt','copy-video-prompt',j));

      var environmentBox=shortAppendText(sceneItem,'div','final-scene-box','');
      shortAppendText(environmentBox,'div','final-box-label','🌍 Environment Reference');
      shortAppendText(environmentBox,'div','final-prompt-text',scene.environmentPrompt||'(မရှိပါ)');
      var environmentArea=shortAppendText(environmentBox,'div','scene-image-area','');
      environmentArea.id='envImg_'+j;
      if(!shortRenderImage(environmentArea,imgCache['env_'+j]||'','', 'ရုပ်ပုံ မရှိသေးပါ')){
        environmentArea.replaceChildren();
        environmentArea.appendChild(shortActionButton('🎨 Environment Image ဖန်တီးပါ','generate-env-image',j,'btn btn-orange scene-image-generate-btn'));
      }
      var environmentButtons=shortAppendText(environmentBox,'div','btn-row','');
      environmentButtons.appendChild(shortActionButton('📋 Copy Environment Prompt','copy-env-prompt',j));

      var sceneMeta=shortAppendText(sceneItem,'div','final-scene-meta','');
      shortAppendText(sceneMeta,'span','','👤 Characters: '+resolveSceneCharacters(j));
      shortAppendText(sceneMeta,'span','','⏱ '+durText(scene.duration));
    }
  }

  if(!container.childNodes.length){
    var emptyCard=shortAppendText(container,'div','card','');
    shortAppendText(emptyCard,'div','empty-note','ရလဒ် မရှိသေးပါ — Step 04 မှာ Short Video ဖန်တီးပါ');
  }
}
// ===================== Copy / Save / Export (Short-specific) =====================
function copyShort(){
  var text=document.getElementById('shortResult').value;
  if(!text){showToastMsg('Copy လုပ်ဖို့ Result မရှိသေးပါ');return;}
  copyToClipboard(text);
}
function saveShort(){
  var text=document.getElementById('shortResult').value;
  if(!text){showToastMsg('Save လုပ်ဖို့ Result မရှိသေးပါ');return;}
  var topic=document.getElementById('field_0').value.trim()||'Short Video';
  var defaultTitle=topic.substring(0,40)+(topic.length>40?'...':'');
  var title=prompt('Creation အမည် ပေးပါ:',defaultTitle);
  if(title===null)return;
  AICS_CREATIONS.save({studio:'SHORT',type:selectedShortType,title:title||defaultTitle,original_prompt:currentShortIdea,ai_output:text})
    .then(function(){showToastMsg('💾 My Creations ထဲ Save ပြီးပါပြီ');})
    .catch(function(err){showToastMsg('Save မအောင်မြင်ပါ: '+(err&&err.message||'Error'));});
}
function copyCharPrompt(idx){
  if(!currentCharacters[idx])return;
  copyToClipboard(currentCharacters[idx].characterPrompt||currentCharacters[idx].prompt||'');
}
function copyVideoPrompt(idx){if(!currentScenes[idx])return;copyToClipboard(currentScenes[idx].videoPrompt||'');}
function copyEnvPrompt(idx){if(!currentScenes[idx])return;copyToClipboard(currentScenes[idx].environmentPrompt||'');}

// ===================== Image Generation (Character / Environment) =====================
function generateCharImage(idx){
  if(!currentCharacters[idx])return;
  var prompt=currentCharacters[idx].characterPrompt||currentCharacters[idx].prompt||'';
  if(!prompt){showToastMsg('Prompt မရှိပါ');return;}
  var area=document.getElementById('charImg_'+idx);
  shortRenderImageLoading(area,false);
  apiCall('/api/studio/short/video-image',{prompt:prompt})
    .then(function(data){
      var src=data&&data.mimeType==='image/png'?shortPngDataUrl(data.data):'';
      if(src){
        imgCache['char_'+idx]=src;
        currentCharacters[idx].referenceImage=src;
        shortRenderImage(area,src,'aics-pv-img','ရုပ်ပုံ မရှိသေးပါ','short_character_'+(idx+1)+'.png');
        autoSave();autoSaveImgCache();
      }else{
        shortRenderImageError(area,'ပုံအမျိုးအစား သို့မဟုတ် PNG ဒေတာ မမှန်ကန်ပါ။','generate-char-image',idx);
      }
    })
    .catch(function(err){
      shortRenderImageError(area,friendlyMsg(err,'image'),'generate-char-image',idx);
    });
}
function generateEnvImage(idx){
  if(!currentScenes[idx]||!currentScenes[idx].environmentPrompt){showToastMsg('Prompt မရှိပါ');return;}
  var area=document.getElementById('envImg_'+idx);
  shortRenderImageLoading(area,true);
  apiCall('/api/studio/short/video-image',{prompt:currentScenes[idx].environmentPrompt})
    .then(function(data){
      var src=data&&data.mimeType==='image/png'?shortPngDataUrl(data.data):'';
      if(src){
        imgCache['env_'+idx]=src;
        shortRenderImage(area,src,'','ရုပ်ပုံ မရှိသေးပါ','short_scene_'+(idx+1)+'_env.png');
        autoSave();autoSaveImgCache();
      }else{
        shortRenderImageError(area,'ပုံအမျိုးအစား သို့မဟုတ် PNG ဒေတာ မမှန်ကန်ပါ။','generate-env-image',idx);
      }
    })
    .catch(function(err){
      shortRenderImageError(area,friendlyMsg(err,'image'),'generate-env-image',idx);
    });
}
// ===================== Result Text / Export =====================
function buildShortResultText(){
  var parts=[];
  if(currentShort&&currentShort.trim())parts.push('SHORT SCRIPT\\n======================\\n'+currentShort);
  if(currentCharacters&&currentCharacters.length){
    var cp='CHARACTER REFERENCE PROMPTS\\n======================\\n';
    for(var i=0;i<currentCharacters.length;i++){
      var ch=currentCharacters[i];
      cp+='\\nCHARACTER '+(i+1)+'\\nID: '+(ch.id||'-')+'\\nName: '+(ch.name||'-')+'\\nRole: '+(ch.role||'-')+(ch.age?'\\nAge: '+ch.age:'')+(ch.description?'\\nDescription: '+ch.description:'')+'\\nPrompt: '+(ch.characterPrompt||ch.prompt||'-');
    }
    parts.push(cp);
  }
  if(currentScenes&&currentScenes.length){
    var sp='SCENE PROMPTS (Environment & Video)\\n======================\\n';
    for(var j=0;j<currentScenes.length;j++){
      var sc=currentScenes[j];
      sp+='\\nSCENE '+(sc.number||(j+1))+(sc.title?' — '+sc.title:'')+'\\nCharacters: '+resolveSceneCharacters(j)+'\\nDuration: '+durText(sc.duration)+'\\nEnvironment: '+(sc.environmentPrompt||'-')+'\\nVideo: '+(sc.videoPrompt||'-');
    }
    parts.push(sp);
  }
  return parts.join('\\n\\n');
}
function copyAllResult(){
  var text=buildShortResultText();
  if(!text.trim()){showToastMsg('Result မရှိသေးပါ');return;}
  copyToClipboard(text);
}
function saveAllResult(){
  var text=buildShortResultText();
  if(!text.trim()){showToastMsg('Save လုပ်ဖို့ Result မရှိသေးပါ');return;}
  var defaultTitle=(document.getElementById('field_0').value.trim()||'Short Result').substring(0,40);
  var title=prompt('Creation အမည် ပေးပါ:',defaultTitle);
  if(title===null)return;
  AICS_CREATIONS.save({studio:'SHORTVIDEO',type:selectedShortType,title:title||defaultTitle,original_prompt:currentShortIdea,ai_output:text})
    .then(function(){showToastMsg('💾 My Creations ထဲ Save ပြီးပါပြီ');})
    .catch(function(err){showToastMsg('Save မအောင်မြင်ပါ: '+(err&&err.message||'Error'));});
}
function exportResult(){
  var text=buildShortResultText();
  if(!text.trim()){showToastMsg('Export လုပ်ဖို့ Result မရှိသေးပါ');return;}
  var blob=new Blob([text],{type:'text/plain;charset=utf-8'});
  var url=URL.createObjectURL(blob);
  var a=document.createElement('a');a.href=url;a.download='short_result.txt';
  document.body.appendChild(a);a.click();document.body.removeChild(a);
  setTimeout(function(){URL.revokeObjectURL(url);},1000);
  showToastMsg('✓ Export ပြီးပါပြီ');
}

// ===================== Status Animation (Loading Steps 02/05) =====================
var statusTimers={};
function startStatusAnim(id){
  stopStatusAnim(id,false);
  var box=document.getElementById(id);if(!box)return;
  var lines=box.querySelectorAll('.st-line');
  var cur=0,started=false;
  for(var k=0;k<lines.length;k++){lines[k].className='st-line';var m=lines[k].querySelector('.st-marker');if(m)m.textContent='○';}
  statusTimers[id]=setInterval(function(){
    if(!started){lines[0].className='st-line active';var m0=lines[0].querySelector('.st-marker');if(m0)m0.textContent='●';started=true;return;}
    if(cur<lines.length){
      lines[cur].className='st-line done';
      var md=lines[cur].querySelector('.st-marker');if(md)md.textContent='✓';
      cur++;
      if(cur<lines.length){lines[cur].className='st-line active';var ma=lines[cur].querySelector('.st-marker');if(ma)ma.textContent='●';}
    }
  },1100);
}
function stopStatusAnim(id,allDone){
  if(statusTimers[id]){clearInterval(statusTimers[id]);delete statusTimers[id];}
  var box=document.getElementById(id);if(!box)return;
  var lines=box.querySelectorAll('.st-line');
  if(allDone){
    for(var k=0;k<lines.length;k++){
      lines[k].className='st-line done';
      var m=lines[k].querySelector('.st-marker');if(m)m.textContent='✓';
    }
  }
}

`;
