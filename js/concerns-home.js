(()=>{
 'use strict';
 const endpoint='https://api.bagdaymalta.eu/api/v1/noticeboard/availability';
 const key=value=>String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[ħĦ]/g,'h').replace(/[^a-z0-9]/gi,'').toLowerCase();
 let entries,pending,expires=0,current,bubble,trigger;
 function closeBubble(){
  trigger?.setAttribute('aria-expanded','false');
  bubble?.remove();bubble=null;trigger=null;
 }
 function toggleBubble(tile,actions){
  if(trigger===tile){closeBubble();return}
  closeBubble();
  bubble=document.createElement('span');
  bubble.id='localityFeatureBubble';bubble.className='locality-feature-bubble';
  bubble.setAttribute('role','status');
  actions.append(bubble);
  trigger=tile;tile.setAttribute('aria-expanded','true');
  const center=tile.offsetLeft+tile.offsetWidth/2;
  bubble.style.setProperty('--bubble-target',center+'px');
  bubble.textContent=tile.dataset.availabilityMessage;
 }
 document.addEventListener('click',event=>{if(bubble&&!bubble.contains(event.target)&&!trigger.contains(event.target))closeBubble()});
 document.addEventListener('keydown',event=>{if(event.key==='Escape'&&bubble)closeBubble()});

 function setTile(tile,actions,href,label,message=''){
  if(trigger===tile&&tile.dataset.availabilityMessage!==message)closeBubble();
  tile.setAttribute('aria-label',label);
  tile.dataset.availabilityMessage=message;
  if(message){
   tile.removeAttribute('href');tile.tabIndex=0;tile.setAttribute('role','button');
   tile.setAttribute('aria-controls','localityFeatureBubble');
   if(trigger!==tile)tile.setAttribute('aria-expanded','false');
   tile.onclick=event=>{event.preventDefault();toggleBubble(tile,actions)};
   tile.onkeydown=event=>{if(event.key===' '||event.key==='Enter'){event.preventDefault();if(!event.repeat)toggleBubble(tile,actions)}};
  }else{
   tile.href=href;tile.removeAttribute('tabindex');tile.removeAttribute('role');
   tile.removeAttribute('aria-controls');tile.removeAttribute('aria-expanded');
   tile.onclick=null;tile.onkeydown=null;
  }
 }
 function unavailable(label,state,locality){
  if(state==='loading')return 'Checking availability for '+locality+'…';
  if(state==='unknown')return 'Could not check '+label+' availability for '+locality+'.';
  return label+(state==='paused'?' is temporarily closed in ':' is not enabled in ')+locality+'.';
 }
 function getAvailability(){
  if(pending)return pending;
  if(Date.now()<expires)return Promise.resolve(entries);
  pending=fetch(endpoint,{cache:'no-store',signal:AbortSignal.timeout(7000)})
   .then(response=>{if(!response.ok)throw Error('Availability unavailable');return response.json()})
   .then(data=>{
    if(!Array.isArray(data.items))throw Error('Invalid locality availability');
    entries=new Map(data.items.map(item=>[key(item.name),item]));expires=Date.now()+30000;
    return entries;
   })
   .catch(()=>{expires=Date.now()+15000;return entries})
   .finally(()=>{pending=null});
  return pending;
 }
 async function refresh(){
  const panel=current;if(!panel?.actions.isConnected)return;
  const available=await getAvailability();
  if(panel!==current||!panel.actions.isConnected)return;
  const {locality,actions,notices,noticesHref,report,count}=panel;
  const item=available?.get(key(locality));
  const sections=Object.values(item?.notices||{});
  const noticesState=!available?'unknown':sections.includes('active')?'active':sections.includes('paused')?'paused':'inactive';
  const reportState=!available?'unknown':item?.report_state||'inactive';
  setTile(notices,actions,noticesHref,'Community Notices for '+locality,noticesState==='active'?'':unavailable('Community Notices',noticesState,locality));
  const openCount=item?.open_count||0;
  count.hidden=reportState!=='active';count.textContent=String(openCount);
  const reportLabel=reportState==='active'?'Report a Problem, '+openCount+(openCount===1?' open report in ':' open reports in ')+locality:'Report a Problem for '+locality;
  setTile(report,actions,reportState==='active'?'/concerns/?'+new URLSearchParams({locality:item.locality_id}):'',reportLabel,reportState==='active'?'':unavailable('Report a Problem',reportState,locality));
 }
 function append(locality,actions,notices){
  closeBubble();
  const report=document.createElement('a');report.className='council-link council-concern-link';
  const visual=document.createElement('span');visual.className='council-concern-icon';visual.setAttribute('aria-hidden','true');
  visual.innerHTML='<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="m3 9 14-4v12L3 13V9Zm14-4 3-2v16l-3-2M5 14l2 6h3l-2-5"/></svg>';
  const count=document.createElement('small');count.hidden=true;visual.append(count);
  const caption=document.createElement('span');caption.className='council-concern-caption';caption.textContent='Report a Problem';
  report.append(visual,caption);actions.append(report);
  actions.classList.add('has-concerns');actions.style.setProperty('--council-action-count',String(actions.childElementCount));
  current={locality,actions,notices,noticesHref:notices.href,report,count};
  const loading=unavailable('', 'loading',locality);
  setTile(notices,actions,current.noticesHref,'Community Notices for '+locality,loading);
  setTile(report,actions,'','Report a Problem for '+locality,loading);
  refresh();
 }
 function refreshVisible(){if(!document.hidden)refresh()}
 window.addEventListener('online',()=>{expires=0;refreshVisible()});
 window.addEventListener('pageshow',event=>{if(event.persisted){expires=0;refreshVisible()}});
 document.addEventListener('visibilitychange',refreshVisible);
 setInterval(refreshVisible,30000);
 window.BAG_DAY_CONCERNS={append,getLocality:async locality=>(await getAvailability())?.get(key(locality))};
})();
