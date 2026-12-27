import {monthlyLabel} from '../mass/schedule.mjs?v=1.1.405';
import {sourceButton,sourceOf,massSources,nextSource,sourceCounts,lock,totals,toggleSaved,savedVisibility} from './mass-slots.mjs?v=1.1.412';
import {readMassWorkbook} from './mass-workbook.mjs?v=1.1.356';
import {esc} from './shared.mjs?v=1.1.252';

const timesLabel=value=>value===null||value===undefined?'Not recorded':Object.keys(value).length
 ?Object.entries(value).map(([time,codes])=>time+(codes.join(',')==='mt'?'':' ('+codes.join(', ')+')')).join(', '):'No Mass';
const groupLabel=group=>timesLabel(Object.fromEntries(group.times.map(time=>[time,[...(group.languages[time]?.length?group.languages[time]:['mt'])].sort()])));

const weekdays=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
const periodNames=['Winter','Summer','Event'];
const weekdayNames=new Intl.DateTimeFormat('en-GB',{weekday:'long',timeZone:'UTC'});
const dateNames=new Intl.DateTimeFormat('en-GB',{dateStyle:'medium',timeZone:'UTC'});

const maltaDay=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Malta',dateStyle:'short'});
const maltaDateTime=new Intl.DateTimeFormat('en-MT',{timeZone:'Europe/Malta',dateStyle:'medium',timeStyle:'short'});
function modificationDate(value){
 const timestamp=new Date(value||'');
 return Number.isNaN(timestamp.getTime())?null:timestamp;
}
function savedTimeCell(times,group,timestamps){
 return times.map(clock=>{
  const timestamp=modificationDate(timestamps[clock]);
  const label=timesLabel({[clock]:group.languages[clock]?.length?group.languages[clock]:['mt']});
  const date=timestamp?'<time datetime="'+timestamp.toISOString()+'">'+esc(maltaDateTime.format(timestamp))+'</time>':'Unknown';
  return '<div class="mass-slot-modified">'+esc(label)+'<small>Last modified · '+date+'</small></div>';
 }).join('');
}

function savedGroups(church){
 const groups=new Map();
 for(const period of ['winter','summer']){
  const rule=church.schedules?.[period];
  for(const [key,times] of Object.entries(rule?.times||{})){
   groups.set(period+':'+key,{times,languages:rule.languages?.[key]||{},enabled:rule.enabled});
  }
 }
 for(const [date,times] of Object.entries(church.exceptions||{})){
  groups.set('date:'+date,{times,languages:church.exceptionLanguages?.[date]||{},enabled:true});
 }
 for(const rule of church.monthly||[])groups.set('monthly:'+rule.id,rule);
 return groups;
}
function isPublic(church,scope,time){
 return savedVisibility(church,scope,time)==='Public';
}
function visibility(church,scope,group){
 if(!group)return '';
 if(!group.times.length)return scope.startsWith('date:')
  ?church.visibility?.[scope]==='No Mass'?'Public':'Private':'';
 const published=group.times.filter(time=>isPublic(church,scope,time)).length;
 return published===0?'Private':published===group.times.length?'Public':'Mixed visibility';
}

function evidenceMarkup(evidence){
 if(!Array.isArray(evidence)||!evidence.length)return '';
 const rows=evidence.map(({scope,title,href})=>{
  const source=esc(title);
  const link=typeof href==='string'&&/^https:\/\//i.test(href)
   ?`<a href="${esc(href)}" target="_blank" rel="noopener noreferrer">${source}</a>`:source;
  return `<li><strong>${esc(scope)}</strong> · ${link}</li>`;
 }).join('');
 return `<section class="mass-evidence"><h4>Mass sources</h4><ul>${rows}</ul></section>`;
}

