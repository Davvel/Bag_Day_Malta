const $=(root,selector)=>root.querySelector(selector);
const LABELS={
 en:{myProfile:'My profile',signedInGoogle:'Signed in with Google',giveOrSell:'Give or Sell',sellerAlias:'Seller name',publicSellerName:'This name appears on your public listings.',aliasNotSet:'Not set',chooseAlias:'Choose seller name',edit:'Edit',aliasChangeHint:'You can change your seller name once every 30 days.',reserveAliasHint:'Choose your public seller name before creating your first listing.',sellerQr:'Seller QR code',view:'View',signOut:'Sign out',closeProfile:'Close profile',closeSellerName:'Close seller name',sellerQrReady:'Your QR code is ready while you have an active listing.',sellerQrUnavailable:'Create an active listing to activate your QR code.',chooseSellerName:'Choose your seller name',changeSellerName:'Change your seller name',sellerNameIntro:'Choose the name people will see on your Give or Sell listings.',aliasUseHint:'Your chosen name is reserved for your seller profile.',sellerIdentityPrivate:'Your Google name and email stay private.',sellerNameLabel:'Public seller name',save:'Save',cancel:'Cancel',sellerAliasFailed:'Could not save your seller name.'},
 mt:{myProfile:'Il-profil tiegħi',signedInGoogle:'Dħalt bil-kont Google',giveOrSell:'Agħti jew Biegħ',sellerAlias:'Isem tal-bejjiegħ',publicSellerName:'Dan l-isem jidher fuq il-listings pubbliċi tiegħek.',aliasNotSet:'Mhux issettjat',chooseAlias:'Agħżel isem',edit:'Ibdel',aliasChangeHint:'Tista’ tibdel l-isem darba kull 30 jum.',reserveAliasHint:'Agħżel l-isem pubbliku qabel toħloq l-ewwel listing.',sellerQr:'QR tal-bejjiegħ',view:'Ara',signOut:'Oħroġ',closeProfile:'Agħlaq il-profil',closeSellerName:'Agħlaq l-isem tal-bejjiegħ',sellerQrReady:'Il-QR tiegħek lest waqt li jkollok listing attiv.',sellerQrUnavailable:'Oħloq listing attiv biex tattiva l-QR.',chooseSellerName:'Agħżel ismek',changeSellerName:'Ibdel ismek',sellerNameIntro:'Agħżel l-isem li jidher fuq il-listings tiegħek.',aliasUseHint:'L-isem magħżul jinżamm għall-profil tiegħek.',sellerIdentityPrivate:'Ismek u l-email tal-Google jibqgħu privati.',sellerNameLabel:'Isem pubbliku tal-bejjiegħ',save:'Issejvja',cancel:'Ikkanċella',sellerAliasFailed:'Ma stajniex insalvaw l-isem.'},
 it:{myProfile:'Il mio profilo',signedInGoogle:'Accesso con Google',giveOrSell:'Regala o vendi',sellerAlias:'Nome venditore',publicSellerName:'Questo nome appare nei tuoi annunci pubblici.',aliasNotSet:'Non impostato',chooseAlias:'Scegli il nome',edit:'Modifica',aliasChangeHint:'Puoi cambiare il nome ogni 30 giorni.',reserveAliasHint:'Scegli il nome pubblico prima del primo annuncio.',sellerQr:'QR venditore',view:'Visualizza',signOut:'Esci',closeProfile:'Chiudi profilo',closeSellerName:'Chiudi nome venditore',sellerQrReady:'Il QR è disponibile con un annuncio attivo.',sellerQrUnavailable:'Crea un annuncio attivo per abilitare il QR.',chooseSellerName:'Scegli il nome venditore',changeSellerName:'Modifica il nome venditore',sellerNameIntro:'Scegli il nome che apparirà nei tuoi annunci.',aliasUseHint:'Il nome scelto è riservato al tuo profilo.',sellerIdentityPrivate:'Nome ed email Google restano privati.',sellerNameLabel:'Nome pubblico venditore',save:'Salva',cancel:'Annulla',sellerAliasFailed:'Impossibile salvare il nome.'}
};

