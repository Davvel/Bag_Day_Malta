import {CATEGORIES} from './listing-preference-options.mjs?v=1.1.487';

// Track suggestions separately from values chosen or already saved by the seller.
export function bindCategorySuggestion({title,category,notice,change,active,lookup,onUpdate}) {
 let source = category.value ? 'seller' : '';
 let observedTitle = title.value.trim();
 let pendingTimer, generation = 0;
 const lookups = new Map();

 function showSuggested(show) { notice.hidden = !show; }
 function changedTitle() {
  const value = title.value.trim();
  if (value === observedTitle) return false;
  observedTitle = value;
  generation++;
  clearTimeout(pendingTimer);
  if (source === 'ai') {
   category.value = '';
   source = '';
   showSuggested(false);
   onUpdate();
  }
  return true;
 }
 function suggest() {
  clearTimeout(pendingTimer);
  pendingTimer=undefined;
  const value = observedTitle, current = generation;
  if (!value || source === 'seller' || !active()) return;
  if (!lookups.has(value)) lookups.set(value,Promise.resolve().then(()=>lookup(value)).catch(()=>null));
  void lookups.get(value).then(id => {
   if (generation !== current || observedTitle !== title.value.trim() || source === 'seller' || !active()) return;
   if (typeof id !== 'string' || id === 'other' || !Object.hasOwn(CATEGORIES,id)) return;
   category.value = id;
   source = 'ai';
   showSuggested(true);
   onUpdate();
  });
 }
 function queue() {
  if (changedTitle()) pendingTimer = setTimeout(suggest,700);
 }
 title.addEventListener('input',event=>{if (!event.isComposing) queue()});
 title.addEventListener('compositionend',queue);
 title.addEventListener('blur',()=>{
  if (changedTitle() || pendingTimer) suggest();
  pendingTimer=undefined;
 });
 category.addEventListener('change',()=>{
  clearTimeout(pendingTimer);
  generation++;
  source = category.value ? 'seller' : '';
  showSuggested(false);
  onUpdate();
 });
 change.onclick=()=>category.focus();
 return ()=>{clearTimeout(pendingTimer);generation++};
}
