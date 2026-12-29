import {sacristanPaths} from './sacristan-links.mjs?v=1.1.482';
import {readCached,checkSchedules} from './cache.mjs?v=1.1.252';
import {localityCentres} from '../noticeboard/locality-centres.mjs?v=1.1.252';
import {MASS_LANGUAGES,massLanguages,languageLabel,massTimes,massEntryId} from './schedule.mjs?v=1.1.405';
import {openMassReport,showMassConfirmation} from './reporting.mjs?v=1.1.399';
import {massStillVisible,reachableRecommendation,orderChurchGroups} from './arrival.mjs?v=1.1.257';

const $=id=>document.getElementById(id);
const clockFormatKey='bag-day-mass-clock-format-v1';
const sortModeKey='bag-day-mass-sort-mode-v1';
function readPreference(key){
 try{return localStorage.getItem(key)}catch{return null}
}
function savePreference(key,value){
 try{localStorage.setItem(key,value)}catch{}
}
const days=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
const recommendationWindowMinutes=45;
let churches=[];
let schedulesLoaded=false;
let searchId=0;
let displayedMatches=[];
let nearbyChurches=[];
let displayedSearch=null;
let selectedChurchId='';
let displayedRecommendation=null;

function maltaNow(){
 if(window.BAG_DAY_TEST_CLOCK)return window.BAG_DAY_TEST_CLOCK.now().slice(0,16);
 return new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Malta',dateStyle:'short',timeStyle:'short'}).format(new Date()).replace(' ','T');
}
function displayDate(value){
 return new Intl.DateTimeFormat('en-GB',{weekday:'long',day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(value.slice(0,10)+'T12:00:00Z'));
}
function wallMinutes(value){
 const [date,time]=value.split('T');
 const [year,month,day]=date.split('-').map(Number);
 const [hour,minute]=time.slice(0,5).split(':').map(Number);
 return Date.UTC(year,month-1,day,hour,minute)/60000;
}
function followingDay(day){
 return new Date(Date.parse(day+'T00:00:00Z')+86400000).toISOString().slice(0,10);
}
function currentWallMinutes(){
 if(window.BAG_DAY_TEST_CLOCK?.active)return wallMinutes(maltaNow());
 return wallMinutes(maltaNow())+(Date.now()%60000)/60000;
}
function distanceKm(latitude,longitude,church){
 const radians=Math.PI/180;
 const halfLat=Math.sin((church.lat-latitude)*radians/2)**2;
 const halfLon=Math.sin((church.lon-longitude)*radians/2)**2;
 const arc=halfLat+Math.cos(latitude*radians)*Math.cos(church.lat*radians)*halfLon;
 return 12742*Math.asin(Math.sqrt(Math.min(1,arc)));
}
function isMassTime(time){return typeof time==='string'&&/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time)}
function localityKey(name){return String(name??'').toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replace(/ħ/g,'h').replace(/[^a-z0-9]/g,'')}
function hasMassData(church){
 if(!church||!Number.isFinite(church.lat)||!Number.isFinite(church.lon))return false;
 const hasTimes=times=>Array.isArray(times)&&times.some(isMassTime);
 return Object.values(church.schedules||{}).some(s=>s.enabled&&days.some(day=>hasTimes(s.times?.[day])))||Object.entries(church.exceptions??{}).some(([date,times])=>/^\d{4}-\d{2}-\d{2}$/.test(date)&&(date>=maltaNow().slice(0,10)||church.exceptionInfo?.[date]?.repeat)&&hasTimes(times));
}
function populateLocalities(){
 for(const locality of [...localityCentres].sort((a,b)=>a.name.localeCompare(b.name,'mt',{sensitivity:'base'}))){
  $('place').add(new Option(locality.name,locality.name));
 }
}
function dayTimes(church,date){
 return massTimes(church,date);
}
const timePresets={
 morning:{label:'Morning',from:2*60,to:14*60},
 evening:{label:'Evening',from:14*60,to:26*60},
 anytime:{label:'Anytime',from:0,to:1440}
};
function searchPreset(mode,from,to){
 if(mode!=='range')return timePresets[mode];
 const minutes=clock=>wallMinutes('1970-01-01T'+clock);
 return {label:from+'–'+to,from:minutes(from),to:minutes(to)+1};
}
function churchLink(href,label,text,mark){
 const link=document.createElement('a');
 link.className='church-link';
 link.href=href;
 link.target='_blank';
 link.rel='noopener noreferrer';
 link.setAttribute('aria-label',label);
 link.title=label;
 const action=document.createElement('span');
 action.className='church-link-mark';
 action.setAttribute('aria-hidden','true');
 action.innerHTML=mark||'';
 const labelText=document.createElement('span');
 labelText.className='church-link-text';
 labelText.textContent=text;
 link.append(labelText);
 if(mark)link.append(action);
 return link;
}
function directionsLink(church){
 const url='https://www.google.com/maps/dir/?api=1&travelmode=driving&destination='+church.lat+','+church.lon;
 return churchLink(url,church.locality+', directions to '+church.name,church.locality,'<svg class="church-directions-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="m22 2-7 20-4-9-9-4 20-7ZM22 2 11 13"/></svg>');
}
function churchWebsiteLink(church){
 const path=sacristanPaths[church.id];
 const value=path?'https://sacristan.io'+path:church.website;
 if(!value)return null;
 try{
  const url=new URL(value);
  if(url.origin!==(path?'https://sacristan.io':location.origin))return null;
  const destination=path?'church details on Sacristan':'church website';
  return churchLink(url.href,church.name+', '+destination,church.name, '<svg class="church-directions-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M13 4h7v7m0-7-10 10m8-1v6a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h6"/></svg>' );
 }catch{return null}
}
const cardDate=new Intl.DateTimeFormat('en-GB',{weekday:'short',day:'numeric',month:'short',timeZone:'UTC'});
function shortDate(value, includeYear=false){
 const date=new Date(value+'T12:00:00Z');
 const options={weekday:'short',day:'numeric',month:'short',timeZone:'UTC'};
 if(includeYear||value.slice(0,4)!==maltaNow().slice(0,4))options.year='numeric';
 return new Intl.DateTimeFormat('en-GB',options).format(date);
}
const cardDistance=new Intl.NumberFormat('en-GB',{maximumFractionDigits:2});
let show12HourTimes=readPreference(clockFormatKey)!=='24h';
function updateTimeToggle(button){
 const time=button.querySelector('time');
 const clock=time.dateTime.slice(11,16);
 const hour=Number(clock.slice(0,2));
 time.textContent=show12HourTimes?(hour%12||12)+clock.slice(2)+(hour<12?' AM':' PM'):clock;
 const action='Switch to '+(show12HourTimes?'24-hour time':'AM/PM');
 button.title=action;
 button.setAttribute('aria-label',time.textContent+'. '+action);
}
document.addEventListener('click',event=>{
 if(!event.target.closest('.church-time-toggle'))return;
 show12HourTimes=!show12HourTimes;
 savePreference(clockFormatKey,show12HourTimes?'12h':'24h');
 for(const button of document.querySelectorAll('.church-time-toggle'))updateTimeToggle(button);
});
const densityKey='bag-day-mass-church-view-v1';
let condensed=readPreference(densityKey)==='condensed';
let churchFrame=0;
function syncDensityButton(button){
 const action=condensed?'Expand all churches':'Collapse all churches';
 button.title=action;
 button.setAttribute('aria-label',action);
 button.setAttribute('aria-expanded',String(!condensed));
}
function trimChurchSpace(){
 const space=$('churchScrollSpace');
 if(!space.offsetHeight)return;
 // Keep only the blank space needed to hold the current viewport at the list end.
 const naturalHeight=document.documentElement.scrollHeight-space.offsetHeight;
 space.style.height=Math.max(0,Math.ceil(scrollY+document.documentElement.clientHeight-naturalHeight))+'px';
}
function stopChurchAnimation(keepSpace=false){
 cancelAnimationFrame(churchFrame);
 churchFrame=0;
 document.documentElement.classList.remove('resizing-churches');
 if(!keepSpace)$('churchScrollSpace').style.height='';
}
function toggleChurches(event){
 const anchor=event.currentTarget;
 const top=anchor.getBoundingClientRect().top;
 cancelAnimationFrame(churchFrame);
 condensed=!condensed;
 savePreference(densityKey,condensed?'condensed':'expanded');
 document.querySelectorAll('.church-density').forEach(syncDensityButton);
 const extras=[...document.querySelectorAll('.church-extra')];
 if(!extras.length)return;
 const heights=extras.map(el=>el.getBoundingClientRect().height);
 document.documentElement.classList.add('resizing-churches');
 // Allow the browser to scroll past the new end while cards below the anchor shrink.
 $('churchScrollSpace').style.height=innerHeight+'px';
 for(const el of extras){
  el.hidden=false;
  el.inert=condensed;
  el.style.height='auto';
 }
 const targets=extras.map(el=>condensed?0:el.getBoundingClientRect().height);
 document.querySelectorAll('.church-more').forEach(el=>el.hidden=!condensed);
 const start=performance.now();
 function step(now){
  const progress=reducedMotion.matches?1:Math.min(1,Math.max(0,(now-start)/260));
  const eased=progress*progress*(3-2*progress);
  extras.forEach((el,i)=>{
   el.style.height=progress===1?'':(heights[i]+(targets[i]-heights[i])*eased)+'px';
   if(progress===1)el.hidden=condensed;
  });
  const shift=anchor.getBoundingClientRect().top-top;
  if(Math.abs(shift)>=0.5)window.scrollBy({top:shift,behavior:'instant'});
  if(progress<1)churchFrame=requestAnimationFrame(step);
  else{
   churchFrame=0;
   trimChurchSpace();
   document.documentElement.classList.remove('resizing-churches');
  }
 }
 step(start);
}
window.addEventListener('scroll',()=>{if(!churchFrame)trimChurchSpace()},{passive:true});
window.addEventListener('resize',()=>{if(!churchFrame)trimChurchSpace()});
function churchRow(results,now){
 const result=results[0];
 const showDates=results.some(mass=>mass.time.slice(0,10)!==displayedSearch.start);
 const church=result.church;
 const card=document.createElement('article');
 card.className='church-row';
 card.dataset.churchId=church.id;
 const title=document.createElement('h3');
 title.className='church-name';
 const website=churchWebsiteLink(church);
 title.title=church.name;
 if(website)title.append(website);
 else{
  const name=document.createElement('span');
  name.className='church-link-text';
  name.textContent=church.name;
  title.append(name);
 }
 if(/^\d{4}-\d{2}-\d{2}$/.test(church.confirmation?.date||'')&&Number.isFinite(Date.parse(church.confirmation.date))){
  title.classList.add('church-confirmed');
  const badge=document.createElement('button');
  badge.type='button';
  badge.className='church-confirmation';
  badge.setAttribute('aria-label','Mass schedule confirmed by the church');
  badge.setAttribute('aria-haspopup','dialog');
  badge.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/></svg>';
  badge.onclick=()=>showMassConfirmation(church.confirmation.date);
  title.append(badge);
 }

 const schedule=document.createElement('div');
 schedule.className='church-times';
 if($('sortMode').value==='church'){
  const button=document.createElement('button');
  button.type='button';
  button.className='church-density';
  button.setAttribute('aria-controls','results');
  syncDensityButton(button);
  button.onclick=toggleChurches;
  title.append(button);
 }
 let container=schedule;
 const today=now.slice(0,10);
 const tomorrow=new Date(Date.parse(today+'T00:00:00Z')+86400000).toISOString().slice(0,10);
 const current=wallMinutes(now);
 let day='', times;
 for(const mass of results){
  const date=mass.time.slice(0,10),clock=mass.time.slice(11,16);
  // Keep the first occurrence visible while the remaining days and times slide away.
  if(mass===results[1]){
   container=document.createElement('div');
   container.className='church-extra';
   container.hidden=condensed;
   container.inert=condensed;
   schedule.append(container);
   times=null;
  }
  if(date!==day||!times){
   const dateHeading=document.createElement('span');
   dateHeading.className='church-date';
   const dateLabel=date===today?'Today, ':date===tomorrow?'Tomorrow, ':'';
   dateHeading.textContent=dateLabel+cardDate.format(new Date(date+'T12:00:00Z'));
   times=document.createElement('ul');
   times.className='church-day';
   if(showDates&&date!==day)container.append(dateHeading);
   container.append(times);
  }
  const row=document.createElement('li');
  row.className='church-time-row';
  day=date;
  const time=document.createElement('time');
  time.dateTime=mass.time;
  const timeToggle=document.createElement('button');
  timeToggle.type='button';
  timeToggle.className='church-time-toggle';
  timeToggle.append(time);
  updateTimeToggle(timeToggle);
  const offset=mass.minutes-current;
  const hasStarted=date===today&&offset<0;
  row.append(timeToggle);
  if(mass.languages.length===1&&mass.languages[0]==='mt')timeToggle.setAttribute('aria-description',languageLabel(mass.languages));
  else{
   const language=document.createElement('span');
   language.className='church-time-language';
   language.textContent=languageLabel(mass.languages);
   row.append(language);
  }
  if(mass===result&&results.length>1){
   const more=document.createElement('button');
   more.type='button';
   more.className='church-more';
   more.textContent='+'+(results.length-1)+' more';
   more.hidden=!condensed;
   more.setAttribute('aria-label',more.textContent+(results.length===2?' Mass at ':' Masses at ')+church.name+'. Expand all churches');
   more.onclick=event=>{
    const toggle=title.querySelector('.church-density');
    if(!condensed||!toggle)return;
    if(event.detail===0)toggle.focus({preventScroll:true});
    toggle.click();
   };
   row.append(more);
  }
  if(hasStarted){
   const started=document.createElement('span');
   started.className='started';
   const minutesAgo=Math.ceil(-offset);
   started.textContent='Started '+minutesAgo+' min ago';
   row.append(started);
  }
  if(mass.entryId&&church.reportingEnabled===true){
   row.classList.add('church-time-reportable');
   const flag=document.createElement('button');
   flag.type='button';
   flag.className='church-report-flag';
   flag.setAttribute('aria-label','Report an incorrect Mass time at '+church.name+' at '+clock);
   flag.setAttribute('aria-haspopup','dialog');
   flag.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 21V4m0 1c5-4 9 4 14 0v10c-5 4-9-4-14 0"/></svg>';
   flag.onclick=()=>openMassReport({churchId:church.id,churchName:church.name,entryId:mass.entryId,time:clock,displayTime:time.textContent,occurrenceDate:date,viewedDate:displayedSearch.start});
   row.append(flag);
  }
  if(clock==='00:00'){
   const note=document.createElement('span');
   note.className='church-time-note';
   note.textContent='Midnight Mass';
   row.append(note);
  }
  times.append(row);
 }
 // Single-Mass cards use the same anchored animation for an empty 10px reveal.
 if(results.length===1&&$('sortMode').value==='church'){
  const space=document.createElement('div');
  space.className='church-extra';
  space.hidden=condensed;
  space.setAttribute('aria-hidden','true');
  schedule.append(space);
 }
 const locationStrip=document.createElement('div');
 locationStrip.className='church-location';
 const meta=document.createElement('p');
 meta.className='church-meta';
 fillLocation(meta,result);
 locationStrip.append(meta);
 card.append(title,schedule,locationStrip);
 return card;
}
function fillLocation(meta,result){
 meta.replaceChildren();
 const church=result.church;
 const locality=document.createElement('strong');
 const directions=Number.isFinite(church.lat)&&Number.isFinite(church.lon)?directionsLink(church):null;
 locality.append(directions||church.locality);
 meta.append(locality);
 if(directions&&Number.isFinite(result.distance)){
  const distanceText=cardDistance.format(result.distance)+' km from you';
  const separator=document.createElement('span');
  separator.textContent='·';
  separator.setAttribute('aria-hidden','true');
  const distance=churchLink(directions.href,distanceText+', directions to '+church.name,distanceText);
  distance.className='church-distance';
  meta.append(separator,distance);
 }
}
function clearResults(){
 stopChurchAnimation();
 $('expandSearch').close();
 $('recommendation').replaceChildren();$('recommendation').hidden=true;
 $('results').replaceChildren();$('upcoming').hidden=true;
 $('resultCount').hidden=true;
 displayedMatches=[];displayedSearch=null;displayedRecommendation=null;
 $('emptySearch').hidden=true;
 $('resultsToolbar').hidden=true;
 $('churchSelectionNotice').hidden=true;
}
function fitCardDistances(){
 const buttons=[...document.querySelectorAll('.church-distance')];
 for(const button of buttons)button.style.removeProperty('font-size');
 const sizes=buttons.map(button=>{
  if(!button.clientWidth||button.scrollWidth<=button.clientWidth)return null;
  const normalSize=parseFloat(getComputedStyle(button).fontSize);
  return Math.max(12,Math.floor(normalSize*button.clientWidth/button.scrollWidth*10)/10);
 });
 buttons.forEach((button,index)=>{
  if(sizes[index]!==null)button.style.fontSize=sizes[index]+'px';
 });
}
window.addEventListener('resize',fitCardDistances);
function hasPublishedMass(church){
 return Object.values(church.schedules||{}).some(rule=>rule.enabled&&Object.values(rule.times||{}).some(times=>times.length))||
  Object.values(church.exceptions||{}).some(times=>times.length)||
  church.monthly?.some(rule=>!rule.suspended&&rule.times?.length);
}
function churchesForSearch(locality,coordinates,radius){
 const choices=new Map();
 const key=localityKey(locality);
 for(const church of churches){
  if(!church||!hasPublishedMass(church))continue;
  if(locality&&localityKey(church.locality)!==key)continue;
  const distance=coordinates&&Number.isFinite(church.lat)&&Number.isFinite(church.lon)
   ?distanceKm(coordinates.latitude,coordinates.longitude,church):null;
  if(locality||(distance!==null&&distance<=radius))choices.set(church.id,{church,distance});
 }
 return [...choices.values()];
}
function syncChurchFilter(){
 const choices=[...nearbyChurches].sort((a,b)=>a.church.name.localeCompare(b.church.name)||a.church.locality.localeCompare(b.church.locality));
 const selected=choices.find(({church})=>church.id===selectedChurchId)?.church;
 const names=new Map();
 for(const {church} of choices)names.set(church.name,(names.get(church.name)||0)+1);
 const options=[new Option('All churches ('+choices.length+')',''),...choices.map(({church,distance})=>new Option(
  church.name+(names.get(church.name)>1?' · '+church.locality:'')+(distance===null?'':' · '+distance.toFixed(2)+' km'),church.id))];
 const select=$('churchFilter');
 // Keep the native picker stable during clock updates when choices do not change.
 if(select.options.length!==options.length||options.some((option,index)=>option.value!==select.options[index]?.value||option.text!==select.options[index]?.text))select.replaceChildren(...options);
 select.value=selectedChurchId;
 select.disabled=!choices.length;
 $('clearChurchFilter').hidden=!selectedChurchId;
 $('churchFilterBar').hidden=false;
 $('resultsToolbar').hidden=false;
 syncRibbonSummary(selected?.name);
}
function startingSoonApplies(search,currentMinute){
 if(!search||!search.hasPosition)return false;
 const midnight=wallMinutes(search.start+'T00:00');
 const first=midnight+search.preset.from;
 // Anytime includes the following midnight Mass, as in the main results.
 const last=midnight+search.preset.to-(search.mode==='anytime'?0:1);
 return first<=currentMinute+recommendationWindowMinutes&&last>currentMinute;
}
function renderChurchResults(keepSpace=false){
 if(!displayedSearch)return;
 const currentMinute=currentWallMinutes();
 const now=maltaNow();
 displayedMatches=displayedMatches.filter(row=>massStillVisible(row.minutes,currentMinute));
 const matches=displayedMatches;
 const recommendIfSoon=matches.length>0&&startingSoonApplies(displayedSearch,currentMinute);
 displayedRecommendation=recommendIfSoon?reachableRecommendation(matches,currentMinute,recommendationWindowMinutes):null;
 syncChurchFilter();
 const visibleMatches=selectedChurchId?matches.filter(row=>row.church.id===selectedChurchId):matches;
 const recommendation=selectedChurchId?(recommendIfSoon?reachableRecommendation(visibleMatches,currentMinute,recommendationWindowMinutes):null):displayedRecommendation;
 // Count before splitting out Starting Soon so each occurrence contributes once.
 const count=$('resultCount');
 const total=visibleMatches.length;
 const places=new Set(visibleMatches.map(row=>row.church.id)).size;
 const eligible=nearbyChurches.length;
 const subset=!selectedChurchId&&places<eligible;
 const summary=total?total+(total===1?' Mass':' Masses')+' at '+places+
  (subset?' of '+eligible+' churches':places===1?' church':' churches'):'';
 if(count.textContent!==summary)count.textContent=summary;
 count.hidden=!total;
 const byChurch=$('sortMode').value==='church';
 const byTime=(a,b)=>a.time.localeCompare(b.time)||a.distance-b.distance;
 $('status').textContent='';
 renderEmptySearch(total,now,currentMinute);
 stopChurchAnimation(keepSpace);
 const panel=$('recommendation');
 panel.replaceChildren();
 $('results').replaceChildren();
 panel.hidden=!recommendation;
 if(recommendation){
  const header=document.createElement('header');
  header.className='recommendation-header';
  const title=document.createElement('h2');
  title.id='startingSoonTitle';
  title.textContent='Starting Soon';
  header.append(title);
  panel.append(header);
  const minutes=Math.ceil(recommendation.minutes-currentMinute);
  const countdown=document.createElement('span');
  countdown.className='recommendation-countdown';
  countdown.textContent='In '+minutes+' min';
  header.append(countdown);
  panel.append(churchRow([recommendation],now));
 }
 const remaining=visibleMatches.filter(result=>result!==recommendation);
 $('sortMode').hidden=!nearbyChurches.length;
 if(!remaining.length){$('upcoming').hidden=true;fitCardDistances();return}
 if($('sortMode').value==='distance')remaining.sort((a,b)=>a.distance-b.distance||a.time.localeCompare(b.time));
 else remaining.sort(byTime);
 $('upcoming').setAttribute('aria-label',recommendation?'Other Masses':'Masses');
 if(byChurch){
  const groups=new Map();
  for(const result of remaining){
   if(!groups.has(result.church.id))groups.set(result.church.id,[]);
   groups.get(result.church.id).push(result);
  }
  const baseline=recommendIfSoon?currentMinute:wallMinutes(displayedSearch.start+'T00:00');
  const sorted=orderChurchGroups([...groups.values()],baseline);
  for(const group of sorted)$('results').append(churchRow(group,now));
 }else{
  for(const result of remaining)$('results').append(churchRow([result],now));
 }
 $('upcoming').hidden=false;
 fitCardDistances();
}
function canShowTomorrow(now,currentMinute){
 const start=displayedSearch?.start;
 return start===now.slice(0,10)&&!displayedMatches.length&&currentMinute>wallMinutes(start+'T19:00');
}
function canSearchEvening(now,currentMinute){
 const search=displayedSearch;
 return search?.start===now.slice(0,10)&&search.mode==='morning'&&!displayedMatches.length&&
  currentMinute>=wallMinutes(search.start+'T00:00')+timePresets.morning.to;
}
function emptyAdvice(search,now,currentMinute){
 const {start,locality,radius,mode,languageCode,occurrences,preset}=search;
 const selected=nearbyChurches.find(row=>row.church.id===selectedChurchId)?.church;
 const area=selected?'at '+selected.name:locality?'in '+locality:'within '+radius+' km';
 const today=start===now.slice(0,10);
 const when=today?'today':start===followingDay(now.slice(0,10))?'tomorrow':'on '+shortDate(start,true);
 if(!nearbyChurches.length)return {text:locality?"We haven't added churches in "+locality+" yet.":'No churches with published Mass times '+area+'.'};
 const midnight=wallMinutes(start+'T00:00');
 const inWindow=(row,window)=>row.minutes>=midnight+window.from&&row.minutes<midnight+window.to;
 const forDay=row=>inWindow(row,timePresets.anytime)||row.minutes===midnight+1440;
 const inChurch=row=>!selected||row.church.id===selected.id;
 const inLanguage=row=>!languageCode||row.languages.includes(languageCode);
 const visible=row=>massStillVisible(row.minutes,currentMinute);
 const scheduled=occurrences.filter(row=>inChurch(row)&&forDay(row));
 const remaining=occurrences.filter(row=>inChurch(row)&&visible(row));
 if(remaining.some(row=>inLanguage(row)&&inWindow(row,timePresets.evening))&&mode==='morning'){
  return {text:'No '+(today?'upcoming ':'')+'morning Masses '+area+' '+when+'.',action:'evening',label:'Show evening Masses'};
 }
 if(mode!=='anytime'&&remaining.some(row=>inLanguage(row)&&forDay(row))){
  return {text:'No matching Masses '+area+' '+when+' · '+preset.label+'.',action:'anytime',label:'Show all times'};
 }
 if(languageCode&&remaining.some(row=>inWindow(row,preset)||(mode==='anytime'&&forDay(row)))){
  return {text:'No matching Masses in '+search.language+' '+area+' '+when+'.',action:'language',label:'Show all languages'};
 }
 if(selected&&displayedMatches.length)return {text:'No matching Masses '+area+' '+when+'.',action:'church',label:'Show all churches'};
 if(today&&scheduled.length&&!scheduled.some(visible)&&!remaining.some(row=>inWindow(row,preset))){
  return {text:'No more Masses '+area+' today.',action:'tomorrow',label:'Check tomorrow'};
 }
 if(!scheduled.length&&!remaining.some(row=>inWindow(row,preset)))return {text:'No Mass times listed '+area+' '+when+'.'};
 return {text:'No Masses '+area+' match these filters '+when+'.'};
}
function renderEmptySearch(matchCount,now,currentMinute){
 const panel=$('emptySearch'),button=$('adjustEmptySearch');
 panel.hidden=!!matchCount;
 button.hidden=true;
 if(panel.hidden)return;
 const search=displayedSearch;
 const advice=emptyAdvice(search,now,currentMinute);
 panel.classList.toggle('no-coverage',!!search.locality&&!nearbyChurches.length);
 $('emptySearchMessage').textContent=advice.text;
 const criteria=[search.preset.label,search.language].filter(Boolean).join(' · ');
 $('emptySearchFilters').textContent=search.language&&!advice.text.includes(search.language)?search.language:'';
 button.hidden=!advice.action;
 button.textContent=advice.label||'';
 button.dataset.action=advice.action||'';
 $('expandSearchFilters').textContent='Filters: '+[shortDate(search.start,true),criteria].join(' · ');
 $('expandSearchTitle').textContent='No matching Masses within '+search.radius+' km';
 $('expandSearchCriteria').textContent='Searched from '+search.originLabel;
}
$('adjustEmptySearch').addEventListener('click',async()=>{
 if(searchInProgress||hasPendingQuickFilters()||!displayedSearch)return;
 const action=$('adjustEmptySearch').dataset.action;
 if(action==='church'){
  selectedChurchId='';
  renderChurchResults();saveSearch();
 }else{
  if(action==='tomorrow')$('searchDate').value=displayedSearch.nextDay;
  else if(action==='language')$('language').value='';
  else if(action==='evening'||action==='anytime')setTimeMode(action);
  else return;
  updateSearchControls();
  await search();
 }
 if(!$('expandSearch').open)$('ribbonToggle').focus({preventScroll:true});
});
function nextExpansionRadius(radius){
 return [5,10].find(distance=>distance>radius);
}
let lastExpansionCriteria='';
function offerSearchExpansion(){
 const dialog=$('expandSearch');
 if(selectedChurchId||!$('adjustEmptySearch').hidden||searchInProgress||!displayedSearch||displayedSearch.locality||displayedMatches.length||hasPendingQuickFilters()||
    ['settingsBackdrop','pickerBackdrop','timeModalBackdrop','localityPickerBackdrop'].some(id=>!$(id).hidden))return;
 const search=displayedSearch;
 const now=maltaNow(),current=currentWallMinutes();
 const eveningAvailable=canSearchEvening(now,current);
 const radius=eveningAvailable?undefined:nextExpansionRadius(search.radius);
 const tomorrowAvailable=canShowTomorrow(now,current);
 const offerKey=JSON.stringify([search.start,search.radius,search.originLabel,search.locality,search.language,search.preset.label,tomorrowAvailable,eveningAvailable]);
 if(!radius&&!tomorrowAvailable&&!eveningAvailable){
  if(dialog.open)dialog.close();
  return;
 }
 if(offerKey===lastExpansionCriteria)return;
 lastExpansionCriteria=offerKey;
 $('expandSearchRadius').hidden=!radius;
 if(radius){
  const tomorrowMorning=search.mode==='morning'&&search.start===followingDay(now.slice(0,10));
  $('expandRadiusLabel').textContent=(tomorrowMorning?'Try tomorrow morning within ':'Try to find a mass within ')+radius+' km';
 }
 $('seeTomorrowInDialog').hidden=!tomorrowAvailable;
 $('searchEveningInDialog').hidden=!eveningAvailable;
 if(!dialog.open)dialog.showModal();
}
$('expandSearch').addEventListener('close',()=>{
 if(searchInProgress||$('expandSearch').open)return;
 $('context').focus();
});
$('expandSearchClose').addEventListener('click',()=>$('expandSearch').close());
async function revealTomorrow(){
 if(searchInProgress||!canShowTomorrow(maltaNow(),currentWallMinutes()))return;
 const {nextDay}=displayedSearch;
 $('searchDate').value=nextDay;
 setTimeMode('morning');
 quickDateDraft=null;
 quickTimeDraft=null;
 updateSearchControls();
 $('expandSearch').close();
 await search();
 if(!$('expandSearch').open)$('ribbonToggle').focus();
}
$('seeTomorrowInDialog').addEventListener('click',revealTomorrow);
function searchThisEvening(){
 if(searchInProgress||!canSearchEvening(maltaNow(),currentWallMinutes()))return;
 setTimeMode('evening');
 quickTimeDraft=null;
 updateSearchControls();
 $('expandSearch').close();
 void search();
}
$('searchEveningInDialog').addEventListener('click',searchThisEvening);
$('expandSearchRadius').addEventListener('click',()=>{
 if(searchInProgress||!displayedSearch)return;
 if(!displayedSearch||displayedSearch.locality)return;
 const radius=nextExpansionRadius(displayedSearch.radius);
 if(!radius)return;
 $('radius').value=pageRadius.value=String(radius);
 updateSearchControls();
 $('expandSearch').close();
 void search({wideningRadius:radius});
});
function nearestLocality(latitude,longitude){
 return localityCentres.map(locality=>({locality,distance:distanceKm(latitude,longitude,{lat:locality.latitude,lon:locality.longitude})})).sort((a,b)=>a.distance-b.distance)[0]?.locality.name;
}
const homeKey='bag-day-locality-v1';
let homeArea=savedHomeLocality()?.name||'Żejtun';
let lastArea=homeArea;
const locationSwitch=$('locationSwitch');
const locationDialog=$('locationDialog');
let progress=0,settling=0,drag=null,manualChoice=false;
function inGpsMode(){return locationSwitch.hasAttribute('data-gps')}
function paintSplit(value){
 progress=Math.min(1,Math.max(0,value));
 locationSwitch.style.setProperty('--progress',progress);
 locationSwitch.classList.toggle('preview-gps',progress>=.6);
}
function settleSplit(target=Number(inGpsMode())){
 cancelAnimationFrame(settling);
 if(reducedMotion.matches||target===progress){paintSplit(target);return}
 const from=progress,start=performance.now();
 function frame(now){
  const t=Math.max(0,Math.min(1,(now-start)/300));
  // Critically damped ease, normalised so the divider lands exactly at its stop.
  const ease=(1-(1+7*t)*Math.exp(-7*t))/(1-8*Math.exp(-7));
  paintSplit(from+(target-from)*ease);
  if(t<1)settling=requestAnimationFrame(frame);
 }
 settling=requestAnimationFrame(frame);
}
function updateContext(locality){
 if(locality)lastArea=locality;
 $('searchLocality').textContent=lastArea;
 $('homeMark').toggleAttribute('hidden',lastArea!==homeArea);
 $('context').setAttribute('aria-pressed',String(!!locality));
 $('context').setAttribute('aria-label',locality?'Choose locality, '+lastArea:'Return to '+lastArea);
 $('locationHandle').setAttribute('aria-label',locality?'Switch to My Location':'Return to '+lastArea);
 $('context').title=lastArea;
 $('gpsMode').setAttribute('aria-pressed',String(!locality));
 locationSwitch.toggleAttribute('data-gps',!locality);
 $('locationRadius').inert=!!locality;
 setGpsIndicator(gpsCoordinates?'confirmed':gpsRequest?'searching':'unavailable');
 if(!drag?.active)settleSplit();
}
function showLocationDialog(detected=''){
 manualChoice=true;
 const radius=$('radius').value+' km';
 const ready=!!gpsCoordinates;
 $('locationTitle').textContent=detected?'Near '+detected+'?':ready?'Switch to My Location?':gpsRequest?'Finding your location…':'GPS unavailable';
 $('locationMessage').textContent=detected?'Your home locality is '+homeArea+'. Your GPS position appears to be near '+detected+'. Where would you like to search?':
  ready?'Show churches within '+radius+' of your current location, including neighbouring localities.':
  gpsRequest?'You can keep browsing while we check your location.':'Enable location services and allow location access for this site, then try again.';
 $('stayLocal').textContent='Stay in '+lastArea;
 $('chooseDetected').hidden=!detected;
 $('chooseDetected').textContent=detected+' churches only';
 $('confirmGps').textContent=ready?(detected?'My Location · Within '+radius:'Switch to My Location'):'Try again';
 $('confirmGps').disabled=!!gpsRequest;
 if(!locationDialog.open)locationDialog.showModal();
}
$('locationClose').onclick=$('stayLocal').onclick=()=>locationDialog.close();
const homeDialog=$('homeDialog');
for(const dialog of [locationDialog,homeDialog])dialog.addEventListener('click',event=>{
 if(event.target!==dialog)return;
 const r=dialog.getBoundingClientRect();
 if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)dialog.close();
});
locationDialog.addEventListener('close',()=>settleSplit());
$('chooseDetected').onclick=()=>{
 const area=nearestLocality(gpsCoordinates.latitude,gpsCoordinates.longitude);
 locationDialog.close();
 searchFromShortcut(area);
};
$('confirmGps').onclick=()=>{
 locationDialog.close();
 if(gpsCoordinates){
  if(!$('settingsBackdrop').hidden)search({fromSettings:true});
  else searchFromShortcut('');
 }
 else{gpsAllowed=true;void locateInBackground(true)}
};
function requestLocationMode(){
 if(searchInProgress||hasPendingQuickFilters())return;
 if(inGpsMode()){settleSplit();return}
 if(gpsCoordinates){searchFromShortcut('');return}
 showLocationDialog();
}
$('gpsMode').onclick=requestLocationMode;
function switchDirectly(){
 if(searchInProgress||hasPendingQuickFilters())return;
 if(!gpsCoordinates){requestLocationMode();return}
 searchFromShortcut(inGpsMode()?lastArea:'');
}
$('locationHandle').onclick=switchDirectly;
let blockSwitchClick=false;
locationSwitch.addEventListener('click',event=>{
 if(blockSwitchClick&&event.detail){event.preventDefault();event.stopImmediatePropagation()}
},true);
locationSwitch.addEventListener('pointerdown',event=>{
 if(!event.isPrimary||event.button!==0)return;
 blockSwitchClick=false;
 if(searchInProgress||hasPendingQuickFilters()||event.target.closest('#locationRadius select'))return;
 // Match the resting and expanded column widths in #locationSwitch.
 const width=locationSwitch.clientWidth;
 drag={id:event.pointerId,x:event.clientX,y:event.clientY,start:progress,travel:width-$('locationHandle').offsetWidth-Math.max(82,width*.26)-width*.22,active:false};
});
window.addEventListener('pointermove',event=>{
 if(drag?.id!==event.pointerId)return;
 const dx=event.clientX-drag.x,dy=event.clientY-drag.y;
 if(!drag.active){
  if(Math.max(Math.abs(dx),Math.abs(dy))<5)return;
  if(Math.abs(dy)>Math.abs(dx)){drag=null;return}
  cancelAnimationFrame(settling);
  drag.active=blockSwitchClick=true;
  locationSwitch.classList.add('dragging');
  locationSwitch.setPointerCapture(event.pointerId);
 }
 if(gpsCoordinates)paintSplit(drag.start-dx/drag.travel);
});
function endDrag(event){
 // Touch pointers initially belong to the child button. Ignore its capture
 // loss when transferring the gesture to the whole switch.
 if(event.type==='lostpointercapture'&&event.target!==locationSwitch)return;
 if(drag?.id!==event.pointerId)return;
 const current=drag;
 drag=null;
 if(!current.active)return;
 locationSwitch.classList.remove('dragging');
 if(event.type==='pointerup'){
  if(gpsCoordinates){
   paintSplit(current.start+(current.x-event.clientX)/current.travel);
   if(inGpsMode()?progress<.5:progress>.5){switchDirectly();return}
  }
 }
 settleSplit();
}
for(const type of ['pointerup','pointercancel','lostpointercapture'])window.addEventListener(type,endDrag);
function syncRibbonSummary(churchName){
 if(!displayedSearch)return;
 const {start,preset,radius,language,customLocation,mode,originLocality}=displayedSearch;
 const today=maltaNow().slice(0,10);
 const date=start===today?'Today':start===followingDay(today)?'Tomorrow · '+shortDate(start):shortDate(start,true);
 const summary=$('searchSummary');
 const dateText=document.createElement('strong');
 dateText.className='search-summary-date';
 dateText.textContent=date;
 summary.replaceChildren(dateText,' · '+[originLocality,preset.label,!customLocation&&radius+'\u00a0km',language,churchName].filter(Boolean).join(' · '));
 const custom=(customLocation&&originLocality!==homeArea)||start!==today||mode!=='anytime'||
  (!customLocation&&radius!==defaultRadius)||!!language||!!churchName;
 $('ribbonToggle').closest('.search-criteria').classList.toggle('has-custom-filters',custom);
 fitSearchSummary();
}

