import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {extname,resolve,sep} from 'node:path';
import {after,before,test} from 'node:test';
import {chromium} from 'playwright';

const root=resolve(import.meta.dirname,'..');
const site='https://bagday.test';
const sellerKey='seller-0123456789abcdef01234567';
const ownLink='https://bagdaymalta.eu/reuse/?seller=seller-1234567890abcdef12345678';
const png=readFileSync(resolve(root,'icons/icon-192.png'));
const qr=process.env.BAGDAY_TEST_QR?readFileSync(process.env.BAGDAY_TEST_QR).toString('base64'):png.toString('base64');
const empty={items:[],total:0,seller:null,banner:null};
const localities=[{locality_id:'Z',name:'Żejtun'},{locality_id:'K',name:'Kalkara'}];
const submitted_at=new Date().toISOString(),delete_at=new Date(Date.now()+86400000).toISOString();
const makeItem=(item_id,title,locality_id,asking_price=0)=>({item_id,title,asking_price,locality_id,submitted_at,delete_at,
 contact_mode:'LINK',external_url:'https://example.test/advert',title_translations:{}});
const marketplace=makeItem('market','General feed item','Z');
const sellerItems=Array.from({length:10},(_,i)=>makeItem('shop-'+i,'Clearance item '+i,'K',5));
let browser;
before(async()=>{browser=await chromium.launch({headless:true,
 ...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:process.platform==='win32'?{channel:'msedge'}:{})})});
after(()=>browser?.close());

async function setup(t,{signed=true,theme='dark',width=390}={}){
 const context=await browser.newContext({viewport:{width,height:760},serviceWorkers:'block',reducedMotion:'reduce'});
 t.after(()=>context.close());
 const state={owner:signed?'owner':null,available:true,shareChecks:0,lookups:[],delay:0,shareError:false,banner:true};
 await context.addInitScript(({theme})=>{
  localStorage.setItem('bag-day-appearance-v1',theme);
  localStorage.setItem('bag-day-analytics-consent-v1','denied');
  localStorage.setItem('bag-day-locality-v1','Żejtun');
  localStorage.setItem('bagday.giveOrSell.preferences.v1',JSON.stringify({promptSeen:true,offer:'free'}));
 },{theme});
 await context.route('**/*',route=>route.abort());
 await context.route(site+'/**',async route=>{
  const url=new URL(route.request().url());
  const file=resolve(root,'.'+url.pathname+(url.pathname.endsWith('/')?'index.html':''));
  if(!file.startsWith(root+sep))return route.abort();
  const contentType={'.html':'text/html','.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.png':'image/png','.svg':'image/svg+xml'}[extname(file)];
  try{return await route.fulfill({body:readFileSync(file),contentType})}catch{return route.fulfill({status:404})}
 });
 const date=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Malta',year:'numeric',month:'2-digit'}).formatToParts(new Date());
 const month=Number(date.find(part=>part.type==='month').value),year=Number(date.find(part=>part.type==='year').value);
 const sponsorExport='https://bagday-sponsor-export.davvel.workers.dev';
 await context.route(sponsorExport+'/**',route=>{
  const url=new URL(route.request().url());
  if(url.pathname==='/current.json')return route.fulfill({json:{format_version:1,version:'v',sponsor_count:2,slot_count:2,sponsors_url:'/exports/v/sponsors.csv',sponsor_slots_url:'/exports/v/sponsor_slots.csv'}});
  if(url.pathname.endsWith('sponsors.csv'))return route.fulfill({body:'SponsorID,SponsorName,DisplayText,ImageURL,URL\nA,Local Sponsor,Local advert,,https://example.test/local\nB,Other Sponsor,Other advert,,https://example.test/other\n'});
  return route.fulfill({body:`Month,Year,Locality,Slot,SponsorID\n${month},${year},Żejtun,1,A\n${month},${year},Żejtun,2,B\n`});
 });
 const headers={'Access-Control-Allow-Origin':site,'Access-Control-Allow-Credentials':'true','Access-Control-Allow-Headers':'Content-Type','Access-Control-Allow-Methods':'GET,POST,OPTIONS'};
 await context.route('https://api.bagdaymalta.eu/**',async route=>{
  const request=route.request(),url=new URL(request.url()),path=url.pathname.replace('/api/v1','');
  const json=(data,status=200)=>route.fulfill({status,headers,json:data});
  if(request.method()==='OPTIONS')return route.fulfill({status:204,headers});
  if(path==='/reuse/me')return state.owner?json({user:{user_id:state.owner},items:[{...marketplace,status:'LIVE',revision:1}],listing_limit:3}):json({},401);
  if(path==='/public/reuse/feed-preferences.json')return json({format_version:1,feature:'reuse-public-json-v1',revision:1,items:[marketplace],localities});
  if(path==='/public/community-adverts')return json({format_version:1,locality_targeting:true,maximum_sponsor_positions:3,items:[]});
  if(path==='/public/reuse/seller-items'){
   const body=request.postDataJSON();
   state.lookups.push({body,url:request.url()});
   const match=[sellerKey,'davvel','+356 9912 3456'].includes(body.value.toLowerCase());
   const delay=state.delay;
   if(delay)await new Promise(r=>setTimeout(r,delay));
   return json(match?{items:sellerItems,total:sellerItems.length,seller:{username:'davvel'},banner:state.banner?{
    id:'SHOP',sponsorName:'David Ironmonger',displayText:'David’s bargains',imageURL:site+'/icons/icon-192.png',
    url:'https://example.test/shop',locality:'Kalkara',month,year,position:1,expires_at:Date.now()+86400000
   }:null}:empty).catch(()=>{});
  }
  if(path==='/reuse/seller-share'){
   const owner=state.owner,available=state.available,failed=state.shareError;
   state.shareChecks++;
   if(state.delay)await new Promise(r=>setTimeout(r,state.delay));
   return json(failed?{error:{message:'Try again later'}}:{user_id:owner,available,display_name:'Our shop',link:ownLink,qr_png:qr,poster_enabled:false},failed?503:200).catch(()=>{});
  }
  if(path==='/reuse/seller-share/email')return json({sent:request.postDataJSON().user_id===state.owner});
  if(path==='/auth/public/config')return json({google_client_id:'fixture.apps.googleusercontent.com',nonce:'fixture'});
  if(path==='/auth/public/google'){state.owner='owner';return json({})}
  if(path==='/auth/public/logout'){state.owner=null;return json({})}
  return json({},404);
 });
 await context.route('https://accounts.google.com/gsi/client',route=>route.fulfill({contentType:'text/javascript',body:`window.google={accounts:{id:{
  initialize(options){window.fixtureSignIn=options.callback},renderButton(target){const button=document.createElement('button');
  button.textContent='Continue with Google';button.onclick=()=>window.fixtureSignIn({credential:'fixture'});target.append(button)}}}}` }));
 const page=await context.newPage(),errors=[];
 page.on('pageerror',error=>errors.push(error.message));
 page.setDefaultTimeout(6000);
 return {page,state,errors};
}