function cardMarkup(church,groups,state,inRange,filterModified){
 const slots=new Map();
 let publicCount=0,privateCount=0,count=0;
 const sources=sourceCounts();
 for(const [scope,group] of groups){
  const times=group.times.filter(clock=>!filterModified||inRange(church.lastModified?.[scope]?.[clock]));
  for(const time of group.times){
   sources[sourceOf(church,scope+'|'+time)]++;
   if(isPublic(church,scope,time))publicCount++;
   else privateCount++;
  }
  count+=times.length;
  if(times.length||(!filterModified&&scope.startsWith('date:')))slots.set(scope,{...group,times});
 }
 if(filterModified&&!count)return {html:'',count};
 const sections=[];
 for(const period of ['winter','summer','monthly','date']){
  const keys=period==='monthly'?[...slots.keys()].filter(k=>k.startsWith('monthly:')):period==='date'?[...slots.keys()].filter(k=>k.startsWith('date:')).sort():weekdays.map(day=>period+':'+day).filter(k=>slots.has(k));
  if(!keys.length)continue;
  const title=period==='monthly'?'Monthly Masses':period==='date'?'Special dates':period==='winter'?'Winter':'Summer';
  const disabled=period!=='date'&&period!=='monthly'&&!church.schedules[period].enabled;
  const rows=keys.map(scope=>{
   const group=slots.get(scope),day=scope.split(':')[1];
   const label=period==='monthly'?monthlyLabel(group):period==='date'?dateNames.format(new Date(day)):day;
   const occasion=period==='monthly'?[group.label,group.suspended?'Suspended':group.mode==='add'?'Add':'Replace',group.start+' – '+(group.end||'No end date')].filter(Boolean).join(' · '):period==='date'?church.exceptionInfo?.[day]?.label:'';
   const jump=time=>`data-jump="${esc(scope)}" data-time="${esc(time)}" type="button"`;
   const chips=group.times.map(time=>{
    const value=savedVisibility(church,scope,time);
    const text=timesLabel({[time]:group.languages[time]?.length?group.languages[time]:['mt']});
    const origin=sourceOf(church,scope+'|'+time);
    return `<span class="summary-slot" data-origin="${origin}"  data-visibility="${value}"><button ${jump(time)}>${esc(text)}</button>${sourceButton(origin,scope+' '+time)}${lock(value,(period==='monthly'?label:scope)+' · '+time)}</span>`;
   }).join('');
   return `<div class="slot-line"><button class="slot-day" ${jump(group.times[0]||'')}>${esc(label)}${occasion?'<small>'+esc(occasion)+'</small>':''}</button><div class="slot-items">${chips||'<button '+jump('')+'>No Mass</button>'}</div></div>`;
  });
  sections.push(`<section class="summary-period" data-period="${period}"><h4>${title}${disabled?' · Disabled':''}</h4><div class="slot-counts"></div>${rows.join('')}</section>`);
 }
 const last=state.last===church.id;
 const id=esc(church.id);
 const status=church.publicationPending===true?'Publication pending':church.publicationPending===false?'Publication current':'';
 const reports=church.openReports||0;
 const reasons=state.reasons.get(church.id)||[];
 const html=`<article class="church-summary" data-church="${id}">
  <div class="church-tools">
   <button type="button" class="church-name" aria-expanded="${state.expanded.has(church.id)}" aria-controls="preview-${id}">
    <span aria-hidden="true">▸</span><strong>${esc(church.name)}</strong>
   </button>
   <button type="button" class="schedule-link" aria-label="Edit schedule for ${esc(church.name)}" data-grid-edit="${id}">Edit</button>
  </div>
  <div class="church-flags">
   ${reports?`<button class="report-count" type="button" data-open-reports="${id}">${reports} open report${reports===1?'':'s'}</button>`:''}
   ${status?`<span class="release-state" data-pending="${church.publicationPending}">${status}</span>`:''}
   <div class="slot-counts">${totals(publicCount,privateCount,'',sources)}</div>
   ${last?'<span class="last-church">Last opened</span>':''}
   ${reasons.length?'<span class="review-state">Needs review</span>':''}
  </div>
  <div class="church-preview" id="preview-${id}" ${state.expanded.has(church.id)?'':'hidden'}>
   ${reasons.length?'<p>'+esc(reasons.join(' · '))+'</p>':''}
   ${evidenceMarkup(church.massEvidence)}
   ${sections.join('')||'<p>No Mass times entered.</p>'}
  </div>
 </article>`;
 return {html,count,privateCount,review:reasons.length>0};
}

