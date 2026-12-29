import {boardURL,date,daysLeft,esc,labels,request,revealPhoto,shareConcern,standing,voteAgainIn} from './shared.mjs?v=1.1.252';
import {bindLocationFields,locationFields,readLocationFields} from '../noticeboard/map-picker.mjs?v=1.1.307';
import {locationKey,mapURL} from '../noticeboard/locations.mjs?v=1.1.252';
import {compressPhoto,sendPhoto} from './photo.mjs?v=1.1.475';
import {icon} from '../noticeboard/shared.mjs?v=1.1.252';

const $=selector=>document.querySelector(selector);
const main=$('#concernMain'),compose=$('#concernCompose'),preview=$('#concernPreview'),signin=$('#concernSignIn');
const params=new URLSearchParams(location.search);
let loc=params.get('locality'),itemId=params.get('concern'),archived=params.get('archive')==='1',offset=0,justMyConcern=false;
let activeView=archived?'past':'open',detailId=null,detailSequence=0;
let board=null,me=false,actionAfterLogin=null,googleTask=null,sequence=0,checkingSubmission=false;
try{loc ||= localStorage.getItem('bag-day-locality-v1')||'Żejtun'}catch{loc ||= 'Żejtun'}

const visitKey='bag-day-concerns-visit-v1';
let restoreScroll=null;
try{
 const saved=JSON.parse(sessionStorage.getItem(visitKey)||'null');
 if(saved&&!itemId&&!params.has('archive')&&(saved.loc===loc||(!params.has('locality')&&saved.home===localStorage.getItem('bag-day-locality-v1')))){
  loc=saved.loc;activeView=saved.view==='past'?'past':'open';archived=activeView==='past';offset=saved.offset||0;justMyConcern=!!saved.mine;restoreScroll=saved.scroll||0;
 }
}catch{}
function saveConcernVisit(){try{sessionStorage.setItem(visitKey,JSON.stringify({home:localStorage.getItem('bag-day-locality-v1'),loc,view:activeView,offset,mine:justMyConcern,scroll:window.scrollY}))}catch{}}
window.addEventListener('pagehide',saveConcernVisit);
window.addEventListener('bag-day-save-section',saveConcernVisit);
function message(copy){
 const detail=$('#concernDetail');let node=detail?.open?detail.querySelector('[data-detail-message]'):null;if(detail?.open&&!node){node=document.createElement('p');node.dataset.detailMessage='';node.className='concern-notice';node.setAttribute('role','status');detail.append(node)}node ||= $('#concernMessage');node.textContent=copy;node.hidden=!copy;if(copy){node.focus();node.scrollIntoView({block:'nearest'})}
}
function signIn(next,reason=''){
 actionAfterLogin=next;
 const hint=$('#concernSignInReason');
 hint.textContent=reason;hint.hidden=!reason;
 $('#concernSignInError').textContent='';
 $('#concernGoogle').replaceChildren();
 if(!signin.open)signin.showModal();
 openGoogle().catch(error=>$('#concernSignInError').textContent=error.message);
}
async function openGoogle(){
 const conf=await request('/auth/public/config');
 if(!window.google?.accounts){
  googleTask ||= new Promise((resolve,reject)=>{
   const script=document.createElement('script');script.src='https://accounts.google.com/gsi/client';
   script.onload=resolve;script.onerror=()=>{script.remove();googleTask=null;reject(Error('Google sign-in could not load. Try again.'))};
   document.head.append(script);
  });
  await googleTask;
 }
 if(!signin.open)return;
 google.accounts.id.initialize({client_id:conf.google_client_id,nonce:conf.nonce,callback:async ({credential})=>{
  try{
   await request('/auth/public/google',{method:'POST',body:{credential}});
   me=true;window.BAG_DAY_PUBLIC_ACCOUNT?.refresh();const next=actionAfterLogin;actionAfterLogin=null;signin.close();message('');
   if(next)await next();else await load();
  }catch(error){
   if(signin.open)$('#concernSignInError').textContent=error.message;else message(error.message);
  }
 }});
 google.accounts.id.renderButton($('#concernGoogle'),{theme:'outline',size:'large',width:Math.max(200,Math.min(320,window.innerWidth-60))});
}
signin.querySelector('[data-dismiss]').onclick=()=>signin.close();
signin.addEventListener('close',()=>{actionAfterLogin=null});

