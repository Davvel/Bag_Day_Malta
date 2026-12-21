import {MASS_LANGUAGES,monthlyLabel,weekdays,selectedMassSchedule} from '../mass/schedule.mjs?v=1.1.405';
import {savedVisibility} from './mass-slots.mjs?v=1.1.407';
import {esc} from './shared.mjs?v=1.1.252';

const clockPattern=/^(?:[01]\d|2[0-3]):[0-5]\d$/;
const iso=date=>/^\d{4}-\d{2}-\d{2}$/.test(date)&&Number.isFinite(Date.parse(date))&&new Date(date).toISOString().slice(0,10)===date;
const languageCodes=new Map(Object.entries(MASS_LANGUAGES).flatMap(([code,name])=>[[name.toLowerCase(),code],[code,code]]));
const names=codes=>codes.map(code=>MASS_LANGUAGES[code]||code).join(' / ')||'Language unknown';
function codesFor(f,time){
 const codes=f.languages?.[time]??String(f.language||'').split('/');
 return Array.isArray(codes)?codes.map(v=>languageCodes.get(String(v).trim().toLowerCase())).sort():[];
}
function targets(c,f){
 const condition=String(f.condition||f.season||'').trim();
 if(f.date){
  if(!iso(f.date))return [];
  const selected=selectedMassSchedule(c,f.date),source=selected.source;
  if(!source&&selected.times.length){
   const day=weekdays[new Date(f.date+'T12:00:00Z').getUTCDay()].slice(0,3);
   const existing=selected.times.map(time=>{
    const scope=selected.scopes?.[time]||selected.kind+':'+day;
    return time+' '+savedVisibility(c,scope,time);
   });
   return [{scope:'date:'+f.date,title:f.date,times:[],manual:true,warning:'A date override would replace '+existing.join(', ')}];
  }
  const date=source||f.date;
  return [{scope:'date:'+date,title:f.date+(source&&source!==f.date?' · recurring override':''),times:c.exceptions?.[date]||[],languages:c.exceptionLanguages?.[date],exists:!!source,manual:!!condition}];
 }
 const weekday=weekdays.findIndex(day=>[day,day.slice(0,3)].some(v=>v.toLowerCase()===f.day?.toLowerCase()));
 if(weekday<0)return [];
 const day=weekdays[weekday].slice(0,3);
 const monthly=/^(1st|2nd|3rd|4th|5th|last|first|second|third|fourth|fifth) (\w+) of (?:the )?month$/i.exec(condition);
 if(monthly&&monthly[2].toLowerCase()===weekdays[weekday].toLowerCase()){
  const ordinal=['1st','2nd','3rd','4th','5th','last','first','second','third','fourth','fifth'].indexOf(monthly[1].toLowerCase())%6+1;
  const rule={ordinal,weekday},title=monthlyLabel(rule);
  const found=(c.monthly||[]).filter(r=>r.weekday===weekday&&r.ordinal===ordinal);
  return found.length?found.map(r=>({...r,scope:'monthly:'+r.id,title:title+' · '+r.start+' – '+(r.end||'ongoing')+(r.suspended?' · suspended':''),exists:true})):
   [{scope:'monthly:',title,rule,times:[]}];
 }
 const season=condition.toLowerCase();
 return (['winter','summer'].includes(season)?[season]:['winter','summer']).map(period=>{
  const timetable=c.schedules?.[period];
  return {scope:period+':'+day,title:period[0].toUpperCase()+period.slice(1)+' · '+day+(timetable?.enabled?'':' · disabled'),times:timetable?.times?.[day]||[],languages:timetable?.languages?.[day],manual:!!condition&&season!==period};
 });
}
export function compareFinding(c,f){
 const clocks=f.time?[f.time]:Array.isArray(f.times)?f.times:[];
 const valid=clocks.length&&clocks.every(t=>typeof t==='string'&&clockPattern.test(t))&&new Set(clocks).size===clocks.length;
 return targets(c,f).map(target=>{
  const {scope,times,languages}=target;
  const lines=[],missing=[],codes={};
  let conflict=!!target.warning;
  if(target.warning)lines.push(target.warning);
  for(const time of clocks){
   const expected=codesFor(f,time);
   const known=expected.length&&expected.every(Boolean);
   codes[time]=known?expected:[];
   if(!times.includes(time)){missing.push(time);continue}
   const actual=languages?.[time]||[];
   const differs=known&&[...actual].sort().join()!==expected.join();
   conflict||=differs;
   lines.push(time+' · '+savedVisibility(c,scope,time)+(differs?' · '+(actual.length?'Language conflict: ':'')+names(actual):''));
  }
  if(missing.length){
   const other=times.filter(t=>!clocks.includes(t));
   const possible=other.filter(t=>missing.some(m=>codes[m].length&&codes[m].join()===[...(languages?.[t]||[])].sort().join()));
   conflict||=!!possible.length||!!target.exists;
   lines.push('Missing '+missing.join(', '));
   if(other.length)lines.push((possible.length?'Possible time conflict · ':'Other times · ')+other.map(t=>t+' '+savedVisibility(c,scope,t)).join(', '));
   if(target.exists&&!times.length)lines.push('Conflict · No Mass scheduled');
  }
  if(target.manual||!valid)lines.push('Check the schedule manually');
  const draft=valid&&missing.length&&!target.manual&&!target.exists&&missing.every(t=>codes[t].length)&&!conflict;
  return {...target,time:clocks.find(t=>times.includes(t))||clocks[0],lines,conflict,draft:draft?{times:missing,languages:codes,rule:target.rule,label:f.label||f.language||'',date:f.date}:null};
 });
}

