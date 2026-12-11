import {showUntilLimits,showUntilFromExpiry,maltaDate} from './show-until.mjs?v=1.1.252';
import {priceToCents,purchaseSummary,maltaYear} from './purchase-info.mjs?v=1.1.252';
import {titleLength,titleSlice} from './title-text.mjs?v=1.1.252';
import {createIconState} from './ai-icon-state.mjs?v=1.1.252';
import {ATTRIBUTES,decodeAttributes,attributeSummary} from './item-attributes.mjs?v=1.1.252';
import {EMOJI_PALETTE,splitEmojis} from './emoji-palette.mjs?v=1.1.252';
import {emojiCandidates} from './custom-emoji.mjs?v=1.1.252';
import {request,esc} from './client.mjs?v=1.1.285';
import {ageLabel,postedDate,postedShortDate,submittedTime,newestFirst} from './item-dates.mjs?v=1.1.252';
import {titleIcons} from './title-icons.mjs?v=1.1.252';
import {detectLocality,matchLocality} from './location.mjs?v=1.1.252';
const $=s=>document.querySelector(s),content=$('#content'),loginDialog=$('#signinDialog'),itemDialog=$('#itemDialog'),detailsDialog=$('#detailsDialog');
let localities=[],me=null,view='browse',locality='',preferredLocality='',allLocalities=true,gpsLocality='',useGpsLocality=true,page=0,loading=false,afterLogin=null,feedRequest=0,locationHint='',searchQuery='',searchTimer=null;
let iconSessionStorage;try{iconSessionStorage=window.sessionStorage}catch{}
const iconState=createIconState({storage:iconSessionStorage});
const revealing=new Set();let currentDetail=null,sponsorKey='';
let lastFeedRenderKey='';
let closeListingHelp=()=>{};
const itemTitle=item=>item.title||titleSlice(String(item.description||''))||'Free item';
const hasPhone=item=>!!(item.has_phone??(item.contact_mode==='PHONE'));
const publicURL=value=>{try{const u=new URL(value);return ['https:','http:'].includes(u.protocol)?u.href:null}catch{return null}};
const track=(name,params={})=>window.BAG_DAY_ANALYTICS?.event(name,params);
const contactStats=item=>({has_phone:item.contact_phone?1:0,has_url:item.external_url?1:0,contact_type:item.contact_phone?(item.external_url?'both':'phone'):'url'});
const failed=(operation,e)=>track('reuse_action_error',{operation,status_code:Number(e.status)||0});
const date=s=>new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Malta',day:'numeric',month:'short',year:'numeric'}).format(new Date(s));
const choices=(selected='')=>localities.map(l=>`<option value="${esc(l.locality_id)}" ${l.locality_id===selected?'selected':''}>${esc(l.name)}</option>`).join('');
function message(s){$('#message').textContent=s;$('#message').hidden=!s;const detail=detailsDialog.querySelector('#detailError');if(detailsDialog.open&&detail){detail.textContent=s;detail.hidden=!s}}
function account(){const signed=!!me;$('#signin').hidden=signed;$('#signout').hidden=!signed;$('#mineTab').hidden=!signed;$('#mineTab').textContent='My Items'}
function tabs(){const browseTab=$('#browseTab');browseTab.hidden=false;for(const [id,v] of [['browseTab','browse'],['mineTab','mine']])v===view?$('#'+id).setAttribute('aria-current','page'):$('#'+id).removeAttribute('aria-current')}
async function run(fn,button){if(loading)return;loading=true;if(button)button.disabled=true;try{await fn()}catch(e){if(e.status===401){me=null;account()}message(e.message)}finally{loading=false;if(button?.isConnected)button.disabled=false}}
async function refreshMe(){try{me=await request('/reuse/me')}catch(e){if(e.status===401||e.code==='R17')me=null;else throw e}account()}
async function signIn(next){track('reuse_signin_open');afterLogin=next;$('#signinError').hidden=true;$('#googleButton').replaceChildren();loginDialog.showModal();
 try{
  const config=await request('/auth/public/config');
  if(!window.google?.accounts){await new Promise((resolve,reject)=>{const old=$('#gsi-script');if(old)old.remove();const s=document.createElement('script');s.id='gsi-script';s.src='https://accounts.google.com/gsi/client';s.async=true;s.onload=resolve;s.onerror=()=>reject(Error('Google sign-in could not load. Please try again.'));document.head.append(s)})}
  google.accounts.id.initialize({client_id:config.google_client_id,nonce:config.nonce,callback:async r=>{
   try{await request('/auth/public/google',{method:'POST',body:{credential:r.credential}});await refreshMe();try{localStorage.setItem('bag-day-account-refresh',String(Date.now()))}catch{}track('reuse_signin_success');loginDialog.close();const next=afterLogin;afterLogin=null;message('');if(next)await next()}catch(e){failed('signin',e);$('#signinError').textContent=e.message;$('#signinError').hidden=false}
  }});
  google.accounts.id.renderButton($('#googleButton'),{theme:'outline',size:'large',width:Math.min(320,window.innerWidth-96)});
 }catch(e){failed('signin',e);$('#signinError').textContent=e.message;$('#signinError').hidden=false}
}
async function needLogin(next){if(!me)return signIn(next);return next()}
function showLocationHint(){const hint=$('#locationHint');if(hint){hint.textContent=locationHint;hint.hidden=allLocalities}}
function reloadFeed(){page=0;$('#prev').hidden=true;$('#next').hidden=true;feed().catch(e=>message(e.message))}
async function browse(){clearTimeout(searchTimer);closeListingHelp();view='browse';tabs();content.innerHTML=`<div class="locality-filters"><label id="localityChoice" ${allLocalities?'hidden':''}><span>Collection locality</span><select id="browseLocality" aria-label="Collection locality" aria-describedby="locationHint">${locality?'':'<option value="" selected disabled>Choose a locality</option>'}${choices(locality)}</select></label><label class="check all-localities"><input id="allLocalities" type="checkbox" ${allLocalities?'checked':''}><span>All localities<small class="nearby-hint">Untick to see items nearby.</small></span></label><button id="give" type="button" aria-label="Donate an item"><span aria-hidden="true">+</span> Donate</button></div><form id="searchForm" class="item-search" role="search"><label class="visually-hidden" for="itemSearch">Search free items</label><input id="itemSearch" type="search" maxlength="80" placeholder="Search free items…" value="${esc(searchQuery)}" autocomplete="off"><button type="submit" class="quiet" aria-label="Search free items">Search</button></form><p id="locationHint" class="locality-context" role="status"></p><p id="feedSummary" role="status"></p><div id="feed" class="item-list"></div><div class="pagination"><button id="prev" class="quiet" ${page?'':'hidden'}>← Previous</button><button id="next" class="quiet" hidden>More items →</button></div>`;
 $('#give').onclick=()=>give('give_button');
 const search=$('#itemSearch');
 search.oninput=()=>{searchQuery=search.value;page=0;feedRequest++;$('#prev').hidden=true;$('#next').hidden=true;clearTimeout(searchTimer);searchTimer=setTimeout(()=>{if(view==='browse')reloadFeed()},300)};
 $('#searchForm').onsubmit=e=>{e.preventDefault();clearTimeout(searchTimer);searchQuery=search.value;reloadFeed()};
 showLocationHint();
 $('#browseLocality').onchange=e=>{track('reuse_filter_changed',{search_scope:'locality'});useGpsLocality=false;locality=e.target.value;allLocalities=false;$('#allLocalities').checked=false;locationHint='';renderSponsors();showLocationHint();reloadFeed()};
 $('#allLocalities').onchange=e=>{track('reuse_filter_changed',{search_scope:e.target.checked?'all':'locality'});allLocalities=e.target.checked;if(!allLocalities){if(!locality)locality=gpsLocality||preferredLocality;$('#browseLocality').value=locality;if(useGpsLocality&&gpsLocality)locationHint='Using your GPS locality.'}$('#localityChoice').hidden=allLocalities;showLocationHint();reloadFeed()};
 $('#prev').onclick=()=>run(async()=>{page=Math.max(0,page-1);await browse();$('#reuseScroll').scrollTop=0});$('#next').onclick=()=>run(async()=>{page++;await browse();$('#reuseScroll').scrollTop=0});await feed();
}
function renderSponsors(){
 const chosen=localities.find(l=>l.locality_id===(locality||preferredLocality));if(!chosen||!window.BAG_DAY_SPONSORS)return;
 const day=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Malta',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
 const key=chosen.name+'|'+day;if(key===sponsorKey)return;sponsorKey=key;
 window.BAG_DAY_SPONSORS.render(chosen.name,new Date(day+'T00:00:00Z'));
}
async function defaultToGps(){
 const detected=await detectLocality(localities,window.WASTE_DATA?.localities||[]);
 if(detected){gpsLocality=detected.locality_id;preferredLocality=gpsLocality}
 if(!useGpsLocality){renderSponsors();return}
 locationHint=detected?'Using your GPS locality.':locality?'GPS unavailable. Using your Home locality.':'GPS unavailable. Choose a locality or tick All localities.';
 if(detected&&locality!==gpsLocality){
  locality=gpsLocality;
  if(view==='browse'&&!allLocalities){page=0;await browse()}
  else if(view==='browse'){$('#browseLocality').value=locality;showLocationHint()}
 }else if(view==='browse')showLocationHint();
 renderSponsors();
}

