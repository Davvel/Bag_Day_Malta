import {daysUntilDeletion,maltaDate} from './show-until.mjs?v=1.1.456';
import {REUSE_CONFIG} from './config.mjs?v=1.1.252';
import {compressListingPhoto} from './listing-photo.mjs?v=1.1.427';
import {TITLE_MIN,TITLE_MAX,titleLength,titleSlice} from './title-text.mjs?v=1.1.462';
import {ATTRIBUTES,decodeAttributes,attributeSummary} from './item-attributes.mjs?v=1.1.252';
import {splitEmojis} from './emoji-palette.mjs?v=1.1.252';
import {request,esc} from './client.mjs?v=1.1.503';
import {sellerSharing} from './seller-sharing.mjs?v=1.1.538';
import {sellerProfile} from './seller-profile.mjs?v=1.1.535';
import {loadPublicFeed} from './public-feed.mjs?v=1.1.487';
import {CATEGORIES, CONDITIONS, SORT_OPTIONS, listingCondition} from './listing-preference-options.mjs?v=1.1.494';
import {bindListingSuggestion} from './listing-suggestion.mjs?v=1.1.499';
import {createPreferences, defaults, hasFilters} from './preferences.mjs?v=1.1.540';
import {localityDistances, selectPreferredItems} from './preferred-items.mjs?v=1.1.494';
import {localityCentres} from '../noticeboard/locality-centres.mjs?v=1.1.252';
import {listingPhoneField} from './listing-phone.mjs?v=1.1.462';
import {listingEmojiPicker} from './listing-emoji-picker.mjs?v=1.1.485';
import {listingEmojiMatches,listingTitleIcon} from './item-dictionary.mjs?v=1.1.485';
import {titleIcons} from './title-icons.mjs?v=1.1.252';
import {detectLocality,matchLocality} from './location.mjs?v=1.1.252';
import {createNextStepHint} from './next-step-hint.mjs?v=1.1.486';
const $=s=>document.querySelector(s),content=$('#content'),loginDialog=$('#signinDialog'),itemDialog=$('#itemDialog'),detailsDialog=$('#detailsDialog');
const browseRibbon=$('#browseRibbon'),browseRibbonToggle=$('#browseRibbonToggle');
const browseControlsPanel=$('#browseControlsPanel');
let localities=[],me=null,locality='',preferredLocality='',allLocalities=true,gpsLocality='',useGpsLocality=true,page=0,loading=false,afterLogin=null,feedRequest=0,locationHint='';
let sponsorKey='';
const savedFilterSwitchKey='bagday.giveOrSell.bypassFilters.v1';
function readFilterBypass(fallback=false){
 try{return localStorage.getItem(savedFilterSwitchKey)==='true'}catch{return fallback}
}
let bypassFilters=readFilterBypass(), catalogueReady=false, homeListingLocality='';
function setFilterBypass(bypass){
 bypassFilters=bypass;
 try{localStorage.setItem(savedFilterSwitchKey,String(bypass))}catch{}
}
const preferencesDialog=$('#preferencesDialog'),filteredItemsDialog=$('#filteredItemsDialog');
const preferences=createPreferences(preferencesDialog,()=>{setFilterBypass(false);reloadFeed()}, {
 value:()=>sellerInput,apply:applySeller,clear:clearSeller,
 find:async value=>Boolean((await request('/public/reuse/seller-items?limit=1',{
  method:'POST',body:{value,link:false}
 })).seller)
},()=>{
 void setBrowseRibbonFolded(true);
 browseRibbonToggle.focus({preventScroll:true});
});
const preferenceText=preferences.copy;
let lastFeedRenderKey='', offeredRecoveryFor='';
const endedListings=new Set();
let onlyMine=false,titleQuery='';
const openedSeller=new URLSearchParams(location.search).get('seller');
let sellerInput=openedSeller===null?'':'Seller link';
let sellerSelection=openedSeller===null?null:{value:/^[a-z][a-z0-9_-]{1,39}$/i.test(openedSeller)?openedSeller:'!',link:true};
let sellerLookup=null,sellerName='',clearOnVisible=false;
if(openedSeller!==null)removeSellerFromAddress();
let accountRequest=0;
const sharing=sellerSharing({dialog:$('#sellerShareDialog'),previewDialog:$('#sellerSharePreview'),request,notice:listingNotice,
 signIn:()=>signIn(null,'Sign in to share your items.')});
const profile=sellerProfile({dialog:$('#sellerProfileDialog'),aliasDialog:$('#sellerAliasDialog'),request,getMe:()=>me,getCopy:()=>preferences,refresh:refreshMe,signOut:signOutAccount,sharing});
let disposeItemForm=()=>{};
const MAX_ASKING_PRICE=9999;
const LISTING_TITLE_EXAMPLES=[
 'Brand new bicycle for 13+',
 'Damaged Iphone 13',
 'Antique Lamp from 1902',
 'Used plastic Cat Basket',
 'Free Glass flower Vase about 30cm tall'
];
const euroPrice=new Intl.NumberFormat('en-MT',{style:'currency',currency:'EUR',maximumFractionDigits:0,minimumFractionDigits:0});
const itemTitle=item=>item.title||titleSlice(String(item.description||''))||'Free item';
const hasPhone=item=>!!(item.has_phone??(item.contact_mode==='PHONE'));
const publicURL=value=>{try{const u=new URL(value);return ['https:','http:'].includes(u.protocol)?u.href:null}catch{return null}};
const track=(name,params={})=>window.BAG_DAY_ANALYTICS?.event(name,params);
const contactStats=item=>({has_phone:item.contact_phone?1:0,has_url:item.external_url?1:0,contact_type:item.contact_phone?(item.external_url?'both':'phone'):'url'});
const failed=(operation,e)=>track('reuse_action_error',{operation,status_code:Number(e.status)||0});
const choices=(selected='')=>localities.map(l=>`<option value="${esc(l.locality_id)}" ${l.locality_id===selected?'selected':''}>${esc(l.name)}</option>`).join('');
function message(s){$('#message').textContent=s;$('#message').hidden=!s;const detail=detailsDialog.querySelector('#detailError');if(detailsDialog.open&&detail){detail.textContent=s;detail.hidden=!s}}
function listingNotice(title,text,restoreFocus,action){
 const dialog=$('#listingNotice');
 $('#listingNoticeTitle').textContent=title;
 $('#listingNoticeText').textContent=text;
 const dismiss=()=>{dialog.close();restoreFocus?.()};
 dialog.querySelector('.bag-close').onclick=dismiss;
 const dismissButton=$('#listingNoticeDismiss'),actionButton=$('#listingNoticeAction');
 dismissButton.textContent=action?'Keep editing':'OK';
 dismissButton.onclick=dismiss;
 actionButton.hidden=!action;
 actionButton.textContent=action?.label||'';
 actionButton.onclick=action?()=>{dismiss();action.run()}:null;
 dialog.oncancel=event=>{event.preventDefault();dismiss()};
 if(!dialog.open)dialog.showModal();
}
function listingLimitNotice(restoreFocus){
 listingNotice('Listing limit reached',`You can have up to ${me.listing_limit} active listings. End one before adding another.`,restoreFocus);
}
function account(){
 const signed=!!me;$('#signin').hidden=signed;$('#myProfile').hidden=!signed;
 if(signed)$('#myProfile').textContent=preferences.copy.myProfile||'My profile';
 sharing.setOwner(me?.user.user_id||null,me?.seller_profile?.alias,[me?.contributor?.display_name,me?.user?.display_name]);
 profile.refresh();
 if(!signed&&onlyMine){
  onlyMine=false;
  if($('#onlyMyItems'))$('#onlyMyItems').checked=false;
  renderAccountStatus();
  reloadFeed();
 }
}
async function run(fn,button){if(loading)return;loading=true;if(button)button.disabled=true;try{await fn()}catch(e){if(e.status===401){me=null;account()}message(e.message)}finally{loading=false;if(button?.isConnected)button.disabled=false}}
async function refreshMe(){
 const started=++accountRequest;
 let current;
 try{current=await request('/reuse/me')}catch(error){
  if(started!==accountRequest)return;
  if(error.status!==401&&error.code!=='R17')throw error;
 }
 if(started!==accountRequest)return;
 me=current||null;
 account();
}
async function signIn(next,reason='Use your Google account to continue.'){setResultsInfo(false);setSortMenu(false);track('reuse_signin_open');afterLogin=next;$('#signinReason').textContent=reason;$('#signinError').hidden=true;$('#googleButton').replaceChildren();loginDialog.showModal();
 try{
  const config=await request('/auth/public/config');
  if(!window.google?.accounts){await new Promise((resolve,reject)=>{const old=$('#gsi-script');if(old)old.remove();const s=document.createElement('script');s.id='gsi-script';s.src='https://accounts.google.com/gsi/client';s.async=true;s.onload=resolve;s.onerror=()=>reject(Error('Google sign-in could not load. Please try again.'));document.head.append(s)})}
  google.accounts.id.initialize({client_id:config.google_client_id,nonce:config.nonce,callback:async r=>{
   try{await request('/auth/public/google',{method:'POST',body:{credential:r.credential}});await refreshMe();try{localStorage.setItem('bag-day-account-refresh',String(Date.now()))}catch{}track('reuse_signin_success');loginDialog.close();const next=afterLogin;afterLogin=null;message('');if(next)await next()}catch(e){failed('signin',e);$('#signinError').textContent=e.message;$('#signinError').hidden=false}
  }});
  google.accounts.id.renderButton($('#googleButton'),{theme:'outline',size:'large',width:Math.min(320,window.innerWidth-96)});
 }catch(e){failed('signin',e);$('#signinError').textContent=e.message;$('#signinError').hidden=false}
}
async function needLogin(next,reason){if(!me)return signIn(next,reason);return next()}
function showLocationHint(){const hint=$('#locationHint');if(hint){hint.textContent=locationHint;hint.hidden=allLocalities||!locationHint}}
function syncLocalityControls(){
 const checkbox=$('#allLocalities');
 checkbox.checked=allLocalities;
 checkbox.closest('label').hidden=!allLocalities;
 $('#localityChoice').hidden=allLocalities;
 showLocationHint();
}
function setAllLocalities(enabled){
 track('reuse_filter_changed',{search_scope:enabled?'all':'locality'});
 allLocalities=enabled;
 if(!allLocalities){
  locality ||= gpsLocality||preferredLocality;
  $('#browseLocality').value=locality;
  if(!locality&&useGpsLocality){useGpsLocality=false;void defaultToGps()}
 }
 syncLocalityControls();
 $(enabled?'#allLocalities':'#browseLocality').focus({preventScroll:true});
 reloadFeed();
}

