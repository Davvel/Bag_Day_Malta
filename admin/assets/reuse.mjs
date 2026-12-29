import {attributeSummary} from './item-attributes.mjs?v=1.1.252';
export async function renderReuse({container,api,esc,mode,reportLink,onChanged,isCurrent=()=>true}){
 let status=mode==='people'?'PENDING':'PENDING',offset=0,records=[],summary;
 let reportAction=reportLink?.[3];
 const date=s=>s?new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Malta',dateStyle:'medium'}).format(new Date(s)):'';
 async function load(){
  if(reportLink){
   const [,sellerId,itemId]=reportLink;
   const [{item:seller},{item,reports}]=await Promise.all([
    api.request('/admin/reuse/contributors/'+sellerId),
    api.request('/admin/reuse/items/'+itemId+'/reports')
   ]);
   if(!isCurrent())return;
   if((item&&item.owner_user_id!==sellerId)||!reports.some(report=>report.seller_id===sellerId)){
    throw Error('This report does not match the seller in the link.');
   }
   const visual=item?.photo_jpeg?`<img class="reuse-report-photo" width="160" src="data:image/jpeg;base64,${esc(item.photo_jpeg)}" alt="Listing photo">`:esc(item?.item_emojis);
   container.innerHTML=`<h1>Reported listing</h1><section class="card"><h2>${esc(item?.title||'Listing removed or expired')}</h2>${item?`<div>${visual}</div><p>${esc(item.description)}</p><p>${item.asking_price?'€'+esc(item.asking_price):'Free'}${item.item_ref?' · '+esc(item.item_ref):''}${item.report_hidden?' · Hidden after reports':''}</p>`:''}<h3>Report history</h3><ul>${reports.map(report=>'<li>'+esc(report.reason)+' · '+esc(date(report.created_at))+' · '+esc(report.status)+'</li>').join('')}</ul><div class="toolbar">${item?.report_hidden?'<button id="reopenReported">Reopen listing</button>':''}${item?'<button id="removeReported" class="danger">Delete listing</button>':''}</div></section><section class="card"><h2>${esc(seller.display_name)}</h2><p>${esc(seller.email)}${seller.status==='SUSPENDED'?' · Blocked from Give or Sell':''}</p>${seller.status==='SUSPENDED'?'':'<button id="blockReportedSeller" class="danger">Block seller</button>'}</section>`;
   const listingPath='/admin/reuse/items/'+itemId+'/reports';
   const remove=container.querySelector('#removeReported'),block=container.querySelector('#blockReportedSeller'),reopen=container.querySelector('#reopenReported');
   if(remove)remove.onclick=()=>confirmReportAction('Delete listing','Permanently delete this listing and its photo?',()=>api.request(listingPath,{method:'PATCH',body:{action:'REMOVE',revision:item.revision}}));
   if(block)block.onclick=()=>confirmReportAction('Block seller','Block '+seller.display_name+' from Give or Sell? Their listings will be hidden.',()=>api.request('/admin/reuse/contributors/'+sellerId,{method:'PATCH',body:{action:'SUSPEND',revision:seller.revision}}));
   if(reopen)reopen.onclick=()=>safe(async()=>{
    await api.request(listingPath,{method:'PATCH',body:{action:'REOPEN',revision:item.revision}});
    await onChanged();await load();
   });
   if(reportAction==='delete')remove?.focus();
   if(reportAction==='block')block?.focus();
   reportAction=null;
   return;
  }
  const type=mode==='people'?'contributors':'items';
  const [data,s]=await Promise.all([api.request('/admin/reuse/'+type+'?status='+status+'&limit=100&offset='+offset),api.request('/admin/reuse/summary')]);if(!isCurrent())return;records=data.items;summary=s;
  const statuses=mode==='people'?['PENDING','APPROVED','REJECTED','SUSPENDED','ALL']:['PENDING','LIVE','TAKEN','WITHDRAWN','REJECTED','HIDDEN','ALL'];
  container.innerHTML=`<div class="heading"><div><div class="eyebrow">REUSE COMMUNITY</div><h1>${mode==='people'?'Contributors':'Free items'}</h1><p class="muted">${mode==='people'?'Approve enrolment, then promote contributors when you are ready.':'Each approval gives something useful another chance.'}</p></div><button id="reuseRefresh" class="secondary">Refresh</button></div><div class="reuse-summary"><div class="card"><span>Contributor applications</span><b>${s.pending_enrolments}</b></div><div class="card"><span>Items awaiting approval</span><b>${s.pending_items}</b></div><div class="card"><span>Daily summary</span><strong>09:00 · Malta</strong><small>${esc(s.notify_to)}</small></div></div>${!s.email_enabled?'<p class="message warn">Email alerts are not enabled yet. Complete the email setup in START_HERE.md.</p>':''}<div class="card reuse-controls"><label>Show<select id="reuseStatus">${statuses.map(v=>`<option ${v===status?'selected':''}>${v}</option>`).join('')}</select></label><p class="smalltext muted">Signed-in sellers can publish up to ten active listings.</p></div><div class="reuse-grid">${records.map(r=>mode==='people'?person(r):item(r)).join('')||'<div class="card"><h3>All clear.</h3><p class="muted">No records in this view.</p></div>'}</div><div class="toolbar"><button id="reusePrevious" class="secondary" ${offset?'':'disabled'}>← Previous</button><span class="muted">${offset+1}–${offset+records.length}</span><button id="reuseNext" class="secondary" ${records.length===100?'':'disabled'}>Next →</button></div><details class="card"><summary>Email status</summary><p class="smalltext muted">New enrolment alerts: ${esc(s.enrolment_email_mode)}. Item approvals: one daily digest at most. No email when the queues are empty.</p><div class="scroll"><table><thead><tr><th>Type</th><th>Status</th><th>Created</th><th>Issue</th></tr></thead><tbody>${s.recent_email_jobs.map(j=>`<tr><td>${esc(j.kind)}</td><td>${esc(j.status)}</td><td>${date(j.created_at)}</td><td>${esc(j.error_code)}</td></tr>`).join('')||'<tr><td colspan="4">No email jobs yet.</td></tr>'}</tbody></table></div></details>`;
  const publication=document.createElement('section');publication.className='card';publication.innerHTML='<h3>Published REUSE JSON</h3><p class="smalltext muted">Browsing uses a public Cloudflare JSON file. Changes publish automatically; private details stay in the database.</p><p id="reuseFeedState" class="smalltext">Checking publication status…</p><div class="toolbar"><a href="https://api.bagdaymalta.eu/api/v1/public/reuse/feed.json" target="_blank" rel="noopener noreferrer">Open public JSON</a><button id="reuseRebuildFeed" class="secondary">Refresh public JSON</button></div>';container.prepend(publication);
  async function feedState(){const state=await api.request('/admin/reuse/feed');if(!isCurrent())return;const el=publication.querySelector('#reuseFeedState');el.textContent=state.last_error||state.revision!==state.published_revision?'Public update pending · saved changes will be retried automatically.':state.published_at?'Last published '+date(state.published_at):'First publication is pending.'}
  publication.querySelector('#reuseRebuildFeed').onclick=e=>safe(async()=>{const button=e.currentTarget;button.disabled=true;try{await api.request('/admin/reuse/feed/rebuild',{method:'POST'});await feedState()}finally{button.disabled=false}});
  safe(feedState);
  container.querySelector('#reuseRefresh').onclick=()=>safe(load);
  container.querySelector('#reuseStatus').onchange=e=>{status=e.target.value;offset=0;safe(load)};
  container.querySelector('#reusePrevious').onclick=()=>{offset=Math.max(0,offset-100);safe(load)};
  container.querySelector('#reuseNext').onclick=()=>{offset+=100;safe(load)};
  for(const b of container.querySelectorAll('[data-review]'))b.onclick=()=>review(records.find(r=>(r.user_id||r.item_id)===b.dataset.review),b.dataset.action);
 }
 function person(r){return `<article class="card reuse-review"><div class="heading"><div><h2>${esc(r.display_name)}</h2><p class="muted smalltext">${esc(r.locality_name)} · Applied ${date(r.requested_at)}</p></div><span class="pill ${r.status==='PENDING'?'':'cancelled'}">${esc(r.status)}</span></div><div class="reuse-contact"><a href="mailto:${esc(r.email)}">${esc(r.email)}</a><a href="tel:${esc(r.contact_phone)}">${esc(r.contact_phone)}</a></div><div class="reuse-reflection"><span class="eyebrow">WHY REUSE MATTERS TO THEM</span><blockquote>${esc(r.why_reuse)}</blockquote><small class="muted">Private reflection · no scoring or automatic trust</small></div><p><span class="pill">${r.trust_level==='TRUSTED'?'Trusted · 10 active items':'Standard · 10 active items'}</span></p>${r.decision_note?`<p class="smalltext muted">${esc(r.decision_note)}</p>`:''}<div class="toolbar">${r.status!=='APPROVED'?button(r.user_id,'APPROVE','Approve enrolment'):button(r.user_id,r.trust_level==='TRUSTED'?'DEMOTE':'PROMOTE',r.trust_level==='TRUSTED'?'Return to standard':'Promote to trusted')}${r.status==='PENDING'?button(r.user_id,'REJECT','Reject','secondary'):''}${r.status==='APPROVED'?button(r.user_id,'SUSPEND','Suspend','danger'):''}</div></article>`}
 function item(r){const reportLink='#reuse-people/'+encodeURIComponent(r.owner_user_id)+'/'+encodeURIComponent(r.item_id);const attributes=attributeSummary(r);return `<article class="card reuse-review"><div class="heading"><span class="pill">${esc(r.report_hidden?'HIDDEN':r.status)}</span><span class="muted smalltext">${esc(r.locality_name)}</span></div><h2>${esc(r.item_emojis||'')} ${esc(r.title||r.description)}</h2><p style="white-space:pre-wrap">${esc(r.description)}</p>${r.asking_price?`<p>€${esc(r.asking_price)}</p>`:'<p>FREE</p>'}${attributes.length?`<dl class="reuse-attributes">${attributes.map(a=>`<div><dt>${esc(a.label)}</dt><dd>${esc(a.values.join(', '))}</dd></div>`).join('')}</dl>`:''}<p class="muted smalltext">${esc(r.display_name)} · ${r.trust_level==='TRUSTED'?'Trusted':'Standard'} contributor · ${esc(r.contributor_status)}</p><p class="smalltext">${r.contact_phone?`<a href="tel:${esc(r.contact_phone)}">${esc(r.contact_phone)}</a>`:''}${r.contact_phone&&r.external_url?' · ':''}${r.external_url?`<a href="${esc(r.external_url)}" target="_blank" rel="noopener noreferrer">Open original advert ↗</a>`:''}</p><p class="muted smalltext">Submitted ${date(r.submitted_at)} · Ends ${date(r.delete_at)}</p><div class="toolbar">${r.report_hidden?`<a href="${esc(reportLink)}">Review reports</a>`:r.status==='PENDING'?button(r.item_id,'APPROVE','Approve item')+button(r.item_id,'REJECT','Reject','secondary'):r.status==='LIVE'?button(r.item_id,'WITHDRAW','Withdraw','danger'):''}</div></article>`}
 function button(id,action,label,style=''){return `<button class="${style}" data-review="${esc(id)}" data-action="${action}">${label}</button>`}
 async function safe(fn){try{await fn()}catch(e){const target=document.querySelector('#error');if(target){target.textContent=e.message;target.hidden=false}else alert(e.message)}}
 function modal(html){const d=document.createElement('dialog');d.className='reuse-modal';d.innerHTML=html;document.body.append(d);d.addEventListener('close',()=>d.remove(),{once:true});d.showModal();return d}
 function confirmReportAction(label,message,apply){
  const d=modal(`<div class="heading"><h2 id="reportActionTitle">${label}</h2><button type="button" class="bag-close" aria-label="Close confirmation"></button></div><p>${esc(message)}</p><form><p class="message error" role="alert" hidden></p><div class="toolbar"><button type="button" class="secondary" data-cancel autofocus>Cancel</button><button class="danger">${label}</button></div></form>`);
  d.setAttribute('aria-labelledby','reportActionTitle');
  for(const button of d.querySelectorAll('button[type="button"]'))button.onclick=()=>d.close();
  d.querySelector('form').onsubmit=async event=>{
   event.preventDefault();
   const button=event.submitter;
   button.disabled=true;
   try{await apply()}catch(error){
    const feedback=d.querySelector('.error');feedback.textContent=error.message;feedback.hidden=false;
    button.disabled=false;return;
   }
   d.close();
   await safe(async()=>{await onChanged();await load()});
  };
 }
 function review(r,action){
  const personMode=mode==='people',id=personMode?r.user_id:r.item_id,title=personMode?r.display_name:(r.title||r.description);
  const canPromote=!personMode&&action==='APPROVE'&&r.trust_level!=='TRUSTED';
  const d=modal(`<h2>${esc(action==='PROMOTE'?'Promote to trusted':action==='APPROVE'?'Approve':action==='DEMOTE'?'Return to standard':action[0]+action.slice(1).toLowerCase())}?</h2><p>${esc(title)}</p>${action==='PROMOTE'?`<p class="message">This contributor can have up to ten active items. ${summary.trusted_autopublish?'Future posts and edits will publish automatically.':'Items will continue to need approval until you enable automatic publishing.'}</p>`:''}<form><label>Note for the contributor <span class="muted">optional</span><textarea name="decision_note" maxlength="300" rows="2"></textarea></label>${canPromote?`<label class="check-label"><input name="promote_owner" type="checkbox"> Also promote this contributor to trusted (up to ten active items)</label>`:''}<p class="message error" role="alert" hidden></p><div class="toolbar"><button>Confirm</button><button type="button" class="secondary" data-cancel>Cancel</button></div></form>`);
  d.querySelector('[data-cancel]').onclick=()=>d.close();d.querySelector('form').onsubmit=async e=>{e.preventDefault();e.submitter.disabled=true;try{const f=e.target;await api.request('/admin/reuse/'+(personMode?'contributors/':'items/')+encodeURIComponent(id),{method:'PATCH',body:{action,revision:r.revision,decision_note:f.elements.decision_note.value,...(canPromote?{promote_owner:f.elements.promote_owner.checked}:{})}});d.close();await onChanged();await load()}catch(err){const el=d.querySelector('.error');el.textContent=err.message;el.hidden=false;e.submitter.disabled=false}};
 }
 await load();
}
