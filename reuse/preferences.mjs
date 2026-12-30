import {esc} from './client.mjs?v=1.1.487';
import {CATEGORIES, CONDITIONS, LISTING_LANGUAGES, SORT_OPTIONS} from './listing-preference-options.mjs?v=1.1.487';
import {preferencesCopy, preferencesLanguage} from './preferences-copy.mjs?v=1.1.487';

export const PREFERENCE_KEY = 'bagday.giveOrSell.preferences.v1';
export const defaults = () => ({promptSeen:false,keywords:'',offer:'all',categoryIds:[],conditionIds:[],sort:'newest'});

export function sanitizePreferences(value) {
 const data = value && typeof value === 'object' ? value : {};
 const ids = (values, options) => Array.isArray(values) ?
  [...new Set(values.filter(id => typeof id === 'string' && Object.hasOwn(options,id)))] : [];
 return {
  promptSeen:data.promptSeen === true,
  keywords:typeof data.keywords === 'string' ? data.keywords.replace(/\0/g,'').trim().slice(0,80) : '',
  offer:data.offer === 'free' ? 'free' : 'all',
  categoryIds:ids(data.categoryIds,CATEGORIES),
  conditionIds:ids(data.conditionIds,CONDITIONS),
  sort:SORT_OPTIONS.includes(data.sort) ? data.sort : 'newest'
 };
}

export const hasFilters = ({keywords,offer,categoryIds,conditionIds}) =>
 Boolean(keywords || offer !== 'all' || categoryIds.length || conditionIds.length);

export function createPreferences(dialog, onSave) {
 const requested = new URLSearchParams(location.search).get('lang');
 const language = LISTING_LANGUAGES.includes(requested) ? requested : preferencesLanguage();
 const copy = preferencesCopy[language], labelIndex = LISTING_LANGUAGES.indexOf(language);
 const label = (options,id) => options[id]?.[labelIndex] || '';
 let saved = defaults(), storageUnavailable = false, firstVisit = false, closingFromBack = false;
 try {
  const serialized = localStorage.getItem(PREFERENCE_KEY);
  if (serialized) {
   try { saved = sanitizePreferences(JSON.parse(serialized)); } catch {}
  }
 } catch { storageUnavailable = true; }

 function remember(value) {
  saved = sanitizePreferences({...value,promptSeen:true});
  try { localStorage.setItem(PREFERENCE_KEY,JSON.stringify(saved)); }
  catch { storageUnavailable = true; }
  onSave();
 }
 function checkedOptions(name, options) {
  return Object.keys(options).map(id => `<label class="preference-check"><input type="checkbox" name="${name}" value="${id}">${esc(label(options,id))}</label>`).join('');
 }
 function choices(values) {
  return values.map(value => `<option value="${value}">${esc(copy[value])}</option>`).join('');
 }
 function fill(form, values) {
  const fields = form.elements;
  fields.keywords.value = values.keywords;
  fields.offer.value = values.offer;
  fields.sort.value = values.sort;
  for (const field of form.querySelectorAll('input[type="checkbox"]')) {
   field.checked = values[field.name].includes(field.value);
  }
  for (const fieldset of form.querySelectorAll('.preference-disclosure')) {
   const update = () => {
    const checked = [...fieldset.querySelectorAll('input:checked')];
    fieldset.querySelector('.preference-selection').textContent = checked.length ? String(checked.length) : copy.any;
   };
   fieldset.onchange = update;
   update();
  }
 }
 function close() { dialog.close(); }
 function open({first = false} = {}) {
  if(dialog.open) return;
  firstVisit = first;
  dialog.lang = language;
  dialog.innerHTML = `<header class="bagday-dialog-header"><h2 id="preferencesTitle">${esc(first?copy.firstTitle:copy.panelTitle)}</h2>
   <button type="button" class="bag-close" aria-label="${esc(copy.close)}"></button></header>
   <form id="preferencesForm">
   <div class="reuse-dialog-body preference-fields">
    ${first?`<p>${esc(copy.intro)}</p>`:''}
    <label>${esc(copy.keywords)}<input type="search" name="keywords" maxlength="80" placeholder="${esc(copy.keywordExample)}"></label>
    <label>${esc(copy.offer)}<select name="offer"><option value="all">${esc(copy.offerAll)}</option><option value="free">${esc(copy.offerFree)}</option></select></label>
    <fieldset class="preference-disclosure"><legend class="visually-hidden">${esc(copy.category)}</legend><details><summary>${esc(copy.category)} <span class="preference-selection"></span><span class="preference-chevron" aria-hidden="true"></span></summary>
     <div class="preference-choices">${checkedOptions('categoryIds',CATEGORIES)}</div></details></fieldset>
    <fieldset class="preference-disclosure"><legend class="visually-hidden">${esc(copy.condition)}</legend><details><summary>${esc(copy.condition)} <span class="preference-selection"></span><span class="preference-chevron" aria-hidden="true"></span></summary>
     <div class="preference-choices">${checkedOptions('conditionIds',CONDITIONS)}</div></details></fieldset>
    <label>${esc(copy.sort)}<select name="sort">${choices(SORT_OPTIONS)}</select></label>
    ${storageUnavailable?`<p class="notice">${esc(copy.storage)}</p>`:''}
   </div>
   <footer class="form-actions preferences-actions">
    <button type="submit">${esc(copy.save)}</button><button type="button" class="quiet" data-dismiss>${esc(first?copy.skip:copy.cancel)}</button>
    ${first?'':`<button type="button" class="quiet" data-reset>${esc(copy.reset)}</button>`}
   </footer></form>`;
  const form = dialog.querySelector('form');
  fill(form, saved);
  dialog.querySelector('.bag-close').onclick = close;
  form.querySelector('[data-dismiss]').onclick = close;
  const reset = form.querySelector('[data-reset]');
  if (reset) reset.onclick = () => fill(form,defaults());
  form.onsubmit = event => {
   event.preventDefault();
   const data = new FormData(form);
   remember({...Object.fromEntries(data),categoryIds:data.getAll('categoryIds'),conditionIds:data.getAll('conditionIds')});
   close();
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
 return {copy,language,label,open,get saved(){return saved},get storageUnavailable(){return storageUnavailable}};
}
