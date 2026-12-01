// AI Creative Studio — Creations UI Frontend (Phase 9 + Phase 3)
// Dark theme, sidebar nav, list/view/copy/delete creations
// Phase 2 — Sidebar + Helper Script များကို Shared Component (frontend/shared.js) မှ ယူသည်
// Phase 3 — Filter / Sort / Search + Favorite Star ထည့်သည်

import { renderSidebar, sidebarScript } from './shared.js';

export const CREATIONS_HTML = `<!DOCTYPE html>
<html lang="my">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>My Creations — AI Creative Studio</title>
<style>
:root{--bg:#080c18;--bg-sidebar:#0d1220;--card:#151b2b;--card2:#111827;--cyan:#00e5ff;--purple:#7b5cff;--text:#e8ecf4;--text2:#94a3b8;--text3:#5b6785;--border:#26324a;--success:#2bff9f;--error:#ff4d4d;}
*{box-sizing:border-box;margin:0;padding:0;}
body{font-family:'Noto Sans Myanmar','Roboto','Segoe UI',Arial,sans-serif;background:var(--bg);color:var(--text);min-height:100vh;font-size:14px;line-height:1.6;}
a{color:var(--cyan);text-decoration:none;}
.aics-brand{display:flex;align-items:center;gap:10px;flex:1;min-width:0;}
.aics-brand-icon{font-size:20px;flex-shrink:0;}
.aics-title{font-size:17px;font-weight:800;letter-spacing:.3px;background:linear-gradient(90deg,#00e5ff,#7b5cff);-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent;white-space:nowrap;}
.aics-pro{padding:6px 16px;border-radius:999px;background:linear-gradient(135deg,#7b5cff,#00e5ff);color:#fff;font-size:12px;font-weight:700;letter-spacing:.5px;flex-shrink:0;box-shadow:0 2px 12px rgba(123,92,255,.35);}
.brand{margin-bottom:22px;}
.brand-title{font-weight:800;font-size:18px;letter-spacing:0.5px;background:linear-gradient(90deg,var(--purple),var(--cyan));-webkit-background-clip:text;background-clip:text;color:transparent;}
.nav-label{font-size:11px;color:var(--text3);letter-spacing:1.5px;margin:18px 0 8px 10px;text-transform:uppercase;}
.nav-item{display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:12px;color:#ccc;text-decoration:none;cursor:pointer;font-size:14px;margin-bottom:4px;border:1px solid transparent;transition:all 0.2s;}
.nav-item:hover{background:#161d30;transform:translateX(2px);}
.nav-item.active{background:linear-gradient(90deg,rgba(123,92,255,0.18),rgba(0,229,255,0.08));color:#fff;border:1px solid var(--purple);box-shadow:0 0 14px rgba(123,92,255,0.35);}
.nav-icon-circle{width:30px;height:30px;border-radius:9px;background:#1a2138;display:flex;align-items:center;justify-content:center;font-size:14px;flex-shrink:0;}
.sidebar-bottom{margin-top:24px;padding-top:18px;border-top:1px solid var(--border);}
.license-badge{display:inline-block;font-size:12px;padding:5px 12px;border-radius:20px;margin-bottom:12px;background:#333;color:#aaa;}
.license-badge.pro{background:#103a2a;color:var(--success);}
.side-btn{display:block;width:100%;text-align:left;padding:10px 12px;border-radius:12px;background:#161d30;color:#ccc;border:1px solid var(--border);font-size:13px;cursor:pointer;margin-bottom:6px;text-decoration:none;transition:all 0.2s;}
.side-btn:hover{background:#1e2740;border-color:var(--cyan);}
.page-title{font-size:22px;font-weight:700;color:var(--cyan);margin-bottom:8px;}
.page-subtitle{color:var(--text2);font-size:13.5px;margin-bottom:20px;}
/* Phase 3 — Toolbar (Search / Filter / Sort) */
.toolbar{display:flex;gap:10px;flex-wrap:wrap;margin-bottom:16px;}
.search-input{flex:1 1 200px;min-width:0;padding:11px 14px;border-radius:10px;border:1px solid var(--border);background:var(--card2);color:var(--text);font-size:14px;outline:none;}
.search-input:focus{border-color:var(--cyan);}
.select{padding:10px 12px;border-radius:10px;border:1px solid var(--border);background:var(--card2);color:var(--text);font-size:13.5px;outline:none;cursor:pointer;}
.count-info{color:var(--text3);font-size:12.5px;margin-bottom:12px;}
.creation-card{background:var(--card);border:1px solid var(--border);border-radius:12px;padding:18px;margin-bottom:14px;}
.creation-header{display:flex;justify-content:space-between;align-items:flex-start;gap:10px;}
.creation-title{font-weight:bold;font-size:16px;}
.creation-meta{color:var(--text3);font-size:12px;margin-top:4px;}
.creation-preview{margin-top:10px;color:#ccc;font-size:14px;line-height:1.5;max-height:60px;overflow:hidden;}
.creation-media{margin-top:10px;}
.creation-media img{max-width:100%;max-height:260px;border-radius:10px;border:1px solid var(--border);cursor:zoom-in;}
.creation-media img:focus-visible,.btn:focus-visible,.search-input:focus-visible,.select:focus-visible{outline:3px solid var(--aics-focus,rgba(0,229,255,.72));outline-offset:3px;}
@media(max-width:767px){.toolbar{align-items:stretch;flex-direction:column;gap:10px;}.search-input,.select{width:100%;min-width:0;min-height:44px;}.btn{min-height:44px;padding:10px 12px;}.creation-card{padding:14px;}.creation-header{flex-wrap:wrap;}}
@media(prefers-reduced-motion:reduce){.btn{transition:none;}}
.creation-media audio{width:100%;max-width:420px;}
.creation-full{margin-top:10px;color:#ccc;font-size:14px;line-height:1.5;white-space:pre-wrap;display:none;background:var(--card2);padding:12px;border-radius:8px;max-height:400px;overflow-y:auto;}
.btn-row{margin-top:12px;display:flex;gap:8px;flex-wrap:wrap;}
.btn{padding:8px 16px;border:none;border-radius:8px;cursor:pointer;font-weight:bold;font-size:13px;min-height:36px;transition:opacity 0.2s;}
.btn:hover{opacity:0.85;}
.btn-primary{background:var(--cyan);color:#001014;}
.btn-secondary{background:#26324a;color:#ccc;}
.btn-danger{background:#4a2626;color:#ff8080;}
.btn-fav{background:#33270d;color:#b9a05a;}
.btn-fav.on{background:#4a3510;color:#ffd166;border:1px solid #ffd166;}
.empty-state{text-align:center;color:var(--text3);padding:60px 20px;}
.loading-state{text-align:center;color:var(--cyan);padding:40px 20px;}
.toast{position:fixed;bottom:24px;left:50%;transform:translateX(-50%);background:var(--card);border:1px solid var(--border);color:#fff;padding:12px 20px;border-radius:10px;font-size:14px;z-index:9999;display:none;box-shadow:0 4px 16px rgba(0,0,0,0.4);}
.toast.show{display:block;}
.toast.success{border-color:var(--success);}
.toast.error{border-color:var(--error);}

/* AICS UIUX: theme bridge and interaction accessibility */
html[data-aics-theme="light"] .aics-app{
  --bg:#f5f7fb;--bg-sidebar:#ffffff;--card:#ffffff;--card2:#f0f4fa;
  --cyan:#087f9c;--purple:#6950c8;--text:#172033;--text2:#526078;--text3:#718096;
  --border:#d8e0eb;--success:#087f5b;--error:#c53030;
}
html[data-aics-theme="dark"] .aics-app{
  --bg:#080c18;--bg-sidebar:#0d1220;--card:#151b2b;--card2:#111827;
  --cyan:#00e5ff;--purple:#7b5cff;--text:#e8ecf4;--text2:#94a3b8;--text3:#5b6785;
  --border:#26324a;--success:#2bff9f;--error:#ff4d4d;
}
.aics-app :where(button,a,input,select,textarea,[role="button"],[tabindex]):focus-visible{
  outline:2px solid var(--cyan);outline-offset:3px;
}
.aics-app :where(button,input,select,textarea){font:inherit}
.aics-app button:disabled{cursor:not-allowed;opacity:.62}
.aics-app :where(button,.btn,.tab){touch-action:manipulation}
@media(max-width:767px){
  .aics-app input,.aics-app select{min-height:42px}
  .aics-app .btn{min-height:42px}
  .aics-app .toolbar{gap:8px;flex-wrap:wrap}
}
@media(prefers-reduced-motion:reduce){
  .aics-app *, .aics-app *::before, .aics-app *::after{
    scroll-behavior:auto!important;animation-duration:.01ms!important;
    animation-iteration-count:1!important;transition-duration:.01ms!important;
  }
}

</style>
</head>
<body>
<div class="aics-app" id="aicsApp">
<header class="aics-header">
<button type="button" class="aics-menu-btn" data-aics-sidebar-action="toggle" aria-label="Menu ဖွင့်ရန် / ပိတ်ရန်" aria-controls="sidebar" aria-expanded="false">&#9776;</button>
<div class="aics-brand"><span class="aics-brand-icon">🎨</span><span class="aics-title">AI Creative Studio</span></div>
<div class="aics-pro" id="sidePlan">FREE</div>
</header>
<div class="layout">
${renderSidebar('creations',{variant:'studio'})}
<main class="main-content aics-main">
  <h1 class="page-title">📁 My Creations</h1>
  <p class="page-subtitle">သင် Save လုပ်ထားသော AI Result များ — ဒီ Data ကို သင့်ဘရောက်ဆာထဲမှာသာ သိမ်းထားပါသည်။ Server ပေါ် မတင်ပါ။ (Phase 13 — Option 2)</p>
  <div id="loadingState" class="loading-state" role="status" aria-live="polite">Loading...</div>
  <div id="emptyState" class="empty-state u-hidden" role="status" aria-live=ay:none;">
    📭 Save ထားသော Creation များ မရှိသေးပါ။<br>
    Studio တစ်ခုခုမှာ Generate လုပ်ပြီး "ဖန်တီးမှုသိမ်းပါ" နှိပ်ကြည့်ပါ။
  </div>
  <div id="toolbar" class="toolbar uay:none;">
    <input id="searchInput" class="search-input" type="search" aria-label="ဖန်တီးမှုများကို ခေါင်းစဉ် သို့မဟုတ် အကြောင်းအရာဖြင့် ရှာရန်" placeholder="ရှာဖွေရန် (ခေါင်းစဉ် / အကြောင်းအရာ)..." data-creations-filter="search">
    <select id="filterSelect" class="select" aria-label="ဖန်တီးမှုအမျိုးအစား စစ်ထုတ်ရန်" data-creations-filter="select">
      <option value="ALL">အားလုံး</option>
      <option value="FAV">⭐ အနှစ်သက်ဆုံး</option>
      <option value="STORY">📖 Story</option>
      <option value="CONTENT">✍️ Content</option>
      <option value="SHORT">🎬 Short</option>
      <option value="IMAGE">🎨 Image</option>
      <option value="VOICE">🎙 Voice</option>
      <option value="SHOP">🛒 Shop</option>
    </select>
    <select id="sortSelect" class="select" aria-label="ဖန်တီးမှုများ စီရန်" data-creations-filter="select">
      <option value="newest">အသစ်ဆုံး</option>
      <option value="oldest">အဟောင်းဆုံး</option>
    </select>
  </div>
  <div id="countInfo" class="count-info" aria-live="polite"></div>
  <div id="noMatch" class="empty-state uay:none;">🔍 ရှာလို့ မတွေ့ပါ။</div>
  <div id="creationsList"></div>
</main>
<div class="toast" id="toast" role="status" aria-live="polite"></div>
${sidebarScript()}
<script>
var TOKEN = localStorage.getItem('aics_token') || '';
document.addEventListener('click', function (event) {
  var target = event.target;
  if (!target || !target.closest) return;
  var image = target.closest('img[data-creation-action="open-image"]');
  if (image) { window.open(image.src); return; }
  var action = target.closest('[data-creation-action]');
  if (!action) return;
  var type = action.getAttribute('data-creation-action');
  var id = action.getAttribute('data-creation-id');
  if (type === 'favorite') toggleFav(id, action);
  else if (type === 'toggle-full') toggleFull(id);
  else if (type === 'copy') copyCreation(id, action);
  else if (type === 'remove') removeCreation(id, action);
});
document.addEventListener('input', function (event) {
  if (event.target && event.target.getAttribute('data-creations-filter') === 'search') renderList();
});
document.addEventListener('change', function (event) {
  if (event.target && event.target.getAttribute('data-creations-filter') === 'select') renderList();
});
var STUDIO_ICONS={"STORY":"📖","STORYVIDEO":"🎬","CONTENT":"✍️","CONTENTVIDEO":"🎥","SHORT":"🎬","SHORTVIDEO":"🎬","IMAGE":"🎨","VOICE":"🎙","VOICETRANSCRIBE":"📝","SHOPCONTENT":"🛒","SHOPVIDEO":"🛒"};
function showToast(msg,type){var t=document.getElementById('toast');t.textContent=msg;t.className='toast show'+(type?' '+type:'');setTimeout(function(){t.className='toast';},2500);}
// (toggleSidebar / logout / setApiKey / TG-FB link များကို Shared Sidebar Script သို့ ရွှေ့ပြီးပါပြီ — Phase 2)

var allItems=[];
if(!TOKEN){
  var loginMain=document.querySelector('.main-content');
  var loginBox=document.createElement('div');
  loginBox.className='u-empty';
  var loginTitle=document.createElement('h2');
  loginTitle.textContent='🔒 Login လိုအပ်ပါသည်';
  var loginParagraph=document.createElement('p');
  loginParagraph.className='u-my-16';
  var loginLink=document.createElement('a');
  loginLink.href='/login';
  loginLink.className='u-underline';
  loginLink.textContent='Login / Sign Up သို့ သွားရန်';
  loginParagraph.appendChild(loginLink);
  loginBox.append(loginTitle,loginParagraph);
  loginMain.replaceChildren(loginBox);
}else{
  loadCreations();
}
function loadCreations(){
  // Phase 13 — Option 2: Browser IndexedDB မှ ဖတ်သည် (Server API မဟုတ်ပါ)
  AICS_CREATIONS.list().then(function(items){
    document.getElementById('loadingState').style.display='none';
    if(!items||items.length===0){
      document.getElementById('emptyState').style.display='block';
      return;
    }
    allItems=items;
    // Sidebar ရဲ့ "အနှစ်သက်ဆုံး" လင့်ခ်က fav=1 နှင့် လာပါက Favorite Filter ဖွင့်ပေးသည်
    var favParam=new URLSearchParams(location.search).get('fav');
    if(favParam==='1'){
      document.getElementById('filterSelect').value='FAV';
    }
    document.getElementById('toolbar').style.display='flex';
    renderList();
  }).catch(function(){
    document.getElementById('loadingState').textContent='Browser Storage ဖွင့်မရပါ (IndexedDB)';
  });
}
function filteredItems(){
  var filter=document.getElementById('filterSelect').value;
  var q=(document.getElementById('searchInput').value||'').toLowerCase().trim();
  var items=allItems.filter(function(c){
    if(filter==='FAV' && !c.is_favorite) return false;
    if(filter!=='ALL' && filter!=='FAV' && c.studio!==filter) return false;
    if(q){
      var hay=(String(c.title||'')+' '+String(c.ai_output||'').substring(0,600)).toLowerCase();
      if(hay.indexOf(q)===-1) return false;
    }
    return true;
  });
  var sort=document.getElementById('sortSelect').value;
  items.sort(function(a,b){
    var ta=a.created_at||'',tb=b.created_at||'';
    return sort==='oldest'?(ta>tb?1:ta<tb?-1:0):(tb>ta?1:tb<ta?-1:0);
  });
  return items;
}
function decodeBase64Payload(value,mimeType,allowedMimeType){
  if(typeof value!=='string'||!value)return null;
  var payload=value.trim(),resolvedMime=String(mimeType||allowedMimeType).toLowerCase();
  var dataUrl=payload.match(/^data:([^;,]+);base64,([A-Za-z0-9+/]+={0,2})$/i);
  if(dataUrl){
    if(dataUrl[1].toLowerCase()!==allowedMimeType)return null;
    resolvedMime=dataUrl[1].toLowerCase();
    payload=dataUrl[2];
  }
  if(resolvedMime!==allowedMimeType)return null;
  if(payload.length%4!==0||!/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(payload))return null;
  return payload;
}
function isPngPayload(payload){
  if(!payload||typeof atob!=='function')return false;
  try{
    var bytes=atob(payload);
    return bytes.length>=8&&bytes.charCodeAt(0)===137&&bytes.charCodeAt(1)===80&&
      bytes.charCodeAt(2)===78&&bytes.charCodeAt(3)===71&&bytes.charCodeAt(4)===13&&
      bytes.charCodeAt(5)===10&&bytes.charCodeAt(6)===26&&bytes.charCodeAt(7)===10;
  }catch(_){return false;}
}
function isWavPayload(payload){
  if(!payload||typeof atob!=='function')return false;
  try{
    var bytes=atob(payload);
    return bytes.length>=12&&bytes.slice(0,4)==='RIFF'&&bytes.slice(8,12)==='WAVE';
  }catch(_){return false;}
}
function appendMedia(card,c){
  if(!c.media_data)return;
  var wrapper=document.createElement('div');
  wrapper.className='creation-media';
  if(c.media_type==='image'){
    var payload=decodeBase64Payload(c.media_data,c.media_mime,'image/png');
    if(!payload||!isPngPayload(payload)){
      var imageFallback=document.createElement('p');
      imageFallback.textContent='ဤပုံကို လုံခြုံစွာ ပြသ၍မရပါ။';
      wrapper.appendChild(imageFallback);
    }else{
      var image=document.createElement('img');
      image.src='data:image/png;base64,'+payload;
      image.alt=String(c.title||'Image');
      image.setAttribute('data-creation-action','open-image');
      wrapper.appendChild(image);
    }
  }else if(c.media_type==='audio'){
    var audioPayload=decodeBase64Payload(c.media_data,c.media_mime,'audio/wav');
    if(!audioPayload||!isWavPayload(audioPayload)){
      var audioFallback=document.createElement('p');
      audioFallback.textContent='ဤအသံဖိုင်ကို လုံခြုံစွာ ဖွင့်၍မရပါ။';
      wrapper.appendChild(audioFallback);
    }else{
      var audio=document.createElement('audio');
      audio.controls=true;
      audio.preload='none';
      audio.src='data:audio/wav;base64,'+audioPayload;
      wrapper.appendChild(audio);
    }
  }else{
    return;
  }
  card.appendChild(wrapper);
}
function createActionButton(className,label,action,id){
  var button=document.createElement('button');
  button.type='button';
  button.className=className;
  button.textContent=label;
  button.setAttribute('data-creation-action',action);
  button.setAttribute('data-creation-id',String(id));
  return button;
}
function renderList(){
  var items=filteredItems();
  var container=document.getElementById('creationsList');
  var noMatch=document.getElementById('noMatch');
  container.replaceChildren();
  document.getElementById('countInfo').textContent='✏️ စုစုပေါင်း '+items.length+' ခု';
  noMatch.style.display=(items.length===0)?'block':'none';
  items.forEach(function(c){
    var icon=STUDIO_ICONS[c.studio]||'📄';
    var dateStr=c.created_at?fmtDate(c.created_at):'';
    var card=document.createElement('div');
    card.className='creation-card';

    var header=document.createElement('div');
    header.className='creation-header';
    var headerContent=document.createElement('div');
    var title=document.createElement('div');
    title.className='creation-title';
    title.textContent=icon+' '+String(c.title||'(Untitled)');
    var meta=document.createElement('div');
    meta.className='creation-meta';
    meta.textContent=String(c.studio||'')+' • Type '+String(c.type||'1')+' • '+dateStr;
    headerContent.append(title,meta);
    header.appendChild(headerContent);
    card.appendChild(header);

    appendMedia(card,c);

    var output=String(c.ai_output||'');
    var preview=document.createElement('div');
    preview.className='creation-preview';
    preview.id='preview-'+String(c.id);
    preview.textContent=output.substring(0,120)+(output.length>120?'...':'');
    var full=document.createElement('div');
    full.className='creation-full';
    full.id='full-'+String(c.id);
    full.textContent=output;
    card.append(preview,full);

    var actions=document.createElement('div');
    actions.className='btn-row';
    actions.append(
      createActionButton('btn btn-fav'+(c.is_favorite?' on':''),c.is_favorite?'⭐':'☆','favorite',c.id),
      createActionButton('btn btn-primary','👁 View Full','toggle-full',c.id),
      createActionButton('btn btn-secondary','📋 Copy','copy',c.id),
      createActionButton('btn btn-danger','🗑 Delete','remove',c.id)
    );
    card.appendChild(actions);
    container.appendChild(card);
  });
}
function fmtDate(s){
  var d=new Date(s);
  if(isNaN(d.getTime())) d=new Date(String(s).replace(' ','T')+'Z');
  return isNaN(d.getTime())?'':d.toLocaleDateString();
}
function toggleFav(id,btn){
  AICS_CREATIONS.toggleFav(id).then(function(d){
    var item=null;
    allItems.forEach(function(c){if(c.id===id)item=c;});
    if(item)item.is_favorite=d.favorite?1:0;
    showToast(d.favorite?'⭐ အနှစ်သက်ဆုံး ထဲသို့ ထည့်ပြီးပါပြီ':'အနှစ်သက်ဆုံး မှ ဖယ်ပြီးပါပြီ');
    renderList();
  }).catch(function(){showToast('မပြောင်းနိုင်ပါ','error');});
}
function toggleFull(id){
  var preview=document.getElementById('preview-'+id);
  var full=document.getElementById('full-'+id);
  if(full.style.display==='block'){full.style.display='none';preview.style.display='block';}
  else{full.style.display='block';preview.style.display='none';}
}
function copyCreation(id,btn){
  var full=document.getElementById('full-'+id);
  navigator.clipboard.writeText(full.innerText);
  showToast('✓ Copy ပြီးပါပြီ','success');
  var orig=btn.textContent;btn.textContent='✓ Copied';btn.disabled=true;
  setTimeout(function(){btn.textContent=orig;btn.disabled=false;},1200);
}
function removeCreation(id,btn){
  if(!confirm('ဒီ Creation ကို ဖျက်မှာ သေချာပါသလား?'))return;
  var orig=btn.textContent;btn.textContent='⏳ ဖျက်နေသည်…';btn.disabled=true;
  AICS_CREATIONS.remove(id)
  .then(function(){
    allItems=allItems.filter(function(c){return c.id!==id;});
    renderList();
    showToast('✓ Creation ဖျက်ပြီးပါပြီ','success');
    if(allItems.length===0)document.getElementById('emptyState').style.display='block';
  }).catch(function(){showToast('ဖျက်မရပါ','error');btn.textContent=orig;btn.disabled=false;});
}
</script>
</body>
</html>`;