function fitSearchSummary(){
 const summary=$('searchSummary');
 summary.style.fontSize='';
 if(!summary.clientWidth)return;
 summary.style.whiteSpace='nowrap';
 if(summary.scrollWidth>summary.clientWidth){
  // Find the largest fitting quarter-pixel size, then allow wrapping at the floor.
  let low=48,high=Math.floor(parseFloat(getComputedStyle(summary).fontSize)*4);
  while(low<high){
   const mid=Math.ceil((low+high)/2);
   summary.style.fontSize=mid/4+'px';
   if(summary.scrollWidth<=summary.clientWidth)low=mid;
   else high=mid-1;
  }
  summary.style.fontSize=low/4+'px';
 }
 summary.style.whiteSpace='';
}
let summaryWidth=0;
new ResizeObserver(([entry])=>{
 if(summaryWidth===entry.contentRect.width)return;
 summaryWidth=entry.contentRect.width;
 fitSearchSummary();
}).observe($('searchSummary'));
document.fonts.ready.then(fitSearchSummary);

function setGpsIndicator(state){
 const indicator=$('searchGps');
 indicator.replaceChildren();
 indicator.dataset.gpsState=state;
 $('gpsDetail').textContent=state==='confirmed'?'My Loc\u2026':state==='searching'?'Locating…':'GPS off';
 const detected=state==='confirmed'?nearestLocality(gpsCoordinates.latitude,gpsCoordinates.longitude):'';
 $('gpsLocality').textContent=detected;
 const description=['My Location',detected,state==='confirmed'?$('radius').value+' km':$('gpsDetail').textContent].filter(Boolean);
 $('gpsMode').setAttribute('aria-label',description.join(', '));
 $('gpsMode').title=description.join(' · ');
 const labels={searching:'Searching for GPS',confirmed:'Using GPS location',unavailable:'Location unavailable'};
 indicator.title=labels[state];
 indicator.setAttribute('role','img');
 indicator.setAttribute('aria-label',labels[state]);
 if(state==='searching'){
  indicator.innerHTML='<span class="gps-searching"><span class="gps-radar" aria-hidden="true"></span></span>';
  return;
 }
 const symbol='<circle cx="12" cy="12" r="8"/><path d="M12 1v4m0 14v4M1 12h4m14 0h4"/>'+
   (state==='confirmed'?'<circle cx="12" cy="12" r="2.5" fill="currentColor"/>':'<path d="M3 3l18 18"/>');
 indicator.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">'+symbol+'</svg>';
}

