import {REUSE_CONFIG} from '../reuse/config.mjs?v=1.1.252';

const lastReportKey='bag-day-mass-last-report-v1';
const maltaDate=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Malta',dateStyle:'short'});
const dailyMessage='You have already submitted a report today. You can report again tomorrow.';
const dialog=document.createElement('dialog');
dialog.className='mass-report-dialog';
dialog.setAttribute('aria-labelledby','massReportTitle');
document.body.append(dialog);

let googleLoader, generation=0, submitting=false;
dialog.addEventListener('close',()=>{generation++});
dialog.addEventListener('cancel',event=>{if(submitting)event.preventDefault()});

function element(tag,text){
 const node=document.createElement(tag);
 if(text)node.textContent=text;
 return node;
}
function button(text,action){
 const node=element('button',text);
 node.type='button';
 node.onclick=action;
 return node;
}
function show(title,...content){
 const header=typeof title==='string'?reportHeading(title):title;
 dialog.replaceChildren(header,...content);
 if(!dialog.open)dialog.showModal();
}
function reportHeading(title){
 const heading=element('h2',title);
 heading.id='massReportTitle';
 return heading;
}
function notice(title,text){
 const close=button('',()=>dialog.close());
 close.className='bag-close';
 close.setAttribute('aria-label','Close');
 show(title,element('p',text),close);
}
function reportedToday(){
 try{return localStorage.getItem(lastReportKey)===maltaDate.format(new Date())}catch{return false}
}
function recordSuccess(date){
 try{localStorage.setItem(lastReportKey,date||maltaDate.format(new Date()))}catch{}
}

async function request(path,body){
 const response=await fetch(REUSE_CONFIG.apiBase+'/api/v1/mass/'+path,{
  method:body?'POST':'GET',credentials:'include',cache:'no-store',signal:AbortSignal.timeout(20000),
  ...(body?{headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})
 });
 const result=await response.json();
 if(!response.ok)throw Error(result.error?.message||'The report could not be saved. Please try again.');
 return result;
}
function loadGoogle(){
 if(window.google?.accounts?.id)return Promise.resolve();
 return googleLoader??=new Promise((resolve,reject)=>{
  const script=document.createElement('script');
  script.src='https://accounts.google.com/gsi/client';
  script.async=true;
  script.onload=resolve;
  script.onerror=()=>{googleLoader=null;script.remove();reject(Error('Google sign-in could not load. Please try again.'))};
  document.head.append(script);
 });
}
function publishedTime(mass){
 const line=element('p','Current Mass time: ');
 line.className='published-time';
 line.append(element('strong',mass.displayTime||mass.time));
 return line;
}
function confirmReport(mass,credential,dailyLimitExempt){
 const status=element('p');
 status.setAttribute('role','status');
 const timeLabel=element('label','Suggested time (optional)');
 const suggested=element('input');
 suggested.type='time';
 suggested.value=mass.time;
 timeLabel.append(suggested);
 const commentLabel=element('label','Comment (optional, up to 500 characters)');
 const comment=element('textarea');
 comment.rows=3;
 comment.maxLength=500;
 commentLabel.append(comment);
 const cancel=button('Cancel',()=>dialog.close());
 const report=button('Send report',async()=>{
  if(submitting)return;
  if(!dailyLimitExempt&&reportedToday()){notice('Report a Mass time',dailyMessage);return}
  if(!suggested.reportValidity())return;
  submitting=true;
  suggested.disabled=comment.disabled=true;
  report.disabled=cancel.disabled=true;
  try{
   const result=await request('reports',{credential,churchId:mass.churchId,entryId:mass.entryId,time:mass.time,
    occurrenceDate:mass.occurrenceDate,viewedDate:mass.viewedDate,suggestedTime:suggested.value===mass.time?'':suggested.value,comment:comment.value.trim()});
   if(!dailyLimitExempt)recordSuccess(result.reportDate);
   notice('Report recorded','Thank you. Your report is awaiting verification.');
  }catch(error){status.textContent=error.message}
  finally{submitting=false;suggested.disabled=comment.disabled=false;report.disabled=cancel.disabled=false}
 });
 const actions=element('div');
 actions.className='mass-report-actions';
 actions.append(cancel,report);
 show('Report incorrect time',
  element('p',mass.churchName+' \u00b7 '+mass.occurrenceDate),publishedTime(mass),
  timeLabel,commentLabel,
  element('p','Your report and email address are shared with the reviewing office. Changes require verification.'),status,actions);
}

export async function openMassReport(mass){
 if(dialog.open)return;
 if(!navigator.onLine){notice('Report a Mass time','Connect to the internet to report a Mass time.');return}
 const operation=++generation,box=element('div'),status=element('p','Loading Google sign-in\u2026');
 status.setAttribute('role','status');
 box.className='mass-report-google';
 const header=element('header');
 header.className='filter-panel-header';
 const close=button('',()=>dialog.close());
 close.className='bag-close';
 close.setAttribute('aria-label','Close report dialog');
 header.append(reportHeading('Report Incorrect Mass Time'),close);
 show(header,element('p',mass.churchName),publishedTime(mass),
  element('p','Sign in to send a correction.'),box,status);
 try{
  const [config]=await Promise.all([request('report-config'),loadGoogle()]);
  if(!dialog.open||generation!==operation)return;
  let verifying=false;
  window.google.accounts.id.initialize({client_id:config.google_client_id,nonce:config.nonce,auto_select:false,button_auto_select:false,
   callback:async ({credential})=>{
    if(!dialog.open||generation!==operation||verifying)return;
    verifying=true;
    try{
     const identity=await request('report-identity',{credential});
     if(!dialog.open||generation!==operation)return;
     const dailyLimitExempt=identity.dailyLimitExempt===true;
     if(!dailyLimitExempt&&reportedToday()){notice('Report a Mass time',dailyMessage);return}
     confirmReport(mass,credential,dailyLimitExempt);
    }catch(error){if(dialog.open&&generation===operation)status.textContent=error.message}
    finally{verifying=false}
   }});
  window.google.accounts.id.renderButton(box,{theme:'outline',size:'large'});
  status.textContent='';
 }catch(error){if(dialog.open&&generation===operation)status.textContent=error.message}
}

export function showMassConfirmation(date){
 const value=new Date(date+'T12:00Z');
 const formatted=new Intl.DateTimeFormat('en-MT',{dateStyle:'long',timeZone:'Europe/Malta'}).format(value);
 notice('Mass schedule confirmed by the church','Last confirmed: '+formatted);
}

