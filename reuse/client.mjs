import {publishedRequest,invalidatePublicFeed} from './public-feed.mjs?v=1.1.487';
import {REUSE_CONFIG} from './config.mjs?v=1.1.252';
export class ReuseError extends Error{constructor(message,status,code){super(message);this.status=status;this.code=code}}
export async function request(path,{method='GET',body,timeout=20000,signal}={}){
 if(method==='GET'&&/^\/public\/reuse\/(?:items|localities)(?:\?|$)/.test(path))return publishedRequest(path);
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeout);
 const cancel=()=>controller.abort();
 if(signal?.aborted)cancel();
 else signal?.addEventListener('abort',cancel,{once:true});
 try{const r=await fetch(REUSE_CONFIG.apiBase+'/api/v1'+path,{method,credentials:'include',cache:'no-store',signal:controller.signal,headers:body?{'Content-Type':'application/json'}:{},...(body?{body:JSON.stringify(body)}:{})});let data;try{data=await r.json()}catch{throw new ReuseError('REUSE is temporarily unavailable. Please try again later.',r.status)}if(!r.ok)throw new ReuseError(data.error?.message||data.message||'Please try again.',r.status,data.error?.code);if(method!=='GET'&&!['/reuse/icons/title-name','/reuse/categories/suggest','/reuse/conditions/suggest'].includes(path)&&!path.startsWith('/public/reuse/seller-items?')&&!path.startsWith('/reuse/seller-share/'))invalidatePublicFeed();if(r.headers.get('X-Reuse-Publication')==='pending')data.publication_pending=true;return data}
 catch(e){if(e instanceof ReuseError)throw e;throw new ReuseError('Could not connect to REUSE. Check your connection and try again.',0)}finally{clearTimeout(timer);signal?.removeEventListener('abort',cancel)}
}
export const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
