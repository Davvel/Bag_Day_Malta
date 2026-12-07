const DB='bagday-mass-schedules';
function openDB(){return new Promise((resolve,reject)=>{const r=indexedDB.open(DB,1);r.onupgradeneeded=()=>r.result.createObjectStore('data');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});}
async function access(mode,value){const db=await openDB();try{return await new Promise((resolve,reject)=>{const tx=db.transaction('data',mode),store=tx.objectStore('data'),r=mode==='readonly'?store.get('current'):store.put(value,'current');tx.oncomplete=()=>resolve(r.result);tx.onabort=tx.onerror=()=>reject(tx.error);});}finally{db.close();}}
export function validData(data){return Array.isArray(data?.churches)&&data.churches.length>0&&data.churches.every(c=>c&&typeof c.id==='string'&&typeof c.locality==='string'&&typeof c.name==='string');}
export async function readCached(){try{const entry=await access('readonly');return validData(entry?.data)?entry:null;}catch{return null;}}
async function request(path,timeoutMs){const r=await fetch(new URL(path,import.meta.url),{cache:'no-store',signal:AbortSignal.timeout(timeoutMs)});if(!r.ok)throw Error('Mass data unavailable');return r;}
export async function checkSchedules(current){
 const manifest=await (await request('version.json',20000)).json();
 if(!/^[a-f0-9]{64}$/.test(manifest.version)||!Number.isSafeInteger(manifest.bytes)||manifest.bytes<=0)throw Error('Invalid Mass version');
 if(current?.version===manifest.version)return current;
 const bytes=await (await request('churches.json',60000)).arrayBuffer();
 const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),v=>v.toString(16).padStart(2,'0')).join('');
 if(hash!==manifest.version||bytes.byteLength!==manifest.bytes)throw Error('Mass publication not yet consistent');
 const data=JSON.parse(new TextDecoder().decode(bytes));if(!validData(data))throw Error('Invalid Mass schedules');
 const entry={version:hash,data};try{await access('readwrite',entry);}catch(error){console.warn('Mass offline storage unavailable',error);}return entry;
}
