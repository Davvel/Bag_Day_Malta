import {readCached,checkSchedules} from './cache.mjs?v=1.1.252';
import {localityCentres} from '../noticeboard/locality-centres.mjs?v=1.1.252';
import {MASS_LANGUAGES,massLanguages,languageLabel,massTimes} from './schedule.mjs?v=1.1.252';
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
let timeSelectionExplicit=false;

function maltaNow(){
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
function currentWallMinutes(){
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
 morning:{label:'Morning',from:300,to:720},
 afternoon:{label:'Afternoon',from:720,to:990},
 evening:{label:'Evening',from:990,to:1200},
 night:{label:'Night',from:1200,to:1740},
 anytime:{label:'Anytime',from:0,to:1440}
};
const recentMassMinutes=5;
function searchPreset(mode,from,to){
 if(mode!=='range')return timePresets[mode];
 const minutes=clock=>wallMinutes('1970-01-01T'+clock);
 return {label:from+'–'+to,from:minutes(from),to:minutes(to)+1};
}
function presetSummary(value,preset){
 return compactSearchTime(value).split(' · ')[0]+' · '+preset.label;
}
function iconLink(href,label,svg,className=''){
 const link=document.createElement('a');
 link.className='icon-link '+className;
 link.href=href;
 link.target='_blank';
 link.rel='noopener noreferrer';
 link.setAttribute('aria-label',label);
 link.title=label;
 link.innerHTML=svg;
 return link;
}
function directionsLink(church){
 const url='https://www.google.com/maps/dir/?api=1&travelmode=driving&destination='+church.lat+','+church.lon;
 return iconLink(url,'Get driving directions to '+church.name,'<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M3.3 10.1 20 2.8c.8-.4 1.6.4 1.2 1.2l-7.3 16.7c-.4.9-1.7.7-1.9-.2l-1.4-6.7-6.7-1.4c-.9-.2-1.1-1.5-.2-1.9Zm8.7 2.8 1.1 5.2 5.7-12.9-12.9 5.7 5.2 1.1 4.1-4.1 1 1-4.2 4Z"/></svg>');
}
function churchWebsiteLink(church){
 const value=church.website||church.listing;
 if(!value)return null;
 try{
  const url=new URL(value);
  if(!['https:','http:'].includes(url.protocol))return null;
  return iconLink(url.href,'Open church page for '+church.name,'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 3h7v7M21 3 10 14"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/></svg>','website-link');
 }catch{return null}
}
const cardDate=new Intl.DateTimeFormat('en-GB',{weekday:'short',day:'numeric',month:'short',timeZone:'UTC'});
function compactSearchTime(value, includeYear=false){
 const date=new Date(value.slice(0,10)+'T12:00:00Z');
 const options={weekday:'short',day:'numeric',month:'short',timeZone:'UTC'};
 if(includeYear||value.slice(0,4)!==maltaNow().slice(0,4))options.year='numeric';
 return new Intl.DateTimeFormat('en-GB',options).format(date)+' · '+value.slice(11,16)+' Malta time';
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
 if(website){
  const name=document.createElement('span');
  name.textContent=church.name;
  website.prepend(name);
  title.append(website);
 }else title.textContent=church.name;

 const schedule=document.createElement('div');
 schedule.className='church-times';
 const today=now.slice(0,10);
 const tomorrow=new Date(Date.parse(today+'T00:00:00Z')+86400000).toISOString().slice(0,10);
 const current=wallMinutes(now);
 let day='', times;
 for(const mass of results){
  const date=mass.time.slice(0,10),clock=mass.time.slice(11,16);
  if(date!==day){
   const dateHeading=document.createElement('h4');
   dateHeading.className='church-date';
   const dateLabel=date===today?'Today, ':date===tomorrow?'Tomorrow, ':'';
   dateHeading.textContent=dateLabel+cardDate.format(new Date(date+'T12:00:00Z'));
   times=document.createElement('ul');
   times.className='church-day';
   schedule.append(dateHeading,times);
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
  if(date===today&&offset<0){
   row.classList.add('church-time-started');
   const started=document.createElement('span');
   started.className='started';
   started.textContent='Started '+(-offset)+' min ago';
   row.append(started);
  }
  row.append(language);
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
 locality.title=church.locality;
 const distanceText=cardDistance.format(result.distance)+' km from '+displayedSearch.distanceOrigin;
 const separator=document.createElement('span');
 separator.textContent='·';
 separator.setAttribute('aria-hidden','true');
 meta.append(locality,separator,distanceHelpButton(distanceText));
 const directions=directionsLink(church);
 const directionsLabel=document.createElement('span');
 directionsLabel.className='church-directions-label';
 directionsLabel.textContent='Directions';
 directions.prepend(directionsLabel);
 directions.setAttribute('aria-label','Directions to '+church.name);
 locationStrip.append(meta,directions);
 card.append(title,locationStrip,schedule);
 return card;
}
function clearResults(){
 $('recommendation').replaceChildren();$('recommendation').hidden=true;
 $('results').replaceChildren();$('upcoming').hidden=true;
 displayedMatches=[];displayedSearch=null;displayedRecommendation=null;
 $('emptySearch').hidden=true;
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
function syncChurchFilter(){
 const churchesById=new Map(displayedMatches.map(row=>[row.church.id,row.church]));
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
function renderChurchResults(){
 if(!displayedSearch)return;
 const currentMinute=currentWallMinutes();
 const now=maltaNow();
 const selectedDate=displayedSearch.start.slice(0,10);
 const recommendIfSoon=selectedDate===now.slice(0,10);
 displayedMatches=displayedMatches.filter(row=>massStillVisible(row.minutes,currentMinute));
 displayedRecommendation=recommendIfSoon?reachableRecommendation(displayedMatches,currentMinute,recommendationWindowMinutes):null;
 syncChurchFilter();
 const visibleMatches=selectedChurchId?displayedMatches.filter(row=>row.church.id===selectedChurchId):displayedMatches;
 const recommendation=selectedChurchId?(recommendIfSoon?reachableRecommendation(visibleMatches,currentMinute,recommendationWindowMinutes):null):displayedRecommendation;
 const byChurch=$('sortMode').value==='church';
 const byTime=(a,b)=>a.time.localeCompare(b.time)||a.distance-b.distance;
 $('status').textContent='';
 renderEmptySearch();
 const panel=$('recommendation');
 panel.replaceChildren();
 $('results').replaceChildren();
 panel.hidden=!recommendIfSoon;
 if(recommendIfSoon){
  const header=document.createElement('h2');
  header.className='recommendation-header';
  header.id='startingSoonTitle';
  header.textContent='Starting Soon';
  panel.append(header);
  if(recommendation){
   panel.append(churchRow([recommendation],now));
  }else{
   const message=document.createElement('p');
   message.textContent='No Mass found to start in 45 minutes.';
   panel.append(message);
  }
 }
 const remaining=visibleMatches.filter(result=>result!==recommendation);
 $('sortControl').hidden=!remaining.length&&!recommendation;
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
  const baseline=recommendIfSoon?currentMinute:wallMinutes(selectedDate+'T00:00');
  const sorted=orderChurchGroups([...groups.values()],baseline);
  for(const group of sorted)$('results').append(churchRow(group,now));
 }else{
  for(const result of remaining)$('results').append(churchRow([result],now));
 }
 $('upcoming').hidden=false;
 fitCardDistances();
}
function renderEmptySearch(){
 const panel=$('emptySearch');
 panel.hidden=!!displayedMatches.length;
 if(panel.hidden)return;
 const {start,locality,language,radius,preset}=displayedSearch;
 const area=locality?' in '+locality:'';
 const time=preset?.label==='Anytime'?'':preset?' ('+preset.label+')':' at or after '+start.slice(11,16);
 const spoken=language?' in '+language:'';
 $('emptySearchMessage').textContent='No Masses found'+area+' on '+displayDate(start)+time+spoken+' within '+radius+' km.';
 const changes=[];
 if(radius<maximumRadius)changes.push('widening the radius');
 if(locality)changes.push('choosing All localities');
 if(language)changes.push('selecting Any language');
 changes.push('changing the date or time');
 $('emptySearchHint').textContent='Try '+new Intl.ListFormat('en-GB',{type:'disjunction'}).format(changes)+'.';
}
function nearestLocality(latitude,longitude){
 return localityCentres.map(locality=>({locality,distance:distanceKm(latitude,longitude,{lat:locality.latitude,lon:locality.longitude})})).sort((a,b)=>a.distance-b.distance)[0]?.locality.name;
}
function updateContext(start,label,radius,preset,selectedLocality){
 const gpsMatch=label.match(/^GPS location · nearest locality (.+)$/);
 const area=gpsMatch?gpsMatch[1]+' (GPS)':label==='Your GPS location'?'Your location':label;
 const locationLine=document.createElement('span');
 locationLine.textContent=area+(selectedLocality?' · '+selectedLocality+' (Selected)':'');
 const filterLine=document.createElement('span');
 const dateAndTime=preset?presetSummary(start,preset):compactSearchTime(start).replace(/ Malta time$/,'');
 filterLine.textContent=dateAndTime+' · Radius: '+radius+' km';
 if($('language').value)filterLine.append(' · '+MASS_LANGUAGES[$('language').value]);
 $('context').replaceChildren(locationLine,filterLine);
}

let lastSearchStart='';
function filterValues(){return {gps:$('gpsEnabled').checked,place:$('place').value,when:$('when').value,radius:$('radius').value,language:$('language').value,timeExplicit:timeSelectionExplicit}}
function syncFilterControls(){
 const all=$('place').value==='*';
 if(!$('gpsEnabled').checked&&!$('place').value){
  $('place').value=offlineDefaultPlace();
  $('radius').value=String(maximumRadius);
 }
 $('place').options[0].disabled=false;
 $('resetSearch').classList.toggle('changed',!$('gpsEnabled').checked||!!$('place').value||!!$('when').value||$('radius').value!=='1'||!!$('language').value);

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
$('openDistanceHelp').addEventListener('click',event=>showDistanceHelp(event.currentTarget));
$('distanceHelpBackdrop').addEventListener('click',event=>{if(event.target===$('distanceHelpBackdrop'))hideDistanceHelp()});
function syncModalState(){
 const active=!$('localityPickerBackdrop').hidden?'localityPickerBackdrop':!$('distanceHelpBackdrop').hidden?'distanceHelpBackdrop':!$('timeModalBackdrop').hidden?'timeModalBackdrop':!$('pickerBackdrop').hidden?'pickerBackdrop':!$('settingsBackdrop').hidden?'settingsBackdrop':null;
 document.body.style.overflow=active?'hidden':'';
 for(const child of document.body.children)child.inert=!!active&&child.id!==active;
}
function showSettings(){
 if(!$('settingsBackdrop').hidden)return;
 updateSelectedTimeSummary();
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
  $('when').value=settingsSnapshot.when;
  timeSelectionExplicit=settingsSnapshot.timeExplicit;
  $('radius').value=settingsSnapshot.radius;
  $('language').value=settingsSnapshot.language;
  updateSelectedTimeSummary();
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
let pickerDraft=null;
let pickerMonth=null;
let returnFocus=null;
let initialPickerState='';
let pickerTimeExplicit=false;
function pickerState(){
 const mode=document.querySelector('input[name=timePreset]:checked').value;
 return JSON.stringify([pickerDraft.date,mode,...(mode==='range'?[$('rangeFrom').value,$('rangeTo').value]:[])]);
}
const pad2=value=>String(value).padStart(2,'0');
function pickerValue(){return pickerDraft.date+'T'+pad2(pickerDraft.hour)+':'+pad2(pickerDraft.minute)}
function updatePickerPreview(){
 const value=pickerValue();
 const mode=document.querySelector('input[name=timePreset]:checked').value;
 const range=mode==='range';
 const from=$('rangeFrom').value,to=$('rangeTo').value;
 const validDate=pickerDraft.date>=maltaNow().slice(0,10);
 const valid=validDate&&(!range||(from&&to&&from<to));
 $('rangeFields').hidden=!range;
 $('rangeFromButton').textContent=from;
 $('rangeToButton').textContent=to;
 $('confirmDateTime').disabled=!valid;
 $('confirmDateTime').classList.toggle('changed',!!initialPickerState&&pickerState()!==initialPickerState&&!!valid);
 $('rangeToButton').setAttribute('aria-invalid',String(!valid));
 const preset=valid?searchPreset(mode,from,to):null;

 $('pickerPreview').textContent=!validDate?'Choose today or a future date.':!valid?'Choose an end time after the start time.':preset?presetSummary(value,preset):compactSearchTime(value,true).replace(/ Malta time$/,'');
}
function updateSelectedTimeSummary(){
 const [chosen,mode,from,to]=$('when').value.split('|');
 const now=maltaNow();
 const value=chosen||now;
 const preset=chosen?searchPreset(mode,from,to):timePresets.anytime;
 const [date,clock]=compactSearchTime(value).replace(/ Malta time$/,'').split(' · ');
 const dayOffset=(wallMinutes(value.slice(0,10)+'T00:00')-wallMinutes(now.slice(0,10)+'T00:00'))/1440;
 const relative=!chosen?'Now':dayOffset===0?'Today':dayOffset===1?'Tomorrow':
  dayOffset>1?dayOffset+' days from today':(-dayOffset)+(dayOffset===-1?' day ago':' days ago');
 $('selectedTimeSummary').textContent=date+' ('+relative+') · '+(preset?.label||clock);
 $('useCurrentTime').hidden=!chosen;
 syncFilterControls();
}
function renderCalendar(){
 const first=new Date(Date.UTC(pickerMonth.year,pickerMonth.month,1));
 $('pickerMonth').textContent=new Intl.DateTimeFormat('en-GB',{month:'long',year:'numeric',timeZone:'UTC'}).format(first);
 const todayMonth=maltaNow().slice(0,7);
 $('previousMonth').disabled=pickerMonth.year+'-'+pad2(pickerMonth.month+1)<=todayMonth;
 const grid=$('calendarGrid');grid.replaceChildren();
 const offset=(first.getUTCDay()+6)%7;
 const chosen=pickerDraft.date;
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
   pickerDraft.date=key;
   if(!pickerTimeExplicit){
    const mode='anytime';
    document.querySelectorAll('input[name=timePreset]').forEach(input=>{input.checked=input.value===mode});
    automaticPickerMode=key===maltaNow().slice(0,10)?mode:null;
   }
   pickerMonth={year:date.getUTCFullYear(),month:date.getUTCMonth()};
   renderCalendar();updatePickerPreview();
   grid.querySelector('[aria-pressed="true"]')?.focus();
  });
  grid.append(button);
 }
}
let automaticPickerMode=null;
function openDateTimePicker(){
 returnFocus=$('openDateTimePicker');
 const [savedValue,savedMode,from,to]=($('when').value||maltaNow()).split('|');
 const value=savedValue.slice(0,10)<maltaNow().slice(0,10)?maltaNow():savedValue;
 const mode=savedMode==='exact'?'range':savedMode;
 initialPickerState='';
 $('rangeFrom').value=from||'09:00';$('rangeTo').value=to||'11:30';
 pickerTimeExplicit=timeSelectionExplicit;
 automaticPickerMode=$('when').value?null:'anytime';
 const initialMode=!pickerTimeExplicit&&value.slice(0,10)>maltaNow().slice(0,10)?'anytime':mode||automaticPickerMode||'range';
 document.querySelectorAll('input[name=timePreset]').forEach(input=>{input.checked=input.value===initialMode});
 const [date,clock]=value.split('T');
 const [year,month]=date.split('-').map(Number);
 const [hour,minute]=clock.slice(0,5).split(':').map(Number);
 pickerDraft={date,hour,minute:Math.floor(minute/10)*10};
 pickerMonth={year,month:month-1};
 renderCalendar();
 initialPickerState=pickerState();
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
 returnFocus?.focus();
}
function movePickerMonth(amount){
 const date=new Date(Date.UTC(pickerMonth.year,pickerMonth.month+amount,1));
 if(date.toISOString().slice(0,7)<maltaNow().slice(0,7))return;
 pickerMonth={year:date.getUTCFullYear(),month:date.getUTCMonth()};renderCalendar();
}
$('openDateTimePicker').addEventListener('click',openDateTimePicker);
$('previousMonth').addEventListener('click',()=>movePickerMonth(-1));
$('nextMonth').addEventListener('click',()=>movePickerMonth(1));
document.querySelectorAll('input[name=timePreset]').forEach(input=>{
 for(const event of ['change','click'])input.addEventListener(event,()=>{pickerTimeExplicit=true;automaticPickerMode=null;updatePickerPreview()});
});
for(const id of ['rangeFrom','rangeTo'])for(const event of ['input','change'])$(id).addEventListener(event,()=>{pickerTimeExplicit=true;automaticPickerMode=null;updatePickerPreview()});
$('cancelDateTime').addEventListener('click',closeDateTimePicker);
$('pickerBackdrop').addEventListener('click',event=>{if(event.target===$('pickerBackdrop'))closeDateTimePicker()});
$('confirmDateTime').addEventListener('click',()=>{
 const mode=document.querySelector('input[name=timePreset]:checked').value;
 const now=maltaNow();
 const from=$('rangeFrom').value,to=$('rangeTo').value;
 if(mode==='range'&&(!from||!to||from>=to)){$('rangeToButton').focus();return}
 if(pickerDraft.date<now.slice(0,10)){renderCalendar();updatePickerPreview();return}
 timeSelectionExplicit=pickerTimeExplicit;
 const keepAutomatic=!pickerTimeExplicit&&mode===automaticPickerMode&&pickerDraft.date===now.slice(0,10);
 $('when').value=keepAutomatic?'':pickerValue()+'|'+mode+(mode==='range'?'|'+from+'|'+to:'');
 updateSelectedTimeSummary();
 closeDateTimePicker();
 $('filters').requestSubmit();
});
$('useCurrentTime').addEventListener('click',()=>{timeSelectionExplicit=false;$('when').value='';updateSelectedTimeSummary()});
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
 document.querySelector('.date-time-picker').setAttribute('aria-modal','false');
 syncModalState();
 $('timeHours').querySelector('[aria-pressed="true"]')?.focus();
}
function closeTimeModal(){
 $('timeModalBackdrop').hidden=true;
 document.querySelector('.date-time-picker').setAttribute('aria-modal','true');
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
const maximumRadius=40;
function syncRadiusStepper(input){
 const value=Math.min(maximumRadius,Math.max(minimumRadius,Math.round(Number(input.value)||minimumRadius)));
 const stepper=input.closest('.radius-stepper');
 input.value=String(value);
 stepper.querySelector('.radius-select').value=String(value);
 stepper.querySelector('[data-radius-jump="1"]').disabled=value===minimumRadius;
 stepper.querySelector('[data-radius-jump="40"]').disabled=value===maximumRadius;
 stepper.querySelector('[data-radius-step="-1"]').disabled=value===minimumRadius;
 stepper.querySelector('[data-radius-step="1"]').disabled=value===maximumRadius;
}
function bindRadiusStepper(input){
 const stepper=input.closest('.radius-stepper');
 const select=stepper.querySelector('.radius-select');
 for(let value=minimumRadius;value<=maximumRadius;value++)select.add(new Option(value+' km',String(value)));
 function setRadius(value){
  input.value=String(value);
  syncRadiusStepper(input);
  input.dispatchEvent(new Event('input',{bubbles:true}));
 }
 select.addEventListener('change',()=>setRadius(select.value));
 for(const button of stepper.querySelectorAll('[data-radius-step],[data-radius-jump]')){
  button.addEventListener('click',()=>setRadius(button.dataset.radiusJump??Number(input.value)+Number(button.dataset.radiusStep)));
 }
 syncRadiusStepper(input);
}
for(const id of ['place','language'])$(id).addEventListener('change',syncFilterControls);
$('toggleSettings').addEventListener('click',()=>showSettings());
$('context').addEventListener('click',()=>showSettings());
$('closeSettings').addEventListener('click',()=>hideSettings(true));
$('cancelSettings').addEventListener('click',()=>hideSettings(true));
$('settingsBackdrop').addEventListener('click',event=>{if(event.target===$('settingsBackdrop'))hideSettings(true)});
$('resetSearch').addEventListener('click',()=>{
 timeSelectionExplicit=false;
 $('gpsEnabled').checked=true;$('place').value='';$('when').value='';$('radius').value='1';$('language').value='';
 updateSelectedTimeSummary();hideSettings(false);search();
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
   $('radius').value=String(option.value===''?minimumRadius:maximumRadius);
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
const radiusBackdropElements=document.querySelectorAll('.page-header,#context,#massDataNotice,#status,#resultsToolbar,#recommendation,#emptySearch,#upcoming,#sponsorDock,#refreshMasses');
let applyingRadius=false;
bindRadiusStepper(pageRadius);
function syncPageApply(){
 const pending=pageRadius.value!==$('radius').value&&!pageRadius.closest('.radius-stepper').hidden;
 const locked=pending||applyingRadius;
 $('applyPageRadius').hidden=!pending;
 $('pageRadius').classList.toggle('radius-pending',pending);
 document.body.classList.toggle('radius-locked',locked);
 for(const element of radiusBackdropElements)element.inert=locked;
}
pageRadius.addEventListener('input',syncPageApply);
$('refreshMasses').addEventListener('click',async()=>{
 if(searchInProgress)return;
 searchInProgress=true;showLoading();
 try{await refreshSchedules();searchInProgress=false;await search()}
 catch(error){console.error('Mass refresh failed',error);$('status').textContent='Could not refresh Mass schedules. Try again.';searchInProgress=false;stopLoading()}
});
$('pageRadius').addEventListener('submit',async event=>{
 event.preventDefault();
 if(searchInProgress||$('applyPageRadius').hidden)return;
 applyingRadius=true;
 $('radius').value=pageRadius.value;
 syncPageApply();
 try{await search()}finally{
  applyingRadius=false;
  syncPageApply();
  if(document.activeElement===document.body&&$('settingsBackdrop').hidden)$('pageRadius').querySelector('.radius-select').focus();
 }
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
updateSelectedTimeSummary();
let searchInProgress=false;
function showLoading(){
 $('massLoadingMessage').textContent='Fetching Mass Data';
 $('massLoading').hidden=false;
 $('toggleSettings').disabled=true;
 $('context').disabled=true;
 for(const control of $('pageRadius').querySelectorAll('button,select'))control.disabled=true;
}
function stopLoading(){
 $('massLoading').hidden=true;
 $('toggleSettings').disabled=false;
 $('context').disabled=false;
 $('applyPageRadius').disabled=false;
 $('refreshMasses').disabled=false;
 $('pageRadius').querySelector('.radius-select').disabled=false;
 syncRadiusStepper(pageRadius);
}
async function search({countUsage=true}={}){
 if(!schedulesLoaded||searchInProgress)return;
 searchInProgress=true;
 showLoading();
 try{
  if(await runSearch({preserveRadiusDraft:!countUsage})&&countUsage)window.BAG_DAY_ANALYTICS?.event('mass_search');
 }catch(error){
  console.error('Mass finder search failed',error);
  clearResults();
  $('status').textContent='Mass results could not be displayed. Try running the search again.';
 }finally{
  searchInProgress=false;
  stopLoading();
 }
}
async function runSearch({preserveRadiusDraft}){
 const sequence=++searchId;

 const now=maltaNow();
 const [selectedStart,mode,from,to]=($('when').value||now).split('|');
 const preset=$('when').value?searchPreset(mode,from,to):timePresets.anytime;
 lastSearchStart=selectedStart;
 syncFilterControls();
 const home=savedHomeLocality();
 const locality=localityCentres.find(item=>item.name===$('place').value);
 const usingGps=$('gpsEnabled').checked;
 const all=$('place').value==='*';
 const usingLiveTime=!$('when').value;
 const start=lastSearchStart;
 const radius=Number($('radius').value);
 const selectedLocality=!all?locality?.name:null;
 const effectiveRadius=radius;

 if(!preserveRadiusDraft||$('applyPageRadius').hidden)pageRadius.value=String(radius);
 pageRadius.closest('.radius-stepper').hidden=false;
 syncPageApply();
 showLoading();



 $('context').classList.toggle('custom-search',all||!usingGps||!usingLiveTime||!!selectedLocality);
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
  showLoading();
  try{
   const coordinates=await new Promise((resolve,reject)=>navigator.geolocation.getCurrentPosition(result=>resolve(result.coords),reject,{timeout:10000,maximumAge:0}));
   if(sequence!==searchId)return;

   latitude=coordinates.latitude;longitude=coordinates.longitude;
   updateContext(start,all?'All localities (GPS)':'GPS location · nearest locality '+nearestLocality(latitude,longitude),effectiveRadius,preset,selectedLocality);
  }catch{
   if(sequence===searchId){clearResults();updateContext(start,'Location unavailable',effectiveRadius,preset,selectedLocality);$('status').textContent='Try GPS again or use your saved home locality.';showSettings()}
   return;
  }
 }
 if(sequence!==searchId)return;
 showLoading();
 const sponsorLocality=usingGps?nearestLocality(latitude,longitude):locality?.name||home?.name;
 void import('../noticeboard/sponsors.mjs?v=1.1.252')
  .then(({syncNoticeboardSponsors})=>{
   if(sequence===searchId)syncNoticeboardSponsors(sponsorLocality);
  })
  .catch(error=>console.warn('Mass finder sponsor banner failed',error));
 const date=start.slice(0,10);
 const nextDay=new Date(Date.parse(date+'T00:00:00Z')+86400000).toISOString().slice(0,10);
 const midnight=wallMinutes(date+'T00:00');
 // Read tomorrow too: its 00:00 service also belongs at the end of today's list.
 const dates=[date,nextDay];
 const currentMinute=wallMinutes(now);
 const startMinute=wallMinutes(start);
 const selectedKey=localityKey(selectedLocality);
 const matches=churches.filter(church=>church&&Number.isFinite(church.lat)&&Number.isFinite(church.lon))
  .flatMap(church=>{
   const distance=distanceKm(latitude,longitude,church);
   if(distance>radius||(selectedKey&&localityKey(church.locality)!==selectedKey))return [];
   return dates.flatMap(day=>[...new Set(dayTimes(church,day))].map(clock=>{
    const time=day+'T'+clock;
    const minutes=wallMinutes(time);
    return {church,time,distance,minutes,languages:(codes=>codes.length?codes:['mt'])(massLanguages(church,day,clock))};
   }));
  }).filter(({time,minutes,languages})=>{
   if($('language').value&&!languages.includes($('language').value))return false;
   if(!massStillVisible(minutes,currentMinute))return false;
   const nextMidnight=time===nextDay+'T00:00';
   if(usingLiveTime&&time.slice(0,10)===nextDay)return nextMidnight;
   if(preset)return (nextMidnight&&mode==='anytime')||(minutes>=midnight+preset.from&&minutes<midnight+preset.to);
   return minutes>startMinute-recentMassMinutes;
  });
 displayedMatches=matches;
 const distanceOrigin=usingGps?'you':home.name;
 displayedSearch={start,locality:selectedLocality,language:MASS_LANGUAGES[$('language').value],radius,preset,distanceOrigin};
 renderChurchResults();
 return true;
}

$('filters').addEventListener('submit',event=>{event.preventDefault();hideSettings(false);search()});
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
 const isToday=displayedSearch?.start.slice(0,10)===maltaNow().slice(0,10);
 const recommendationChanged=isToday&&reachableRecommendation(displayedMatches,current,recommendationWindowMinutes)!==displayedRecommendation;
 if(minute===lastEligibilityMinute&&!hasExpired&&!recommendationChanged)return;
 lastEligibilityMinute=minute;
 if(!schedulesLoaded)return;
 renderChurchResults();
}
setInterval(()=>{if(!document.hidden)updateTimeEligibility()},1000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)updateTimeEligibility()});

