const QR_FILENAME='Bag-Day-Malta-Seller-QR-v1.1.503.png';
const EMPTY_MESSAGE='Add an item to Give or Sell to activate your personal QR code and shareable link.';

export function sellerSharing({dialog,request,signIn,notice}){
 const field=id=>dialog.querySelector('#'+id);
 const status=field('sellerShareStatus');
 let button,owner=null,generation=0,presentation=0,pending=null,posterWindow=null;

 function updateButton(){
  if(!button)return;
  button.classList.toggle('share-signed-out',!owner);
  button.setAttribute('aria-label',owner?'Share my items':'Share my items. Sign in to share your items');
  button.setAttribute('aria-busy',String(!!pending));
  button.querySelector('.share-label').textContent=pending?'Checking items…':'Share my items';
 }

 function close(){
  presentation++;
  posterWindow?.close();
  posterWindow=null;
  if(dialog.open)dialog.close();
 }

 function reset(){
  generation++;
  pending?.abort();
  pending=null;
  close();
  field('sellerShareName').textContent='';
  field('sellerShareLink').value='';
  for(const id of ['sellerShareQr','sellerShareLogo'])field(id).removeAttribute('src');
  for(const id of ['sellerShareDownload','sellerWhatsAppDraft','sellerEmailDraft'])field(id).removeAttribute('href');
  for(const id of ['sellerShareWhatsApp','sellerShareEmail','sellerShareCopy','sellerShareRegistered'])field(id).onclick=null;
  field('sellerPoster').onsubmit=null;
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
   open(data);
  }catch(error){
   if(started!==generation)return;
   notice('Could not check your items',error.message,()=>button?.focus(),{label:'Retry',run:check});
  }finally{
   if(pending===controller){pending=null;updateButton()}
  }
 }

 function open(data){
  const started=++presentation;
  const current=()=>started===presentation&&dialog.open;
  const qrUrl='data:image/png;base64,'+data.qr_png;
  const qr=field('sellerShareQr'),link=field('sellerShareLink'),logo=field('sellerShareLogo');
  field('sellerShareName').textContent=data.display_name;
  qr.src=qrUrl;
  link.value=data.link;
  link.onclick=()=>link.select();
  logo.hidden=!data.logo_url;
  logo.onerror=()=>{logo.hidden=true};
  if(data.logo_url)logo.src=data.logo_url;
  else logo.removeAttribute('src');
  status.textContent='';

  const bytes=Uint8Array.from(atob(data.qr_png),char=>char.charCodeAt(0));
  const file=new File([bytes],QR_FILENAME,{type:'image/png'});
  const download=field('sellerShareDownload');
  download.href=qrUrl;
  download.download=QR_FILENAME;
  const whatsapp=field('sellerWhatsAppDraft'),emailDraft=field('sellerEmailDraft');
  whatsapp.href='https://wa.me/?text='+encodeURIComponent(data.link);
  emailDraft.href='mailto:?subject='+encodeURIComponent('My items on Bag Day Malta')+'&body='+encodeURIComponent(data.link);

  async function shareFile(fallback,manualText){
   const payload={files:[file],text:data.link};
   try{
    if(navigator.share&&navigator.canShare?.(payload)){await navigator.share(payload);return}
   }catch(error){if(error.name==='AbortError'||!current())return}
   status.textContent=manualText;
   fallback.click();
  }
  field('sellerShareWhatsApp').onclick=()=>shareFile(whatsapp,'Download the QR code to attach it in WhatsApp.');
  field('sellerShareEmail').onclick=()=>shareFile(emailDraft,'Download the QR code to attach it to your email.');

  field('sellerShareCopy').onclick=async()=>{
   try{
    await navigator.clipboard.writeText(data.link);
    if(current())status.textContent='Link copied.';
   }catch{
    if(!current())return;
    link.focus();link.select();status.textContent='Copy the selected link.';
   }
  };

  const email=field('sellerShareRegistered');
  email.disabled=false;
  email.onclick=async()=>{
   email.disabled=true;
   status.textContent='Sending email…';
   try{
    await request('/reuse/seller-share/email',{method:'POST',body:{user_id:data.user_id}});
    if(current())status.textContent='Sent to your registered email.';
   }catch(error){if(current())status.textContent=error.message}
   finally{if(current())email.disabled=false}
  };

  const poster=field('sellerPoster');
  const print=field('sellerPosterPrint');
  poster.hidden=!data.poster_enabled;
  print.disabled=false;
  poster.onsubmit=async event=>{
   event.preventDefault();
   if(print.disabled)return;
   const printView=window.open('','_blank');
   if(!printView){status.textContent='Allow pop-ups to open the print preview.';return}
   printView.opener=null;
   posterWindow=printView;
   print.disabled=true;
   status.textContent='Preparing poster…';
   try{
    const result=await request('/reuse/seller-share/poster',{method:'POST',body:{user_id:data.user_id,size:field('sellerPosterSize').value}});
    if(!current()||printView.closed){printView.close();if(current())status.textContent='';return}
    const doc=printView.document;
    doc.open();doc.write(result.html);doc.close();
    await Promise.race([
     Promise.all([...doc.images].map(image=>image.decode().catch(()=>{if(image.matches('.logo,.brand-mark'))image.remove()}))),
     new Promise(resolve=>setTimeout(resolve,3000))
    ]);
    if(current()&&!printView.closed){
     status.textContent='Poster opened for printing.';
     printView.focus();printView.print();
    }
   }catch(error){printView.close();if(current())status.textContent=error.message}
   finally{
    if(posterWindow===printView)posterWindow=null;
    if(current())print.disabled=false;
   }
  };
  dialog.showModal();
 }

 dialog.querySelector('.bag-close').onclick=close;
 dialog.oncancel=event=>{event.preventDefault();close()};
 dialog.onclose=()=>{if(!dialog.open)button?.focus({preventScroll:true})};
 return {setOwner,reset,bind(node){button=node;button.onclick=check;updateButton()}};
}
