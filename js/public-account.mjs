import {request} from '../reuse/client.mjs?v=1.1.285';
const buttons=[...document.querySelectorAll('[data-public-account]')];
const profileEnabled=buttons.some(button=>button.hasAttribute("data-account-profile"));
let email="";
let signed=false,known=false,busy=false,loadGoogle,refreshPending;
const icon=entering=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${entering?'<path d="M13 4h6a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-6"/><path d="M3 12h12m-5-5 5 5-5 5"/>':'<path d="M11 4H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h6"/><path d="M21 12H9m5-5-5 5 5 5"/>'}</svg>`;
const dialog=document.createElement('dialog');dialog.className='bagday-account-dialog';dialog.setAttribute('aria-labelledby','publicAccountTitle');
dialog.innerHTML='<header><h2 id="publicAccountTitle">Sign in with Google</h2><button type="button" data-close aria-label="Close" class="bag-close"></button></header><p>Use your Bag Day account across the public screens.</p><div data-google></div><p data-error role="status"></p>';
let profile;
if(profileEnabled){
 dialog.classList.add('account-profile-style');
 dialog.querySelector('header').classList.add('bagday-dialog-header');
 dialog.querySelector('h2').textContent='Sign in to continue';
 dialog.querySelector('header + p').textContent='Use your Google account to continue.';
 profile=document.createElement('dialog');
 profile.className='bagday-account-dialog account-profile-style';
 profile.setAttribute('aria-labelledby','publicProfileTitle');
 profile.innerHTML='<header class="bagday-dialog-header"><h2 id="publicProfileTitle">My profile</h2><button type="button" class="bag-close" aria-label="Close profile"></button></header><div class="account-profile-body"><div class="account-identity"><span>Signed in with Google</span><bdi data-email></bdi></div><p data-error role="status" hidden></p><button type="button" data-sign-out>Sign out</button></div>';
 profile.querySelector('.bag-close').onclick=()=>profile.close();
 profile.querySelector('[data-sign-out]').onclick=()=>logout(profile);
 document.body.append(profile);
}
document.body.append(dialog);dialog.querySelector('[data-close]').onclick=()=>dialog.close();
function paint(){
 for(const button of buttons){
  const action=!known?'Retry account status':signed?'Sign out':'Sign in with Google';
  const label=!known?action:signed?'Sign out of Bag Day':'Sign in to Bag Day with Google';
  if(button.hasAttribute('data-account-profile')){
   const text=!known?'Retry account':signed?'My profile':'Sign in';
   button.textContent=text;
   button.disabled=busy;
   button.title=text;
   button.dataset.accountState=!known?'unknown':signed?'signed-in':'signed-out';
   continue;
  }
  if(button.hasAttribute('data-account-text'))button.textContent=action;
  else button.innerHTML=icon(!known||!signed);
  button.disabled=busy;
  button.setAttribute('aria-label',label);
  button.title=action;
  button.dataset.accountState=!known?'unknown':signed?'signed-in':'signed-out';
 }
}
function refresh(){
 if(busy)return;
 if(refreshPending)return refreshPending;
 refreshPending=(async()=>{
  const previous=signed;
  try{const me=await request('/reuse/me');email=me.user?.email||'';signed=true;known=true}
  catch(error){
   known=error.status===401||error.code==='R17';
   if(known){signed=false;email='';profile?.close()}
  }
  paint();
  if(known&&previous!==signed)window.dispatchEvent(new CustomEvent('bag-day-account-changed',{detail:{signed_in:signed}}));
 })().finally(()=>{refreshPending=null});
 return refreshPending;
}
function announce(){window.dispatchEvent(new CustomEvent('bag-day-account-changed',{detail:{signed_in:signed}}));try{localStorage.setItem('bag-day-account-refresh',String(Date.now()))}catch{}}
async function login(){
 dialog.querySelector('[data-error]').textContent='Loading Google sign-in…';dialog.showModal();
 try{
  const config=await request('/auth/public/config');
  if(!window.google?.accounts){loadGoogle ||= new Promise((resolve,reject)=>{const s=document.createElement('script');s.src='https://accounts.google.com/gsi/client';s.onload=resolve;s.onerror=()=>{loadGoogle=null;s.remove();reject(Error('Google sign-in could not load. Please try again.'))};document.head.append(s)});await loadGoogle}
  if(!dialog.open)return;
  google.accounts.id.initialize({client_id:config.google_client_id,nonce:config.nonce,callback:async r=>{
   try{await request('/auth/public/google',{method:'POST',body:{credential:r.credential}});dialog.close();await refresh();try{localStorage.setItem('bag-day-account-refresh',String(Date.now()))}catch{}}catch(e){dialog.querySelector('[data-error]').textContent=e.message}
  }});
  const box=dialog.querySelector('[data-google]');box.replaceChildren();google.accounts.id.renderButton(box,{theme:'outline',size:'large',width:Math.min(320,innerWidth-64)});dialog.querySelector('[data-error]').textContent='';
 }catch(e){dialog.querySelector('[data-error]').textContent=e.message}
}
async function logout(surface){
 if(busy)return;
 busy=true;paint();
 const control=surface.querySelector('[data-sign-out]');
 if(control)control.disabled=true;
 try{
  await request('/auth/public/logout',{method:'POST',body:{}});
  signed=false;email='';profile?.close();announce();
 }catch(error){
  if(!surface.open)surface.showModal();
  const status=surface.querySelector('[data-error]');
  status.textContent=error.message;
  status.hidden=false;
 }finally{
  if(control)control.disabled=false;
  busy=false;paint();
 }
}
for(const button of buttons)button.onclick=async()=>{
 if(busy)return;
 if(!known){await refresh();if(!known)return}
 if(!signed){await login();return}
 if(button.hasAttribute('data-account-profile')){
  profile.querySelector('[data-email]').textContent=email;
  profile.querySelector('[data-error]').hidden=true;
  profile.showModal();
  return;
 }
 await logout(dialog);
};
window.BAG_DAY_PUBLIC_ACCOUNT={refresh};
window.addEventListener('pageshow',refresh);window.addEventListener('storage',e=>{if(e.key==='bag-day-account-refresh')refresh()});
refresh();
