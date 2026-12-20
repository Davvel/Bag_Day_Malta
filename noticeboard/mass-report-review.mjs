import {esc} from './shared.mjs?v=1.1.252';

const weekdays=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
const seasonLabels={winter:'Winter',summer:'Summer'};

export async function openMassReview(root,call,context,list,edit){
 const suffix='/review?'+new URLSearchParams(context);
 const data=await call(suffix);
 const popup=document.createElement('dialog');
 popup.className='mass-review-dialog';
 popup.setAttribute('aria-labelledby','massReviewTitle');
 popup.innerHTML='<div class="mass-review-heading"><h2 id="massReviewTitle">Review this Mass time</h2><button type="button" class="bag-close" aria-label="Close"></button></div><p role="status"></p><div class="mass-review-content"></div>';
 root.append(popup);
 const status=popup.querySelector('[role=status]'),content=popup.querySelector('.mass-review-content');
 popup.querySelector('.bag-close').onclick=()=>popup.close();
 popup.addEventListener('close',()=>popup.remove());
 if(data.unavailable){
  status.textContent=data.message;
  if(data.church){
   const button=document.createElement('button');
   button.type='button';button.textContent="Open the church's current schedule";
   button.onclick=async()=>{
    try{
     const current=(await call()).churches.find(church=>church.id===data.church.id);
     if(!current)throw Error(data.message);
     popup.close();edit(current);
    }catch(error){status.textContent=error.message}
   };
   content.append(button);
  }
  popup.showModal();
  return;
 }
 const {entry,church}=data;
 popup.querySelector('h2').textContent=church.name+' \u00b7 '+church.locality;
 if(data.expired)status.textContent='The older report details are no longer available. You can still edit this schedule entry.';
 const rule=entry.kind==='exception'?'Date override: '+entry.date:[seasonLabels[entry.kind],entry.weekday,
  entry.validFrom?'from '+entry.validFrom:'',entry.validUntil?'until '+entry.validUntil:''].filter(Boolean).join(' \u00b7 ');
 content.innerHTML='<p><strong>Current schedule</strong><br>'+esc(rule+' \u00b7 '+entry.time)+'</p><form><label>Mass time <input name="time" type="time" required value="'+esc(entry.time)+'"></label></form>';
 const form=content.querySelector('form');
 if(data.repeat){
  const warning=document.createElement('p');
  warning.textContent='This time repeats '+(data.repeat==='easter'?'relative to Easter':'annually')+'. Editing it changes the series. For one year only, add a separate date override in the church editor.';
  form.before(warning);
 }
 if(entry.kind!=='exception'){
  form.insertAdjacentHTML('beforeend','<label>Weekday <select name="weekday">'+weekdays.map(day=>'<option>'+esc(day)+'</option>').join('')+
   '</select></label><label>Timetable <select name="season">'+data.enabledSeasons.map(season=>'<option value="'+esc(season)+'">'+esc(seasonLabels[season]||season)+'</option>').join('')+'</select></label>');
  form.elements.weekday.value=entry.weekday;
  form.elements.season.value=entry.kind;
 }
 const reportList=document.createElement('fieldset');
 reportList.innerHTML='<legend>Reports reviewed</legend>';
 for(const report of data.reports){
  const label=document.createElement('label');
  const checkbox=document.createElement('input');
  checkbox.type='checkbox';checkbox.name='reportIds';checkbox.value=report.id;
  checkbox.disabled=report.status!=='Open';checkbox.checked=!checkbox.disabled&&report.id===context.report;
  const source=report.snapshot;
  label.append(checkbox,' '+[report.reporter_name,report.reporter_email,source.kind,source.weekday||source.date,source.time,source.occurrenceDate||report.occurrence_date,report.status].filter(Boolean).join(' \u00b7 '));
  reportList.append(label);
  if(source.suggestedTime||source.comment){
   const details=document.createElement('p');
   details.style.whiteSpace='pre-wrap';
   details.style.overflowWrap='anywhere';
   details.textContent=[source.suggestedTime&&'Suggested time (unverified): '+source.suggestedTime,
    source.comment&&'Comment: '+source.comment].filter(Boolean).join('\n');
   reportList.append(details);
  }
 }
 if(!data.reports.length)reportList.hidden=true;
 form.append(reportList);
 const actions=document.createElement('div');actions.className='mass-review-actions';
 const save=document.createElement('button');
 save.type='submit';save.textContent='Save';
 const cancel=document.createElement('button');
 cancel.type='button';cancel.textContent='Cancel';cancel.onclick=()=>popup.close();
 actions.append(cancel,save);form.append(actions);
 form.onsubmit=async event=>{
  event.preventDefault();
  const fields=new FormData(form);
  const time=fields.get('time'),weekday=fields.get('weekday')??undefined,season=fields.get('season')??undefined;
  const changed=time!==entry.time||(entry.kind!=='exception'&&(weekday!==entry.weekday||season!==entry.kind));
  const action=changed?'save':'correct';
  const reportIds=fields.getAll('reportIds');
  if(action!=='save'&&!reportIds.length){status.textContent='Select the open reports you reviewed.';return}
  const buttons=[...popup.querySelectorAll('button')];buttons.forEach(button=>button.disabled=true);
  try{
   const result=await call(suffix,'POST',{action,time,weekday,season,reportIds,revision:data.revision});
   popup.close();await list(result.message);
  }catch(error){status.textContent=error.message;buttons.forEach(button=>button.disabled=false)}
 };
 popup.showModal();
}

