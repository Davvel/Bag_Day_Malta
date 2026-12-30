import assert from 'node:assert/strict';
import test from 'node:test';
import {localityCentres} from '../noticeboard/locality-centres.mjs';
import {localityDistances,selectPreferredItems} from '../reuse/preferred-items.mjs';
import {preferencesLanguage} from '../reuse/preferences-copy.mjs';
import {sanitizePreferences,hasFilters} from '../reuse/preferences.mjs';
import {bindCategorySuggestion} from '../reuse/category-suggestion.mjs';

const listing=(item_id,title,attributes={})=>({item_id,title,category_id:'cars',listing_condition:'like_new',
 asking_price:0,submitted_at:'2026-01-15',delete_at:'2026-02-01',locality_id:'A',...attributes});
const at=Date.parse('2026-01-22');

test('whole title words, AND/OR filters, and totals are calculated before pagination',()=>{
 const feed={items:[
  listing('a','Red car'),listing('b','Red car seat',{category_id:'vehicle_parts'}),
  listing('c','Blue car',{asking_price:25}),listing('d','Red carpet'),listing('e','Red car',{listing_condition:'fair'}),
  listing('f','Red model',{title_translations:{it:'Auto rossa',en:'Red car'}}),
  listing('g','Car',{title_translations:{it:'Rossa'}}),
  listing('h','Red car',{category_id:null,listing_condition:null}),
  listing('old','Red car',{delete_at:'2026-01-01'})
 ]};
 const prefs={at,q:'RED CAR',offer:'free',categoryIds:['cars','furniture'],conditionIds:['like_new'],limit:1};
 const page=selectPreferredItems(feed,prefs);
 assert.equal(page.eligibleTotal,8);
 assert.equal(page.total,2);
 assert.deepEqual(page.items.map(row=>row.item_id),['a']);
 assert.deepEqual(selectPreferredItems(feed,{...prefs,offset:1}).items.map(row=>row.item_id),['f']);
 assert.deepEqual(selectPreferredItems(feed,{q:'Auto rossa',at}).items.map(row=>row.item_id),['f']);
 assert.equal(selectPreferredItems(feed,{at}).total,8);
});

test('sorts free as zero, uses stable ties and falls back when location is missing',()=>{
 const localities=[{locality_id:'A',name:'Żejtun'},{locality_id:'B',name:'Sliema'}];
 const feed={items:[listing('paid','Red car',{asking_price:20}),listing('free','Red car',{locality_id:'B',submitted_at:'2026-01-16'})]};
 assert.deepEqual(selectPreferredItems(feed,{sort:'highest',at}).items.map(row=>row.item_id),['paid','free']);
 assert.deepEqual(selectPreferredItems(feed,{sort:'lowest',at}).items.map(row=>row.item_id),['free','paid']);
 assert.deepEqual(selectPreferredItems(feed,{sort:'nearest',at,distances:localityDistances(localities,localityCentres,'A')}).items.map(row=>row.item_id),['paid','free']);
 assert.equal(selectPreferredItems(feed,{sort:'nearest',at}).sort,'newest');
});

test('oldest first uses the original listing date and preserves tie order before pagination',()=>{
 const feed={items:[
  listing('new','Red car',{submitted_at:'2026-01-19'}),
  listing('old-b','Red car',{submitted_at:'2026-01-08'}),
  listing('old-a','Red car',{submitted_at:'2026-01-08',updated_at:'2026-01-21'}),
  listing('paid','Red car',{submitted_at:'2026-01-06',asking_price:20}),
  listing('other','Carpet',{submitted_at:'2026-01-01'})
 ]};
 const options={at,q:'car',offer:'free'};
 assert.deepEqual(selectPreferredItems(feed,options).items.map(row=>row.item_id),['new','old-a','old-b']);
 assert.deepEqual(selectPreferredItems(feed,{...options,sort:'oldest',limit:2}).items.map(row=>row.item_id),['old-a','old-b']);
 assert.deepEqual(selectPreferredItems(feed,{...options,sort:'oldest',limit:2,offset:2}).items.map(row=>row.item_id),['new']);
});

test('obsolete saved values are discarded and the browser language is resolved',()=>{
 assert.deepEqual(sanitizePreferences({promptSeen:true,categoryIds:['cars','obsolete','cars'],conditionIds:['very_good'],
  offer:'invalid',sort:'invalid',keywords:' car '}),{promptSeen:true,categoryIds:['cars'],conditionIds:[],
  offer:'all'});
 assert.equal(hasFilters(sanitizePreferences({keywords:'car'})),false);
 assert.equal(sanitizePreferences({offer:'sale'}).offer,'all');
 assert.equal(sanitizePreferences({offer:'free'}).offer,'free');
 assert.equal(preferencesLanguage(['fr','mt-MT','en']), 'mt');
 assert.equal(preferencesLanguage(['it-IT']), 'it');
});

test('a late category reply cannot override a seller choice or a closed form',async()=>{
 const title=Object.assign(new EventTarget(),{value:''});
 const category=Object.assign(new EventTarget(),{value:''});
 const notice={hidden:true}, change={};
 let active=true;
 const lookups=[];
 const stop=bindCategorySuggestion({title,category,notice,change,active:()=>active,onUpdate:()=>{},
  lookup:value=>new Promise(resolve=>lookups.push({value,resolve}))});
 const input=value=>{
  title.value=value;title.dispatchEvent(new Event('input'));title.dispatchEvent(new Event('blur'));
 };
 input('Toyota Yaris 2015');
 await Promise.resolve();
 assert.equal(lookups[0].value,'Toyota Yaris 2015');
 category.value='other';category.dispatchEvent(new Event('change'));
 lookups[0].resolve('cars');
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(category.value,'other');
 assert.equal(notice.hidden,true);
 category.value='';category.dispatchEvent(new Event('change'));
 input('Wooden dining table');
 await Promise.resolve();
 active=false;stop();lookups[1].resolve('furniture');
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(category.value,'');
});