function focusBrowsePreferences(){
 (browseRibbon.inert?browseRibbonToggle:$('#openPreferences'))?.focus({preventScroll:true});
}
const ribbonHintInterval=20_000;
const ribbonReducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
let ribbonHintTimer,ribbonEntryHintPending=true;
let ribbonPointer=null,swipedRibbon=false;
function scheduleRibbonHint(){
 clearTimeout(ribbonHintTimer);
 if(!browseRibbon.inert||browseRibbonToggle.closest('[hidden]')||document.hidden||ribbonReducedMotion.matches)return;
 if(ribbonEntryHintPending&&!document.querySelector('dialog[open]')){
  ribbonEntryHintPending=false;
  browseControlsPanel.classList.add('ribbon-peeking');
 }
 ribbonHintTimer=setTimeout(()=>{
  scheduleRibbonHint();
  if(!ribbonPointer&&!document.querySelector('dialog[open], :active')){
   browseControlsPanel.classList.add('ribbon-peeking');
  }
 },ribbonHintInterval);
}
function stopRibbonHint(){browseControlsPanel.classList.remove('ribbon-peeking')}
document.addEventListener('close',()=>{
 if(ribbonEntryHintPending)scheduleRibbonHint();
},true);
document.addEventListener('visibilitychange',()=>{
 if(document.hidden)stopRibbonHint();
 scheduleRibbonHint();
});
ribbonReducedMotion.addEventListener('change',()=>{
 if(ribbonReducedMotion.matches)stopRibbonHint();
 scheduleRibbonHint();
});
window.addEventListener('pageshow',event=>{
 if(!event.persisted)return;
 ribbonEntryHintPending=true;
 stopRibbonHint();
 if(browseRibbon.inert)scheduleRibbonHint();
 else void setBrowseRibbonFolded(true);
});
browseControlsPanel.addEventListener('animationend',event=>{
 if(event.animationName==='browse-ribbon-peek')stopRibbonHint();
});
async function setBrowseRibbonFolded(folded){
 if(folded===browseRibbon.inert)return;
 clearTimeout(ribbonHintTimer);
 stopRibbonHint();
 if(folded){
  setSortMenu(false);
  setResultsInfo(false);
  setSavedFiltersPrompt(false);
 }
 browseRibbon.inert=folded;
 browseRibbonToggle.setAttribute('aria-expanded',String(!folded));
 browseRibbon.setAttribute('data-sliding','');
 browseRibbon.toggleAttribute('data-folded',folded);
 const transitions=browseRibbon.getAnimations();
 await Promise.allSettled(transitions.map(transition=>transition.finished));
 if(browseRibbon.hasAttribute('data-folded')===folded){
  browseRibbon.removeAttribute('data-sliding');
  scheduleRibbonHint();
 }
}
browseRibbonToggle.addEventListener('pointerdown',event=>{
 if(!event.isPrimary||event.button!==0)return;
 stopRibbonHint();
 swipedRibbon=false;
 ribbonPointer={id:event.pointerId,y:event.clientY};
 browseRibbonToggle.setPointerCapture(event.pointerId);
});
browseRibbonToggle.addEventListener('pointerup',event=>{
 if(ribbonPointer?.id!==event.pointerId)return;
 const distance=event.clientY-ribbonPointer.y;
 ribbonPointer=null;
 if(Math.abs(distance)<28)return;
 swipedRibbon=true;
 void setBrowseRibbonFolded(distance<0);
});
browseRibbonToggle.addEventListener('lostpointercapture',()=>{ribbonPointer=null});
browseRibbonToggle.addEventListener('click',event=>{
 if(swipedRibbon&&event.detail!==0){swipedRibbon=false;return}
 void setBrowseRibbonFolded(!browseRibbon.inert);
});
function reloadFeed(){page=0;syncResultsMode();void(catalogueReady?feed():start())}
function showFirstPreferences(){
 if(!sellerSelection&&!preferences.saved.promptSeen&&!detailsDialog.open&&!loginDialog.open&&!itemDialog.open){
  setResultsInfo(false);setSortMenu(false);preferences.open({first:true});
 }
}
async function browse({prompt=true,load=true}={}){
 $('#browsePrimary').innerHTML=`<form id="listingSearch" class="item-search" role="search" lang="${preferences.language}" autocomplete="off">
   <label class="visually-hidden" for="listingTitleQuery">${esc(preferenceText.titleSearch)}</label>
   <input id="listingTitleQuery" type="search" value="${esc(titleQuery)}" maxlength="80" placeholder="${esc(preferenceText.searchPlaceholder)}">
   <button class="quiet" type="submit" aria-label="${esc(preferenceText.search)}"><span class="title-search-icon" aria-hidden="true"></span></button>
  </form>
  <div class="listing-top-actions">
   <fieldset id="listingScopeFilters" class="locality-filters"><legend class="visually-hidden">Listing scope</legend>
    <div class="listing-scope">
     <label class="check all-localities" ${allLocalities?'':'hidden'}><input id="allLocalities" type="checkbox" ${allLocalities?'checked':''}><span>All localities</span></label>
     <div id="localityChoice" ${allLocalities?'hidden':''}><select id="browseLocality" aria-label="Collection locality" aria-describedby="locationHint">${locality?'':'<option value="" selected disabled>Choose a locality</option>'}${choices(locality)}</select><button id="clearBrowseLocality" class="bag-close" type="button" aria-label="Show all localities" title="Show all localities"></button></div>
    </div>
   </fieldset>
   <button id="give" type="button">${esc(preferenceText.sellItem)}</button>
   <p id="locationHint" class="locality-context" role="status" hidden></p>
  </div>`;
 $('#browseExtra').innerHTML=`<div class="preference-results" lang="${preferences.language}">
   <div class="preference-results-controls">
    <div class="listing-preference-actions">
     <button id="openPreferences" class="quiet" type="button" aria-haspopup="dialog"><span class="filter-preference-label"><span aria-hidden="true">⚙</span> ${esc(preferenceText.filterPreference)}<span id="preferenceCount"></span></span><svg aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2"><path d="m6 3 5 5-5 5"/></svg></button>
    </div>
    <div id="savedFiltersControl" class="saved-filters-popover">
     <label class="saved-filters-control" for="useSavedFilters">
      <span>${esc(preferenceText.useSavedFilters)}</span>
      <input class="visually-hidden" type="checkbox" role="switch" id="useSavedFilters" aria-controls="sellerSavedFiltersPrompt">
      <span class="saved-filters-track" aria-hidden="true"><span>${esc(preferenceText.no)}</span><span>${esc(preferenceText.yes)}</span></span>
     </label>
     <div id="sellerSavedFiltersPrompt" class="results-info-bubble seller-saved-filters-prompt" role="dialog" aria-labelledby="sellerSavedFiltersQuestion" hidden>
      <p id="sellerSavedFiltersQuestion">${esc(preferenceText.clearSellerQuestion)}</p>
      <div class="seller-saved-filters-actions">
       <button id="confirmSavedFiltersClear" type="button">${esc(preferenceText.clearSeller)}</button>
       <button id="keepSellerViewing" type="button" class="quiet">${esc(preferenceText.keepViewingSeller)}</button>
      </div>
     </div>
    </div>
   </div>
   <p id="preferencesStorageNotice" class="field-hint" hidden>${esc(preferenceText.storage)}</p>
  </div>
  <div class="listing-account-actions">
   <label class="check own-listings" lang="${preferences.language}"><span class="own-listings-text">${preferences.language==='en'?'<span class="own-listings-prefix">Show </span>My Items':esc(preferenceText.onlyMine)}</span><input id="onlyMyItems" type="checkbox" ${onlyMine?'checked':''}></label>
   <button id="shareMyItems" type="button" class="quiet" aria-haspopup="dialog"><span class="share-label">Share QR</span></button>
  </div>
  <div id="resultsSummary" class="results-summary" lang="${preferences.language}" hidden>
   <p id="resultCount" class="listing-result-count" role="status" aria-atomic="true"></p>
   <button id="showResultsInfo" class="quiet results-info-button" type="button" aria-label="${esc(preferenceText.resultsInfo)}" aria-controls="listingResultsInfo" aria-expanded="false"><span aria-hidden="true">i</span></button>
   <div id="listingResultsInfo" class="results-info-bubble" hidden>
    <p id="noFilterMatches" role="status" hidden>${esc(preferenceText.noFilterMatches)}</p>
    <div id="resultsInfoDetails"></div>
    <button id="showAllItems" type="button" hidden>${esc(preferenceText.showAllResults)}</button>
   </div>
  </div>`;
 $('#listingSort').lang=preferences.language;
 $('#listingSort').innerHTML=`
  <button id="openSort" class="quiet" type="button" aria-label="${esc(preferenceText.sort)}" aria-controls="listingSortOptions" aria-expanded="false">
   ${esc(preferenceText.sortShort)} <span aria-hidden="true">⌃</span>
  </button>
  <div id="listingSortOptions" class="listing-sort-options" role="group" aria-label="${esc(preferenceText.sort)}" hidden>
   ${SORT_OPTIONS.map(sort=>`<button type="button" data-sort="${sort}" aria-pressed="${sort===preferences.sort}"><span>${esc(preferenceText[sort])}</span><span class="sort-check" aria-hidden="true">✓</span></button>`).join('')}
  </div>`;
 content.innerHTML=`<div id="myListingsStatus" hidden></div>
  <div id="feed" class="item-list"></div><div class="pagination"><button id="prev" class="quiet" hidden>← Previous</button><button id="next" class="quiet" hidden>More items →</button></div>`;
 browseRibbonToggle.lang=preferences.language;
 browseControlsPanel.hidden=false;
 sharing.bind($('#shareMyItems'));
 $('#clearSellerFrame').onclick=()=>{
  if(sellerSelection){clearSeller();return}
  void setOnlyMine(false);
  $('#reuseScroll').scrollTop=0;
  (browseRibbon.inert?browseRibbonToggle:$('#onlyMyItems')).focus({preventScroll:true});
 };
 syncSellerControls();
 const search=$('#listingTitleQuery');
 $('#listingSearch').onsubmit=event=>{
  event.preventDefault();
  titleQuery=search.value.trim();
  search.value=titleQuery;
  reloadFeed();
 };
 search.oninput=()=>{
  if(!search.value&&titleQuery){titleQuery='';reloadFeed()}
 };
 $('#openPreferences').onclick=openFilterPreference;
 $('#showResultsInfo').onclick=()=>{setSortMenu(false);setResultsInfo($('#listingResultsInfo').hidden)};
 $('#showAllItems').onclick=showAllItems;
 bindFilteredItemsPrompt();
 bindListingHelp();
 $('#openSort').onclick=()=>{setResultsInfo(false);setSortMenu($('#listingSortOptions').hidden)};
 const sortOptions=$('#listingSortOptions');
 sortOptions.onclick=event=>{
  const option=event.target.closest('button[data-sort]');
  if(!option)return;
  preferences.setSort(option.dataset.sort);
  sortOptions.querySelectorAll('button').forEach(button=>button.setAttribute('aria-pressed',String(button===option)));
  setSortMenu(false,true);
  reloadFeed();
 };
 $('#listingSort').onfocusout=event=>{
  if(!event.currentTarget.contains(event.relatedTarget))setSortMenu(false);
 };
 sortOptions.onkeydown=event=>{
  const buttons=[...sortOptions.querySelectorAll('button')];
  const current=buttons.indexOf(document.activeElement);
  const next={ArrowDown:(current+1)%buttons.length,ArrowUp:(current+buttons.length-1)%buttons.length,Home:0,End:buttons.length-1}[event.key];
  if(next!==undefined){event.preventDefault();buttons[next].focus()}
 };
 const savedFiltersSwitch=$('#useSavedFilters');
 savedFiltersSwitch.onclick=event=>{
  if(!sellerSelection)return;
  event.preventDefault();
  const open=$('#sellerSavedFiltersPrompt').hidden;
  setSavedFiltersPrompt(open,{restoreFocus:!open});
 };
 savedFiltersSwitch.onchange=event=>{
  setFilterBypass(!event.target.checked);
  reloadFeed();
 };
 $('#keepSellerViewing').onclick=()=>setSavedFiltersPrompt(false,{restoreFocus:true});
 $('#confirmSavedFiltersClear').onclick=()=>{
  setFilterBypass(true);
  clearSeller({focus:false});
  savedFiltersSwitch.focus({preventScroll:true});
 };
 $('#savedFiltersControl').onfocusout=event=>{
  if(!event.currentTarget.contains(event.relatedTarget))setSavedFiltersPrompt(false);
 };
 syncResultsMode();
 $('#onlyMyItems').onchange=event=>{void setOnlyMine(event.target.checked)};
 renderAccountStatus();
 $('#give').onclick=()=>give('give_button');
 $('#browseLocality').onchange=e=>{
  track('reuse_filter_changed',{search_scope:'locality'});useGpsLocality=false;locality=e.target.value;allLocalities=false;
  locationHint='';renderSponsors();syncLocalityControls();reloadFeed();
 };
 $('#allLocalities').onchange=e=>setAllLocalities(e.target.checked);
 $('#clearBrowseLocality').onclick=()=>setAllLocalities(true);
 for(const [id,direction] of [['prev',-1],['next',1]])$('#'+id).onclick=()=>{
  page=Math.max(0,page+direction);void feed();$('#reuseScroll').scrollTop=0;
 };
 showLocationHint();
 if(prompt)showFirstPreferences();
 scheduleRibbonHint();
 if(load)await feed();
}
function renderSponsors(){
 const chosen=localities.find(l=>l.locality_id===(locality||preferredLocality));if(!chosen||!window.BAG_DAY_SPONSORS)return;
 const day=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Malta',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
 const key=chosen.name+'|'+day;if(key===sponsorKey)return;sponsorKey=key;
 window.BAG_DAY_SPONSORS.render(chosen.name,new Date(day+'T00:00:00Z'));
}
function syncSellerControls(){
 const active=!!sellerSelection;
 $('#listingScopeFilters').disabled=active;
 $('#onlyMyItems').disabled=active;
 $('#openSort').disabled=active;
 const toggle=$('#useSavedFilters');
 if(active)toggle.setAttribute('aria-haspopup','dialog');
 else toggle.removeAttribute('aria-haspopup');
 if(!active)setSavedFiltersPrompt(false);
 $('#listingSearch').inert=active;
 renderAccountStatus();
}
function syncListingFrame(){
 const active=Boolean(sellerSelection||onlyMine);
 $('#listingFrame').classList.toggle('seller-view',active);
 $('#sellerFrameHeader').hidden=!active;
 const heading=$('#sellerFrameTitle');
 const title=sellerSelection?(sellerName?'Seller: '+sellerName:'Seller'):
  (me?.seller_profile?.alias?.trim()||preferenceText.onlyMine);
 if(heading.textContent!==title)heading.textContent=title;
 const clear=$('#clearSellerFrame');
 clear.title=sellerSelection?'Clear seller':'Clear My Items';
 clear.setAttribute('aria-label',clear.title);
}
function removeSellerFromAddress({removeItem=false}={}){
 const current=new URL(location.href);
 if(!current.searchParams.has('seller')&&!(removeItem&&current.searchParams.has('item')))return;
 current.searchParams.delete('seller');
 if(removeItem)current.searchParams.delete('item');
 history.replaceState(history.state,'',current);
}
function applySeller(value,{unchanged=false,preferencesChanged=false,sellerKey=null,clearAll=false}={}){
 if(!unchanged){
  sellerInput=value;
  sellerName=sellerKey?value:'';
  sellerSelection=value?{value:sellerKey||value,link:!!sellerKey}:null;
  window.BAG_DAY_SPONSORS?.setSellerMatchId?.(null);
  removeSellerFromAddress({removeItem:!!sellerKey});
 }
 if(preferencesChanged)setFilterBypass(false);
 if(!$('#feed'))return;
 if(clearAll)resetBrowseFilters();
 syncSellerControls();
 setSortMenu(false);
 reloadFeed();
}
function clearSeller({focus=true}={}){
 if(!sellerSelection)return;
 if(preferencesDialog.open)preferencesDialog.close();
 clearOnVisible=false;
 applySeller('');
 $('#reuseScroll').scrollTop=0;
 if(focus)focusBrowsePreferences();
}
async function defaultToGps(){
 const detected=await detectLocality(localities,window.WASTE_DATA?.localities||[]);
 if(!detected||allLocalities||locality)return;
 locality=gpsLocality=detected.locality_id;
 const picker=$('#browseLocality');
 if(picker)picker.value=locality;
 locationHint='';renderSponsors();showLocationHint();reloadFeed();
}
function openFilterPreference(){
 setResultsInfo(false);
 setSortMenu(false);
 preferences.open();
}

