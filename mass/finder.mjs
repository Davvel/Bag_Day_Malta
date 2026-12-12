import {readCached,checkSchedules} from './cache.mjs?v=1.1.252';
import {localityCentres} from '../noticeboard/locality-centres.mjs?v=1.1.252';
import {MASS_LANGUAGES,massLanguages,languageLabel,massTimes,massEntryId} from './schedule.mjs?v=1.1.285';
import {openMassReport,showMassConfirmation} from './reporting.mjs?v=1.1.307';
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
 return Object.values(church.schedules||{}).some(s=>s.enabled&&days.some(day=>hasTimes(s.times?.[day])))||Object.entries(church.exceptions??{}).some(([date,times])=>/^\d{4}-\d{2}-\d{2}$/.test(date)&&date>=maltaNow().slice(0,10)&&hasTimes(times));
}
function populateLocalities(){
 const available=new Set(churches.filter(church=>church?.locality).map(church=>localityKey(church.locality)));
 for(const locality of [...localityCentres].sort((a,b)=>a.name.localeCompare(b.name,'mt',{sensitivity:'base'}))){
  if(available.has(localityKey(locality.name)))$('place').add(new Option(locality.name,locality.name));
 }
}
function offlineDefaultPlace(){
 const home=savedHomeLocality()?.name;
 return home&&[...$('place').options].some(option=>option.value===home)?home:'*';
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
function iconLink(href,label,svg,className){
 const link=document.createElement('a');
 link.className='icon-link '+className;
 link.href=href;
 link.target='_blank';
 link.rel='noopener noreferrer';
 link.setAttribute('aria-label',label);
 link.title=label;
 const action=document.createElement('span');
 action.className='church-link-action';
 action.innerHTML=svg;

 link.append(action);
 return link;
}
function directionsLink(church){
 const url='https://www.google.com/maps/dir/?api=1&travelmode=driving&destination='+church.lat+','+church.lon;
 return iconLink(url,'Directions to '+church.name,
  '<svg viewBox="0 0 32 28" aria-hidden="true"><path d="m2 6 9-3 10 3 9-3v17l-9 3-10-3-9 3Z" fill="#d0f0e2" stroke="#468474" stroke-width="1.5" stroke-linejoin="round"/><path d="M11 3v17M21 6v17M4 13l5-3 8 2 4-2 7 2" fill="none" stroke="#72a795" stroke-width="1.3"/><path d="m11 18 2-4h9l3 4 2 1v5H9v-5Z" fill="#df4946" stroke="#8e292b" stroke-width="1.2" stroke-linejoin="round"/><path d="m14 15.5-1 2.5h10l-2-2.5Z" fill="#ffefea"/><circle cx="13" cy="24" r="2" fill="#263e4d"/><circle cx="23" cy="24" r="2" fill="#263e4d"/></svg>','directions-link');
}
function churchWebsiteLink(church){
 const value=church.website||church.listing;
 if(!value)return null;
 try{
  const url=new URL(value);
  if(!['https:','http:'].includes(url.protocol))return null;
  return iconLink(url.href,'Church info for '+church.name,
   '<svg viewBox="0 0 32 28" aria-hidden="true"><circle cx="17" cy="13" r="11" fill="#c6e8f4" stroke="#477f99" stroke-width="1.5"/><path d="M6 13h22M8 8h18M8 18h18M17 2c-7 5-7 17 0 22m0-22c7 5 7 17 0 22" fill="none" stroke="#689bb0" stroke-width="1"/><path d="M12 9v6l-7 5h2v6h16v-6h2l-7-5V9l-3-3Z" fill="#fff3db" stroke="#24485b" stroke-width="1.5" stroke-linejoin="round"/><path d="M15 3v5m-2-3h4m-3 21v-4a1.5 1.5 0 0 1 3 0v4" fill="none" stroke="#24485b" stroke-width="1.4" stroke-linecap="round"/></svg>','website-link');
 }catch{return null}
}
const cardDate=new Intl.DateTimeFormat('en-GB',{weekday:'short',day:'numeric',month:'short',timeZone:'UTC'});
const weekdayName=new Intl.DateTimeFormat('en-GB',{weekday:'long',timeZone:'UTC'});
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
function churchRow(results,now){
 const result=results[0];
 const church=result.church;
 const card=document.createElement('article');
 card.className='church-row';
 const title=document.createElement('h3');
 title.className='church-name';
 const website=churchWebsiteLink(church);
 title.textContent=church.name;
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
 const today=now.slice(0,10);
 const tomorrow=new Date(Date.parse(today+'T00:00:00Z')+86400000).toISOString().slice(0,10);
 const current=wallMinutes(now);
 let day='', times;
 let singleLanguage;
 for(const mass of results){
  const date=mass.time.slice(0,10),clock=mass.time.slice(11,16);
  let dateHeading;
  if(date!==day){
   dateHeading=document.createElement('span');
   dateHeading.className='church-date';
   const dateLabel=date===today?'Today, ':date===tomorrow?'Tomorrow, ':'';
   dateHeading.textContent=dateLabel+cardDate.format(new Date(date+'T12:00:00Z'));
   times=document.createElement('ul');
   times.className='church-day';
   schedule.append(times);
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
  const language=document.createElement('span');
  language.className='church-time-language';
  language.textContent=languageLabel(mass.languages);
  const offset=mass.minutes-current;
  row.append(timeToggle);
  if(dateHeading)row.append(dateHeading);
  if(date===today&&offset<0){
   row.classList.add('church-time-started');
   const started=document.createElement('span');
   started.className='started';
   started.textContent='Started '+(-offset)+' min ago';
   row.append(started);
  }
  if(results.length===1)singleLanguage=language;
  if(mass.entryId&&church.reportingEnabled===true){
   row.classList.add('church-time-reportable');
   const flag=document.createElement('button');
   flag.type='button';
   flag.className='church-report-flag';
   flag.setAttribute('aria-label','Report an incorrect Mass time at '+church.name+' at '+clock);
   flag.setAttribute('aria-haspopup','dialog');
   flag.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 21V4m0 1c5-4 9 4 14 0v10c-5 4-9-4-14 0"/></svg>';
   flag.onclick=()=>openMassReport({churchId:church.id,churchName:church.name,entryId:mass.entryId,time:clock,occurrenceDate:date,viewedDate:displayedSearch.start});
   row.append(flag);
  }
  if(results.length>1)row.append(language);
  if(clock==='00:00'){
   const note=document.createElement('span');
   note.className='church-time-note';
   note.textContent='Midnight Mass';
   row.append(note);
  }
  times.append(row);
 }
 const locationStrip=document.createElement('div');
 locationStrip.className='church-location';
 const meta=document.createElement('p');
 meta.className='church-meta';
 const locality=document.createElement('strong');
 locality.textContent=church.locality;
 const pin=document.createElement('span');
 pin.setAttribute('aria-hidden','true');
 pin.className='locality-pin';
 pin.textContent='\u{1F4CD}';
 locality.append(pin);
 locality.title=church.locality;
 const distanceText=cardDistance.format(result.distance)+' km from '+displayedSearch.distanceOrigin;
 const separator=document.createElement('span');
 separator.textContent='·';
 separator.setAttribute('aria-hidden','true');
 meta.append(locality,separator,distanceHelpButton(distanceText));
 const directions=directionsLink(church);
 locationStrip.append(meta);
 const footer=document.createElement('div');
 footer.className='church-footer';
 if(singleLanguage)footer.append(singleLanguage);
 const actions=document.createElement('div');
 actions.className='church-actions';
 if(website)actions.append(website);
 actions.append(directions);
 footer.append(actions);
 card.append(schedule,title,locationStrip,footer);
 return card;
}
function clearResults(){
 $('expandSearch').close();
 $('recommendation').replaceChildren();$('recommendation').hidden=true;
 $('results').replaceChildren();$('upcoming').hidden=true;
 $('tomorrowTitle').hidden=true;
 displayedMatches=[];displayedSearch=null;displayedRecommendation=null;
 $('emptySearch').hidden=true;
 $('seeTomorrowInline').hidden=true;
 $('searchEveningInline').hidden=true;
 syncChurchFilter();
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
// Build choices from the full result set, never from the church-filtered subset.
function syncChurchFilter(matches=[]){
 const churchesById=new Map(matches.map(row=>[row.church.id,row.church]));
 if(!churchesById.has(selectedChurchId))selectedChurchId='';
 const choices=[...churchesById.values()].sort((a,b)=>a.name.localeCompare(b.name)||a.locality.localeCompare(b.locality));
 const names=new Map();
 for(const church of choices)names.set(church.name,(names.get(church.name)||0)+1);
 const options=[new Option('All churches',''),...choices.map(church=>new Option(church.name+(names.get(church.name)>1?' · '+church.locality:''),church.id))];
 const select=$('churchFilter');
 // Keep the native picker stable during clock updates when choices do not change.
 if(select.options.length!==options.length||options.some((option,index)=>option.value!==select.options[index]?.value||option.text!==select.options[index]?.text))select.replaceChildren(...options);
 select.value=selectedChurchId;
 $('clearChurchFilter').hidden=!selectedChurchId;
 $('churchFilterBar').hidden=!choices.length;
 $('resultsToolbar').hidden=!choices.length;
}
function startingSoonApplies(search,currentMinute){
 if(!search)return false;
 const midnight=wallMinutes(search.start+'T00:00');
 const first=midnight+search.preset.from;
 // Anytime includes the following midnight Mass, as in the main results.
 const last=midnight+search.preset.to-(search.mode==='anytime'?0:1);
 return first<=currentMinute+recommendationWindowMinutes&&last>currentMinute;
}
function renderChurchResults(){
 if(!displayedSearch)return;
 const currentMinute=currentWallMinutes();
 const now=maltaNow();
 displayedMatches=displayedMatches.filter(row=>massStillVisible(row.minutes,currentMinute));
 const matches=displayedMatches;
 const recommendIfSoon=matches.length>0&&startingSoonApplies(displayedSearch,currentMinute);
 displayedRecommendation=recommendIfSoon?reachableRecommendation(matches,currentMinute,recommendationWindowMinutes):null;
 syncChurchFilter(matches);
 const visibleMatches=selectedChurchId?matches.filter(row=>row.church.id===selectedChurchId):matches;
 const recommendation=selectedChurchId?(recommendIfSoon?reachableRecommendation(visibleMatches,currentMinute,recommendationWindowMinutes):null):displayedRecommendation;
 const byChurch=$('sortMode').value==='church';
 const byTime=(a,b)=>a.time.localeCompare(b.time)||a.distance-b.distance;
 $('status').textContent='';
 renderEmptySearch(matches.length,now,currentMinute);
 const tomorrowHeading=$('tomorrowTitle');
 const nextDay=followingDay(now.slice(0,10));
 tomorrowHeading.hidden=!matches.length||displayedSearch.start!==nextDay||displayedSearch.mode!=='morning';
 if(!tomorrowHeading.hidden){
  tomorrowHeading.textContent='Tomorrow Morning – '+weekdayName.format(new Date(nextDay+'T12:00:00Z'));
 }
 const panel=$('recommendation');
 panel.replaceChildren();
 $('results').replaceChildren();
 panel.hidden=!recommendIfSoon;
 if(recommendIfSoon){
  const header=document.createElement('header');
  header.className='recommendation-header';
  const title=document.createElement('h2');
  title.id='startingSoonTitle';
  title.textContent='Starting Soon';
  header.append(title);
  panel.append(header);
  if(recommendation){
   const minutes=Math.ceil(recommendation.minutes-currentMinute);
   const countdown=document.createElement('span');
   countdown.className='recommendation-countdown';
   countdown.textContent='In '+minutes+(minutes===1?' minute':' minutes');
   header.append(countdown);
   panel.append(churchRow([recommendation],now));
  }else{
   const message=document.createElement('p');
   const matchingSoon=visibleMatches.some(row=>row.minutes>currentMinute&&row.minutes<=currentMinute+recommendationWindowMinutes);
   message.textContent=matchingSoon
    ?'No reachable Mass starts in the next 45 minutes.'
    :'No Mass matches your filters in the next 45 minutes.';
   panel.append(message);
  }
 }
 const remaining=visibleMatches.filter(result=>result!==recommendation);
 $('sortMode').hidden=!remaining.length&&!recommendation;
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
const statusClock=new Intl.DateTimeFormat('en-GB',{hour:'numeric',minute:'2-digit',hour12:true,timeZone:'UTC'});
function renderEmptySearch(matchCount,now,currentMinute){
 const panel=$('emptySearch');
 const tomorrowAvailable=canShowTomorrow(now,currentMinute);
 const eveningAvailable=canSearchEvening(now,currentMinute);
 $('seeTomorrowInline').hidden=!tomorrowAvailable;
 $('searchEveningInline').hidden=!eveningAvailable;
 panel.hidden=!!matchCount;
 if(panel.hidden)return;
 const {start,locality,language,radius,preset,originLabel,originLocality,usingGps,mode}=displayedSearch;
 const today=now.slice(0,10);
 const day=start===today?'Today':start===followingDay(today)?'Tomorrow':shortDate(start,true);
 const criteria=[day,preset.label,language||'Any language',locality&&'Only '+locality].filter(Boolean).join(' · ');
 const title='No mass found within '+radius+' km';
 const finalSearch=!eveningAvailable&&!tomorrowAvailable&&!nextExpansionRadius(radius);
 const message=finalSearch?'Sorry, no Mass was found with your current filters.':title+'.';
 if($('emptySearchMessage').textContent!==message)$('emptySearchMessage').textContent=message;
 $('emptySearchFilters').textContent='Filters: '+criteria+(finalSearch?' · '+radius+' km':'');
 $('expandSearchFilters').textContent='Filters: '+criteria;
 $('expandSearchTitle').textContent=title;
 $('expandSearchCriteria').textContent='Searched from '+originLabel;
 const gps=usingGps?'GPS on'+(originLocality?' ('+originLocality+')':''):'GPS off · Searching from '+originLocality;
 $('emptySearchClock').textContent=shortDate(today)+' · '+statusClock.format(new Date(now+'Z'))+' Malta time · '+gps;
 let hint='';
 if(eveningAvailable)hint='Morning is selected. No upcoming morning Mass today.';
 else if(start===today&&mode==='morning')hint='No upcoming morning Mass today.';
 else if(start===today&&mode==='evening')hint='Looking for evening Masses today.';
 else if(start===today&&mode==='anytime')hint=currentMinute>=wallMinutes(today+'T00:00')+timePresets.evening.from
  ?'Looking for Mass later today.':'Looking for upcoming Masses at any time today.';
 $('emptySearchHint').textContent=hint;
 $('emptySearchHint').hidden=!hint;
}
function nextExpansionRadius(radius){
 return [5,10].find(distance=>distance>radius);
}
let lastExpansionCriteria='';
function offerSearchExpansion(){
 const dialog=$('expandSearch');
 if(searchInProgress||!displayedSearch||displayedMatches.length||hasPendingQuickFilters()||
    ['settingsBackdrop','pickerBackdrop','distanceHelpBackdrop','timeModalBackdrop','localityPickerBackdrop'].some(id=>!$(id).hidden))return;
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
 if(!$('upcoming').hidden&&!$('tomorrowTitle').hidden)return;
 const action=[$('searchEveningInline'),$('seeTomorrowInline')].find(button=>!button.hidden);
 (action||$('context')).focus();
});
$('expandSearchClose').addEventListener('click',()=>$('expandSearch').close());
async function revealTomorrow(){
 if(searchInProgress||!canShowTomorrow(maltaNow(),currentWallMinutes()))return;
 const {origin,nextDay}=displayedSearch;
 $('radius').value=pageRadius.value=String(defaultRadius);
 $('searchDate').value=nextDay;
 setTimeMode('morning');
 quickDateDraft=null;
 quickTimeDraft=null;
 updateSearchControls();
 $('expandSearch').close();
 await search({origin});
 const title=$('tomorrowTitle');
 if(!$('expandSearch').open)(title.hidden||$('upcoming').hidden?$('context'):title).focus();
}
$('seeTomorrowInDialog').addEventListener('click',revealTomorrow);
$('seeTomorrowInline').addEventListener('click',revealTomorrow);
function searchThisEvening(){
 if(searchInProgress||!canSearchEvening(maltaNow(),currentWallMinutes()))return;
 const {origin}=displayedSearch;
 setTimeMode('evening');
 quickTimeDraft=null;
 updateSearchControls();
 $('expandSearch').close();
 void search({origin});
}
$('searchEveningInline').addEventListener('click',searchThisEvening);
$('searchEveningInDialog').addEventListener('click',searchThisEvening);
$('expandSearchRadius').addEventListener('click',()=>{
 if(searchInProgress||!displayedSearch)return;
 const radius=nextExpansionRadius(displayedSearch.radius);
 if(!radius)return;
 const {origin}=displayedSearch;
 $('radius').value=pageRadius.value=String(radius);
 updateSearchControls();
 $('expandSearch').close();
 void search({origin,wideningRadius:radius});
});
function nearestLocality(latitude,longitude){
 return localityCentres.map(locality=>({locality,distance:distanceKm(latitude,longitude,{lat:locality.latitude,lon:locality.longitude})})).sort((a,b)=>a.distance-b.distance)[0]?.locality.name;
}
function updateContext(start,label,radius,preset,selectedLocality){
 const gpsMatch=label.match(/^GPS location · nearest locality (.+)$/);
 const area=gpsMatch?gpsMatch[1]+' (GPS)':label==='Your GPS location'?'Your location':label;
 const locationLine=document.createElement('span');
 locationLine.textContent=area+(selectedLocality?' · '+selectedLocality+' (Selected)':'');
 const filterLine=document.createElement('span');
 const dateText=document.createElement('strong');
 dateText.className='search-summary-date';
 dateText.textContent=shortDate(start);
 filterLine.append(dateText,' · '+preset.label+' · Distance: '+radius+' km');
 if($('language').value)filterLine.append(' · '+MASS_LANGUAGES[$('language').value]);
 $('context').replaceChildren(locationLine,filterLine);
}

const timeOptions=[...document.querySelectorAll('input[name=timePreset]')];
function selectedTimeMode(){return timeOptions.find(option=>option.checked).value}
function setTimeMode(mode){timeOptions.find(option=>option.value===mode).checked=true}
function filterValues(){
 return {gps:$('gpsEnabled').checked,place:$('place').value,date:$('searchDate').value,radius:$('radius').value,language:$('language').value,
  mode:selectedTimeMode(),from:$('rangeFrom').value,to:$('rangeTo').value};
}
function syncFilterControls(){
 const all=$('place').value==='*';
 if(!$('gpsEnabled').checked&&!$('place').value){
  $('place').value=offlineDefaultPlace();
  $('radius').value=String(maximumRadius);
 }
 $('place').options[0].disabled=false;
 $('settingsRadiusAll').disabled=Number($('radius').value)===maximumRadius;
 $('resetSearch').classList.toggle('changed',!$('gpsEnabled').checked||!!$('place').value||!!$('searchDate').value||selectedTimeMode()!=='anytime'||Number($('radius').value)!==defaultRadius||!!$('language').value);

 const selectedWithGps=$('gpsEnabled').checked&&!!$('place').value&&!all;
 $('placeToggle').value=$('place').selectedOptions[0]?.textContent||'';
 $('openLocalityPicker').textContent=$('placeToggle').value;
 const hint=$('localityHint');
 if(hint)hint.textContent=$('gpsEnabled').checked?(selectedWithGps?'Churches in this locality · distances from your GPS location.':'Distances measured from your GPS location.'):'Distances measured from your home locality’s centre.';
}
let settingsSnapshot=null;
let settingsReturnFocus=null;
function distanceHelpButton(distanceText){
 const button=document.createElement('button');
 button.type='button';
 button.className='church-distance';
 button.textContent=distanceText;
 button.title=distanceText;
 button.setAttribute('aria-haspopup','dialog');button.setAttribute('aria-controls','distanceHelp');
 button.addEventListener('click',()=>showDistanceHelp(button));
 return button;
}
let helpReturnFocus=null;
function showDistanceHelp(trigger){
 helpReturnFocus=trigger;
 $('distanceHelpBackdrop').hidden=false;syncModalState();$('closeDistanceHelp').focus();
}
function hideDistanceHelp(){
 $('distanceHelpBackdrop').hidden=true;syncModalState();
 const trigger=helpReturnFocus?.isConnected?helpReturnFocus:$('context');
 trigger?.focus();
}
$('closeDistanceHelp').addEventListener('click',hideDistanceHelp);
$('distanceHelpBackdrop').addEventListener('click',event=>{if(event.target===$('distanceHelpBackdrop'))hideDistanceHelp()});
function syncModalState(){
 const active=!$('localityPickerBackdrop').hidden?'localityPickerBackdrop':!$('distanceHelpBackdrop').hidden?'distanceHelpBackdrop':!$('timeModalBackdrop').hidden?'timeModalBackdrop':!$('pickerBackdrop').hidden?'pickerBackdrop':!$('settingsBackdrop').hidden?'settingsBackdrop':null;
 const locked=document.body.classList.contains('radius-locked');
 document.body.style.overflow=active?'hidden':'';
 for(const child of document.body.children)child.inert=active?child.id!==active:locked&&quickFilterBackdrop.has(child);
 $('context').inert=locked;
}
function showSettings(){
 if(!$('settingsBackdrop').hidden)return;
 updateSearchControls();
 settingsSnapshot=filterValues();
 settingsReturnFocus=document.activeElement;
 $('settingsBackdrop').hidden=false;
 $('toggleSettings').setAttribute('aria-expanded','true');
 $('context').setAttribute('aria-expanded','true');
 $('toggleSettings').setAttribute('aria-label','Close search settings');
 $('toggleSettings').title='Close search settings';
 syncModalState();
 $('closeSettings').focus();
}
function hideSettings(discardChanges=true){
 if($('settingsBackdrop').hidden)return;
 if(discardChanges&&settingsSnapshot){
  $('gpsEnabled').checked=settingsSnapshot.gps;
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
 $('context').setAttribute('aria-expanded','false');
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
 $('applySearch').disabled=invalidRange;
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
 pickerOpener?.focus();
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
 $(timeModalDraft.target+'Button').focus();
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
 $('quickRadiusMin').disabled=value===minimumRadius;
 $('quickRadiusMax').disabled=value===maximumRadius;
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
 $('quickRadiusMin').addEventListener('click',()=>setRadius(minimumRadius));
 $('quickRadiusMax').addEventListener('click',()=>setRadius(maximumRadius));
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
$('context').addEventListener('click',()=>showSettings());
$('closeSettings').addEventListener('click',()=>hideSettings(true));
$('cancelSettings').addEventListener('click',()=>hideSettings(true));
$('settingsBackdrop').addEventListener('click',event=>{if(event.target===$('settingsBackdrop'))hideSettings(true)});
$('resetSearch').addEventListener('click',()=>{
 $('gpsEnabled').checked=true;$('place').value='';$('searchDate').value='';$('radius').value=String(defaultRadius);$('language').value='';
 setTimeMode('anytime');
 $('rangeFrom').value='09:00';$('rangeTo').value='11:30';
 updateSearchControls();hideSettings(false);search();
});
$('gpsEnabled').addEventListener('change',()=>{
 if(!$('gpsEnabled').checked){
  $('place').value=offlineDefaultPlace();
  $('radius').value=String(maximumRadius);
 }
 closeLocalityChoices();
 syncFilterControls();
});
function savedHomeLocality(){
 try{
  const home=localStorage.getItem('bag-day-locality-v1');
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
 localityTapActive=false;queuedLocalityQuery=null;renderedLocalityKey=null;
 $('placeChoices').hidden=true;
 $('placeToggle').setAttribute('aria-expanded','false');
 $('placeToggle').removeAttribute('aria-activedescendant');
 $('placeToggle').value=$('place').selectedOptions[0]?.textContent||'';
 $('openLocalityPicker').textContent=$('placeToggle').value;
 activeLocality=-1;
 syncModalState();
 if(wasOpen)$('openLocalityPicker').focus({preventScroll:true});
}
function finishLocalityTap(){
 localityTapActive=false;
 const query=queuedLocalityQuery;queuedLocalityQuery=null;
 if(query!==null)renderLocalityChoices(query);
}
function renderLocalityChoices(query=''){
 if(localityTapActive){queuedLocalityQuery=query;return}
 $('localityPickerBackdrop').hidden=false;syncModalState();
 const list=$('placeChoices'),options=[...$('place').options];
 const key=localityKey(query);
 if(!list.hidden&&key===renderedLocalityKey)return;
 renderedLocalityKey=key;
 const ordered=[options[1],...(options[0].disabled?[]:[options[0]]),...options.slice(2)]
  .filter(option=>option.value==='*'||localityKey(option.textContent).includes(key));
 list.replaceChildren(...ordered.map((option,index)=>{
  const button=document.createElement('button');
  button.type='button';button.tabIndex=-1;button.id='locality-option-'+index;
  button.setAttribute('role','option');
  button.textContent=option.textContent;
  button.setAttribute('aria-selected',String(option.selected));
  button.setAttribute('aria-pressed',String(option.selected));
  let gesture=null,ignorePointerClick=false,committed=false;
  const selectLocality=(touch=false)=>{
   if(committed||list.hidden)return;
   committed=true;selectingLocality=true;
   $('radius').value=String(option.value===''?defaultRadius:maximumRadius);
   if(option.value==='')$('gpsEnabled').checked=true;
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
  $('placeToggle').value=$('place').selectedOptions[0]?.textContent||'';
 $('openLocalityPicker').textContent=$('placeToggle').value;return;
 }
 renderLocalityChoices($('placeToggle').value);
});
$('placeDropdown').addEventListener('click',()=>{
 if(!$('placeChoices').hidden){closeLocalityChoices();return}
 $('placeToggle').focus();$('placeToggle').select();renderLocalityChoices();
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
 if(!$('placeChoices').hidden&&!$('localityPicker').contains(event.target)&&event.target!==$('openLocalityPicker'))closeLocalityChoices();
});
const pageRadius=$('pageRadius').querySelector('input');
const quickTimeButtons=[...$('quickTimeFilters').querySelectorAll('button')];
const quickFilterBackdrop=new Set(document.querySelectorAll('.page-header,#massDataNotice,#status,#resultsToolbar,#recommendation,#emptySearch,#upcoming,#sponsorDock'));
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
 if(searchInProgress)return;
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
 try{await refreshSchedules();searchInProgress=false;await search()}
 catch(error){console.error('Mass refresh failed',error);clearResults();$('status').textContent='Could not refresh Mass schedules. Try again.';searchInProgress=false;stopLoading()}
});

$('churchFilter').addEventListener('change',()=>{selectedChurchId=$('churchFilter').value;renderChurchResults()});
$('clearChurchFilter').addEventListener('click',()=>{selectedChurchId='';renderChurchResults();$('churchFilter').focus()});
const sortMode=$('sortMode');
const savedSortMode=readPreference(sortModeKey);
sortMode.value=[...sortMode.options].some(option=>option.value===savedSortMode)?savedSortMode:'church';
sortMode.addEventListener('change',()=>{
 savePreference(sortModeKey,sortMode.value);
 renderChurchResults();
});
document.addEventListener('keydown',event=>{
 if($('expandSearch').open)return;
 if(event.key==='Escape'){
  if(!$('localityPickerBackdrop').hidden){event.preventDefault();closeLocalityChoices()}
  else if(!$('distanceHelpBackdrop').hidden){event.preventDefault();hideDistanceHelp()}
  else if(!$('timeModalBackdrop').hidden){event.preventDefault();closeTimeModal()}
  else if(!$('pickerBackdrop').hidden){event.preventDefault();closeDateTimePicker()}
  else if(!$('settingsBackdrop').hidden){event.preventDefault();hideSettings(true)}
  return;
 }
 if(event.key!=='Tab')return;
 const container=!$('localityPickerBackdrop').hidden?$('localityPicker'):!$('distanceHelpBackdrop').hidden?$('distanceHelp'):!$('timeModalBackdrop').hidden?$('timeModal'):!$('pickerBackdrop').hidden?document.querySelector('.date-time-picker'):!$('settingsBackdrop').hidden?$('settings'):null;
 if(!container)return;
 const focusable=[...container.querySelectorAll('button:not([disabled]),select:not([disabled]),input:not([disabled]),a[href]')].filter(item=>item.tabIndex>=0&&item.getClientRects().length>0);
 if(!focusable.length)return;
 const first=focusable[0],last=focusable[focusable.length-1];
 if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus()}
 else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus()}
});
updateSearchControls();
let searchInProgress=false;
function showLoading(message='Fetching Mass Data'){
 $('massLoadingMessage').textContent=message;
 $('massLoading').hidden=false;
 $('toggleSettings').disabled=true;
 $('context').disabled=true;
 $('refreshMasses').disabled=true;
 for(const control of $('pageRadius').querySelectorAll('button,select'))control.disabled=true;
}
function stopLoading(){
 $('massLoading').hidden=true;
 $('toggleSettings').disabled=false;
 $('context').disabled=false;
 $('refreshMasses').disabled=false;
 for(const control of $('pageRadius').querySelectorAll('button,select'))control.disabled=false;
 syncRadiusStepper(pageRadius);
}
async function search({countUsage=true,origin,wideningRadius}={}){
 if(!schedulesLoaded||searchInProgress)return;
 searchInProgress=true;
 showLoading(wideningRadius?'Searching within '+wideningRadius+' km…':undefined);
 const feedbackDelay=wideningRadius?new Promise(resolve=>setTimeout(resolve,1500)):null;
 if(wideningRadius)$('emptySearch').hidden=true;
 try{
  if(await runSearch({preserveRadiusDraft:!countUsage,origin})){
   if(feedbackDelay)await feedbackDelay;
   renderChurchResults();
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
async function runSearch({preserveRadiusDraft,origin}){
 const sequence=++searchId;

 const now=maltaNow();
 syncFilterControls();
 const start=$('searchDate').value||now.slice(0,10);
 const mode=selectedTimeMode();
 const preset=searchPreset(mode,$('rangeFrom').value,$('rangeTo').value);
 const home=savedHomeLocality();
 const locality=localityCentres.find(item=>item.name===$('place').value);
 const usingGps=$('gpsEnabled').checked;
 const all=$('place').value==='*';
 const radius=Number($('radius').value);
 const languageCode=$('language').value;
 const selectedLocality=!all?locality?.name:null;
 const effectiveRadius=radius;

 if(!preserveRadiusDraft||!hasPendingQuickFilters())pageRadius.value=String(radius);
 pageRadius.closest('.radius-stepper').hidden=false;
 syncQuickFilters();

 $('context').classList.toggle('custom-search',all||!usingGps||!!$('searchDate').value||mode!=='anytime'||!!selectedLocality);
 updateContext(start,usingGps?(all?'All localities':'Your GPS location'):home?(selectedLocality||'All localities')+' · from '+home.name:'Location unavailable',effectiveRadius,preset,usingGps?selectedLocality:null);
 let latitude,longitude;
 if(!usingGps){
  if(!home){
   clearResults();
   $('status').textContent='Turn on GPS or set your home locality in the main app settings.';
   return;
  }
  latitude=home.latitude;
  longitude=home.longitude;
 }
 else{
  try{
   const coordinates=origin??await new Promise((resolve,reject)=>navigator.geolocation.getCurrentPosition(result=>resolve(result.coords),reject,{timeout:10000,maximumAge:0}));
   if(sequence!==searchId)return;

   latitude=coordinates.latitude;longitude=coordinates.longitude;
   updateContext(start,all?'All localities (GPS)':'GPS location · nearest locality '+nearestLocality(latitude,longitude),effectiveRadius,preset,selectedLocality);
  }catch{
   if(sequence===searchId){clearResults();updateContext(start,'Location unavailable',effectiveRadius,preset,selectedLocality);$('status').textContent='Try GPS again or use your saved home locality.';showSettings()}
   return;
  }
 }
 if(sequence!==searchId)return;
 const sponsorLocality=usingGps?nearestLocality(latitude,longitude):locality?.name||home?.name;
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
 const selectedKey=localityKey(selectedLocality);
 const nearby=churches.filter(church=>church&&Number.isFinite(church.lat)&&Number.isFinite(church.lon))
  .flatMap(church=>{
   const distance=distanceKm(latitude,longitude,church);
   if(distance>radius||(selectedKey&&localityKey(church.locality)!==selectedKey))return [];
   return dates.flatMap(day=>[...new Set(dayTimes(church,day))].map(clock=>{
    const time=day+'T'+clock;
    const minutes=wallMinutes(time);
    return {church,time,distance,minutes,entryId:massEntryId(church,day,clock),languages:(codes=>codes.length?codes:['mt'])(massLanguages(church,day,clock))};
   }));
  }).filter(({minutes,languages})=>
   (!languageCode||languages.includes(languageCode))&&massStillVisible(minutes,currentMinute)
  );
 const matches=nearby.filter(({time,minutes})=>{
   const nextMidnight=time===nextDay+'T00:00';
   return (nextMidnight&&mode==='anytime')||(minutes>=midnight+preset.from&&minutes<midnight+preset.to);
  });
 displayedMatches=matches;
 const distanceOrigin=usingGps?'you':home.name;
 const originLocality=usingGps?nearestLocality(latitude,longitude):home.name;
 const originLabel=usingGps?'your location'+(originLocality?' ('+originLocality+')':''):originLocality;
 displayedSearch={start,nextDay,locality:selectedLocality,language:MASS_LANGUAGES[languageCode],radius,preset,distanceOrigin,originLocality,originLabel,usingGps,mode,origin:{latitude,longitude}};
 if(matches.length){
  lastExpansionCriteria='';
  $('expandSearch').close();
 }
 syncQuickFilters();
 return true;
}

$('filters').addEventListener('submit',event=>{
 event.preventDefault();
 updateSearchControls();
 if($('applySearch').disabled)return;
 hideSettings(false);
 search();
});
function applySchedules(data){
 churches=data.churches;
 const place=$('place').value,language=$('language').value;
 while($('place').options.length>2)$('place').remove(2);
 populateLocalities();
 if([...$('place').options].some(o=>o.value===place))$('place').value=place;
 while($('language').options.length>1)$('language').remove(1);
 const languageCodes=new Set(['mt']);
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
showLoading();
currentEntry=await readCached();
await window.BAG_DAY_TEST_CLOCK?.ready;
if(currentEntry){applySchedules(currentEntry.data);dataNotice(navigator.onLine?'':'');await search();
 void refreshSchedules().then(async changed=>{if(changed){while(searchInProgress)await new Promise(r=>setTimeout(r,100));await search({countUsage:false});}}).catch(console.warn);
}else{
 try{await refreshSchedules();await search();}catch(error){console.error(error);$('status').textContent='Church schedules could not be loaded. Connect to the internet and refresh.';stopLoading();}
}

// Update clock-based eligibility only; schedule and GPS refresh remain manual.
let lastEligibilityMinute=wallMinutes(maltaNow());
function updateTimeEligibility(){
 const current=currentWallMinutes();
 const minute=Math.floor(current);
 const hasExpired=displayedMatches.some(row=>!massStillVisible(row.minutes,current));
 const recommendationChanged=startingSoonApplies(displayedSearch,current)&&reachableRecommendation(displayedMatches,current,recommendationWindowMinutes)!==displayedRecommendation;
 const tomorrowAvailable=canShowTomorrow(maltaNow(),current);
 const tomorrowChanged=tomorrowAvailable===$('seeTomorrowInline').hidden;
 if(minute===lastEligibilityMinute&&!hasExpired&&!recommendationChanged&&!tomorrowChanged)return;
 lastEligibilityMinute=minute;
 if(!schedulesLoaded||searchInProgress)return;
 renderChurchResults();
 offerSearchExpansion();
}
setInterval(()=>{if(!document.hidden)updateTimeEligibility()},1000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)updateTimeEligibility()});
window.addEventListener('bag-day-test-clock-changed',async()=>{
 while(searchInProgress)await new Promise(resolve=>setTimeout(resolve,100));
 const origin=displayedSearch?.origin;
 $('searchDate').value='';
 quickDateDraft=null;
 lastExpansionCriteria='';
 clearResults();
 updateSearchControls();
 await search({countUsage:false,origin});
});

