import {localityCentres} from '../noticeboard/locality-centres.mjs';
const $=id=>document.getElementById(id);
const days=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
let churches=[],position,searchId=0;
function now(){
 const parts=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Malta',dateStyle:'short',timeStyle:'short'}).format(new Date());
 return parts.replace(' ','T');
}
function distance(lat,lon,c){
 const rad=Math.PI/180;
 const h=Math.sin((c.lat-lat)*rad/2)**2+Math.cos(lat*rad)*Math.cos(c.lat*rad)*Math.sin((c.lon-lon)*rad/2)**2;
 return 12742*Math.asin(Math.sqrt(Math.min(1,h)));
}
function next(c,start){
 const clock=start.slice(11,16),date=new Date(start.slice(0,10)+'T12:00Z');
 for(let i=0;i<8;i++,date.setUTCDate(date.getUTCDate()+1)){
  const day=date.toISOString().slice(0,10);
  const t=(c.exceptions?.[day]??c.times[days[date.getUTCDay()]]??[]).find(t=>i>0||t>=clock);
  if(t)return day+'T'+t;
 }
}
async function search(){
 const seq=++searchId;
 $('results').replaceChildren();
 const place=localityCentres.find(c=>c.name===$('place').value);
 let point=place;
 if(!point){
  $('status').textContent='Finding your location…';
  try{position=await new Promise((ok,no)=>navigator.geolocation.getCurrentPosition(p=>ok(p.coords),no,{timeout:10000,maximumAge:30000}));point=position}
  catch{if(seq===searchId){$('status').textContent='Choose a locality to search without GPS.';$('settings').open=true}return}
 }
 if(seq!==searchId)return;
 const start=$('when').value||now(),limit=Number($('radius').value);
 const matches=churches.filter(c=>Number.isFinite(c.lat)&&Number.isFinite(c.lon)).map(c=>({c,km:distance(point.latitude,point.longitude,c),time:next(c,start)})).filter(x=>x.km<=limit&&x.time).sort((a,b)=>a.time.slice(0,10).localeCompare(b.time.slice(0,10))||a.km-b.km||a.time.localeCompare(b.time));
 $('status').textContent=matches.length?'Nearest churches for '+matches[0].time.slice(0,10)+' · '+(place?.name||'Your location'):'No listed Mass within '+limit+' km in the next week. Try a wider radius.';
 for(const {c,km,time} of matches){
  const card=document.createElement('article');
  for(const [tag,value] of [['h2',c.name],['p',c.area+' · '+km.toFixed(1)+' km away'],['strong','Mass at '+time.slice(11)+' · '+time.slice(0,10)],['p',c.notice]]){
   if(value){const node=document.createElement(tag);node.textContent=value;card.append(node)}
  }
  const link=document.createElement('a');link.className='go';link.textContent='Get driving directions';link.href='https://www.google.com/maps/dir/?api=1&travelmode=driving&destination='+c.lat+','+c.lon;card.append(link);$('results').append(card);
 }
}
for(const c of localityCentres)$('place').add(new Option(c.name,c.name));
$('filters').onsubmit=e=>{e.preventDefault();$('settings').open=false;search()};
try{
 const response=await fetch('./churches.json',{cache:'no-cache'});if(!response.ok)throw Error();
 churches=(await response.json()).churches;await search();
}catch{$('status').textContent='Church schedules could not be loaded. Please reload to try again.'}
