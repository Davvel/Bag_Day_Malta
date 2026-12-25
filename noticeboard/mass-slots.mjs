import {esc} from './shared.mjs?v=1.1.252';

export function savedVisibility(church,scope,time,id=church.entryIds?.[scope]?.[time]){
 const slot=church.visibility?.[scope+'|'+time];
 return id&&id===church.entryIds?.[scope]?.[time]&&slot?.entryId===id&&slot.value==='Public'?'Public':'Private';
}
export const opposite=value=>value==='Public'?'Private':'Public';
export function lock(value,label){
 const path=value==='Public'?'M9 10V7a4 4 0 0 1 8 0':'M8 10V7a4 4 0 0 1 8 0v3';
 const title=value+' · Make '+label+' '+opposite(value).toLowerCase();
 return `<button type="button" class="slot-lock" title="${esc(title)}" aria-label="${esc(title)}">
 <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="5" y="10" width="14" height="11" rx="3"/><path d="${path}M12 14v3"/></svg></button>`;
}
export const massSources=['Other','Direct','Parroci'];
export const sourceCounts=()=>({Direct:0,Parroci:0,Other:0});

export function totals(pub,priv,filter='',sources){
 const counts={Public:pub,Private:priv,...sources};
 return Object.entries(counts).map(([value,count])=>`<button type="button" data-filter-slot="${value}" data-zero="${!count}" aria-pressed="${filter===value}">${count} ${value.toLowerCase()}</button>`).join('');
}
export const sourceOf=(church,key)=>massSources.includes(church.sources?.[key])?church.sources[key]:'Other';
export const nextSource=value=>massSources[(massSources.indexOf(value)+1)%massSources.length];
export function sourceButton(value,label){
 return `<button type="button" class="slot-source" data-origin="${value}" aria-label="Change source for ${esc(label)}, currently ${value}">${value}</button>`;
}
export async function toggleSaved(call,church,scope,time,value){
 const next=opposite(value);
 const title=scope.startsWith('monthly:')?'Monthly Mass':scope;
 if(!confirm('Make '+church.name+' · '+title+' · '+time+' '+next.toLowerCase()+'? Public schedules update at 10 pm Malta time.'))return;
 const result=await call('/'+encodeURIComponent(church.id),'PATCH',{visibilityOnly:true,revision:church.revision,visibilityChanges:[{key:scope+'|'+time,value:next}]});
 if(result.revision!==church.revision+1)throw Error('Refresh the schedule to check visibility.');
 return next;
}

