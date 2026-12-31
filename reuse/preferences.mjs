import {esc} from './client.mjs?v=1.1.496';
import {CATEGORIES, CONDITIONS, LISTING_LANGUAGES, SORT_OPTIONS} from './listing-preference-options.mjs?v=1.1.494';
import {preferencesCopy, preferencesLanguage} from './preferences-copy.mjs?v=1.1.527';

export const PREFERENCE_KEY = 'bagday.giveOrSell.preferences.v1';
export const SORT_KEY = 'bagday.giveOrSell.sort.v1';
export const defaults = () => ({promptSeen:false,offer:'all',categoryIds:[],conditionIds:[]});

export function sanitizePreferences(value) {
 const data = value && typeof value === 'object' ? value : {};
 const ids = (values, options) => Array.isArray(values) ?
  [...new Set(values.filter(id => typeof id === 'string' && Object.hasOwn(options,id)))] : [];
 return {
  promptSeen:data.promptSeen === true,
  offer:data.offer === 'free' ? 'free' : 'all',
  categoryIds:ids(data.categoryIds,CATEGORIES),
  conditionIds:ids(data.conditionIds,CONDITIONS)
 };
}

export const hasFilters = ({offer,categoryIds,conditionIds}) =>
 Boolean(offer !== 'all' || categoryIds.length || conditionIds.length);

