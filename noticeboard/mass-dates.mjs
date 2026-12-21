import {MASS_LANGUAGES,languageLabel,repeatDate,easterOffset,selectedMassSchedule} from '../mass/schedule.mjs?v=1.1.405';
import {esc} from './shared.mjs?v=1.1.252';

const dateLabel=date=>new Date(date+'T12:00Z').toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
const languages=Object.entries(MASS_LANGUAGES).sort((a,b)=>a[1].localeCompare(b[1]));
function nextDates(date,repeat,today,limit){
 if(!date||!repeat)return [];
 const start=Math.max(+date.slice(0,4)+1,+today.slice(0,4)-1);
 const result=[];
 for(let year=start;year<=Math.min(start+8*limit,9999)&&result.length<limit;year++){
  const next=repeatDate(date,repeat,year);
  if(next&&next>=today)result.push(next);
 }
 return result;
}

export function specialDateEditor(form,church){
 const root=form.querySelector('#specialMassDates');
 const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Malta'}).format(new Date());
 root.innerHTML=`<h3>Upcoming</h3><div class="date-upcoming"></div>
  <p class="date-empty">No upcoming special dates.</p>
  <details class="date-history"><summary>Past dates</summary><div></div></details>`;
 const upcoming=root.querySelector('.date-upcoming'),history=root.querySelector('.date-history');
 const past=history.querySelector('div');
 const cards=[];
 const add=form.querySelector('#addSpecialMassDate');
 root.before(add);
 function refresh(){
  const schedule={exceptions:{},exceptionInfo:{}};
  for(const card of cards){
   const date=card.date.value;
   if(date){schedule.exceptions[date]=[];schedule.exceptionInfo[date]={repeat:card.repeat.value}}
  }
  for(const card of cards){
   const {date,repeat,summary,preview,cancelled,rows,group}=card;
   const source=date.value;
   const next=nextDates(source,repeat.value,today,2);
   const duplicate=source&&cards.some(other=>other!==card&&other.date.value===source);
   date.setCustomValidity(duplicate?'This date already has an entry. Edit that entry instead.':'');
   const clocks=[...rows.querySelectorAll('input')];
   const times=clocks.map(input=>input.value).filter(Boolean).sort();
   for(const clock of clocks)clock.setCustomValidity(clock.value&&times.indexOf(clock.value)!==times.lastIndexOf(clock.value)?'This time is already listed.':'');
   cancelled.setCustomValidity(!cancelled.checked&&!clocks.length?'Add a Mass or select No Mass on this date.':'');
   rows.closest('fieldset').disabled=cancelled.checked;
   rows.closest('fieldset').hidden=cancelled.checked;
   const error=group.querySelector('.date-error');
   error.textContent=date.validationMessage&&duplicate?date.validationMessage:cancelled.validationMessage||clocks.find(clock=>clock.validity.customError)?.validationMessage||'';
   const others={...schedule.exceptions};
   delete others[source];
   const inherited=source&&selectedMassSchedule({...schedule,exceptions:others},source).source;
   const badge=repeat.value==='annual'?'Annual':repeat.value==='easter'?'Easter-relative':'One time';
   const model=cards.find(other=>other.date.value===inherited);
   const override=model?'Manual override · replaces '+(model.label.value.trim()||'the recurring schedule'):'';
   const label=card.label.value.trim()||'Special date';
   const text=cancelled.checked?'No Mass':times.join(' · ')||'Add a Mass';
   let effective=source<today&&next.find(value=>!Object.hasOwn(others,value));
   if(!effective&&source<today&&next.length){
    effective=nextDates(source,repeat.value,today,cards.length+1).find(value=>!Object.hasOwn(others,value));
   }
   card.sortDate=effective||source;
   const meta=[badge,override,card.review.checked?'Needs review':''].filter(Boolean).join(' · ');
   summary.innerHTML=`<strong>${esc(label)}</strong><span>${card.sortDate?dateLabel(card.sortDate):'Choose a date'} · ${esc(text)}</span><small>${esc(meta)}</small>`;
   preview.hidden=!source||!repeat.value;
   if(!preview.hidden){
    const offset=easterOffset(source);
    const anchor=offset===0?'Easter Sunday':Math.abs(offset)+' day'+(Math.abs(offset)===1?'':'s')+(offset<0?' before':' after')+' Easter Sunday';
    const dates=next.map(value=>dateLabel(value)+(Object.hasOwn(others,value)?' (overridden)':''));
    preview.textContent=(repeat.value==='easter'?anchor+'. ':'')+'Next dates: '+dates.join(' and ')+'.';
   }
   group.querySelector('.date-priority').textContent=override;
  }
 }
 function arrange(){
  for(const card of [...cards].sort((a,b)=>a.sortDate.localeCompare(b.sortDate))){
   if(card.sortDate&&card.sortDate<today)past.prepend(card.group);
   else upcoming.append(card.group);
  }
  history.hidden=!past.childElementCount;
  history.querySelector('summary').textContent='Past dates ('+past.childElementCount+')';
  root.querySelector('.date-empty').hidden=!!upcoming.childElementCount;
 }
 function expand(active){
  for(const card of cards){
   card.body.hidden=card!==active;
   card.summary.setAttribute('aria-expanded',String(card===active));
  }
  if(active&&past.contains(active.group))history.open=true;
 }
 function create(source='',times=[],langs={},info={},noMass=false){
  const group=document.createElement('article');
  group.className='occasion';
  group.innerHTML=`<button type="button" class="date-summary" aria-expanded="false"></button>
   <div class="date-body" hidden>
    <div class="date-fields">
     <label>Occasion<input class="mass-occasion" maxlength="100" placeholder="Christmas Day"></label>
     <label>Date<input class="mass-override-date" type="date" required></label>
     <label>Repeat<select class="mass-repeat"><option value="">This date only</option><option value="annual">Every year on this date</option><option value="easter">Every year relative to Easter</option></select></label>
    </div>
    <p class="date-priority"></p><p class="date-preview" aria-live="polite"></p>
    <label class="mass-checkbox-label"><input type="checkbox" class="no-mass">No Mass on this date</label>
    <fieldset class="occasion-times"><legend>Mass times</legend><div class="time-list"></div><button type="button" class="add-clock">+ Add Mass</button></fieldset>
    <p class="date-error" role="alert"></p>
    <details class="date-extra"><summary>Additional details</summary>
     <label>Source URL (optional)<input type="url" class="mass-date-source"></label>
     <label>Source last updated (optional)<input type="date" class="mass-date-updated"></label>
     <label class="mass-checkbox-label"><input type="checkbox" class="mass-date-review">Needs review</label>
    </details>
    <div class="occasion-actions"><button type="button" class="copy-date">Copy occasion</button><button type="button" class="remove-date">Remove override</button></div>
   </div>`;
  const find=s=>group.querySelector(s);
  const card={source,group,body:find('.date-body'),summary:find('.date-summary'),date:find('.mass-override-date'),label:find('.mass-occasion'),
   repeat:find('.mass-repeat'),preview:find('.date-preview'),cancelled:find('.no-mass'),rows:find('.time-list'),review:find('.mass-date-review')};
  cards.push(card);
  card.date.value=source;card.label.value=info.label||'';card.repeat.value=info.repeat||'';
  card.cancelled.checked=noMass;card.review.checked=!!info.provisional;
  find('.mass-date-source').value=info.source||'';find('.mass-date-updated').value=info.sourceUpdated||'';
  function addTime(time='',codes=['mt']){
   const row=document.createElement('div');
   row.className='occasion-time';
   row.dataset.id=church.entryIds?.['date:'+source]?.[time]||'';
   row.innerHTML='<input aria-label="Mass time" type="time" required><select aria-label="Language"></select><button type="button" aria-label="Remove Mass">−</button>';
   const input=row.querySelector('input'),select=row.querySelector('select');
   input.value=time;
   const value=[...codes].sort().join(',');
   select.add(new Option('Not recorded',''));
   for(const [code,name] of languages)select.add(new Option(name,code));
   for(const code of new Set(['de,en',value]))if(code.includes(','))select.add(new Option(languageLabel(code.split(',')),code));
   select.value=value;
   row.querySelector('button').onclick=()=>{row.remove();refresh()};
   card.rows.append(row);
   return input;
  }
  for(const time of times)addTime(time,langs[time]||[]);
  find('.add-clock').onclick=()=>{const input=addTime();refresh();input.focus()};
  group.oninput=group.onchange=refresh;
  card.summary.onclick=()=>{
   const opening=card.body.hidden;
   expand(opening?card:null);
   arrange();
   card.summary.focus({preventScroll:true});
   card.summary.scrollIntoView({block:'nearest'});
  };
  find('.remove-date').onclick=()=>{
   if(!confirm('Remove this override'+(card.repeat.value?' and its recurring dates':'')+'? The underlying timetable will apply.'))return;
   cards.splice(cards.indexOf(card),1);group.remove();refresh();arrange();
  };
  find('.copy-date').onclick=()=>{
   for(const input of group.querySelectorAll('input:invalid')){
    const details=input.closest('details');
    if(details)details.open=true;
    input.reportValidity();return;
   }
   const copy=read(card);
   start(create('',copy.times,copy.languages,{label:card.label.value,provisional:true},card.cancelled.checked));
  };
  return card;
 }
 function start(card){
  refresh();arrange();expand(card);card.date.focus({preventScroll:true});card.group.scrollIntoView({block:'start'});
 }
 function read(card){
  const times=[],languages={},ids={};
  if(!card.cancelled.checked)for(const row of card.rows.children){
   const time=row.querySelector('input').value,codes=row.querySelector('select').value;
   times.push(time);
   if(codes)languages[time]=codes.split(',');
   ids[time]=card.source===card.date.value&&row.dataset.id||null;
  }
  return {times:times.sort(),languages,ids};
 }
 for(const [date,times] of Object.entries(church.exceptions||{}))create(date,times,church.exceptionLanguages?.[date],church.exceptionInfo?.[date],!times.length);
 refresh();arrange();
 add.onclick=()=>start(create());
 return {
  stage({date,times,languages,label}){
   const card=create(date,times,languages,{label,provisional:true});
   start(card);
   return card.rows.querySelector('input');
  },
  schedule(){
   const exceptions={},exceptionInfo={};
   for(const card of cards){
    const date=card.date.value;
    if(date){exceptions[date]=[];exceptionInfo[date]={repeat:card.repeat.value}}
   }
   return {exceptions,exceptionInfo};
  },
  matches(date,rule){
   const card=cards.find(c=>c.source===date&&c.date.value===date);
   if(!card||card.repeat.value||card.label.value!==(rule.label||''))return false;
   const current=read(card);
   return current.times.join()===rule.times.join()&&rule.times.every(time=>
    (current.languages[time]||[]).join()===(rule.languages[time]||[]).join());
  },
  remove(dates){
   for(const card of [...cards])if(dates.includes(card.source)){
    cards.splice(cards.indexOf(card),1);card.group.remove();
   }
   refresh();arrange();
  },
  reveal(target){
   const card=cards.find(c=>c.group.contains(target));
   if(card)expand(card);
  },
  collect(exceptions,exceptionLanguages,exceptionInfo,entryIds){
   for(const card of cards){
    const date=card.date.value;
    if(!date||Object.hasOwn(exceptions,date))throw Error('Choose a different valid date for each override.');
    const {times,languages,ids}=read(card);
    exceptions[date]=times;exceptionLanguages[date]=languages;entryIds['date:'+date]=ids;
    exceptionInfo[date]={repeat:card.repeat.value,label:card.label.value,source:card.group.querySelector('.mass-date-source').value,
     sourceUpdated:card.group.querySelector('.mass-date-updated').value||null,provisional:card.review.checked};
   }
  }
 };
}