const timeOptions=[...document.querySelectorAll('input[name=timePreset]')];
function selectedTimeMode(){return timeOptions.find(option=>option.checked).value}
function setTimeMode(mode){timeOptions.find(option=>option.value===mode).checked=true}
function filterValues(){
 return {place:$('place').value,date:$('searchDate').value,radius:$('radius').value,language:$('language').value,
  mode:selectedTimeMode(),from:$('rangeFrom').value,to:$('rangeTo').value};
}
function syncFilterControls(){
 $('applySearch').disabled=!$('rangeError').hidden;
 $('refreshMasses').disabled=!hasSearchLocation();
 $('place').options[0].disabled=!gpsCoordinates;
 $('settingsRadiusAll').disabled=Number($('radius').value)===maximumRadius;
 $('resetSearch').classList.toggle('changed',$('place').value!==homeArea||!!$('searchDate').value||selectedTimeMode()!=='anytime'||Number($('radius').value)!==defaultRadius||!!$('language').value);

 $('openLocalityPicker').textContent=$('place').selectedOptions[0]?.textContent||'Choose a locality';
 const locality=$('place').value;
 $('radius').closest('.field').hidden=!!locality;
 $('localityHint').textContent=locality?'Only churches in '+locality+'.':'Search by distance from your GPS location.';
}
let settingsSnapshot=null;
let settingsReturnFocus=null;
let gpsCoordinates=null;
let gpsRequest=null;
const gpsPreference='bag-day-mass-gps-v1';
// Honour an earlier opt-out until My Location is explicitly chosen for this visit.
let gpsAllowed=readPreference(gpsPreference)!=='false';
function hasSearchLocation(){
 return !!$('place').value||!!gpsCoordinates;
}
function requestGps(){
 if(gpsRequest)return gpsRequest;
 setGpsIndicator('searching');
 gpsRequest=new Promise((resolve,reject)=>{
  navigator.geolocation.getCurrentPosition(({coords})=>resolve(coords),reject,{timeout:10000,maximumAge:0});
 }).then(coords=>Number.isFinite(coords.latitude)&&Number.isFinite(coords.longitude)?coords:null).catch(()=>null)
 .finally(()=>{gpsRequest=null});
 return gpsRequest;
}
function updateDistances(){
 if(!displayedSearch?.locality||!gpsCoordinates)return;
 const distances=new Map();
 for(const entry of nearbyChurches){
  const c=entry.church;
  if(!Number.isFinite(c.lat)||!Number.isFinite(c.lon))continue;
  entry.distance=distanceKm(gpsCoordinates.latitude,gpsCoordinates.longitude,c);
  distances.set(c.id,entry.distance);
 }
 for(const row of displayedMatches)row.distance=distances.get(row.church.id)??null;
 displayedSearch.hasPosition=true;
 $('sortMode').querySelector('[value=distance]').disabled=false;
 syncChurchFilter();
 // Leave card order, keyboard focus and the current scroll anchor alone.
 for(const card of document.querySelectorAll('.church-row')){
  const row=displayedMatches.find(item=>String(item.church.id)===card.dataset.churchId);
  if(row)fillLocation(card.querySelector('.church-meta'),row);
 }
 fitCardDistances();
}
async function locateInBackground(retry=false){
 if(!gpsAllowed||gpsRequest||gpsCoordinates)return;
 const coords=await requestGps();
 gpsCoordinates=coords;
 setGpsIndicator(coords?'confirmed':'unavailable');
 if(coords){
  $('place').options[0].disabled=false;
  updateDistances();
 }
 if(locationDialog.open){showLocationDialog();return}
 if(document.hidden||searchInProgress||drag||hasPendingQuickFilters()||document.querySelector('dialog[open]')||locationSwitch.closest('[inert]'))return;
 if(retry){showLocationDialog();return}
 // Locality centres are estimates, not boundary polygons. Suppress ambiguous fixes.
 if(!coords||manualChoice||displayedSearch?.locality!==homeArea||coords.accuracy>500)return;
 const closest=localityCentres.map(area=>({area,d:distanceKm(coords.latitude,coords.longitude,{lat:area.latitude,lon:area.longitude})})).sort((a,b)=>a.d-b.d);
 if(closest[0].area.name===homeArea||closest[0].d>5||closest[1].d-closest[0].d<Math.max(.15,2*coords.accuracy/1000))return;
 showLocationDialog(closest[0].area.name);
}
function syncModalState(){
 const active=!$('localityPickerBackdrop').hidden?'localityPickerBackdrop':!$('timeModalBackdrop').hidden?'timeModalBackdrop':!$('pickerBackdrop').hidden?'pickerBackdrop':!$('settingsBackdrop').hidden?'settingsBackdrop':null;
 const locked=document.body.classList.contains('radius-locked');
 document.body.style.overflow=active?'hidden':'';
 for(const child of document.body.children)child.inert=active?child.id!==active&&child.id!=='locationDialog'&&child.id!=='homeDialog':locked&&quickFilterBackdrop.has(child);
 $('searchRibbon').inert=!!active||$('searchRibbon').hasAttribute('data-folded');
 $('context').inert=locked;
 $('gpsMode').inert=locked;
 $('locationHandle').inert=locked;
 $('ribbonToggle').inert=locked;
 for(const item of $('resultsToolbar').children)item.inert=locked;
 for(const group of [locationSwitch,$('resultsToolbar')]){
  if(locked){group.tabIndex=0;group.setAttribute('aria-description','Please press Apply first.')}
  else{group.removeAttribute('tabindex');group.removeAttribute('aria-description')}
 }
 if(!locked||active)hideApplyBubble();
}
function showSettings(){
 if(!$('settingsBackdrop').hidden)return;
 updateSearchControls();
 settingsSnapshot=filterValues();
 settingsReturnFocus=document.activeElement;
 $('settingsBackdrop').hidden=false;
 $('toggleSettings').setAttribute('aria-expanded','true');
 $('toggleSettings').setAttribute('aria-label','Close search settings');
 $('toggleSettings').title='Close search settings';
 syncModalState();
 $('closeSettings').focus();
}
function hideSettings(discardChanges=true){
 if($('settingsBackdrop').hidden)return;
 if(discardChanges&&settingsSnapshot){
  $('place').value=settingsSnapshot.place;
  $('searchDate').value=settingsSnapshot.date;
  setTimeMode(settingsSnapshot.mode);
  $('rangeFrom').value=settingsSnapshot.from;
  $('rangeTo').value=settingsSnapshot.to;
  $('radius').value=settingsSnapshot.radius;
  $('language').value=settingsSnapshot.language;
  updateSearchControls();
 }
 closeLocalityChoices();
 $('settingsBackdrop').hidden=true;
 $('toggleSettings').setAttribute('aria-expanded','false');
 $('toggleSettings').setAttribute('aria-label','Change date, locality or language');
 $('toggleSettings').title='Change search settings';
 settingsSnapshot=null;
 syncModalState();
 (settingsReturnFocus?.isConnected?settingsReturnFocus:$('toggleSettings')).focus();
}
let pickerDate='';
let pickerMonth=null;
let pickerOpener=null;
const pad2=value=>String(value).padStart(2,'0');
function updatePickerPreview(){
 const today=maltaNow().slice(0,10);
 const valid=pickerDate>=today;
 $('confirmDateTime').disabled=!valid;
 const selectedDate=(pickerOpener===$('quickCalendar')?quickDateDraft:null)||$('searchDate').value||today;
 $('confirmDateTime').classList.toggle('changed',valid&&pickerDate!==selectedDate);
 $('pickerPreview').textContent=valid?shortDate(pickerDate,true):'Choose today or a future date.';
}
function updateSearchControls(){
 const today=maltaNow().slice(0,10);
 if($('searchDate').value<today)$('searchDate').value='';
 const date=$('searchDate').value||today;
 const dayOffset=(wallMinutes(date+'T00:00')-wallMinutes(today+'T00:00'))/1440;
 const relative=dayOffset===0?'Today':dayOffset===1?'Tomorrow':dayOffset+' days from today';
 $('selectedTimeSummary').textContent=shortDate(date)+' ('+relative+')';
 $('useToday').hidden=date===today;
 const range=selectedTimeMode()==='range';
 const from=$('rangeFrom').value,to=$('rangeTo').value;
 const invalidRange=range&&(!from||!to||from>=to);
 $('rangeFields').hidden=!range;
 $('rangeFromButton').textContent=from;
 $('rangeToButton').textContent=to;
 $('rangeToButton').setAttribute('aria-invalid',String(invalidRange));
 $('rangeError').hidden=!invalidRange;
 syncFilterControls();
}
function renderCalendar(){
 const first=new Date(Date.UTC(pickerMonth.year,pickerMonth.month,1));
 $('pickerMonth').textContent=new Intl.DateTimeFormat('en-GB',{month:'long',year:'numeric',timeZone:'UTC'}).format(first);
 const todayMonth=maltaNow().slice(0,7);
 $('previousMonth').disabled=pickerMonth.year+'-'+pad2(pickerMonth.month+1)<=todayMonth;
 const grid=$('calendarGrid');grid.replaceChildren();
 const offset=(first.getUTCDay()+6)%7;
 const chosen=pickerDate;
 const today=maltaNow().slice(0,10);
 for(let index=0;index<42;index++){
  const date=new Date(Date.UTC(pickerMonth.year,pickerMonth.month,1-offset+index));
  const key=date.toISOString().slice(0,10);
  const button=document.createElement('button');
  button.type='button';button.className='calendar-day';button.textContent=String(date.getUTCDate());
  if(date.getUTCMonth()!==pickerMonth.month)button.classList.add('other-month');
  button.setAttribute('aria-pressed',String(key===chosen));
  button.setAttribute('aria-label',displayDate(key+'T12:00'));
  if(key===today)button.setAttribute('aria-current','date');
  button.disabled=key<today;
  button.addEventListener('click',()=>{
   if(key<maltaNow().slice(0,10))return;
   pickerDate=key;
   pickerMonth={year:date.getUTCFullYear(),month:date.getUTCMonth()};
   renderCalendar();updatePickerPreview();
   grid.querySelector('[aria-pressed="true"]')?.focus();
  });
  grid.append(button);
 }
}
function openDateTimePicker(event){
 pickerOpener=event.currentTarget;
 const today=maltaNow().slice(0,10);
 const date=(pickerOpener===$('quickCalendar')?quickDateDraft:null)||$('searchDate').value;
 pickerDate=date>=today?date:today;
 const [year,month]=pickerDate.split('-').map(Number);
 pickerMonth={year,month:month-1};
 renderCalendar();
 updatePickerPreview();
 $('pickerBackdrop').hidden=false;
 $('settings').setAttribute('aria-modal','false');
 syncModalState();
 document.querySelector('.date-time-picker').focus();
 $('calendarGrid').querySelector('[aria-pressed="true"]')?.focus();
}
function closeDateTimePicker(){
 $('pickerBackdrop').hidden=true;
 $('settings').setAttribute('aria-modal','true');
 syncModalState();
 pickerOpener?.focus({preventScroll:true});
}
function movePickerMonth(amount){
 const date=new Date(Date.UTC(pickerMonth.year,pickerMonth.month+amount,1));
 if(date.toISOString().slice(0,7)<maltaNow().slice(0,7))return;
 pickerMonth={year:date.getUTCFullYear(),month:date.getUTCMonth()};renderCalendar();
}
$('openDateTimePicker').addEventListener('click',openDateTimePicker);
$('quickCalendar').addEventListener('click',openDateTimePicker);
$('previousMonth').addEventListener('click',()=>movePickerMonth(-1));
$('nextMonth').addEventListener('click',()=>movePickerMonth(1));
for(const option of timeOptions)option.addEventListener('change',updateSearchControls);
for(const id of ['rangeFrom','rangeTo'])$(id).addEventListener('input',updateSearchControls);
$('cancelDateTime').addEventListener('click',closeDateTimePicker);
$('pickerBackdrop').addEventListener('click',event=>{if(event.target===$('pickerBackdrop'))closeDateTimePicker()});
$('confirmDateTime').addEventListener('click',()=>{
 const today=maltaNow().slice(0,10);
 if(pickerDate<today){renderCalendar();updatePickerPreview();return}
 const appliedDate=$('searchDate').value||today;
 if(pickerOpener===$('quickCalendar')){
  const previousDate=quickDateDraft??appliedDate;
  quickDateDraft=pickerDate===appliedDate?null:pickerDate;
  if(pickerDate!==previousDate)quickTimeDraft=selectedTimeMode()==='anytime'?null:'anytime';
  syncQuickFilters();
 }else{
  if(pickerDate!==appliedDate)setTimeMode('anytime');
  $('searchDate').value=pickerDate===today?'':pickerDate;
  updateSearchControls();
 }
 closeDateTimePicker();
});
$('useToday').addEventListener('click',()=>{
 if($('searchDate').value&&$('searchDate').value!==maltaNow().slice(0,10))setTimeMode('anytime');
 $('searchDate').value='';
 updateSearchControls();
 $('openDateTimePicker').focus();
});
let timeModalDraft=null;
function timeModalValue(){return pad2(timeModalDraft.hour)+':'+pad2(timeModalDraft.minute)}
function allowedModalTime(hour,minute){
 const value=pad2(hour)+':'+pad2(minute);
 return timeModalDraft.target==='rangeTo'?value>$('rangeFrom').value:value<$('rangeTo').value;
}
function updateTimeModal(){
 $('timeModalPreview').textContent=timeModalValue();
 for(const button of $('timeHours').children){
  const hour=Number(button.dataset.hour);
  button.setAttribute('aria-pressed',String(hour===timeModalDraft.hour));
  button.disabled=![0,10,20,30,40,50].some(minute=>allowedModalTime(hour,minute));
 }
 for(const button of $('timeMinutes').children){
  const minute=Number(button.dataset.minute);
  button.setAttribute('aria-pressed',String(minute===timeModalDraft.minute));
  button.disabled=!allowedModalTime(timeModalDraft.hour,minute);
 }
 $('setTimeModal').disabled=!allowedModalTime(timeModalDraft.hour,timeModalDraft.minute);
 $('setTimeModal').classList.toggle('changed',timeModalValue()!==timeModalDraft.initial);
}
function openTimeModal(target){
 const value=$(target).value;
 const [hour,minute]=value.split(':').map(Number);
 timeModalDraft={target,hour,minute,initial:value};
 $('timeModalTitle').textContent=target==='rangeFrom'?'Set start time':'Set end time';
 updateTimeModal();
 $('timeModalBackdrop').hidden=false;
 $('settings').setAttribute('aria-modal','false');
 syncModalState();
 $('timeHours').querySelector('[aria-pressed="true"]')?.focus();
}
function closeTimeModal(){
 $('timeModalBackdrop').hidden=true;
 $('settings').setAttribute('aria-modal','true');
 syncModalState();
 $(timeModalDraft.target+'Button').focus({preventScroll:true});
}
for(let hour=0;hour<24;hour++){
 const button=document.createElement('button');button.type='button';button.textContent=pad2(hour);button.dataset.hour=hour;
 button.setAttribute('aria-label','Hour '+pad2(hour));
 button.addEventListener('click',()=>{
  const minutes=[0,10,20,30,40,50].filter(minute=>allowedModalTime(hour,minute));
  if(!minutes.length)return;
  timeModalDraft.hour=hour;
  if(!minutes.includes(timeModalDraft.minute))timeModalDraft.minute=minutes.reduce((best,value)=>Math.abs(value-timeModalDraft.minute)<Math.abs(best-timeModalDraft.minute)?value:best);
  updateTimeModal();
 });
 $('timeHours').append(button);
}
for(let minute=0;minute<60;minute+=10){
 const button=document.createElement('button');button.type='button';button.textContent=pad2(minute);button.dataset.minute=minute;
 button.setAttribute('aria-label','Minute '+pad2(minute));
 button.addEventListener('click',()=>{if(!allowedModalTime(timeModalDraft.hour,minute))return;timeModalDraft.minute=minute;updateTimeModal()});
 $('timeMinutes').append(button);
}
$('rangeFromButton').addEventListener('click',()=>openTimeModal('rangeFrom'));
$('rangeToButton').addEventListener('click',()=>openTimeModal('rangeTo'));
$('cancelTimeModal').addEventListener('click',closeTimeModal);
$('timeModalBackdrop').addEventListener('click',event=>{if(event.target===$('timeModalBackdrop'))closeTimeModal()});
$('setTimeModal').addEventListener('click',()=>{
 if(!allowedModalTime(timeModalDraft.hour,timeModalDraft.minute))return;
 $(timeModalDraft.target).value=timeModalValue();
 $(timeModalDraft.target).dispatchEvent(new Event('input',{bubbles:true}));
 closeTimeModal();
});
const minimumRadius=1;
const defaultRadius=2;
const maximumRadius=40;
function populateRadiusSelect(select){
 for(let value=minimumRadius;value<=maximumRadius;value++)select.add(new Option(value+' km',String(value)));
}
function syncRadiusStepper(input){
 const value=Math.min(maximumRadius,Math.max(minimumRadius,Math.round(Number(input.value)||defaultRadius)));
 const stepper=input.closest('.radius-stepper');
 input.value=String(value);
 stepper.querySelector('.radius-select').value=String(value);
 stepper.querySelector('[data-radius-step="-1"]').disabled=value===minimumRadius;
 stepper.querySelector('[data-radius-step="1"]').disabled=value===maximumRadius;
}
function bindRadiusStepper(input){
 const stepper=input.closest('.radius-stepper');
 const select=stepper.querySelector('.radius-select');
 populateRadiusSelect(select);
 function setRadius(value){
  input.value=String(value);
  syncRadiusStepper(input);
  input.dispatchEvent(new Event('input',{bubbles:true}));
 }
 select.addEventListener('change',()=>setRadius(select.value));
 for(const button of stepper.querySelectorAll('[data-radius-step]')){
  button.addEventListener('click',()=>setRadius(Number(input.value)+Number(button.dataset.radiusStep)));
 }
 syncRadiusStepper(input);
}
populateRadiusSelect($('radius'));
$('radius').value=String(defaultRadius);
for(const id of ['place','language','radius'])$(id).addEventListener('change',syncFilterControls);
$('settingsRadiusAll').addEventListener('click',()=>{
 $('radius').value=String(maximumRadius);
 syncFilterControls();
 $('radius').focus();
});
$('toggleSettings').addEventListener('click',()=>showSettings());
$('context').addEventListener('click',()=>{
 if(inGpsMode()){searchFromShortcut(lastArea);return}
 renderLocalityChoices();
 $('closeLocalityPicker').focus();
});
function searchFromShortcut(place){
 $('place').value=place;
 manualChoice=true;
 closeLocalityChoices();
 updateSearchControls();
 void search();
}
$('searchHome').addEventListener('click',()=>searchFromShortcut(homeArea));
$('searchGpsLocation').addEventListener('click',()=>{closeLocalityChoices();requestLocationMode()});
$('closeSettings').addEventListener('click',()=>hideSettings(true));
$('cancelSettings').addEventListener('click',()=>hideSettings(true));
$('settingsBackdrop').addEventListener('click',event=>{if(event.target===$('settingsBackdrop'))hideSettings(true)});
$('resetSearch').addEventListener('click',()=>{
 $('place').value=homeArea;$('searchDate').value='';$('radius').value=String(defaultRadius);$('language').value='';
 setTimeMode('anytime');
 $('rangeFrom').value='09:00';$('rangeTo').value='11:30';
 updateSearchControls();
});
function offerHome(area){
 const current=savedHomeLocality()?.name;
 $('homeTitle').textContent='Make '+area+' your home locality?';
 $('homeMessage').textContent=(current?'Your current home locality is '+current+'. ':'')+
  'This will also change the locality used for household waste collection on this device.';
 $('homeError').hidden=true;
 $('confirmHome').textContent='Make '+area+' my Home';
 $('confirmHome').onclick=()=>{
  try{localStorage.setItem(homeKey,area)}
  catch{$('homeError').hidden=false;return}
  homeArea=area;
  homeDialog.close();
  updateContext(area);
  syncChurchFilter();
  syncFilterControls();
 };
 homeDialog.showModal();
}
$('cancelHome').onclick=$('homeClose').onclick=()=>homeDialog.close();
function savedHomeLocality(){
 try{
  const home=localStorage.getItem(homeKey);
  return localityCentres.find(locality=>locality.name===home);
 }catch{return undefined}
}
let activeLocality=-1;
let localityTapActive=false,queuedLocalityQuery=null,renderedLocalityKey=null,selectingLocality=false;
let blockLocalityClickUntil=0;
// A touch selection closes on pointerup; swallow its later compatibility click.
document.addEventListener('click',event=>{
 if(event.detail!==0&&performance.now()<blockLocalityClickUntil){event.preventDefault();event.stopImmediatePropagation()}
},true);
document.addEventListener('pointerdown',()=>{blockLocalityClickUntil=0},true);
function closeLocalityChoices(){
 const wasOpen=!$('localityPickerBackdrop').hidden;
 $('localityPickerBackdrop').hidden=true;
 $('context').setAttribute('aria-expanded','false');
 localityTapActive=false;queuedLocalityQuery=null;renderedLocalityKey=null;
 $('placeChoices').hidden=true;
 $('placeToggle').setAttribute('aria-expanded','false');
 $('placeToggle').removeAttribute('aria-activedescendant');
 $('placeToggle').value='';
 $('openLocalityPicker').textContent=$('place').selectedOptions[0]?.textContent||'Choose a locality';
 activeLocality=-1;
 syncModalState();
 if(wasOpen)($('settingsBackdrop').hidden?$('context'):$('openLocalityPicker')).focus({preventScroll:true});
}
function finishLocalityTap(){
 localityTapActive=false;
 const query=queuedLocalityQuery;queuedLocalityQuery=null;
 if(query!==null)renderLocalityChoices(query);
}
function renderLocalityChoices(query=''){
 if(localityTapActive){queuedLocalityQuery=query;return}
 $('localityPickerBackdrop').hidden=false;syncModalState();
 const direct=$('settingsBackdrop').hidden;
 $('localityShortcuts').hidden=!direct;
 if(direct){
  $('context').setAttribute('aria-expanded','true');
  $('searchHomeLabel').textContent='Home · '+homeArea;
  $('setSearchHome').hidden=!!savedHomeLocality();
 }
 const list=$('placeChoices'),options=[...$('place').options];
 const key=localityKey(query);
 if(!list.hidden&&key===renderedLocalityKey)return;
 renderedLocalityKey=key;
 const ordered=options.filter(option=>(!direct||option.value)&&localityKey(option.textContent).includes(key));
 list.replaceChildren(...ordered.map((option,index)=>{
  const button=document.createElement('button');
  button.type='button';button.tabIndex=-1;button.id='locality-option-'+index;
  button.setAttribute('role','option');
  button.textContent=option.textContent;
  button.disabled=option.disabled;
  button.setAttribute('aria-selected',String(option.selected));
  button.setAttribute('aria-pressed',String(option.selected));
  let gesture=null,ignorePointerClick=false,committed=false;
  const selectLocality=(touch=false)=>{
   if(committed||list.hidden)return;
   if(option.disabled)return;
   committed=true;selectingLocality=true;manualChoice=true;
   if(option.value&&option.value===displayedSearch?.locality&&option.selected&&option.value!==savedHomeLocality()?.name){
    if(touch)blockLocalityClickUntil=performance.now()+500;
    closeLocalityChoices();selectingLocality=false;
    offerHome(option.value);
    return;
   }
   if(direct){
    $('place').value=option.value;
    if(touch)blockLocalityClickUntil=performance.now()+500;
    closeLocalityChoices();selectingLocality=false;
    updateSearchControls();
    void search();
    return;
   }
   $('place').value=option.value;
   syncFilterControls();closeLocalityChoices();
   if(touch){blockLocalityClickUntil=performance.now()+500;$('placeToggle').blur();}
   $('openLocalityPicker').focus({preventScroll:true});
   // Blurring a composing keyboard can emit a final input event.
   syncFilterControls();closeLocalityChoices();selectingLocality=false;
  };
  // Commit touch taps on release, before keyboard/layout changes can lose click.
  // Scrolling, dragging and cancelled pointers never commit a selection.
  button.addEventListener('pointerdown',event=>{
   if(event.isPrimary===false||event.button!==0)return;
   gesture={id:event.pointerId,x:event.clientX,y:event.clientY,scroll:list.scrollTop,moved:false};
   ignorePointerClick=false;localityTapActive=true;
   try{button.setPointerCapture?.(event.pointerId)}catch{}
   button.classList.add('pressed');
   event.preventDefault();
  });
  button.addEventListener('pointermove',event=>{
   if(!gesture||gesture.id!==event.pointerId)return;
   if(Math.hypot(event.clientX-gesture.x,event.clientY-gesture.y)>10){gesture.moved=true;button.classList.remove('pressed')}
  });
  button.addEventListener('pointercancel',()=>{
   gesture=null;ignorePointerClick=true;button.classList.remove('pressed');finishLocalityTap();
  });
  button.addEventListener('pointerup',event=>{
   if(!gesture||gesture.id!==event.pointerId)return;
   const valid=!gesture.moved&&Math.hypot(event.clientX-gesture.x,event.clientY-gesture.y)<=10&&list.scrollTop===gesture.scroll;
   gesture=null;button.classList.remove('pressed');
   ignorePointerClick=!valid;
   if(valid&&(event.pointerType==='touch'||event.pointerType==='pen')){
    event.preventDefault();event.stopPropagation();selectLocality(true);
   }else if(!valid)finishLocalityTap();
  });
  button.addEventListener('click',event=>{
   if(ignorePointerClick&&event.detail!==0){event.preventDefault();return}
   selectLocality();
  });
  return button;
 }));
 activeLocality=-1;
 $('placeToggle').removeAttribute('aria-activedescendant');
 list.hidden=false;list.scrollTop=0;
 $('placeToggle').setAttribute('aria-expanded','true');
}
$('openLocalityPicker').addEventListener('click',()=>{renderLocalityChoices();$('placeToggle').focus({preventScroll:true});$('placeToggle').select()});
$('closeLocalityPicker').addEventListener('click',closeLocalityChoices);
$('placeToggle').addEventListener('click',()=>{if($('placeChoices').hidden){renderLocalityChoices();$('placeToggle').select()}});
$('placeToggle').addEventListener('input',()=>{
 if(selectingLocality)return;
 if($('placeChoices').hidden&&document.activeElement!==$('placeToggle')){
  $('placeToggle').value='';
  return;
 }
 renderLocalityChoices($('placeToggle').value);
});
$('placeToggle').addEventListener('keydown',event=>{
 if(event.key==='Escape'&&!$('placeChoices').hidden){event.preventDefault();event.stopPropagation();closeLocalityChoices();return}
 if(event.key==='Tab')return;
 if(event.key==='Enter'){
  // Free text is a search query, never an unrecognised locality or form submission.
  event.preventDefault();
  if(!$('placeChoices').hidden&&activeLocality>=0)$('placeChoices').children[activeLocality]?.click();
  return;
 }
 if(!['ArrowDown','ArrowUp'].includes(event.key))return;
 event.preventDefault();
 if($('placeChoices').hidden)renderLocalityChoices();
 const options=[...$('placeChoices').children];
 activeLocality=(activeLocality+(event.key==='ArrowDown'?1:activeLocality<0?0:-1)+options.length)%options.length;
 options.forEach((option,index)=>option.classList.toggle('active',index===activeLocality));
 const active=options[activeLocality];
 if(active){$('placeToggle').setAttribute('aria-activedescendant',active.id);active.scrollIntoView?.({block:'nearest'})}
});
for(const type of ['click','focusin'])document.addEventListener(type,event=>{
 if(!$('placeChoices').hidden&&!event.target.closest('#localityPicker, #openLocalityPicker, #context'))closeLocalityChoices();
});
const pageRadius=$('locationRadius').querySelector('input');
const quickTimeButtons=[...$('quickTimeFilters').querySelectorAll('button')];
const quickFilterBackdrop=new Set(document.querySelectorAll('.page-header,#massDataNotice,#status,#recommendation,#emptySearch,#upcoming,#sponsorDock'));
const bubble=document.createElement('div');
bubble.id='applyBubble';
bubble.setAttribute('role','status');
document.body.append(bubble);
let bubbleTimer;
function hideApplyBubble(){
 clearTimeout(bubbleTimer);
 bubble.classList.remove('visible');
}
function explainLock(event){
 if(!hasPendingQuickFilters()||event.target.closest('#locationRadius'))return;
 if(event.type==='keydown'&&!['Enter',' '].includes(event.key))return;
 event.stopImmediatePropagation();
 if(event.type!=='pointerdown')event.preventDefault();
 const rect=event.currentTarget.getBoundingClientRect();
 const x=event.clientX||rect.left+rect.width/2;
 bubble.innerHTML='Please press <b>Apply</b> first.';
 const left=Math.max(8,Math.min(x-bubble.offsetWidth/2,innerWidth-bubble.offsetWidth-8));
 const below=rect.top<bubble.offsetHeight+14;
 bubble.style.left=left+'px';
 bubble.style.top=(below?rect.bottom+10:rect.top-bubble.offsetHeight-10)+'px';
 bubble.style.setProperty('--tip',Math.max(12,Math.min(x-left-5,bubble.offsetWidth-22))+'px');
 bubble.classList.toggle('below',below);
 bubble.classList.add('visible');
 clearTimeout(bubbleTimer);
 bubbleTimer=setTimeout(hideApplyBubble,2500);
}
$('resultsToolbar').setAttribute('role','group');
$('resultsToolbar').setAttribute('aria-label','Church and sorting');
for(const group of [locationSwitch,$('resultsToolbar')]){
 for(const type of ['pointerdown','click','keydown'])group.addEventListener(type,explainLock,true);
}
window.addEventListener('scroll',hideApplyBubble,true);
window.addEventListener('resize',hideApplyBubble);
let quickTimeDraft=null;
let quickDateDraft=null;
let applyingFilters=false;
let applyHintTimer;
let applyHintDraft='';
bindRadiusStepper(pageRadius);
function hasPendingQuickFilters(){
 return quickTimeDraft!==null||quickDateDraft!==null||pageRadius.value!==$('radius').value;
}
function syncQuickFilters(){
 const pending=hasPendingQuickFilters();
 const locked=pending||applyingFilters;
 const mode=quickTimeDraft??(applyingFilters?selectedTimeMode():displayedSearch?.mode??selectedTimeMode());
 for(const button of quickTimeButtons)button.setAttribute('aria-pressed',String(button.dataset.timeMode===mode));
 $('refreshMasses').classList.toggle('filters-pending',pending);
 $('applyFiltersLabel').hidden=!pending;
 const draft=pending?JSON.stringify([pageRadius.value,quickTimeDraft,quickDateDraft]):'';
 if(draft!==applyHintDraft){
  applyHintDraft=draft;
  clearTimeout(applyHintTimer);
  $('applyHint').hidden=true;
  if(pending)applyHintTimer=setTimeout(()=>{$('applyHint').hidden=false},3000);
 }
 const refreshLabel=pending?'Apply filters and refresh':'Refresh Masses';
 $('refreshMasses').setAttribute('aria-label',refreshLabel);
 $('refreshMasses').title=refreshLabel;
 const calendarLabel='Choose date'+(quickDateDraft?' ('+shortDate(quickDateDraft)+')':'');
 $('quickCalendar').setAttribute('aria-label',calendarLabel);
 $('quickCalendar').title=calendarLabel;
 $('quickCalendar').classList.toggle('date-pending',quickDateDraft!==null);
 document.body.classList.toggle('radius-locked',locked);
 syncModalState();
}
pageRadius.addEventListener('input',syncQuickFilters);
for(const button of quickTimeButtons)button.addEventListener('click',()=>{
 const mode=button.dataset.timeMode;
 quickTimeDraft=mode===(displayedSearch?.mode??selectedTimeMode())?null:mode;
 syncQuickFilters();
});
$('pageRadius').addEventListener('submit',async event=>{
 event.preventDefault();
 if(searchInProgress||!hasSearchLocation())return;
 if(hasPendingQuickFilters()){
  applyingFilters=true;
  $('radius').value=pageRadius.value;
  if(quickTimeDraft!==null)setTimeMode(quickTimeDraft);
  if(quickDateDraft!==null)$('searchDate').value=quickDateDraft===maltaNow().slice(0,10)?'':quickDateDraft;
  quickTimeDraft=null;
  quickDateDraft=null;
  updateSearchControls();
  try{await search()}finally{applyingFilters=false;syncQuickFilters()}
  return;
 }
 searchInProgress=true;showLoading();
 try{
  await refreshSchedules();
  if(!$('place').value){
   gpsCoordinates=await requestGps();
   if(!gpsCoordinates)$('place').value=lastArea;
  }
  searchInProgress=false;
  await search();
 }
 catch(error){console.error('Mass refresh failed',error);clearResults();$('status').textContent='Could not refresh Mass schedules. Try again.';searchInProgress=false;stopLoading()}
});