// Keep uncommitted choices with the editor until the schedule is saved.
export function visibilityEditor(form,church,changed){
 const choices=new Map(),origins=new Map();
 const panels=[...form.querySelectorAll('.compact-week,.occasion-editor')];
 const rows=panel=>[...panel.querySelectorAll('.week-slot,.occasion-time')];
 function update(){
  const live=new Set();
  for(const panel of panels){
   let counts=panel.querySelector('.slot-counts');
   if(!counts){
    counts=document.createElement('div');counts.className='slot-counts';
    if(panel.matches('fieldset'))panel.querySelector('legend').after(counts);else panel.prepend(counts);
   }
   let pub=0,priv=0;
   const sources=sourceCounts();
   for(const row of rows(panel)){
    const input=row.querySelector('input');
    const time=input?input.value:row.dataset.clock;
    const date=row.closest('.date-body')?.querySelector('.mass-override-date')?.value;
    const scope=row.dataset.scope||'date:'+date;
    const label=row.dataset.title||scope;
    const key=scope+'|'+time;
    const id=row.dataset.id;
    const token=key+'|'+id;
    live.add(token);
    const initial=savedVisibility(church,scope,time,id);
    const value=choices.get(token)||initial;
    const valid=!!time&&(!input||(date||row.dataset.scope)&&!input.disabled&&!input.closest('fieldset').disabled);
    row.dataset.visibility=value;
    row.classList.toggle('visibility-change',value!==initial&&!!valid);
    row.dataset.key=key;
    if(valid)value==='Public'?pub++:priv++;
    const original=sourceOf(church,key),origin=origins.get(token)||original;
    row.classList.toggle('origin-change',!!valid&&original!==origin);
    row.dataset.origin=origin;
    if(valid)sources[origin]++;
    let source=row.querySelector('.slot-source');
    if(!source||source.dataset.token!==token||source.dataset.origin!==origin){
     source?.remove();
     row.insertAdjacentHTML('beforeend',sourceButton(origin,label+' '+time));
     source=row.querySelector('.slot-source');
     source.dataset.token=token;
     source.onclick=e=>{
      e.stopPropagation();
      origins.set(token,nextSource(origin));
      panel.dataset.filter='';
      update();changed();row.querySelector('.slot-source').focus({preventScroll:true});
     };
    }
    source.disabled=!valid;
    const filter=panel.dataset.filter;
    row.hidden=!!(filter&&valid&&filter!==value&&filter!==origin);
    const button=row.querySelector('.slot-lock');
    if(button?.dataset.token===token&&button.dataset.value===value&&button.disabled===!valid)continue;
    button?.remove();
    row.insertAdjacentHTML('beforeend',lock(value,label+' · '+time));
    const control=row.querySelector('.slot-lock');
    control.dataset.token=token;control.dataset.value=value;control.disabled=!valid;
    control.onclick=event=>{
     event.stopPropagation();
     const next=opposite(value);
     if(!confirm('Make '+label+' · '+time+' '+next.toLowerCase()+' when you save?'))return;
     if(initial===next)choices.delete(token);else choices.set(token,next);
     panel.dataset.filter='';
     update();changed();row.querySelector('.slot-lock').focus({preventScroll:true});
    };
   }
   for(const group of panel.querySelectorAll('.week-day,.occasion')){
    if(group.matches('.occasion')){
     const summary=group.querySelector('.date-summary span');
     const clocks=rows(group);
     if(clocks.length&&!group.querySelector('.no-mass').checked){
      const label=summary.textContent.split(' · ')[0];
      summary.textContent=label+' · ';
      for(const row of clocks.filter(r=>!r.hidden)){
       const badge=document.createElement('b');
       badge.dataset.visibility=row.dataset.visibility;
       badge.textContent=row.querySelector('input').value||'Add time';
       summary.append(badge);
      }
     }
    }
    group.hidden=!!panel.dataset.filter&&!rows(group).some(row=>!row.hidden);
   }
   for(const card of panel.querySelectorAll('.monthly-card')){
    const badges=card.querySelector('.monthly-badges');
    badges.replaceChildren();
    for(const row of rows(card).filter(row=>!row.hidden)){
     const badge=document.createElement('b');
     badge.dataset.visibility=row.dataset.visibility;
     const language=row.querySelector('select').value;
     badge.textContent=(row.querySelector('input').value||'Add time')+(language&&language!=='mt'?' '+language.toUpperCase():'');
     badges.append(badge);
    }
    card.hidden=!!panel.dataset.filter&&!badges.childElementCount;
   }
   const html=totals(pub,priv,panel.dataset.filter,sources);
   if(counts.innerHTML!==html)counts.innerHTML=html;
   counts.onclick=e=>{
    const value=e.target.dataset.filterSlot;
    if(value){panel.dataset.filter=panel.dataset.filter===value?'':value;update()}
   };
  }
  for(const token of origins.keys())if(!live.has(token))origins.delete(token);
  for(const token of choices.keys())if(!live.has(token))choices.delete(token);
 }
 const changes=()=>[...form.querySelectorAll('.visibility-change')].map(row=>({key:row.dataset.key,value:row.dataset.visibility}));
 update();
 const sourceChanges=()=>[...form.querySelectorAll('.origin-change')].map(row=>({key:row.dataset.key,value:row.dataset.origin}));
 return {update,changes,sourceChanges};
}
