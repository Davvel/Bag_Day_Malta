import {esc} from './client.mjs?v=1.1.453';

const phoneNumbers=globalThis.libphonenumber;
const parse=(value,country)=>phoneNumbers.parsePhoneNumberFromString(value,{defaultCountry:country,extract:false});
const compact=value=>value.trim().replace(/[\s().-]/g,'').replace(/^00/,'+');
const regionNames=new Intl.DisplayNames(['en'],{type:'region'});
const codeFor=country=>phoneNumbers.getCountryCallingCode(country);
const countries=phoneNumbers.getCountries().map(id=>({id,name:regionNames.of(id),code:codeFor(id)})).sort((a,b)=>a.name.localeCompare(b.name,'en'));
const byCountry=new Map(countries.map(country=>[country.id,country]));
const codes=new Set(countries.map(country=>country.code));

export function listingPhone(value,country='MT'){
 const cleaned=compact(value);
 if(!cleaned)return {error:'Enter a phone number.'};
 if(!/^\+?\d+$/.test(cleaned))return {error:'Use digits and a country code.'};
 const code=codeFor(country);
 if(cleaned.startsWith('+')){
  const typed=[1,2,3].map(length=>cleaned.slice(1,1+length)).find(prefix=>codes.has(prefix));
  if(typed&&typed!==code)return {error:`This number starts with +${typed}. Choose its country.`};
 }
 const parsed=parse(cleaned,country);
 if(!parsed?.isPossible()||parsed.countryCallingCode!==code){
  return {error:country==='MT'?'Enter an 8-digit Maltese number.':'Enter a complete number for the selected country.'};
 }
 return {number:parsed.number};
}

export function listingPhoneField(dialog,saved,showPane,onChange){
 const input=dialog.querySelector('#phone');
 const trigger=dialog.querySelector('#listingCountry');
 const warning=dialog.querySelector('#listingPhoneWarning');
 const panel=dialog.querySelector('#listingCountryPicker');
 const search=panel.querySelector('#listingCountrySearch'),list=panel.querySelector('#listingCountryList');
 const initial=parse(compact(saved),'MT');
 let country=initial?.country||countries.find(entry=>entry.code===initial?.countryCallingCode)?.id||'MT';
 function updateCountry(){
  const entry=byCountry.get(country);
  trigger.querySelector('.listing-country-flag').textContent=String.fromCodePoint(
   ...Array.from(entry.id,letter=>0x1f1e6+letter.charCodeAt(0)-65)
  );
  trigger.querySelector('.listing-country-name').textContent=entry.name;
  trigger.querySelector('strong').textContent='+'+entry.code;
  trigger.setAttribute('aria-label',`Phone country: ${entry.name} +${entry.code}`);
 }
 function value(showWarning=false){
  const result=listingPhone(input.value,country);
  input.setCustomValidity(result.error||'');
  if(showWarning){
   warning.textContent=input.value.trim()?result.error||'':'';
   warning.hidden=!warning.textContent;
  }
  return result.number;
 }
 function render(){
  const query=search.value.trim().toLocaleLowerCase('en');
  const order=[byCountry.get('MT'),...countries.filter(entry=>entry.id!=='MT')];
  const filtered=order.filter(entry=>entry.name.toLocaleLowerCase('en').includes(query)||entry.id.toLowerCase()===query||('+'+entry.code).includes(query));
  list.innerHTML=filtered.map(entry=>`<button type="button" class="quiet" data-country="${entry.id}" aria-pressed="${country===entry.id}"><span>${esc(entry.name)}</span><strong>+${entry.code}</strong></button>`).join('')||'<p class="field-hint">No matching countries.</p>';
 }
 function close(){
  showPane(panel,trigger,false);
  trigger.focus({preventScroll:true});
 }
 trigger.onclick=()=>{
  search.value='';
  showPane(panel,trigger,true);
  render();
  list.scrollTop=0;
  panel.querySelector('.bag-close').focus({preventScroll:true});
 };
 panel.querySelector('.bag-close').onclick=close;
 search.oninput=()=>{render();list.scrollTop=0};
 list.onclick=event=>{
  const button=event.target.closest('button[data-country]');
  if(!button)return;
  country=button.dataset.country;
  const typed=compact(input.value);
  const parsed=typed.startsWith('+')?parse(typed,country):null;
  if(parsed?.countryCallingCode===codeFor(country))input.value=parsed.formatNational();
  updateCountry();
  value(true);
  onChange();
  close();
 };
 input.addEventListener('input',()=>value(true));
 input.value=initial?.formatNational()||saved;
 updateCountry();
 value();
 return value;
}