function detailFacts(item){
 const closed=Boolean(item.closed_at),left=daysLeft(item);
 const expiry=left<=0?'Today':left===1?'1 day':left+' days';
 return `<dl class="detail-facts">
 <div><dt>Submitted on</dt><dd>${esc(formatDay(item.submitted_at))}</dd></div>
 <div><dt>${closed?'Closed on':`Expires in <button type="button" class="concern-info-button" data-concern-help="expiry" ${helpContext(item)} aria-label="About expiry">i</button>`}</dt><dd class="${!closed&&left<=3?'concern-expiry-urgent':''}">${esc(closed?formatDay(item.closed_at):expiry)}</dd></div></dl>`;
}
function concernLocality(item){return item.locality_name||board?.locality?.locality_name||'this locality'}
function helpContext(item){return `data-help-own="${item.own?'1':'0'}" data-help-locality="${esc(concernLocality(item))}"`}
function votingEligibility(locality){return `To vote, sign in and have ${locality} selected as your home locality in Settings. Simply opening this locality’s reports does not change your home locality.`}
function ownConcernCopy(locality){return `You cannot vote for your own report. Share this report with other people in ${locality} so they can upvote it. They must have ${locality} selected as their home locality to vote.`}
const helpCopy={
 expiry:'Each new vote resets the expiry countdown to 30 days. Eligible users can vote once every 24 hours.'
};
function helpParagraphs(key,item){
 if(!helpCopy[key])return [];
 const locality=concernLocality(item);
 return [helpCopy[key],votingEligibility(locality),...(item.own?[ownConcernCopy(locality)]:[])];
}
document.addEventListener('click',event=>{
 const trigger=event.target.closest('[data-concern-help]');if(!trigger)return;
 const dialog=$('#concernHelp'),key=trigger.dataset.concernHelp;
 if(!helpCopy[key]||!dialog)return;
 const paragraphs=helpParagraphs(key,{own:trigger.dataset.helpOwn==='1',locality_name:trigger.dataset.helpLocality});
 dialog.innerHTML=`<div class="concern-toolbar"><h2 id="concernHelpTitle">Expiry countdown</h2><button type="button" class="bag-close" data-close-help aria-label="Close"></button></div>${paragraphs.map(copy=>`<p>${esc(copy)}</p>`).join('')}`;
 dialog.querySelector('[data-close-help]').onclick=()=>dialog.close();dialog.showModal();
});
function formatDay(value){
 const parts=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Malta',day:'2-digit',month:'short',year:'numeric'}).formatToParts(new Date(value));
 const part=type=>parts.find(item=>item.type===type)?.value||'';
 return `${part('day')}-${part('month')}-${part('year')}`;
}
const ownVoteMessage='You can’t vote for your own problem. Others can vote once every 24 hours.';
function voteControls(item,readOnly,context='card'){
 const count=Math.max(0,Number(item.upvotes)||0);
 const total=`${count} ${count===1?'upvote':'upvotes'}`;
 const score=`<span aria-hidden="true">👍</span><strong aria-hidden="true">${count}</strong>`;
 if(readOnly)return `<span class="concern-card-score" role="img" aria-label="${total}">${score}</span>`;
 const helpId=`${context}-vote-help-${esc(item.concern_id)}`;
 const helpTrigger=`data-card-vote-help aria-controls="${helpId}" aria-expanded="false"`;
 const selected=Boolean(item.voted);
 const action=item.own?helpTrigger:`data-upvote="${esc(item.concern_id)}" data-vote-time="${selected?esc(item.my_vote_at||''):''}" aria-pressed="${selected}"`;
 const label=item.own?`About voting on your own problem, ${total}`:`Vote, ${total}`;
 return `<button type="button" class="concern-card-vote" ${action} aria-label="${label}"${selected&&!item.own?' aria-description="Tap again to undo your vote"':''}>${score}</button>
 ${selected&&!item.own?`<button type="button" class="concern-vote-clock" ${helpTrigger} aria-label="When you can vote again">
 ${icon('clock')}<span aria-hidden="true">24h</span></button>`:''}
 ${item.own||selected?`<p class="concern-card-vote-help" id="${helpId}" hidden></p>`:''}`;
}
function card(item,past=false,{preview=false}={}){
 const remaining=daysLeft(item);
 const href=`/concerns/?concern=${esc(item.concern_id)}`;
 const image=item.photo_url?`<img src="${esc(item.photo_url)}" alt="${preview?'Photo attached to the report':''}" loading="lazy" decoding="async">`:'';
 const photo=!image?'':preview?`<span class="concern-thumb-link">${image}</span>`:
  `<a class="concern-thumb-link" href="${href}" aria-label="Open report details">${image}</a>`;
 const text=esc(item.description);
 const title=preview?`<span class="concern-card-text">${text}</span>`:`<a class="concern-card-text" href="${href}">${text}</a>`;
 const expiryInfo=preview?'<span class="concern-info-button" aria-hidden="true">i</span>':
  `<button type="button" class="concern-info-button" data-concern-help="expiry" ${helpContext(item)} aria-label="About the expiry countdown">i</button>`;
 const expiryText=remaining<=0?'Expires today':`Expires in ${remaining} day${remaining===1?'':'s'}`;
 const expiry=past?`<p class="concern-closed-date">Closed on ${esc(formatDay(item.closed_at))}</p>`:
  `<p class="concern-expiry${remaining<=3?' concern-expiry-urgent':''}"><span>${esc(expiryText)}</span>${expiryInfo}</p>`;
 return `<article class="concern-card concern-list-card"${preview?' tabindex="-1" autofocus':''}><div class="concern-list-copy"><h3>${title}</h3>${expiry}</div><div class="concern-support">${photo}${voteControls(item,past||preview)}</div></article>`;
}
let expandedVoteHelp=null;
function closeVoteHelp(){
 if(!expandedVoteHelp)return;
 expandedVoteHelp.help.hidden=true;
 expandedVoteHelp.trigger.setAttribute('aria-expanded','false');
 expandedVoteHelp=null;
}
document.addEventListener('click',event=>{
 const trigger=event.target.closest('[data-card-vote-help]');
 if(!trigger){
  if(!event.target.closest('.concern-card-vote-help'))closeVoteHelp();
  return;
 }
 const shouldOpen=trigger.getAttribute('aria-expanded')==='false';
 closeVoteHelp();
 if(!shouldOpen)return;
 const help=document.getElementById(trigger.getAttribute('aria-controls'));
 const vote=trigger.closest('.concern-support').querySelector('[data-upvote]');
 const time=vote?.dataset.voteTime;
 const wait=time&&voteAgainIn({my_vote_at:time});
 const nextVote=wait?` You can vote again in about ${wait}.`:time?' You can vote again now.':'';
 help.textContent=vote?`You can vote once every 24 hours.${nextVote}`:ownVoteMessage;
 help.hidden=false;
 trigger.setAttribute('aria-expanded','true');
 expandedVoteHelp={trigger,help};
});
document.addEventListener('keydown',event=>{
 if(event.key==='Escape'&&expandedVoteHelp){
  if(expandedVoteHelp.trigger.closest('dialog[open]'))event.preventDefault();
  closeVoteHelp();
 }
});
function controls(item){
 const open=standing(item)&&!item.archived_at&&!item.closed_at;
 const remove=item.own&&item.status!=='completed'?
  `<button type="button" class="concern-delete" data-delete-concern="${esc(item.concern_id)}" aria-label="Delete my report">Delete</button>`:'';
 return `<div class="concern-support report-detail-votes">${voteControls(item,!open,'detail')}</div>
 <p class="concern-caption report-detail-vote-feedback" data-detail-vote-feedback role="status" hidden></p>
 <div class="report-detail-actions">
 <button type="button" class="secondary" data-share="${esc(item.concern_id)}">${item.own?'Share report':'Share'}</button>
 ${remove?`<div class="report-detail-secondary-actions">${remove}</div>`:''}</div>`;
}
function hasHomeLocality(item){
 try{
  const home=locationKey(localStorage.getItem('bag-day-locality-v1'));
  return Boolean(home&&(home===locationKey(item.locality_name)||home===locationKey(item.locality_id)));
 }catch{return false}
}
const updates=items=>items.length?`<section><h2>Council updates</h2>${items.map(item=>`<article class="concern-card"><strong>${esc(labels[item.status])} · ${esc(date(item.created_at))}</strong><p>${esc(item.note)}</p></article>`).join('')}</section>`:'';
function bind(items=[],scope=main){
 bindDeletes(items,scope);
 scope.querySelectorAll('a[href*="?concern="]').forEach(link=>link.onclick=event=>{event.preventDefault();const id=new URL(link.href,location.origin).searchParams.get('concern');act(link,()=>openDetail(id))});
 scope.querySelectorAll('[data-upvote]').forEach(button=>button.onclick=()=>act(button,async()=>{
  const id=button.dataset.upvote;
  const previous=button.dataset.voteTime;
  const vote=async()=>{
   const currentView=[loc,activeView,offset,justMyConcern].join("|");
   const result=await request('/concerns/items/'+encodeURIComponent(id)+'/vote',previous?
    {method:'DELETE',body:{voted_at:previous}}:{method:'POST',body:{}});
   const feedback=previous?(result.removed?'Vote removed.':'Vote status refreshed.'):'Vote added.';
   if(currentView!==[loc,activeView,offset,justMyConcern].join("|"))return;
   await load(scope===main&&!previous?id:null);
   if(detailId&&$('#concernDetail')?.open)await openDetail(detailId);
   if($('#voteMove').hidden)$('#voteFeedback').textContent=feedback;

  };
  if(scope!==main){
   if(!me){
    signIn(async()=>{
     await load();
     if(scope.open&&detailId===id)await openDetail(id);
    },'Sign in with Google to vote on this problem.');
    return;
   }
   const item=items[0];
   const hint=scope.querySelector('[data-detail-vote-feedback]');
   const wrongLocality=!previous&&!hasHomeLocality(item);
   hint.hidden=!wrongLocality;
   if(wrongLocality){
    hint.textContent=`In Settings, select ${concernLocality(item)} as your home locality to vote on this problem.`;
    return;
   }
  }
  if(me)await vote();else signIn(vote);
 }));
 scope.querySelectorAll('[data-share]').forEach(button=>button.onclick=()=>act(button,async()=>{
  const result=await shareConcern(button.dataset.share);if(result)message(result);
 }));

}
async function act(button,action){
 button.disabled=true;
 try{await action()}catch(error){message(error.message)}
 finally{if(button.isConnected)button.disabled=false}
}
let sponsorLocality=null;
function showConcernSponsors(name){
 sponsorLocality=name;
 if(!window.BAG_DAY_SPONSORS)return;
 const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Malta',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());
 const part=type=>parts.find(p=>p.type===type).value;
 window.BAG_DAY_SPONSORS.render(name,new Date(part('year')+'-'+part('month')+'-'+part('day')+'T00:00:00Z'));
}
function sizeConcernDock(){
 const dock=$('#sponsorDock'),panel=$('#sponsorPanel');if(!dock||!panel)return;
 dock.hidden=panel.hidden;
 document.documentElement.style.setProperty('--noticeboard-dock-height',dock.hidden?'0px':dock.getBoundingClientRect().height+'px');
}
window.addEventListener('bag-day-sponsors-ready',()=>{if(sponsorLocality)showConcernSponsors(sponsorLocality);sizeConcernDock()});
window.addEventListener('resize',sizeConcernDock);
const dock=$('#sponsorDock'),sponsorPanel=$('#sponsorPanel');
if(dock&&sponsorPanel){
 new MutationObserver(sizeConcernDock).observe(sponsorPanel,{attributes:true,attributeFilter:['hidden'],childList:true});
 if(window.ResizeObserver)new ResizeObserver(sizeConcernDock).observe(dock);
 sizeConcernDock();
}
function updateTabs(){
 document.querySelectorAll('[data-concern-tab]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.concernTab===activeView)));
}
async function switchView(view){
 activeView=view;archived=view==='past';offset=0;sequence++;
 await load();
}
document.querySelectorAll('[data-concern-tab]').forEach(button=>button.onclick=()=>act(button,()=>switchView(button.dataset.concernTab)));
const concernParent=document.querySelector('.concern-parent');
const concernViews=['open','past'];
let concernSwipe=null,concernSettling=false,suppressConcernClickTarget=null;
const concernMotionReduced=()=>window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
function clearConcernDrag(){concernSwipe=null;main.style.transition='';main.style.transform='';main.style.opacity='';}
concernParent?.addEventListener('touchstart',event=>{
 clearConcernDrag();
 if(concernSettling||event.touches.length!==1||$('#concernDetail')?.open||compose.open||signin.open||!event.target.closest('.concern-parent')||event.target.closest('input,select,textarea,summary,a,[data-concern-help],[data-upvote],[data-share],[data-photo],[data-delete-concern],#newConcern,#concernNext,#concernPrevious'))return;
 const touch=event.touches[0];concernSwipe={x:touch.clientX,y:touch.clientY,dx:0,dy:0,axis:null,target:event.target};
},{passive:true});
concernParent?.addEventListener('touchmove',event=>{
 if(!concernSwipe||concernSettling||event.touches.length!==1){clearConcernDrag();return}
 const touch=event.touches[0],gesture=concernSwipe;gesture.dx=touch.clientX-gesture.x;gesture.dy=touch.clientY-gesture.y;
 if(!gesture.axis&&Math.max(Math.abs(gesture.dx),Math.abs(gesture.dy))>8)gesture.axis=Math.abs(gesture.dx)>Math.abs(gesture.dy)*1.5?'x':'y';
 if(gesture.axis!=='x')return;
 if(event.cancelable)event.preventDefault();
 const next=concernViews.indexOf(activeView)+(gesture.dx<0?1:-1),edge=next<0||next>=concernViews.length;
 if(concernMotionReduced())return;
 main.style.transition='none';main.style.transform=`translateX(${Math.max(-160,Math.min(160,gesture.dx*(edge?.2:.65)))}px)`;
},{passive:false});
concernParent?.addEventListener('touchend',async event=>{
 const gesture=concernSwipe;concernSwipe=null;
 if(!gesture||event.touches.length||concernSettling){clearConcernDrag();return}
 if(gesture.axis!=='x'){clearConcernDrag();return}
 const next=concernViews.indexOf(activeView)+(gesture.dx<0?1:-1);
 if(Math.abs(gesture.dx)<55||next<0||next>=concernViews.length){
  if(!concernMotionReduced()){main.style.transition='transform 150ms ease-out, opacity 150ms ease-out';main.style.transform='translateX(0)'}
  setTimeout(clearConcernDrag,160);return;
 }
 suppressConcernClickTarget=gesture.target;
 setTimeout(()=>{if(suppressConcernClickTarget===gesture.target)suppressConcernClickTarget=null},500);
 concernSettling=true;
 try{
  if(!concernMotionReduced()){main.style.transition='transform 120ms ease-out, opacity 120ms ease-out';main.style.transform=`translateX(${gesture.dx<0?-160:160}px)`;main.style.opacity='0';await new Promise(resolve=>setTimeout(resolve,120))}
  main.style.transition='';main.style.transform='';main.style.opacity='';
  await switchView(concernViews[next]);
 }finally{clearConcernDrag();concernSettling=false}
},{passive:true});
concernParent?.addEventListener('touchcancel',clearConcernDrag,{passive:true});
window.addEventListener('bag-day-gesture-cancel',clearConcernDrag);
concernParent?.addEventListener('click',event=>{if(suppressConcernClickTarget&&(event.target===suppressConcernClickTarget||suppressConcernClickTarget.contains?.(event.target))){suppressConcernClickTarget=null;event.preventDefault();event.stopPropagation()}},true);
function reportContent(item){
 const pin=mapURL(item);
 const marker='<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M18 10c0 4-6 10-6 10s-6-6-6-10a6 6 0 1 1 12 0Z"/><circle cx="12" cy="10" r="2"/></svg>';
 const location=pin&&`<a class="detail-pin" href="${esc(pin)}" target="_blank" rel="noopener noreferrer" title="View in Google Maps (new tab)" aria-label="View location in Google Maps (new tab)">${marker}</a>`;
 return `<div class="detail-place"><strong>${esc(item.locality_name)}</strong>${location||''}</div>
 <p class="detail-description">${esc(item.description)}</p>`;
}
function enlargeReportPhoto(image){
 const viewer=document.createElement('dialog');
 viewer.className='report-photo-viewer';
 viewer.setAttribute('aria-label','Enlarged report photo');
 const close=document.createElement('button');
 close.type='button';close.className='bag-close';close.setAttribute('aria-label','Close enlarged photo');
 close.onclick=()=>viewer.close();
 viewer.append(close,image.cloneNode());
 document.body.append(viewer);
 viewer.onclose=()=>viewer.remove();
 viewer.showModal();
}
async function loadReportPhoto(box,id){
 if(!box)return;
 const loaded=await revealPhoto(box,'/concerns/items/'+encodeURIComponent(id)+'/photo');
 if(!box.isConnected)return;
 const button=document.createElement('button');
 button.type='button';
 if(loaded){
  const image=box.querySelector('img');
  button.className='report-photo-trigger';
  button.setAttribute('aria-label','Enlarge report photo');
  button.append(image);
  button.onclick=()=>enlargeReportPhoto(image);
 }else{
  button.textContent='Retry photo';
  button.onclick=()=>loadReportPhoto(box,id);
 }
 box.append(button);
}
async function openDetail(id,provided){
 const dialog=$('#concernDetail');if(!dialog)return;
 const current=++detailSequence;
 const item=provided||await request('/concerns/items/'+encodeURIComponent(id));
 if(current!==detailSequence)return;
 closeVoteHelp();
 detailId=id;
 const pendingPhoto=item.own&&item.own_photo&&item.photo_pending;
 dialog.innerHTML=`<div class="concern-toolbar"><h2>Report details</h2><button type="button" class="bag-close" data-close-detail aria-label="Close"></button></div>
 <article>${reportContent(item)}${detailFacts(item)}
 ${!item.closed_at&&!item.archived_at&&daysLeft(item)<=3?`<p class="detail-warning">Share this report with people in ${esc(concernLocality(item))} who have it selected as their home locality so they can vote. Each new vote resets the countdown to 30 days.</p>`:''}
 ${controls(item)}
 ${item.has_photo||item.own_photo?`<div class="concern-photo">${pendingPhoto?'<div class="report-pending-photo"><div data-photo-content></div><p class="report-photo-pending">Photo check pending</p></div>':'<div data-photo-content></div>'}</div>`:''}</article>${updates(item.updates||[])}`;
 const mapLink=dialog.querySelector('.detail-pin');
 if(mapLink)mapLink.onclick=event=>{
  if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
  const page=window.open('about:blank','_blank');
  if(page){page.opener=null;page.location.replace(mapLink.href);event.preventDefault()}
 };
 dialog.querySelector('[data-close-detail]').onclick=()=>dialog.close();dialog.onclose=()=>{closeVoteHelp();detailSequence++;detailId=null};bind([item],dialog);
 if(!dialog.open)dialog.showModal();
 void loadReportPhoto(dialog.querySelector('[data-photo-content]'),id);
}
function reportCards(){
 return [...main.querySelectorAll('.concern-list-card')];
}
function highlightMovedReport(card){
 card.classList.add('concern-vote-highlight');
 setTimeout(()=>card.classList.remove('concern-vote-highlight'),1500);
}
let moveNoticeTimer;
function hideVoteMove(){
 clearTimeout(moveNoticeTimer);
 $('#voteMove').hidden=true;
}
function showVoteMove(id,index,page){
 const notice=$('#voteMove'),show=$('#showMovedReport');
 notice.hidden=false;
 $('#voteMoveText').textContent=index===0&&page===0?
  'Vote added. This problem moved to the top.':'Vote added. This problem moved up the list.';
 show.onclick=()=>act(show,async()=>{
  if(page!==offset){offset=page;await load()}
  const index=board.items.findIndex(item=>item.concern_id===id);
  const card=reportCards()[index];
  if(!card)return;
  card.querySelector('.concern-card-text').focus({preventScroll:true});
  card.scrollIntoView({block:'center',behavior:concernMotionReduced()?'instant':'smooth'});
  highlightMovedReport(card);
  hideVoteMove();
 });
 moveNoticeTimer=setTimeout(()=>{
  if(!notice.contains(document.activeElement))hideVoteMove();
 },10000);
}
async function load(votedId=null){
 const version=++sequence;
 hideVoteMove();
 $('#voteFeedback').textContent='';
 if(itemId){
  const id=itemId;itemId=null;
  const item=await request('/concerns/items/'+encodeURIComponent(id));
  loc=item.locality_id;archived=!!item.closed_at;activeView=archived?'past':'open';
  history.replaceState(history.state,'',boardURL(loc,archived));
  await load();await openDetail(id,item);return;
 }
 updateTabs();
 const query=new URLSearchParams({locality:loc,offset,...(archived?{archive:'1'}:{}),...(justMyConcern?{mine:'1'}:{})});
 const data=await request('/concerns/board?'+query);
 if(version!==sequence)return;
 let positions,scrollBefore,newIndex=-1,movedPage=offset;
 const oldIndex=votedId&&board&&!archived&&data.locality.state==='active'?
  board.items.findIndex(item=>item.concern_id===votedId):-1;
 if(oldIndex>=0){
  const cards=reportCards();
  newIndex=data.items.findIndex(item=>item.concern_id===votedId);
  let updated=data.items[newIndex];
  // A vote can move the report to an earlier page.
  for(let page=offset-30;!updated&&page>=0;page-=30){
   const earlierQuery=new URLSearchParams(query);
   earlierQuery.set('offset',page);
   const earlier=await request('/concerns/board?'+earlierQuery).catch(()=>null);
   if(version!==sequence)return;
   const index=earlier?.items.findIndex(item=>item.concern_id===votedId)??-1;
   if(index>=0){updated=earlier.items[index];newIndex=index;movedPage=page}
  }
  if(updated&&(movedPage!==offset||newIndex!==oldIndex)){
   const button=cards[oldIndex]?.querySelector('[data-upvote]');
   if(button){
    const count=Math.max(0,Number(updated.upvotes)||0);
    button.querySelector('strong').textContent=count;
    button.setAttribute('aria-pressed',String(Boolean(updated.voted)));
    button.setAttribute('aria-label','Vote, '+count+(count===1?' upvote':' upvotes'));
   }
   if(!concernMotionReduced())await new Promise(resolve=>setTimeout(resolve,240));
   if(version!==sequence)return;
   scrollBefore=window.scrollY;
   positions=new Map(cards.map((card,index)=>[board.items[index].concern_id,card.getBoundingClientRect().top+scrollBefore]));
  }
 }
 const focusedVote=votedId&&document.activeElement?.dataset.upvote===votedId;
 board=data;loc=data.locality.locality_id;me=data.signed_in;
 $('#concernLocality').textContent=data.locality.locality_name+' · Your community, your voice';
 showConcernSponsors(data.locality.locality_name);
 const state=data.locality.state;
 if(state!=='active'){
  for(const dialog of [$('#concernDetail'),compose,preview])if(dialog?.open)dialog.close();
  main.textContent='Report a Problem'+(state==='paused'?' is temporarily closed in ':' is not enabled in ')+data.locality.locality_name+'.';
  return;
 }
 const publicList=data.items.map(item=>card(item,Boolean(data.archive))).join('');
 const hasItems=data.items.length>0;
 const showFilter=!data.archive||hasItems||justMyConcern||offset>0;
 const ownerId=data.open_concern?.concern_id;
 const showAction=!data.archive&&(ownerId||state==='active');
 main.innerHTML=`<div class="concern-toolbar concern-list-heading"><h2>Problems in ${esc(data.locality.locality_name)}</h2>
  ${showAction?`<button type="button" class="primary" id="newConcern">${ownerId?'View my report':'Report a Problem'}</button>`:''}</div>
  ${showFilter?`<label class="concern-mine-filter"><input type="checkbox" id="concernMineFilter" ${justMyConcern?'checked':''}> <span>Show just my reported problem</span></label>`:''}
  ${publicList||`<p>${justMyConcern?'You have no reports in this list.':data.archive?'No reports closed in the last 30 days.':'No reports in progress yet.'}</p>`}
  <div class="concern-actions">${offset?'<button type="button" id="concernPrevious">Previous</button>':''}${data.more?'<button type="button" id="concernNext">More reports</button>':''}</div>
  ${data.archive&&hasItems?'<p class="concern-past-note">Only successfully closed reports show here.</p>':''}`;
 $('#newConcern')?.addEventListener('click',event=>act(event.currentTarget,()=>ownerId?openDetail(ownerId):me?startConcern():signIn(async()=>{await load();await startConcern()})));
 const mineFilter=$('#concernMineFilter');mineFilter?.addEventListener('change',event=>{
  const enabled=event.currentTarget.checked;offset=0;
  if(enabled&&!me){event.currentTarget.checked=false;signIn(async()=>{justMyConcern=true;await load()});return}
  justMyConcern=enabled;load().catch(error=>message(error.message));
 });
 $('#concernLogin')?.addEventListener('click',()=>signIn());
 $('#concernPrevious')?.addEventListener('click',event=>act(event.currentTarget,async()=>{offset=Math.max(0,offset-30);await load();window.scrollTo(0,0)}));
 $('#concernNext')?.addEventListener('click',event=>act(event.currentTarget,async()=>{offset+=30;await load();window.scrollTo(0,0)}));
 bind(data.items);
 if(positions){
  window.scrollTo({top:scrollBefore,behavior:'instant'});
  const cards=reportCards();
  const moved=movedPage===offset?cards[newIndex]:null;
  const rect=moved?.getBoundingClientRect();
  if(rect&&rect.bottom>0&&rect.top<window.innerHeight)highlightMovedReport(moved);
  else if(movedPage!==offset||newIndex<oldIndex)showVoteMove(votedId,newIndex,movedPage);
  if(!concernMotionReduced()){
   cards.forEach((card,index)=>{
    const delta=positions.get(data.items[index].concern_id)-(card.getBoundingClientRect().top+window.scrollY);
    if(delta)card.animate([{transform:'translateY('+delta+'px)'},{transform:'translateY(0)'}],{duration:280,easing:'ease-out'});
   });
  }
 }
 if(focusedVote){
  const nextFocus=$('#voteMove').hidden?reportCards()[newIndex]?.querySelector('[data-upvote]'):$('#showMovedReport');
  nextFocus?.focus({preventScroll:true});
 }
 if(restoreScroll!==null){const top=restoreScroll;restoreScroll=null;requestAnimationFrame(()=>window.scrollTo(0,top))}
}
function bindDeletes(items,scope=main){
 scope.querySelectorAll('[data-delete-concern]').forEach(button=>button.onclick=()=>{
  const item=items.find(item=>item.concern_id===button.dataset.deleteConcern);
  if(item)confirmDelete(item);
 });
}
function confirmDelete(item){
 const dialog=$('#concernDelete');
 if(dialog.open)return;
 dialog.innerHTML=`<h2 id="concernDeleteTitle">Delete your report?</h2>
  <p><strong>Are you sure?</strong> The report’s text, photo and all upvotes will be permanently deleted. This cannot be undone. No email will be sent.</p>
  <p>You can then start again and submit a new report if the locality is accepting submissions.</p>
  <p class="concern-notice concern-error" data-delete-error role="alert" tabindex="-1" hidden></p>
  <div class="concern-actions"><button type="button" class="secondary" data-keep-concern>Keep report</button>
  <button type="button" class="concern-delete" data-confirm-delete>Delete report</button></div>`;
 let deleting=false;
 dialog.bagDayCanClose=()=>!deleting;
 const keep=dialog.querySelector('[data-keep-concern]'),confirm=dialog.querySelector('[data-confirm-delete]');
 keep.onclick=()=>{if(!deleting)dialog.close()};
 const cancel=event=>{if(deleting)event.preventDefault()};
 dialog.addEventListener('cancel',cancel);
 dialog.addEventListener('close',()=>dialog.removeEventListener('cancel',cancel),{once:true});
 confirm.onclick=async()=>{
  if(deleting)return;
  deleting=true;keep.disabled=true;confirm.disabled=true;confirm.textContent='Deleting…';
  try{
   await request('/concerns/items/'+encodeURIComponent(item.concern_id),{method:'DELETE'});
   dialog.close();if($('#concernDetail')?.open)$('#concernDetail').close();
   if(itemId===item.concern_id){itemId=null;archived=false;offset=0;history.replaceState(null,'',boardURL(loc))}
   await load();message('Your report has been deleted.');
  }catch(error){
   const notice=dialog.open?dialog.querySelector('[data-delete-error]'):$('#concernMessage');
   notice.textContent=error.message;notice.hidden=false;notice.focus();notice.scrollIntoView({block:'nearest'});
  }finally{deleting=false;keep.disabled=false;confirm.disabled=false;confirm.textContent='Delete report'}
 };
 dialog.showModal();keep.focus();
}

async function startConcern(){
 if(checkingSubmission||compose.open||!board||board.locality.state!=='active')return;
 // Recheck immediately before building the form, including after sign-in and
 // when another tab may have submitted since this board was loaded.
 checkingSubmission=true;
 try{
  const eligibility=await request('/concerns/eligibility');
  if(!eligibility.can_submit){
   await load();
   const notice=$('#concernSubmissionReason');notice?.focus();notice?.scrollIntoView({block:'nearest'});
   return;
  }
 }catch(error){
  if(error.status===401){me=false;await load();signIn(async()=>{await load();await startConcern()});return}
  throw error;
 }finally{checkingSubmission=false}
 if(!board||board.locality.state!=='active')return;
 const locality=board.locality;
 let photo=null,photoPreview='',preparingPhoto=false,submitting=false,confirmed=false;
 const concernId=crypto.randomUUID();
 compose.innerHTML=`<div class="concern-toolbar"><h2 id="concernComposeTitle">Report a Problem</h2><button type="button" class="bag-close" data-close aria-label="Close"></button></div>
  <p class="concern-locality">${esc(locality.locality_name)}</p>
  <form class="concern-form"><label><span>What happened, and where? <strong class="report-required" aria-hidden="true">*</strong></span><textarea name="description" required maxlength="500" rows="4" placeholder="For example, broken streetlight outside number 14"></textarea><span class="concern-counter" data-counter>0 / 500</span></label>
  <p class="concern-caption">Map pin · Optional</p>
  ${locationFields({},true)}
  <button type="button" class="secondary report-draft-preview" data-preview aria-haspopup="dialog" disabled>Preview report</button>
  ${board.photos_available?`<fieldset><legend>Photo · Optional · one photo</legend><div class="concern-actions">
    <button type="button" class="secondary" data-pick="camera">Take photo</button><button type="button" class="secondary" data-pick="gallery">Choose photo</button>
    <button type="button" class="secondary" data-remove hidden>Remove photo</button></div>
    <input type="file" accept="image/*" capture="environment" data-input="camera" hidden><input type="file" accept="image/*" data-input="gallery" hidden>
    <p data-photo-status aria-live="polite"></p><button type="button" class="secondary report-photo-thumb" data-enlarge-photo aria-label="Enlarge attached photo" aria-haspopup="dialog" hidden><img class="concern-draft-photo" alt=""></button></fieldset>`:''}
  <p class="concern-notice concern-error" data-form-message role="alert" tabindex="-1" hidden></p>
  <div class="report-form-actions" data-submit-actions><button type="submit" class="primary" data-submit disabled>Submit report</button></div>
  <div class="report-outage-actions" data-outage-actions hidden>
   <p class="report-outage-notice" data-outage-notice role="status"></p>
   <button type="submit" class="primary" data-submit-without-photo disabled>Post without photo</button>
   <button type="submit" class="secondary" data-retry-check disabled>Retry check</button>
  </div></form>
  <section class="report-received" data-received hidden><p>Your report is live. Share it with people who have ${esc(locality.locality_name)} set as their home locality so they can vote.</p><p data-photo-result role="status" hidden></p>
  <div class="concern-actions" data-photo-recovery hidden><button type="button" class="secondary" data-retry-photo>Retry photo</button><button type="button" class="secondary" data-replace-photo>Choose another photo</button><button type="button" class="secondary" data-skip-photo>Continue without photo</button><input type="file" accept="image/*" data-replacement hidden></div>
  <div class="concern-actions report-received-actions"><button class="primary" type="button" data-share-report>Share this problem</button><button class="secondary" type="button" data-done>Done</button></div>
  <p class="concern-notice" data-share-feedback role="status" aria-live="polite" hidden></p></section>`;
 const form=compose.querySelector('form'),select=s=>form.querySelector(s);
 const description=form.elements.description,previewButton=select('[data-preview]'),submitButton=select('[data-submit]');
 const textOnlyButton=select('[data-submit-without-photo]');
 const retryCheck=select('[data-retry-check]'),outageActions=select('[data-outage-actions]'),outageNotice=select('[data-outage-notice]');
 const closeButton=compose.querySelector('[data-close]');
 const errorNode=select('[data-form-message]');
 const error=copy=>{errorNode.textContent=copy;errorNode.hidden=!copy;if(copy){errorNode.focus();errorNode.scrollIntoView({block:'nearest'})}};
 function showOutage(active){
  outageActions.hidden=!active;
  select('[data-submit-actions]').hidden=active;
  if(active)outageNotice.textContent='Photo checks are temporarily unavailable.'+(photo?' Your photo stays on this phone.':'');
 }
 const valid=()=>!!description.value.trim()&&description.validity.valid;
 let upload=null,uploadChecking=false;
 const refreshActions=()=>{previewButton.disabled=submitButton.disabled=textOnlyButton.disabled=retryCheck.disabled=!valid()||preparingPhoto||submitting||confirmed};
 const dirty=()=>!!(description.value.trim()||photo||preparingPhoto||form.elements.latitude.value||form.elements.longitude.value);
 compose.bagDayCanClose=()=>!submitting&&!uploadChecking&&(confirmed||!dirty()||window.confirm('Discard your unfinished report? Your text, photo and map pin will be lost.'));
 const close=()=>{if(compose.bagDayCanClose())compose.close()};
 closeButton.onclick=close;
 const received=compose.querySelector('[data-received]'),done=received.querySelector('[data-done]');
 const shareButton=received.querySelector('[data-share-report]'),shareFeedback=received.querySelector('[data-share-feedback]');
 const photoResult=received.querySelector('[data-photo-result]'),recovery=received.querySelector('[data-photo-recovery]');
 const retry=received.querySelector('[data-retry-photo]'),replacement=received.querySelector('[data-replacement]');
 const pickReplacement=received.querySelector('[data-replace-photo]');
 const photoStatus=copy=>{photoResult.textContent=copy;photoResult.hidden=!copy};
 function showPhotoResult(result){
  if(result.photo_state==='approved')photoStatus('Your photo is now visible.');
  else if(result.photo_state==='pending'||(!result.photo_state&&result.photo_received))photoStatus('Your photo is being checked.');
  else if(result.photo_state==='rejected')photoStatus('Your photo is hidden.');
  else photoStatus('Your report is live without a photo.');
 }
 async function uploadPhoto(){
  if(uploadChecking)return;
  uploadChecking=true;recovery.hidden=true;photoStatus('Checking your photo…');
  try{
   const result=await sendPhoto(photo,upload);
   if(!result.photo_received)throw Error('The photo could not be uploaded. Try again or continue without it.');
   showPhotoResult(result);
  }catch(error){
   if(!error.code){
    const result=await request('/concerns/items/'+concernId+'/photo',{method:'POST',body:{uploaded:true}}).catch(()=>null);
    if(result?.photo_received){showPhotoResult(result);return}
   }
   retry.hidden=error.code==='MODERATION_FLAGGED';
   pickReplacement.hidden=error.code==='MODERATION_OUTAGE';
   recovery.hidden=false;
   photoStatus(error.code?error.message:'The photo could not be uploaded. Try again or continue without it.');
  }finally{uploadChecking=false}
 }
 retry.onclick=uploadPhoto;
 pickReplacement.onclick=()=>replacement.click();
 replacement.onchange=async()=>{
  const file=replacement.files[0];replacement.value='';
  if(!file||uploadChecking)return;
  uploadChecking=true;recovery.hidden=true;photoStatus('Preparing photo…');
  try{photo=await compressPhoto(file)}
  catch{recovery.hidden=false;photoStatus('This photo couldn’t be prepared. Choose another or continue without it.');return}
  finally{uploadChecking=false}
  await uploadPhoto();
 };
 received.querySelector('[data-skip-photo]').onclick=async()=>{
  if(uploadChecking)return;
  recovery.hidden=true;uploadChecking=true;
  try{
   const result=await request('/concerns/items/'+concernId+'/photo',{method:'POST',body:{uploaded:false}});
   showPhotoResult(result);
  }catch{recovery.hidden=false;photoStatus('Could not finish the photo upload. Please try again.')}
  finally{uploadChecking=false}
 };
 if(!navigator.share)shareButton.textContent='Copy link';
 shareButton.onclick=async()=>{
  if(!confirmed||shareButton.disabled)return;
  shareButton.disabled=true;shareFeedback.hidden=true;
  try{
   const result=await shareConcern(concernId);
   shareFeedback.textContent=result;shareFeedback.hidden=!result;
  }catch(e){shareFeedback.textContent=e.message;shareFeedback.hidden=false}
  finally{shareButton.disabled=false}
 };
 done.onclick=close;
 const cancel=event=>{event.preventDefault();close()};
 compose.addEventListener('cancel',cancel);
 compose.addEventListener('close',()=>{
  compose.removeEventListener('cancel',cancel);
  if(preview.open)preview.close();
  if(photoPreview)URL.revokeObjectURL(photoPreview);
  if(confirmed&&me){
   offset=0;
   load().then(()=>{
    if(activeView==='open'&&offset===0&&!justMyConcern&&board?.locality.locality_id===locality.locality_id&&
      board.open_concern?.concern_id===concernId&&!board.items.some(item=>item.concern_id===concernId)){
     justMyConcern=true;
     return load();
    }
   }).catch(e=>message(e.message));
  }
 },{once:true});
 bindLocationFields(form,locality,{report:true});
 description.addEventListener('input',()=>{
  select('[data-counter]').textContent=description.value.length+' / 500';
  refreshActions();
 });
 const thumbnail=select('[data-enlarge-photo]');
 const changePhoto=next=>{
  if(photoPreview)URL.revokeObjectURL(photoPreview);
  photo=next;
  photoPreview=next?URL.createObjectURL(next):'';
  const image=thumbnail.querySelector('img');thumbnail.hidden=!photoPreview;
  if(photoPreview)image.src=photoPreview;else image.removeAttribute('src');
  select('[data-remove]').hidden=!photoPreview;
  if(!outageActions.hidden)showOutage(true);
 };
 if(thumbnail)thumbnail.onclick=()=>{
  if(!photoPreview||preview.open)return;
  preview.dataset.view='photo';
  preview.setAttribute('aria-label','Attached photo');
  preview.innerHTML=`<div class="concern-toolbar"><h2>Attached photo</h2><button type="button" class="bag-close" data-close-photo-preview aria-label="Close attached photo" autofocus></button></div><img class="report-enlarged-photo" src="${esc(photoPreview)}" alt="Attached photo">`;
  preview.onclick=event=>{if(event.target===preview||event.target.closest('[data-close-photo-preview]'))preview.close()};
  preview.showModal();
 };
 const photoControls=[...form.querySelectorAll('[data-pick],[data-remove]')];
 for(const button of form.querySelectorAll('[data-pick]')){
  const input=select('[data-input="'+button.dataset.pick+'"]');
  button.onclick=()=>input.click();
  input.onchange=async()=>{
   const file=input.files[0];input.value='';if(!file||submitting||preparingPhoto||confirmed)return;
   const status=select('[data-photo-status]');
   preparingPhoto=true;refreshActions();photoControls.forEach(el=>el.disabled=true);
   status.textContent='Preparing photo…';
   try{
    const compressed=await compressPhoto(file);
    if(!compose.open||!form.isConnected)return;
    changePhoto(compressed);status.textContent='Photo ready. It will be checked when you submit.';
   }catch{status.textContent='This photo couldn’t be prepared. Choose another or continue without it.'}
   finally{preparingPhoto=false;refreshActions();photoControls.forEach(el=>el.disabled=false)}
  };
 }
 select('[data-remove]')?.addEventListener('click',()=>{changePhoto(null);select('[data-photo-status]').textContent=''});
 previewButton.onclick=()=>{
  if(previewButton.disabled||preview.open)return;
  delete preview.dataset.view;
  preview.setAttribute('aria-label','Problem report preview');
  const draft={concern_id:concernId,description:description.value.trim(),submitted_at:new Date().toISOString(),upvotes:0,photo_url:photoPreview};
  preview.innerHTML=`${card(draft,false,{preview:true})}
   <button type="button" class="report-preview-dismiss">Back to editing</button>`;
  preview.onclick=()=>preview.close();
  preview.showModal();
 };
 form.onsubmit=async event=>{
  event.preventDefault();
  if(submitButton.disabled||!valid()||preview.open)return;
  const withoutPhoto=event.submitter===textOnlyButton;
  const activeButton=event.submitter||submitButton;
  const label=activeButton.textContent;
  submitting=true;error('');
  const editControls=[description,closeButton,...photoControls,select('#chooseMapPin'),select('#removeMapPin')];
  editControls.forEach(control=>control.disabled=true);
  refreshActions();activeButton.textContent=activeButton===retryCheck?'Checking…':'Submitting…';
  try{
   const {latitude,longitude}=readLocationFields(form);
   const result=await request('/concerns/submit',{method:'POST',body:{concern_id:concernId,locality_id:locality.locality_id,
    description:description.value.trim(),latitude,longitude,photo:!!photo&&!withoutPhoto,
    ...(withoutPhoto?{publish_without_photo:true}:{})}});
   confirmed=true;
   compose.querySelector('#concernComposeTitle').textContent='Report submitted';
   form.hidden=true;received.hidden=false;
   upload=result.upload;
   if(photo&&!withoutPhoto&&upload&&!result.photo_received)await uploadPhoto();
   else if(photo)showPhotoResult(result);
   shareButton.focus();
  }catch(e){
   if(e.code==='OPEN_CONCERN_EXISTS'){
    compose.close();await load();
    const notice=$('#concernSubmissionReason');notice?.focus();notice?.scrollIntoView({block:'nearest'});
   }else{
    const outage=e.code==='MODERATION_OUTAGE';
    showOutage(outage);
    if(outage){
     requestAnimationFrame(()=>{
      if(!compose.open||outageActions.hidden)return;
      textOnlyButton.focus({preventScroll:true});
      outageActions.scrollIntoView({block:'end'});
     });
    }else error(e.message);
   }
  }
  finally{
   submitting=false;editControls.forEach(control=>control.disabled=false);
   refreshActions();activeButton.textContent=label;
  }
 };
 refreshActions();compose.showModal();description.focus();
}

window.addEventListener('bag-day-account-changed',event=>{me=event.detail.signed_in;if(!me){activeView='open';archived=false;justMyConcern=false;$('#concernDetail')?.close();preview.close();compose.close();signin.close()}load().catch(error=>message(error.message))});
load().catch(error=>{main.textContent='';message(error.message)});
