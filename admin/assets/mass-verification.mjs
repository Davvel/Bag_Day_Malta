function localityFilename(locality){
 const slug=locality.normalize('NFKD').replace(/\p{M}/gu,'')
  .replace(/[\u0126\u0127]/g,letter=>letter==='\u0126'?'H':'h')
  .replace(/['\u2019]/g,'').replace(/[^a-z0-9]+/gi,'-').replace(/^-+|-+$/g,'');
 return 'BagDay-Mass-Verification-'+(slug||'Locality')+'-v1.0.0.json';
}

export function setupMassVerification(panel,api,esc,isCurrent){
 const locality=panel.querySelector('select');
 const promptButton=panel.querySelector('[data-verify-prompt]');
 const promptText=panel.querySelector('[data-verify-prompt-text]');
 const file=panel.querySelector('[data-verify-file]');
 const importButton=panel.querySelector('[data-verify-import]');
 const approve=panel.querySelector('[data-verify-approve]');
 const saveStatus=panel.querySelector('[data-verify-save-status]');
 const status=panel.querySelector('[role=status]');
 const results=panel.querySelector('[data-verify-results]');
 let churches=[],reviews=[],loaded=false,busy=false;
 function updateApproval(){
  for(const toggle of results.querySelectorAll('[data-select-all]')){
   const rows=[...toggle.closest('table').querySelectorAll('[data-review]')];
   const selected=rows.filter(row=>row.checked).length;
   toggle.checked=selected===rows.length;
   toggle.indeterminate=selected>0&&selected<rows.length;
  }
  approve.disabled=busy||!results.querySelector('[data-review]:checked');
 }
 function showSaveStatus(message,state=''){
  saveStatus.textContent=message;
  saveStatus.hidden=!message;
  saveStatus.className=message?'message '+state:'';
 }
 function setBusy(value){
  busy=value;
  promptButton.disabled=file.disabled=busy||!locality.value;
  importButton.disabled=busy||!locality.value||!file.files.length;
  locality.disabled=busy||!loaded;
  for(const checkbox of results.querySelectorAll('input[type="checkbox"]'))checkbox.disabled=busy;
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
   return rows.length?'<h3>'+title+'</h3><div style="overflow:auto"><table><thead><tr><th><label><input type="checkbox" data-select-all aria-label="Select all '+(adding?'missing times':'verified times')+'"> Select all</label></th><th>Church</th><th>Schedule</th><th>Time</th><th>Evidence</th></tr></thead><tbody>'+rows.join('')+'</tbody></table></div>':'';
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
  showSaveStatus('');
  promptText.hidden=true;
  promptText.value='';
  file.value='';
  reviews=[];
  status.textContent='';
  render();
  setBusy(false);
 };
 results.onchange=event=>{
  const checkbox=event.target;
  if(checkbox.matches('[data-select-all]')){
   for(const row of checkbox.closest('table').querySelectorAll('[data-review]'))row.checked=checkbox.checked;
   updateApproval();
   return;
  }
  const preview=reviews[Number(checkbox.dataset.review)]?.preview;
  const match=preview?.matches.find(item=>item.entryId===checkbox.value);
  const scope=match?.scope;
  if(match?.action!=='add'&&scope?.startsWith('date:')){
   const ids=new Set(preview.matches.filter(item=>item.scope===scope&&item.action!=='add').map(item=>item.entryId));
   for(const peer of results.querySelectorAll('[data-review]')){
    if(peer.dataset.review===checkbox.dataset.review&&ids.has(peer.value))peer.checked=checkbox.checked;
   }
  }
  updateApproval();
 };
 file.onchange=()=>{
  showSaveStatus('');
  reviews=[];
  status.textContent='';
  render();
  setBusy(false);
 };
 promptButton.onclick=async()=>{
  if(busy||!locality.value)return;
  setBusy(true);
  try{
   const {prompt}=await api.request('/admin/mass/verification/prompt?'+new URLSearchParams({locality:locality.value}));
   if(!isCurrent())return;
   const namedPrompt=prompt.replace('BagDay-Mass-Verification-v1.0.0.json',localityFilename(locality.value));
   promptText.value=namedPrompt;
   promptText.hidden=false;
   try{
    await navigator.clipboard.writeText(namedPrompt);
    status.textContent='Prompt copied. Paste it into ChatGPT, then upload the JSON it creates.';
   }catch{
    promptText.focus();
    promptText.select();
    status.textContent='Copy the selected prompt into ChatGPT, then upload its JSON file.';
   }
  }catch(error){if(isCurrent())status.textContent=error.message}
  finally{setBusy(false)}
 };
 importButton.onclick=async()=>{
  if(busy||importButton.disabled)return;
  const selectedFile=file.files[0];
  showSaveStatus('');
  setBusy(true);
  reviews=[];
  render();
  try{
   if(selectedFile.size>450000)throw Error('Choose a verification JSON file under 450 KB.');
   let data;
   try{data=JSON.parse((await selectedFile.text()).replace(/^\uFEFF/,''));}
   catch{throw Error('Choose the JSON file generated by ChatGPT.');}
   const imported=await api.request('/admin/mass/verification/import',{method:'POST',body:{locality:locality.value,file:data}});
   if(!isCurrent())return;
   reviews=imported.reviews.map(review=>({...review,preview:JSON.parse(review.payload)}));
   render();
   const proposed=reviews.flatMap(row=>row.preview.matches);
   const additions=proposed.filter(item=>item.action==='add').length;
   status.textContent=(proposed.length-additions)+' saved matches · '+additions+' proposed additions.'+
    (imported.ignored?' '+imported.ignored+' duplicate, unsupported or incomplete proposals skipped.':'');
   for(const issue of imported.issues){
    const message=document.createElement('p');
    message.textContent=issue;
    results.append(message);
   }
  }catch(error){if(isCurrent())status.textContent=error.message}
  finally{setBusy(false)}
 };
 approve.onclick=async()=>{
  if(busy||approve.disabled)return;
  const chosen=new Map();
  for(const checkbox of results.querySelectorAll('[data-review]:checked')){
   const index=Number(checkbox.dataset.review);
   if(!chosen.has(index))chosen.set(index,[]);
   chosen.get(index).push(checkbox.value);
  }
  setBusy(true);
  approve.textContent='Saving…';
  showSaveStatus('Saving selected times…');
  try{
   const {updated,added}=await api.request('/admin/mass/verification/approve',{method:'POST',body:{
    reviews:[...chosen].map(([index,selected])=>({payload:reviews[index].payload,signature:reviews[index].signature,selected}))
   }});
   if(!isCurrent())return;
   reviews=[];
   render();
   status.textContent='';
   showSaveStatus(added+' added as Private. '+updated+' made Public. Source evidence saved.','success');
   saveStatus.focus();
  }catch(error){
   if(isCurrent()){
    showSaveStatus('Could not save your selection. '+error.message,'error');
    saveStatus.focus();
   }
  }finally{
   approve.textContent='Save selected times';
   setBusy(false);
  }
 };
}