export function sellerProfile({dialog,aliasDialog,request,getMe,getCopy,refresh,signOut,sharing}){
 const aliasForm=$('form',aliasDialog),aliasInput=$('#sellerAliasInput',aliasDialog),aliasError=$('#sellerAliasError',aliasDialog),saveButton=$('#saveSellerAlias',aliasDialog);
 const aliasHeading=$('#sellerAliasTitle',aliasDialog),aliasIntro=$('#sellerAliasIntro',aliasDialog),aliasHint=$('#sellerAliasHint',aliasDialog),aliasPrivacy=$('#sellerAliasPrivacy',aliasDialog);
 const profileAlias=$('#sellerProfileAlias',dialog),aliasButton=$('#editSellerAlias',dialog),profileCopy=$('#sellerProfileCopy',dialog),qrButton=$('#sellerProfileQr',dialog),qrHint=$('#sellerProfileQrHint',dialog);
 let required=false,resolveRequired=null,saving=false;
 const account=()=>getMe();
 function render(){
 const copy=LABELS[getCopy().language]||LABELS.en,me=account(),alias=me?.seller_profile?.alias||'';
  $('#sellerProfileTitle',dialog).textContent=copy.myProfile;
  $('#sellerProfileGoogle',dialog).textContent=copy.signedInGoogle;
  $('#sellerProfileSection',dialog).textContent=copy.giveOrSell;
  $('#sellerProfileAliasLabel',dialog).textContent=copy.sellerAlias;
  $('#sellerProfileDescription',dialog).textContent=copy.publicSellerName;
  profileAlias.textContent=alias||copy.aliasNotSet;
  aliasButton.textContent=alias?copy.edit:copy.chooseAlias;
  profileCopy.textContent=alias?copy.aliasChangeHint:copy.reserveAliasHint;
  $('#sellerProfileQrTitle',dialog).textContent=copy.sellerQr;
  qrButton.textContent=copy.view;
  $('#sellerProfileSignOut',dialog).textContent=copy.signOut;
  $('#sellerProfileClose',dialog).setAttribute('aria-label',copy.closeProfile);
  const active=(me?.items||[]).some(item=>item.status==='LIVE'&&Date.parse(item.delete_at)>Date.now());
  qrButton.disabled=!active;
  qrHint.textContent=active?copy.sellerQrReady:copy.sellerQrUnavailable;
  dialog.lang=getCopy().language||document.documentElement.lang||'en';
 }
 function open(){if(!account())return;render();if(!dialog.open)dialog.showModal()}
 function finishRequired(value){const resolve=resolveRequired;resolveRequired=null;if(resolve)resolve(value)}
 function closeAlias(){
  if(aliasDialog.open)aliasDialog.close();
  if(required)finishRequired(false);
  required=false;
 }
 function chooseAlias(isRequired=false){
  required=isRequired;
  const copy=LABELS[getCopy().language]||LABELS.en,alias=account()?.seller_profile?.alias||'';
  aliasHeading.textContent=alias?copy.changeSellerName:copy.chooseSellerName;
  aliasIntro.textContent=copy.sellerNameIntro;
  aliasHint.textContent=alias?copy.aliasChangeHint:copy.aliasUseHint;
  aliasPrivacy.textContent=copy.sellerIdentityPrivate;
  $('#sellerAliasLabel',aliasDialog).textContent=copy.sellerNameLabel;
  $('#closeSellerAlias',aliasDialog).setAttribute('aria-label',copy.closeSellerName);
  $('#cancelSellerAlias',aliasDialog).textContent=copy.cancel;
  saveButton.textContent=copy.save;
  aliasInput.value=alias;
  aliasError.hidden=true;
  if(!aliasDialog.open)aliasDialog.showModal();
  aliasInput.focus({preventScroll:true});
  if(!isRequired)return Promise.resolve(false);
  return new Promise(resolve=>{resolveRequired=resolve});
 }
 aliasButton.onclick=()=>{void chooseAlias(false)};
 $('#sellerProfileClose',dialog).onclick=()=>dialog.close();
 $('#closeSellerAlias',aliasDialog).onclick=closeAlias;
 $('#cancelSellerAlias',aliasDialog).onclick=closeAlias;
 aliasDialog.oncancel=event=>{event.preventDefault();closeAlias()};
 aliasForm.onsubmit=async event=>{
  event.preventDefault();if(saving)return;
  saving=true;saveButton.disabled=true;aliasError.hidden=true;
  try{
   await request('/reuse/seller-profile',{method:'PATCH',body:{alias:aliasInput.value}});
   await refresh();render();aliasDialog.close();
   if(required){required=false;finishRequired(true)}
   else aliasButton.focus({preventScroll:true});
  }catch(error){aliasError.textContent=error.message||getCopy().sellerAliasFailed;aliasError.hidden=false;aliasInput.focus({preventScroll:true})}
  finally{saving=false;saveButton.disabled=false}
 };
 qrButton.onclick=()=>sharing.open(qrButton);
 $('#sellerProfileSignOut',dialog).onclick=()=>signOut();
 dialog.addEventListener('close',()=>{required=false;finishRequired(false)});
 return {open,chooseBeforeListing(){return chooseAlias(true)},refresh:render};
}
