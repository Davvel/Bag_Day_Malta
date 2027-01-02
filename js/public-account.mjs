import {openSignIn, showAccountError} from './sign-in-dialog.mjs?v=1.1.546';
import {request} from '../reuse/client.mjs?v=1.1.285';
const buttons=[...document.querySelectorAll('[data-public-account]')];
const profileEnabled=buttons.some(button=>button.hasAttribute("data-account-profile"));
let email="";
let signed=false,known=false,busy=false,refreshPending;
const icon=entering=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${entering?'<path d="M13 4h6a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-6"/><path d="M3 12h12m-5-5 5 5-5 5"/>':'<path d="M11 4H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h6"/><path d="M21 12H9m5-5-5 5 5 5"/>'}</svg>`;
let profile;
if(profileEnabled){
 profile=document.createElement('dialog');
 profile.className='bagday-account-dialog account-profile-style';
 profile.setAttribute('aria-labelledby','publicProfileTitle');
 profile.innerHTML='<header class="bagday-dialog-header"><h2 id="publicProfileTitle">My profile</h2><button type="button" class="bag-close" aria-label="Close profile"></button></header><div class="account-profile-body"><div class="account-identity"><span>Signed in with Google</span><bdi data-email></bdi></div><p data-error role="status" hidden></p><button type="button" data-sign-out>Sign out</button></div>';
 profile.querySelector('.bag-close').onclick=()=>profile.close();
 profile.querySelector('[data-sign-out]').onclick=()=>logout(profile);
 document.body.append(profile);
}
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
function login(){
 return openSignIn({request,onSignedIn:()=>{
  signed=true;paint();announce();
  if(profileEnabled)void refresh();
 }});
}
async function logout(surface){
 if(busy)return;
 busy=true;paint();
 const control=surface?.querySelector('[data-sign-out]');
 if(control)control.disabled=true;
 try{
  await request('/auth/public/logout',{method:'POST',body:{}});
  signed=false;email='';profile?.close();announce();
 }catch(error){
  if(!surface){showAccountError(error);return}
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
 await logout();
};
window.BAG_DAY_PUBLIC_ACCOUNT={refresh};
window.addEventListener('pageshow',refresh);window.addEventListener('storage',e=>{if(e.key==='bag-day-account-refresh')refresh()});
refresh();
