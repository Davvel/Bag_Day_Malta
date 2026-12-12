const url=new URL('./',import.meta.url),icon=document.getElementById('reuseModeButton');
// The marketplace link lives in index.html; modules only enhance it.
if(icon){
 icon.href=url.href;
 icon.addEventListener('click',()=>window.BAG_DAY_ANALYTICS?.event('reuse_entry_click',{entry_point:'header'}));
}
