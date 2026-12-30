// Keep model suggestions separate from the seller's saved or manual choice.
export function bindListingSuggestion({inputs,field,notice,change,active,lookup,accepts,onUpdate}) {
 const read=()=>inputs.map(input=>input.value.trim());
 let values=read();
 let source=field.value?'seller':'';
 let pendingTimer,generation=0;
 const lookups=new Map();

 function synchronize(){
  const next=read();
  if(next.every((value,index)=>value===values[index]))return false;
  values=next;
  generation++;
  clearTimeout(pendingTimer);
  pendingTimer=undefined;
  if(source==='ai'){
   field.value='';
   source='';
   notice.hidden=true;
   onUpdate();
  }
  return true;
 }

 function request(){
  synchronize();
  clearTimeout(pendingTimer);
  pendingTimer=undefined;
  if(source==='seller'||!values[0]||!active())return;
  const current=generation,snapshot=values,key=JSON.stringify(snapshot);
  if(!lookups.has(key)){
   lookups.set(key,Promise.resolve().then(()=>lookup(...snapshot)).catch(()=>{
    lookups.delete(key);
    return null;
   }));
  }
  void lookups.get(key).then(id=>{
   if(generation!==current||source==='seller'||!active()||
      read().some((value,index)=>value!==snapshot[index])||!accepts(id))return;
   if(source==='ai'&&field.value===id)return;
   field.value=id;
   source='ai';
   notice.hidden=false;
   onUpdate();
  });
 }

 function queue(){
  if(synchronize()&&source!=='seller')pendingTimer=setTimeout(request,700);
 }

 for(const input of inputs){
  input.addEventListener('input',event=>{if(!event.isComposing)queue()});
  input.addEventListener('compositionend',queue);
  input.addEventListener('blur',()=>{if(synchronize()||pendingTimer!==undefined)request()});
 }
 field.addEventListener('change',()=>{
  clearTimeout(pendingTimer);
  pendingTimer=undefined;
  generation++;
  source='seller';
  notice.hidden=true;
  onUpdate();
 });
 change.onclick=()=>field.focus();
 return {request,stop(){clearTimeout(pendingTimer);generation++}};
}