export function renderResearch(panel,churches,findings,edit,review){
 const groups=new Map();
 for(const finding of findings){
  const church=churches.find(c=>c.id===finding.churchId);
  const name=church?.name||finding.name||finding.church||'Unmatched finding';
  const key=church?.id??'unmatched:'+name;
  if(!groups.has(key))groups.set(key,{name,church,items:[]});
  groups.get(key).items.push(finding);
 }
 panel.replaceChildren();
 if(!findings.length)panel.textContent='No research awaiting review.';
 for(const {name,church,items} of [...groups.values()].sort((a,b)=>a.name.localeCompare(b.name))){
  const section=document.createElement('section');section.className='research-group';
  section.innerHTML='<h3>'+esc(name)+' · '+items.length+'</h3>';
  panel.append(section);
  for(const f of items){
   const row=document.createElement('article');row.className='finding';
   const description=[f.label,f.date||f.day,f.time||f.times?.join(', '),f.language,f.condition].filter(Boolean).join(' · ');
   row.innerHTML='<div><strong>'+esc(description)+'</strong><p>'+esc(f.notes||'')+'</p></div><div class="finding-checks"></div><div class="finding-actions"></div>';
   const checks=row.children[1],actions=row.children[2];
   const button=(area,title,fn)=>{
    const b=document.createElement('button');b.type='button';b.className='mass-secondary';b.textContent=title;b.onclick=fn;area.append(b);return b;
   };
   const url=f.url||f.source;
   if(/^https?:\/\//i.test(url||'')){
    const a=document.createElement('a');a.textContent='View source';a.href=url;a.target='_blank';a.rel='noopener noreferrer';actions.append(a);
   }
   const matches=church?compareFinding(church,f):[];
   if(!matches.length){
    checks.textContent=church?'No precise schedule supplied.':'No linked church. Verify the church first.';
    if(church)button(checks,'Edit church',()=>edit(church));
   }
   for(const target of matches){
    const block=document.createElement('div');block.className='finding-match';
    block.innerHTML='<div><b>'+esc(target.title)+'</b><small>'+target.lines.map(esc).join('<br>')+'</small></div>';
    block.classList.toggle('conflict',target.conflict);
    checks.append(block);
    button(block,'Edit',()=>edit(church,{...target,draft:null})).setAttribute('aria-label','Edit '+name+' · '+target.title);
    if(target.draft)button(block,'Add private draft',()=>{
     if(confirm('Have you verified '+name+' · '+target.title+' · '+target.draft.times.join(', ')+'? Review the private draft before saving.'))edit(church,target);
    });
   }
   const done=button(actions,'Mark reviewed',async()=>{
    done.disabled=true;
    try{await review(f.findingId)}catch(error){done.disabled=false;alert(error.message)}
   });
   section.append(row);
  }
 }
}