export function setupMassCuration(panel,call,locality,initialChurches,editChurch,state,openReports,onRefresh){
 const file=panel.querySelector('input[type=file]'),feedback=panel.querySelector('[data-curation-feedback]'),details=panel.querySelector('[data-curation-results]');
 const actions=panel.querySelector('[data-curation-actions]');
 const approval=panel.querySelector('[data-visibility-approval]');
 const visibilitySummary=panel.querySelector('[data-visibility-summary]');
 const modifiedFrom=panel.querySelector('[data-modified-from]');
 const modifiedTo=panel.querySelector('[data-modified-to]');
 const modifiedStatus=panel.querySelector('[data-modified-status]');
 modifiedFrom.value=state.from;
 modifiedTo.value=state.to;
 const preview=panel.querySelector('[data-import-preview]'),review=panel.querySelector('[data-visibility-review]');
 let rows,comparison,publication;
 let churches=initialChurches,visibleIds=new Set(churches.map(church=>church.id));
 const bulk=panel.querySelector('.mass-bulk');
 bulk.querySelector('button').onclick=async()=>{
  if(publication||comparison){alert('Return to the church list before making a bulk change.');return}
  if(panel.dataset.busy)return;
  const selector=bulk.querySelector('[data-bulk-scope]'),scope=selector.value;
  const value=bulk.querySelector('[data-bulk-value]').value;
  const status=bulk.querySelector('p');
  if(!scope){status.textContent='Choose a church or the whole locality.';return}
  const targets=churches.filter(c=>scope==='*'||scope===c.id);
  let count=0;
  for(const church of targets)for(const [key,g] of savedGroups(church)){
   if(value==='Public'&&(g.enabled===false||g.suspended))continue;
   for(const time of g.times){
    const current=massSources.includes(value)?sourceOf(church,key+'|'+time):savedVisibility(church,key,time);
    if(current!==value)count++;
   }
  }
  if(!count){status.textContent='No matching changes.';return}
  const action=value==='Public'?'Publish':'Set';
  const warning=action+' '+count+' Mass times in '+selector.selectedOptions[0].text+(value==='Public'?'':(' to '+value))+'? This includes seasonal, monthly and special times regardless of filters.'+(value==='Public'?' Disabled seasons and suspended rules are excluded.':'');
  if(!confirm(warning))return;
  bulk.disabled=true;panel.dataset.busy='true';
  try{
   const revisions=targets.map(c=>[c.id,c.revision]).sort(([x],[y])=>x<y?-1:x>y?1:0);
   await call('/bulk','POST',{churchId:scope==='*'?null:scope,value,confirm:true,revisions});
   await onRefresh();
  }catch(error){status.textContent=error.message}
  finally{bulk.disabled=false;delete panel.dataset.busy}
 };
 const overall=document.createElement('div');
 overall.className='slot-counts';
 panel.querySelector('.mass-result-count').after(overall);
 function filterCards(){
  const {value,id,period}=state.visibilityFilter||{};
  for(const card of details.querySelectorAll('.church-summary')){
   const match=!id||card.dataset.church===id;
   const selected=match?value:'';
   for(const btn of card.querySelectorAll('.church-flags [data-filter-slot]'))btn.setAttribute('aria-pressed',String(!!id&&!period&&selected===btn.dataset.filterSlot));
   for(const section of card.querySelectorAll('.summary-period')){
    const active=selected&&(!period||period===section.dataset.period)?selected:'';
    const chips=[...section.querySelectorAll('.summary-slot')];
    const pub=chips.filter(el=>el.dataset.visibility==='Public').length;
    const sources=sourceCounts();
    for(const chip of chips)sources[chip.dataset.origin]++;
    section.querySelector('.slot-counts').innerHTML=totals(pub,chips.length-pub,period&&active,sources);
    for(const chip of chips)chip.hidden=!!active&&chip.dataset.visibility!==active&&chip.dataset.origin!==active;
    for(const line of section.querySelectorAll('.slot-line')){
     const first=line.querySelector('.summary-slot:not([hidden]) [data-jump]');
     line.hidden=!!active&&!first;
     if(first)line.querySelector('.slot-day').dataset.time=first.dataset.time;
    }
    section.hidden=!!active&&!section.querySelector('.slot-line:not([hidden])')&&!period;
   }
   card.hidden=!!value&&!id&&!card.querySelector('.summary-slot:not([hidden])');
   if(selected&&!card.hidden){
    state.expanded.add(card.dataset.church);
    card.querySelector('.church-preview').hidden=false;
    card.querySelector('.church-name').setAttribute('aria-expanded','true');
   }
  }
  const shown=details.querySelectorAll('.church-summary:not([hidden])').length;
  panel.querySelector('.mass-result-count').textContent=shown?shown+' of '+churches.length+' churches':churches.length?'No churches match these filters.':'No churches added yet.';
  for(const btn of overall.querySelectorAll('button'))btn.setAttribute('aria-pressed',String(!id&&btn.dataset.filterSlot===value));
 }
 function filterClick(e){
  const btn=e.target.closest('[data-filter-slot]');
  if(!btn)return;
  const next={value:btn.dataset.filterSlot,id:btn.closest('article')?.dataset.church,period:btn.closest('.summary-period')?.dataset.period};
  state.visibilityFilter=JSON.stringify(next)===JSON.stringify(state.visibilityFilter)?null:next;
  filterCards();
 }
 overall.onclick=filterClick;
 details.onclick=filterClick;
 function updateVisibilitySummary(){
  let publicCount=0,privateCount=0;
  const sources=sourceCounts();
  for(const church of churches){
   for(const [scope,group] of savedGroups(church)){
    for(const time of group.times){
     sources[sourceOf(church,scope+'|'+time)]++;
     if(isPublic(church,scope,time))publicCount++;
     else privateCount++;
    }
   }
  }
  overall.closest('.church-totals').hidden=!!(publication||comparison);
  overall.innerHTML=totals(publicCount,privateCount,'',sources);
  visibilitySummary.textContent=publicCount+' Public · '+privateCount+' Private in saved schedules';
 }
 function clearApproval(){
  approval.replaceChildren();
  approval.hidden=true;
 }
 function perform(button,action){
  button.onclick=async()=>{
   if(panel.dataset.busy)return;
   panel.dataset.busy='true';
   button.disabled=true;
   file.disabled=true;
   feedback.textContent='Working…';
   try{await action()}catch(error){feedback.textContent=error.message}
   finally{delete panel.dataset.busy;button.disabled=false;file.disabled=false;}
  };
 }
 function renderGrid(){
  updateVisibilitySummary();
  const from=modifiedFrom.value,to=modifiedTo.value;
  modifiedFrom.disabled=modifiedTo.disabled=!!publication;
  const filterModified=!publication&&!!(from||to);
  const invalidRange=filterModified&&!!(from&&to&&from>to);
  let matchingTimes=0;
  function inRange(value){
   if(invalidRange)return false;
   const timestamp=modificationDate(value);
   if(!timestamp)return false;
   const date=maltaDay.format(timestamp);
   return (!from||date>=from)&&(!to||date<=to);
  }
  state.from=from;state.to=to;
  panel.querySelector('.advanced-search').toggleAttribute('data-date-filter',!!filterModified);
  panel.querySelector('.mass-result-count').hidden=!!(comparison||publication);
  const cards=!comparison&&!publication;
  panel.querySelector('[data-stop-comparison]').hidden=!comparison||!!publication;
  if(cards){
   details.innerHTML=churches.filter(c=>visibleIds.has(c.id)).map(c=>{
    const card=cardMarkup(c,savedGroups(c),state,inRange,filterModified);
    matchingTimes+=card.count;
    return card;
   }).filter(card=>card.html).sort((a,b)=>state.order==='private'?b.privateCount-a.privateCount:
    state.order==='review'?Number(b.review)-Number(a.review):0).map(card=>card.html).join('');
   filterCards();
   for(const card of details.querySelectorAll('.church-summary')){
    const church=churches.find(c=>c.id===card.dataset.church);
    for(const button of card.querySelectorAll('[data-jump]')){
     button.onclick=()=>editChurch(church,{scope:button.dataset.jump,time:button.dataset.time});
    }
    for(const button of card.querySelectorAll('.slot-lock,.slot-source')){
     button.onclick=async()=>{
      if(panel.dataset.busy)return;
      const chip=button.closest('.summary-slot');
      const {jump:scope,time}=chip.querySelector('[data-jump]').dataset;
      panel.dataset.busy='true';button.disabled=true;
      try{
       const source=button.matches('.slot-source');
       if(source){
        const value=nextSource(chip.dataset.origin);
        if(!confirm('Set '+church.name+' · '+scope+' · '+time+' to '+value+'? Visibility stays unchanged.'))return;
        await call('/'+encodeURIComponent(church.id),'PATCH',{sourceOnly:true,revision:church.revision,sourceChanges:[{key:scope+'|'+time,value}]});
       }else if(!await toggleSaved(call,church,scope,time,chip.dataset.visibility))return;
       const y=card.getBoundingClientRect().top;
       churches=(await call()).churches.sort((a,b)=>a.name.localeCompare(b.name));

       renderGrid();
       const restored=[...details.querySelectorAll('article')].find(el=>el.dataset.church===church.id);
       if(restored&&!restored.hidden)window.scrollBy(0,restored.getBoundingClientRect().top-y);
       feedback.textContent=source?'Source saved.':'Visibility saved. Public schedules update at 10 pm Malta time.';
      }catch(error){alert(error.message)}
      finally{delete panel.dataset.busy;button.disabled=false}
     };
    }
   }
   for(const button of details.querySelectorAll('.church-name')){
    button.onclick=()=>{
     const card=button.closest('article'),id=card.dataset.church;
     const expand=!state.expanded.has(id);
     if(expand)state.expanded.add(id);else state.expanded.delete(id);
     button.setAttribute('aria-expanded',String(expand));
     card.querySelector('.church-preview').hidden=!expand;
    };
   }
   for(const button of details.querySelectorAll('[data-open-reports]'))button.onclick=()=>openReports(button.dataset.openReports);
  }else{
   const compared=new Map(comparison?.map(row=>[row.id+'|'+row.scope,row])||[]);
   const published=new Map(publication?.churches.map(church=>[church.id,church])||[]);
   const headings=publication?['Public now','After approval']:['Current','Modified'];
   const header='<thead><tr><th rowspan="2" scope="col">Day or date</th>'+periodNames.map(period=>'<th scope="colgroup" colspan="2">'+period+'</th>').join('')+'<th rowspan="2" scope="col">Review</th></tr><tr>'+
    periodNames.map(()=>headings.map(label=>'<th scope="col">'+label+'</th>').join('')).join('')+'</tr></thead>';
   const grid=churches.filter(church=>publication||visibleIds.has(church.id)).map(church=>{
    const saved=savedGroups(church),record=published.get(church.id);
    const before=new Map(record?.current.map(group=>[group.scope,group])||[]);
    const after=new Map(record?.proposed.map(group=>[group.scope,group])||[]);
    const dates=new Set([...saved.keys(),...after.keys()].filter(key=>key.startsWith('date:')).map(key=>key.slice(5)));
    for(const row of comparison||[])if(row.id===church.id&&row.scope?.startsWith('date:'))dates.add(row.scope.slice(5));
    const renderRow=(label,scopes)=>{
     const notes=[];
     let rowMatches=0;
     const cells=scopes.map((scope,index)=>{
      if(!scope)return '<td></td><td></td>';
      const period=periodNames[index],draft=compared.get(church.id+'|'+scope),group=saved.get(scope);
      const current=publication?before.get(scope):group;
      const proposed=after.get(scope);
      const visibleGroup=(value)=>value&&(value.times.length||scope.startsWith('date:'));
      const timestamps=church.lastModified?.[scope]||{};
      const clocks=(current?.times||[]).filter(clock=>!filterModified||inRange(timestamps[clock]));
      rowMatches+=clocks.length;
      const source=current&&(!publication||visibleGroup(current))?groupLabel(current):'';
      if(filterModified&&!clocks.length)return '<td></td><td></td>';
      const sourceCell=!publication&&clocks.length?savedTimeCell(clocks,current,timestamps):esc(source||'—');
      const detail=publication?(visibleGroup(proposed)?groupLabel(proposed):''):
       draft&&draft.status!=='Unchanged'?(draft.target===undefined?draft.excel:timesLabel(draft.target)):'';
      const status=visibility(church,scope,group);
      if(status)notes.push(period+' '+status);
      if(draft?.status==='Conflict')notes.push(period+' conflict. '+draft.message);
      else if(draft&&draft.status!=='Unchanged')notes.push(period+' '+draft.status);
      else if(publication&&visibleGroup(proposed)&&!draft)notes.push(period+' missing from workbook');
      const changed=publication?source!==detail:draft?.status==='Update'||draft?.status==='Conflict'||draft?.status==='Reference differs';
      return '<td>'+sourceCell+'</td><td'+(changed?' class="mass-grid-changed"':'')+'>'+esc(detail||'—')+'</td>';
     }).join('');
     if(filterModified&&!rowMatches)return '';
     matchingTimes+=rowMatches;
     return '<tr><th scope="row">'+esc(label)+'</th>'+cells+'<td>'+esc(notes.join(' · '))+'</td></tr>';
    };
    const rowsHtml=weekdays.map((day,index)=>renderRow(weekdayNames.format(new Date(Date.UTC(2026,0,5+index))),['winter:'+day,'summer:'+day,null])).join('')+
     (church.monthly||[]).map(rule=>renderRow(monthlyLabel(rule)+' · '+(rule.label||rule.mode),[null,null,'monthly:'+rule.id])).join('')+
     [...dates].sort().map(date=>{
      const day=new Date(date+'T12:00Z');
      return renderRow(Number.isNaN(day.getTime())?date:dateNames.format(day),[null,null,'date:'+date]);
     }).join('');
    if(!rowsHtml)return '';
    return '<tbody><tr class="mass-grid-church"><th colspan="8" scope="rowgroup"><div><strong>'+esc(church.name)+'</strong><button type="button" class="mass-secondary" data-grid-edit="'+esc(church.id)+'">Edit schedule</button></div></th></tr>'+rowsHtml+'</tbody>';
   }).join('');
   const conflicts=comparison?.filter(row=>row.status==='Conflict')||[];
   details.innerHTML=(grid?'<div class="mass-grid-scroll" tabindex="0" role="region" aria-label="Locality timetable"><table class="mass-review-grid"><colgroup span="1"></colgroup><colgroup span="2"></colgroup><colgroup span="2"></colgroup><colgroup span="2"></colgroup><colgroup span="1"></colgroup>'+header+grid+'</table></div>':'')+
    (conflicts.length?'<ul>'+conflicts.map(row=>'<li>'+esc((row.church||'Unknown church')+' · '+(row.scope||'Unknown schedule')+' · '+row.message)+'</li>').join('')+'</ul>':'');
  }
  modifiedStatus.textContent=publication?'The publication preview includes the whole locality.':invalidRange?'The end date must be on or after the start date.':filterModified?matchingTimes+' Mass '+(matchingTimes===1?'time':'times')+' last modified in this date range.':'';
  for(const button of details.querySelectorAll('[data-grid-edit]')){
   button.onclick=()=>editChurch(churches.find(church=>church.id===button.dataset.gridEdit));
  }
 }
 panel.querySelector('[data-stop-comparison]').onclick=()=>{
  if(panel.dataset.busy)return;
  file.value='';file.onchange();
 };
 modifiedFrom.onchange=modifiedTo.onchange=renderGrid;
 file.onchange=()=>{preview.disabled=!file.files.length;clearApproval();rows=null;comparison=null;publication=null;actions.replaceChildren();feedback.textContent='';renderGrid();};
 perform(preview,async()=>{
  clearApproval();
  actions.replaceChildren();
  if(!file.files[0])throw Error('Choose an Excel workbook first.');
  rows=await readMassWorkbook(file.files[0]);
  const data=await call('/import-preview','POST',{rows});
  comparison=data.comparison;
  publication=null;
  renderGrid();
  const conflicts=comparison.filter(row=>row.status==='Conflict').length;
  const updates=comparison.filter(row=>row.status==='Update').length;
  feedback.textContent=conflicts?conflicts+' conflicts to resolve.':updates?updates+' schedules to update.':'No updates needed.';
  if(conflicts||!updates)return;
  const button=document.createElement('button');
  button.type='button';button.textContent='Apply Private corrections';actions.append(button);
  perform(button,async()=>{
   await call('/import-apply','POST',{rows,token:data.token});
   const [refreshed,snapshot]=await Promise.all([call('/import-preview','POST',{rows}),call()]);
   comparison=refreshed.comparison;
   churches=snapshot.churches.sort((a,b)=>a.name.localeCompare(b.name));

   renderGrid();
   actions.replaceChildren();
   feedback.textContent='Corrections saved. Review publication before making the locality Public.';
  });
 });
 perform(review,async()=>{
  clearApproval();
  actions.replaceChildren();
  if(file.files[0]&&!rows)throw Error('Compare the selected workbook first.');
  if(rows)comparison=(await call('/import-preview','POST',{rows})).comparison;
  const data=await call('/visibility');
  publication=data;
  renderGrid();
  const back=document.createElement('button');
  back.type='button';back.className='mass-secondary';back.textContent=rows?'Back to workbook view':'Back to churches';
  back.onclick=()=>{publication=null;clearApproval();actions.replaceChildren();feedback.textContent='';renderGrid();review.focus()};
  actions.append(back);
  const needsReview=comparison?.some(row=>['Update','Conflict'].includes(row.status));
  let newlyPublic=0,affectedChurches=0;
  let newCancellations=0;
  for(const church of data.churches){
   const current=new Map(church.current.map(group=>[group.scope,new Set(group.times)]));
   let count=0,cancellations=0;
   for(const group of church.proposed){
    const previous=current.get(group.scope);
    count+=group.times.filter(time=>!previous?.has(time)).length;
    if(group.kind==='exception'&&!group.times.length&&!previous)cancellations++;
   }
   newlyPublic+=count;
   newCancellations+=cancellations;
   if(count||cancellations)affectedChurches++;
  }
  const summary=newlyPublic+' Mass '+(newlyPublic===1?'time':'times')+' would become public across '+affectedChurches+' '+(affectedChurches===1?'church':'churches')+'.';
  feedback.textContent=needsReview?'Resolve or apply the workbook changes before setting visibility.':
   !affectedChurches?'There are no new times or cancellations to make public.':
   summary+(newCancellations?' Also includes '+newCancellations+' additional date cancellations.':'');
  if(needsReview||!affectedChurches)return;
  const box=document.createElement('label');
  const checkbox=document.createElement('input');
  checkbox.type='checkbox';
  box.className='mass-checkbox-label';
  box.append(checkbox,rows?' I reviewed all proposed timetable changes, including entries missing from Excel.':' I reviewed all proposed timetable changes for '+locality+'.');
  const button=document.createElement('button');
  button.type='button';button.disabled=true;button.className='mass-make-public';button.textContent='Make public';
  checkbox.onchange=()=>{button.disabled=!checkbox.checked};
  approval.append(box,button);
  approval.hidden=false;
  perform(button,async()=>{
   if(!checkbox.checked)return;
   await call('/visibility','POST',{token:data.token});
   clearApproval();
   actions.replaceChildren();
   churches=(await call()).churches.sort((a,b)=>a.name.localeCompare(b.name));

   publication=null;
   renderGrid();
   feedback.textContent=source?'Source saved.':'Visibility saved. The next publication will update the app.';
  });
 });
 return ids=>{visibleIds=new Set(ids);renderGrid()};
}