$('churchFilter').addEventListener('change',()=>{selectedChurchId=$('churchFilter').value;syncChurchFilter();renderChurchResults()});
$('clearChurchFilter').addEventListener('click',()=>{selectedChurchId='';syncChurchFilter();renderChurchResults();$('churchFilter').focus()});
for(const [id,type] of [['churchFilter','change'],['clearChurchFilter','click'],['sortMode','change']]){
 $(id).addEventListener(type,()=>saveSearch());
}
const sortMode=$('sortMode');
const savedSortMode=readPreference(sortModeKey);
sortMode.value=[...sortMode.options].some(option=>option.value===savedSortMode)?savedSortMode:'church';
sortMode.addEventListener('change',()=>{
 savePreference(sortModeKey,sortMode.value);
 renderChurchResults();
});
document.addEventListener('keydown',event=>{
 if(document.querySelector('dialog[open]'))return;
 if(event.key==='Escape'){
  if(!$('localityPickerBackdrop').hidden){event.preventDefault();closeLocalityChoices()}
  else if(!$('timeModalBackdrop').hidden){event.preventDefault();closeTimeModal()}
  else if(!$('pickerBackdrop').hidden){event.preventDefault();closeDateTimePicker()}
  else if(!$('settingsBackdrop').hidden){event.preventDefault();hideSettings(true)}
  return;
 }
 if(event.key!=='Tab')return;
 const container=!$('localityPickerBackdrop').hidden?$('localityPicker'):!$('timeModalBackdrop').hidden?$('timeModal'):!$('pickerBackdrop').hidden?document.querySelector('.date-time-picker'):!$('settingsBackdrop').hidden?$('settings'):null;
 if(!container)return;
 const focusable=[...container.querySelectorAll('button:not([disabled]),select:not([disabled]),input:not([disabled]),a[href]')].filter(item=>item.tabIndex>=0&&item.getClientRects().length>0);
 if(!focusable.length)return;
 const first=focusable[0],last=focusable[focusable.length-1];
 if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus()}
 else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus()}
});
updateSearchControls();
let searchInProgress=false;
const ribbonPreference='bag-day-mass-search-ribbon-v1';
const ribbonToggle=$('ribbonToggle');
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
const peekIntervalMs=5000;
let peekTimer;
function canPeek(){
 return !document.hidden&&!reducedMotion.matches&&window.scrollY===0&&
  ribbonToggle.getAttribute('aria-expanded')==='false'&&!ribbonToggle.closest('[inert]');
}
function resetPeek(){
 clearTimeout(peekTimer);
 ribbonToggle.classList.remove('peeking');
 if(canPeek())peekTimer=setTimeout(peek,peekIntervalMs);
}
function peek(){
 if(!canPeek())return;
 if(!document.querySelector('dialog[open], :active')&&!searchInProgress)ribbonToggle.classList.add('peeking');
 peekTimer=setTimeout(peek,peekIntervalMs);
}
ribbonToggle.addEventListener('animationend',()=>ribbonToggle.classList.remove('peeking'));
for(const event of ['pointerdown','pointerup','pointermove','keydown','wheel','scroll','visibilitychange']){
 document.addEventListener(event,resetPeek,{passive:true,capture:true});
}
reducedMotion.addEventListener('change',resetPeek);
window.addEventListener('pageshow',resetPeek);
new MutationObserver(resetPeek).observe(ribbonToggle.closest('.search-criteria'),{attributes:true,subtree:true,attributeFilter:['inert']});
function setRibbonFolded(folded){
 $('searchRibbon').toggleAttribute('data-folded',folded);
 ribbonToggle.setAttribute('aria-expanded',String(!folded));
 syncModalState();
 resetPeek();
}
setRibbonFolded(readPreference(ribbonPreference)==='closed');
$('ribbonToggle').addEventListener('click',()=>{
 const folded=!$('searchRibbon').hasAttribute('data-folded');
 setRibbonFolded(folded);
 savePreference(ribbonPreference,folded?'closed':'open');
});
let lastRibbonScroll=window.scrollY;
window.addEventListener('scroll',()=>{
 const down=window.scrollY>lastRibbonScroll;
 lastRibbonScroll=window.scrollY;
 const ribbon=$('searchRibbon');
 if(churchFrame||!down||ribbon.inert||!displayedSearch||searchInProgress||hasPendingQuickFilters()||
    ribbon.contains(document.activeElement)||document.querySelector('dialog[open]')||
    ['settingsBackdrop','pickerBackdrop','timeModalBackdrop','localityPickerBackdrop'].some(id=>!$(id).hidden))return;
 // Fold after the controls leave view so the results stay anchored while scrolling.
 if(ribbon.getBoundingClientRect().bottom<=0)setRibbonFolded(true);
},{passive:true});
function showLoading(message='Fetching Mass Data'){
 $('resultCount').hidden=true;
 $('massLoadingMessage').textContent=message;
 $('massLoading').hidden=false;
 $('toggleSettings').disabled=true;
 $('context').disabled=true;
 $('gpsMode').disabled=true;
 $('locationRadius').inert=true;
 $('refreshMasses').disabled=true;
 for(const control of $('pageRadius').querySelectorAll('button,select'))control.disabled=true;
}
function stopLoading(){
 $('massLoading').hidden=true;
 $('toggleSettings').disabled=false;
 $('context').disabled=false;
 $('gpsMode').disabled=false;
 $('locationRadius').inert=!inGpsMode();
 $('refreshMasses').disabled=!hasSearchLocation();
 const enabled=hasSearchLocation();
 for(const control of $('pageRadius').querySelectorAll('button,select'))control.disabled=!enabled;
 if(enabled)syncRadiusStepper(pageRadius);
}
async function search({countUsage=true,wideningRadius,fromSettings=false}={}){
 if(!schedulesLoaded||searchInProgress)return;
 searchInProgress=true;
 showLoading(wideningRadius?'Searching within '+wideningRadius+' km…':undefined);
 const feedbackDelay=wideningRadius?new Promise(resolve=>setTimeout(resolve,1500)):null;
 if(wideningRadius)$('emptySearch').hidden=true;
 try{
  if(await runSearch({preserveRadiusDraft:!countUsage})){
   if(feedbackDelay)await feedbackDelay;
   if(fromSettings)hideSettings(false);
   renderChurchResults();
   saveSearch();
   if(countUsage&&!window.BAG_DAY_TEST_CLOCK?.active)window.BAG_DAY_ANALYTICS?.event('mass_search');
  }
 }catch(error){
  console.error('Mass finder search failed',error);
  clearResults();
  $('status').textContent='Mass results could not be displayed. Try running the search again.';
 }finally{
  searchInProgress=false;
  stopLoading();
 }
 offerSearchExpansion();
}
async function runSearch({preserveRadiusDraft}){
 const sequence=++searchId;

 const now=maltaNow();
 syncFilterControls();
 const start=$('searchDate').value||now.slice(0,10);
 const mode=selectedTimeMode();
 const preset=searchPreset(mode,$('rangeFrom').value,$('rangeTo').value);
 if(!$('place').value&&!gpsCoordinates)$('place').value=lastArea;
 const selectedLocality=$('place').value;
 const usingGps=!selectedLocality;
 const radius=Number($('radius').value);
 const languageCode=$('language').value;
 if(!preserveRadiusDraft||!hasPendingQuickFilters())pageRadius.value=String(radius);
 syncQuickFilters();
 $('expandSearch').close();
 updateContext(selectedLocality);
 const sponsorLocality=selectedLocality||nearestLocality(gpsCoordinates.latitude,gpsCoordinates.longitude);
 void import('../noticeboard/sponsors.mjs?v=1.1.252')
  .then(({syncNoticeboardSponsors})=>{
   if(sequence===searchId)syncNoticeboardSponsors(sponsorLocality);
  })
  .catch(error=>console.warn('Mass finder sponsor banner failed',error));
 const date=start;
 const nextDay=followingDay(date);
 const midnight=wallMinutes(date+'T00:00');
 // Read tomorrow too: its 00:00 service also belongs at the end of today's list.
 const dates=[date,nextDay];
 const currentMinute=currentWallMinutes();
 const previousChurch=nearbyChurches.find(({church})=>church.id===selectedChurchId)?.church;
 nearbyChurches=churchesForSearch(selectedLocality,gpsCoordinates,radius);
 const distanceOption=$('sortMode').querySelector('[value=distance]');
 distanceOption.disabled=!gpsCoordinates;
 if(distanceOption.disabled&&$('sortMode').value==='distance')$('sortMode').value='church';
 else if(gpsCoordinates&&readPreference(sortModeKey)==='distance')$('sortMode').value='distance';
 const selectionNotice=$('churchSelectionNotice');
 selectionNotice.hidden=true;
 if(selectedChurchId&&!nearbyChurches.some(({church})=>church.id===selectedChurchId)){
  const stillPublished=churches.some(church=>church.id===selectedChurchId&&hasPublishedMass(church));
  const reason=stillPublished?' is now outside your search area.':' no longer has a published timetable.';
  selectionNotice.textContent=(previousChurch?.name||'The selected church')+reason+' Showing all churches.';
  selectionNotice.hidden=false;
  selectedChurchId='';
 }
 const occurrences=nearbyChurches.flatMap(({church,distance})=>{
   return dates.flatMap(day=>[...new Set(dayTimes(church,day))].map(clock=>{
    const time=day+'T'+clock;
    const minutes=wallMinutes(time);
    return {church,time,distance,minutes,entryId:massEntryId(church,day,clock),languages:(codes=>codes.length?codes:['mt'])(massLanguages(church,day,clock))};
   }));
  });
 const nearby=occurrences.filter(({minutes,languages})=>
   (!languageCode||languages.includes(languageCode))&&massStillVisible(minutes,currentMinute)
  );
 const matches=nearby.filter(({time,minutes})=>{
   const nextMidnight=time===nextDay+'T00:00';
   return (nextMidnight&&mode==='anytime')||(minutes>=midnight+preset.from&&minutes<midnight+preset.to);
  });
 displayedMatches=matches;
 const originLocality=sponsorLocality;
 const originLabel=selectedLocality||'your location ('+originLocality+')';
 displayedSearch={start,nextDay,occurrences,languageCode,locality:selectedLocality,language:MASS_LANGUAGES[languageCode],radius,preset,
  originLocality,originLabel,usingGps,mode,customLocation:!!selectedLocality,hasPosition:!!gpsCoordinates};
 if(matches.length||selectedLocality){
  lastExpansionCriteria='';
  $('expandSearch').close();
 }
 syncQuickFilters();
 return true;
}