test('seller searches preserve disabled filters, release stale banners and clear permanent links on refresh',async t=>{
 const {page,state,errors}=await setup(t);
 await page.goto(site+'/reuse/?other=kept');
 await page.getByText('General feed item',{exact:true}).waitFor();
 await page.locator('#onlyMyItems').check();
 await page.locator('#allLocalities').uncheck();
 const seller=page.locator('#sellerQuery');
 await seller.fill('DAVVEL');
 assert.equal(await page.locator('#listingScopeFilters').evaluate(e=>e.disabled),true);
 assert.equal(await page.locator('#listingSearch').evaluate(e=>e.inert),true);
 await seller.press('Enter');
 await page.locator('#feed .item-row').nth(9).waitFor();
 await page.locator('[data-sponsor-id="SHOP"]').waitFor();
 assert.equal(await page.locator('.sponsor-slide').count(),1);
 await seller.fill('dav');
 await page.locator('[data-sponsor-id="SHOP"]').waitFor({state:'detached'});
 assert.equal(await page.locator('#feed .item-row').count(),0);
 await seller.press('Enter');
 await page.getByText('No available items found for this seller.').waitFor();
 await seller.fill('+356 9912 3456');
 await seller.press('Enter');
 await page.locator('#feed .item-row').nth(9).waitFor();
 assert.ok(state.lookups.every(lookup=>!lookup.url.includes('9912')));
 state.delay=350;
 await seller.fill('DAVVEL');
 await seller.press('Enter');
 await page.getByRole('button',{name:'Clear seller'}).click();
 await page.getByText('General feed item',{exact:true}).waitFor();
 assert.equal(await page.locator('#onlyMyItems').isChecked(),true);
 assert.equal(await page.locator('#allLocalities').isChecked(),false);
 state.delay=0;
 await page.goto(site+'/reuse/?seller='+sellerKey+'&other=kept');
 await page.locator('#feed .item-row').nth(9).waitFor();
 assert.equal(await seller.inputValue(),'davvel');
 await seller.fill('   ');
 await page.getByText('General feed item',{exact:true}).waitFor();
 assert.equal(new URL(page.url()).search,'?other=kept');
 await page.reload();
 await page.getByText('General feed item',{exact:true}).waitFor();
 assert.equal(await seller.inputValue(),'');
 assert.equal(state.shareChecks,0);
 assert.deepEqual(errors,[]);
});

