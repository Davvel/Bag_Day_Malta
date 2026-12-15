export function setupMassVerification(panel,api,esc,isCurrent){
 const locality=panel.querySelector('select');
 const search=panel.querySelector('[data-verify-search]');
 const approve=panel.querySelector('[data-verify-approve]');
 const status=panel.querySelector('[role=status]');
 const results=panel.querySelector('[data-verify-results]');
 let churches=[],reviews=[],loaded=false,busy=false;
 const updateApproval=()=>{approve.disabled=busy||!results.querySelector('input:checked')};
 function setBusy(value){
  busy=value;
  search.disabled=busy||!locality.value;
  locality.disabled=busy||!loaded;
  updateApproval();
 }
 function render(){
  const table=(title,adding)=>{
   const rows=reviews.flatMap(({preview},index)=>preview.matches.filter(item=>(item.action==='add')===adding).map(item=>{
   const scope=item.scope.replace(/^(winter|summer|date):/,(_,period)=>period==='date'?'':period+' · ');
   return '<tr><td><input type="checkbox" data-review="'+index+'" value="'+esc(item.entryId)+'" aria-label="'+
    esc((adding?'Add ':'Approve ')+preview.church+' '+scope+' '+item.time)+'"></td>'+
    '<td>'+esc(preview.church)+'</td><td>'+esc(scope)+'</td><td>'+esc(item.time)+(item.savedTimes?.length?'<br><small>Already saved: '+esc(item.savedTimes.join(', '))+'</small>':'')+'</td>'+
    '<td><a href="'+esc(item.url)+'" target="_blank" rel="noopener noreferrer">Open source ↗</a><br>'+esc(item.evidence)+'</td></tr>';
  }));
   return rows.length?'<h3>'+title+'</h3><div style="overflow:auto"><table><thead><tr><th>Select</th><th>Church</th><th>Schedule</th><th>Time</th><th>Evidence</th></tr></thead><tbody>'+rows.join('')+'</tbody></table></div>':'';
  };
  results.innerHTML=table('Verify saved times · make Public',false)+table('Add missing times · save Private',true);
  approve.hidden=!results.innerHTML;
  updateApproval();
 }
 panel.addEventListener('toggle',async()=>{
  if(loaded||busy||!panel.open)return;
  setBusy(true);
  try{
   ({churches}=await api.request('/admin/mass/verification'));
   if(!isCurrent())return;
   const localities=[...new Set(churches.map(church=>church.locality))].sort((a,b)=>a.localeCompare(b,'mt'));
   for(const name of localities)locality.add(new Option(name,name));
   loaded=true;
  }catch(error){if(isCurrent())status.textContent=error.message}
  finally{setBusy(false)}
 });
 locality.onchange=()=>{
  reviews=[];
  status.textContent='';
  render();
  setBusy(false);
 };
 results.onchange=event=>{
  const checkbox=event.target;
  const preview=reviews[Number(checkbox.dataset.review)]?.preview;
  const match=preview?.matches.find(item=>item.entryId===checkbox.value);
  const scope=match?.scope;
  if(match?.action!=='add'&&scope?.startsWith('date:')){
   const ids=new Set(preview.matches.filter(item=>item.scope===scope&&item.action!=='add').map(item=>item.entryId));
   for(const peer of results.querySelectorAll('input')){
    if(peer.dataset.review===checkbox.dataset.review&&ids.has(peer.value))peer.checked=checkbox.checked;
   }
  }
  updateApproval();
 };
 search.onclick=async()=>{
  if(busy||!locality.value)return;
  const selected=churches.filter(church=>church.locality===locality.value);
  reviews=[];
  render();
  setBusy(true);
  let checked=0,failed=0,firstError='';
  try{
   for(let index=0;index<selected.length;index++){
    if(!isCurrent())return;
    const church=selected[index];
    status.textContent='Checking '+church.church+' ('+(index+1)+' of '+selected.length+')…';
    try{
     const data=await api.request('/admin/mass/verification/preview',{method:'POST',body:{churchId:church.id}});
     checked+=data.checked;
     if(data.review)reviews.push({...data.review,preview:JSON.parse(data.review.payload)});
    }catch(error){
     firstError||=error.message;
     failed++;
     if(error.status===503)break;
    }
   }
   if(!isCurrent())return;
   render();
   const proposed=reviews.flatMap(row=>row.preview.matches);
   const additions=proposed.filter(item=>item.action==='add').length;
   status.textContent=(proposed.length-additions)+' saved matches · '+additions+' proposed additions · '+checked+' saved times checked.'+(failed?' Some churches could not be checked. '+firstError:'');
  }finally{setBusy(false)}
 };
 approve.onclick=async()=>{
  if(busy||approve.disabled)return;
  const chosen=new Map();
  for(const checkbox of results.querySelectorAll('input:checked')){
   const index=Number(checkbox.dataset.review);
   if(!chosen.has(index))chosen.set(index,[]);
   chosen.get(index).push(checkbox.value);
  }
  setBusy(true);
  try{
   const {updated,added}=await api.request('/admin/mass/verification/approve',{method:'POST',body:{
    reviews:[...chosen].map(([index,selected])=>({payload:reviews[index].payload,signature:reviews[index].signature,selected}))
   }});
   if(!isCurrent())return;
   reviews=[];
   render();
   status.textContent=updated+' made Public · '+added+' added as Private. Source evidence saved.';
  }catch(error){if(isCurrent())status.textContent=error.message}
  finally{setBusy(false)}
 };
}
