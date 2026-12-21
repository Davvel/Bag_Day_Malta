import {monthlyLabel} from '../mass/schedule.mjs?v=1.1.405';
import {lock,toggleSaved,sourceButton} from './mass-slots.mjs?v=1.1.409';
import {esc} from './shared.mjs?v=1.1.252';

const days={Mon:'Monday',Tue:'Tuesday',Wed:'Wednesday',Thu:'Thursday',Fri:'Friday',Sat:'Saturday',Sun:'Sunday'};
const seasons={winter:'Winter',summer:'Summer'};
const formatDate=date=>new Date(date+'T12:00Z').toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});

export async function openMassReview(root,call,context,list,edit,direct=false){
 const suffix='/review?'+new URLSearchParams(context);
 const data=await call(suffix);
 const popup=document.createElement('dialog');
 popup.className='correction-screen';
 popup.setAttribute('aria-labelledby','correctionTitle');
 popup.innerHTML=`<header><div><small>${esc(data.church?.locality||'Mass times')} · Report review</small>
  <h2 id="correctionTitle">${esc(data.church?.name||'Mass time')}</h2></div>
  <button type="button" class="bag-close" aria-label="Close review"></button></header>
  <div class="correction-body"></div><footer><div role="status"></div><div class="decisions"></div></footer>`;
 root.append(popup);
 const body=popup.querySelector('.correction-body'),actions=popup.querySelector('.decisions');
 const status=popup.querySelector('[role=status]'),close=popup.querySelector('.bag-close');
 let visibilitySaved=false;
 let sending=false,done=false,step='review',openSchedule=null;
 const link=new URL(location.href);
 const base=new URL(link);
 if(direct)for(const key of ['church','entry','report'])base.searchParams.delete(key);
 if(!history.state?.massReview){
  if(direct)history.replaceState(history.state,'',base);
  history.pushState({...history.state,massReview:true},'',link);
 }
 function finish(){
  window.removeEventListener('popstate',onBack);
  popup.close();
  popup.remove();
  if(openSchedule)edit(openSchedule);
  else if(done||direct||visibilitySaved)list().catch(error=>{
   const note=document.createElement('p');note.setAttribute('role','alert');note.textContent=error.message;root.prepend(note);
  });
 }
 function onBack(){
  if(sending||step==='confirm'||step==='edit'){
   history.pushState({...history.state,massReview:true},'',link);
   if(!sending)review();
  }else finish();
 }
 window.addEventListener('popstate',onBack);
 function dismiss(){
  if(sending)return;
  step='close';
  history.back();
 }
 close.onclick=dismiss;
 popup.oncancel=event=>{event.preventDefault();if(!sending)history.back()};
 function button(title,run,primary=false){
  const node=document.createElement('button');
  node.type='button';node.textContent=title;node.onclick=run;
  if(primary)node.className='primary';
  actions.append(node);
 }
 function screen(name,markup){
  step=name;body.innerHTML=markup;actions.replaceChildren();status.textContent='';
  body.scrollTop=0;popup.scrollTop=0;
  if(popup.open){body.tabIndex=-1;body.focus({preventScroll:true})}
 }
 const {entry,reports=[]}=data;
 const report=context.report?reports.find(r=>r.id===context.report):reports.length===1?reports[0]:null;
 const source=report?.snapshot||{};
 const monthly=entry?.kind==='monthly',special=monthly||entry?.kind==='exception';
 const rule=(weekday,season)=>monthly?monthlyLabel(entry)+' of every month':special?(data.repeat==='easter'?'Every year relative to Easter':data.repeat==='annual'?'Every year on '+new Date(entry.date).toLocaleDateString('en-GB',{day:'numeric',month:'long',timeZone:'UTC'}):'Only '+formatDate(entry.date)):'Every '+days[weekday]+' · '+seasons[season]+' timetable';
 const current=()=>rule(entry.weekday,entry.kind);
 const limits=()=>[entry.validFrom&&'From '+formatDate(entry.validFrom),entry.validUntil&&'Until '+formatDate(entry.validUntil)].filter(Boolean).join(' / ');
 const alternate=()=>entry&&source.suggestedTime&&source.suggestedTime!==entry.time;
 const comparison=(time,label)=>`<div class="compare"><div data-visibility="${esc(entry.visibility||'')}"><small>Current time · ${esc(entry.visibility||'')}</small><strong>${esc(entry.time)}</strong></div>${time?`<span aria-hidden="true">→</span><div><small>${label}</small><strong>${esc(time)}</strong></div>`:''}</div>`;
 function review(){
  if(data.unavailable||data.expired||!report){
   screen('review',`<h3>Report unavailable</h3><p>${esc(data.message||'This report is no longer available. No changes were made.')}</p>`);
   if(data.church)button('Open current schedule',async()=>{
    try{
     const current=(await call()).churches.find(church=>church.id===data.church.id);
     if(!current)throw Error('Schedule unavailable.');
     openSchedule=current;dismiss();
    }catch(error){status.textContent=error.message}
   });
   button('Close',dismiss);return;
  }
  const resolved=report.status!=='Open';
  const date=source.occurrenceDate||report.occurrence_date;
  screen('review',`
   ${resolved?`<p class="resolution">Reviewed · ${esc(report.status)} · Read only</p>`:''}
   <h3>${esc(formatDate(date))}</h3>
   <p>${esc(current())}</p>
   ${limits()?'<p>'+esc(limits())+'</p>':''}
   ${comparison(source.suggestedTime,'Suggested')}
   ${source.time!==entry.time?`<p>Reported at ${esc(source.time)}. The schedule has since changed.</p>`:''}
   ${source.suggestedTime?'<small>Reporter’s suggestion · Requires verification</small>':'<small>No alternative time suggested.</small>'}
   ${source.comment?`<section><b>Comment</b><p class="comment">${esc(source.comment)}</p></section>`:''}
   <details><summary>More details</summary>
    <p>${esc([report.reporter_name,report.reporter_email].filter(Boolean).join(' · '))}</p>
    <p>Reported schedule · ${esc([source.kind,source.weekday||source.date,source.time].filter(Boolean).join(' · '))}</p>
    <p>Report ID · ${esc(report.id)}</p>
   </details>`);
  if(entry.visibility&&!resolved){
   const current=body.querySelector('[data-visibility]');
   current.insertAdjacentHTML('beforeend',lock(entry.visibility,entry.scope+' · '+entry.time));
   if(entry.origin){
    current.insertAdjacentHTML('beforeend',sourceButton(entry.origin,entry.scope+' · '+entry.time));
    current.querySelector('.slot-source').onclick=async()=>{
     if(sending)return;
     const value=entry.origin==='Direct'?'Other':'Direct';
     if(!confirm('Set this time to '+value+'? Visibility stays unchanged.'))return;
     sending=true;actions.inert=true;
     try{
      const response=await call('/'+encodeURIComponent(data.church.id),'PATCH',{revision:data.revision,sourceOnly:true,sourceChanges:[{key:entry.scope+'|'+entry.time,value}]});
      data.revision=response.revision;entry.origin=value;visibilitySaved=true;review();status.textContent='Source saved. Report still open.';
     }catch(error){status.textContent=error.message}
     finally{sending=false;actions.inert=false}
    };
   }
   current.querySelector('.slot-lock').onclick=async()=>{
    if(sending)return;
    sending=true;actions.inert=true;
    try{
     const next=await toggleSaved(call,{...data.church,revision:data.revision},entry.scope,entry.time,entry.visibility);
     if(next){data.revision++;entry.visibility=next;visibilitySaved=true;review();status.textContent='Visibility saved. Report still open.'}
    }catch(error){status.textContent=error.message}
    finally{sending=false;actions.inert=false}
   };
  }
  if(resolved){button('Close',dismiss,true);return}
  if(alternate())button('Accept suggested time',()=>confirmChange(source.suggestedTime),true);
  button('Enter another time',editTime,!alternate());
  button('Current time is correct',()=>confirmChange(entry.time,entry.weekday,entry.kind,true));
 }
 function editTime(){
  screen('edit',`<h3>Enter another time</h3><p>${esc(current())} · ${esc(entry.time)}</p>
   <label>Mass time<input type="time" required value="${esc(entry.time)}"></label>
   ${special?'':`<details><summary>Advanced changes</summary>
    <label>Weekday<select name="weekday">${Object.entries(days).map(([v,name])=>`<option value="${v}">${name}</option>`).join('')}</select></label>
    <label>Timetable<select name="season">${data.enabledSeasons.map(v=>`<option value="${esc(v)}">${esc(seasons[v])}</option>`).join('')}</select></label>
   </details>`}`);
  const input=body.querySelector('input'),day=body.querySelector('[name=weekday]'),season=body.querySelector('[name=season]');
  if(day){day.value=entry.weekday;season.value=entry.kind}
  button('Review changes',()=>{
   if(!input.reportValidity())return;
   if(input.value===entry.time&&(special||day.value===entry.weekday&&season.value===entry.kind)){
    status.textContent='Choose a different time or schedule.';return;
   }
   confirmChange(input.value,day?.value,season?.value);
  },true);
  button('Back',review);
 }
 function confirmChange(time,weekday=entry.weekday,season=entry.kind,correct=false){
  const scope=rule(weekday,season);
  screen('confirm',correct?`<h3>Keep ${esc(entry.time)}?</h3><p>${esc(current())}</p><p>This closes the report without changing the timetable.</p>`:
   `<h3>Confirm schedule change</h3>${comparison(time,'New time')}
   ${scope!==current()?`<p>Move from ${esc(current())}</p>`:''}
   <p><b>${esc(scope)}</b></p>
   ${season===entry.kind&&limits()?'<p>'+esc(limits())+'</p>':''}
   <p>${special&&!monthly&&!data.repeat?'Only this date changes.':'This changes the whole series. Separate date overrides still take priority.'}</p>
   <p>A changed time starts private. Public schedules update at 10 pm Malta time.</p>`);
  button(correct?'Confirm correct':'Confirm change',async()=>{
   if(sending)return;
   sending=true;close.disabled=true;
   const buttons=[...actions.children];buttons.forEach(b=>b.disabled=true);
   status.textContent='Saving…';
   try{
    await call(suffix,'POST',{action:correct?'correct':'save',time,...(!special&&{weekday,season}),revision:data.revision,reportIds:[report.id]});
    done=true;
    screen('done',correct?`<h3>Report closed</h3><p>The timetable is unchanged.</p>`:
     `<h3>Change saved</h3><p>${esc(scope)} · ${esc(time)}</p><p>The changed time is private. Review visibility in the timetable. Public changes are published at 10 pm Malta time.</p>`);
    button('Done',dismiss,true);
   }catch(error){status.textContent=error.message;buttons.forEach(b=>b.disabled=false)}
   finally{sending=false;close.disabled=false}
  },true);
  button('Back',review);
 }
 review();
 popup.showModal();
}