function setSortMenu(open,restoreFocus=false){
 const options=$('#listingSortOptions');
 if(!options)return;
 const button=$('#openSort');
 options.hidden=!open;
 button.setAttribute('aria-expanded',String(open));
 if(open)options.querySelector('[aria-pressed="true"]').focus();
 else if(restoreFocus)button.focus();
}

function bindFilteredItemsPrompt(){
 const note=$('#filteredItemsNote');
 const button=$('#openFilteredItems');
 note.lang=filteredItemsDialog.lang=preferences.language;
 button.textContent=preferenceText.otherItemsFiltered;
 $('#filteredItemsTitle').textContent=preferenceText.otherItemsFiltered;
 filteredItemsDialog.querySelector('.bag-close').setAttribute('aria-label',preferenceText.closeFilteredItems);
 $('#keepListingFilters').textContent=preferenceText.keepFilter;
 $('#showAllFromNotice').textContent=preferenceText.showAll;
 button.onclick=()=>{
  setResultsInfo(false);
  setSortMenu(false);
  $('#filteredItemsTitle').textContent=button.textContent;
  $('#filteredItemsDetails').hidden=true;
  $('#showAllFromNotice').textContent=preferenceText.showAll;
  filteredItemsDialog.showModal();
 };
 filteredItemsDialog.querySelector('.bag-close').onclick=()=>filteredItemsDialog.close();
 $('#keepListingFilters').onclick=()=>filteredItemsDialog.close();
 $('#showAllFromNotice').onclick=()=>{
  filteredItemsDialog.close();
  showAllItems();
 };
}
function bindListingHelp(){
 const dialog=$('#listingHelpDialog');
 const close=dialog.querySelector('.bag-close');
 const actions=dialog.querySelector('.listing-help-actions');
 let opener;
 dialog.lang=preferences.language;
 $('#listingHelpTitle').textContent=preferenceText.helpTitle;
 close.setAttribute('aria-label',preferenceText.closeHelp);
 const dismiss=()=>{
  dialog.close();
  opener?.focus({preventScroll:true});
 };
 close.onclick=dismiss;
 dialog.oncancel=event=>{event.preventDefault();dismiss()};
 for(const button of [$('#openListingHelp'),$('#openListingHelpBottom')]){
  button.lang=preferences.language;
  button.textContent=preferenceText.needHelp;
  button.onclick=()=>{
   opener=button;
   setResultsInfo(false);
   setSortMenu(false);
   dialog.showModal();
  };
 }
 const choices=[
  ['⌕',preferenceText.helpFind,()=>{
   if(sellerSelection)clearSeller({focus:false});
   $('#listingTitleQuery').focus();
  }],
  ['♡',preferenceText.helpGive,()=>give('give_button','free')],
  ['€',preferenceText.helpSell,()=>give('give_button','paid')],
  ['☷',preferenceText.helpMine,()=>{
   if(sellerSelection)clearSeller({focus:false});
   return setOnlyMine(true);
  }],
  ['☰',preferenceText.helpAll,showAllItems]
 ];
 actions.replaceChildren(...choices.map(([icon,label,action])=>{
  const button=document.createElement('button');
  button.type='button';
  button.className='quiet';
  const symbol=document.createElement('span');
  symbol.textContent=icon;
  symbol.setAttribute('aria-hidden','true');
  button.append(symbol,label);
  button.onclick=()=>{dialog.close();void action()};
  return button;
 }));
}

function resetBrowseFilters(){
 setResultsInfo(false);
 titleQuery='';
 $('#listingTitleQuery').value='';
 onlyMine=false;
 $('#onlyMyItems').checked=false;
 allLocalities=true;
 syncLocalityControls();
 renderAccountStatus();
}
function showAllItems(){
 resetBrowseFilters();
 setFilterBypass(true);
 if(sellerSelection){clearSeller();return}
 reloadFeed();
 focusBrowsePreferences();
}

function setResultsInfo(open){
 const bubble=$('#listingResultsInfo');
 if(!bubble)return;
 const button=$('#showResultsInfo');
 bubble.hidden=!open;
 button.setAttribute('aria-expanded',String(open));
 if(open)pointResultsBubble(bubble,button);
}
function pointResultsBubble(bubble,control){
 const anchor=control.getBoundingClientRect();
 bubble.style.setProperty('--bubble-pointer',`${anchor.left+anchor.width/2-bubble.getBoundingClientRect().left}px`);
}
function setSavedFiltersPrompt(open,{restoreFocus=false}={}){
 const bubble=$('#sellerSavedFiltersPrompt');
 if(!bubble||bubble.hidden===!open)return;
 bubble.hidden=!open;
 if(open){
  setResultsInfo(false);
  setSortMenu(false);
  pointResultsBubble(bubble,$('#savedFiltersControl .saved-filters-track'));
  $('#keepSellerViewing').focus({preventScroll:true});
 }else if(restoreFocus)$('#useSavedFilters').focus({preventScroll:true});
}
document.addEventListener('pointerdown',event=>{
 if(!event.target.closest('#showResultsInfo,#listingResultsInfo'))setResultsInfo(false);
 if(!event.target.closest('#listingSort'))setSortMenu(false);
 if(!event.target.closest('#savedFiltersControl'))setSavedFiltersPrompt(false);
});
document.addEventListener('keydown',event=>{
 if(event.key!=='Escape')return;
 if($('#sellerSavedFiltersPrompt')?.hidden===false){
  setSavedFiltersPrompt(false,{restoreFocus:true});
 }else if($('#listingSortOptions')?.hidden===false){
  setSortMenu(false,true);
 }else if($('#listingResultsInfo')?.hidden===false){
  setResultsInfo(false);
  $('#showResultsInfo').focus();
 }else return;
 event.preventDefault();
});

function preferenceSummary(data,total,{criteria,selected,filtered}){
 const narrowed=Boolean(titleQuery||!allLocalities||onlyMine||filtered);
 $('#resultCount').textContent=narrowed?preferenceText.count(data.total,total):preferenceText.countAll(data.total);
 $('#resultsSummary').hidden=false;
 $('#filteredItemsNote').hidden=!(narrowed&&data.total<total);
 const showAllLabel=preferenceText.showAllCount(total);
 $('#openFilteredItems').textContent=showAllLabel;
 $('#preferencesStorageNotice').hidden=!preferences.storageUnavailable;
 const labels=[
  titleQuery?`“${titleQuery}”`:'',
  selected?localities.find(place=>place.locality_id===selected)?.name:'',
  onlyMine?preferenceText.onlyMine:'',
  criteria.offer==='free'?preferenceText.offerFree:'',
  ...criteria.categoryIds.map(id=>preferences.label(CATEGORIES,id)),
  ...criteria.conditionIds.map(id=>preferences.label(CONDITIONS,id)),
  preferenceText[data.sort]
 ].filter(Boolean);
 const tips=data.total<total?[
  titleQuery&&preferenceText.clearTitle,!allLocalities&&preferenceText.moreLocalities,
  onlyMine&&preferenceText.clearMine
 ].filter(Boolean):[];
 const nearest=preferences.sort==='nearest'?(data.sort==='newest'?preferenceText.newestFallback:preferenceText.near):'';
 $('#resultsInfoDetails').innerHTML=`<p>${esc(labels.join(' · '))}</p>
  ${tips.length?`<ul>${tips.map(tip=>`<li>${esc(tip)}</li>`).join('')}</ul>`:''}
  ${nearest?`<p>${esc(nearest)}</p>`:''}`;
 const canRecover=narrowed&&data.total===0&&total>0;
 $('#noFilterMatches').hidden=!canRecover;
 $('#showAllItems').hidden=!narrowed;
 if(!canRecover){offeredRecoveryFor='';return}
 const filterKey=JSON.stringify([titleQuery,allLocalities,selected,onlyMine,filtered,criteria.offer,criteria.categoryIds,criteria.conditionIds]);
 if(offeredRecoveryFor!==filterKey&&$('#listingSortOptions').hidden&&!document.querySelector('dialog[open]')){
  offeredRecoveryFor=filterKey;
  setResultsInfo(false);
  const details=$('#filteredItemsDetails');
  details.textContent=labels.join(' · ');
  details.hidden=!labels.length;
  $('#filteredItemsTitle').textContent=preferenceText.noFilterMatches;
  $('#showAllFromNotice').textContent=preferenceText.showAllResults;
  filteredItemsDialog.showModal();
 }
}


