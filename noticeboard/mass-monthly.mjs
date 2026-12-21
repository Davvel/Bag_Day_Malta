import {MASS_LANGUAGES,monthlyLabel,monthlyPreview,monthlyDate,ordinals,weekdays,selectedMassSchedule} from '../mass/schedule.mjs?v=1.1.405';
import {esc} from './shared.mjs?v=1.1.252';

const display=date=>new Date(date+'T12:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
const options=(values,base)=>values.map((name,i)=>`<option value="${i+base}">${name}</option>`).join('');
const languageList=Object.entries(MASS_LANGUAGES).sort((a,b)=>a[1].localeCompare(b[1]));

export function monthlyEditor(form,church,dates){
 const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Malta'}).format(new Date());
 const root=document.createElement('section');
 root.className='monthly-editor';
 root.innerHTML=`<button type="button" class="new-monthly">+ Monthly recurrence</button>
 <div class="monthly-suggestions"></div><div class="monthly-list"></div>`;
 form.querySelector('#specialMassDates').before(root);
 const list=root.querySelector('.monthly-list'),suggestions=root.querySelector('.monthly-suggestions');
 const editors=new Map();
 function create(rule,open=false){
  const id=rule.id||crypto.randomUUID(),scope='monthly:'+id;
  const card=document.createElement('details');
  card.className='monthly-card';card.open=open;
  card.innerHTML=`<summary></summary><div class="monthly-fields">
   <label>Occasion<input class="monthly-label" maxlength="100" placeholder="Spanish Mass"></label>
   <div class="month-pair">
    <label>Every month<select class="ordinal">${options(ordinals,1)}</select></label>
    <label>Weekday<select class="weekday">${options(weekdays,0)}</select></label>
    <label>Starts<input type="date" class="starts" required></label>
    <label>Ends (optional)<input type="date" class="ends"></label>
   </div>
   <label>Timetable<select class="mode"><option value="add">Add to regular Masses</option><option value="replace">Replace regular Masses</option></select></label>
   <small class="monthly-hint"></small>
   <div class="monthly-times"></div>
   <button type="button" class="add-monthly-time">+ Add Mass</button>
   <div class="monthly-preview"></div>
   <label class="mass-checkbox-label"><input type="checkbox" class="suspend"> Suspend this rule</label>
   <button type="button" class="remove-date">Remove monthly rule</button>
  </div>`;
  list.append(card);
  const find=s=>card.querySelector(s),rows=find('.monthly-times');
  const label=find('.monthly-label'),ordinal=find('.ordinal'),weekday=find('.weekday'),start=find('.starts'),end=find('.ends'),mode=find('.mode'),paused=find('.suspend');
  label.value=rule.label||'';ordinal.value=rule.ordinal||1;weekday.value=rule.weekday??0;
  start.value=rule.start||today;end.value=rule.end||'';mode.value=rule.mode||'add';paused.checked=!!rule.suspended;
  function addTime(time='',codes=['mt']){
   const row=document.createElement('div');
   row.className='occasion-time';row.dataset.scope=scope;row.dataset.id=church.entryIds?.[scope]?.[time]||'';
   row.innerHTML='<input type="time" required aria-label="Monthly Mass time"><select aria-label="Language"></select><button type="button" aria-label="Remove Mass">−</button>';
   const input=row.querySelector('input'),select=row.querySelector('select');
   input.value=time;select.add(new Option('Not recorded',''));
   for(const [code,name] of languageList)select.add(new Option(name,code));
   if(codes.length>1)select.add(new Option(codes.join(' / '),codes.join(',')));
   select.value=codes.join(',');
   row.querySelector('button').onclick=()=>{
    if(rows.children.length===1){input.value='';input.focus()}else row.remove();
    refresh();
   };
   rows.append(row);return input;
  }
  function read(ids){
   const times=[],languages={},entries={};
   for(const row of rows.children){
    const time=row.querySelector('input').value,codes=row.querySelector('select').value;
    if(!time)continue;
    times.push(time);entries[time]=row.dataset.id||null;
    if(codes)languages[time]=codes.split(',');
   }
   if(ids)ids[scope]=entries;
   return {id,label:label.value.trim(),ordinal:+ordinal.value,weekday:+weekday.value,start:start.value,end:end.value||null,mode:mode.value,suspended:paused.checked,times:times.sort(),languages};
  }
  function refresh(){
   const value=read();
   end.min=value.start;
   const description=monthlyLabel(value);
   for(const row of rows.children){
    const input=row.querySelector('input');
    input.setCustomValidity(value.times.filter(t=>t===input.value).length>1?'Remove the duplicate time.':'');
    row.dataset.title=description;
   }
   const next=monthlyPreview(value,today);
   const overrides=dates.schedule();
   find('summary').innerHTML=`<strong>${esc(value.label||description)}</strong>
    <small>${value.label?description+' · ':''}${value.suspended?'Suspended':value.mode==='add'?'Add':'Replace'} · ${value.start?display(value.start):'Choose start'} – ${value.end?display(value.end):'No end date'}</small><span class="monthly-badges"></span>`;
   find('.monthly-hint').textContent=(value.mode==='add'?'Keeps regular times. A matching time uses the monthly language.':'Only public monthly times replace regular Masses.')+' Special dates take priority.';
   find('.monthly-preview').innerHTML='<b>'+(value.suspended?'Dates if resumed':'Next dates')+'</b>'+
    (next.length?next.map(date=>'<span>'+display(date)+(selectedMassSchedule(overrides,date).source?' · Overridden':'')+'</span>').join(''):'<span>No upcoming dates in this range.</span>');
  }
  if(rule.times?.length)for(const time of rule.times)addTime(time,rule.languages?.[time]||[]);
  else addTime();
  find('.add-monthly-time').onclick=()=>{addTime().focus();refresh()};
  find('.remove-date').onclick=()=>{
   if(!confirm('Remove this monthly rule when you save?'))return;
   editors.delete(id);card.remove();
  };
  card.oninput=card.onchange=refresh;
  editors.set(id,{card,read,refresh});refresh();
  if(open){card.closest('fieldset').dataset.filter='';card.scrollIntoView({block:'center'});label.focus({preventScroll:true})}
  return card;
 }
 for(const rule of church.monthly||[])create(rule);
 const refreshPreviews=()=>{for(const editor of editors.values())editor.refresh()};
 const originals=form.querySelector('#specialMassDates');
 originals.addEventListener('change',refreshPreviews);
 originals.addEventListener('click',event=>{if(event.target.closest('.remove-date'))refreshPreviews()});
 root.querySelector('.new-monthly').onclick=()=>create({},true);
 // Group matching one-off schedules. Keep every original until explicit approval.
 const groups=new Map();
 for(const [date,times] of Object.entries(church.exceptions||{}).sort()){
  const info=church.exceptionInfo?.[date];
  if(!times.length||info?.repeat)continue;
  const day=new Date(date+'T12:00Z'),weekday=day.getUTCDay();
  const ordinal=Math.ceil(day.getUTCDate()/7);
  const last=monthlyDate({ordinal:6,weekday,start:date},date.slice(0,7))===date;
  const languages=church.exceptionLanguages?.[date]||{};
  for(const position of last?[ordinal,6]:[ordinal]){
   const key=JSON.stringify([position,weekday,info?.label,times,times.map(t=>languages[t]||[])]);
   if(!groups.has(key))groups.set(key,{ordinal:position,weekday,label:info?.label,times,languages,dates:[]});
   groups.get(key).dates.push(date);
  }
 }
 const suggested=new Set();
 for(const rule of [...groups.values()].sort((a,b)=>b.dates.length-a.dates.length)){
  if(rule.dates.length<2||rule.dates.every(date=>suggested.has(date)))continue;
  rule.dates.forEach(date=>suggested.add(date));
  const start=rule.dates[0],end=rule.dates.at(-1);
  const box=document.createElement('details');
  box.innerHTML=`<summary>${rule.dates.length} similar dates · ${monthlyLabel(rule)}</summary>
   <p>${esc(rule.label||'')} · ${esc(rule.times.join(', '))}</p><p>${rule.dates.map(display).join(' · ')}</p>
   <p>Review a private draft covering every matching month in this range, including any gaps. Original dates still take priority.</p>
   <button type="button">Draft monthly rule</button>`;
  suggestions.append(box);
  box.querySelector('button').onclick=()=>{
   const card=create({...rule,start,end,mode:'replace'},true);
   box.hidden=true;
   const remove=document.createElement('button');
   remove.type='button';remove.textContent='Review removal of matching dates';
   card.querySelector('.monthly-fields').append(remove);
   remove.onclick=()=>{
    const draft=[...editors.values()].find(e=>e.card===card).read();
    const matches=rule.dates.filter(date=>monthlyDate(draft,date.slice(0,7))===date&&dates.matches(date,rule));
    if(!matches.length||draft.suspended){alert('No unchanged dates match an active rule.');return}
    if(!confirm('Remove these one-off schedules on Save? Check the new times and locks first. Private times will not appear. '+matches.map(display).join(', ')))return;
    dates.remove(matches);remove.remove();
    for(const editor of editors.values())editor.refresh();
   };
   card.querySelector('.remove-date').addEventListener('click',()=>{if(!card.isConnected)box.hidden=false});
  };
 }
 return {
  stage({rule,times,languages,label}){
   const card=create({...rule,times,languages,label},true);
   return card.querySelector('.starts');
  },
  collect:ids=>[...editors.values()].map(editor=>editor.read(ids)),
  reveal(id,time){
   const editor=editors.get(id);
   if(!editor)return;
   editor.card.open=true;
   return [...editor.card.querySelectorAll('input[type=time]')].find(input=>input.value===time)||editor.card.querySelector('.add-monthly-time');
  }
 };
}
