import {renderResearch} from './mass-research.mjs?v=1.1.407';
import {monthlyEditor} from './mass-monthly.mjs?v=1.1.407';
import {monthlyLabel} from '../mass/schedule.mjs?v=1.1.405';
import {visibilityEditor} from './mass-slots.mjs?v=1.1.407';
import {weeklyEditor} from './mass-week.mjs?v=1.1.407';
import {setupMassCuration} from './mass-curation.mjs?v=1.1.407';
import {openMassReview} from './mass-report-review.mjs?v=1.1.407';
import {esc,request} from './shared.mjs?v=1.1.252';
import {specialDateEditor} from './mass-dates.mjs?v=1.1.407';
const days=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
const hasProvisionalDate=church=>Object.keys(church.exceptions||{}).some(date=>church.exceptionInfo?.[date]?.provisional);
const reportDate=new Intl.DateTimeFormat('en-MT',{dateStyle:'medium',timeStyle:'short',timeZone:'Europe/Malta'});
const reportStatuses=['Open','Corrected','Checked\u2014already correct'];
const scheduleLabel=entry=>entry?.kind==='monthly'?monthlyLabel(entry)+' · '+entry.time:entry?[entry.kind==='exception'?'Date override':entry.kind,entry.weekday||entry.date,entry.time].filter(Boolean).join(' \u00b7 '):'Schedule entry unavailable';
export async function massDesk(root,page,token,back,reviewContext,header,initialView='churches'){
 const api='/noticeboard/'+page.page_id+'/mass';
 const call=(suffix='',method='GET',body)=>request(api+suffix,{method,token,body});
 let supportsMonthly;
 let view=initialView;
 let onlyReview=false;
 let search='';
 let reportStatus='Open';
 let reportOffset=0,reportChurch='';
 const memoryKey='mass-last-church:'+page.page_id;
 const cards={expanded:new Set(),from:'',to:'',last:'',filters:false};
 try{cards.last=sessionStorage.getItem(memoryKey)||''}catch{}
 let returning=null;
 function remember(church){
  const card=[...root.querySelectorAll('[data-church]')].find(el=>el.dataset.church===church.id);
  if(!church.id)return;
  cards.last=church.id;
  try{sessionStorage.setItem(memoryKey,church.id)}catch{}
  returning={top:card?.getBoundingClientRect().top??100,y:window.scrollY};
 }
 function restore(){
  const anchor=returning;
  returning=null;
  if(!anchor)return;
  if(view==='research'){window.scrollTo({top:anchor.y,behavior:'instant'});return}
  const card=[...root.querySelectorAll('[data-church]')].find(el=>el.dataset.church===cards.last);
  const position=card?window.scrollY+card.getBoundingClientRect().top-anchor.top:anchor.y;
  window.scrollTo({top:position,behavior:'instant'});
  card?.querySelector('[data-grid-edit]').focus({preventScroll:true});
 }
 root.classList.add('mass-desk');
 function showReports(panel){
  const filter=panel.querySelector('select'),results=panel.querySelector('[data-report-results]'),pagination=panel.querySelector('[data-report-pages]');
  for(const status of reportStatuses)filter.add(new Option(status,status));
  filter.value=reportStatus;
  const selection=panel.querySelector('[data-report-church]');
  const churchLabel=panel.querySelector('[data-church-label]');
  selection.onclick=()=>{reportChurch='';reportOffset=0;void load()};
  let sequence=0;
  async function load(){
   const requestId=++sequence;
   selection.hidden=!reportChurch;
   churchLabel.textContent=reportChurch?cards.names.get(reportChurch):'';
   filter.value=reportStatus;
   results.textContent='Loading reports\u2026';
   pagination.replaceChildren();
   try{
    const {items,more}=await call('/reports?'+new URLSearchParams({status:reportStatus,offset:reportOffset,...(reportChurch&&{church:reportChurch})}));
    if(!panel.isConnected||requestId!==sequence)return;
    results.innerHTML=items.length?'<ul class="mass-church-list">'+items.map(item=>'<li><div><strong>'+esc(item.snapshot.church)+'</strong><small>Reported: '+esc(scheduleLabel(item.snapshot)+' \u00b7 '+item.occurrence_date)+'</small><small data-visibility="' + esc(item.current?.visibility||'') + '">Current: '+esc([scheduleLabel(item.current),item.current?.visibility].filter(Boolean).join(' · '))+'</small><small>'+esc([item.status,reportDate.format(new Date(item.reported_at)),item.reporter_name,item.reporter_email].filter(Boolean).join(' \u00b7 '))+'</small></div><button type="button" class="mass-secondary">Review Mass time</button></li>').join('')+'</ul>' :reportStatus==='Open'?'<p class="reports-clear">✓ No outstanding reports</p>':'<p>No reports with this status.</p>';
    results.querySelectorAll('button').forEach((button,index)=>{
     const item=items[index];
     button.onclick=async()=>{
      button.disabled=true;
      try{await openMassReview(root,call,{church:item.church_id,entry:item.entry_id,report:item.id},list,edit)}
      catch(error){panel.querySelector('[role=status]').textContent=error.message}
      finally{button.disabled=false}
     };
    });
    for(const [label,offset] of [['Previous page',reportOffset-50],['Next page',more?reportOffset+50:-1]]){
     if(offset<0)continue;
     const button=document.createElement('button');button.type='button';button.className='mass-secondary';button.textContent=label;
     button.onclick=()=>{reportOffset=offset;void load()};pagination.append(button);
    }
   }catch(error){if(panel.isConnected&&requestId===sequence)results.textContent='Could not load Mass reports. '+error.message}
  }
  filter.onchange=()=>{reportStatus=filter.value;reportOffset=0;void load()};
  return load;
 }
 function reviewReasons(church, pendingIds){
  const missingLanguage=(times,languages)=>Object.entries(times||{}).some(
   ([day,entries])=>entries.some(time=>!languages?.[day]?.[time]?.length));
  const reasons=[];
  if(church.review)reasons.push('Marked for review');
  if(church.lat==null||church.lon==null)reasons.push('Missing coordinates');
  for(const season of ['winter','summer']){
   const schedule=church.schedules?.[season];
   const label=season==='winter'?'Winter':'Summer';
   if(!schedule?.enabled)reasons.push(label+' timetable disabled');
   else if(schedule.review)reasons.push(label+' timetable needs review');
  }
  if(missingLanguage(church.exceptions,church.exceptionLanguages)||
     Object.values(church.schedules||{}).some(s=>s.enabled&&missingLanguage(s.times,s.languages))){
   reasons.push('Mass language missing');
  }
  if(hasProvisionalDate(church))reasons.push('Special dates need review');
  if(pendingIds.has(church.id))reasons.push('Research to review');
  return reasons;
 }
 async function list(message=''){
  const data=await call();
  supportsMonthly=data.supportsMonthly===true;
  const pending=(data.research||[]).filter(r=>r.status==='pending');
  const pendingIds=new Set(pending.map(r=>r.churchId).filter(Boolean));
  const churches=data.churches.map(church=>({church,reasons:reviewReasons(church,pendingIds)}))
   .sort((a,b)=>a.church.name.localeCompare(b.church.name));
  cards.reasons=new Map(churches.map(({church,reasons})=>[church.id,reasons]));
  cards.names=new Map(churches.map(({church})=>[church.id,church.name]));
  const totalReports=churches.reduce((sum,{church})=>sum+(church.openReports||0),0);
  const reviewCount=churches.filter(row=>row.reasons.length).length;
  root.innerHTML=`
   <div class="release-note"><p id="massPublicationStatus" role="status"></p><small>Public times update at 10 pm Malta time.</small></div>
   <nav class="mass-review-tabs" aria-label="Mass editor views">
    <button type="button" class="mass-secondary" data-review-tab aria-pressed="true" aria-controls="massScheduleView">Churches</button>
    <button type="button" class="mass-secondary" data-reports-tab aria-pressed="false" aria-controls="massReportsView">Reporting ${totalReports?'<span class="report-total">'+totalReports+'</span>':''}</button>
    <button type="button" class="mass-secondary" data-research-tab aria-pressed="false" aria-controls="massResearch">Research ${pending.length?'<span class="report-total">'+pending.length+'</span>':''}</button>
   </nav>
   <section id="massScheduleView" aria-label="Church schedules" data-mass-curation>
    <div class="church-toolbar">
    <div class="church-controls">
     <form class="mass-filters" role="search">
      <input type="search" aria-label="Find a church" id="massChurchSearch" placeholder="Search churches…">
      <select aria-label="Sort churches" id="churchOrder">
       <option value="name">Name A–Z</option><option value="private">Most private</option><option value="review">Review first</option>
      </select>
     </form>
     <details class="advanced-search">
      <summary>Date filters</summary>
      <fieldset class="mass-modified-filters">
       <legend>Last modified</legend>
       <label>From <input type="date" data-modified-from></label>
       <label>To <input type="date" data-modified-to></label>
       <p data-modified-status role="status"></p>
      </fieldset>
     </details>
     <details class="church-admin">
      <summary>Administration</summary>
      <button type="button" id="newChurch" class="mass-secondary">Add church</button>
      <section class="mass-curation-card" aria-label="Visibility">
       <div><h3>Find a Mass visibility</h3><p data-visibility-summary></p></div>
       <button type="button" class="mass-secondary" data-visibility-review>Review visibility</button>
      </section>
      <div class="mass-curation-card mass-workbook-tools">
       <label>Locality workbook <input type="file" accept=".xlsx"></label>
       <button type="button" class="mass-secondary" data-import-preview disabled>Compare Excel</button>
      </div>
     </details>
    </div>
    <div class="church-totals">
     <span class="mass-result-count" role="status"></span>
     <button type="button" id="review" aria-pressed="${onlyReview}" ${reviewCount?'':'hidden'}>${reviewCount} need${reviewCount===1?'s':''} review</button>
     <button type="button" data-open-all ${totalReports?'':'hidden'}>${totalReports} open report${totalReports===1?'':'s'}</button>
    </div>
    </div>
    <p role="status" data-curation-feedback></p><div class="mass-grid-tools" data-curation-actions></div>
    <button type="button" class="mass-secondary" data-stop-comparison hidden>Back to churches</button>

    <div data-curation-results></div>
    <div class="mass-visibility-approval" data-visibility-approval hidden></div>
   </section>
   <div id="massReportsView" hidden>
    <section class="mass-local-reports" aria-labelledby="massLocalReportsHeading">
     <div class="mass-section-heading"><h2 id="massLocalReportsHeading">Mass time reports</h2><label>Status <select></select></label></div>
     <div><strong data-church-label></strong> <button class="mass-secondary" data-report-church hidden>Show all churches</button></div><p role="status" class="mass-report-feedback"></p><div data-report-results aria-live="polite"></div><div class="mass-report-pages" data-report-pages></div>
    </section>
    <section class="mass-publication" data-reporting-settings hidden aria-label="Locality Mass reporting"></section>
   </div>
   <section id="massResearch" hidden aria-label="Research awaiting review">
    <p>Verify each source before adding a private draft. Use Monthly recurrence for regular monthly services. Mark reviewed separately when finished.</p>
    <div></div>
   </section>`;
  const canLeave=()=>!root.querySelector('[data-reporting-settings] form[data-changed=true]')||confirm('Discard unsaved reporting settings?');
  header('Mass times',()=>{root.classList.remove('mass-desk');back()},canLeave,()=>view);
  const timetable=root.querySelector('[data-mass-curation]');
  const reporting=root.querySelector('#massReportsView');
  const timetableTab=root.querySelector('[data-review-tab]');
  const reportingTab=root.querySelector('[data-reports-tab]');
  const researchTab=root.querySelector('[data-research-tab]');
  const loadReports=showReports(root.querySelector('.mass-local-reports'));
  function switchView(next){
   view=next;
   for(const [name,tab] of [['churches',timetableTab],['reports',reportingTab],['research',researchTab]]){
    root.querySelector('#'+tab.getAttribute('aria-controls')).hidden=name!==view;
    tab.setAttribute('aria-pressed',String(name===view));
   }
   if(view==='reports')void loadReports();
  }
  timetableTab.onclick=()=>switchView('churches');
  reportingTab.onclick=()=>{reportChurch='';reportOffset=0;switchView('reports')};
  researchTab.onclick=()=>switchView('research');
  const advanced=timetable.querySelector('.advanced-search');
  advanced.open=cards.filters;
  advanced.ontoggle=()=>{if(advanced.isConnected)cards.filters=advanced.open};
  const openReports=id=>{
   reportChurch=id;reportStatus='Open';reportOffset=0;switchView('reports');
   reportingTab.scrollIntoView({block:'start'});
  };
  root.querySelector('[data-open-all]').onclick=()=>openReports('');
  const showFindings=updated=>renderResearch(root.querySelector('#massResearch div'),updated,pending,edit,async findingId=>{
   await call('/research','POST',{findingId,status:'reviewed'});
   await list('Research marked reviewed.');
  });
  const drawGrid=setupMassCuration(timetable,call,page.locality_name,churches.map(row=>row.church),edit,cards,openReports,showFindings);
  const filter=root.querySelector('#review');
  const input=root.querySelector('#massChurchSearch');
  const status=root.querySelector('#massPublicationStatus');
  root.querySelector('.mass-filters').onsubmit=event=>event.preventDefault();
  const normalized=value=>value.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
  function draw(){
   const query=normalized(search.trim());
   const visible=churches.filter(({church,reasons})=>
    (!onlyReview||reasons.length)&&normalized(church.name).includes(query));
   drawGrid(visible.map(({church})=>church.id));
  }
  const order=root.querySelector('#churchOrder');
  order.value=cards.order||'name';
  order.onchange=()=>{cards.order=order.value;draw()};
  if(!reviewCount)onlyReview=false;
  input.value=search;
  filter.onclick=()=>{onlyReview=!onlyReview;filter.setAttribute('aria-pressed',String(onlyReview));draw()};
  input.oninput=()=>{search=input.value;draw()};
  draw();
  status.textContent=message;

  const settings=root.querySelector('[data-reporting-settings]');
  void call('/reporting-settings').then(reporting=>{
   if(!settings.isConnected||!reporting.canManage)return;
   settings.hidden=false;
   settings.innerHTML='<details><summary>Reporting settings · <strong></strong> · '+esc(reporting.email||'No recipient')+'</summary><form>'+(reporting.email?'':'<p>Set a reporting contact in Bag Day Admin before enabling reports.</p>')+'<label><input name="enabled" type="checkbox" role="switch"> Allow reports of incorrect Mass times</label><div class="mass-report-save"><button type="submit">Save reporting setting</button><p role="status" aria-atomic="true"></p></div><p data-reporting-timing hidden></p></form></details>';
   const form=settings.querySelector('form'),enabled=form.elements.enabled,feedback=form.querySelector('[role=status]');
   const timing=form.querySelector("[data-reporting-timing]");
   enabled.checked=reporting.enabled;
   const updateSummary=()=>{
    settings.querySelector('summary strong').textContent=reporting.enabled?'Enabled':'Disabled';
    form.dataset.changed='false';
   };
   updateSummary();
   enabled.onchange=()=>{form.dataset.changed=String(enabled.checked!==!!reporting.enabled);feedback.textContent="";timing.hidden=true};
   form.onsubmit=async event=>{
    event.preventDefault();
    const button=event.submitter;
    enabled.disabled=button.disabled=true;
    feedback.dataset.state="saving";
    feedback.textContent="Saving\u2026";
    timing.hidden=true;
    try{
     await call('/reporting-settings','PATCH',{enabled:enabled.checked});
     reporting.enabled=enabled.checked;updateSummary();
     feedback.dataset.state='saved';
     feedback.textContent=enabled.checked?'\u2713 Saved \u00b7 Reporting enabled':'\u2713 Saved \u00b7 Reporting disabled';
     timing.textContent=enabled.checked?'Flags appear after the next 10 pm Mass update.':'Flags disappear after the next 10 pm Mass update.';
     timing.hidden=false;
    }catch(error){
     feedback.dataset.state='error';
     feedback.textContent='Couldn\u2019t save. '+error.message;
    }
    finally{enabled.disabled=button.disabled=false}
   };
  }).catch(error=>{if(settings.isConnected){settings.hidden=false;settings.textContent='Could not load locality reporting settings. '+error.message}});
  root.querySelector('#newChurch').onclick=()=>edit({name:'',times:{},exceptions:{},review:true});
  showFindings(data.churches);
  switchView(view);
  restore();
 }
 function edit(c,target){
  remember(c);
  window.scrollTo({top:0,behavior:'instant'});
  const field=(title,key,value,type='text')=>'<label>'+title+'<input name="'+key+'" type="'+type+'" '+(type==='number'?'step="any"':'')+' value="'+esc(String(value??''))+'"></label>';
  root.innerHTML='<h1>'+esc(c.name||'Add church') +'</h1><form class="mass-edit-form">'+field('Church name','name',c.name)+field('Address','address',c.address)+field('Latitude','lat',c.lat,'number')+field('Longitude','lon',c.lon,'number')+'<p>Leave language unrecorded when it is not known. Set it for each Mass separately.</p><fieldset><legend>Special dates</legend><p>Each special date replaces the entire day’s timetable. A manual entry takes priority over a recurring date.</p><div id="specialMassDates"></div><button id="addSpecialMassDate" type="button">Add special date</button></fieldset>'+'<label><input name="review" type="checkbox" '+(c.review?'checked':'')+'> Needs review</label><p role="alert"></p><button id="saveMass" type="submit">Save changes</button> <button type="button" id="cancelMass">Cancel</button> '+(c.id?'<button type="button" id="deleteMass">Delete church</button>':'')+'</form>';
  const form=root.querySelector('form'),error=form.querySelector('[role=alert]');form.elements.name.required=true;
  const heading=root.querySelector('h1');
  heading.className='mass-editor-title';
  const editorHeader=document.createElement('header');
  editorHeader.className='mass-edit-header';
  editorHeader.innerHTML='<button type="button" class="mass-secondary portal-back" id="massBack">← Mass times</button><p class="mass-locality">'+esc(page.locality_name)+'</p>';
  heading.before(editorHeader);
  editorHeader.append(heading);
  const details=document.createElement('section');
  details.className='mass-detail-fields';
  const specialDates=root.querySelector('#specialMassDates').closest('fieldset');
  const actions=document.createElement('footer');
  actions.className='mass-edit-actions';
  for(const element of [...form.children]){
   if(element.matches('label'))details.append(element);
   if(element.matches('button,[role=alert]'))actions.append(element);
   if(element.matches('p:not([role=alert])'))element.remove();
  }
  form.prepend(details);
  form.append(actions);
  if(c.id){
   const management=document.createElement('details');
   management.className='mass-edit-management';
   management.innerHTML='<summary>Confirm or delete this timetable</summary>';
   details.append(management);
   const confirmSchedule=document.createElement('button');
   confirmSchedule.type='button';
   confirmSchedule.textContent=c.confirmation?.date?'Reconfirm timetable':'Confirm timetable';
   confirmSchedule.onclick=async()=>{
    if(!allowExit()||!confirm('Confirm all saved seasonal hours and date overrides for this church? Save any changes before confirming.'))return;
    confirmSchedule.disabled=true;
    try{const result=await call('/confirm','POST',{churchId:c.id,revision:c.revision});await list(result.message)}
    catch(e){error.textContent=e.message;confirmSchedule.disabled=false}
   };
   confirmSchedule.className='mass-secondary';
   management.append(confirmSchedule,actions.querySelector('#deleteMass'));
  }
  if(c.confirmation?.date){
   const confirmed=document.createElement('p');
   confirmed.textContent='Last confirmed: '+c.confirmation.date;
   details.prepend(confirmed);
  }
  const seasonal=document.createElement('section');seasonal.className='mass-seasonal-editor';
  seasonal.innerHTML='<h2>Winter and summer hours</h2><p>Enter each season separately. Seasonal hours apply automatically to the date searched. Special-date overrides always take priority.</p><label>Changeover dates<select id="seasonRuleMode"><option value="eu-dst">Automatic — last Sunday in March / October</option><option value="annual">Custom annual dates for this church</option><option value="last-sunday">Last Sunday of custom months</option></select></label><div id="customSeasonDates">'+field('Summer starts (MM-DD)','summerStart',c.seasonRule?.summerStart||'03-28')+field('Winter starts (MM-DD)','winterStart',c.seasonRule?.winterStart||'10-31')+'</div>';
  seasonal.insertAdjacentHTML('beforeend','<div id="customSeasonMonths">'+field('Summer changeover month (1–12)','summerMonth',c.seasonRule?.summerMonth||3,'number')+field('Winter changeover month (1–12)','winterMonth',c.seasonRule?.winterMonth||10,'number')+'</div>');
  const insertion=root.querySelector('#specialMassDates').parentElement;insertion.before(seasonal);
  const mode=seasonal.querySelector('#seasonRuleMode');mode.value=c.seasonRule?.mode||'eu-dst';
  const showRule=()=>{form.querySelector('#customSeasonDates').hidden=mode.value!=='annual';form.querySelector('#customSeasonMonths').hidden=mode.value!=='last-sunday'};mode.onchange=showRule;showRule();
  const seasonEditors={};
  for(const season of ['winter','summer']){
   const entry=c.schedules?.[season]||{};const group=document.createElement('fieldset');group.dataset.season=season;
   group.innerHTML='<legend>'+season[0].toUpperCase()+season.slice(1)+' timetable</legend><div class="mass-season-options"><label class="mass-checkbox-label"><input type="checkbox" class="season-enabled" '+(entry.enabled?'checked':'')+'> Use this '+season+' timetable</label>'+field('Source URL',season+'Source',entry.source,'url')+field('Source last updated (leave blank if unknown)',season+'Updated',entry.sourceUpdated,'date')+field('Valid from (optional)',season+'ValidFrom',entry.validFrom,'date')+field('Valid until (optional)',season+'ValidUntil',entry.validUntil,'date')+'<label class="mass-checkbox-label"><input type="checkbox" class="season-review" '+(entry.review!==false?'checked':'')+'> Needs review</label></div>';
   if(entry.basis==='published-regular'){const note=document.createElement('p');note.textContent='The source publishes one regular timetable. These hours are provisionally used for this season; no separate seasonal hours were disclosed.';group.append(note)}
   const options=group.querySelector('.mass-season-options');
   const timetableDetails=document.createElement('details');
   timetableDetails.className='mass-edit-management mass-timetable-details';
   timetableDetails.innerHTML='<summary>Timetable details</summary>';
   timetableDetails.append(options,...group.querySelectorAll(':scope > p'));
   const week=document.createElement('div');
   week.className='compact-week';
   group.append(week,timetableDetails);
   seasonEditors[season]={group,week};seasonal.append(group);
  }
  const changeover=document.createElement('details');
  changeover.className='mass-edit-management';
  changeover.innerHTML='<summary>Season changeover dates</summary>';
  changeover.append(...[...seasonal.children].filter(element=>!element.matches('fieldset,h2,p')));
  details.append(changeover);
  const sectionPicker=document.createElement('nav');
  sectionPicker.className='mass-section-picker';
  sectionPicker.setAttribute('aria-label','Schedule sections');
  const sections=[
   ['Church details',details],
   ['Winter',seasonEditors.winter.group],
   ['Summer',seasonEditors.summer.group],
   [hasProvisionalDate(c)?'Special dates (needs review)':'Special dates',specialDates]
  ];
  details.remove();
  form.prepend(editorHeader);
  editorHeader.append(sectionPicker);
  const controls=sections.map(([label,section],index)=>{
   section.id='mass-editor-section-'+index;
   actions.before(section);
   const button=document.createElement('button');
   button.type='button';
   button.textContent=label;
   button.setAttribute('aria-controls',section.id);
   button.onclick=()=>{showSection(section);window.scrollTo({top:form.getBoundingClientRect().top+window.scrollY});};
   sectionPicker.append(button);
   return {button,section};
  });
  seasonal.remove();
  function showSection(active){
   for(const {button,section} of controls){
    section.hidden=section!==active;
    button.setAttribute('aria-pressed',String(section===active));
   }
  }
  showSection(c.id?seasonEditors.winter.group:details);
  // Reveal the section containing the first invalid field before native focus.
  form.addEventListener('invalid',event=>{
   if(form.querySelector('input:invalid, select:invalid, textarea:invalid')!==event.target)return;
   const section=controls.find(item=>item.section.contains(event.target))?.section;
   if(section){section.dataset.filter='';section.querySelector('.compact-week')?.removeAttribute('data-filter');slots.update();showSection(section);dates.reveal(event.target);const collapsed=event.target.closest('details:not([open])');if(collapsed)collapsed.open=true;}
  },true);
  for(const button of [root.querySelector('#massBack'),root.querySelector('#cancelMass')]){
   button.onclick=async()=>{if(!allowExit())return;try{await list()}catch(e){error.textContent=e.message}};
  }
  specialDates.classList.add('occasion-editor');
  const dates=specialDateEditor(form,c);
  const monthly=monthlyEditor(form,c,dates);
  if(c.id)root.querySelector('#deleteMass').onclick=async()=>{if(allowExit()&&confirm('Delete '+c.name+' and its Mass times?'))try{await call('/'+c.id,'DELETE',{revision:c.revision});await list()}catch(e){error.textContent=e.message}};
  form.elements.review.closest('label').classList.add('mass-checkbox-label');
  const notice=document.createElement('span');
  notice.className='week-status';notice.setAttribute('role','status');
  actions.prepend(notice);
  const weekly=weeklyEditor(form,c,seasonEditors,showSection,markChanges);
  const slots=visibilityEditor(form,c,markChanges);
  const snapshot=()=>JSON.stringify([...form.querySelectorAll('input,select,textarea')].map(el=>[el.name,el.type==='checkbox'?el.checked:el.value]));
  const initial=snapshot();
  const dirty=()=>slots.changes().length>0||weekly.dirty()||snapshot()!==initial;
  function markChanges(){
   slots.update();
   const pending=dirty();
   notice.textContent=pending?'Unsaved changes':'';
   form.classList.toggle('has-edits',pending);
  }
  const allowExit=()=>!dirty()||confirm('Discard unsaved changes to this church?');
  header('Mass times',null,allowExit,()=>view);
  const warn=event=>{
   if(form.isConnected&&dirty()){event.preventDefault();event.returnValue=true}
  };
  window.addEventListener('beforeunload',warn);
  const cleanup=new MutationObserver(()=>{
   if(form.isConnected)return;
   cleanup.disconnect();
   window.removeEventListener('beforeunload',warn);
  });
  cleanup.observe(root,{childList:true});
  form.addEventListener('input',markChanges);
  form.addEventListener('change',markChanges);
  form.addEventListener('click',()=>queueMicrotask(markChanges));
  if(target?.scope){
   const [period,key]=target.scope.split(':');
   const section=['date','monthly'].includes(period)?specialDates:seasonEditors[period].group;
   showSection(section);
   let active;
   if(target.draft){
    if(period==='monthly')active=monthly.stage(target.draft);
    else if(period==='date')active=dates.stage(target.draft);
    else{
     weekly.stage(period,key,target.draft);
     active=[...section.querySelectorAll('.week-slot')].find(row=>row.dataset.scope===target.scope&&row.dataset.clock===target.draft.times[0])?.querySelector('.week-chip');
    }
    markChanges();
    notice.textContent='Private draft · Review before saving';
   }else if(period==='monthly')active=key?monthly.reveal(key,target.time):section.querySelector('.new-monthly');
   else if(period==='date'){
    const date=[...section.querySelectorAll('.mass-override-date')].find(input=>input.value===key);
    if(!date)active=section.querySelector("#addSpecialMassDate");
    if(date){
     dates.reveal(date);
     active=[...date.closest('.occasion').querySelectorAll('input[type=time]')].find(input=>input.value===target.time)||date;
    }
   }else{
    active=[...section.querySelectorAll('.week-slot')].find(row=>row.dataset.scope===target.scope&&row.dataset.clock===target.time)?.querySelector('.week-chip')||section.querySelector('[data-day='+key+'] [data-add]');
   }
   if(active){
    active.classList.add('slot-focus');
    setTimeout(()=>active.classList.remove('slot-focus'),1800);
    active.scrollIntoView({block:'center',behavior:'instant'});
    active.focus({preventScroll:true});
    if(!target.draft&&active.matches('.week-chip'))active.click();
   }
  }
  form.onsubmit=async e=>{e.preventDefault();const button=root.querySelector('#saveMass');button.disabled=true;
   try{
    const values=Object.fromEntries(new FormData(form)),times={},languages={},exceptions={},exceptionLanguages={},exceptionInfo={},schedules={},entryIds={};
    for(const season of ['winter','summer']){
     const {group}=seasonEditors[season];const seasonalTimes={},seasonalLanguages={};
     for(const day of days){const result=weekly.collect(season,day);seasonalTimes[day]=result.times;entryIds[season+':'+day]=result.entryIds;if(Object.keys(result.languages).length)seasonalLanguages[day]=result.languages}
     const validFrom=values[season+'ValidFrom']||null,validUntil=values[season+'ValidUntil']||null;
     if(validFrom&&validUntil&&validFrom>validUntil){
     showSection(group);
     group.querySelector('.mass-timetable-details').open=true;
     form.elements[season+'ValidUntil'].focus();
     throw Error('Check the '+season+' validity dates.');
    }
     schedules[season]={enabled:group.querySelector('.season-enabled').checked,times:seasonalTimes,languages:seasonalLanguages,source:values[season+'Source'],sourceUpdated:values[season+'Updated']||null,validFrom,validUntil,review:group.querySelector('.season-review').checked};
    }
    const seasonRule=mode.value==='eu-dst'?{mode:'eu-dst'}:mode.value==='last-sunday'?{mode:'last-sunday',summerMonth:Number(values.summerMonth),winterMonth:Number(values.winterMonth)}:{mode:'annual',summerStart:values.summerStart,winterStart:values.winterStart};
    dates.collect(exceptions,exceptionLanguages,exceptionInfo,entryIds);
    const rules=monthly.collect(entryIds);
    if(target?.draft&&slots.changes().some(change=>change.value==='Public')){
     throw Error('Save this research draft privately first. Publish separately after review.');
    }
    if((rules.length||c.monthly?.length)&&!(supportsMonthly??(await call()).supportsMonthly)){
     throw Error('Update the church API before saving monthly rules. No changes were saved.');
    }
    await call(c.id?'/'+c.id:'',c.id?'PATCH':'POST',{...c,monthly:rules,visibilityChanges:slots.changes(),name:values.name,address:values.address,entryIds,lat:values.lat===''?null:Number(values.lat),lon:values.lon===''?null:Number(values.lon),review:!!values.review,checked:new Date().toISOString().slice(0,10),times,languages,exceptions,exceptionLanguages,exceptionInfo,schedules,seasonRule});await list('Changes saved. Public schedules update at 10 pm Malta time.');
   }catch(e){error.textContent=e.message;button.disabled=false}
  };
 }
 if(reviewContext){
  root.textContent='Opening Mass report…';
  await openMassReview(root,call,reviewContext,list,edit,true);
 }else await list();
}