async function feed({quiet=false}={}){
 const target=$('#feed'),requestNumber=++feedRequest,selected=allLocalities?'':locality,pageNumber=page;if(!localities.length){target.innerHTML='<p class="empty">No localities are available yet.</p>';return}
 if(!allLocalities&&!selected){target.innerHTML='<p class="empty">Choose a collection locality or tick All localities to see free items.</p>';$('#feedSummary').textContent='';$('#next').hidden=true;return}
 if(!quiet){target.innerHTML='<p class="muted">Looking for a second life…</p>';$('#next').hidden=true;}
 const query=new URLSearchParams({limit:'20',offset:String(pageNumber*20)});if(selected)query.set('locality_id',selected);if(searchQuery.trim())query.set('q',searchQuery.trim());
 const data=await request('/public/reuse/items?'+query);if(view!=='browse'||requestNumber!==feedRequest||!target.isConnected)return;
 const items=newestFirst(data.items.filter(i=>Date.parse(i.delete_at)>Date.now()));
 const renderKey=JSON.stringify([data.revision,selected,searchQuery,pageNumber,items.map(i=>i.item_id)]);if(quiet&&lastFeedRenderKey===renderKey)return;lastFeedRenderKey=renderKey;const feedScroll=$('#reuseScroll'),previousScroll=feedScroll?.scrollTop||0;
 track('reuse_search',{has_search:searchQuery.trim()?1:0,search_scope:selected?'locality':'all',result_count:items.length,page_index:pageNumber});
 const area=selected?(localities.find(l=>l.locality_id===selected)?.name||'this locality'):'all localities';
 $('#feedSummary').textContent=(items.length||searchQuery.trim())?`${items.length} free ${items.length===1?'item':'items'}${pageNumber?' on this page':''} · ${area} · Newest first`:'';
 target.innerHTML=items.map(i=>itemRow(i,!!me?.items?.some(own=>own.item_id===i.item_id))).join('')||(searchQuery.trim()?'<div class="empty"><h3>No matching free items</h3><p>Try another word or change the locality filter.</p></div>':'<div class="empty"><span class="empty-reuse" aria-hidden="true">♻</span><h3>Room for another useful life</h3><p>No free items here yet. Have something to pass on?</p><button id="emptyGive">Donate an item</button></div>');
 if(quiet&&feedScroll)feedScroll.scrollTop=previousScroll;
 for(const row of target.querySelectorAll('.item-row')){const item=items.find(i=>i.item_id===row.dataset.itemId);row.onclick=()=>run(async()=>openDetails(item));window.BAG_DAY_ANALYTICS?.observe(row,'reuse_item_impression',{has_phone:hasPhone(item)?1:0,has_url:publicURL(item.external_url)?1:0},'reuse:'+item.item_id)}
 if($('#emptyGive'))$('#emptyGive').onclick=()=>give('empty_state');$('#next').hidden=data.items.length<20;
}
function ownerName(item,owned=false){
 const value=owned?me?.contributor?.display_name:item.owner_name;
 return typeof value==='string'&&!value.includes('@')?value.trim().split(/\s+/u)[0]:'';
}
function symbolMark(item,detail=false){return `<span class="item-symbols${detail?' detail-symbols':''}" data-count="1" aria-hidden="true"><span>${esc(titleIcons(item).main)}</span></span>`}
function titleText(item,title=itemTitle(item)){return esc(title)}
function itemMetadata(item,owned=false,detail=false){
 const place=item.locality_name||localities.find(l=>l.locality_id===item.locality_id)?.name||'Locality unavailable';
 const owner=ownerName(item,owned),posted=postedDate(item),submitted=submittedTime(item);
 return `<span class="item-owner">${owner?'By '+esc(owner):'Owner unavailable'}</span><span class="item-place"><svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M15.5 8c0 4-5.5 9-5.5 9S4.5 12 4.5 8a5.5 5.5 0 1 1 11 0Z"/><circle cx="10" cy="8" r="1.8"/></svg>${esc(place)}</span><time class="item-date" ${submitted!==null?`datetime="${new Date(submitted).toISOString()}" aria-label="Submitted ${esc(posted)}" title="Submitted ${esc(posted)}"`:''}>${esc(posted?(detail?'Submitted '+posted:postedShortDate(item)):'Date unavailable')}</time>${!detail&&item.item_condition?`<span class="item-condition">${esc(ATTRIBUTES[0].options.find(o=>o[0]===item.item_condition)?.[1]||'')}</span>`:''}${posted?`<span class="item-age" data-submitted-at="${esc(item.submitted_at)}">${esc(ageLabel(item))}</span>`:''}`;
}
function approvalLabel(item){
 const labels={PENDING:'Waiting For Approval',LIVE:'Approved',REJECTED:'Rejected'};
 return labels[item.status]?`<span class="approval-label approval-${item.status.toLowerCase()}">${labels[item.status]}</span>`:'';
}
function remainingDays(item){const end=showUntilFromExpiry(item.delete_at),today=maltaDate();if(!end)return 'Remaining days unavailable';const days=Math.max(0,Math.round((Date.parse(end+'T00:00:00Z')-Date.parse(today+'T00:00:00Z'))/86400000));return days===0?'Last day':'Remaining days: '+days}
function itemRow(item,owned=false){return `<button type="button" class="item-row" data-item-id="${esc(item.item_id)}" aria-haspopup="dialog">${symbolMark(item)}<span class="item-copy"><span class="item-description">${titleText(item)}</span><span class="item-meta">${itemMetadata(item,owned)}<span class="remaining-days" data-delete-at="${esc(item.delete_at)}">${remainingDays(item)}</span>${owned?`<span class="item-show-until">Show Until ${esc(date(showUntilFromExpiry(item.delete_at)+'T12:00:00Z'))}</span>`+approvalLabel(item):''}</span></span><span class="item-chevron" aria-hidden="true">›</span></button>`}
function refreshItemAges(){for(const label of document.querySelectorAll('.remaining-days[data-delete-at]'))label.textContent=remainingDays({delete_at:label.dataset.deleteAt});for(const label of document.querySelectorAll('.item-age[data-submitted-at]'))label.textContent=ageLabel({submitted_at:label.dataset.submittedAt})}
function contactMessage(text){const el=detailsDialog.querySelector('#contactMessage');if(el){el.textContent=text;el.hidden=!text}}
function showPhone(item,phone,owned=false){
 const container=detailsDialog.querySelector('[data-contact-id]');if(!container||container.dataset.contactId!==item.item_id||currentDetail?.owned||me?.items?.some(own=>own.item_id===item.item_id))return;
 const clean=String(phone).replace(/[^+0-9]/g,'');if(!/^\+?[0-9]{8,15}$/.test(clean)){contactMessage('This contact number is unavailable. Please try again.');return}
 container.innerHTML=`<span class="muted small">Contact number</span><div class="phone-number">${esc(phone)}</div><div class="phone-actions"><a href="tel:${esc(clean)}" id="callOwner">Call${owned?'':' owner'}</a><button type="button" id="copyPhone" class="quiet">Copy number</button></div><p id="contactMessage" class="contact-hint" role="status" hidden></p>`;
 $('#callOwner').onclick=()=>{if(!owned)track('reuse_phone_call_click')};
 $('#copyPhone').onclick=async()=>{try{if(!navigator.clipboard?.writeText)throw Error('unavailable');await navigator.clipboard.writeText(String(phone));if(!owned)track('reuse_phone_copy');contactMessage('Number copied.')}catch{const el=container.querySelector('.phone-number'),range=document.createRange();range.selectNodeContents(el);const selection=window.getSelection();selection.removeAllRanges();selection.addRange(range);contactMessage('Number selected. Use Copy to copy it.')}};
}
function openDetails(item){
 const ownItem=me?.items?.find(own=>own.item_id===item.item_id);
 const owned=!!ownItem;if(owned)item=ownItem;
 currentDetail={item,owned};const link=null;
 const state=owned?(item.status==='LIVE'?'AVAILABLE':item.status==='PENDING'?'AWAITING APPROVAL':item.status):'FREE TO A NEW HOME';
 detailsDialog.innerHTML=`<button type="button" id="closeDetails" class="bag-close" aria-label="Close item details"></button><span class="pill ${owned&&item.status==='PENDING'?'pending':owned&&item.status==='REJECTED'?'rejected':''}">${esc(state)}</span><div class="detail-heading">${symbolMark(item,true)}<h2 id="detailTitle">${titleText(item)}</h2></div><div class="detail-location item-meta">${itemMetadata(item,owned,true)}</div><p class="detail-description">${esc(item.description||'')}</p>${attributeDetails(item)}${purchaseSummary(item)?`<p class="purchase-summary">${esc(purchaseSummary(item))}</p>`:''}<p class="detail-expiry">Show Until ${esc(date((item.show_until||showUntilFromExpiry(item.delete_at))+'T12:00:00Z'))}</p><p id="detailError" class="notice" role="alert" hidden></p>${owned&&item.decision_note?`<p class="notice small">${esc(item.decision_note)}</p>`:''}${!owned&&(hasPhone(item)||item.contact_phone)?`<div class="detail-contact" data-contact-id="${esc(item.item_id)}"><button type="button" id="revealPhone">View phone number</button><p id="contactMessage" class="contact-hint" role="status">${me?'':'Sign in with Google to see the number.'}</p></div>`:''}${link?`<a href="${esc(link)}" target="_blank" rel="noopener noreferrer" class="detail-link" id="detailAdvert">Open original advert ↗</a>`:''}${owned?`<div class="detail-actions"><div class="item-actions">${['LIVE','PENDING','REJECTED'].includes(item.status)?'<button type="button" class="quiet" id="editDetail">Edit</button>':''}${['LIVE','PENDING'].includes(item.status)?'<button type="button" id="takeDetail">Mark as taken</button><button type="button" class="quiet" id="withdrawDetail">Withdraw</button>':''}</div></div>`:''}`;
 $('#closeDetails').onclick=()=>detailsDialog.close();
 if($('#revealPhone'))$('#revealPhone').onclick=()=>{track('reuse_phone_request');needLogin(()=>me?.items?.some(own=>own.item_id===item.item_id)?openDetails(item):reveal(item))};
 if($('#detailAdvert')){const click=()=>track('reuse_advert_click');$('#detailAdvert').addEventListener('click',click);$('#detailAdvert').addEventListener('auxclick',e=>{if(e.button===1)click()})}
 if(owned){if($('#editDetail'))$('#editDetail').onclick=()=>{detailsDialog.close();itemForm(item)};if($('#takeDetail'))$('#takeDetail').onclick=e=>endItem(item,'TAKEN',e.currentTarget);if($('#withdrawDetail'))$('#withdrawDetail').onclick=e=>endItem(item,'WITHDRAW',e.currentTarget)}
 if(!detailsDialog.open)detailsDialog.showModal();detailsDialog.scrollTop=0;
 // A reopened listing must revalidate availability before revealing its number.
 if(!owned)track('reuse_item_open',{has_phone:hasPhone(item)?1:0,has_url:link?1:0});
}
async function reveal(item){
 if(!me||revealing.has(item.item_id))return;const session=me,button=$('#revealPhone');
 revealing.add(item.item_id);if(button){button.disabled=true;button.textContent='Opening number…'}
 try{const data=await request('/reuse/items/'+encodeURIComponent(item.item_id)+'/contact');if(!me||me!==session)return;track('reuse_phone_revealed');if(detailsDialog.open&&currentDetail?.item.item_id===item.item_id)showPhone(item,data.contact_phone)}
 catch(e){if(e.status===401){me=null;account();await signIn(()=>reveal(item))}else{failed('phone',e);if(detailsDialog.open&&currentDetail?.item.item_id===item.item_id)contactMessage(e.message)}}
 finally{revealing.delete(item.item_id);if(button?.isConnected){button.disabled=false;button.textContent='View phone number'}}
}
function endItem(item,action,button){run(async()=>{await request('/reuse/items/'+encodeURIComponent(item.item_id),{method:'PATCH',body:{action,revision:item.revision}});track(action==='TAKEN'?'reuse_item_taken':'reuse_item_withdrawn');detailsDialog.close();await mine();message(action==='TAKEN'?'Marked as taken. Thank you for passing it on.':'Your item has been withdrawn.')},button)}
function bindListingHelp(){
 const control=$('.add-item-control'),help=$('#listingLimitHelp'),tip=$('#listingLimitTip');let pinned=false;
 const show=()=>{tip.hidden=false;help.setAttribute('aria-expanded','true')};
 const hide=()=>{pinned=false;tip.hidden=true;help.setAttribute('aria-expanded','false')};
 closeListingHelp=hide;
 control.onpointerenter=e=>{if(e.pointerType==='mouse')show()};
 control.onpointerleave=()=>{if(!pinned&&!control.contains(document.activeElement))hide()};
 control.onfocusin=show;control.onfocusout=e=>{if(!control.contains(e.relatedTarget))hide()};
 help.onclick=()=>{pinned=!pinned;if(pinned)show();else hide()};
 control.onkeydown=e=>{if(e.key==='Escape'){hide();e.preventDefault();e.stopPropagation()}};
}
document.addEventListener('pointerdown',e=>{if(!$('.add-item-control')?.contains(e.target))closeListingHelp()});
async function mine(){closeListingHelp();if(!me)return needLogin(mine);await refreshMe();if(!me){await browse();return needLogin(mine)}view='mine';tabs();const c=me.contributor;
 if(!c||c.status==='REJECTED')return enrolment(c);
 if(c.status==='PENDING'){content.innerHTML=`<div class="panel"><span class="pill pending">ENROLMENT WAITING FOR APPROVAL</span><h2>Thank you, ${esc(c.display_name.split(' ')[0])}.</h2><p>Your request is with us. Once approved, you can list your first free item.</p><p class="muted small">You can still browse items and see contact numbers while you wait.</p><button id="checkStatus" class="quiet">Check status</button></div>`;$('#checkStatus').onclick=()=>run(mine);return}
 if(c.status==='SUSPENDED'){content.innerHTML=`<div class="panel"><h2>Your contributor account is paused</h2><p>${esc(c.decision_note||'Posting is currently unavailable.')}</p></div>`;return}
 const visible=newestFirst(me.items.filter(i=>!['TAKEN','WITHDRAWN'].includes(i.status)&&Date.parse(i.delete_at)>Date.now())),active=visible.filter(i=>['PENDING','LIVE'].includes(i.status)).length;
 const limit=Number(me.listing_limit),limitHelp=`You can list ${limit} ${limit===1?'item':'items'} at a time.${c.trust_level!=='TRUSTED'?' Trusted donors may be granted automatic approval and a higher listing limit.':''}${active>=limit?' Your current limit is reached. Mark an item as taken or withdraw it before adding another.':''}`;
 content.innerHTML=`<div class="toolbar"><div><h2>My items</h2><p class="muted small">${active} of ${limit} active items${c.trust_level==='TRUSTED'?' · Established contributor':''}</p></div><div class="add-item-control"><button id="addItem" type="button" class="quiet" aria-describedby="listingLimitTip" ${active>=limit?'disabled':''}>+ Add</button><button id="listingLimitHelp" type="button" class="quiet listing-help" aria-label="About your listing limit" aria-expanded="false" aria-controls="listingLimitTip" aria-describedby="listingLimitTip"><span aria-hidden="true">ⓘ</span></button><p id="listingLimitTip" class="listing-limit-tip" role="tooltip" hidden>${esc(limitHelp)}</p></div></div>${c.trust_level==='TRUSTED'&&!me.trusted_autopublish?'<details class="review-help"><summary>Items are reviewed before publication</summary><p>You can have up to ten active items. Tap an item to see its status and manage it.</p></details>':''}<div class="item-list">${visible.map(i=>itemRow(i,true)).join('')||'<div class="empty"><h3>Ready for a second life?</h3><p>No items to manage. Use + Add to list something.</p></div>'}</div>`;
 bindListingHelp();$('#addItem').onclick=()=>{closeListingHelp();itemForm()};for(const row of content.querySelectorAll('.item-row'))row.onclick=()=>{closeListingHelp();openDetails(visible.find(i=>i.item_id===row.dataset.itemId),true)};
}
async function give(entry_point='give_button'){track('reuse_give_click',{entry_point});await needLogin(async()=>{await refreshMe();if(me?.contributor?.status!=='APPROVED'){await mine();return}const active=me.items.filter(i=>['LIVE','PENDING'].includes(i.status)&&Date.parse(i.delete_at)>Date.now()).length;if(active>=me.listing_limit){message('You have reached your active item limit. Mark an item as taken or withdraw it before adding another.');return}itemForm()})}
function enrolment(old){track('reuse_enrolment_start');const name=old?.display_name||me.user.display_name,chosen=old?.locality_id||locality||preferredLocality;
 content.innerHTML=`<section class="panel"><span class="eyebrow">JOIN THE REUSE COMMUNITY</span><h2>A few details. A useful difference.</h2><p class="muted">Tell us a little about you before your first contribution.</p>${old?.decision_note?`<p class="notice">${esc(old.decision_note)}</p>`:''}<form id="enrolForm"><label>Your name<input name="display_name" autocomplete="name" value="${esc(name)}" maxlength="100" required></label><label>Google account email<input value="${esc(me.user.email||'')}" type="email" readonly><span class="field-hint">Already supplied by Google.</span></label><div class="field-row"><label>Home locality<select name="locality_id" required>${choices(chosen)}</select></label><label>Contact number<input name="contact_phone" type="tel" autocomplete="tel" value="${esc(old?.contact_phone||'')}" placeholder="9912 3456 or +356 9912 3456" maxlength="32" required></label></div><label class="reflection">Why does giving something a second life matter to you?<textarea id="why" name="why_reuse" maxlength="240" rows="3" required placeholder="A few words in your own way are enough.">${esc(old?.why_reuse||'')}</textarea><span id="whyCount" class="counter">0 / 240</span><span class="field-hint">Your answer stays between you and the administrator.</span></label><p class="muted small">Your number is used for items you choose to list by phone. Those numbers are shown only to signed-in users. Your first name appears with the items you list. Your email and reflection stay private.</p><div id="enrolError" class="notice" hidden role="alert"></div><button>Request to join</button></form></section>`;
 markRequiredFields($('#enrolForm')); const enrolPhone=$('#enrolForm [name=contact_phone]');enrolPhone.oninput=()=>{const digits=enrolPhone.value.replace(/[\s().-]/g,'');enrolPhone.setCustomValidity(digits&&!/^(?:\+?356)?[0-9]{8}$/.test(digits)?'Enter 8 digits, optionally starting with 356 or +356.':'')};enrolPhone.oninput();const count=()=>$('#whyCount').textContent=$('#why').value.length+' / 240';$('#why').oninput=count;count();$('#enrolForm').onsubmit=async e=>{e.preventDefault();if(loading)return;loading=true;e.submitter.disabled=true;try{const b=Object.fromEntries(new FormData(e.target));track('reuse_enrolment_submit');const result=await request('/reuse/enrolment',{method:'POST',body:b});if(!result.already_submitted)track('reuse_enrolment_success');await mine()}catch(err){failed('enrolment',err);$('#enrolError').textContent=err.message;$('#enrolError').hidden=false}finally{loading=false;if(e.submitter?.isConnected)e.submitter.disabled=false}};
}
const iconSearchAliases={'🚲':'bike cycle cycling','👟':'trainers sneakers footwear','📺':'tv','🛋️':'couch settee','💻':'notebook computer pc','🖥️':'computer pc monitor','🪑':'seat stool seating','🗄️':'cupboard drawers storage','🛏️':'mattress','📦':'carton storage'};
function bindEmojiPicker(saved,getContext,expiresAt=Infinity){
 // Keep all saved icons until the user deliberately replaces or clears them.
 let selected=splitEmojis(saved).slice(0,3),editing=!selected.length,aiBusy=false,selectionVersion=0;
 const getAIContext=()=>({...getContext(),max_icons:1});
 const form=$('#itemForm'),hint=$('#emojiHint');let cooldownTimer,syncVersion=0;
 const user=me?.user?.user_id||me?.user?.email||'';
 const syncAIButton=async()=>{
  if(!form.isConnected)return;
  const version=++syncVersion,button=$('#quickIcons'),remaining=iconState.remaining();
  button.hidden=Date.now()>=expiresAt;button.disabled=true;
  $('#aiCooldown').textContent=remaining>0&&!button.hidden?'Try again in '+Math.ceil(remaining/1000)+'s':'';
  clearTimeout(cooldownTimer);
  if(!button.hidden)cooldownTimer=setTimeout(syncAIButton,Math.min(remaining>0?1000:2147483647,Math.max(1,expiresAt-Date.now())));
  if(button.hidden||remaining>0||aiBusy||!$('#listingTitle').value.trim()||!$('#listingTitle').validity.valid)return;
  const key=await iconState.key(user,getAIContext());
  if(version===syncVersion&&form.isConnected)button.disabled=!!iconState.get(key)||aiBusy||iconState.remaining()>0||Date.now()>=expiresAt;
 };
 itemDialog.addEventListener('close',()=>{clearTimeout(cooldownTimer);syncVersion++},{once:true});
 const defaultHint=()=>'';
 const changed=()=>{selectionVersion++;update()};
 const collapse=()=>{editing=false;$('#emojiChoices').open=false;update();$('#editIcon').focus()};
 const update=()=>{
  $('#itemEmojis').value=selected.join(''); if(selected.length){$('.emoji-picker').classList.remove('field-invalid'); const error=$('#iconRequiredError'); if(error)error.hidden=true;}
  const symbol=selected[0]||'📦',name=EMOJI_PALETTE.find(e=>e.symbol===symbol)?.name||'item icon';
  $('#selectedEmojis').innerHTML='<span>'+esc(symbol)+'</span>';$('#selectedEmojis').hidden=!selected.length;
  $('.emoji-picker').classList.toggle('icon-collapsed',!editing&&!!selected.length);$('#iconSummary').hidden=editing||!selected.length;$('#iconEditor').hidden=!editing;$('#editIcon').setAttribute('aria-expanded',String(editing));$('#keepIcon').hidden=!selected.length;
  $('#selectedEmojis').setAttribute('aria-label',selected.length?'Selected icon: '+name:'Standard box icon');
  syncAIButton();$('#quickIcons').textContent=aiBusy?'Finding…':'Auto Find';$('#quickIcons').setAttribute('aria-busy',String(aiBusy));$('#clearIcons').hidden=!selected.length;
  hint.textContent=aiBusy?'Choosing an icon…':defaultHint();render();
 };
 const selectIcon=symbol=>{selected=[symbol];selectionVersion++;$('#emojiSearch').value='';collapse()};
 const render=()=>{
  const input=$('#emojiSearch').value,custom=emojiCandidates(input),search=input.trim().toLowerCase(),groups=new Map();
  for(const e of EMOJI_PALETTE.filter(e=>(e.name+' '+e.group+' '+(e.keywords||'')+' '+(iconSearchAliases[e.symbol]||'')).toLowerCase().includes(search))){if(!groups.has(e.group))groups.set(e.group,[]);groups.get(e.group).push(e)}
  const customChoices=custom.length?`<div class="custom-emoji-options" role="group" aria-label="Your emoji choices">${custom.map(symbol=>`<button type="button" data-pick-icon="${esc(symbol)}" aria-label="Use ${esc(symbol)} as title icon"><span class="custom-emoji-symbol" aria-hidden="true">${esc(symbol)}</span><span>Use this emoji</span></button>`).join('')}</div>`:'';
  const catalogue=[...groups].map(([name,icons])=>`<div class="emoji-group"><h4>${esc(name)}</h4><div>${icons.map(e=>`<button type="button" data-pick-icon="${esc(e.symbol)}" title="${esc(e.name)}" aria-label="${esc(e.name)}" aria-pressed="${selected[0]===e.symbol}">${e.symbol}</button>`).join('')}</div></div>`).join('');
  $('#emojiSearchStatus').textContent=custom.length?(custom.length===1?'Emoji found. Select it below.':'Emojis found. Choose one below.'):'';
  $('#emojiPalette').innerHTML=customChoices+catalogue||'<p class="small muted">No matching icons. Try another word or paste an emoji.</p>';
  for(const button of $('#emojiPalette').querySelectorAll('[data-pick-icon]'))button.onclick=()=>selectIcon(button.dataset.pickIcon);
 };
 $('#emojiSearch').oninput=render;
 $('#emojiSearch').onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();const icons=emojiCandidates(e.currentTarget.value);if(icons.length===1)selectIcon(icons[0])}};
 $('#clearIcons').onclick=()=>{selected=[];editing=true;changed()};
 $('#editIcon').onclick=()=>{editing=true;update();$('#manualIcons').focus()};
 $('#keepIcon').onclick=()=>{selectionVersion++;collapse()};
 form.addEventListener('input',syncAIButton);
 $('#manualIcons').onclick=()=>{const choices=$('#emojiChoices');choices.open=!choices.open;if(choices.open)$('#emojiSearch').focus()};
 $('#emojiChoices').addEventListener('toggle',()=>$('#manualIcons').setAttribute('aria-expanded',String($('#emojiChoices').open)));
 $('#quickIcons').onclick=async()=>{
  if(!editing||aiBusy||!$('#listingTitle').value.trim()||!$('#listingTitle').validity.valid||iconState.remaining()>0||Date.now()>=expiresAt)return;
  const context=getAIContext(),snapshot=JSON.stringify(context),revision=selectionVersion;aiBusy=true;update();let resultMessage='';
  try{
   const key=await iconState.key(user,context);
   if(!form.isConnected||!itemDialog.open)return;
   const previous=iconState.get(key);
   if(previous)return;
   if(Date.now()>=expiresAt||!iconState.press()){syncAIButton();return}
   // Record the attempt before sending: repeated unchanged input never retries,
   // including after a failure. Only hashes and icon choices go to session storage.
   iconState.remember(key);
   const result=await request('/reuse/icons/suggest',{method:'POST',body:context});
   if(!Array.isArray(result.icons)||result.icons.length>1||result.icons.some(v=>!EMOJI_PALETTE.some(e=>e.symbol===v)))throw Error('AI returned an unavailable icon. Please choose an icon yourself.');
   iconState.remember(key,[...new Set(result.icons)]);
   if(!form.isConnected||!itemDialog.open)return;
   if(Date.now()>=expiresAt||selectionVersion!==revision||JSON.stringify(getAIContext())!==snapshot){resultMessage='Your choices or item details changed. The AI suggestion was not applied.';return}
   if(result.icons.length){selected=[...new Set(result.icons)];selectionVersion++;collapse()}
   else resultMessage=selected.length?'No suitable icon found. Your current icon was kept.':'No suitable icon found. You can select one manually.';
  }catch(e){if(form.isConnected&&itemDialog.open){failed('icons_ai',e);resultMessage=e.message}}
  finally{aiBusy=false;if(form.isConnected&&itemDialog.open){update();hint.textContent=resultMessage||defaultHint()}}
 };update();
}
function attributeDetails(item){const entries=attributeSummary(item);return entries.length?'<dl class="item-attributes">'+entries.map(a=>`<div><dt>${esc(a.label)}</dt><dd>${esc(a.values.join(', '))}</dd></div>`).join('')+'</dl>':''}
function attributeFields(old){
 const fields=[...ATTRIBUTES.filter(a=>!a.multiple),...ATTRIBUTES.filter(a=>a.multiple)];
 return `<details class="optional-attributes" open><summary>Item details <span class="muted small">optional</span><span class="attribute-overview"></span></summary><div class="attribute-fields">${fields.map(a=>`<label class="attribute-field attribute-single" data-attribute="${a.key}"><span>${esc(a.label)}</span><select aria-label="${esc(a.label)}"><option value="">Not specified</option>${a.options.map(([value,label])=>`<option value="${value}">${esc(value==='heavy_needs_two_people'?'Heavy / 2 people':label)}</option>`).join('')}</select></label>`).join('')}</div><div class="purchase-fields"><label for="originalPrice">Original purchase price (€)</label><label for="purchaseYear">Bought in</label><input id="originalPrice" aria-describedby="originalPriceHint" name="original_price_eur" type="number" inputmode="decimal" min="0" max="1000000" step="0.01" value="${old?.original_price_cents==null?'':(old.original_price_cents/100).toFixed(2)}" placeholder="e.g. 200"><input id="purchaseYear" aria-describedby="purchaseYearHint" name="purchase_year" type="number" inputmode="numeric" min="1900" max="${maltaYear()}" step="1" value="${esc(old?.purchase_year??'')}" placeholder="e.g. ${maltaYear()-2}"><span id="originalPriceHint" class="field-hint">Optional · this item is still FREE.</span><span id="purchaseYearHint" class="field-hint">Optional</span></div></details>`;
}
function bindAttributes(old){
 const selected=decodeAttributes(old||{});
 const overview=()=>{$('.attribute-overview').textContent=attributeSummary(selected).flatMap(a=>a.values).join(' · ')||'No details selected'};
 for(const a of ATTRIBUTES){
  const field=itemDialog.querySelector(`[data-attribute="${a.key}"]`);
  const select=field.querySelector('select');
  const savedValues=a.multiple?[...selected[a.key]]:[];
  // Keep older multi-value listings intact until the user chooses a replacement.
  if(savedValues.length>1){
   const label=a.options.filter(o=>savedValues.includes(o[0])).map(o=>o[1]).join(', ');
   select.add(new Option(label,'__existing__'),1);
   select.value='__existing__';
  }else select.value=(a.multiple?savedValues[0]:selected[a.key])||'';
  select.oninput=()=>{
   selected[a.key]=a.multiple
    ?select.value==='__existing__'?[...savedValues]:select.value?[select.value]:[]
    :select.value||null;
   overview();
  };
 }
 overview();
 return ()=>Object.fromEntries(ATTRIBUTES.map(a=>[a.key,a.multiple?a.options.filter(o=>selected[a.key].includes(o[0])).map(o=>o[0]):selected[a.key]]));
}
function itemForm(old){
 track('reuse_item_form_open',{operation:old?'edit':'create'});
 const c=me.contributor,id=old?.item_id||crypto.randomUUID();
 itemDialog.innerHTML=`<span class="eyebrow">A NEW SECOND LIFE</span><h2 id="itemTitle">${old?'Edit your item':'Donate an item'}</h2>${!me.trusted_autopublish?'<p class="muted small">Trusted donors may be granted automatic approval for future items.</p>':''}<form id="itemForm"><label>Title<span class="title-entry"><span id="selectedEmojis" class="item-symbols" data-count="1" role="img" hidden></span><input id="listingTitle" name="title" required aria-describedby="titleCount" placeholder="e.g. Small wooden bookcase" value="${esc(old?itemTitle(old):'')}"></span><span id="titleCount" class="counter"></span></label><fieldset class="emoji-picker"><legend>Title icon <span class="required-mark">required</span></legend><div id="iconSummary" class="icon-summary" hidden><button type="button" id="editIcon" class="quiet" aria-controls="iconEditor" aria-expanded="false">Edit Icon</button></div><p id="iconRequiredError" class="required-error" role="alert" hidden>Please choose an icon using Auto Find or Manual Select.</p><div id="iconEditor"><div class="icon-controls"><div class="emoji-tools"><button type="button" id="manualIcons" class="quiet" aria-controls="emojiChoices" aria-expanded="false">Manual Select</button><button type="button" id="quickIcons" class="quiet" disabled>Auto Find</button></div></div><p id="aiCooldown" class="field-hint" role="status"></p><p id="emojiHint" class="field-hint" role="status"></p><div class="icon-edit-actions"><button type="button" id="clearIcons" class="quiet" aria-label="Clear selected icon" hidden>Clear icon</button><button type="button" id="keepIcon" class="quiet" hidden>Keep current</button></div><details id="emojiChoices"><summary>Search icons</summary><input id="emojiSearch" type="search" maxlength="512" placeholder="Search icons or paste an emoji" aria-label="Search icons or paste an emoji" aria-describedby="emojiSearchStatus"><p id="emojiSearchStatus" class="field-hint" role="status" aria-live="polite"></p><div id="emojiPalette" class="emoji-palette"></div></details></div><input type="hidden" id="itemEmojis" name="item_emojis"></fieldset><label>Description<textarea id="description" name="description" maxlength="500" rows="3" required placeholder="Condition, collection details and anything useful to know.">${esc(old?.description||'')}</textarea><span id="descriptionCount" class="counter"></span></label>${attributeFields(old)}<label>Collection locality<select name="locality_id" required>${choices(old?.locality_id||c.locality_id)}</select></label><label id="phoneField">Phone number<input id="phone" name="contact_phone" type="tel" inputmode="tel" autocomplete="tel" maxlength="32" value="${esc(old?old.contact_phone||'':c.contact_phone||'')}" placeholder="9912 3456 or +356 9912 3456"><span class="field-hint">8 digits, optionally starting with 356 or +356. Visible only after Google sign-in.</span></label><label class="check"><input id="free" type="checkbox" required><span>This item is completely free. No payment or purchase is required.</span></label><label>Show Until<input id="showUntil" name="show_until" type="date" required min="${showUntilLimits().min}" max="${showUntilLimits().max}" value="${esc(old?showUntilFromExpiry(old.delete_at):showUntilLimits().max)}"><span class="field-hint">Choose up to 30 days from today. Visible through this date (Malta time).</span></label>${old?`<p class="muted small">${me.trusted_autopublish?'Your edits publish automatically.':'Edits are reviewed again.'}</p>`:''}<div id="itemError" class="notice" role="alert" hidden></div><div class="form-actions"><button>${old?'Save changes':'Donate Item'}</button><button type="button" id="cancelItem" class="quiet">Cancel</button></div><p class="reuse-centres-help"><span>You could also take your item to a REUSE Centre</span><a href="https://www.ecohive.com.mt/en/reuse-centres#gsc.tab=0" target="_blank" rel="noopener noreferrer">Eco Hive REUSE Centre ↗</a></p></form>`;
 const dateField=$('#showUntil');const syncDateLimits=()=>{const {min,max}=showUntilLimits();dateField.min=min;dateField.max=max};dateField.addEventListener('focus',syncDateLimits);
 const collectAttributes=bindAttributes(old);
 const validateContacts=()=>{const phone=$('#phone'),digits=phone.value.replace(/[\s().-]/g,'');phone.required=true;phone.setCustomValidity(digits&&!/^(?:\+?356)?[0-9]{8}$/.test(digits)?'Enter 8 digits, optionally starting with 356 or +356.':'')};$('#phone').oninput=validateContacts;validateContacts();const count=()=>{$('#descriptionCount').textContent=$('#description').value.length+' / 500';const title=$('#listingTitle'),length=titleLength(title.value);$('#titleCount').textContent=length+' / 40';$('#titleCount').classList.toggle('over-limit',length>40);title.setCustomValidity(length>40?'Use up to 40 visible characters.':title.value.includes('\0')?'Remove the invalid character.':'')};$('#description').oninput=count;count();bindEmojiPicker(old?.item_emojis||'',()=>({title:$('#listingTitle').value.trim(),description:$('#description').value.trim(),...collectAttributes()}),old?(submittedTime(old)===null?0:submittedTime(old)+30*60000):Infinity);$('#listingTitle').oninput=count;$('#cancelItem').onclick=()=>itemDialog.close();itemDialog.showModal();$('#listingTitle').focus();
 markRequiredFields($('#itemForm')); $('#itemForm').onsubmit=async e=>{e.preventDefault();if(!$('#itemEmojis').value.trim()){$('.emoji-picker').classList.add('field-invalid');$('#iconRequiredError').hidden=false;$('#manualIcons').focus();return}if(loading)return;loading=true;e.submitter.disabled=true;try{const b={...Object.fromEntries(new FormData(e.target)),...collectAttributes(),free_only:$('#free').checked,...(old?{revision:old.revision}:{item_id:id})};b.original_price_cents=priceToCents(b.original_price_eur);delete b.original_price_eur;if(old)delete b.external_url;b.purchase_year=b.purchase_year.trim()?Number(b.purchase_year):null;track('reuse_item_submit',{operation:old?'edit':'create',...contactStats(b)});const r=await request('/reuse/items'+(old?'/'+old.item_id:''),{method:old?'PATCH':'POST',body:b});if(!r.replayed)track(old?'reuse_item_edit_saved':'reuse_item_submitted',{...contactStats(b),listing_state:r.item.status==='LIVE'?'live':'pending'});itemDialog.close();await mine();message(r.publication_pending?'Your item is saved. Its public listing update is pending and will retry automatically.':'')}catch(err){failed(old?'edit':'create',err);$('#itemError').textContent=err.message;$('#itemError').hidden=false}finally{loading=false;if(e.submitter?.isConnected)e.submitter.disabled=false}};
}
loginDialog.addEventListener('cancel',()=>{track('reuse_signin_cancel');afterLogin=null});
$('#signin').onclick=()=>signIn(()=>view==='mine'?mine():browse());$('#signout').onclick=()=>run(async()=>{detailsDialog.close();itemDialog.close();await request('/auth/public/logout',{method:'POST',body:{}});try{localStorage.setItem('bag-day-account-refresh',String(Date.now()))}catch{}track('reuse_signout');me=null;account();message('');await browse()});$('#closeSignin').onclick=()=>{track('reuse_signin_cancel');afterLogin=null;loginDialog.close()};$('#mineTab').onclick=()=>{track('reuse_my_items_open');run(mine)};$('#browseTab').onclick=()=>run(browse);
async function start(){try{
 const [ls]=await Promise.all([request('/public/reuse/localities'),refreshMe()]);
 localities=ls.items.sort((a,b)=>a.name.localeCompare(b.name,'en'));
 let saved='';try{saved=localStorage.getItem('bag-day-locality-v1')||''}catch{}
 preferredLocality=matchLocality(saved,localities,window.WASTE_DATA?.localities||[])?.locality_id||localities.find(l=>l.locality_id===me?.contributor?.locality_id)?.locality_id||'';
 locality=preferredLocality;allLocalities=true;gpsLocality='';useGpsLocality=true;page=0;locationHint='Finding your GPS locality…';renderSponsors();
 const initialBrowse=browse();defaultToGps().catch(e=>message(e.message));await initialBrowse;
 if(location.hash==='#mine'||location.hash==='#join')await needLogin(mine);
 }catch(e){content.innerHTML='<div class="empty"><h3>REUSE is taking a moment.</h3><p>We couldn’t connect. Please try again shortly.</p><button id="retry">Try again</button></div>';$('#retry').onclick=start;message(e.message)}}
