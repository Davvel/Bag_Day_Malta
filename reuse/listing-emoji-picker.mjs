import {GROUPS,LISTING_EMOJIS,listingEmojiMatches,listingEmojiSuggestions} from './item-dictionary.mjs?v=1.1.463';
import {esc} from './client.mjs?v=1.1.453';

const rowHeight=46, minTileWidth=46;
function tile(entry,selected,index){
 return `<button type="button" class="quiet emoji-tile" data-symbol="${esc(entry.symbol)}" ${index==null?'':`data-index="${index}" tabindex="-1"`} aria-label="${esc(entry.name)}" aria-pressed="${entry.symbol===selected}" title="${esc(entry.name)}">${esc(entry.symbol)}</button>`;
}

export function listingEmojiPicker(panel,onSelect){
 const viewport=panel.querySelector('#listingIcons'), rows=viewport.firstElementChild;
 const category=panel.querySelector('#listingIconGroup'), search=panel.querySelector('#listingIconSearch');
 const tray=panel.querySelector('#listingEmojiTray');
 const current=panel.querySelector('#currentListingIcon'),label=panel.querySelector('#currentListingIconLabel');
 const confirm=panel.querySelector('#confirmListingIcon');
 let entries=[],titleMatches=[],searchMatches=[],selected='',windowKey='',columns=1;
 category.append(...GROUPS.map(group=>new Option(group,group)));

 function render(){
  if(!viewport.clientWidth)return;
  columns=Math.max(1,Math.floor(viewport.clientWidth/minTileWidth));
  const first=Math.max(0,Math.floor(viewport.scrollTop/rowHeight)-2)*columns;
  const end=Math.min(entries.length,(Math.ceil((viewport.scrollTop+viewport.clientHeight)/rowHeight)+2)*columns);
  const nextKey=[first,end,columns].join('|');
  if(nextKey===windowKey)return;
  windowKey=nextKey;
  rows.style.gridTemplateColumns=`repeat(${columns}, minmax(0, 1fr))`;
  rows.style.paddingBlockStart=Math.floor(first/columns)*rowHeight+'px';
  rows.style.paddingBlockEnd=Math.ceil((entries.length-end)/columns)*rowHeight+'px';
  rows.innerHTML=entries.slice(first,end).map((entry,index)=>tile(entry,selected,first+index)).join('');
  viewport.tabIndex=entries.length?0:-1;
 }
 function update(){
  const query=search.value.trim();
  const matches=query?listingEmojiMatches(query):LISTING_EMOJIS;
  entries=category.value?matches.filter(entry=>entry.group===category.value):matches;
  searchMatches=query?entries:[];
  renderTray();
  panel.querySelector('#listingEmojiEmpty').hidden=entries.length>0;
  viewport.hidden=!entries.length;
  viewport.scrollTop=0;
  windowKey='';
  render();
 }
 function renderTray(){
  const suggestions=listingEmojiSuggestions(titleMatches,searchMatches,selected);
  const symbols=suggestions.map(entry=>entry.symbol).join('|');
  if(tray.dataset.symbols!==symbols){
   tray.dataset.symbols=symbols;
   tray.innerHTML=suggestions.map(entry=>tile(entry,selected)).join('');
  }
 }
 confirm.onclick=()=>{if(selected)onSelect(selected)};
 panel.addEventListener('click',event=>{
  const button=event.target.closest('button[data-symbol]');
  if(button)onSelect(button.dataset.symbol);
 });
 viewport.addEventListener('scroll',render,{passive:true});
 viewport.addEventListener('keydown',event=>{
  if(!entries.length)return;
  const delta={ArrowLeft:-1,ArrowRight:1,ArrowUp:-columns,ArrowDown:columns};
  const index=Number(event.target.dataset.index);
  if(event.key!=='Home'&&event.key!=='End'&&!(event.key in delta))return;
  event.preventDefault();
  const target=event.key==='Home'?0:event.key==='End'?entries.length-1:
   Number.isNaN(index)?Math.floor(viewport.scrollTop/rowHeight)*columns:Math.max(0,Math.min(entries.length-1,index+delta[event.key]));
  const top=Math.floor(target/columns)*rowHeight;
  if(top<viewport.scrollTop)viewport.scrollTop=top;
  if(top+rowHeight>viewport.scrollTop+viewport.clientHeight)viewport.scrollTop=top+rowHeight-viewport.clientHeight;
  render();
  rows.querySelector(`[data-index="${target}"]`)?.focus({preventScroll:true});
 });
 const observer=new ResizeObserver(render);
 observer.observe(viewport);
 category.addEventListener('change',update);
 search.addEventListener('input',()=>{
  if(search.value.trim())category.value='';
  update();
 });
 function open(matches,symbol){
  titleMatches=matches;
  selected=symbol;
  current.textContent=selected;
  current.hidden=!selected;
  label.textContent=selected?'Selected icon':'No icon selected';
  confirm.disabled=!selected;
  search.value='';
  category.value='';
  update();
 }
 return {open,selection:()=>selected,disconnect:()=>observer.disconnect()};
}
