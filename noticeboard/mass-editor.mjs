import {esc,request} from './shared.mjs?v=1.1.233';
import {MASS_LANGUAGES,languageLabel} from '../mass/schedule.mjs?v=1.1.233';
const days=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
const safeLink=url=>/^https?:\/\//i.test(url||'')?url:'';
export async function massDesk(root,page,token,back){
 const api='/noticeboard/'+page.page_id+'/mass';
 const call=(suffix='',method='GET',body)=>request(api+suffix,{method,token,body});
 let onlyReview=false;
 const needs=c=>[...Object.entries(c.times||{}).map(([key,times])=>times.some(t=>!c.languages?.[key]?.[t]?.length)),...Object.entries(c.exceptions||{}).map(([key,times])=>times.some(t=>!c.exceptionLanguages?.[key]?.[t]?.length))].some(Boolean)||c.review||c.lat==null||c.lon==null||!Object.values(c.times||{}).some(ts=>ts.length);
 async function list(){
  const data=await call(),pending=(data.research||[]).filter(r=>r.status==='pending');
  const pendingIds=new Set(pending.map(r=>r.churchId).filter(Boolean));
  root.innerHTML='<button data-back>‹ Church menu</button><h1>'+esc(page.locality_name)+' · Mass times</h1><label><input type="checkbox" id="review"> Needs review</label> <button id="newChurch">Add church</button> <button id="publishMass">Publish changes</button><p role="status"></p><section id="churchList"></section><details id="massResearch"><summary>Research awaiting review ('+pending.length+')</summary><p>These findings are not published. Edit the church and add only verified times. Monthly services need specific dates.</p><div></div></details>';
  root.querySelector('[data-back]').onclick=back;
  const filter=root.querySelector('#review'),publish=root.querySelector('#publishMass'),status=root.querySelector('[role=status]');
  function draw(){
   const container=root.querySelector('#churchList');container.replaceChildren();
   for(const c of data.churches.filter(c=>!onlyReview||needs(c)||pendingIds.has(c.id)).sort((a,b)=>a.name.localeCompare(b.name))){
    const b=document.createElement('button');b.textContent=c.name+(needs(c)||pendingIds.has(c.id)?' · Needs review':'');b.onclick=()=>edit(c);container.append(b);
   }
  }
  filter.checked=onlyReview;filter.onchange=()=>{onlyReview=filter.checked;draw()};draw();
  publish.disabled=data.revision===data.published;status.textContent=publish.disabled?'Published':'Unpublished changes';
  publish.onclick=async()=>{publish.disabled=true;try{await call('/publish','POST',{});await list()}catch(e){status.textContent=e.message;publish.disabled=false}};
  root.querySelector('#newChurch').onclick=()=>edit({name:'',times:{},exceptions:{},review:true});
  const research=root.querySelector('#massResearch div');
  for(const finding of pending){
   const section=document.createElement('section');section.className='mass-research-finding';
   const p=document.createElement('p');p.textContent=[finding.name||finding.church,finding.day||finding.date,finding.time||(finding.times||[]).join(', '),finding.language,finding.condition,finding.notes].filter(Boolean).join(' — ');section.append(p);
   const url=safeLink(finding.url||finding.source);if(url){const a=document.createElement('a');a.textContent='View source';a.href=url;a.target='_blank';a.rel='noopener noreferrer';section.append(a)}
   const c=data.churches.find(c=>c.id===finding.churchId);
   if(c){const b=document.createElement('button');b.textContent='Edit church';b.onclick=()=>edit(c);section.append(b)}
   const done=document.createElement('button');done.textContent='Mark reviewed';done.onclick=async()=>{done.disabled=true;try{await call('/research','POST',{findingId:finding.findingId,status:'reviewed'});await list()}catch(e){status.textContent=e.message;done.disabled=false}};section.append(done);research.append(section);
  }
 }
 function edit(c){
  const field=(title,key,value,type='text')=>'<label>'+title+'<input name="'+key+'" type="'+type+'" '+(type==='number'?'step="any"':'')+' value="'+esc(String(value??''))+'"></label>';
  root.innerHTML='<h1>'+esc(c.name||'Add church')+'</h1><form class="mass-edit-form">'+field('Church name','name',c.name)+field('Address','address',c.address)+field('Latitude','lat',c.lat,'number')+field('Longitude','lon',c.lon,'number')+'<p>Leave language unrecorded when it is not known. Set it for each Mass separately.</p><fieldset><legend>Weekly Mass times</legend><div id="weeklyMassTimes"></div></fieldset><fieldset><legend>Special dates</legend><p>A date override replaces every regular Mass for that day. A date with no times means no Masses. Languages on special dates are set separately.</p><div id="specialMassDates"></div><button id="addSpecialMassDate" type="button">Add special date</button></fieldset>'+field('Church notice','notice',c.notice)+'<label><input name="review" type="checkbox" '+(c.review?'checked':'')+'> Needs review</label><p role="alert"></p><button id="saveMass" type="submit">Save</button> <button type="button" id="cancelMass">Cancel</button> '+(c.id?'<button type="button" id="deleteMass">Delete church</button>':'')+'</form>';
  const form=root.querySelector('form'),error=form.querySelector('[role=alert]');form.elements.name.required=true;
  function addTime(container,time='',codes=[]){
   const row=document.createElement('div');row.className='mass-time-row';
   const input=document.createElement('input');input.type='time';input.step='60';input.value=time;input.required=true;input.setAttribute('aria-label','Mass start time');
   const language=document.createElement('select');language.setAttribute('aria-label','Mass language');language.add(new Option('Not recorded',''));
   for(const [code,label] of Object.entries(MASS_LANGUAGES).sort((a,b)=>a[1].localeCompare(b[1])))language.add(new Option(label,code));
   const options=[...new Set(['de,en',codes.slice().sort().join(',')])].filter(v=>v.includes(','));
   for(const value of options)language.add(new Option(languageLabel(value.split(',')),value));language.value=codes.slice().sort().join(',');
   const remove=document.createElement('button');remove.type='button';remove.textContent='Remove';remove.onclick=()=>row.remove();row.append(input,language,remove);container.append(row);
  }
  function addDay(parent,title,times,langs){
   const group=document.createElement('section');group.className='mass-day-group';const heading=document.createElement('h3');heading.textContent=title;
   const rows=document.createElement('div');rows.className='mass-time-rows';group.append(heading,rows);
   const add=document.createElement('button');add.type='button';add.textContent='Add Mass';add.onclick=()=>addTime(rows);group.append(add);parent.append(group);
   for(const time of times||[])addTime(rows,time,langs?.[time]||[]);return rows;
  }
  const weekly={};for(const day of days)weekly[day]=addDay(root.querySelector('#weeklyMassTimes'),day,c.times?.[day],c.languages?.[day]);
  function addDate(date='',times=[],langs={},info={}){
   const group=document.createElement('section');group.className='mass-special-date';
   group.innerHTML='<label>Date<input class="mass-override-date" type="date" required value="'+esc(date)+'"></label><label>Occasion<input class="mass-occasion" value="'+esc(info.label||'')+'" placeholder="Christmas Day"></label><label>Source URL (optional)<input class="mass-date-source" type="url" value="'+esc(info.source||'')+'"></label><p>No times below means no Masses on this date.</p>';
   addDay(group,'Masses on this date',times,langs);
   const remove=document.createElement('button');remove.type='button';remove.textContent='Remove date override';remove.onclick=()=>group.remove();group.append(remove);root.querySelector('#specialMassDates').append(group);
  }
  for(const [date,times] of Object.entries(c.exceptions||{}).sort())addDate(date,times,c.exceptionLanguages?.[date],c.exceptionInfo?.[date]);
  root.querySelector('#addSpecialMassDate').onclick=()=>addDate();
  root.querySelector('#cancelMass').onclick=list;
  if(c.id)root.querySelector('#deleteMass').onclick=async()=>{if(confirm('Delete '+c.name+' and its Mass times?'))try{await call('/'+c.id,'DELETE',{revision:c.revision});await list()}catch(e){error.textContent=e.message}};
  const collect=container=>{
   const times=[],languages={};for(const row of container.querySelectorAll('.mass-time-row')){
    const time=row.querySelector('input').value;if(!time)throw Error('Enter every Mass start time.');if(times.includes(time))throw Error('A Mass time appears twice on the same day.');times.push(time);
    const value=row.querySelector('select').value;if(value)languages[time]=value.split(',');
   }return {times:times.sort(),languages};
  };
  form.onsubmit=async e=>{e.preventDefault();const button=root.querySelector('#saveMass');button.disabled=true;
   try{
    const values=Object.fromEntries(new FormData(form)),times={},languages={},exceptions={},exceptionLanguages={},exceptionInfo={};
    for(const day of days){const result=collect(weekly[day]);times[day]=result.times;if(Object.keys(result.languages).length)languages[day]=result.languages}
    for(const group of root.querySelectorAll('.mass-special-date')){
     const date=group.querySelector('.mass-override-date').value;if(!date||Object.hasOwn(exceptions,date))throw Error('Choose a different valid date for each override.');
     const result=collect(group);exceptions[date]=result.times;exceptionLanguages[date]=result.languages;exceptionInfo[date]={label:group.querySelector('.mass-occasion').value,source:group.querySelector('.mass-date-source').value};
    }
    await call(c.id?'/'+c.id:'',c.id?'PATCH':'POST',{...c,name:values.name,address:values.address,notice:values.notice,lat:values.lat===''?null:Number(values.lat),lon:values.lon===''?null:Number(values.lon),review:!!values.review,checked:new Date().toISOString().slice(0,10),times,languages,exceptions,exceptionLanguages,exceptionInfo});await list();
   }catch(e){error.textContent=e.message;button.disabled=false}
  };
 }
 await list();
}
