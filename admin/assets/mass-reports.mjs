import {monthlyLabel} from '../../mass/schedule.mjs?v=1.1.405';
import {setupMassVerification} from './mass-verification.mjs?v=1.1.371';
import {csv} from './data.mjs';
import {openMassReview} from '../../noticeboard/mass-report-review.mjs?v=1.1.405';

const dateFormat=new Intl.DateTimeFormat('en-MT',{dateStyle:'medium',timeStyle:'short',timeZone:'Europe/Malta'});
const statuses=['Open','Corrected','Checked\u2014already correct'];
const describe=entry=>entry?.kind==='monthly'?monthlyLabel(entry)+' · '+entry.time:entry?[entry.kind==='exception'?'Date override':entry.kind,entry.weekday||entry.date,entry.time,entry.validFrom&&'from '+entry.validFrom,entry.validUntil&&'until '+entry.validUntil].filter(Boolean).join(' \u00b7 '):'Schedule entry unavailable';

export async function renderMassReports({container,api,esc,onError,isCurrent}){
 container.innerHTML='<h1>Mass time reports</h1><section class="card" aria-label="Mass data publication"><button type="button" data-publish>Publish Mass data now</button> <button type="button" class="secondary" data-export>Export Mass times CSV</button><p data-publication role="status" aria-atomic="true"></p></section><section class="card"><label>Status <select data-status></select></label><div data-reports></div></section>'+
  '<details class="card" data-mass-verification><summary>Verify Mass times</summary><label>Locality <select disabled><option value="">Choose a locality</option></select></label><p>Check each source before saving. Verified saved times become Public. Missing times are added as Private.</p><button type="button" class="secondary" data-verify-prompt disabled>Copy research prompt</button><textarea data-verify-prompt-text aria-label="Research prompt" readonly hidden></textarea><label>ChatGPT result file <input type="file" accept=".json,application/json" data-verify-file disabled></label><button type="button" class="secondary" data-verify-import disabled>Preview uploaded results</button><p role="status"></p><div data-verify-results></div><button type="button" data-verify-approve disabled hidden>Save selected times</button><p data-verify-save-status role="status" aria-atomic="true" tabindex="-1" hidden></p></details>'+
  '<details class="card"><summary>Locality reporting</summary><form data-locality><label>Locality <select name="locality"></select></label><label>Reporting contact email <input name="email" type="email"></label><p>Use an email assigned to a Church Noticeboard editor in this locality.</p><label><input name="enabled" type="checkbox"> Enable Incorrect Mass Times to be Reported</label><button>Save locality setting</button></form></details>'+
  '<details class="card"><summary>Blocked Google emails</summary><form data-block><label>Google email <input name="email" type="email" required></label><button>Block account</button></form><ul data-blocks></ul></details>';
 setupMassVerification(container.querySelector('[data-mass-verification]'),api,esc,isCurrent);
 const status=container.querySelector('[data-status]'),reports=container.querySelector('[data-reports]');
 const localityForm=container.querySelector('[data-locality]'),blockForm=container.querySelector('[data-block]');
 const exportButton=container.querySelector('[data-export]');
 exportButton.onclick=async()=>{
  exportButton.disabled=true;
  exportButton.textContent='Exporting…';
  try{
   const {items}=await api.request('/admin/mass/export');
   if(!isCurrent())return;
   const headers=['Record type','Locality','Church','Church ID','Season','Weekday','Special date','Time','Language codes','Visibility','Timetable enabled','Mass entry ID','Last modified (UTC)'];
   const rows=items.map(row=>[row.recordType,row.locality,row.church,row.churchId,row.season,row.weekday,row.date,row.time,row.languages.join(', '),row.visibility,row.timetableEnabled===null?'':row.timetableEnabled?'Yes':'No',row.entryId,row.lastModified]);
   const href=URL.createObjectURL(new Blob([csv([headers,...rows])],{type:'text/csv;charset=utf-8'}));
   const link=document.createElement('a');
   link.href=href;
   link.download='BagDayMalta-MassTimes-v1.0.0-'+new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Malta',dateStyle:'short'}).format(new Date())+'.csv';
   link.click();
   setTimeout(()=>URL.revokeObjectURL(href),1000);
  }catch(error){if(isCurrent())onError(error)}
  finally{exportButton.disabled=false;exportButton.textContent='Export Mass times CSV'}
 };
 for(const name of statuses)status.add(new Option(name,name));
 let offset=0,localities=[],reportSequence=0;
 async function loadReports(){
  const sequence=++reportSequence;
  const {items,more}=await api.request('/admin/mass/reports?'+new URLSearchParams({status:status.value,offset}));
  if(!isCurrent()||sequence!==reportSequence)return;
  reports.innerHTML=items.length?'<div style="overflow:auto"><table><thead><tr><th>Report</th><th>Church</th><th>Reported</th><th>Current</th><th>Recipient</th><th>Status</th><th>Actions</th></tr></thead><tbody>'+
   items.map((item,index)=>'<tr><td>'+esc(dateFormat.format(new Date(item.reported_at)))+'<br>'+esc(item.reporter_name||'')+'<br>'+esc(item.reporter_email)+'</td><td>'+esc(item.snapshot.church)+'<br>'+esc(item.locality)+'</td><td>'+esc(describe(item.snapshot))+'<br>'+esc(item.occurrence_date)+(item.snapshot.suggestedTime?'<br>Suggested (unverified): '+esc(item.snapshot.suggestedTime):'')+(item.snapshot.comment?'<div style="white-space:pre-wrap;overflow-wrap:anywhere">Comment: '+esc(item.snapshot.comment)+'</div>':'')+'</td><td data-visibility="'+esc(item.current?.visibility||'')+'">'+esc([describe(item.current),item.current?.visibility].filter(Boolean).join(' · '))+'</td><td>'+esc(item.recipient||'No recipient configured')+'</td><td>'+esc(item.status)+(item.resolved_at?'<br>'+esc(dateFormat.format(new Date(item.resolved_at)))+'<br>'+esc(item.resolving_editor||item.resolved_by||''):'')+'</td><td><div style="display:grid;gap:1rem;justify-items:start"><a href="'+esc(item.reviewUrl)+'">Review Mass time</a><button data-block-report="'+index+'">Block account</button></div></td></tr>').join('')+'</tbody></table></div>':'<p>No reports with this status.</p>';
  for(const [label,start] of [['Previous page',offset-50],['Next page',more?offset+50:-1]]){
   if(start<0)continue;
   const control=document.createElement('button');
   control.textContent=label;
   control.onclick=()=>{offset=start;loadReports().catch(onError)};
   reports.append(control);
  }
  reports.querySelectorAll('a').forEach((link,index)=>{
   const item=items[index];
   if(!item.page_id)return;
   const path='/noticeboard/'+encodeURIComponent(item.page_id)+'/mass';
   link.onclick=async event=>{
    if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
    event.preventDefault();
    const call=(suffix='',method='GET',body)=>api.request(path+suffix,{method,body});
    try{
     await openMassReview(container,call,{church:item.church_id,entry:item.entry_id,report:item.id},loadReports,()=>{
      const portal=new URL(link.href);portal.search=new URLSearchParams({page:item.page_id});location.assign(portal);
     });
    }catch(error){onError(error)}
   };
  });
  for(const button of reports.querySelectorAll('[data-block-report]'))button.onclick=()=>{
   blockForm.parentElement.open=true;
   blockForm.elements.email.value=items[Number(button.dataset.blockReport)].reporter_email;
   blockForm.elements.email.focus();
  };
 }
 async function loadLocalities(){
  const {items}=await api.request('/admin/mass/localities');
  if(!isCurrent())return;
  localities=items;
  const select=localityForm.elements.locality,chosen=select.value;
  select.replaceChildren(...localities.map(row=>new Option(row.locality,row.locality)));
  if(localities.some(row=>row.locality===chosen))select.value=chosen;
  showLocalitySettings();
 }
 async function loadBlocks(){
  const {items}=await api.request('/admin/mass/blocked-emails');
  if(!isCurrent())return;
  const list=container.querySelector('[data-blocks]');
  list.replaceChildren();
  for(const item of items){
   const row=document.createElement('li'),remove=document.createElement('button');
   remove.textContent='Unblock';
   remove.onclick=()=>submit(remove,async()=>{
    await api.request('/admin/mass/blocked-emails',{method:'DELETE',body:{email:item.email}});
    await loadBlocks();
   });
   row.append(item.email+' ',remove);list.append(row);
  }
  if(!items.length){const empty=document.createElement('li');empty.textContent='No blocked emails.';list.append(empty)}
 }
 async function submit(button,action){
  button.disabled=true;
  try{await action()}catch(error){onError(error)}finally{button.disabled=false}
 }
 const publish=container.querySelector('[data-publish]'),publication=container.querySelector('[data-publication]');
 publish.onclick=async()=>{
  if(!confirm('Publish all currently saved Mass changes across Malta and Gozo?'))return;
  publish.disabled=true;
  publication.textContent='Publishing\u2026';
  try{
   const result=await api.request('/admin/mass/publish',{method:'POST',body:{confirm:true}});
   publication.textContent=result.state==='published'?'Published. The public website may take a few minutes to update.':'Already up to date.';
  }catch(error){publication.textContent='Couldn\u2019t publish. '+error.message}
  finally{publish.disabled=false}
 };
 status.onchange=()=>{offset=0;loadReports().catch(onError)};
 function showLocalitySettings(){
  const row=localities.find(row=>row.locality===localityForm.elements.locality.value);
  localityForm.elements.enabled.checked=!!row?.enabled;
  localityForm.elements.email.value=row?.email||'';
 }
 localityForm.elements.locality.onchange=showLocalitySettings;
 localityForm.onsubmit=event=>{
  event.preventDefault();
  submit(event.submitter,async()=>{
   await api.request('/admin/mass/localities',{method:'PATCH',body:{locality:localityForm.elements.locality.value,email:localityForm.elements.email.value,enabled:localityForm.elements.enabled.checked}});
   await loadLocalities();
  });
 };
 blockForm.onsubmit=event=>{
  event.preventDefault();
  const email=blockForm.elements.email.value;
  if(!confirm('Block '+email+' across Bag Day Malta?'))return;
  submit(event.submitter,async()=>{
   await api.request('/admin/mass/blocked-emails',{method:'POST',body:{email}});
   blockForm.reset();await loadBlocks();
  });
 };
 await Promise.all([loadReports(),loadLocalities(),loadBlocks()]);
}