function syncResultsMode(){
 const toggle=$('#useSavedFilters');
 if(!toggle)return;
 syncListingFrame();
 const saved=preferences.saved,hasSavedFilters=hasFilters(saved);
 $('#savedFiltersControl').hidden=!hasSavedFilters;
 toggle.checked=hasSavedFilters&&!bypassFilters;
 const criteriaCount=toggle.checked?[
  saved.offer!=='all',saved.categoryIds.length>0,saved.conditionIds.length>0
 ].filter(Boolean).length:0;
 const count=sellerSelection?1:Number(Boolean(titleQuery))+Number(!allLocalities)+Number(onlyMine)+criteriaCount;
 const countLabel=count?` (${count})`:'';
 browseRibbonToggle.querySelector('.browse-ribbon-label').textContent=preferenceText.filters+countLabel;
 $('#preferenceCount').textContent=countLabel;
}
const pageSize=20;
function renderFeedItems(items,owned,emptyHtml,{quiet,offset,total}){
 const target=$('#feed'),feedScroll=$('#reuseScroll'),previousScroll=feedScroll.scrollTop;
 target.innerHTML=items.length?items.map(item=>itemRow(owned.get(item.item_id)||item,owned.has(item.item_id))).join(''):emptyHtml;
 if(quiet)feedScroll.scrollTop=previousScroll;
 for(const row of target.querySelectorAll('.item-row')){
  const item=items.find(i=>i.item_id===row.dataset.itemId);
  row.onclick=()=>run(async()=>openDetails(item));bindContacts(row.closest('.reuse-list-card'),item);
  window.BAG_DAY_ANALYTICS?.observe(row,'reuse_item_impression',{has_phone:hasPhone(item)?1:0,has_url:publicURL(item.external_url)?1:0},'reuse:'+item.item_id);
 }
 $('#prev').hidden=!page;$('#next').hidden=offset+items.length>=total;
}
async function feed({quiet=false}={}){
 const target=$('#feed'),summary=$('#resultsSummary'),requestNumber=++feedRequest;
 const selection=sellerSelection;
 sellerLookup?.abort();
 sellerLookup=null;
 const selected=allLocalities?'':locality;
 if(!quiet){
  summary.hidden=true;$('#filteredItemsNote').hidden=true;setResultsInfo(false);
  $('#prev').hidden=true;$('#next').hidden=true;
  target.innerHTML=`<p class="muted" lang="${preferences.language}">${esc(preferenceText.loading)}</p>`;
 }
 try{
  if(selection){
   const controller=new AbortController();
   sellerLookup=controller;
   const lookup=()=>request(`/public/reuse/seller-items?limit=${pageSize}&offset=${page*pageSize}`,{
    method:'POST',body:selection,signal:controller.signal
   });
   let data=await lookup();
   if(requestNumber!==feedRequest||!target.isConnected)return;
   if(page&&page*pageSize>=data.total){
    page=Math.max(0,Math.ceil(data.total/pageSize)-1);
    data=await lookup();
    if(requestNumber!==feedRequest||!target.isConnected)return;
   }
   const username=data.seller?.username;
   if(username)sellerName=username;
   if(selection.link)sellerInput=sellerName||'Seller link';
   syncListingFrame();
   window.BAG_DAY_SPONSORS?.setSellerMatchId?.(data.sponsor_match_id);
   const owned=new Map((me?.items||[]).filter(item=>item.status==='LIVE').map(item=>[item.item_id,item]));
   const renderKey=JSON.stringify(['seller',username,data.total,page,data.items]);
   if(quiet&&lastFeedRenderKey===renderKey)return;
   lastFeedRenderKey=renderKey;
   $('#resultCount').textContent=preferenceText.countAll(data.total);
   $('#showResultsInfo').hidden=true;
   summary.hidden=!data.total;
   renderFeedItems(data.items,owned,'<div class="empty"><h3>No available items found for this seller.</h3></div>',{quiet,offset:page*pageSize,total:data.total});
   return;
  }
  const published=await loadPublicFeed();
  if(requestNumber!==feedRequest||!target.isConnected)return;
  const now=Date.now();
  const active=item=>!endedListings.has(item.item_id)&&Date.parse(item.delete_at)>now;
  const publicItems=published.items.filter(active);
  const ownItems=(me?.items||[]).filter(item=>active(item)&&!['TAKEN','WITHDRAWN'].includes(item.status));
  const owned=new Map(ownItems.map(item=>[item.item_id,item]));
  const scopedItems=onlyMine?ownItems.map(item=>({...item,title:itemTitle(item)})):publicItems;
  const snapshot={...published,items:!allLocalities&&!selected?[]:scopedItems};
  const total=onlyMine?new Set([...publicItems,...ownItems].map(item=>item.item_id)).size:publicItems.length;
  const filtered=$('#useSavedFilters').checked;
  const criteria=filtered?preferences.saved:defaults();
  const sort=preferences.sort;
  const distances=sort==='nearest'?localityDistances(localities,localityCentres,selected||gpsLocality||preferredLocality):new Map();
  const options={locality_id:selected,q:titleQuery,offer:criteria.offer,categoryIds:criteria.categoryIds,
   conditionIds:criteria.conditionIds,sort,distances,limit:pageSize,offset:page*pageSize,at:now};
  let data=selectPreferredItems(snapshot,options);
  if(page&&data.offset>=data.total){
   page=Math.max(0,Math.ceil(data.total/pageSize)-1);
   data=selectPreferredItems(snapshot,{...options,offset:page*pageSize});
  }
  const renderKey=JSON.stringify([data.revision,criteria,allLocalities,selected,titleQuery,onlyMine,filtered,
   sort,data.sort,data.total,total,page,data.items.map(item=>[item.item_id,owned.get(item.item_id)?.revision])]);
  if(quiet&&lastFeedRenderKey===renderKey)return;
  $('#showResultsInfo').hidden=false;
  lastFeedRenderKey=renderKey;preferenceSummary(data,total,{criteria,selected,filtered});
  const items=data.items;
  track('reuse_search',{has_search:titleQuery?1:0,search_scope:selected?'locality':'all',result_count:items.length,page_index:page});
  const emptyHtml=`<div class="empty" lang="${preferences.language}"><h3>${esc(total?preferenceText.noFilterMatches:preferenceText.empty)}</h3></div>`;
  renderFeedItems(items,owned,emptyHtml,{quiet,offset:data.offset,total:data.total});
 }catch{
  if(requestNumber!==feedRequest||!target.isConnected)return;
  window.BAG_DAY_SPONSORS?.setSellerMatchId?.(null);
  lastFeedRenderKey='';summary.hidden=true;$('#filteredItemsNote').hidden=true;setResultsInfo(false);$('#prev').hidden=true;$('#next').hidden=true;
  target.innerHTML=`<div class="empty" lang="${preferences.language}"><h3>${esc(preferenceText.error)}</h3><button id="retryFeed" type="button">${esc(preferenceText.retry)}</button></div>`;
  $('#retryFeed').onclick=()=>{void feed()};
 }finally{
  if(requestNumber===feedRequest)sellerLookup=null;
 }
}

function ownerName(item,owned=false){
 const value=owned?me?.contributor?.display_name:item.owner_name;
 return typeof value==='string'&&!value.includes('@')?value.trim().split(/\s+/u)[0]:'';
}
const priceLabel=item=>item.asking_price?euroPrice.format(item.asking_price):'FREE';
const listingEndWord=item=>item.asking_price>0?'sold':'taken';
const priceBadge=item=>`<span class="reuse-price ${item.asking_price?'':'reuse-free'}">${item.asking_price?esc(priceLabel(item)):'<span aria-hidden="true">★</span> FREE'}</span>`;
const listingLink=item=>{const url=new URL('./',location.href);url.searchParams.set('item',item.item_id);return url.href};
const hasListingPhoto=item=>!!(item.photo_jpeg||item.has_photo);
function symbolMark(item,detail=false){
 if(hasListingPhoto(item)){
  const source=item.photo_jpeg?'data:image/jpeg;base64,'+item.photo_jpeg:REUSE_CONFIG.apiBase+'/api/v1/public/reuse/items/'+encodeURIComponent(item.item_id)+'/photo';
  return `<img class="${detail?'reuse-detail-photo':'reuse-thumb'}" src="${esc(source)}" alt="${detail?esc(itemTitle(item)):''}" loading="lazy">`;
 }
 return `<span class="item-symbols${detail?' detail-symbols':''}" data-count="1" aria-hidden="true"><span>${esc(titleIcons(item).main)}</span></span>`}
