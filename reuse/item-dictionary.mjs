export const ITEM_DICTIONARY = [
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

export function listingEmojiMatches(query, palette, custom){
 const term=normalise(query);
 const entries=[
  ...ITEM_DICTIONARY.map(([symbol,name,aliases])=>({symbol,name,aliases})),
  ...palette.map(({symbol,name,group,keywords})=>({symbol,name,aliases:[group,keywords].filter(Boolean).join(' ')}))
 ];
 const ranked=entries.map(entry=>{
  const name=normalise(entry.name), aliases=normalise(entry.aliases);
  const score=!term?1:name===term?4:name.startsWith(term)?3:aliases.includes(term)?2:name.includes(term)?1:0;
  return {entry,score};
 }).filter(match=>match.score>0&&(term||!query)).sort((a,b)=>b.score-a.score);
 const seen=new Set(custom);
 const matches=custom.map(symbol=>({symbol,name:palette.find(entry=>entry.symbol===symbol)?.name||'Pasted emoji'}));
 for(const {entry} of ranked){
  if(seen.has(entry.symbol))continue;
  seen.add(entry.symbol);
  matches.push(entry);
 }
 return matches;
}
