import {portalVersion} from './staff-version.mjs?v=1.1.362';
import {massDesk} from './mass-editor.mjs?v=1.1.413';
import {mountCouncilConcerns} from '../concerns/council.mjs?v=1.1.307';
import {openNoticeWizard} from './wizard.mjs?v=1.1.307';
import {loadOptions} from './options.mjs?v=1.1.252';
import {openSlotHelp} from './editor-help.mjs?v=1.1.307';
import {channelLabels} from '../concerns/shared.mjs?v=1.1.252';
import {noticeStatus,publishedPages} from './publication.mjs?v=1.1.252';
import {EDITOR_ROUTES,sectionFromPath,editorURL,authorisedPages,selectEditorPage} from './routes.mjs?v=1.1.252';
import {sections,esc,icon,request,addDays,today} from './shared.mjs?v=1.1.252';
const root=document.querySelector('#root'),dialog=document.querySelector('#noticeDialog');let token='',profile=null,state=null,busy=false,pageId='',activeSection=sectionFromPath(location.pathname),loadSeq=0,deskArea='notices',disposeConcerns=null;
const sessionKey='bagday-church-editor-session';
function setEditorToken(value){
 token=value;
 if(activeSection!=='church')return;
 try{if(value)sessionStorage.setItem(sessionKey,value);else sessionStorage.removeItem(sessionKey)}catch{}
}
async function resumeEditor(){
 if(activeSection==='church'){
  try{token=sessionStorage.getItem(sessionKey)||''}catch{}
 }
 if(!token){login();return}
 try{profile=await request('/noticeboard/me',{token});await enter()}
 catch(error){if(error.status===401)setEditorToken('');login(error.message)}
}
function updateEditorTitle(){
 const brand=document.querySelector('.editor-desk .brand');
 if(brand&&activeSection){
  brand.dataset.section=activeSection;
  brand.innerHTML=icon(sections[activeSection].icon)+'<span>Bag Day Malta</span>';
 }
 const title=(activeSection?sections[activeSection].name:'Community')+' Noticeboard Editor';
 const header=document.querySelector('#noticeboardTitle');
 if(header)header.textContent=title;
 document.title=title+' · Bag Day Malta';

}
updateEditorTitle();
function publishedTime(value){return new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Malta',day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).format(new Date(value)).replaceAll('/','-').replace(',','')}
const massQuery=new URLSearchParams(location.search);
let pendingMassReview=massQuery.has('church')&&massQuery.has('entry')?Object.fromEntries(['church','entry','report'].filter(key=>massQuery.has(key)).map(key=>[key,massQuery.get(key)])):null;
function editorDestination(page){
 const url=new URL(editorURL(page),location.origin);
 for(const [key,value] of Object.entries(pendingMassReview||{}))url.searchParams.set(key,value);
 return url;
}
let legacyPageId=location.pathname.match(/^\/EditorPage[1-9]\d*\/?$/)?.[0].replaceAll('/','')||new URLSearchParams(location.search).get('page');
function message(text,type='error'){let el=document.querySelector('#message');if(!el){el=document.createElement('p');el.id='message';el.className='status error';el.setAttribute('role','alert');root.prepend(el)}el.className='status '+type;el.textContent=text}
async function run(fn){if(busy)return;busy=true;const controls=[...root.querySelectorAll('button,select')].filter(b=>!b.disabled);controls.forEach(b=>b.disabled=true);try{await fn()}catch(e){if(e.status===401){setEditorToken('');login(e.message)}else message(e.message)}finally{busy=false;controls.forEach(b=>{if(b.isConnected)b.disabled=false})}}
function login(error=''){
 root.classList.remove('mass-desk');
 root.innerHTML=`<section class="desk-hero login-hero ${activeSection||''}"><h1>${esc(activeSection?sections[activeSection].name+' noticeboard':'Community noticeboards')}${portalVersion(activeSection)}</h1><p>${pendingMassReview?'Sign in with your assigned Google account to review the reported Mass time.':'Sign in with your assigned Google account to manage notices.'}</p><div id="google"></div><p id="message" class="hint" role="status">${esc(error||'Loading Google sign-in…')}</p></section>`;
 request('/auth/public/client-config').then(c=>{if(!c.google_client_id)throw Error('Google sign-in is not configured');const load=()=>{google.accounts.id.initialize({client_id:c.google_client_id,callback:r=>run(async()=>{const auth=await request('/noticeboard/login',{method:'POST',body:{credential:r.credential}});setEditorToken(auth.token);profile=await request('/noticeboard/me',{token});await enter()})});google.accounts.id.renderButton(document.querySelector('#google'),{theme:'outline',size:'large'});if(!error)document.querySelector('#message').textContent=''};if(window.google?.accounts)load();else{let s=document.querySelector('#google-script');if(!s){s=document.createElement('script');s.id='google-script';s.src='https://accounts.google.com/gsi/client';s.async=true;document.head.append(s)}s.onload=load;s.onerror=()=>message('Google sign-in could not load. Please reconnect and refresh.')}}).catch(e=>message(e.message));
}
function availableLinks(){return Object.keys(EDITOR_ROUTES).filter(k=>profile.pages.some(p=>p.section===k)).map(k=>`<p><a class="secondary" href="/${EDITOR_ROUTES[k]}/">${sections[k].name} noticeboard</a></p>`).join('')}
function signoutButton(){return '<button id="logout" class="secondary">Sign out</button>'}
function bindSignout(){root.querySelector('#logout')?.addEventListener('click',()=>run(async()=>{try{await request('/noticeboard/logout',{method:'POST',token})}finally{setEditorToken('');profile=null;state=null;pageId='';login()}}))}
function pickerHTML(){const allowed=authorisedPages(profile.pages,activeSection);return `<label class="editor-locality">Locality<select id="editorLocality" aria-label="Choose an authorised locality"><option value="" ${!pageId?'selected':''} disabled>Choose a locality</option>${allowed.map(p=>`<option value="${esc(p.page_id)}" ${pageId===p.page_id?'selected':''}>${esc(p.locality_name)}</option>`).join('')}</select></label>`}
function churchHeader(page,title,back,onSelect=refresh,canLeave=()=>true){
 const header=document.createElement('header');
 header.className='portal-bar';
 const multiple=authorisedPages(profile.pages,'church').length>1;
 header.innerHTML=`
  ${back?'<button type="button" class="portal-back">← Church menu</button>':''}
  <h1>${esc(title)} ${portalVersion('church')}</h1>
  ${multiple?pickerHTML():'<strong>'+esc(page.locality_name)+'</strong>'}
  <details class="portal-user"><summary>Account</summary>
   <div>${esc(profile.name||'')}${signoutButton()}</div>
  </details>`;
 header.prepend(document.querySelector('.noticeboard-header .brand').cloneNode(true));
 root.prepend(header);
 if(back)header.querySelector('.portal-back').onclick=()=>{if(canLeave())back()};
 header.querySelector('#logout').addEventListener('click',e=>{if(!canLeave())e.stopImmediatePropagation()});
 bindPicker(onSelect,canLeave);
 bindSignout();
}
function openMassPage(page,context,initialView){
 return massDesk(root,page,token,refresh,context,(title,back,canLeave,view)=>
  churchHeader(page,title,back,next=>openMassPage(next,null,view()),canLeave),initialView);
}
function bindPicker(onSelect=refresh,canLeave=()=>true){root.querySelector('#editorLocality')?.addEventListener('change',e=>run(async()=>{
 const previous=pageId,page=profile.pages.find(p=>p.page_id===e.target.value&&p.section===activeSection);
 if(!page)throw Error('This locality is not assigned to your account');
 if(!canLeave()){e.target.value=previous;return}
 pageId=page.page_id;try{await onSelect(page);history.replaceState(history.state,'',editorURL(page));window.scrollTo(0,0)}
 catch(error){pageId=previous;e.target.value=previous;throw error}
}))}
async function enter(){
 if(!pendingMassReview)await loadOptions();
 if(legacyPageId){const old=profile.pages.find(p=>p.page_id===legacyPageId);if(!old){root.innerHTML=`<h1>Noticeboard access</h1><p>This link is not assigned to your Google account.</p>${availableLinks()}${signoutButton()}`;bindSignout();return}activeSection=old.section;pageId=old.page_id;legacyPageId=null;history.replaceState(history.state,'',editorDestination(old));}
 if(!activeSection){root.innerHTML=`<h1>Your noticeboards</h1>${availableLinks()}${signoutButton()}`;bindSignout();return}
 const allowed=authorisedPages(profile.pages,activeSection);if(!allowed.length){root.innerHTML=`<h1>${sections[activeSection].name} noticeboard${portalVersion(activeSection)}</h1><p>Your Google account has no editing access for this section.</p>${availableLinks()}${signoutButton()}`;bindSignout();return}
 const wanted=new URLSearchParams(location.search).get('locality')||'';const chosen=pageId?allowed.find(p=>p.page_id===pageId):selectEditorPage(profile.pages,activeSection,wanted);
 pageId=chosen?.page_id||'';
 if(!pageId){root.innerHTML=`<p class="hint">${esc(profile.name)}</p><h1>${sections[activeSection].name} noticeboard${portalVersion(activeSection)}</h1>${pickerHTML()}<p class="muted">${wanted?'Choose a locality assigned to your Google account.':'Choose the locality you want to edit.'}</p>${signoutButton()}`;bindPicker();bindSignout();return}
 history.replaceState(history.state,'',editorDestination(chosen));await refresh();
}
async function refresh(){
 updateEditorTitle();
 const seq=++loadSeq,id=pageId,path='/noticeboard/'+id;
 if(!profile.pages.some(p=>p.page_id===id&&p.section===activeSection))throw Error('This locality is not assigned to your account');
 if(activeSection==='church' && deskArea!=='church-notices'){
  const page=profile.pages.find(p=>p.page_id===id);
  if(pendingMassReview){
   await openMassPage(page,pendingMassReview);
   pendingMassReview=null;
   return;
  }
  root.innerHTML='<section class="church-portal-home">'+
   '<div class="church-portal-actions">'+
   '<button type="button" id="openNotices">'+icon('list')+'<span>Post a notice</span>'+icon('next')+'</button>'+
   '<button type="button" id="openMass">'+icon('calendar')+'<span>Manage Mass times</span>'+icon('next')+'</button>'+
   '</div></section>';
  churchHeader(page,'Church portal');
  root.querySelector('#openNotices').onclick=()=>{deskArea='church-notices';refresh()};
  root.querySelector('#openMass').onclick=()=>run(()=>openMassPage(page));
  return;
 }
 const [data,availability]=await Promise.all([request(path+'/entries',{token}),request(path+'/availability',{token})]);
 if(seq!==loadSeq||id!==pageId)return;
 data.availability=availability.states;
 if(data.public_state!=='active')data.published=data.publication||{csv:'',published_at:null};
 else try{data.published=(await publishedPages()).find(p=>p.page_id===id)||{csv:'',published_at:null}}catch{data.published=null}
 if(seq!==loadSeq||id!==pageId)return;
 state=data;render();
}
function render(){
 disposeConcerns?.();disposeConcerns=null;
 const p=state.page,status=noticeStatus(state.items,state.published),drafts=state.drafts||[];
 const ready=status.changed.size+status.removed,section=sections[p.section];
 const allowed=authorisedPages(profile.pages,activeSection);
 const row=(id,title,date,label,action,draft=false)=>`<tr><td>${esc(title||'Untitled notice')}</td><td>${esc(date||'—')}</td><td><span class="desk-badge" data-status="${label}">${label}</span></td><td><button class="secondary" ${draft?'data-draft':'data-edit'}="${esc(id)}">${action}</button> <button class="row-remove" aria-label="${draft?'Discard draft':'Delete notice'}: ${esc(title)}" title="${draft?'Discard draft':'Delete notice'}" ${draft?'data-discard':'data-delete'}="${esc(id)}">×</button></td></tr>`;
 const date=i=>(i.kind==='event'?'':'Until ')+(i.end_date?new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).format(new Date(i.end_date+'T12:00:00Z')):'—');
 const draftRows=drafts.map(record=>{const i=JSON.parse(record.payload);return row(record.entry_id,i.title,date(i),'Draft','Continue',true)});
 const rows=state.items.map(i=>{const changed=status.changed.has(i.entry_id);return row(i.entry_id,i.title,date(i),i.end_date<today()?'Expired':status.state==='unknown'?'Unverified':changed?'Ready':'Published',changed?'Review':'Edit')});
 const occupied=state.items.length;
 root.innerHTML=`<section class="desk-hero ${p.section}"><h1>${esc(p.locality_name)} · ${section.name}${p.section==='council'?'':' noticeboard'}${portalVersion(p.section)}</h1><details class="desk-account"><summary>${esc(profile.name)}</summary>${signoutButton()}</details></section>
 ${p.section==='council'?`<nav class="concern-admin-tabs" aria-label="Council areas"><button type="button" class="secondary" data-desk-area="notices" aria-pressed="true">Notices</button><button type="button" class="secondary" data-desk-area="concerns" aria-pressed="false">Report a Problem</button>${allowed.length>1?pickerHTML():''}</nav>`:''}
 <section id="councilNotices" aria-label="Notices">
 <div class="desk-toolbar"><strong>All notices (${rows.length+draftRows.length})</strong>${p.section!=="council"&&p.section!=="church"?(allowed.length>1?pickerHTML():`<span>${esc(p.locality_name)}</span>`):""}<button id="add" class="primary">+ New notice</button></div>
 <div id="message" role="status"></div>
 <details class="notice-availability concern-settings"><summary>Notice availability</summary>
  <form id="noticeAvailability">
   <div class="notice-availability-controls">${Object.entries(state.availability).map(([key,selected])=>`<label>${sections[key].name}<select name="${key}">${Object.entries(channelLabels).map(([value,label])=>`<option value="${value}" ${value===selected?'selected':''}>${label}</option>`).join('')}</select></label>`).join('')}
   <button type="submit" class="primary" disabled>Save availability</button></div>
   <p class="hint">Closing a section hides its published notices. Reopening restores notices that are still current.</p>
  </form>
 </details>
 ${state.public_state==='active'?'':'<p class="hint">These notices are hidden from the public while this section is closed.</p>'}

 <table class="desk-list"><thead><tr><th>Title</th><th>Date</th><th>Status</th><th>Action</th></tr></thead><tbody>${[...draftRows,...rows].join('')}</tbody></table>
 ${!rows.length&&!draftRows.length?'<p class="empty">Add your first notice.</p>':''}
 <div class="desk-publication" ${ready?'':'hidden'}><span>${ready} change${ready===1?'':'s'} ready for ${esc(p.locality_name)}${status.removed?' · '+status.removed+' removal(s)':''}</span><button id="publish" class="primary ${ready?'publish-attention':''}" ${ready?'':'disabled'}>Publish all (${ready})</button></div>
 <footer class="desk-foot"><span>${occupied}/20 notice slots used <button id="slotHelp" class="row-remove" aria-label="About notice slots">${icon('info')}</button></span><span>${status.state==='unknown'?'Publication status unavailable':status.state==='published'?'All current notices published':''} ${state.publication?.published_at?' · Last published '+esc(publishedTime(state.publication.published_at)):''}</span><button id="checkPublication" class="secondary">Refresh status</button></footer></section>
 ${p.section==='council'?'<section class="concern-admin" data-concern-panel hidden aria-label="Report a Problem"></section>':''}`;
 if(p.section!=='church'){bindPicker();bindSignout()}
 const availabilityForm=root.querySelector('#noticeAvailability');
 const selectedChanges=()=>Object.fromEntries([...new FormData(availabilityForm)].filter(([key,value])=>value!==state.availability[key]));
 availabilityForm.onchange=()=>{availabilityForm.querySelector('button').disabled=!Object.keys(selectedChanges()).length};
 availabilityForm.onsubmit=event=>{
  event.preventDefault();
  const changes=selectedChanges();
  if(!Object.keys(changes).length)return;
  run(async()=>{
   await request('/noticeboard/'+pageId+'/availability',{method:'PATCH',token,body:changes});
   await refresh();
   root.querySelector('.notice-availability').open=true;
   message('Notice availability updated.','success');
  });
 };
 if(p.section==='council'){
  const areas=[...root.querySelectorAll('[data-desk-area]')],notices=root.querySelector('#councilNotices'),concerns=root.querySelector('[data-concern-panel]');
  function showArea(area){
   disposeConcerns?.();disposeConcerns=null;deskArea=area;const show=area==='concerns';
   notices.hidden=show;concerns.hidden=!show;
   for(const button of areas)button.setAttribute('aria-pressed',String(button.dataset.deskArea===area));
   if(show)disposeConcerns=mountCouncilConcerns(concerns,{page:p,token,onSignIn:copy=>{token='';login(copy)}});
  }
  for(const button of areas)button.onclick=()=>{if(button.dataset.deskArea!==deskArea)showArea(button.dataset.deskArea)};
  showArea(deskArea);
 }
 root.querySelector('#slotHelp').onclick=event=>openSlotHelp(state,event.currentTarget);
 root.querySelectorAll('[data-draft]').forEach(b=>b.onclick=()=>edit(null,drafts.find(d=>d.entry_id===b.dataset.draft)));
 root.querySelectorAll('[data-discard]').forEach(b=>b.onclick=()=>{const record=drafts.find(d=>d.entry_id===b.dataset.discard);if(confirm('Discard this unfinished draft?'))run(async()=>{await request('/noticeboard/'+pageId+'/drafts/'+encodeURIComponent(record.entry_id),{method:'DELETE',token,body:{draft_revision:record.revision}});await refresh()})});
 root.querySelector('#checkPublication').onclick=()=>run(async()=>{await refresh();if(noticeStatus(state.items,state.published).state==='published')message('All current notices are published and verified.','success')});
 if(p.section==='church'){
  root.querySelector('.desk-hero').remove();
  churchHeader(p,'Church noticeboard',()=>{deskArea='notices';refresh()});
 }
 root.querySelector('#add').onclick=()=>edit();root.querySelector('#publish').onclick=()=>{if(noticeStatus(state.items,state.published).state!=='unpublished')return;return run(async()=>{const button=root.querySelector('#publish');button.textContent='Publishing…';message('Publishing and checking the public copy…','pending');try{await request('/noticeboard/'+pageId+'/publish',{method:'POST',token,body:{revision:state.page.revision}});await refresh();if(noticeStatus(state.items,state.published).state!=='published')throw Error('Publish completed, but the latest public copy could not be confirmed. Your saved changes are retained. Use Refresh status to check again.');message(state.public_state==='active'?'Published and verified successfully, including links.':'Publication saved. These notices will be visible when this section reopens.','success')}finally{if(button.isConnected)button.textContent='Publish all ('+ready+')'}})};

 root.querySelectorAll('[data-edit]').forEach(b=>b.onclick=()=>edit(state.items.find(i=>i.entry_id===b.dataset.edit),null,status.changed.has(b.dataset.edit)));
 root.querySelectorAll('[data-delete]').forEach(b=>b.onclick=()=>{const item=state.items.find(i=>i.entry_id===b.dataset.delete);if(confirm('Delete “'+item.title+'”? Publish afterwards to remove it from the public board.'))run(async()=>{await request('/noticeboard/'+pageId+'/entries/'+encodeURIComponent(item.entry_id),{method:'DELETE',token,body:{revision:item.revision}});await refresh()})});
}
function edit(item=null,record=null,review=false){
 if(!Array.isArray(state.drafts)){message('Install backend v1.1.38 and refresh before editing notices.');return}
 if(item&&!record&&state.drafts.some(d=>d.entry_id===item.entry_id)&&!review){message('Choose Continue on the draft row to edit your saved changes.');return}
 openNoticeWizard({dialog,state,item,record,review:review&&!record,token,request,
  onComplete:async marked=>{try{await refresh();message(marked?'Marked for publication. Press Publish all when you are ready.':'Draft saved. Choose Continue to finish it later.','success')}catch(e){message('Saved successfully. Refresh the list to see your change. '+e.message)}}
 });
}
void resumeEditor();