function titleText(item,title=itemTitle(item)){return esc(title)}
function itemMetadata(item,owned=false,detail=false){
 const place=item.locality_name||localities.find(l=>l.locality_id===item.locality_id)?.name||'Locality unavailable';
 const owner=ownerName(item,owned);
 return `${!owned||detail?`<span class="item-owner">${owner?'By '+esc(owner):'Owner unavailable'}</span>`:''}<span class="item-place"><svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M15.5 8c0 4-5.5 9-5.5 9S4.5 12 4.5 8a5.5 5.5 0 1 1 11 0Z"/><circle cx="10" cy="8" r="1.8"/></svg>${esc(place)}</span>${!detail&&listingCondition(item)?`<span class="item-condition" lang="${preferences.language}">${esc(preferences.label(CONDITIONS,listingCondition(item)))}</span>`:''}`;
}
function approvalLabel(item){
 if(item.report_hidden)return '<span class="approval-label">Hidden after reports</span>';
 const labels={PENDING:'Waiting For Approval',REJECTED:'Rejected'};
 return labels[item.status]?`<span class="approval-label approval-${item.status.toLowerCase()}">${labels[item.status]}</span>`:'';
}
function deletionLabel(value,today){return preferenceText.listingExpiry(daysUntilDeletion(value,today))}
function deletionCountdown(item,className=''){
 return `<span class="remaining-days${className?' '+className:''}" data-delete-at="${esc(item.delete_at)}">${deletionLabel(item.delete_at)}</span>`;
}
function itemRow(item,owned=false){return `<article class="reuse-list-card"><button type="button" class="item-row" data-item-id="${esc(item.item_id)}" aria-haspopup="dialog">${symbolMark(item)}<span class="item-copy"><span class="item-description listing-title-line" title="${titleText(item)}">${titleText(item)}</span><span class="item-meta">${itemMetadata(item,owned)}${deletionCountdown(item)}${owned?approvalLabel(item):''}</span></span><span class="item-card-price">${priceBadge(item)}</span><span class="item-chevron" aria-hidden="true">›</span></button>${!owned&&hasPhone(item)?contactButtons():''}</article>`}
function refreshDeletionCountdowns(){
 const today=maltaDate();
 for(const label of document.querySelectorAll('.remaining-days[data-delete-at]'))label.textContent=deletionLabel(label.dataset.deleteAt,today);
}
function contactButtons(){
 return '<div class="reuse-quick-contact"><button type="button" class="quiet" data-reuse-contact="call"><span aria-hidden="true">☎</span> Call</button><button type="button" class="quiet" data-reuse-contact="whatsapp"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M5 18 3.5 21l4.3-1a9 9 0 1 0-3-3Z"/><path d="M8 8c0 4 4 8 8 8l1-2.5-2.6-1.1-1 1c-1.7-.7-2.8-1.8-3.5-3.5l1-1L9.8 6.3Z"/></svg> Ask on WhatsApp</button></div>';
}
function bindContacts(container,item){
 for(const button of container.querySelectorAll('[data-reuse-contact]')){
  button.onclick=()=>run(()=>needLogin(async()=>{
   const result=await request('/reuse/items/'+encodeURIComponent(item.item_id)+'/contact');
   const stored=String(result.contact_phone||'').replace(/[\s().-]/g,'');
   const phone=/^356[0-9]{8}$/.test(stored)?'+'+stored:stored;
   if(!/^\+[1-9][0-9]{6,14}$/.test(phone))throw Error('This number is unavailable.');
   if(button.dataset.reuseContact==='call'){location.href='tel:'+phone;return}
   const number=phone.slice(1);
   const draft=[`Is ${itemTitle(item)} available?`, ...(item.item_ref?[`Item ref: ${item.item_ref}`]:[]), '', listingLink(item)].join('\n');
   location.href='https://wa.me/'+number+'?'+new URLSearchParams({text:draft});
  },'Use your Google account to contact the seller.'),button);
 }
}
async function showListingSeller(row,item,owned){
 const viewer=owned?me?.user?.user_id:null;
 const route=(owned?'/reuse/items/':'/public/reuse/items/')+encodeURIComponent(item.item_id)+'/seller';
 try{
  const {seller}=await request(route);
  if(!detailsDialog.open||!row.isConnected||(owned&&me?.user?.user_id!==viewer))return;
  if(!seller||typeof seller.username!=='string'||!/^seller-[a-f0-9]{24}$/.test(seller.key))return;
  const url=new URL('./',location.href);
  url.searchParams.set('seller',seller.key);
  const link=row.querySelector('a');
  link.textContent=seller.username;
  link.href=url.href;
  link.setAttribute('aria-label','View items by '+seller.username);
  link.onclick=event=>{
   if(event.defaultPrevented||event.button!==0||event.altKey||event.ctrlKey||event.metaKey||event.shiftKey)return;
   event.preventDefault();
   detailsDialog.close();
   applySeller(seller.username,{sellerKey:seller.key});
   $('#reuseScroll').scrollTop=0;
   focusBrowsePreferences();
  };
  const other=document.createElement('a');
  other.textContent='See other items';
  other.href=url.href;
  other.onclick=link.onclick;
  const extra=document.createElement('span');
  extra.className='listing-detail-seller-extra';
  extra.append('(',other,')');
  row.append(extra);
  row.hidden=false;
 }catch{
  // Seller navigation is optional. The item and its contact or editing controls are still usable.
 }
}
function openDetails(item){
 setResultsInfo(false);setSortMenu(false);
 const ownItem=me?.items?.find(own=>own.item_id===item.item_id);
 const owned=!!ownItem;if(owned)item=ownItem;
 const link=null;
 const state=owned?(item.report_hidden?'HIDDEN AFTER REPORTS':item.status==='LIVE'?'':item.status==='PENDING'?'AWAITING APPROVAL':item.status):'';
 detailsDialog.innerHTML=`<header class="bagday-dialog-header"><h2 id="detailTitle" title="${titleText(item)}">${titleText(item)}</h2>${item.asking_price?`<span class="detail-header-price">${priceBadge(item)}</span>`:''}<button type="button" id="closeDetails" class="bag-close" aria-label="Close item details"></button></header><div class="reuse-dialog-body">${state?`<div class="detail-status"><span class="pill ${owned&&item.status==='PENDING'?'pending':owned&&item.status==='REJECTED'?'rejected':''}">${esc(state)}</span></div>`:''}<div class="listing-detail-visual${hasListingPhoto(item)?' has-photo':''}"><button type="button" class="quiet listing-visual-button" id="openListingVisual" aria-label="Enlarge item image">${symbolMark(item,true)}</button></div><div class="listing-detail-meta"><div class="detail-location item-meta">${itemMetadata(item,owned,true)}</div><div class="listing-detail-seller" hidden><span>Seller:</span> <a></a></div><div class="listing-detail-reference">${item.item_ref?`<span class="listing-reference">Item ref: ${esc(item.item_ref)}</span>`:''}${deletionCountdown(item,'detail-expiry')}</div></div><p class="detail-description">${esc(item.description||'')}</p>${attributeDetails(item)}<p id="detailError" class="notice" role="alert" hidden></p>${owned&&item.decision_note?`<p class="notice small">${esc(item.decision_note)}</p>`:''}${!owned?`<div class="listing-report"><button type="button" id="openListingReport" class="quiet" aria-controls="listingReport">Report a fake or inappropriate listing</button><form id="listingReport" hidden><label>What’s wrong with this listing?<textarea name="reason" required maxlength="500" rows="2"></textarea></label><button>Send report</button></form></div>`:''}</div><footer class="detail-footer">${!owned&&(hasPhone(item)||item.contact_phone)?`<div class="detail-contact" data-contact-id="${esc(item.item_id)}">${contactButtons()}</div>`:''}${link?`<a href="${esc(link)}" target="_blank" rel="noopener noreferrer" class="detail-link" id="detailAdvert">Open original advert ↗</a>`:''}${owned?`<div class="detail-actions"><div class="item-actions">${['LIVE','PENDING','REJECTED'].includes(item.status)?'<button type="button" class="quiet" id="editDetail">Edit</button>':''}${['LIVE','PENDING'].includes(item.status)?`<button type="button" id="takeDetail">Mark as ${listingEndWord(item)}</button><button type="button" class="quiet" id="withdrawDetail">Withdraw</button>`:''}</div></div>`:''}</footer>`;
 $('#closeDetails').onclick=()=>detailsDialog.close();
 $('#openListingVisual').onclick=()=>{
  $('#expandedListingVisual').innerHTML=symbolMark(item,true);
  $('#listingVisualDialog').showModal();
 };
 bindContacts(detailsDialog,item);
 const report=detailsDialog.querySelector('#listingReport');
 if(report){
  const reportButton=detailsDialog.querySelector('#openListingReport');
  reportButton.onclick=()=>needLogin(()=>{
   if(!me||!detailsDialog.open||!report.isConnected)return;
   if(me.items?.some(listing=>listing.item_id===item.item_id)){openDetails(item);return}
   reportButton.hidden=true;
   report.hidden=false;
   report.elements.reason.focus();
  },'Use your Google account to report this listing.');
  report.onsubmit=event=>{
   event.preventDefault();
   const reason=report.elements.reason.value.trim();
   if(!reason)return;
   run(async()=>{
    if(!me){report.hidden=true;reportButton.hidden=false;return reportButton.click()}
    await request('/reuse/items/'+encodeURIComponent(item.item_id)+'/report',{method:'POST',body:{reason}});
    const confirmation=document.createElement('p');confirmation.setAttribute('role','status');confirmation.textContent='Report received.';
    report.replaceWith(confirmation);
    confirmation.scrollIntoView({block:'nearest'});
   },event.submitter);
  };
 }
 if($('#detailAdvert')){const click=()=>track('reuse_advert_click');$('#detailAdvert').addEventListener('click',click);$('#detailAdvert').addEventListener('auxclick',e=>{if(e.button===1)click()})}
 if(owned){if($('#editDetail'))$('#editDetail').onclick=()=>{detailsDialog.close();itemForm(item)};if($('#takeDetail'))$('#takeDetail').onclick=event=>confirmEndItem(item,'TAKEN',event.currentTarget);if($('#withdrawDetail'))$('#withdrawDetail').onclick=event=>confirmEndItem(item,'WITHDRAW',event.currentTarget)}
 if(!detailsDialog.open)detailsDialog.showModal();detailsDialog.querySelector('.reuse-dialog-body').scrollTop=0;
 void showListingSeller(detailsDialog.querySelector('.listing-detail-seller'),item,owned);
 // A reopened listing must revalidate availability before revealing its number.
 if(!owned)track('reuse_item_open',{has_phone:hasPhone(item)?1:0,has_url:link?1:0});
}
function confirmEndItem(item,action,trigger){
 const popup=$('#endItemConfirm');
 if(loading||popup.open)return;
 const taken=action==='TAKEN';
 const endWord=listingEndWord(item);
 const approve=$('#confirmEndItem'),cancel=$('#cancelEndItem'),error=$('#endItemError');
 $('#endItemTitle').textContent=taken?`Mark this item as ${endWord}?`:'Withdraw this item?';
 approve.textContent=taken?`Mark as ${endWord}`:'Withdraw';
 error.hidden=true;
 cancel.onclick=()=>{
  popup.close();
  trigger.focus();
 };
 popup.oncancel=event=>{
  event.preventDefault();
  if(!approve.disabled)cancel.click();
 };
 approve.onclick=()=>run(async()=>{
  error.hidden=true;
  cancel.disabled=true;
  try{
   await request('/reuse/items/'+encodeURIComponent(item.item_id),{method:'PATCH',body:{action,revision:item.revision}});
   track(taken?'reuse_item_taken':'reuse_item_withdrawn');
   endedListings.add(item.item_id);
   if(me?.items)me.items=me.items.filter(listing=>listing.item_id!==item.item_id);
   popup.close();
   detailsDialog.close();
   message(taken?preferenceText.taken(item.asking_price>0):preferenceText.withdrawn);
   $('#onlyMyItems').focus({preventScroll:true});
   await feed({quiet:true});
  }catch(err){
   if(!popup.open)throw err;
   error.textContent=err.message;
   error.hidden=false;
  }finally{cancel.disabled=false}
 },approve);
 popup.showModal();
}
async function setOnlyMine(enabled){
 const checkbox=$('#onlyMyItems');
 if(enabled&&!me){
  checkbox.checked=false;
  await needLogin(()=>setOnlyMine(true),preferenceText.signInMine);
  return;
 }
 onlyMine=enabled;
 checkbox.checked=enabled;
 if(enabled)track('reuse_my_items_open');
 renderAccountStatus();
 reloadFeed();
}

