import {MASS_LANGUAGES,languageLabel} from '../mass/schedule.mjs?v=1.1.405';
import {esc} from './shared.mjs?v=1.1.252';

const names={Mon:'Monday',Tue:'Tuesday',Wed:'Wednesday',Thu:'Thursday',Fri:'Friday',Sat:'Saturday',Sun:'Sunday'};
const days=Object.keys(names);
const seasons=['winter','summer'];
const title=s=>s[0].toUpperCase()+s.slice(1);
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const sorted=items=>items.sort((a,b)=>a.time.localeCompare(b.time));
const labels=items=>items.map(item=>item.time).join(', ')||'No Mass';

export function weeklyEditor(form,church,editors,showSection,changed){
 const original={};
 for(const season of seasons){
  const source=church.schedules?.[season];
  original[season]={};
  for(const day of days){
   original[season][day]=sorted((source?.times?.[day]||[]).map(time=>({
    time,codes:[...(source.languages?.[day]?.[time]||[])].sort(),id:church.entryIds?.[season+':'+day]?.[time]||null
   })));
  }
 }
 let draft=structuredClone(original);
 const past=[];
 const undo=document.createElement('button');
 undo.type='button';undo.className='week-undo';undo.hidden=true;
 undo.textContent='Undo';
 form.querySelector('.mass-edit-actions').append(undo);
 undo.onclick=()=>{
  const previous=past.pop();
  draft=previous.draft;
  showSection(editors[previous.season].group);
  render();changed();
 };
 function update(season,mutate){
  const next=structuredClone(draft);
  mutate(next);
  if(same(next,draft))return;
  past.push({draft,season});
  draft=next;
  render();changed();
 }
 function render(){
  undo.hidden=!past.length;
  for(const season of seasons){
   const week=editors[season].week;
   const other=season==='winter'?'summer':'winter';
   week.innerHTML=days.map(day=>{
    const items=draft[season][day];
    return `<div class="week-day" data-day="${day}" data-changed="${!same(items,original[season][day])}">
     <b>${day}</b><div class="week-times">
     ${items.map(({time,codes,id},index)=>{
      const language=codes.length?languageLabel(codes):'Not recorded';
      const badge=codes.join()!=='mt'?'<small>'+esc(codes.join('/').toUpperCase()||'?')+'</small>':'';
      return `<span class="week-slot" data-id="${esc(id||'')}" data-scope="${season}:${day}" data-clock="${esc(time)}"><button type="button" class="week-chip"  data-index="${index}" aria-label="Edit ${names[day]} ${esc(time)} · ${esc(language)}">${esc(time)}${badge}</button></span>`;
     }).join('')||'<span>No Mass</span>'}</div>
     <button type="button" data-add aria-label="Add Mass on ${names[day]}">+</button></div>`;
   }).join('')+`<div class="week-tools"><button type="button" data-copy>Copy days</button>
    <button type="button" data-season-copy>Copy to ${title(other)}</button></div>`;
   week.onclick=event=>{
    const button=event.target.closest('button');
    if(!button)return;
    const day=button.closest('[data-day]')?.dataset.day;
    if(day)editTime(season,day,button.dataset.index);
    else if(button.hasAttribute('data-copy'))copyDays(season);
    else if(button.hasAttribute('data-season-copy'))copySeason(season,other);
   };
  }
 }
 function dialog(heading,markup,submitLabel){
  const panel=document.createElement('dialog');
  panel.className='week-dialog';
  panel.setAttribute('aria-labelledby','week-title');
  panel.innerHTML=`<header><h2 id="week-title">${heading}</h2><button class="bag-close" type="button" aria-label="Close editor"></button></header>
   <form>${markup}<p role="alert"></p><footer><button type="submit">${submitLabel}</button></footer></form>`;
  form.after(panel);
  const fields=panel.querySelector('form');
  const alert=panel.querySelector('[role=alert]');
  const submit=panel.querySelector('[type=submit]');
  const close=()=>{panel.close();panel.remove()};
  panel.querySelector('.bag-close').onclick=close;
  panel.oncancel=event=>{event.preventDefault();close()};
  panel.showModal();
  return {fields,alert,submit,close};
 }
 function chooseDays(selected,exclude){
  return `<fieldset><legend>Apply to</legend><div class="week-picks">${days.filter(day=>day!==exclude).map(day=>
   `<label><input type="checkbox" name="day" value="${day}" ${day===selected?'checked disabled':''}><span>${day}</span></label>`
  ).join('')}</div></fieldset>`;
 }
 const checked=fields=>[...fields.querySelectorAll('[name=day]:checked')].map(box=>box.value);
 function editTime(season,day,index){
  const item=draft[season][day][index];
  const codes=item?item.codes.join(','):'mt';
  const {fields,alert,submit,close}=dialog(title(season)+' · '+names[day],`
   <label>Mass time<input type="time" required name="clock" value="${item?.time||''}"></label>
   <label>Language<select name="language"></select></label>
   ${chooseDays(day)}
   ${item?'<small>Other selected days must have a '+item.time+' Mass. Its time and language will also change.</small>':''}`,item?'Apply changes':'Add Mass');
  const {clock,language}=fields.elements;
  const remove=document.createElement('button');
  language.add(new Option('Not recorded',''));
  for(const [code,label] of Object.entries(MASS_LANGUAGES).sort((a,b)=>a[1].localeCompare(b[1])))language.add(new Option(label,code));
  for(const value of new Set(['de,en',codes]))if(value.includes(','))language.add(new Option(languageLabel(value.split(',')),value));
  language.value=codes;
  const validate=()=>{
   const selected=checked(fields);
   remove.hidden=selected.length>1;
   const missing=item&&selected.filter(key=>!draft[season][key].some(row=>row.time===item.time));
   const duplicate=selected.filter(key=>draft[season][key].some(row=>row.time===clock.value&&row.time!==item?.time));
   alert.textContent=missing?.length?'No '+item.time+' Mass on '+missing.join(', ')+'.':duplicate.length?clock.value+' already exists on '+duplicate.join(', ')+'.':'';
   submit.disabled=!!alert.textContent;
   return !submit.disabled;
  };
  fields.oninput=fields.onchange=validate;
  fields.onsubmit=event=>{
   event.preventDefault();
   if(!validate())return;
   update(season,next=>{
    for(const key of checked(fields)){
     const rows=next[season][key];
     const row=item?rows.find(row=>row.time===item.time):{id:null};
     row.time=clock.value;row.codes=language.value?language.value.split(','):[];
     if(!item)rows.push(row);
     sorted(rows);
    }
   });
   close();
  };
  if(item){
   remove.type='button';remove.textContent='Remove '+day+' '+item.time;
   remove.onclick=()=>{update(season,next=>next[season][day].splice(index,1));close()};
   submit.before(remove);
  }
 }
 function replaceDay(next,season,day,source){
  const target=next[season][day];
  next[season][day]=source.map(({time,codes})=>({time,codes:[...codes],id:target.find(row=>row.time===time)?.id??null}));
 }
 function copyDays(season){
  const {fields,alert,submit,close}=dialog('Copy '+season+' times',`
   <label>Copy from<select name="source">${days.map(day=>'<option value="'+day+'">'+names[day]+'</option>').join('')}</select></label>
   <p class="copy-source"></p><div class="copy-days"></div>
   <small>Replaces all times and languages on the selected days. You can undo before saving.</small>`,'Replace times');
  const source=fields.elements.source;
  const preview=()=>{
   const selected=checked(fields);
   submit.disabled=!selected.length;
   alert.textContent=selected.map(day=>day+': '+labels(draft[season][day])).join(' · ');
  };
  source.onchange=()=>{
   fields.querySelector('.copy-source').textContent=labels(draft[season][source.value]);
   fields.querySelector('.copy-days').innerHTML=chooseDays(null,source.value);
   preview();
  };
  fields.onchange=preview;source.onchange();
  fields.onsubmit=event=>{
   event.preventDefault();
   const selected=checked(fields);
   if(!selected.length||!confirm('Replace all times on '+selected.join(', ')+' with '+labels(draft[season][source.value])+'?'))return;
   update(season,next=>{for(const day of selected)replaceDay(next,season,day,draft[season][source.value])});
   close();
  };
 }
 function copySeason(season,other){
  const disabled=!editors[other].group.querySelector('.season-enabled').checked;
  const note=disabled?' The destination timetable is disabled. Enable it under Timetable details to use these times.':'';
  if(!confirm('Replace all seven days of the '+other+' timetable with '+season+' times and languages? Empty days will clear the corresponding times. Season settings and special dates stay unchanged.'+note))return;
  update(other,next=>{for(const day of days)replaceDay(next,other,day,draft[season][day])});
  showSection(editors[other].group);
 }
 render();
 return {
  stage(season,day,{times,languages}){
   update(season,next=>{
    const rows=next[season][day];
    for(const time of times)if(!rows.some(row=>row.time===time))rows.push({time,codes:languages[time],id:null});
    sorted(rows);
   });
  },
  dirty:()=>!same(original,draft),
  collect(season,day){
   const rows=draft[season][day];
   return {times:rows.map(row=>row.time),
    languages:Object.fromEntries(rows.filter(row=>row.codes.length).map(row=>[row.time,row.codes])),
    entryIds:Object.fromEntries(rows.map(row=>[row.time,row.id]))};
  }
 };
}
