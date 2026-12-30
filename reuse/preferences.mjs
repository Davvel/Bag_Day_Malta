import {esc} from './client.mjs?v=1.1.487';
import {CATEGORIES, CONDITIONS, LISTING_LANGUAGES, SORT_OPTIONS} from './listing-preference-options.mjs?v=1.1.494';
import {preferencesCopy, preferencesLanguage} from './preferences-copy.mjs?v=1.1.494';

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

export function createPreferences(dialog, onSave) {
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

 function remember(value) {
  saved = sanitizePreferences({...value,promptSeen:true});
  try { localStorage.setItem(PREFERENCE_KEY,JSON.stringify(saved)); }
  catch { storageUnavailable = true; }
  onSave();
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
    <label>${esc(copy.offer)}<select name="offer"><option value="all">${esc(copy.offerAll)}</option><option value="free">${esc(copy.offerFree)}</option></select></label>
    <fieldset class="preference-disclosure"><legend class="visually-hidden">${esc(copy.category)}</legend><details><summary>${esc(copy.category)} <span class="preference-selection"></span><span class="preference-chevron" aria-hidden="true"></span></summary>
     <div class="preference-choices">${checkedOptions('categoryIds',CATEGORIES)}</div></details></fieldset>
    <fieldset class="preference-disclosure"><legend class="visually-hidden">${esc(copy.condition)}</legend><details><summary>${esc(copy.condition)} <span class="preference-selection"></span><span class="preference-chevron" aria-hidden="true"></span></summary>
     <div class="preference-choices">${checkedOptions('conditionIds',CONDITIONS)}</div></details></fieldset>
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
 return {copy,language,label,open,setSort,get sort(){return sort},get saved(){return saved},get storageUnavailable(){return storageUnavailable}};
}
