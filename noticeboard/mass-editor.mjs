import {esc,request} from './shared.mjs?v=1.1.205';
const days=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
export async function massDesk(root,page,token,back){
 const api='/noticeboard/'+page.page_id+'/mass';
 const call=(suffix='',method='GET',body)=>request(api+suffix,{method,token,body});
 let onlyReview=false;
 const needs=c=>c.review||c.lat==null||c.lon==null||!Object.values(c.times).some(ts=>ts.length);
 async function list(){
  const data=await call();
  root.innerHTML='<button data-back>‹ Church menu</button><h1>'+esc(page.locality_name)+' · Mass times</h1><label><input type="checkbox" id="review"> Needs review</label> <button id="newChurch">Add church</button> <button id="publishMass">Publish changes</button><p role="status"></p><section id="churchList"></section>';
  root.querySelector('[data-back]').onclick=back;
  const filter=root.querySelector('#review'),publish=root.querySelector('#publishMass'),status=root.querySelector('[role=status]');
  function draw(){
   const container=root.querySelector('#churchList');container.replaceChildren();
   for(const c of data.churches.filter(c=>!onlyReview||needs(c)).sort((a,b)=>a.name.localeCompare(b.name))){
    const b=document.createElement('button');b.textContent=c.name+(needs(c)?' · Needs review':'');b.onclick=()=>edit(c);container.append(b);
   }
  }
  filter.checked=onlyReview;filter.onchange=()=>{onlyReview=filter.checked;draw()};draw();
  publish.disabled=data.revision===data.published;status.textContent=publish.disabled?'Published':'Unpublished changes';
  publish.onclick=async()=>{publish.disabled=true;try{await call('/publish','POST',{});await list()}catch(e){status.textContent=e.message;publish.disabled=false}};
  root.querySelector('#newChurch').onclick=()=>edit({name:'',times:{},exceptions:{},review:true});
 }
 function edit(c){
  const field=(title,key,value,type='text')=>'<label>'+title+'<input name="'+key+'" type="'+type+'" '+(type==='number'?'step="any"':'')+' value="'+esc(String(value??''))+'"></label>';
  root.innerHTML='<h1>'+esc(c.name||'Add church')+'</h1><form>'+field('Church name','name',c.name)+field('Address','address',c.address)+field('Latitude','lat',c.lat,'number')+field('Longitude','lon',c.lon,'number')+'<fieldset><legend>Weekly Mass times</legend><p>Enter times such as 07:30, 18:00.</p>'+days.map(d=>field(d,d,(c.times[d]||[]).join(', '))).join('')+'</fieldset><label>Date changes (one per line, e.g. 2026-12-25 08:00, 10:00; date alone cancels all Masses)<textarea name="dates">'+esc(Object.entries(c.exceptions||{}).map(([d,t])=>d+' '+t.join(', ')).join('\n'))+'</textarea></label>'+field('Church notice','notice',c.notice)+'<label><input name="review" type="checkbox" '+(c.review?'checked':'')+'> Needs review</label><p role="alert"></p><button>Save</button> <button type="button" id="cancelMass">Cancel</button> '+(c.id?'<button type="button" id="deleteMass">Delete church</button>':'')+'</form>';
  const form=root.querySelector('form'),error=form.querySelector('[role=alert]');
  const split=s=>s.split(/[ ,]+/).filter(Boolean);
  form.elements.name.required=true;
  root.querySelector('#cancelMass').onclick=list;
  if(c.id)root.querySelector('#deleteMass').onclick=async()=>{if(confirm('Delete '+c.name+' and its Mass times?'))try{await call('/'+c.id,'DELETE',{revision:c.revision});await list()}catch(e){error.textContent=e.message}};
  form.onsubmit=async e=>{e.preventDefault();const button=e.submitter;button.disabled=true;
   try{const values=Object.fromEntries(new FormData(form)),exceptions={};
    for(const line of values.dates.split('\n').map(s=>s.trim()).filter(Boolean)){const [date,...times]=split(line);exceptions[date]=times}
    await call(c.id?'/'+c.id:'',c.id?'PATCH':'POST',{...c,name:values.name,address:values.address,notice:values.notice,lat:values.lat===''?null:Number(values.lat),lon:values.lon===''?null:Number(values.lon),review:!!values.review,checked:new Date().toISOString().slice(0,10),times:Object.fromEntries(days.map(day=>[day,split(values[day])])),exceptions});await list()
   }catch(e){error.textContent=e.message;button.disabled=false}
  };
 }
 await list();
}