const sponsorDock=$('#sponsorDock'),sponsorPanel=$('#sponsorPanel');
function sizeDock(){sponsorDock.hidden=sponsorPanel.hidden;document.documentElement.style.setProperty('--sponsor-dock-height',sponsorDock.hidden?'0px':sponsorDock.getBoundingClientRect().height+'px')}
new MutationObserver(sizeDock).observe(sponsorPanel,{attributes:true,attributeFilter:['hidden'],childList:true});
if(window.ResizeObserver)new ResizeObserver(sizeDock).observe(sponsorDock);
window.addEventListener('bag-day-sponsors-ready',sizeDock);window.addEventListener('resize',sizeDock);
const viewport=window.visualViewport;
function fitViewport(){const root=document.documentElement,layout=window.BAG_DAY_VIEWPORT?.layout()||{height:window.innerHeight,width:window.innerWidth,top:0,left:0};root.classList.toggle('short-viewport',layout.height<=450);root.style.setProperty('--usable-height',layout.height+'px');root.style.setProperty('--usable-width',layout.width+'px');root.style.setProperty('--viewport-top',layout.top+'px');root.style.setProperty('--viewport-left',layout.left+'px');sizeDock()}
window.addEventListener('resize',fitViewport);if(viewport){viewport.addEventListener('resize',fitViewport);viewport.addEventListener('scroll',fitViewport)}fitViewport();
function refreshVisibleState(){renderSponsors();refreshItemAges();if(!document.hidden&&view==='browse'&&$('#feed')&&!detailsDialog.open&&!itemDialog.open&&!loginDialog.open&&!window.BAG_DAY_VIEWPORT?.gesturesBlocked()&&!document.activeElement?.matches('input,textarea,select'))run(()=>feed({quiet:true}))}window.addEventListener('pageshow',refreshVisibleState);document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshVisibleState()});setInterval(refreshVisibleState,60000);
itemDialog.addEventListener('cancel',e=>e.preventDefault());
for(const dialog of [detailsDialog,loginDialog])dialog.addEventListener('click',e=>{if(e.target!==dialog)return;const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close()});
start();

if('serviceWorker'in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register('../service-worker.js',{updateViaCache:'none'}).catch(()=>{}));

function markRequiredFields(form){
 for(const input of form.querySelectorAll('input[required],select[required],textarea[required]')){
  const label=input.closest('label'); if(label&&!label.querySelector('.required-mark')){
   const mark=document.createElement('span');mark.className='required-mark';mark.textContent=' required';
   const text=[...label.childNodes].find(n=>n.nodeType===Node.TEXT_NODE&&n.textContent.trim());
   if(text)text.after(mark);else label.append(mark);
  }
  input.addEventListener('invalid',()=>input.classList.add('field-invalid'));
  for(const event of ['input','change'])input.addEventListener(event,()=>{if(input.validity.valid)input.classList.remove('field-invalid')});
 }
}

window.addEventListener('pageshow',()=>refreshMe().catch(e=>message(e.message)));
window.addEventListener('storage',e=>{if(e.key==='bag-day-account-refresh')refreshMe().then(()=>{if(!me&&view==='mine')return browse()}).catch(e=>message(e.message))});