for(const [theme,width] of [['dark',390],['light',320]])test(`mobile ${theme} sharing checks only on press and uses the signed-in seller`,async t=>{
 const {page,state,errors}=await setup(t,{signed:false,theme,width});
 await page.goto(site+'/reuse/?seller='+sellerKey);
 await page.locator('#feed .item-row').nth(9).waitFor();
 if(process.env.BAGDAY_QA_OUTPUT)await page.screenshot({path:resolve(process.env.BAGDAY_QA_OUTPUT,`seller-filter-${theme}-v1.1.503.png`)});
 const button=page.locator('#shareMyItems'),dialog=page.locator('#sellerShareDialog');
 assert.equal(await button.evaluate(e=>e.classList.contains('share-signed-out')),true);
 assert.equal(await page.locator('html').getAttribute('data-theme'),theme);
 await button.focus();
 await button.press('Enter');
 await page.locator('#signinDialog').waitFor();
 await page.waitForFunction(()=>!window.BAG_DAY_VIEWPORT.gesturesBlocked());
 await page.locator('#closeSignin').click();
 await page.locator('#signinDialog').waitFor({state:'hidden'});
 await button.click();
 await page.getByText('Continue with Google').click();
 await page.waitForFunction(()=>!document.querySelector('#shareMyItems').classList.contains('share-signed-out'));
 assert.equal(state.shareChecks,0);
 state.available=false;
 await button.click();
 await page.getByText('Add an item to Give or Sell to activate your personal QR code and shareable link.').waitFor();
 await page.locator('#listingNoticeDismiss').click();
 state.shareError=true;
 await button.click();
 await page.getByText('Could not check your items').waitFor();
 state.shareError=false;state.available=true;state.delay=300;
 await page.locator('#listingNoticeAction').click();
 await button.click();
 await dialog.waitFor();
 assert.equal(state.shareChecks,3);
 assert.equal(await page.locator('#sellerShareLink').inputValue(),ownLink);
 assert.equal(await page.locator('#sellerPoster').isVisible(),false);
 assert.equal(await dialog.evaluate(e=>e.scrollWidth>e.clientWidth),false);
 assert.equal(await page.locator('#browseControls').evaluate(e=>e.scrollWidth>e.clientWidth),false);
 assert.equal(await dialog.locator('.bag-close').getAttribute('aria-label'),'Close sharing');
 if(process.env.BAGDAY_QA_OUTPUT)await page.screenshot({path:resolve(process.env.BAGDAY_QA_OUTPUT,`seller-sharing-${theme}-v1.1.503.png`)});
 await page.evaluate(()=>{
  Object.defineProperties(navigator,{
   clipboard:{value:{writeText:async value=>{window.copiedSellerLink=value}},configurable:true},
   share:{value:async data=>{window.sharedSellerLink=data.text;window.sharedSellerFile=data.files[0].type},configurable:true},
   canShare:{value:()=>true,configurable:true}
  });
 });
 await page.locator('#sellerShareCopy').click();
 await page.getByText('Link copied.').waitFor();
 assert.equal(await page.evaluate(()=>window.copiedSellerLink),ownLink);
 await page.locator('#sellerShareWhatsApp').click();
 assert.deepEqual(await page.evaluate(()=>[window.sharedSellerLink,window.sharedSellerFile]),[ownLink,'image/png']);
 assert.equal(await page.locator('#sellerEmailDraft').getAttribute('href'),'mailto:?subject=My%20items%20on%20Bag%20Day%20Malta&body='+encodeURIComponent(ownLink));
 await page.evaluate(()=>{
  Object.defineProperty(navigator,'canShare',{value:()=>false,configurable:true});
  for(const id of ['sellerWhatsAppDraft','sellerEmailDraft']){
   document.querySelector('#'+id).addEventListener('click',event=>{event.preventDefault();window.shareFallback=event.currentTarget.href});
  }
 });
 await page.locator('#sellerShareEmail').click();
 assert.match(await page.evaluate(()=>window.shareFallback),/^mailto:/);
 await page.locator('#sellerShareWhatsApp').click();
 assert.equal(await page.evaluate(()=>window.shareFallback),'https://wa.me/?text='+encodeURIComponent(ownLink));
 const downloadEvent=page.waitForEvent('download');
 await page.locator('#sellerShareDownload').click();
 assert.equal((await downloadEvent).suggestedFilename(),'Bag-Day-Malta-Seller-QR-v1.1.503.png');
 await page.locator('#sellerShareRegistered').click();
 await page.getByText('Sent to your registered email.').waitFor();
 await dialog.locator('.bag-close').click();
 await page.waitForFunction(()=>document.activeElement?.id==='shareMyItems');
 await button.click();
 await page.waitForFunction(()=>document.querySelector('#shareMyItems').getAttribute('aria-busy')==='true');
 state.owner='different';
 await page.evaluate(()=>window.dispatchEvent(new StorageEvent('storage',{key:'bag-day-account-refresh'})));
 await page.waitForFunction(()=>document.querySelector('#shareMyItems').getAttribute('aria-busy')==='false');
 assert.equal(await dialog.isVisible(),false);
 await page.locator('#signout').click();
 await page.waitForFunction(()=>document.querySelector('#shareMyItems').classList.contains('share-signed-out'));
 assert.equal(state.shareChecks,4);
 assert.deepEqual(errors,[]);
});