$('filters').addEventListener('submit',event=>{
 event.preventDefault();
 updateSearchControls();
 if($('applySearch').disabled||searchInProgress)return;
 manualChoice=true;
 if(!$('place').value&&!inGpsMode()){showLocationDialog();return}
 search({fromSettings:true});
});
function applySchedules(data){
 churches=data.churches;
 const place=schedulesLoaded?$('place').value:homeArea,language=$('language').value;
 while($('place').options.length>1)$('place').remove(1);
 populateLocalities();
 if([...$('place').options].some(o=>o.value===place))$('place').value=place;
 while($('language').options.length>1)$('language').remove(1);
 const languageCodes=new Set(['mt']);
 for(const church of churches)for(const rule of church.monthly||[]){
  if(rule.suspended)continue;
  for(const time of rule.times)for(const code of rule.languages?.[time]||[])if(MASS_LANGUAGES[code])languageCodes.add(code);
 }
 for(const c of churches)for(const map of [c.exceptionLanguages,...Object.values(c.schedules||{}).filter(s=>s.enabled).map(s=>s.languages)])for(const byTime of Object.values(map||{}))for(const codes of Object.values(byTime||{}))if(Array.isArray(codes))for(const code of codes)if(MASS_LANGUAGES[code])languageCodes.add(code);
 if(MASS_LANGUAGES[language])languageCodes.add(language);
 for(const code of [...languageCodes].sort((a,b)=>MASS_LANGUAGES[a].localeCompare(MASS_LANGUAGES[b])))$('language').add(new Option(MASS_LANGUAGES[code],code));
 $('language').value=language;
 schedulesLoaded=true;
}
let currentEntry=null, refreshPending=null;
function dataNotice(message=''){
 const node=$('massDataNotice');
 const date=currentEntry?.data?.publishedAt;
 const parsed=date?new Date(date):null;
 const validDate=parsed&&Number.isFinite(parsed.getTime());
 const updated=$('settingsDataDate');
 updated.hidden=!validDate;
 updated.textContent=validDate?'Mass data last updated: '+parsed.toLocaleDateString('en-GB',{timeZone:'Europe/Malta'}):'';
 node.replaceChildren();
 if(!navigator.onLine){
  const icon=document.createElementNS('http://www.w3.org/2000/svg','svg');
  icon.setAttribute('viewBox','0 0 24 24');icon.setAttribute('class','offline-icon');
  icon.setAttribute('fill','none');icon.setAttribute('stroke','currentColor');icon.setAttribute('stroke-width','2');icon.setAttribute('stroke-linecap','round');
  icon.setAttribute('role','img');icon.setAttribute('aria-label','No internet available');
  const path=document.createElementNS(icon.namespaceURI,'path');
  path.setAttribute('d','M2 2l20 20M8.5 16.5a5 5 0 0 1 7 0M5 13a10 10 0 0 1 3-2M12 10a10 10 0 0 1 7 3M2 9a15 15 0 0 1 3-2M9 5a15 15 0 0 1 13 4M12 20h.01');icon.append(path);
  let label='Using saved data';
  if(validDate){
   const parts=new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',timeZone:'Europe/Malta'}).formatToParts(parsed);
   const day=Number(parts.find(p=>p.type==='day').value),month=parts.find(p=>p.type==='month').value;
   const suffix=day%100>=11&&day%100<=13?'th':({1:'st',2:'nd',3:'rd'}[day%10]||'th');
   label='Using '+day+suffix+' '+month+' data';
  }
  node.append(icon,document.createTextNode(label));
 }else node.textContent=message;
 node.hidden=!node.textContent;
}
async function refreshSchedules(){
 if(refreshPending)return refreshPending;
 refreshPending=(async()=>{
  const next=await checkSchedules(currentEntry);
  const changed=next!==currentEntry;
  if(changed){currentEntry=next;applySchedules(next.data);}
  dataNotice();return changed;
 })();
 try{return await refreshPending;}catch(error){dataNotice(navigator.onLine?'Could not check for updates.':'');throw error;}finally{refreshPending=null;}
}
window.addEventListener('offline',()=>dataNotice(''));
window.addEventListener('online',()=>dataNotice('Connection restored — refresh to check for updates.'));
if('serviceWorker' in navigator)navigator.serviceWorker.register('../service-worker.js',{updateViaCache:'none'}).catch(console.warn);
$('searchLocality').textContent=homeArea;
const sessionKey='bag-day-mass-search-v1';
let leaving=false;
function forgetSearch(){
 leaving=true;
 try{sessionStorage.removeItem(sessionKey)}catch{}
}
function saveSearch(){
 if(leaving||!displayedSearch)return;
 const applied=settingsSnapshot??filterValues();
 try{sessionStorage.setItem(sessionKey,JSON.stringify({...applied,lastArea,selectedChurchId,sort:sortMode.value}))}catch{}
}
async function initialSearch(){
 let saved;
 try{saved=JSON.parse(sessionStorage.getItem(sessionKey))}catch{}
 const valid=(id,value)=>[...$(id).options].some(o=>o.value===value);
 let gpsFailed=false;
 if(saved&&valid('place',saved.place)&&timeOptions.some(o=>o.value===saved.mode)){
  manualChoice=true;
  if(saved.lastArea&&valid('place',saved.lastArea))lastArea=saved.lastArea;
  if(!saved.place){
   showLoading();
   gpsCoordinates=await requestGps();
   gpsFailed=!gpsCoordinates;
  }
  $('place').value=saved.place||(gpsFailed?lastArea:'');
  if(valid('language',saved.language))$('language').value=saved.language;
  if(valid('sortMode',saved.sort))sortMode.value=saved.sort;
  $('radius').value=pageRadius.value=saved.radius;
  syncRadiusStepper(pageRadius);
  $('searchDate').value=saved.date;
  $('rangeFrom').value=saved.from;
  $('rangeTo').value=saved.to;
  setTimeMode(saved.mode);
  selectedChurchId=saved.selectedChurchId||'';
  updateSearchControls();
 }
 await search();
 if(gpsFailed){
  $('churchSelectionNotice').textContent='GPS unavailable. Showing '+lastArea+' instead.';
  $('churchSelectionNotice').hidden=false;
 }
 return gpsFailed;
}

