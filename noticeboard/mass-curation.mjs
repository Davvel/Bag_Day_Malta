import {readMassWorkbook} from './mass-workbook.mjs?v=1.1.356';
import {esc} from './shared.mjs?v=1.1.252';

const timesLabel=value=>value===null||value===undefined?'Not recorded':Object.keys(value).length
 ?Object.entries(value).map(([time,codes])=>time+(codes.join(',')==='mt'?'':' ('+codes.join(', ')+')')).join(', '):'No Mass';
const groupLabel=group=>timesLabel(Object.fromEntries(group.times.map(time=>[time,[...(group.languages[time]?.length?group.languages[time]:['mt'])].sort()])));

export function setupMassCuration(panel,call,locality){
 const file=panel.querySelector('input[type=file]'),feedback=panel.querySelector('[role=status]'),details=panel.querySelector('[data-curation-results]');
 const preview=panel.querySelector('[data-import-preview]'),review=panel.querySelector('[data-visibility-review]');
 let rows,comparison;
 function perform(button,action){
  button.onclick=async()=>{
   if(panel.dataset.busy)return;
   panel.dataset.busy='true';
   button.disabled=true;
   feedback.textContent='Working…';
   try{await action()}catch(error){feedback.textContent=error.message}
   finally{delete panel.dataset.busy;button.disabled=false;}
  };
 }
 function renderTable(headers,body){
  details.innerHTML='<div style="overflow:auto"><table><thead><tr>'+headers.map(value=>'<th scope="col">'+esc(value)+'</th>').join('')+
   '</tr></thead><tbody>'+body.map(row=>'<tr>'+row.map(value=>'<td>'+esc(String(value??''))+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
 }
 file.onchange=()=>{rows=null;comparison=null;details.replaceChildren();feedback.textContent='';};
 perform(preview,async()=>{
  details.replaceChildren();
  if(!file.files[0])throw Error('Choose an Excel workbook first.');
  rows=await readMassWorkbook(file.files[0]);
  const data=await call('/import-preview','POST',{rows});
  comparison=data.comparison;
  renderTable(['Church','Schedule','Excel','Saved','Result'],comparison.map(row=>[row.church,row.scope,row.target===undefined?row.excel:timesLabel(row.target),timesLabel(row.saved),row.status+(row.message?' · '+row.message:'')]));
  const conflicts=comparison.filter(row=>row.status==='Conflict').length;
  const updates=comparison.filter(row=>row.status==='Update').length;
  feedback.textContent=conflicts?conflicts+' conflicts to resolve.':updates?updates+' schedules to update.':'No updates needed.';
  if(conflicts||!updates)return;
  const button=document.createElement('button');
  button.type='button';button.textContent='Apply Private corrections';details.prepend(button);
  perform(button,async()=>{
   await call('/import-apply','POST',{rows,token:data.token});
   const refreshed=await call('/import-preview','POST',{rows});
   comparison=refreshed.comparison;
   renderTable(['Church','Schedule','Excel','Saved','Result'],comparison.map(row=>[row.church,row.scope,row.target===undefined?row.excel:timesLabel(row.target),timesLabel(row.saved),row.status]));
   feedback.textContent='Corrections saved. Review publication before making the locality Public.';
  });
 });
 perform(review,async()=>{
  details.replaceChildren();
  if(file.files[0]&&!rows)throw Error('Compare the selected workbook first.');
  if(rows)comparison=(await call('/import-preview','POST',{rows})).comparison;
  const data=await call('/visibility');
  const workbook=new Map(comparison?.map(row=>[row.id+'|'+row.scope,row])||[]);
  const body=data.churches.flatMap(church=>church.proposed.filter(group=>group.times.length||group.kind==='exception').map(group=>{
   const excel=workbook.get(church.id+'|'+group.scope),current=church.current.find(item=>item.scope===group.scope);
   const afterApproval=groupLabel(group);
   const fromExcel=excel&&timesLabel(excel.target);
   const comparisonLabel=!excel?'Missing from workbook':fromExcel===afterApproval?'Matches Excel':'Differs from Excel';
   return [church.name,group.scope,fromExcel||'Not in workbook',current&&(current.times.length||current.kind==='exception')?groupLabel(current):'Private',afterApproval,comparisonLabel];
  }));
  renderTable(['Church','Schedule','Excel','Currently Public','After approval','Comparison'],body);
  const needsReview=comparison?.some(row=>['Update','Conflict'].includes(row.status));
  feedback.textContent=needsReview?'Resolve or apply the workbook changes before setting visibility.':
   data.churchCount+' churches and '+data.timeCount+' Mass times in the locality preview.';
  if(needsReview||!data.churchCount)return;
  const box=document.createElement('label');
  const checkbox=document.createElement('input');
  checkbox.type='checkbox';
  box.append(checkbox,' I reviewed all proposed times, including schedules missing from the workbook.');
  const button=document.createElement('button');
  button.type='button';button.disabled=true;button.textContent='Set Visibility of '+locality+' to Public';
  checkbox.onchange=()=>{button.disabled=!checkbox.checked};
  details.prepend(box,button);
  perform(button,async()=>{
   if(!checkbox.checked)return;
   await call('/visibility','POST',{token:data.token});
   details.replaceChildren();
   feedback.textContent='Visibility saved. The next publication will update the app.';
  });
 });
}