function renderAccountStatus(){
 const status=$('#myListingsStatus');
 if(!status)return;
 status.replaceChildren();status.hidden=true;
 if(sellerSelection||!onlyMine||!me)return;
 const contributor=me.contributor;
 if(contributor?.status==='SUSPENDED'){
  status.hidden=false;
  status.innerHTML=`<div class="panel"><h2>Your contributor account is paused</h2><p>${esc(contributor.decision_note||'Posting is currently unavailable.')}</p></div>`;
 }else if(contributor?.status==='PENDING'&&me.listing_limit!==10){
  status.hidden=false;
  status.innerHTML=`<div class="panel"><span class="pill pending">ENROLMENT WAITING FOR APPROVAL</span><h2>Thank you, ${esc(contributor.display_name.split(' ')[0])}.</h2><p>Your request is with us. Once approved, you can list your first free item.</p><button id="checkStatus" class="quiet">Check status</button></div>`;
  $('#checkStatus').onclick=()=>run(async()=>{await refreshMe();renderAccountStatus();reloadFeed()});
 }else if(!contributor&&me.listing_limit!==10){
  status.hidden=false;
  enrolment(contributor);
 }else if(contributor?.trust_level==='TRUSTED'&&!me.trusted_autopublish){
  status.hidden=false;
  status.innerHTML='<details class="review-help"><summary>Items are reviewed before publication</summary><p>You can have up to ten active items. Tap an item to see its status and manage it.</p></details>';
 }
}
async function give(entry_point='give_button',initialPriceMode=''){
 if(loading||itemDialog.open)return;
 track('reuse_give_click',{entry_point});
 await needLogin(()=>run(async()=>{
  await refreshMe();
  if(!me)return;
  if(me.contributor?.status==='SUSPENDED'){listingNotice('Listing unavailable',me.contributor.decision_note||'Your Give or Sell account is paused.');return}
  if(me.listing_limit!==10&&me.contributor?.status!=='APPROVED'){listingNotice('Listing unavailable','Select Show only my items to check your contributor status.');return}
  const active=me.items.filter(i=>['LIVE','PENDING'].includes(i.status)&&Date.parse(i.delete_at)>Date.now()).length;
  if(active>=me.listing_limit){listingLimitNotice();return}
  if(!me.seller_profile?.alias){const chosen=await profile.chooseBeforeListing();if(!chosen)return;}
  const reservation=await request('/reuse/references',{method:'POST',body:{}});
  itemForm(null,reservation,initialPriceMode);
 }));
}
function enrolment(old){track('reuse_enrolment_start');const name=old?.display_name||me.user.display_name,chosen=old?.locality_id||locality||preferredLocality;
 $('#myListingsStatus').innerHTML=`<section class="panel"><span class="eyebrow">JOIN THE REUSE COMMUNITY</span><h2>A few details. A useful difference.</h2><p class="muted">Tell us a little about you before your first contribution.</p>${old?.decision_note?`<p class="notice">${esc(old.decision_note)}</p>`:''}<form id="enrolForm"><label>Your name<input name="display_name" autocomplete="name" value="${esc(name)}" maxlength="100" required></label><label>Google account email<input value="${esc(me.user.email||'')}" type="email" readonly><span class="field-hint">Already supplied by Google.</span></label><div class="field-row"><label>Home locality<select name="locality_id" required>${choices(chosen)}</select></label><label>Contact number<input name="contact_phone" type="tel" autocomplete="tel" value="${esc(old?.contact_phone||'')}" placeholder="9912 3456 or +356 9912 3456" maxlength="32" required></label></div><label class="reflection">Why does giving something a second life matter to you?<textarea id="why" name="why_reuse" maxlength="240" rows="3" required placeholder="A few words in your own way are enough.">${esc(old?.why_reuse||'')}</textarea><span id="whyCount" class="counter">0 / 240</span><span class="field-hint">Your answer stays between you and the administrator.</span></label><p class="muted small">Your number is used for items you choose to list by phone. Those numbers are shown only to signed-in users. Your first name appears with the items you list. Your email and reflection stay private.</p><div id="enrolError" class="notice" hidden role="alert"></div><button>Request to join</button></form></section>`;
 markRequiredFields($('#enrolForm')); const enrolPhone=$('#enrolForm [name=contact_phone]');enrolPhone.oninput=()=>{const digits=enrolPhone.value.replace(/[\s().-]/g,'');enrolPhone.setCustomValidity(digits&&!/^(?:\+?356)?[0-9]{8}$/.test(digits)?'Enter 8 digits, optionally starting with 356 or +356.':'')};enrolPhone.oninput();const count=()=>$('#whyCount').textContent=$('#why').value.length+' / 240';$('#why').oninput=count;count();$('#enrolForm').onsubmit=async e=>{e.preventDefault();if(loading)return;loading=true;e.submitter.disabled=true;try{const b=Object.fromEntries(new FormData(e.target));track('reuse_enrolment_submit');const result=await request('/reuse/enrolment',{method:'POST',body:b});if(!result.already_submitted)track('reuse_enrolment_success');await refreshMe();renderAccountStatus();reloadFeed()}catch(err){failed('enrolment',err);$('#enrolError').textContent=err.message;$('#enrolError').hidden=false}finally{loading=false;if(e.submitter?.isConnected)e.submitter.disabled=false}};
}
const optionalAttributes=ATTRIBUTES.filter(attribute=>attribute.key!=='item_condition');
function attributeDetails(item){
 const entries=attributeSummary({...item,item_condition:null});
 const classification=[
  [preferenceText.category,preferences.label(CATEGORIES,item.category_id)],
  [preferenceText.condition,preferences.label(CONDITIONS,listingCondition(item))]
 ].filter(([,label])=>label).map(([label,value])=>`<div lang="${preferences.language}"><dt>${esc(label)}</dt><dd>${esc(value)}</dd></div>`);
 const optional=entries.map(a=>`<div><dt>${esc(a.label)}</dt><dd>${esc(a.values.join(', '))}</dd></div>`);
 return classification.length||optional.length?`<dl class="item-attributes">${classification.join('')}${optional.join('')}</dl>`:'';
}
function classificationFields(){
 const options=catalog=>Object.keys(catalog).map(id=>`<option value="${id}">${esc(preferences.label(catalog,id))}</option>`).join('');
 return `<div class="listing-classification" lang="${preferences.language}">
  <label class="attribute-field attribute-single"><span class="listing-field-label">${esc(preferenceText.category)} <span aria-hidden="true">*</span></span><select name="category_id" required><option value="">${esc(preferenceText.chooseCategory)}</option>${options(CATEGORIES)}</select></label>
  <label class="attribute-field attribute-single"><span class="listing-field-label">${esc(preferenceText.condition)} <span aria-hidden="true">*</span></span><select name="item_condition" required><option value="">${esc(preferenceText.chooseCondition)}</option>${options(CONDITIONS)}</select></label>
 </div>`;
}
function attributeFields(){
 const fields=[...optionalAttributes.filter(a=>!a.multiple),...optionalAttributes.filter(a=>a.multiple)];
 return `<div class="attribute-fields">${fields.map(a=>`<label class="attribute-field attribute-single" data-attribute="${a.key}"><span>${esc(a.label)}</span><select aria-label="${esc(a.label)}"><option value="">Not specified</option>${a.options.map(([value,label])=>`<option value="${value}">${esc(value==='heavy_needs_two_people'?'Heavy / 2 people':label)}</option>`).join('')}</select></label>`).join('')}</div>`;
}
function bindAttributes(old){
 const selected=decodeAttributes({...old,item_condition:null});
 for(const a of optionalAttributes){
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
  };
 }
 return ()=>Object.fromEntries(optionalAttributes.map(a=>[a.key,a.multiple?a.options.filter(o=>selected[a.key].includes(o[0])).map(o=>o[0]):selected[a.key]]));
}
function itemForm(old,reservation,initialPriceMode=''){
 disposeItemForm();
 track('reuse_item_form_open',{operation:old?'edit':'create'});
 itemDialog.setAttribute('aria-labelledby','itemTitle');
 const savedPrice=old?.asking_price;
 const savedPaid=Number.isInteger(savedPrice)&&savedPrice>=1&&savedPrice<=MAX_ASKING_PRICE;
 let priceMode=old?(savedPrice===0?'free':savedPaid?'paid':''):initialPriceMode;
 let photo=old?.photo_jpeg||null, icon=photo?'':splitEmojis(old?.item_emojis||'')[0]||'', step=0, preparing=false;
 let iconChosen=Boolean(icon);
 let suggestedFor='';
 const titleLookups=new Map();
 function titleIcon(value){
  if(!titleLookups.has(value)){
   const lookup=old?.title?.trim()===value?Promise.resolve(null):
    request('/reuse/icons/title-name',{method:'POST',body:{title:value},timeout:5000})
     .then(result=>result.name).catch(()=>null);
   titleLookups.set(value,lookup.then(name=>listingTitleIcon(value,name)));
  }
  return titleLookups.get(value);
 }
 const titleExample=LISTING_TITLE_EXAMPLES[Math.floor(Math.random()*LISTING_TITLE_EXAMPLES.length)];
 const panels=[
  `<label class="visually-hidden" for="listingTitle" lang="${preferences.language}">${esc(preferenceText.itemTitle)}</label><input name="title" id="listingTitle" required placeholder="${esc(titleExample)}" value="${esc(old?itemTitle(old):'')}">`,
  `<div class="wizard-image-preview"><div id="listingVisual" class="wizard-preview"></div><p id="listingImageHelp" class="wizard-image-help" role="status" hidden>Want a different image? Pick another icon or use a photo.</p></div><button id="useListingImage" type="button"><span id="useListingImageLabel">Use this icon</span> <span aria-hidden="true">→</span></button><div class="wizard-visual"><button id="chooseListingIcon" type="button" class="quiet wizard-choice" aria-controls="listingIconPicker" aria-expanded="false"><span>Change icon</span></button><label class="wizard-camera wizard-choice"><span class="wizard-choice-symbol" aria-hidden="true">📷</span><span id="listingPhotoLabel">Use a photo instead</span><input id="listingPhoto" type="file" accept="image/*" capture="environment"></label></div>`,
  `<div class="wizard-prices"><label><input type="radio" name="priceMode" value="free" autocomplete="off" required> Free</label><label><input type="radio" name="priceMode" value="paid" autocomplete="off" required> Set a price</label></div><label id="listingPriceLabel" ${priceMode==='paid'?'':'hidden'}>Asking price (€)<input type="text" id="listingPrice" inputmode="numeric" autocomplete="off" aria-describedby="listingPriceHint" value="${savedPaid?savedPrice:''}"><span id="listingPriceHint" class="field-hint" role="status" hidden></span></label>`,
  `<label class="wizard-description" lang="${preferences.language}">${esc(preferenceText.description)}<textarea name="description" rows="3" maxlength="500">${esc(old?.description||'')}</textarea></label>${classificationFields()}${attributeFields()}`,
  `<label>Locality<select name="locality_id" required><option value="">Choose a locality</option>${choices(old?.locality_id||homeListingLocality)}</select></label><div class="listing-phone-field"><label for="phone">Phone number</label><div class="listing-phone-row"><button type="button" class="quiet listing-country" id="listingCountry" aria-controls="listingCountryPicker" aria-expanded="false"><span class="listing-country-flag" aria-hidden="true"></span><span class="listing-country-name"></span><strong></strong><span class="listing-country-chevron" aria-hidden="true"></span></button><input id="phone" type="tel" inputmode="tel" autocomplete="tel-national" required maxlength="32" aria-describedby="listingPhoneHint listingPhoneWarning"></div><p id="listingPhoneWarning" class="field-hint listing-phone-warning" role="status" hidden></p><p id="listingPhoneHint" class="field-hint">Use a WhatsApp number so buyers can message you. Share pickup details in the private chat.</p></div>`
 ];
 const headings=[preferenceText.itemTitle,'Show your item','Choose a price',preferenceText.itemDetails,'Choose a locality'];
 const stages=[preferenceText.basicsStep,'Image','Price',preferenceText.detailsStep,'Finalise'];
 const wizardTitle=old?'Edit your item':'Give or Sell an item';
 const navigation=`<div class="wizard-navigation" role="group" aria-label="Wizard controls"><p id="wizardRequired" class="wizard-required" role="status" lang="${preferences.language}" hidden></p>${old?`<button id="quickSaveListing" type="button" lang="${preferences.language}" hidden>${esc(preferenceText.saveChanges)}</button>`:''}<button type="button" class="quiet" data-wizard-back><span aria-hidden="true">&#8249;</span>Back</button><span id="wizardStepCount" class="wizard-step-count" aria-live="polite"></span><button type="submit" class="quiet" form="itemForm" data-wizard-next><span id="wizardNextLabel">Next</span><span id="wizardNextArrow" aria-hidden="true">&#8250;</span><img class="wizard-next-glove" src="../icons/hint-hand.svg" alt="" aria-hidden="true"></button></div>`;
 itemDialog.innerHTML=`<div class="wizard-fixed"><header class="bagday-dialog-header wizard-titlebar"><span class="wizard-handshake" aria-hidden="true">🤝</span><h2 id="itemTitle">${wizardTitle}</h2><button type="button" id="closeItemWizard" class="bag-close" aria-label="Close listing wizard"></button></header><ol class="wizard-progress" aria-label="Listing progress">${stages.map(label=>`<li><button type="button"><span class="wizard-stage-dot" aria-hidden="true"></span>${esc(label)}</button></li>`).join('')}</ol></div><form id="itemForm" novalidate><p id="itemError" class="notice" role="alert" hidden></p>${panels.map((html,index)=>`<section class="wizard-step" data-step="${index}" hidden><h3 tabindex="-1"  ${(index===0||index===3)?`lang="${preferences.language}"`:''}>${esc(headings[index])}</h3>${html}</section>`).join('')}</form>
 <section id="listingIconPicker" class="wizard-pane" aria-labelledby="listingIconPickerTitle" hidden>
  <header class="bagday-dialog-header"><h2 id="listingIconPickerTitle">Choose an icon</h2><button type="button" class="bag-close" id="closeListingPicker" aria-label="Close icon picker"></button></header>
  <div class="listing-picker-content">
   <button type="button" id="confirmListingIcon" aria-labelledby="featuredIconLabel currentListingIcon">
    <span id="featuredIconLabel" class="visually-hidden">Use this icon</span>
    <span class="featured-icon" id="currentListingIcon"></span>
    <span class="featured-icon-ok" aria-hidden="true">Use This Icon</span>
   </button>
   <div class="emoji-tray" role="group" aria-label="Other suggested icons"><div id="listingEmojiTray"></div></div>
   <label class="listing-icon-search"><span class="visually-hidden">Search Icons</span><span class="listing-search-glass" aria-hidden="true"></span><input id="listingIconSearch" type="search" placeholder="Search Icons" enterkeyhint="search" autocomplete="off" maxlength="80"></label>
   <label class="emoji-category">Icon category<select id="listingIconGroup"><option value="">All icons</option></select></label>
   <div id="listingIcons" class="emoji-catalogue" role="group" aria-label="Icon catalogue"><div class="emoji-rows"></div></div>
   <p id="listingEmojiEmpty" class="field-hint" role="status" hidden>No matching icons.</p>
  </div>
 </section>
 <section id="listingCountryPicker" class="wizard-pane" aria-labelledby="listingCountryPickerTitle" hidden>
  <header class="bagday-dialog-header"><h2 id="listingCountryPickerTitle">Choose a phone country</h2><button type="button" class="bag-close" aria-label="Close country picker"></button></header>
  <div class="listing-picker-content">
   <label>Search countries or codes<input id="listingCountrySearch" type="search" autocomplete="off"></label>
   <div id="listingCountryList" aria-label="Countries and dialling codes"></div>
  </div>
 </section>${navigation}`;
 const form=$('#itemForm'),steps=[...form.querySelectorAll('.wizard-step')],error=$('#itemError');
 const backButton=itemDialog.querySelector('[data-wizard-back]');
 const nextButton=itemDialog.querySelector('[data-wizard-next]');
 const quickSave=$('#quickSaveListing'),requiredHint=$('#wizardRequired');
 const fieldList=new Intl.ListFormat(preferences.language);
 const showNextHint=createNextStepHint(nextButton.querySelector('.wizard-next-glove'));
 const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
 const hintListeners=new AbortController();
 function syncNextHint(ready=valid(step)){
  const eligible=ready&&step<steps.length-1&&itemDialog.open&&!form.hidden&&
   !loading&&!preparing&&!document.hidden&&!reducedMotion.matches&&window.BAG_DAY_HELP?.enabled()!==false;
  showNextHint(eligible?step:null);
 }
 const refreshHint=()=>syncNextHint();
 const hintOptions={signal:hintListeners.signal};
 document.addEventListener('visibilitychange',refreshHint,hintOptions);
 window.addEventListener('bag-day-help-changed',refreshHint,hintOptions);
 reducedMotion.addEventListener('change',refreshHint,hintOptions);
 const useImage=$('#useListingImage'),imageHelp=$('#listingImageHelp');
 useImage.onclick=()=>form.requestSubmit();
 const footer=nextButton.closest('.wizard-navigation');
 const header=itemDialog.querySelector('.wizard-fixed');
 let titleMatches=[];
 const title=$('#listingTitle');
 const markers=[...itemDialog.querySelectorAll('.wizard-progress button')];
 const price=$('#listingPrice'),priceHint=$('#listingPriceHint');
 const priceDigits=/^[0-9]{0,4}$/;
 let lastPrice=price.value;
 function limitTitleInsertion(event,text){
  if(!text)return;
  const start=title.selectionStart,end=title.selectionEnd;
  const before=title.value.slice(0,start),after=title.value.slice(end);
  if(titleLength(before+text+after)<=TITLE_MAX)return;
  event.preventDefault();
  const available=Math.max(0,TITLE_MAX-titleLength(before+after));
  const accepted=titleSlice(text,available);
  if(!accepted)return;
  title.setRangeText(accepted,start,end,'end');
  title.dispatchEvent(new Event('input',{bubbles:true}));
 }
 title.addEventListener('beforeinput',event=>{
  if(event.cancelable&&!event.isComposing)limitTitleInsertion(event,event.data);
 });
 title.addEventListener('paste',event=>limitTitleInsertion(event,event.clipboardData?.getData('text')));
 function limitTitleValue(){if(titleLength(title.value)>TITLE_MAX)title.value=titleSlice(title.value,TITLE_MAX)}
 title.addEventListener('input',event=>{if(!event.isComposing)limitTitleValue()});
 title.addEventListener('compositionend',()=>{limitTitleValue();syncProgress()});
 for(const radio of form.querySelectorAll('input[name="priceMode"]'))radio.checked=radio.value===priceMode;
 function priceFeedback(candidate){
  priceHint.textContent=/^[0-9]+$/.test(candidate)?'Enter up to four digits.':'Whole euros only.';
  priceHint.hidden=false;
 }
 function checkPriceInsertion(event,text){
  if(!text)return;
  const candidate=price.value.slice(0,price.selectionStart)+text+price.value.slice(price.selectionEnd);
  if(priceDigits.test(candidate))return;
  event.preventDefault();
  priceFeedback(candidate);
 }
 price.addEventListener('beforeinput',event=>{if(event.cancelable)checkPriceInsertion(event,event.data)});
 price.addEventListener('paste',event=>checkPriceInsertion(event,event.clipboardData?.getData('text')));
 price.addEventListener('input',()=>{
  if(!priceDigits.test(price.value)){
   priceFeedback(price.value);
   price.value=lastPrice;
   return;
  }
  lastPrice=price.value;
  priceHint.hidden=true;
 });
 const collectAttributes=bindAttributes(old);
 const {description,category_id:category,item_condition:condition}=form.elements;
 category.value=Object.hasOwn(CATEGORIES,old?.category_id)?old.category_id:'';
 condition.value=listingCondition(old||{})||'';
 let classificationReviewed=Boolean(category.value&&condition.value);
 const activeSuggestion=()=>form.isConnected&&itemDialog.open&&titleLength(title.value.trim())>=TITLE_MIN;
 function updateClassification(){
  if((category.value&&error.textContent===preferenceText.chooseCategory)||
     (condition.value&&error.textContent===preferenceText.requireCondition))showError('');
  syncProgress();
 }
 const categorySuggestion=bindListingSuggestion({
  inputs:[title],field:category,
  active:activeSuggestion,
  lookup:value=>request('/reuse/categories/suggest',{method:'POST',body:{title:value},timeout:5000}).then(result=>result.category_id),
  accepts:id=>typeof id==='string'&&id!=='other'&&Object.hasOwn(CATEGORIES,id),
  onUpdate:updateClassification
 });
 const conditionSuggestion=bindListingSuggestion({
  inputs:[title,description],field:condition,
  active:activeSuggestion,
  lookup:(name,text)=>request('/reuse/conditions/suggest',{method:'POST',body:{title:name,description:text},timeout:5000}).then(result=>result.item_condition),
  accepts:id=>typeof id==='string'&&Object.hasOwn(CONDITIONS,id),
  onUpdate:updateClassification
 });
 const showError=text=>{
  error.textContent=text;error.hidden=!text;
  if(text)error.scrollIntoView({block:'nearest'});
 };
 function syncProgress(){
  const ready=steps.map((_,index)=>valid(index));
  syncNextHint(ready[step]);
  nextButton.setAttribute('aria-disabled',String(preparing||!ready[step]));
  useImage.disabled=preparing||!ready[1];
  const missing=step===0&&!title.validity.valid?[preferenceText.itemTitle]:[];
  if(step===3){
   if(!category.value)missing.push(preferenceText.category);
   if(!condition.value)missing.push(preferenceText.condition);
  }
  const hint=missing.length?preferenceText.missingFields(fieldList.format(missing)):'';
  if(requiredHint.textContent!==hint)requiredHint.textContent=hint;
  requiredHint.hidden=!hint;
  if(hint)nextButton.setAttribute('aria-describedby',requiredHint.id);
  else nextButton.removeAttribute('aria-describedby');
  const allReady=ready.every(Boolean);
  if(quickSave)quickSave.hidden=step!==0||!allReady||!classificationReviewed;
  markers.forEach((marker,index)=>{
   const prerequisites=ready.slice(0,index).every(Boolean);
   const complete=index===4?allReady:ready[index];
   marker.disabled=preparing||(index>step&&!prerequisites);
   marker.classList.toggle('completed',complete);
   marker.firstElementChild.textContent=complete?'✓':'';
   marker.setAttribute('aria-label',stages[index]+(complete?', '+preferenceText.complete:''));
   if(index===step)marker.setAttribute('aria-current','step');
   else marker.removeAttribute('aria-current');
  });
 }
 markers.forEach((marker,index)=>marker.onclick=()=>{
  if(!loading&&!preparing&&index!==step)showStep(index);
 });
 function showStep(index){
  const previous=steps[step];
  if(previous!==steps[index])delete previous.dataset.direction;
  steps[index].dataset.direction=index<step?'back':'forward';
  step=index;showError('');
  steps.forEach((section,i)=>section.hidden=index!==i);
  if(index===3){
   classificationReviewed=true;
   categorySuggestion.request();
   conditionSuggestion.request();
  }
  if(index===1){
   titleMatches=listingEmojiMatches(title.value.trim());
   previewTitleIcon();
  }else syncProgress();
  $('#wizardStepCount').textContent=`Step ${index+1} of ${steps.length}`;
  backButton.disabled=index===0;
  const final=index===steps.length-1;
  $('#wizardNextLabel').textContent=final?(old?preferenceText.saveChanges:'Publish item'):'Next';
  $('#wizardNextArrow').hidden=final;
  form.scrollTop=0;steps[index].querySelector('h3').focus({preventScroll:true});
 }
 function hasListingImage(){
  return Boolean(photo||(icon&&(iconChosen||suggestedFor===title.value.trim())));
 }
 function previewTitleIcon(){
  if(!hasListingImage()){
   const value=title.value.trim();
   icon='';
   void titleIcon(value).then(suggested=>{
    if(!form.isConnected||!itemDialog.open||step!==1||title.value.trim()!==value||
       hasListingImage()||preparing||!pickerPanel.hidden)return;
    suggestedFor=value;
    icon=suggested;
    preview();
   });
  }
  preview();
 }
 function preview(){
  const visual=$('#listingVisual');
  if(photo)visual.innerHTML=`<img alt="Item photo preview" src="data:image/jpeg;base64,${esc(photo)}">`;
  else if(icon)visual.innerHTML=`<button type="button" class="quiet wizard-preview-icon" aria-label="Selected icon. Show image options" aria-controls="listingImageHelp" aria-expanded="false">${esc(icon)}</button>`;
  else visual.innerHTML=step===1?'<p class="wizard-preview-loading" role="status">Finding an icon…</p>':'';
  imageHelp.hidden=true;
  const iconPreview=$('.wizard-preview-icon');
  if(iconPreview)iconPreview.onclick=()=>{
   imageHelp.hidden=!imageHelp.hidden;
   iconPreview.setAttribute('aria-expanded',String(!imageHelp.hidden));
  };
  $('#listingPhotoLabel').textContent=photo?'Replace photo':'Use a photo instead';
  $('#useListingImageLabel').textContent=photo?'Use this photo':'Use this icon';
  chooseIcon.firstElementChild.textContent=photo||icon?'Change icon':'Choose an icon';
  syncProgress();
 }
 const pickerPanel=$('#listingIconPicker'),chooseIcon=$('#chooseListingIcon');
 const picker=listingEmojiPicker(pickerPanel,closePicker);
 function showPane(panel,trigger,open){
  header.hidden=form.hidden=open;
  syncNextHint();
  footer.hidden=open&&panel!==pickerPanel;
  panel.hidden=!open;
  trigger.setAttribute('aria-expanded',String(open));
  itemDialog.setAttribute('aria-labelledby',open?panel.getAttribute('aria-labelledby'):'itemTitle');
 }
 const contactPhone=listingPhoneField(itemDialog,old?.contact_phone||me.contributor?.contact_phone||'',showPane,syncProgress);
 chooseIcon.onclick=()=>{
  if(preparing||!pickerPanel.hidden)return;
  showPane(pickerPanel,chooseIcon,true);
  pickerPanel.querySelector('.listing-picker-content').scrollTop=0;
  picker.open(titleMatches,icon);
  nextButton.disabled=$('#confirmListingIcon').hidden;
  $('#closeListingPicker').focus({preventScroll:true});
 };
 function closePicker(selected){
  showPane(pickerPanel,chooseIcon,false);
  nextButton.disabled=false;
  chooseIcon.focus({preventScroll:true});
  if(selected){icon=selected;iconChosen=true;photo=null;$('#listingPhoto').value='';preview()}
  else previewTitleIcon();
 }
 $('#closeListingPicker').onclick=()=>closePicker();
 $('#listingIconSearch').onkeydown=event=>{
  if(event.key==='Enter'&&!event.isComposing)event.preventDefault();
 };
 function pauseNavigation(paused){
  backButton.disabled=paused||step===0;
  nextButton.disabled=paused;
  if(quickSave)quickSave.disabled=paused;
 }
 $('#listingPhoto').onchange=async event=>{
  const file=event.target.files?.[0];if(!file)return;
  preparing=true;pauseNavigation(true);$('#chooseListingIcon').disabled=true;showError('');syncProgress();
  try{const encoded=await compressListingPhoto(file);if(!form.isConnected||!itemDialog.open)return;photo=encoded;icon='';preview()}
  catch(err){if(form.isConnected)showError(err.message)}
  finally{
   preparing=false;
   if(form.isConnected&&itemDialog.open){
    pauseNavigation(false);chooseIcon.disabled=false;event.target.value='';
    if(hasListingImage())syncProgress();
    else previewTitleIcon();
   }
  }
 };
 form.onchange=event=>{
  if(event.target.name!=='priceMode')return;
  priceMode=event.target.value;
  const paid=priceMode==='paid';
  $('#listingPriceLabel').hidden=!paid;
  if(paid)lastPrice=price.value='';
  priceHint.hidden=true;
  showError('');
  syncProgress();
 };
 form.addEventListener('input',event=>{
  syncProgress();
  if(event.target===title&&title.validity.valid)showError('');
 });
 form.addEventListener('focusin',()=>requestAnimationFrame(keepWizardFieldVisible));
 $('#closeItemWizard').onclick=()=>itemDialog.close();
 const goBack=()=>{if(!loading&&!preparing&&step>0)showStep(step-1)};
 backButton.onclick=()=>pickerPanel.hidden?goBack():closePicker();
 nextButton.onclick=event=>{
  if(pickerPanel.hidden)return;
  event.preventDefault();
  $('#confirmListingIcon').click();
  if(pickerPanel.hidden)form.requestSubmit();
 };
 let touchStart=null;
 form.addEventListener('touchstart',event=>{
  touchStart=null;
  if(event.touches.length!==1||event.target.closest('input, textarea, select, label, button, [contenteditable]'))return;
  const {identifier,clientX,clientY}=event.touches[0];
  touchStart={identifier,clientX,clientY,time:event.timeStamp};
 },{passive:true});
 form.addEventListener('touchcancel',()=>{touchStart=null},{passive:true});
 form.addEventListener('touchend',event=>{
  const start=touchStart;
  touchStart=null;
  if(!start||event.timeStamp-start.time>750||loading||preparing||window.BAG_DAY_VIEWPORT?.gesturesBlocked())return;
  const touch=[...event.changedTouches].find(touch=>touch.identifier===start.identifier);
  if(!touch)return;
  const x=touch.clientX-start.clientX,y=touch.clientY-start.clientY;
  if(Math.abs(x)<52||Math.abs(x)<1.6*Math.abs(y)||String(window.getSelection()))return;
  if(x>0)goBack();
  else if(step<steps.length-1)form.requestSubmit();
 },{passive:true});
 function valid(index,report=false){
  if(index===0){
   const length=titleLength(title.value.trim());
   const feedback=length<TITLE_MIN?`Enter at least ${TITLE_MIN} characters for the item name.`:
    length>TITLE_MAX?`Enter no more than ${TITLE_MAX} characters for the item name.`:'';
   title.setCustomValidity(feedback);
   if(report&&feedback){
    if(length<TITLE_MIN){
     listingNotice('Add to your item name',`Your title needs at least ${TITLE_MIN} characters. Try adding the condition, year or colour.`,()=>{
      title.focus({preventScroll:true});
      requestAnimationFrame(keepWizardFieldVisible);
     });
    }else{showError(feedback);title.focus()}
   }
   return !feedback;
  }
  if(index===3){
   const missing=!category.value?category:!condition.value?condition:null;
   if(missing){
    if(report){showError(missing===category?preferenceText.chooseCategory:preferenceText.requireCondition);missing.focus()}
    return false;
   }
  }
  if(index===1&&!hasListingImage())return false;
  if(index===2&&!priceMode){
   if(report){
    showError('Choose Free or Set a price.');
    form.querySelector('input[name="priceMode"]').focus();
   }
   return false;
  }
  price.required=priceMode==='paid';
  price.setCustomValidity(price.required&&price.value&&(!priceDigits.test(price.value)||Number(price.value)<1||Number(price.value)>MAX_ASKING_PRICE)?`Enter a whole price from €1 to ${euroPrice.format(MAX_ASKING_PRICE)}.`:'');
  if(index===steps.length-1)contactPhone(report);
  return [...steps[index].querySelectorAll('input,select,textarea')].every(input=>{
   const hidden=input.closest('[hidden]');
   if(hidden&&hidden!==steps[index]&&steps[index].contains(hidden))return true;
   return report?input.reportValidity():input.validity.valid;
  });
 }
 form.onsubmit=event=>{
  event.preventDefault();
  if(loading||preparing)return;
  if(step===steps.length-1)return saveListing();
  if(valid(step,true))showStep(step+1);
 };
 if(quickSave)quickSave.onclick=()=>saveListing(false,quickSave);
 async function saveListing(withoutPhoto=false,submitButton=nextButton){
  if(loading||preparing)return;
  const missing=steps.findIndex((_,index)=>!valid(index));
  if(missing!==-1){
   if(missing!==step)showStep(missing);
   valid(missing,true);
   return;
  }
  loading=true;pauseNavigation(true);showError('');
  const submitLabel=submitButton===quickSave?quickSave:$('#wizardNextLabel'),previousLabel=submitLabel.textContent;
  submitLabel.textContent=preferenceText.saving;
  const values=Object.fromEntries(new FormData(form));
  const body={title:values.title,category_id:values.category_id,item_condition:values.item_condition,description:values.description,locality_id:values.locality_id,contact_phone:contactPhone(),asking_price:priceMode==='free'?0:Number(price.value),item_emojis:icon,photo_jpeg:photo,...collectAttributes(),...(old?{revision:old.revision,external_url:old.external_url||undefined}:{item_id:reservation.item_id,reservation:reservation.reservation})};
  if(withoutPhoto){
   body.publish_without_photo=true;
   body.photo_jpeg=null;
  }
  try{
   if(!body.photo_jpeg&&!body.item_emojis)body.item_emojis=await titleIcon(values.title.trim());
   if(!form.isConnected||!itemDialog.open)return;
   track('reuse_item_submit',{operation:old?'edit':'create',...contactStats(body)});
   const result=await request('/reuse/items'+(old?'/'+encodeURIComponent(old.item_id):''),{method:old?'PATCH':'POST',body});
   itemDialog.close();
   message(result.publication_pending?'Your item is saved. Its public update is pending.':'');
   await refreshMe();renderAccountStatus();await feed({quiet:true});
  }catch(err){
   failed(old?'edit':'create',err);
   if(!itemDialog.open)message(err.message);
   else if(err.code==='REUSE_LISTING_LIMIT'||(err.code==='REUSE_RULE'&&/active listing limit/i.test(err.message))){
    listingLimitNotice(()=>submitButton.focus());
   }else if(err.code==='SELLER_ALIAS_REQUIRED'){
    void profile.chooseBeforeListing();
   }else if(err.code==='MODERATION_OUTAGE'&&!withoutPhoto){
    listingNotice('Photo checks unavailable',
     photo?err.message+' Bag Day will use a stock icon instead.':err.message,
     ()=>submitButton.focus(),{label:'Post without photo',run:()=>saveListing(true,submitButton)});
   }else showError(err.message);
  }
  finally{loading=false;pauseNavigation(false);submitLabel.textContent=previousLabel}
 }
 disposeItemForm=()=>{
  hintListeners.abort();showNextHint(null);picker.disconnect();
  categorySuggestion.stop();conditionSuggestion.stop();
 };
 preview();if(!itemDialog.open)itemDialog.showModal();showStep(0);
 categorySuggestion.request();conditionSuggestion.request();
}
loginDialog.addEventListener('cancel',()=>{track('reuse_signin_cancel');afterLogin=null});
$('#signin').onclick=()=>signIn(reloadFeed);
$('#myProfile').onclick=()=>profile.open();
async function signOutAccount(){return run(async()=>{
 sharing.reset();
 detailsDialog.close();itemDialog.close();
 await request('/auth/public/logout',{method:'POST',body:{}});
 $('#sellerProfileDialog').close();
 accountRequest++;
 try{localStorage.setItem('bag-day-account-refresh',String(Date.now()))}catch{}
 track('reuse_signout');
 me=null;onlyMine=false;
 if($('#onlyMyItems'))$('#onlyMyItems').checked=false;
 account();renderAccountStatus();message('');reloadFeed();
})}
$('#closeSignin').onclick=()=>{track('reuse_signin_cancel');afterLogin=null;loginDialog.close()};
async function start(){
 const linked=sellerSelection?null:new URLSearchParams(location.search).get('item');
 const accountLink=location.hash==='#mine'||location.hash==='#join';
 try{
 const [ls]=await Promise.all([request('/public/reuse/localities'),refreshMe()]);
 catalogueReady=true;
 localities=ls.items.sort((a,b)=>a.name.localeCompare(b.name,'en'));
 let saved='';try{saved=localStorage.getItem('bag-day-locality-v1')||''}catch{}
 preferredLocality=matchLocality(saved,localities,window.WASTE_DATA?.localities||[])?.locality_id||localities.find(l=>l.locality_id===me?.contributor?.locality_id)?.locality_id||'';
 homeListingLocality=preferredLocality;
 locality=preferredLocality;allLocalities=true;gpsLocality='';useGpsLocality=true;page=0;locationHint='';renderSponsors();
 if(accountLink&&me)onlyMine=true;
 await browse({prompt:!linked&&!accountLink&&!sellerSelection});
 if(linked){const {items}=await request('/public/reuse/items?'+new URLSearchParams({item_id:linked,limit:'1'}));if(items[0])openDetails(items[0]);else{message('This listing is no longer available.');showFirstPreferences()}}
 if(accountLink&&!me&&!sellerSelection)await setOnlyMine(true);
 }catch{
  if(!$('#feed'))await browse({prompt:!linked&&!accountLink,load:false});
  $('#feed').innerHTML=`<div class="empty" lang="${preferences.language}"><h3>${esc(preferenceText.error)}</h3><button id="retry" type="button">${esc(preferenceText.retry)}</button></div>`;
  $('#retry').onclick=start;
 }
}
const sponsorDock=$('#sponsorDock'),sponsorPanel=$('#sponsorPanel');
function sizeDock(){sponsorDock.hidden=sponsorPanel.hidden;document.documentElement.style.setProperty('--sponsor-dock-height',sponsorDock.hidden?'0px':sponsorDock.getBoundingClientRect().height+'px')}
new MutationObserver(sizeDock).observe(sponsorPanel,{attributes:true,attributeFilter:['hidden'],childList:true});
new MutationObserver(sizeDock).observe(itemDialog,{attributes:true,attributeFilter:['open']});
if(window.ResizeObserver)new ResizeObserver(sizeDock).observe(sponsorDock);
window.addEventListener('bag-day-sponsors-ready',sizeDock);window.addEventListener('resize',sizeDock);
const viewport=window.visualViewport;
function keepWizardFieldVisible(){
 const field=document.activeElement,form=itemDialog.querySelector('#itemForm');
 if(!itemDialog.open||!form?.contains(field)||!field.matches('input:not([type="file"]),textarea'))return;
 const input=field.getBoundingClientRect(),scrollport=form.getBoundingClientRect(),gap=6;
 if(input.bottom+gap>scrollport.bottom)form.scrollTop+=input.bottom+gap-scrollport.bottom;
 else if(input.top-gap<scrollport.top)form.scrollTop+=input.top-gap-scrollport.top;
}
function fitViewport(){const root=document.documentElement,layout=window.BAG_DAY_VIEWPORT?.layout()||{height:window.innerHeight,width:window.innerWidth,top:0,left:0};root.classList.toggle('short-viewport',layout.height<=450);root.style.setProperty('--usable-height',layout.height+'px');root.style.setProperty('--usable-width',layout.width+'px');root.style.setProperty('--viewport-top',layout.top+'px');root.style.setProperty('--viewport-left',layout.left+'px');sizeDock();requestAnimationFrame(keepWizardFieldVisible)}
window.addEventListener('resize',fitViewport);if(viewport){viewport.addEventListener('resize',fitViewport);viewport.addEventListener('scroll',fitViewport)}fitViewport();
function refreshVisibleState(){
 renderSponsors();refreshDeletionCountdowns();
 if(document.hidden||!$('#feed'))return;
 if(sellerSelection){if(!sellerLookup)void feed({quiet:true});return}
 if(!detailsDialog.open&&!itemDialog.open&&!loginDialog.open&&!preferencesDialog.open&&!filteredItemsDialog.open&&!$('#listingHelpDialog').open&&!$('#sellerShareDialog').open&&!window.BAG_DAY_VIEWPORT?.gesturesBlocked()&&!document.activeElement?.matches('input,textarea,select'))run(()=>feed({quiet:true}));
}
window.addEventListener('pagehide',()=>{
 feedRequest++;
 sellerLookup?.abort();sellerLookup=null;
 window.BAG_DAY_SPONSORS?.setSellerMatchId?.(null);
 sharing.reset();
});
window.addEventListener('pageshow',event=>{
 if(event.persisted){
  const restoredBypass=readFilterBypass(bypassFilters);
  const switchChanged=restoredBypass!==bypassFilters;
  bypassFilters=restoredBypass;
  if(sellerSelection){clearSeller({focus:false});return}
  const search=$('#listingTitleQuery');
  if(search)search.value='';
  if(switchChanged||titleQuery){
   titleQuery='';reloadFeed();return;
  }
 }
 refreshVisibleState();
});
document.addEventListener('visibilitychange',()=>{
 if(document.hidden){clearOnVisible=!!sellerSelection;return}
 if(clearOnVisible&&sellerSelection){clearSeller({focus:false});return}
 clearOnVisible=false;
 refreshVisibleState();
});
setInterval(refreshVisibleState,60000);
itemDialog.addEventListener('close',()=>{
 if(itemDialog.open)return;
 disposeItemForm();
 disposeItemForm=()=>{};
});
itemDialog.addEventListener('cancel',event=>{
 event.preventDefault();
 itemDialog.querySelector('.wizard-pane:not([hidden]) .bag-close')?.click();
});
detailsDialog.addEventListener('close',()=>{if(!itemDialog.open&&new URLSearchParams(location.search).has('item'))showFirstPreferences()});
$('#closeListingVisual').onclick=()=>$('#listingVisualDialog').close();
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

window.addEventListener('pageshow',event=>{if(event.persisted)refreshMe().catch(e=>message(e.message))});
window.addEventListener('storage',e=>{
 if(e.key!=='bag-day-account-refresh')return;
 sharing.setOwner(null);
 refreshMe().then(()=>{renderAccountStatus();reloadFeed()}).catch(e=>message(e.message));
});
