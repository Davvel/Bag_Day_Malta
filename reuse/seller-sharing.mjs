const QR_FILENAME='Bag-Day-Malta-Seller-QR-v1.1.504.png';
const EMPTY_MESSAGE='Add an item to Give or Sell to activate your personal QR code.';

async function stickerPng(rawQr){
 const image=new Image();
 image.src='data:image/png;base64,'+rawQr;
 await image.decode();

 const canvas=document.createElement('canvas');
 canvas.width=1240;
 canvas.height=1580;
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
 context.fillRect(0,0,1240,1580);
 panel(16,16,1208,1548,118,'#063c40');
 context.textAlign='center';
 context.textBaseline='middle';
 line('Scan QR code for',120,84,'#fff');
 line('Clearance Items',255,146,'#73f192',900);

 panel(70,344,1100,1100,75,'#fff');
 context.save();
 context.clip();
 context.imageSmoothingEnabled=false;
 context.drawImage(image,80,354,1080,1080);
 context.restore();
 line('Powered by BagDayMalta.eu',1505,64,'#fff');
 return canvas.toDataURL('image/png');
}

export function sellerSharing({dialog,request,signIn,notice}){
 const preview=dialog.querySelector('#sellerShareQr'),download=dialog.querySelector('#sellerShareDownload');
 let button,owner=null,generation=0,pending=null;

 function updateButton(){
  if(!button)return;
  button.classList.toggle('share-signed-out',!owner);
  button.setAttribute('aria-label',owner?'Share my items':'Share my items. Sign in to share your items');
  button.setAttribute('aria-busy',String(!!pending));
  button.querySelector('.share-label').textContent=pending?'Checking items…':'Share my items';
 }

 function close(){
  if(dialog.open)dialog.close();
  preview.removeAttribute('src');
  download.removeAttribute('href');
 }

 function reset(){
  generation++;
  pending?.abort();
  pending=null;
  close();
  updateButton();
 }

 function setOwner(id){
  if(id===owner)return;
  owner=id;
  reset();
 }

 async function check(){
  if(!owner){await signIn();return}
  if(pending||dialog.open)return;
  const controller=new AbortController(),started=generation;
  pending=controller;
  updateButton();
  try{
   const data=await request('/reuse/seller-share',{signal:controller.signal});
   if(started!==generation||data.user_id!==owner)return;
   if(!data.available){notice('Share my items',EMPTY_MESSAGE,()=>button?.focus());return}
   const sticker=await stickerPng(data.qr_png);
   if(started!==generation)return;
   preview.src=sticker;
   download.href=sticker;
   download.download=QR_FILENAME;
   dialog.showModal();
  }catch(error){
   if(started!==generation)return;
   const requestFailed=error.status!==undefined;
   const title=requestFailed?'Could not check your items':'Could not create your QR code';
   notice(title,requestFailed?error.message:'Try again to prepare your sticker.',()=>button?.focus(),{label:'Retry',run:check});
  }finally{
   if(pending===controller){pending=null;updateButton()}
  }
 }

 dialog.querySelector('.bag-close').onclick=close;
 dialog.oncancel=event=>{event.preventDefault();close()};
 dialog.onclose=()=>{if(!dialog.open)button?.focus({preventScroll:true})};
 return {setOwner,reset,bind(node){button=node;button.onclick=check;updateButton()}};
}
