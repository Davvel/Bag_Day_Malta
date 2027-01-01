const QR_FILENAME='Bag-Day-Malta-Seller-QR-v1.1.521.png';
const EMPTY_MESSAGE='Add an item to Give or Sell to activate your personal QR code.';
const DEFAULT_LINE_2='Clearance Items';

async function stickerPng(rawQr,[line1,line2]){
 const image=new Image();
 image.src='data:image/png;base64,'+rawQr;
 await image.decode();

 const canvas=document.createElement('canvas');
 canvas.width=1240;
 canvas.height=1710;
 const context=canvas.getContext('2d');
 const panel=(x,y,width,height,radius,color)=>{
  context.beginPath();
  context.roundRect(x,y,width,height,radius);
  context.fillStyle=color;
  context.fill();
 };
 const line=(text,y,size,color,weight=700)=>{
  context.fillStyle=color;
  context.font=`${weight} ${size}px Arial, sans-serif`;
  context.fillText(text,620,y,1120);
 };
 context.fillStyle='#fff';
 context.fillRect(0,0,1240,1710);
 panel(16,16,1208,1678,118,'#063c40');
 context.textAlign='center';
 context.textBaseline='middle';
 line(line1,101,92,'#fff');
 line('Scan QR code for',245,84,'#fff');
 line(line2,385,146,'#73f192',900);

 panel(70,474,1100,1100,75,'#fff');
 context.save();
 context.clip();
 context.imageSmoothingEnabled=false;
 context.drawImage(image,80,484,1080,1080);
 context.restore();
 line('Powered by BagDayMalta.eu',1635,64,'#fff');
 return canvas.toDataURL('image/png');
}

export function sellerSharing({dialog,previewDialog,request,signIn,notice}){
 const preview=previewDialog.querySelector('#sellerShareQr'),download=previewDialog.querySelector('#sellerShareDownload');
 const form=dialog.querySelector('#sellerShareLabels'),error=dialog.querySelector('#sellerShareError');
 const generate=form.querySelector('button[type="submit"]');
 const fields=[form.elements.line1,form.elements.line2];
 let button,owner=null,generation=0,pending=null,displayName='',legacyNames=[],rawQr=null,previewRevision=0,returnFocus=null;
 const defaults=()=>[displayName,DEFAULT_LINE_2];
 const storageKey=()=>`bagday.reuse.qr-labels.${owner}`;
 const labels=()=>fields.map(field=>field.value);
 function fill(values){fields.forEach((field,index)=>{field.value=values[index]})}
 function savedLabels(){
  try{
   const saved=JSON.parse(localStorage.getItem(storageKey()));
   if(Array.isArray(saved)&&saved.length===2&&saved.every(value=>typeof value==='string')){
    const [first,second]=saved.map(value=>value.slice(0,80));
    return [legacyNames.includes(first.trim().toLowerCase())?displayName:first,second];
   }
  }catch{}
  return defaults();
 }
 function clearPreview(){
  previewRevision++;
  preview.hidden=download.hidden=error.hidden=true;
  preview.removeAttribute('src');
  download.removeAttribute('href');
 }
 function saveLabels(){
  if(owner)try{localStorage.setItem(storageKey(),JSON.stringify(labels()))}catch{}
  clearPreview();
 }
 form.oninput=saveLabels;
 dialog.querySelector('#sellerShareDefaults').onclick=()=>{fill(defaults());saveLabels()};
 form.onsubmit=async event=>{
  event.preventDefault();
  if(!rawQr)return;
  clearPreview();
  const revision=previewRevision, values=labels();
  try{
   const sticker=await stickerPng(rawQr,values);
   if(revision!==previewRevision||!dialog.open)return;
   preview.alt=[values[0],'Scan QR code for',values[1],'Powered by BagDayMalta.eu'].filter(Boolean).join('. ');
   preview.src=sticker;
   download.href=sticker;
   download.download=QR_FILENAME;
   preview.hidden=download.hidden=false;
   previewDialog.showModal();
  }catch{
   if(revision===previewRevision&&dialog.open)error.hidden=false;
  }
 };

 function updateButton(){
  if(!button)return;
  button.classList.toggle('share-signed-out',!owner);
  button.setAttribute('aria-label',owner?'Share QR':'Share QR. Sign in to share your items');
  button.setAttribute('aria-busy',String(!!pending));
  button.querySelector('.share-label').textContent=pending?'Checking…':'Share QR';
 }

 function close(){
  if(previewDialog.open)previewDialog.close();
  if(dialog.open)dialog.close();
  rawQr=null;
  clearPreview();
 }

 function reset(){
  generation++;
  pending?.abort();
  pending=null;
  close();
  updateButton();
 }

 function setOwner(id,alias,oldNames=[]){
  displayName=alias?.trim().slice(0,80)||'Bag Day seller';
  legacyNames=oldNames.filter(name=>typeof name==='string'&&name.trim())
   .map(name=>name.trim().slice(0,80).toLowerCase());
  if(id===owner)return;
  owner=id;
  reset();
 }

 async function check(focusTarget=button){
  returnFocus=focusTarget||button;
  if(!owner){await signIn();return}
  if(pending||dialog.open)return;
  const controller=new AbortController(),started=generation;
  pending=controller;
  updateButton();
  try{
   const data=await request('/reuse/seller-share',{signal:controller.signal});
   if(started!==generation||data.user_id!==owner)return;
   if(!data.available){notice('Share my items',EMPTY_MESSAGE,()=>returnFocus?.focus?.({preventScroll:true}));return}
   rawQr=data.qr_png;
   fill(savedLabels());
   dialog.showModal();
  }catch(error){
   if(started!==generation)return;
   const requestFailed=error.status!==undefined;
   const title=requestFailed?'Could not check your items':'Could not create your QR code';
   notice(title,requestFailed?error.message:'Try again to prepare your sticker.',()=>returnFocus?.focus?.({preventScroll:true}),{label:'Retry',run:()=>check(returnFocus)});
  }finally{
   if(pending===controller){pending=null;updateButton()}
  }
 }

 dialog.querySelector('.bag-close').onclick=close;
 previewDialog.querySelector('.bag-close').onclick=()=>previewDialog.close();
 previewDialog.onclose=()=>{
  if(dialog.open&&!previewDialog.open){
   clearPreview();
   generate.focus({preventScroll:true});
  }
 };
 dialog.oncancel=event=>{event.preventDefault();close()};
 dialog.onclose=()=>{if(!dialog.open)returnFocus?.focus?.({preventScroll:true});returnFocus=null};
 return {setOwner,reset,open(node){void check(node||button)},bind(node){button=node;button.onclick=()=>check(button);updateButton()}};
}