// Keep one same-document Back step, even across a reload.
const homeLink=document.querySelector('.home-icon');
const fromHome=history.state?.fromHome??(document.referrer.split(/[?#]/)[0]===homeLink.href);
// A panel can be opened far below the initial viewport.
history.scrollRestoration='manual';
function armBack(){
 history.pushState({...history.state,massFinder:true,fromHome},'');
}
if(!history.state?.massFinder)armBack();
for(const link of [homeLink,$('setSearchHome')])link.addEventListener('click',event=>{
 if(!event.ctrlKey&&!event.metaKey&&!event.shiftKey)forgetSearch();
});
window.addEventListener('popstate',()=>{
 const dialog=[...document.querySelectorAll('dialog[open]')].find(d=>d.contains(document.activeElement))||document.querySelector('dialog[open]');
 if(dialog){
  armBack();
  if(dialog.dispatchEvent(new Event('cancel',{cancelable:true})))dialog.close();
  return;
 }
 for(const [id,close] of [['localityPickerBackdrop',closeLocalityChoices],['timeModalBackdrop',closeTimeModal],
  ['pickerBackdrop',closeDateTimePicker],['settingsBackdrop',()=>hideSettings(true)]]){
  if(!$(id).hidden){armBack();close();return}
 }
 forgetSearch();
 if(fromHome)history.back();
 else location.replace(homeLink.href);
});
let gpsRestoreFailed=false;
currentEntry=await readCached();
await window.BAG_DAY_TEST_CLOCK?.ready;
if(currentEntry){applySchedules(currentEntry.data);dataNotice(navigator.onLine?'':'');gpsRestoreFailed=await initialSearch();
 void refreshSchedules().then(async changed=>{if(changed){while(searchInProgress)await new Promise(r=>setTimeout(r,100));await search({countUsage:false});}}).catch(console.warn);
}else{
 showLoading();
 try{await refreshSchedules();gpsRestoreFailed=await initialSearch();}catch(error){console.error(error);$('status').textContent='Church schedules could not be loaded. Connect to the internet and refresh.';stopLoading();}
}

if(schedulesLoaded){
 if(!gpsRestoreFailed)void locateInBackground();
 const recheck=()=>{if(!document.hidden&&!gpsCoordinates)void locateInBackground()};
 document.addEventListener('visibilitychange',recheck);
 navigator.permissions?.query({name:'geolocation'}).then(permission=>{
  permission.onchange=()=>{
   if(permission.state==='granted'){recheck();return}
   gpsCoordinates=null;
   $('place').options[0].disabled=true;
   setGpsIndicator('unavailable');
   if(locationDialog.open)locationDialog.close();
   if(inGpsMode()){
    $('place').value=lastArea;
    pageRadius.value=$('radius').value;
   }
   if(!searchInProgress&&$('settingsBackdrop').hidden)void search({countUsage:false});
  };
 }).catch(()=>{});
}
// Update clock-based eligibility only; schedule and GPS refresh remain manual.
let lastEligibilityMinute=wallMinutes(maltaNow());
function updateTimeEligibility(){
 if(churchFrame)return;
 const current=currentWallMinutes();
 const minute=Math.floor(current);
 const hasExpired=displayedMatches.some(row=>!massStillVisible(row.minutes,current));
 const recommendationChanged=startingSoonApplies(displayedSearch,current)&&reachableRecommendation(displayedMatches,current,recommendationWindowMinutes)!==displayedRecommendation;
 const tomorrowAvailable=canShowTomorrow(maltaNow(),current);
 const tomorrowChanged=$('expandSearch').open&&tomorrowAvailable===$('seeTomorrowInDialog').hidden;
 if(minute===lastEligibilityMinute&&!hasExpired&&!recommendationChanged&&!tomorrowChanged)return;
 lastEligibilityMinute=minute;
 if(!schedulesLoaded||searchInProgress)return;
 renderChurchResults(true);
 trimChurchSpace();
 offerSearchExpansion();
}
setInterval(()=>{if(!document.hidden)updateTimeEligibility()},1000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)updateTimeEligibility()});
window.addEventListener('pageshow',event=>{if(event.persisted)location.reload()});
window.addEventListener('bag-day-test-clock-changed',async()=>{
 while(searchInProgress)await new Promise(resolve=>setTimeout(resolve,100));
 const appliedDate=$('searchDate').value&&displayedSearch?.start;
 const today=maltaNow().slice(0,10);
 $('searchDate').value=appliedDate&&appliedDate>=today?appliedDate:'';
 quickDateDraft=null;
 lastExpansionCriteria='';
 clearResults();
 updateSearchControls();
 await search({countUsage:false});
});

