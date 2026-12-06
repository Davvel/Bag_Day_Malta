import {localityCentres} from '../noticeboard/locality-centres.mjs?v=1.1.201';

const $=id=>document.getElementById(id);
const days=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
const recommendationWindowMinutes=45;
let churches=[];
let searchId=0;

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
function distanceKm(latitude,longitude,church){
 const radians=Math.PI/180;
 const halfLat=Math.sin((church.lat-latitude)*radians/2)**2;
 const halfLon=Math.sin((church.lon-longitude)*radians/2)**2;
 const arc=halfLat+Math.cos(latitude*radians)*Math.cos(church.lat*radians)*halfLon;
 return 12742*Math.asin(Math.sqrt(Math.min(1,arc)));
}
function nextMass(church,start){
 const startTime=start.slice(11,16);
 const date=new Date(start.slice(0,10)+'T12:00:00Z');
 for(let offset=0;offset<8;offset++,date.setUTCDate(date.getUTCDate()+1)){
  const dateKey=date.toISOString().slice(0,10);
  const times=church.exceptions?.[dateKey]??church.times?.[days[date.getUTCDay()]]??[];
  const time=Array.isArray(times)?times.find(value=>offset>0||value>=startTime):null;
  if(time)return dateKey+'T'+time;
 }
 return null;
}
function iconLink(href,label,svg,className=''){
 const link=document.createElement('a');
 link.className='icon-link '+className;
 link.href=href;
 link.target='_blank';
 link.rel='noopener noreferrer';
 link.setAttribute('aria-label',label);
 link.title=label;
 link.innerHTML=svg+'<span class="screen-reader-only">'+label+'</span>';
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
function massDateLabel(value,start){
 if(value.slice(0,10)===start.slice(0,10))return 'Today';
 return new Intl.DateTimeFormat('en-GB',{weekday:'short',day:'numeric',month:'short',timeZone:'UTC'}).format(new Date(value.slice(0,10)+'T12:00:00Z'));
}
function churchRow(result,start,recommended=false){
 const church=result.church;
 const card=document.createElement('article');
 card.className=recommended?'recommendation':'church-row';
 if(recommended){
  const copy=document.createElement('p');
  copy.className='recommend-copy';
  copy.textContent='Recommended for the shortest wait · Mass starts in '+result.waitMinutes+' '+(result.waitMinutes===1?'minute':'minutes');
  card.append(copy);
 }
 const name=document.createElement('h2');name.className='church-name';name.textContent=church.name;card.append(name);
 const meta=document.createElement('p');meta.className='church-meta';meta.textContent=church.locality+' · '+result.distance.toFixed(1)+' km away';card.append(meta);
 const mass=document.createElement('p');mass.className='mass-time';mass.textContent='Mass at '+result.time.slice(11)+' · '+massDateLabel(result.time,start);card.append(mass);
 const actions=document.createElement('div');actions.className='church-actions';
 const website=churchWebsiteLink(church);if(website)actions.append(website);
 actions.append(directionsLink(church));card.append(actions);
 return card;
}
function clearResults(){
 $('recommendation').replaceChildren();$('recommendation').hidden=true;
 $('results').replaceChildren();$('upcoming').hidden=true;
}
function nearestLocality(latitude,longitude){
 return localityCentres.map(locality=>({locality,distance:distanceKm(latitude,longitude,{lat:locality.latitude,lon:locality.longitude})})).sort((a,b)=>a.distance-b.distance)[0]?.locality.name;
}
function updateContext(start,label,radius){
 $('context').textContent=label+' · '+displayDate(start)+' · '+start.slice(11,16)+' Malta time · '+radius+' km radius';
}
async function search(){
 const sequence=++searchId;
 clearResults();
 const locality=localityCentres.find(item=>item.name===$('place').value);
 const usingGps=!locality;
 const usingLiveTime=!$('when').value;
 const start=$('when').value||maltaNow();
 const radius=Number($('radius').value);
 updateContext(start,locality?.name||'Your GPS location',radius);
 let latitude,longitude;
 if(locality){latitude=locality.latitude;longitude=locality.longitude}
 else{
  $('status').textContent='Finding your location…';
  try{
   const coordinates=await new Promise((resolve,reject)=>navigator.geolocation.getCurrentPosition(result=>resolve(result.coords),reject,{timeout:10000,maximumAge:30000}));
   latitude=coordinates.latitude;longitude=coordinates.longitude;
   updateContext(start,'GPS location · nearest locality '+nearestLocality(latitude,longitude),radius);
  }catch{
   if(sequence===searchId){$('context').textContent='Location unavailable · '+displayDate(start)+' · '+start.slice(11,16)+' Malta time · '+radius+' km radius';$('status').textContent='Choose a locality to search without GPS.';$('settings').open=true}
   return;
  }
 }
 if(sequence!==searchId)return;
 const matches=churches
  .filter(church=>Number.isFinite(church.lat)&&Number.isFinite(church.lon))
  .map(church=>({church,distance:distanceKm(latitude,longitude,church),time:nextMass(church,start)}))
  .filter(result=>result.distance<=radius&&result.time)
  .map(result=>({...result,waitMinutes:Math.max(0,Math.ceil((wallMinutes(result.time)-wallMinutes(start))))}))
  .sort((a,b)=>a.time.localeCompare(b.time)||a.distance-b.distance);
 const canRecommend=usingGps&&usingLiveTime;
 if(!matches.length){
  $('status').textContent='No churches with upcoming Mass times within '+radius+' km in the next 7 days. Try a wider radius.';
  return;
 }
 const recommended=canRecommend&&matches[0].waitMinutes<=recommendationWindowMinutes?matches[0]:null;
 $('status').textContent='Masses ordered by start time.';
 if(recommended){
  $('recommendation').append(churchRow(recommended,start,true));
  $('recommendation').hidden=false;
 }
 const remaining=matches.filter(result=>result!==recommended);
 if(canRecommend&&!recommended){
  const message=document.createElement('p');message.className='empty-message';
  message.textContent='No Mass starts within 45 minutes in this radius. Here are the upcoming Masses.';
  $('results').append(message);
 }
 $('upcomingTitle').textContent=recommended?'Other upcoming Masses':'Upcoming Masses';
 for(const result of remaining)$('results').append(churchRow(result,start));
 $('upcoming').hidden=false;
}

for(const locality of localityCentres)$('place').add(new Option(locality.name,locality.name));
$('filters').addEventListener('submit',event=>{event.preventDefault();$('settings').open=false;search()});
try{
 const response=await fetch('./churches.json',{cache:'no-cache'});
 if(!response.ok)throw Error('Church list unavailable');
 churches=(await response.json()).churches||[];
 await search();
}catch{
 $('status').textContent='Church schedules could not be loaded. Please reload to try again.';
}