export function createPreferences(dialog, onSave, seller, onApply = () => {}) {
 const requested = new URLSearchParams(location.search).get('lang');
 const language = LISTING_LANGUAGES.includes(requested) ? requested : preferencesLanguage();
 const copy = preferencesCopy[language], labelIndex = LISTING_LANGUAGES.indexOf(language);
 const label = (options,id) => options[id]?.[labelIndex] || '';
 let saved = defaults(), sort = 'newest', storageUnavailable = false, firstVisit = false, closingFromBack = false;
 try {
  const storedSort = localStorage.getItem(SORT_KEY);
  if (SORT_OPTIONS.includes(storedSort)) sort = storedSort;
  const serialized = localStorage.getItem(PREFERENCE_KEY);
  if (serialized) {
   let stored;
   try { stored = JSON.parse(serialized); } catch {}
   saved = sanitizePreferences(stored);
   if (stored && !SORT_OPTIONS.includes(storedSort) && SORT_OPTIONS.includes(stored.sort)) {
    sort = stored.sort;
    localStorage.setItem(SORT_KEY,sort);
   }
   if (stored && (Object.hasOwn(stored,'keywords') || Object.hasOwn(stored,'sort'))) {
    localStorage.setItem(PREFERENCE_KEY,JSON.stringify(saved));
   }
  }
 } catch { storageUnavailable = true; }

 function remember(value, notify=true) {
  saved = sanitizePreferences({...value,promptSeen:true});
  try { localStorage.setItem(PREFERENCE_KEY,JSON.stringify(saved)); }
  catch { storageUnavailable = true; }
  if(notify)onSave();
 }
 function checkedOptions(name, options) {
  return Object.keys(options).map(id => `<label class="preference-check"><input type="checkbox" name="${name}" value="${id}">${esc(label(options,id))}</label>`).join('');
 }
 function setSort(value) {
  if (!SORT_OPTIONS.includes(value) || sort === value) return;
  sort = value;
  try { localStorage.setItem(SORT_KEY,sort); }
  catch { storageUnavailable = true; }
 }
 function fill(form, values) {
  const fields = form.elements;
  fields.offer.value = values.offer;
  for (const field of form.querySelectorAll('input[type="checkbox"]')) {
   field.checked = values[field.name].includes(field.value);
  }
  syncClearButtons(form);
 }
 function syncClearButtons(form) {
  for (const row of form.querySelectorAll('.preference-field-row')) {
   const button = row.querySelector('button');
   const selection = row.querySelector('.preference-selection');
   if (selection) {
    const count = row.querySelectorAll('input:checked').length;
    selection.textContent = count ? String(count) : copy.any;
    button.hidden = count === 0;
   } else {
    button.hidden = form.elements.offer.value === 'all';
   }
  }
 }
 const clearButton = label => `<button type="button" class="bag-close" aria-label="${esc(label)}" title="${esc(label)}" hidden></button>`;
 function close() { dialog.close(); }
 function open({first = false} = {}) {
  if(dialog.open) return;
  firstVisit = first;
  const initialSeller=seller?.value()||'';
  dialog.lang = language;
  dialog.innerHTML = `<header class="bagday-dialog-header"><h2 id="preferencesTitle">${esc(first?copy.firstTitle:copy.panelTitle)}</h2>
   <button type="button" class="bag-close" aria-label="${esc(copy.close)}"></button></header>
   <form id="preferencesForm">
   <div class="reuse-dialog-body preference-fields">
    ${first?`<p>${esc(copy.intro)}</p>`:''}
    <fieldset id="ordinaryPreferenceFields" class="ordinary-preference-fields"><legend class="visually-hidden">${esc(copy.panelTitle)}</legend>
    <div class="preference-field-row preference-offer-row"><label>${esc(copy.offer)}<select name="offer"><option value="all">${esc(copy.offerAll)}</option><option value="free">${esc(copy.offerFree)}</option></select></label>${clearButton(copy.clearOffer)}</div>
    <div class="preference-field-row"><fieldset class="preference-disclosure"><legend class="visually-hidden">${esc(copy.category)}</legend><details><summary>${esc(copy.category)} <span class="preference-selection"></span><span class="preference-chevron" aria-hidden="true"></span></summary>
     <div class="preference-choices">${checkedOptions('categoryIds',CATEGORIES)}</div></details></fieldset>${clearButton(copy.clearCategory)}</div>
    <div class="preference-field-row"><fieldset class="preference-disclosure"><legend class="visually-hidden">${esc(copy.condition)}</legend><details><summary>${esc(copy.condition)} <span class="preference-selection"></span><span class="preference-chevron" aria-hidden="true"></span></summary>
     <div class="preference-choices">${checkedOptions('conditionIds',CONDITIONS)}</div></details></fieldset>${clearButton(copy.clearCondition)}</div>
    </fieldset>
    ${seller?`<div class="seller-filter-divider" aria-hidden="true">OR</div>
     <label for="sellerQuery">Seller</label><div class="seller-search-field">
      <input id="sellerQuery" type="text" placeholder="Exact username or mobile number" maxlength="100"
       autocomplete="off" autocorrect="off" autocapitalize="none" spellcheck="false" value="${esc(initialSeller)}">
      <button id="clearSeller" type="button" class="bag-close" aria-label="Clear seller" hidden></button></div>`:''}
    ${storageUnavailable?`<p class="notice">${esc(copy.storage)}</p>`:''}
   </div>
   <footer class="form-actions preferences-actions">
    <button type="submit">${esc(copy.save)}</button><button type="button" class="quiet" data-dismiss>${esc(first?copy.skip:copy.cancel)}</button>
    ${first?'':`<button type="button" class="quiet" data-reset>${esc(copy.reset)}</button>`}
   </footer></form>`;
  const form = dialog.querySelector('form');
  fill(form, saved);
  form.onchange = () => syncClearButtons(form);
  for (const row of form.querySelectorAll('.preference-field-row')) {
   const select = row.querySelector('select');
   row.querySelector('button').onclick = () => {
    if (select) select.value = 'all';
    else for (const field of row.querySelectorAll('input:checked')) field.checked = false;
    syncClearButtons(form);
    (select || row.querySelector('summary')).focus({preventScroll:true});
   };
  }
  dialog.querySelector('.bagday-dialog-header .bag-close').onclick = close;
  form.querySelector('[data-dismiss]').onclick = close;
  const reset = form.querySelector('[data-reset]');
  if (reset) reset.onclick = () => fill(form,defaults());
  const sellerField=form.querySelector('#sellerQuery');
  if(sellerField){
   const group=form.querySelector('#ordinaryPreferenceFields');
   const clear=form.querySelector('#clearSeller');
   const update=()=>{
    const active=!!sellerField.value.trim();
    group.disabled=group.inert=active;
    if(reset)reset.disabled=active;
    clear.hidden=!sellerField.value;
   };
   sellerField.oninput=update;
   clear.onclick=()=>{
    if(initialSeller){seller.clear();return}
    sellerField.value='';update();sellerField.focus();
   };
   update();
  }
  form.onsubmit = event => {
   event.preventDefault();
   const value=sellerField?.value.trim()||'';
   if(value){
    if(!saved.promptSeen)remember(saved,false);
    close();
    seller.apply(value,{unchanged:value===initialSeller,preferencesChanged:false});
    onApply();
    return;
   }
   const data = new FormData(form);
   const next=sanitizePreferences({promptSeen:true,offer:data.get('offer'),categoryIds:data.getAll('categoryIds'),conditionIds:data.getAll('conditionIds')});
   if(initialSeller){
    const changed=JSON.stringify(next)!==JSON.stringify(saved);
    if(changed)remember(next,false);
    close();
    seller.apply('',{preferencesChanged:changed});
    onApply();
    return;
   }
   remember(next);
   close();
   onApply();
  };
  if (first) history.pushState({...history.state,giveOrSellPreferences:true},'');
  dialog.showModal();
 }
 window.addEventListener('popstate', () => {
  if (dialog.open && firstVisit && !history.state?.giveOrSellPreferences) {
   closingFromBack = true;
   close();
  }
 });
 dialog.addEventListener('close', () => {
  if (firstVisit && !saved.promptSeen) remember(defaults());
  if (firstVisit && !closingFromBack && history.state?.giveOrSellPreferences) history.back();
  firstVisit = false;
  closingFromBack = false;
 });
 return {copy,language,label,open,setSort,get sort(){return sort},get saved(){return saved},get storageUnavailable(){return storageUnavailable}};
}
