import {EMOJI_GROUPS} from './emoji-catalogue.mjs?v=1.1.454';
import {isEmoji,emojiCandidates} from './custom-emoji.mjs?v=1.1.252';
import {EMOJI_PALETTE} from './emoji-palette.mjs?v=1.1.252';

const ITEM_DICTIONARY = [
 ['🍳', 'Cooker or hob', 'cooker stove hob cooktop induction cooker forn tal gass kuker'],
 ['♨️', 'Oven or air fryer', 'convection cooker convection oven air fryer oven toaster oven microwave forn microwave'],
 ['💡', 'Lamp', 'lamp lamp shade desk lamp bedside lamp floor lamp lampa bozza dawl'],
 ['🍽️', 'Plate or dinnerware', 'plate plates dish dinnerware crockery cutlery platt platti furketta'],
 ['🍲', 'Pots and pans', 'pot saucepan frying pan casserole borma borom tagen'],
 ['☕', 'Cup or mug', 'cup mugs mug teacup tazza tazzi kikkra'],
 ['🫖', 'Kettle or teapot', 'kettle teapot kitla te'],
 ['🥣', 'Bowl', 'bowls mixing bowl bowl skutella skutelli'],
 ['🧊', 'Fridge or freezer', 'refrigerator fridge freezer frigiz friża'],
 ['🧺', 'Laundry equipment', 'washing machine dryer laundry hamper magna tal hasil qoffa'],
 ['🧹', 'Cleaning equipment', 'vacuum cleaner vacuum hoover mop broom xkupa vacuum cleaner'],
 ['🪟', 'Curtains or blinds', 'curtain curtains blinds window curtains purtieri'],
 ['🪞', 'Mirror', 'mirror bathroom mirror mera'],
 ['🗄️', 'Cupboard or drawers', 'cupboard cabinet drawers dresser wardrobe locker armarju gradenza kexxun'],
 ['🪑', 'Chair or stool', 'chair stool dining chair desk chair siggu siggijiet'],
 ['🛋️', 'Sofa or armchair', 'couch settee sofa armchair sufan pultruna'],
 ['🛏️', 'Bed or mattress', 'bed bedframe mattress cot sodda saqqu'],
 ['📚', 'Books or bookcase', 'book books bookshelf bookcase kotba ktieb librerija'],
 ['🚲', 'Bicycle', 'bike bicycle cycle cycling rota roti'],
 ['👟', 'Shoes', 'shoes trainers sneakers footwear zarbun zraben'],
 ['📺', 'Television', 'television tv screen televizjoni'],
 ['💻', 'Computer', 'laptop notebook computer pc kompjuter'],
 ['🖥️', 'Monitor', 'computer pc monitor display skrin'],
 ['🧸', 'Toy or teddy bear', 'toy toys teddy plush soft toy ors ġugarell pupazz'],
 ['🪴', 'Plant or flowerpot', 'plant planter flowerpot houseplant pjanta qasrija'],
 ['🧰', 'Tools', 'tools toolbox drill hammer welding għodda martell'],
 ['📦', 'Box or storage', 'carton storage box container kaxxa']
];

const normalise = text => text.toLowerCase().normalize('NFD')
 .replace(/\p{M}/gu,'').replaceAll('ħ','h').replace(/[^\p{L}\p{N}]+/gu,' ').trim();

export const GROUPS=['Objects','Activities','Food & Drink','Travel & Places','Animals & Nature','Symbols','Smileys & Emotion','People & Body','Flags'];
const key=symbol=>symbol.replaceAll('\uFE0F','');
const curated=new Map(ITEM_DICTIONARY.map(([symbol,name,aliases])=>[key(symbol),{name,aliases}]));
const local=new Map(EMOJI_PALETTE.map(({symbol,name,keywords})=>[key(symbol),[name,keywords].filter(Boolean).join(' ')]));
const words=text=>normalise(text).split(' ').filter(Boolean);
const stopWords=new Set(['a','an','the','for','with','and','of','old','new','used','small','large','ta','tal']);
const wordPattern=/^\p{L}{4,}$/u;
export const LISTING_EMOJIS=GROUPS.flatMap(group=>EMOJI_GROUPS[group].filter(([symbol])=>isEmoji(symbol)).map(([symbol,name])=>{
 const item=curated.get(key(symbol));
 const label=item?.name||name;
 const terms=new Set(words([label,name,item?.aliases,local.get(key(symbol))].filter(Boolean).join(' ')));
 return {symbol,name:label,group,terms,labelWords:words(label),aliasText:normalise(item?.aliases||''),curated:Boolean(item)};
}));
const bySymbol=new Map(LISTING_EMOJIS.map(entry=>[key(entry.symbol),entry]));
const commonItems=['📦','🪑','👕','🧸','📚','🧰','🍽️','💡'].map(symbol=>bySymbol.get(key(symbol))).filter(Boolean);

function oneTypo(a,b){
 if(Math.abs(a.length-b.length)>1)return false;
 let pos=0;
 while(pos<a.length&&a[pos]===b[pos])pos++;
 if(a.length===b.length)return a.slice(pos+1)===b.slice(pos+1)||
  (a[pos]===b[pos+1]&&a[pos+1]===b[pos]&&a.slice(pos+2)===b.slice(pos+2));
 return a.length>b.length?a.slice(pos+1)===b.slice(pos):a.slice(pos)===b.slice(pos+1);
}

export function listingEmojiMatches(query){
 const term=normalise(query);
 const tokens=[...new Set(words(query).filter(word=>!stopWords.has(word)&&!/^[0-9]+$/u.test(word)))];
 const pasted=emojiCandidates(query).map(symbol=>bySymbol.get(key(symbol))||{symbol,name:'Pasted emoji'});
 if(!tokens.length)return pasted;
 const ranked=[];
 for(const entry of LISTING_EMOJIS){
  let score=0;
  for(const word of tokens){
   if(entry.labelWords.includes(word))score+=10;
   else if(entry.terms.has(word))score+=7;
   else if(word.length>=3&&[...entry.terms].some(term=>term.startsWith(word)))score+=3;
   else if(wordPattern.test(word)&&[...entry.terms].some(term=>oneTypo(term,word)))score+=1;
  }
  if(!score)continue;
  if(entry.labelWords.join(' ')===term)score+=20;
  if((' '+entry.aliasText+' ').includes(' '+term+' '))score+=18;
  if(entry.curated)score+=2;
  ranked.push({entry,score});
 }
 return unique([...pasted,...ranked.sort((a,b)=>b.score-a.score).map(match=>match.entry)]);
}

function unique(entries){
 return [...new Map(entries.map(entry=>[key(entry.symbol),entry])).values()];
}

export function listingEmojiSuggestions(titleMatches,searchMatches=[],selected=''){
 const suggestions=unique([...searchMatches.slice(0,1),...titleMatches.slice(0,4),...commonItems]).slice(0,4);
 if(selected&&!suggestions.some(entry=>entry.symbol===selected)){
  suggestions[3]={symbol:selected,name:bySymbol.get(key(selected))?.name||'Selected icon'};
 }
 return suggestions;
}
