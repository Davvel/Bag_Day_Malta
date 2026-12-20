import {weeklyEditor} from './mass-week.mjs?v=1.1.401';
import {portalVersion} from './staff-version.mjs?v=1.1.362';
import {setupMassCuration} from './mass-curation.mjs?v=1.1.401';
import {openMassReview} from './mass-report-review.mjs?v=1.1.399';
import {esc,request} from './shared.mjs?v=1.1.252';
import {MASS_LANGUAGES,languageLabel,repeatDate,easterOffset} from '../mass/schedule.mjs?v=1.1.396';
const days=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
const safeLink=url=>/^https?:\/\//i.test(url||'')?url:'';
const hasProvisionalDate=church=>Object.keys(church.exceptions||{}).some(date=>church.exceptionInfo?.[date]?.provisional);
const reportDate=new Intl.DateTimeFormat('en-MT',{dateStyle:'medium',timeStyle:'short',timeZone:'Europe/Malta'});
const reportStatuses=['Open','Corrected','Checked\u2014already correct'];
const scheduleLabel=entry=>entry?[entry.kind==='exception'?'Date override':entry.kind,entry.weekday||entry.date,entry.time].filter(Boolean).join(' \u00b7 '):'Schedule entry unavailable';
export async function massDesk(root,page,token,back,reviewContext){
 const api='/noticeboard/'+page.page_id+'/mass';
 const call=(suffix='',method='GET',body)=>request(api+suffix,{method,token,body});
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
    results.innerHTML=items.length?'<ul class="mass-church-list">'+items.map(item=>'<li><div><strong>'+esc(item.snapshot.church)+'</strong><small>Reported: '+esc(scheduleLabel(item.snapshot)+' \u00b7 '+item.occurrence_date)+'</small><small>Current: '+esc(scheduleLabel(item.current))+'</small><small>'+esc([item.status,reportDate.format(new Date(item.reported_at)),item.reporter_name,item.reporter_email].filter(Boolean).join(' \u00b7 '))+'</small></div><button type="button" class="mass-secondary">Review Mass time</button></li>').join('')+'</ul>':'<p>No reports with this status.</p>';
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
  const pending=(data.research||[]).filter(r=>r.status==='pending');
  const pendingIds=new Set(pending.map(r=>r.churchId).filter(Boolean));
  const churches=data.churches.map(church=>({church,reasons:reviewReasons(church,pendingIds)}))
   .sort((a,b)=>a.church.name.localeCompare(b.church.name));
  const locality=esc(page.locality_name);
  cards.reasons=new Map(churches.map(({church,reasons})=>[church.id,reasons]));
  cards.names=new Map(churches.map(({church})=>[church.id,church.name]));
  const totalReports=churches.reduce((sum,{church})=>sum+(church.openReports||0),0);
  root.innerHTML=`
   <header class="mass-heading church-overview">
    <button type="button" class="mass-secondary" data-back>← Church menu</button>
    <h1>${locality} · Mass times${portalVersion('church')}</h1>
   </header>
   <div class="release-note"><p id="massPublicationStatus" role="status"></p><small>Public times update at 10 pm Malta time.</small></div>
   <nav class="mass-review-tabs" aria-label="Mass editor views">
    <button type="button" class="mass-secondary" data-review-tab aria-pressed="true" aria-controls="massScheduleView">Churches</button>
    <button type="button" class="mass-secondary" data-reports-tab aria-pressed="false" aria-controls="massReportsView">Reporting ${totalReports?'<span class="report-total">'+totalReports+'</span>':''}</button>
   </nav>
   <section id="massScheduleView" aria-label="Church schedules" data-mass-curation>
    <div class="church-controls">
     <details class="advanced-search">
      <summary>Search &amp; filters</summary>
      <form class="mass-filters" role="search">
       <label>Find a church<input type="search" id="massChurchSearch" placeholder="Search by name"></label>
       <label class="mass-review-filter"><input type="checkbox" id="review"> Needs review (${churches.filter(row=>row.reasons.length).length})</label>
      </form>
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
    <p role="status" data-curation-feedback></p><div class="mass-grid-tools" data-curation-actions></div>
    <button type="button" class="mass-secondary" data-stop-comparison hidden>Back to churches</button>
    <p class="mass-result-count" role="status"></p>
    <div data-curation-results></div>
    <div class="mass-visibility-approval" data-visibility-approval hidden></div>
   </section>
   <div id="massReportsView" hidden>
    <section class="mass-publication" data-reporting-settings hidden aria-label="Locality Mass reporting"></section>
    <section class="mass-local-reports" aria-labelledby="massLocalReportsHeading">
     <div class="mass-section-heading"><h2 id="massLocalReportsHeading">Mass time reports</h2><label>Status <select></select></label></div>
     <div><strong data-church-label></strong> <button class="mass-secondary" data-report-church hidden>Show all churches</button></div><p role="status" class="mass-report-feedback"></p><div data-report-results aria-live="polite"></div><div class="mass-report-pages" data-report-pages></div>
    </section>
   </div>
   <details id="massResearch"><summary>Research awaiting review (${pending.length})</summary><p>Add verified times to the church schedule. Use specific dates for monthly services.</p><div></div></details>`;
  root.querySelector('[data-back]').onclick=()=>{root.classList.remove('mass-desk');back()};
  const timetable=root.querySelector('[data-mass-curation]');
  const reporting=root.querySelector('#massReportsView');
  const timetableTab=root.querySelector('[data-review-tab]');
  const reportingTab=root.querySelector('[data-reports-tab]');
  function switchView(showReporting){
   timetable.hidden=showReporting;
   reporting.hidden=!showReporting;
   root.querySelector('#massResearch').hidden=showReporting;
   if(showReporting)void loadReports();
   timetableTab.setAttribute('aria-pressed',String(!showReporting));
   reportingTab.setAttribute('aria-pressed',String(showReporting));
  }
  timetableTab.onclick=()=>switchView(false);
  reportingTab.onclick=()=>{reportChurch='';reportOffset=0;switchView(true)};
  const loadReports=showReports(root.querySelector('.mass-local-reports'));
  const advanced=timetable.querySelector('.advanced-search');
  advanced.open=cards.filters;
  advanced.ontoggle=()=>{if(advanced.isConnected)cards.filters=advanced.open};
  const openReports=id=>{
   reportChurch=id;reportStatus='Open';reportOffset=0;switchView(true);
   reportingTab.scrollIntoView({block:'start'});
  };
  const drawGrid=setupMassCuration(timetable,call,page.locality_name,churches.map(row=>row.church),edit,cards,openReports);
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
  filter.checked=onlyReview;
  input.value=search;
  filter.onchange=()=>{onlyReview=filter.checked;draw()};
  input.oninput=()=>{search=input.value;draw()};
  draw();
  status.textContent=message;
  restore();
  const settings=root.querySelector('[data-reporting-settings]');
  void call('/reporting-settings').then(reporting=>{
   if(!settings.isConnected||!reporting.canManage)return;
   settings.hidden=false;
   settings.innerHTML='<form><h2>Mass reporting for '+locality+'</h2>'+(reporting.email?'<p>Reports for all churches in this locality go to <strong>'+esc(reporting.email)+'</strong>.</p>':'<p>Set a reporting contact in Bag Day Admin before enabling reports.</p>')+'<label><input name="enabled" type="checkbox" role="switch"> Allow reports of incorrect Mass times</label><div class="mass-report-save"><button type="submit">Save reporting setting</button><p role="status" aria-atomic="true"></p></div><p data-reporting-timing hidden></p></form>';
   const form=settings.querySelector('form'),enabled=form.elements.enabled,feedback=form.querySelector('[role=status]');
   const timing=form.querySelector("[data-reporting-timing]");
   enabled.checked=reporting.enabled;
   enabled.onchange=()=>{feedback.textContent="";timing.hidden=true};
   form.onsubmit=async event=>{
    event.preventDefault();
    const button=event.submitter;
    enabled.disabled=button.disabled=true;
    feedback.dataset.state="saving";
    feedback.textContent="Saving\u2026";
    timing.hidden=true;
    try{
     await call('/reporting-settings','PATCH',{enabled:enabled.checked});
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
  const research=root.querySelector('#massResearch div');
  for(const finding of pending){
   const section=document.createElement('section');section.className='mass-research-finding';
   const p=document.createElement('p');p.textContent=[finding.name||finding.church,finding.day||finding.date,finding.time||(finding.times||[]).join(', '),finding.language,finding.condition,finding.notes].filter(Boolean).join(' — ');section.append(p);
   const url=safeLink(finding.url||finding.source);if(url){const a=document.createElement('a');a.textContent='View source';a.href=url;a.target='_blank';a.rel='noopener noreferrer';section.append(a)}
   const c=data.churches.find(c=>c.id===finding.churchId);
   if(c){const b=document.createElement('button');b.textContent='Edit church';b.onclick=()=>edit(c);section.append(b)}
   const done=document.createElement('button');done.textContent='Mark reviewed';done.onclick=async()=>{done.disabled=true;try{await call('/research','POST',{findingId:finding.findingId,status:'reviewed'});await list()}catch(e){status.textContent=e.message;done.disabled=false}};section.append(done);research.append(section);
  }
 }
 function edit(c){
  remember(c);
  window.scrollTo({top:0,behavior:'instant'});
  const field=(title,key,value,type='text')=>'<label>'+title+'<input name="'+key+'" type="'+type+'" '+(type==='number'?'step="any"':'')+' value="'+esc(String(value??''))+'"></label>';
  root.innerHTML='<h1>'+esc(c.name||'Add church')+portalVersion('church')+'</h1><form class="mass-edit-form">'+field('Church name','name',c.name)+field('Address','address',c.address)+field('Latitude','lat',c.lat,'number')+field('Longitude','lon',c.lon,'number')+'<p>Leave language unrecorded when it is not known. Set it for each Mass separately.</p><fieldset><legend>Special dates</legend><p>A date override replaces every regular Mass for that day. A date with no times means no Masses. Languages on special dates are set separately.</p><div id="specialMassDates"></div><button id="addSpecialMassDate" type="button">Add special date</button></fieldset>'+'<label><input name="review" type="checkbox" '+(c.review?'checked':'')+'> Needs review</label><p role="alert"></p><button id="saveMass" type="submit">Save changes</button> <button type="button" id="cancelMass">Cancel</button> '+(c.id?'<button type="button" id="deleteMass">Delete church</button>':'')+'</form>';
  const form=root.querySelector('form'),error=form.querySelector('[role=alert]');form.elements.name.required=true;
  const heading=root.querySelector('h1');
  heading.className='mass-editor-title';
  const editorHeader=document.createElement('header');
  editorHeader.className='mass-edit-header';
  editorHeader.innerHTML='<button type="button" class="mass-secondary" id="massBack">← Timetable</button><p class="mass-locality">'+esc(page.locality_name)+'</p>';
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
  function addTime(container,time='',codes=['mt'],entryId='',showEdit=false){
   const row=document.createElement('div');row.className='mass-time-row';row.dataset.entryId=entryId;
   const input=document.createElement('input');input.type='time';input.step='60';input.value=time;input.required=true;input.setAttribute('aria-label','Mass start time');
   const language=document.createElement('select');language.setAttribute('aria-label','Mass language');language.add(new Option('Not recorded',''));
   for(const [code,label] of Object.entries(MASS_LANGUAGES).sort((a,b)=>a[1].localeCompare(b[1])))language.add(new Option(label,code));
   const options=[...new Set(['de,en',codes.slice().sort().join(',')])].filter(v=>v.includes(','));
   for(const value of options)language.add(new Option(languageLabel(value.split(',')),value));language.value=codes.slice().sort().join(',');
   const remove=document.createElement('button');remove.type='button';remove.className='mass-secondary';remove.textContent='Remove';remove.onclick=()=>row.remove();
   row.append(input,language);
   if(showEdit){
    const actions=document.createElement('div');actions.className='mass-time-actions';
    const editTime=document.createElement('button');editTime.type='button';editTime.textContent='Edit';editTime.onclick=()=>input.focus();
    actions.append(editTime,remove);row.append(actions);
   }else row.append(remove);
   container.append(row);
  }
  function addDay(parent,title,times,langs,ids,showEdit=false){
   const group=document.createElement('section');group.className='mass-day-group';const heading=document.createElement('h3');heading.textContent=title;
   const rows=document.createElement('div');rows.className='mass-time-rows';group.append(heading,rows);
   if(showEdit)rows.insertAdjacentHTML('beforebegin','<div class="mass-time-labels" aria-hidden="true"><span>Time</span><span>Language</span></div>');
   else rows.insertAdjacentHTML('afterbegin','<p class="mass-day-empty">No Mass scheduled</p>');
   const add=document.createElement('button');add.type='button';add.className='mass-secondary mass-add-time';add.textContent='+ Add Mass';add.onclick=()=>{addTime(rows,'',['mt'],'',showEdit);rows.lastElementChild.querySelector('input').focus();};group.append(add);parent.append(group);
   for(const time of times||[])addTime(rows,time,langs?.[time]||[],ids?.[time]||'',showEdit);return rows;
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
   if(section){showSection(section);const collapsed=event.target.closest('details:not([open])');if(collapsed)collapsed.open=true;}
  },true);
  for(const button of [root.querySelector('#massBack'),root.querySelector('#cancelMass')]){
   button.onclick=async()=>{if(!allowExit())return;try{await list()}catch(e){error.textContent=e.message}};
  }
  function addDate(date='',times=[],langs={},info={}){
   const group=document.createElement('section');group.className='mass-special-date';
   group.innerHTML='<label>Date<input class="mass-override-date" type="date" required value="'+esc(date)+'"></label><label>Occasion<input class="mass-occasion" value="'+esc(info.label||'')+'" placeholder="Christmas Day"></label><label>Source URL (optional)<input class="mass-date-source" type="url" value="'+esc(info.source||'')+'"></label><p>No times below means no Masses on this date.</p>';
   const dateInput=group.querySelector('.mass-override-date');
   const label=document.createElement('label');
   label.textContent='Repeat';
   const repeat=document.createElement('select');
   repeat.className='mass-repeat';
   repeat.add(new Option('This date only',''));
   repeat.add(new Option('Every year on this date','annual'));
   repeat.add(new Option('Every year relative to Easter','easter'));
   repeat.value=info.repeat||'';
   const preview=document.createElement('p');
   preview.setAttribute('aria-live','polite');
   label.append(repeat);
   dateInput.parentElement.after(label,preview);
   function updatePreview(){
    const source=dateInput.value;
    preview.hidden=!source||!repeat.value;
    if(preview.hidden)return;
    const year=Number(source.slice(0,4));
    const dates=[];
    for(let y=year+1;y<=Math.min(year+16,9999)&&dates.length<2;y++){
     const next=repeatDate(source,repeat.value,y);
     if(next)dates.push(new Date(next).toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}));
    }
    const offset=easterOffset(source);
    const anchor=offset===0?'Easter Sunday':Math.abs(offset)+' day'+(Math.abs(offset)===1?'':'s')+(offset<0?' before':' after')+' Easter Sunday';
    preview.textContent=(repeat.value==='easter'?anchor+'. ':'')+'Next dates: '+dates.join(' and ')+'. A separate entry for a specific date takes priority.';
   }
   dateInput.addEventListener('input',updatePreview);
   repeat.addEventListener('change',updatePreview);
   updatePreview();
   const updated=document.createElement('label');updated.textContent='Source last updated (leave blank if unknown)';const updatedInput=document.createElement('input');updatedInput.type='date';updatedInput.className='mass-date-updated';updatedInput.value=info.sourceUpdated||'';updated.append(updatedInput);group.append(updated);
   const review=document.createElement('label');
   const reviewInput=document.createElement('input');
   reviewInput.type='checkbox';
   reviewInput.className='mass-date-review';
   reviewInput.checked=!!info.provisional;
   review.className='mass-checkbox-label';
   review.append(reviewInput,' Needs review');
   group.append(review);
   addDay(group,'Masses on this date',times,langs,c.entryIds?.['date:'+date],true);
   const remove=document.createElement('button');remove.type='button';remove.textContent='Remove date override';remove.onclick=()=>group.remove();group.append(remove);root.querySelector('#specialMassDates').append(group);
  }
  for(const [date,times] of Object.entries(c.exceptions||{}).sort())addDate(date,times,c.exceptionLanguages?.[date],c.exceptionInfo?.[date]);
  root.querySelector('#addSpecialMassDate').onclick=()=>addDate();
  if(c.id)root.querySelector('#deleteMass').onclick=async()=>{if(allowExit()&&confirm('Delete '+c.name+' and its Mass times?'))try{await call('/'+c.id,'DELETE',{revision:c.revision});await list()}catch(e){error.textContent=e.message}};
  form.elements.review.closest('label').classList.add('mass-checkbox-label');
  const collect=container=>{
   const times=[],languages={},entryIds={};for(const row of container.querySelectorAll('.mass-time-row')){
    const time=row.querySelector('input').value;if(!time)throw Error('Enter every Mass start time.');if(times.includes(time))throw Error('A Mass time appears twice on the same day.');times.push(time);entryIds[time]=row.dataset.entryId||null;
    const value=row.querySelector('select').value;if(value)languages[time]=value.split(',');
   }return {times:times.sort(),languages,entryIds};
  };
  const notice=document.createElement('span');
  notice.className='week-status';notice.setAttribute('role','status');
  actions.prepend(notice);
  const weekly=weeklyEditor(form,c,seasonEditors,showSection,markChanges);
  const snapshot=()=>JSON.stringify([...form.querySelectorAll('input,select,textarea')].map(el=>[el.name,el.type==='checkbox'?el.checked:el.value]));
  const initial=snapshot();
  const dirty=()=>weekly.dirty()||snapshot()!==initial;
  function markChanges(){
   const pending=dirty();
   notice.textContent=pending?'Unsaved changes':'';
   form.classList.toggle('has-edits',pending);
  }
  const allowExit=()=>!dirty()||confirm('Discard unsaved changes to this church?');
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
    for(const group of root.querySelectorAll('.mass-special-date')){
     const date=group.querySelector('.mass-override-date').value;if(!date||Object.hasOwn(exceptions,date))throw Error('Choose a different valid date for each override.');
     const result=collect(group);exceptions[date]=result.times;entryIds['date:'+date]=result.entryIds;exceptionLanguages[date]=result.languages;exceptionInfo[date]={repeat:group.querySelector('.mass-repeat').value,label:group.querySelector('.mass-occasion').value,source:group.querySelector('.mass-date-source').value,sourceUpdated:group.querySelector('.mass-date-updated').value||null,provisional:group.querySelector('.mass-date-review').checked};
    }
    await call(c.id?'/'+c.id:'',c.id?'PATCH':'POST',{...c,name:values.name,address:values.address,entryIds,lat:values.lat===''?null:Number(values.lat),lon:values.lon===''?null:Number(values.lon),review:!!values.review,checked:new Date().toISOString().slice(0,10),times,languages,exceptions,exceptionLanguages,exceptionInfo,schedules,seasonRule});await list('Changes saved. Check visibility under Administration before publishing.');
   }catch(e){error.textContent=e.message;button.disabled=false}
  };
 }
 if(reviewContext){
  root.textContent='Opening Mass report…';
  await openMassReview(root,call,reviewContext,list,edit,true);
 }else await list();
}
