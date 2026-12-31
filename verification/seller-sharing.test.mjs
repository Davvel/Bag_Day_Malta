import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {extname,resolve,sep} from 'node:path';
import {after,before,test} from 'node:test';
import {chromium} from 'playwright';

const root=resolve(import.meta.dirname,'..');
const site='https://bagday.test';
const sellerKey='seller-0123456789abcdef01234567';
const png=readFileSync(resolve(root,'icons/icon-192.png'));
const qr=process.env.BAGDAY_TEST_QR?readFileSync(process.env.BAGDAY_TEST_QR).toString('base64'):png.toString('base64');
const matchId='a'.repeat(64);
const empty={items:[],total:0,seller:null,sponsor_match_id:null};
const localities=[{locality_id:'Z',name:'Żejtun'},{locality_id:'K',name:'Kalkara'},{locality_id:'W',name:'San Pawl il-Baħar'}];
const submitted_at=new Date().toISOString(),delete_at=new Date(Date.now()+86400000).toISOString();
const makeItem=(item_id,title,locality_id,asking_price=0)=>({item_id,title,asking_price,locality_id,submitted_at,delete_at,
 owner_name:'David',contact_mode:'LINK',external_url:'https://example.test/advert',title_translations:{}});
const marketplace=makeItem('market','General feed item','Z');
const sellerItems=Array.from({length:10},(_,i)=>makeItem('shop-'+i,'Clearance item '+i,'K',5));
let browser;
before(async()=>{browser=await chromium.launch({headless:true,
 ...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:process.platform==='win32'?{channel:'msedge'}:{})})});
after(()=>browser?.close());

async function setup(t,{signed=true,theme='dark',width=390,now=new Date(),matches={A:matchId},extraMarketplace=false,
 reducedMotion='reduce',hasTouch=false,mockClock=false,storedPreferences={promptSeen:true,offer:'free'}}={}){
 const context=await browser.newContext({viewport:{width,height:760},serviceWorkers:'block',reducedMotion,hasTouch});
 t.after(()=>context.close());
 const state={owner:signed?'owner':null,available:true,shareChecks:0,lookups:[],delay:0,shareError:false,
  matches,version:'v',manifestRequests:0,exportUnavailable:false,itemSeller:{username:'davvel',key:sellerKey}};
 await context.addInitScript(({theme,storedPreferences})=>{
  localStorage.setItem('bag-day-appearance-v1',theme);
  localStorage.setItem('bag-day-analytics-consent-v1','denied');
  localStorage.setItem('bag-day-locality-v1','Żejtun');
  if(storedPreferences)localStorage.setItem('bagday.giveOrSell.preferences.v1',JSON.stringify(storedPreferences));
 },{theme,storedPreferences});
 await context.route('**/*',route=>route.abort());
 await context.route(site+'/**',async route=>{
  const url=new URL(route.request().url());
  const file=resolve(root,'.'+url.pathname+(url.pathname.endsWith('/')?'index.html':''));
  if(!file.startsWith(root+sep))return route.abort();
  const contentType={'.html':'text/html','.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.png':'image/png','.svg':'image/svg+xml'}[extname(file)];
  try{return await route.fulfill({body:readFileSync(file),contentType})}catch{return route.fulfill({status:404})}
 });
 const date=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Malta',year:'numeric',month:'2-digit'}).formatToParts(now);
 const month=Number(date.find(part=>part.type==='month').value),year=Number(date.find(part=>part.type==='year').value);
 const sponsorExport='https://bagday-sponsor-export.davvel.workers.dev';
 await context.route(sponsorExport+'/**',route=>{
  const url=new URL(route.request().url());
  if(url.pathname==='/current.json'){
   state.manifestRequests++;
   if(state.exportUnavailable)return route.fulfill({status:503});
   const prefix=`/exports/${state.version}/`;
   return route.fulfill({json:{format_version:1,version:state.version,sponsor_count:2,slot_count:2,
    sponsors_url:prefix+'sponsors.csv',sponsor_slots_url:prefix+'sponsor_slots.csv',...(state.matches?{sponsor_match_ids:state.matches}:{})}});
  }
  if(url.pathname.endsWith('sponsors.csv'))return route.fulfill({body:`SponsorID,SponsorName,DisplayText,ImageURL,URL\nA,Local Sponsor,Local advert,${site}/icons/icon-192.png,https://example.test/local\nB,Other Sponsor,Other advert,${site}/icons/icon-192.png,https://example.test/other\n`});
  return route.fulfill({body:`Month,Year,Locality,Slot,SponsorID\n${month},${year},Żejtun,1,A\n${month},${year},Żejtun,2,B\n`});
 });
 const headers={'Access-Control-Allow-Origin':site,'Access-Control-Allow-Credentials':'true','Access-Control-Allow-Headers':'Content-Type','Access-Control-Allow-Methods':'GET,POST,OPTIONS'};
 await context.route('https://api.bagdaymalta.eu/**',async route=>{
  const request=route.request(),url=new URL(request.url()),path=url.pathname.replace('/api/v1','');
  const json=(data,status=200)=>route.fulfill({status,headers,json:data});
  if(request.method()==='OPTIONS')return route.fulfill({status:204,headers});
  if(path==='/reuse/me')return state.owner?json({user:{user_id:state.owner},contributor:{display_name:'David',status:'APPROVED'},items:[{...marketplace,status:'LIVE',revision:1}],listing_limit:3}):json({},401);
  if(path==='/public/reuse/feed-preferences.json')return json({format_version:1,feature:'reuse-public-json-v1',revision:1,
   items:extraMarketplace?[marketplace,makeItem('paid-market','Paid marketplace item','Z',5)]:[marketplace],localities});
  if(/^\/(?:public\/)?reuse\/items\/[^/]+\/seller$/.test(path))return json({seller:state.itemSeller});
  if(path==='/public/community-adverts')return json({format_version:1,locality_targeting:true,maximum_sponsor_positions:3,items:[]});
  if(path==='/public/reuse/seller-items'){
   const body=request.postDataJSON();
   state.lookups.push({body,url:request.url()});
   const match=[sellerKey,'davvel','35699123456'].includes(body.value.toLowerCase());
   const delay=state.delay;
   if(delay)await new Promise(r=>setTimeout(r,delay));
   return json(match?{items:sellerItems,total:sellerItems.length,seller:{username:'davvel'},sponsor_match_id:matchId}:empty).catch(()=>{});
  }
  if(path==='/reuse/seller-share'){
   const owner=state.owner,available=state.available,failed=state.shareError;
   state.shareChecks++;
   if(state.delay)await new Promise(r=>setTimeout(r,state.delay));
   return json(failed?{error:{message:'Try again later'}}:{user_id:owner,available,qr_png:qr},failed?503:200).catch(()=>{});
  }
  if(path==='/auth/public/config')return json({google_client_id:'fixture.apps.googleusercontent.com',nonce:'fixture'});
  if(path==='/auth/public/google'){state.owner='owner';return json({})}
  if(path==='/auth/public/logout'){state.owner=null;return json({})}
  return json({},404);
 });
 await context.route('https://accounts.google.com/gsi/client',route=>route.fulfill({contentType:'text/javascript',body:`window.google={accounts:{id:{
  initialize(options){window.fixtureSignIn=options.callback},renderButton(target){const button=document.createElement('button');
  button.textContent='Continue with Google';button.onclick=()=>window.fixtureSignIn({credential:'fixture'});target.append(button)}}}}` }));
 const page=await context.newPage(),errors=[];
 if(mockClock)await page.clock.install({time:now});
 else await page.clock.setFixedTime(now);
 page.on('pageerror',error=>errors.push(error.message));
 page.setDefaultTimeout(6000);
 return {page,state,errors};
}
async function expandFilters(page){
 const toggle=page.locator('#browseRibbonToggle');
 if(await toggle.getAttribute('aria-expanded')==='false')await toggle.click();
 await page.waitForFunction(()=>!document.querySelector('#browseRibbon').hasAttribute('data-sliding'));
}

test('Show all items clears My Items, search, locality, and active saved filters',async t=>{
 const {page}=await setup(t,{extraMarketplace:true});
 await page.goto(site+'/reuse/');
 await page.getByText('General feed item',{exact:true}).waitFor();
 await page.waitForFunction(()=>!window.BAG_DAY_VIEWPORT.gesturesBlocked());
 await expandFilters(page);
 const mine=page.locator('#onlyMyItems');
 const saved=page.locator('#useSavedFilters');
 const search=page.locator('#listingTitleQuery');
 await mine.check();
 await page.locator('#allLocalities').uncheck();
 await search.fill('General');
 await search.press('Enter');
 await page.getByRole('button',{name:'About these results'}).click();
 await page.locator('#listingResultsInfo').getByRole('button',{name:'Show all items'}).click();
 await page.getByText('Paid marketplace item',{exact:true}).waitFor();
 assert.equal(await mine.isChecked(),false);
 assert.equal(await page.locator('#sellerFrameHeader').isVisible(),false);
 assert.equal(await page.locator('#allLocalities').isChecked(),true);
 assert.equal(await search.inputValue(),'');
 assert.equal(await saved.isChecked(),false);
 assert.equal(await page.locator('#savedFiltersControl').isVisible(),true);
});

test('seller searches preserve disabled filters, release stale banners and clear permanent links on refresh',async t=>{
 const {page,state,errors}=await setup(t);
 await page.goto(site+'/reuse/?other=kept');
 await page.getByText('General feed item',{exact:true}).waitFor();
 await page.waitForFunction(()=>!window.BAG_DAY_VIEWPORT.gesturesBlocked());
 await expandFilters(page);
 await page.locator('#onlyMyItems').check();
 await page.locator('#sellerFrameHeader').getByRole('heading',{name:'David',exact:true}).waitFor();
 await page.getByRole('button',{name:'Clear My Items'}).click();
 assert.equal(await page.locator('#onlyMyItems').isChecked(),false);
 assert.equal(await page.locator('#sellerFrameHeader').isVisible(),false);
 await page.locator('#onlyMyItems').check();
 await page.locator('#allLocalities').uncheck();
 await page.locator('label[for="useSavedFilters"]').click();
 assert.equal(await page.locator('#useSavedFilters').isChecked(),false);
 const openPreferences=async()=>{
  await page.waitForFunction(()=>!window.BAG_DAY_VIEWPORT.gesturesBlocked());
  await expandFilters(page);
  await page.locator('#openPreferences').click();
  await page.locator('#preferencesDialog').waitFor();
 };
 const panel=page.locator('#preferencesDialog');
 const seller=page.locator('#sellerQuery');
 const apply=()=>panel.getByRole('button',{name:'Save and apply'}).click();
 await openPreferences();
 assert.equal(await panel.locator('.seller-filter-divider').textContent(),'OR');
 assert.equal(await page.locator('#browseControls .seller-filter-divider').count(),0);
 assert.equal(await panel.locator('.preference-disclosure').last().evaluate(field=>
  field.getBoundingClientRect().bottom<=document.querySelector('.seller-filter-divider').getBoundingClientRect().top),true);
 await seller.fill('DAVVEL');
 assert.equal(await panel.locator('#ordinaryPreferenceFields').evaluate(e=>e.disabled&&e.inert),true);
 assert.equal(state.lookups.length,0);
 await seller.press('Enter');
 await page.locator('#feed .item-row').nth(9).waitFor();
 assert.equal(await page.locator('#listingScopeFilters').evaluate(e=>e.disabled),true);
 assert.equal(await page.locator('#listingSearch').evaluate(e=>e.inert),true);
 await page.waitForFunction(()=>document.querySelector('#sponsorPanel').dataset.carouselCount==='1');
 assert.equal(await page.locator('[data-sponsor-id="A"]').count(),1);
 assert.equal(state.manifestRequests,1);
 await openPreferences();
 await seller.fill('cancelled');
 await panel.getByRole('button',{name:'Cancel',exact:true}).click();
 assert.equal(await page.locator('#feed .item-row').count(),10);
 await openPreferences();
 assert.equal(await seller.inputValue(),'DAVVEL');
 await seller.fill('dav');
 await apply();
 await page.waitForFunction(()=>document.querySelector('#sponsorPanel').dataset.carouselCount==='2');
 await page.getByText('No available items found for this seller.').waitFor();
 await openPreferences();
 await seller.fill('35699123456');
 await apply();
 await page.locator('#feed .item-row').nth(9).waitFor();
 await page.waitForFunction(()=>document.querySelector('#sponsorPanel').dataset.carouselCount==='1');
 assert.ok(state.lookups.every(lookup=>!lookup.url.includes('9912')));
 state.delay=350;
 await openPreferences();
 await seller.fill('DAVVEL');
 await apply();
 await openPreferences();
 await panel.getByRole('button',{name:'Clear seller'}).click();
 await panel.waitFor({state:'hidden'});
 await page.getByText('General feed item',{exact:true}).waitFor();
 assert.equal(await page.locator('#onlyMyItems').isChecked(),true);
 assert.equal(await page.locator('#allLocalities').isChecked(),false);
 assert.equal(await page.locator('#useSavedFilters').isEnabled(),true);
 assert.equal(await page.locator('#useSavedFilters').isChecked(),false);
 state.delay=0;
 await page.goto(site+'/reuse/?seller='+sellerKey+'&other=kept');
 await page.locator('#feed .item-row').nth(9).waitFor();
 await openPreferences();
 assert.equal(await seller.inputValue(),'davvel');
 await seller.fill('   ');
 await apply();
 await page.getByText('General feed item',{exact:true}).waitFor();
 assert.equal(new URL(page.url()).search,'?other=kept');
 await page.reload();
 await page.getByText('General feed item',{exact:true}).waitFor();
 await openPreferences();
 assert.equal(await seller.inputValue(),'');
 assert.equal(state.shareChecks,0);
 assert.deepEqual(errors,[]);
});

for(const [theme,width,signed] of [['dark',390,true],['light',320,false]])test(`mobile ${theme} item details link to the unique seller`,async t=>{
 const {page,state,errors}=await setup(t,{signed,theme,width});
 await page.goto(site+'/reuse/?other=kept');
 const item=page.locator('#feed .item-row').first(),dialog=page.locator('#detailsDialog');
 await item.waitFor();
 await page.waitForFunction(()=>!window.BAG_DAY_VIEWPORT.gesturesBlocked());
 await item.click();
 const seller=dialog.locator('.listing-detail-seller');
 const handle=seller.getByRole('link',{name:'View items by davvel'});
 await handle.waitFor();
 const otherItems=seller.getByRole('link',{name:'See other items'});
 assert.equal(await otherItems.getAttribute('href'),await handle.getAttribute('href'));
 assert.deepEqual(await otherItems.evaluate(el=>[getComputedStyle(el).textDecorationLine,getComputedStyle(el).fontSize]),
  await handle.evaluate(el=>[getComputedStyle(el).textDecorationLine,getComputedStyle(el).fontSize]));
 assert.match(await dialog.locator('.detail-location').textContent(),/By David.*Żejtun/);
 assert.equal(await dialog.evaluate(el=>el.scrollWidth>el.clientWidth),false);
 assert.equal(new URL(await handle.getAttribute('href')).searchParams.get('seller'),sellerKey);
 if(process.env.BAGDAY_QA_OUTPUT)await page.screenshot({path:resolve(process.env.BAGDAY_QA_OUTPUT,`listing-seller-${theme}-v1.1.506.png`)});
 await dialog.locator('#closeDetails').click();
 state.itemSeller=null;
 const missing=page.waitForResponse(response=>response.url().endsWith('/items/market/seller'));
 await item.click();
 await missing;
 assert.equal(await seller.isVisible(),false);
 await dialog.locator('#closeDetails').click();
 state.itemSeller={username:'davvel',key:sellerKey};
 await item.click();
 if(signed)await handle.click();
 else await otherItems.press('Enter');
 await dialog.waitFor({state:'hidden'});
 await page.locator('#feed .item-row').nth(9).waitFor();
 assert.deepEqual(state.lookups.at(-1).body,{value:sellerKey,link:true});
 assert.equal(new URL(page.url()).searchParams.get('other'),'kept');
 assert.equal(new URL(page.url()).searchParams.has('seller'),false);
 assert.deepEqual(errors,[]);
});

test('ordinary carousel cache refresh handles legacy metadata, duplicate IDs and stale exports',async t=>{
 const now=new Date('2026-11-10T12:00:00Z');
 const {page,state,errors}=await setup(t,{now,matches:null});
 await page.goto(site+'/reuse/?seller='+sellerKey);
 await page.locator('#feed .item-row').nth(9).waitFor();
 const count=async value=>page.waitForFunction(n=>document.querySelector('#sponsorPanel').dataset.carouselCount===n,String(value));
 await count(2);
 const sellerRequests=state.lookups.length;
 const dailyRefresh=async day=>{
  await page.clock.setFixedTime(new Date(now.getTime()+day*86400000+10));
  await page.evaluate(()=>window.BAG_DAY_SPONSORS.refresh());
 };
 state.version='v2';state.matches={A:matchId,B:matchId};
 await page.evaluate(()=>window.BAG_DAY_SPONSORS.refresh());
 assert.equal(state.manifestRequests,1);
 await dailyRefresh(1);
 await count(2);
 state.version='v3';state.matches={A:matchId};
 await dailyRefresh(2);
 await count(1);
 assert.equal(await page.locator('[data-sponsor-id="B"]').count(),0);
 assert.equal(state.lookups.length,sellerRequests);
 await page.reload();
 await page.getByText('General feed item',{exact:true}).waitFor();
 await count(2);
 await page.goto(site+'/reuse/?seller='+sellerKey);
 await page.locator('#feed .item-row').nth(9).waitFor();
 await count(1);
 assert.equal(state.manifestRequests,3);
 state.exportUnavailable=true;
 await dailyRefresh(3);
 await count(2);
 assert.deepEqual(errors,[]);
});

for(const [theme,width] of [['dark',390],['light',320]])test(`mobile ${theme} seller frame stays visible and clears in one tap`,async t=>{
 const {page,errors}=await setup(t,{theme,width});
 const qr=site+'/reuse/?seller='+sellerKey+'&other=kept';
 const frame=page.locator('#listingFrame'),header=frame.locator('#sellerFrameHeader');
 const scroll=page.locator('#reuseScroll'),firstCard=page.locator('#feed .reuse-list-card').first();
 const ready=async()=>{
  await header.getByRole('heading',{name:'Seller: davvel'}).waitFor();
  await page.locator('#feed .item-row').nth(9).waitFor();
 };
 await page.goto(qr);
 await ready();
 assert.equal(await page.locator('#browseRibbonToggle').getAttribute('aria-expanded'),'false');
 await page.waitForFunction(()=>!window.BAG_DAY_VIEWPORT.gesturesBlocked());
 await expandFilters(page);
 assert.equal(new URL(page.url()).search,'?other=kept');
 assert.equal(await frame.evaluate(el=>getComputedStyle(el).borderTopStyle),'double');
 const headerBox=await header.boundingBox(),scrollBox=await page.locator('#reuseScroll').boundingBox();
 assert.ok(headerBox.y+headerBox.height<=scrollBox.y);
 assert.ok((await firstCard.boundingBox()).y>=scrollBox.y);
 if(process.env.BAGDAY_RIBBON_QA)await page.screenshot({path:resolve(process.env.BAGDAY_RIBBON_QA,`seller-frame-${theme}-v1.1.516.png`)});
 await scroll.evaluate(el=>{el.scrollTop=35});
 assert.equal(await scroll.evaluate(el=>el.scrollTop),35);
 assert.ok((await firstCard.boundingBox()).y<scrollBox.y);
 assert.equal(await page.evaluate(({x,y})=>Boolean(document.elementFromPoint(x,y)?.closest('#feed')),
  {x:scrollBox.x+scrollBox.width/2,y:scrollBox.y-1}),false);
 assert.deepEqual(await header.boundingBox(),headerBox);
 await scroll.evaluate(el=>{el.scrollTop=270});
 assert.ok(await scroll.evaluate(el=>el.scrollTop>0));
 assert.deepEqual(await header.boundingBox(),headerBox);
 await page.waitForFunction(()=>!window.BAG_DAY_VIEWPORT.gesturesBlocked());
 await page.locator('#browseRibbonToggle').click();
 const foldedHeader=await header.boundingBox(),foldedScroll=await scroll.boundingBox();
 assert.ok(foldedHeader.y+foldedHeader.height<=foldedScroll.y);
 assert.ok(foldedScroll.height>scrollBox.height);
 if(process.env.BAGDAY_RIBBON_QA)await page.screenshot({path:resolve(process.env.BAGDAY_RIBBON_QA,`seller-frame-folded-${theme}-v1.1.516.png`)});
 await header.getByRole('button',{name:'Clear seller'}).click();
 await header.waitFor({state:'hidden'});
 await page.getByText('General feed item',{exact:true}).waitFor();
 assert.equal(await scroll.evaluate(el=>el.scrollTop),0);
 assert.equal(await page.locator('#useSavedFilters').isChecked(),true);

 await page.goto(qr);
 await ready();
 await page.reload();
 await page.getByText('General feed item',{exact:true}).waitFor();
 assert.equal(await header.isVisible(),false);

 await page.goto(qr);
 await ready();
 await page.evaluate(()=>{
  for(const hidden of [true,false]){
   Object.defineProperty(document,'hidden',{configurable:true,value:hidden});
   document.dispatchEvent(new Event('visibilitychange'));
  }
  delete document.hidden;
 });
 await header.waitFor({state:'hidden'});
 await page.getByText('General feed item',{exact:true}).waitFor();

 if(theme==='dark'){
  await page.goto(qr);
  await ready();
  await page.evaluate(()=>{
   window.dispatchEvent(new PageTransitionEvent('pagehide',{persisted:true}));
   window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}));
  });
  await header.waitFor({state:'hidden'});
  await page.getByText('General feed item',{exact:true}).waitFor();
 }

 await page.goto(site+'/reuse/?seller=obsolete');
 await page.getByText('No available items found for this seller.').waitFor();
 assert.equal(await header.isVisible(),true);
 await page.waitForFunction(()=>!window.BAG_DAY_VIEWPORT.gesturesBlocked());
 await header.getByRole('button',{name:'Clear seller'}).click();
 await page.getByText('General feed item',{exact:true}).waitFor();
 assert.deepEqual(errors,[]);
});

for(const [theme,width] of [['dark',390],['light',320]])test(`mobile ${theme} saved filters switch confirms leaving seller view`,async t=>{
 const {page,errors}=await setup(t,{theme,width,extraMarketplace:true,hasTouch:true,
  reducedMotion:theme==='dark'?'no-preference':'reduce'});
 await page.goto(site+'/reuse/?seller='+sellerKey);
 const sellerHeader=page.locator('#sellerFrameHeader');
 await page.locator('#feed .item-row').nth(9).waitFor();
 await page.waitForFunction(()=>!window.BAG_DAY_VIEWPORT.gesturesBlocked());
 const saved=page.getByRole('switch',{name:'Use saved filters'});
 const label=page.locator('label[for="useSavedFilters"]');
 const bubble=page.getByRole('dialog',{name:'You’re viewing one seller. Clear seller view?'});
 const keep=bubble.getByRole('button',{name:'Keep viewing'});
 const clear=bubble.getByRole('button',{name:'Clear seller'});
 await expandFilters(page);

 assert.equal(await saved.isChecked(),true);
 assert.equal(await saved.isEnabled(),true);
 if(theme==='dark')await label.click();
 else {await saved.focus();await saved.press('Space')}
 await bubble.waitFor();
 assert.equal(await saved.isChecked(),true);
 assert.equal(await keep.evaluate(el=>document.activeElement===el),true);
 const box=await bubble.boundingBox();
 assert.ok(box.x>=0&&box.x+box.width<=width);
 if(process.env.BAGDAY_QA_OUTPUT)await page.screenshot({path:resolve(process.env.BAGDAY_QA_OUTPUT,`saved-filters-confirm-${theme}-v1.1.508.png`)});
 await keep.click();
 await bubble.waitFor({state:'hidden'});
 assert.equal(await sellerHeader.isVisible(),true);
 assert.equal(await saved.isChecked(),true);

 await label.click();
 await keep.press('Escape');
 await bubble.waitFor({state:'hidden'});
 assert.equal(await saved.evaluate(el=>document.activeElement===el),true);
 await label.click();
 await clear.click();
 await bubble.waitFor({state:'hidden'});
 await sellerHeader.waitFor({state:'hidden'});
 const paid=page.getByText('Paid marketplace item',{exact:true});
 await paid.waitFor();
 assert.equal(await saved.isChecked(),false);
 assert.equal(await saved.evaluate(el=>document.activeElement===el),true);

 await label.click();
 await paid.waitFor({state:'hidden'});
 assert.equal(await saved.isChecked(),true);
 assert.equal(await sellerHeader.isVisible(),false);
 assert.equal(await bubble.isVisible(),false);
 assert.deepEqual(errors,[]);
});

test('the closed filter handle bounces on entry, refresh, and every twenty seconds',async t=>{
 const {page,errors}=await setup(t,{reducedMotion:'no-preference',mockClock:true});
 const toggle=page.locator('#browseRibbonToggle');
 const ribbon=page.locator('#browseRibbon');
 const peek=page.locator('#browseControlsPanel.ribbon-peeking');
 await page.goto(site+'/reuse/');
 await page.getByText('General feed item',{exact:true}).waitFor();
 const firstRow=await page.locator('#browsePrimary').boundingBox();
 await peek.waitFor();
 const motion=await peek.evaluate(async panel=>{
  const animation=panel.getAnimations().find(value=>value.animationName==='browse-ribbon-peek');
  animation.pause();
  await animation.ready;
  const handle=panel.querySelector('.ribbon-handle');
  const positions=time=>{
   animation.currentTime=time;
   return [panel.getBoundingClientRect().bottom,handle.getBoundingClientRect().top];
  };
  const start=positions(0),dip=positions(450);
  animation.play();
  const {duration,iterations}=animation.effect.getTiming();
  return [dip[0]-start[0],dip[1]-start[1],duration,iterations];
 });
 assert.deepEqual(motion,[10,10,1000,2]);
 assert.equal(await toggle.getAttribute('aria-expanded'),'false');
 assert.equal(await ribbon.evaluate(panel=>panel.inert),true);
 assert.equal(await ribbon.evaluate(panel=>panel.getBoundingClientRect().height),0);
 assert.deepEqual(await page.locator('#browsePrimary').boundingBox(),firstRow);
 await peek.waitFor({state:'hidden'});
 await page.clock.fastForward(10_000);
 assert.equal(await peek.count(),0);
 await page.clock.fastForward(20_000);
 await peek.waitFor();
 await expandFilters(page);
 await page.clock.fastForward(40_000);
 assert.equal(await peek.count(),0);
 await toggle.click();
 await page.waitForFunction(()=>!document.querySelector('#browseRibbon').hasAttribute('data-sliding'));
 await page.clock.fastForward(20_000);
 await peek.waitFor();
 await page.reload();
 await peek.waitFor();
 assert.deepEqual(errors,[]);
});

test('reduced motion skips the filter handle hint',async t=>{
 const {page}=await setup(t,{mockClock:true});
 await page.goto(site+'/reuse/');
 await page.getByText('General feed item',{exact:true}).waitFor();
 assert.equal(await page.locator('#browseRibbonToggle').getAttribute('aria-expanded'),'false');
 await page.clock.fastForward(40_000);
 assert.equal(await page.locator('#browseControlsPanel.ribbon-peeking').count(),0);
});

test('saved preference controls appear on save, count active groups, and persist when switched off',async t=>{
 const {page,errors}=await setup(t,{storedPreferences:null,extraMarketplace:true});
 await page.goto(site+'/reuse/');
 const preferences=page.locator('#preferencesDialog');
 const toggle=page.locator('#browseRibbonToggle');
 const savedControl=page.locator('#savedFiltersControl');
 await preferences.waitFor();
 await page.waitForFunction(()=>!window.BAG_DAY_VIEWPORT.gesturesBlocked());
 await preferences.getByRole('button',{name:'Browse all'}).click();
 await preferences.waitFor({state:'hidden'});
 await page.getByText('Paid marketplace item',{exact:true}).waitFor();
 await page.waitForFunction(()=>!window.BAG_DAY_VIEWPORT.gesturesBlocked());
 assert.equal(await toggle.getAttribute('aria-expanded'),'false');
 assert.equal(await toggle.innerText(),'Filters');
 await expandFilters(page);
 assert.equal(await savedControl.isVisible(),false);
 await page.locator('#openPreferences').click();
 await preferences.locator('select[name="offer"]').selectOption('free');
 await preferences.locator('.preference-disclosure summary').first().click();
 const categories=preferences.locator('input[name="categoryIds"]');
 await categories.nth(0).check();
 await categories.nth(1).check();
 await preferences.getByRole('button',{name:'Save and apply'}).click();
 assert.equal(await toggle.getAttribute('aria-expanded'),'false');
 assert.equal(await toggle.innerText(),'Filters (2)');
 assert.equal(await toggle.evaluate(el=>document.activeElement===el),true);
 await page.waitForFunction(()=>!window.BAG_DAY_VIEWPORT.gesturesBlocked());
 await expandFilters(page);
 await page.locator('label[for="useSavedFilters"]').click();
 assert.equal(await page.locator('#useSavedFilters').isChecked(),false);
 assert.equal(await savedControl.isVisible(),true);
 assert.equal(await toggle.innerText(),'Filters');
 await page.getByText('Paid marketplace item',{exact:true}).waitFor();
 await toggle.click();
 await page.locator('#listingTitleQuery').fill('General');
 await page.locator('#listingTitleQuery').press('Enter');
 assert.equal(await toggle.innerText(),'Filters (1)');
 await page.reload();
 await page.waitForFunction(()=>document.querySelector('#browseRibbonToggle').innerText==='Filters (2)');
 assert.equal(await toggle.getAttribute('aria-expanded'),'false');
 await page.waitForFunction(()=>!window.BAG_DAY_VIEWPORT.gesturesBlocked());
 await expandFilters(page);
 assert.equal(await savedControl.isVisible(),true);
 assert.deepEqual(errors,[]);
});

for(const [theme,width] of [['dark',390],['light',320]])test(`mobile ${theme} listing controls fold and clear locality`,async t=>{
 const {page,errors}=await setup(t,{theme,width,extraMarketplace:true});
 await page.goto(site+'/reuse/');
 await page.getByText('General feed item',{exact:true}).waitFor();
 await page.waitForFunction(()=>!window.BAG_DAY_VIEWPORT.gesturesBlocked());
 const locality=page.locator('#browseLocality');
 const all=page.locator('#allLocalities');
 const search=page.locator('#listingTitleQuery');
 const searchButton=page.locator('#listingSearch').getByRole('button',{name:'Search',exact:true});
 const mine=page.getByRole('checkbox',{name:'My Items',exact:true});
 const toggle=page.locator('#browseRibbonToggle');
 const panel=page.locator('#browseControlsPanel');
 const settled=()=>page.waitForFunction(()=>!document.querySelector('#browseRibbon').hasAttribute('data-sliding'));
 assert.equal(await toggle.getAttribute('aria-expanded'),'false');
 assert.equal(await toggle.innerText(),'Filters (1)');
 assert.equal(await page.locator('#browseRibbon').evaluate(el=>el.inert&&el.getBoundingClientRect().height===0),true);
 const foldedPanel=await panel.boundingBox();
 const firstRow=await page.locator('#browsePrimary').boundingBox();
 const border=await panel.evaluate(el=>getComputedStyle(el).borderTop);
 assert.match(border,/1px solid/);
 await expandFilters(page);
 assert.equal(await panel.evaluate(el=>getComputedStyle(el).borderTop),border);
 assert.ok((await panel.boundingBox()).height>foldedPanel.height);
 assert.deepEqual(await page.locator('#browsePrimary').boundingBox(),firstRow);
 assert.equal(await all.isChecked(),true);
 assert.equal(await locality.isVisible(),false);
 const searchBox=await search.boundingBox(),submitBox=await searchButton.boundingBox();
 assert.ok(submitBox.x>searchBox.x&&submitBox.x+submitBox.width<=searchBox.x+searchBox.width);
 const addBox=await page.getByRole('button',{name:'Add Item',exact:true}).boundingBox();
 const shareBox=await page.getByRole('button',{name:'Share QR',exact:true}).boundingBox();
 const mineBox=await mine.boundingBox();
 const mineText=await page.locator('.own-listings-text').boundingBox();
 const mineControl=await page.locator('.own-listings').boundingBox();
 const scopeBox=await page.locator('.all-localities').boundingBox();
 const filtersBox=await page.locator('.preference-results-controls').boundingBox();
 const resultsBox=await page.locator('#resultsSummary').boundingBox();
 const countBox=await page.locator('#resultCount').boundingBox();
 const infoButtonBox=await page.locator('#showResultsInfo').boundingBox();
 assert.equal(addBox.y,searchBox.y);
 assert.ok(searchBox.x+searchBox.width<=scopeBox.x);
 assert.equal(addBox.y,scopeBox.y);
 assert.ok(scopeBox.x+scopeBox.width<=addBox.x&&addBox.x-scopeBox.x-scopeBox.width<6);
 assert.equal(addBox.x+addBox.width,shareBox.x+shareBox.width);
 assert.deepEqual([addBox.x,addBox.width,addBox.height],[shareBox.x,shareBox.width,shareBox.height]);
 assert.deepEqual([scopeBox.x,scopeBox.width,scopeBox.height],[mineControl.x,mineControl.width,mineControl.height]);
 assert.ok(mineBox.y>=searchBox.y+searchBox.height&&mineBox.x-mineText.x-mineText.width>=4);
 assert.ok(mineBox.x+mineBox.width<=shareBox.x&&mineBox.y>=shareBox.y&&mineBox.y<shareBox.y+shareBox.height);
 assert.ok(scopeBox.height>=44&&shareBox.height>=44);
 assert.equal(filtersBox.x,searchBox.x);
 assert.ok(filtersBox.y>=searchBox.y+searchBox.height&&filtersBox.y-(searchBox.y+searchBox.height)<8);
 assert.equal(resultsBox.x,scopeBox.x);
 assert.ok(Math.abs((countBox.x+infoButtonBox.x+infoButtonBox.width)/2-resultsBox.x-resultsBox.width/2)<1);
 assert.ok(Math.abs(countBox.y+countBox.height/2-(shareBox.y+shareBox.height+filtersBox.y+filtersBox.height)/2)<1);
 if(process.env.BAGDAY_RIBBON_QA)await page.screenshot({path:resolve(process.env.BAGDAY_RIBBON_QA,`listing-expanded-${theme}-v1.1.517.png`)});
 await page.locator('#openSort').click();
 const sortBox=await page.locator('#listingSortOptions').boundingBox();
 assert.ok(sortBox.x>=0&&sortBox.x+sortBox.width<=width);
 await search.fill('General');
 await searchButton.click();
 await page.locator('#showResultsInfo').click();
 const info=page.locator('#listingResultsInfo');
 await info.waitFor();
 const infoBox=await info.boundingBox();
 assert.ok(infoBox.x>=0&&infoBox.x+infoBox.width<=width);
 await page.locator('#showResultsInfo').click();
 await all.uncheck();
 await locality.selectOption('W');
 assert.equal(await all.isVisible(),false);
 assert.equal(await locality.inputValue(),'W');
 assert.equal(await locality.locator('option:checked').textContent(),'San Pawl il-Baħar');
 const localityBox=await locality.boundingBox();
 const clearBox=await page.locator('#clearBrowseLocality').boundingBox();
 assert.equal(localityBox.y,addBox.y);
 assert.equal(clearBox.y,addBox.y);
 assert.equal(clearBox.width,44);
 assert.equal(localityBox.x,scopeBox.x);
 assert.ok(clearBox.x+clearBox.width<=addBox.x);
 assert.equal(await locality.evaluate(select=>getComputedStyle(select).textOverflow),'ellipsis');
 assert.equal(await toggle.innerText(),'Filters (3)');
 await page.getByRole('button',{name:'Show all localities'}).click();
 assert.equal(await all.isChecked(),true);
 assert.equal(await locality.isVisible(),false);
 assert.equal(await page.evaluate(()=>document.activeElement.id),'allLocalities');
 assert.equal(await search.inputValue(),'General');
 const before=await page.locator('#reuseScroll').boundingBox();
 await toggle.click();
 await settled();
 const after=await page.locator('#reuseScroll').boundingBox();
 assert.ok(after.height>before.height);
 assert.equal(await page.locator('#browseRibbon').evaluate(panel=>panel.inert),true);
 assert.equal(await page.locator('header .section-title').isVisible(),true);
 assert.equal(await page.getByText('General feed item',{exact:true}).isVisible(),true);
 assert.deepEqual(await panel.boundingBox(),foldedPanel);
 assert.deepEqual(await page.locator('#browsePrimary').boundingBox(),firstRow);
 const showFilters=toggle.getByText('Filters (2)',{exact:true});
 const labelBox=await showFilters.boundingBox();
 const chevronBox=await toggle.locator('svg').boundingBox();
 assert.ok(labelBox.x+labelBox.width<=chevronBox.x);
 assert.ok(Math.abs(labelBox.y+labelBox.height/2-chevronBox.y-chevronBox.height/2)<1);
 if(process.env.BAGDAY_RIBBON_QA)await page.screenshot({path:resolve(process.env.BAGDAY_RIBBON_QA,`listing-collapsed-${theme}-v1.1.517.png`)});
 await showFilters.click();
 assert.equal(await toggle.getAttribute('aria-expanded'),'true');
 await settled();
 await toggle.click();
 await settled();
 const handle=await toggle.boundingBox();
 const touch=await page.context().newCDPSession(page);
 const x=handle.x+handle.width/2,y=handle.y+handle.height/2;
 await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
 await touch.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:y+40}]});
 await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 await touch.detach();
 assert.equal(await toggle.getAttribute('aria-expanded'),'true');
 await settled();
 assert.equal(await search.inputValue(),'General');
 await toggle.press('Enter');
 assert.equal(await toggle.getAttribute('aria-expanded'),'false');
 await toggle.press('Space');
 assert.equal(await toggle.getAttribute('aria-expanded'),'true');
 await settled();
 await page.locator('#openPreferences').click();
 await page.locator('#sellerQuery').fill('davvel');
 await page.locator('#sellerQuery').press('Enter');
 const seller=page.locator('#clearSellerFrame');
 await seller.waitFor();
 assert.equal(await page.locator('#onlyMyItems').isDisabled(),true);
 assert.equal(await toggle.getAttribute('aria-expanded'),'false');
 assert.equal(await toggle.innerText(),'Filters (1)');
 await seller.click();
 assert.equal(await seller.isVisible(),false);
 assert.equal(await page.evaluate(()=>document.activeElement.id),'browseRibbonToggle');
 assert.equal(await toggle.getAttribute('aria-expanded'),'false');
 if(theme==='dark'){
  await page.setViewportSize({width:768,height:760});
  await toggle.press('Enter');
  await settled();
  await page.getByRole('checkbox',{name:'Show My Items',exact:true}).waitFor();
 }
 assert.deepEqual(errors,[]);
});

for(const [theme,width] of [['dark',390],['light',320]])test(`mobile ${theme} sharing checks only on press and uses the signed-in seller`,async t=>{
 const {page,state,errors}=await setup(t,{signed:false,theme,width});
 await page.goto(site+'/reuse/?seller='+sellerKey);
 await page.locator('#feed .item-row').nth(9).waitFor();
 await page.waitForFunction(()=>!window.BAG_DAY_VIEWPORT.gesturesBlocked());
 await expandFilters(page);
 await page.locator('#openPreferences').click();
 if(process.env.BAGDAY_QA_OUTPUT)await page.screenshot({path:resolve(process.env.BAGDAY_QA_OUTPUT,`seller-filter-${theme}-v1.1.504.png`)});
 await page.locator('#preferencesDialog').getByRole('button',{name:'Close preferences',exact:true}).click();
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
 await page.getByText('Add an item to Give or Sell to activate your personal QR code.').waitFor();
 await page.locator('#listingNoticeDismiss').click();
 state.shareError=true;
 await button.click();
 await page.getByText('Could not check your items').waitFor();
 state.shareError=false;state.available=true;state.delay=300;
 await page.locator('#listingNoticeAction').click();
 await button.click();
 await dialog.waitFor();
 assert.equal(state.shareChecks,3);
 const preview=dialog.locator('#sellerShareQr');
 const line1=dialog.getByLabel('QR Code Label Line 1'),line2=dialog.getByLabel('QR Code Label Line 2');
 assert.equal(await line1.inputValue(),'David');
 assert.equal(await line2.inputValue(),'Clearance Items');
 assert.equal(await preview.isVisible(),false);
 await line1.fill('David Vella');
 await line2.fill('');
 await page.waitForFunction(()=>!window.BAG_DAY_VIEWPORT.gesturesBlocked());
 await dialog.getByRole('button',{name:'Generate QR Code'}).click();
 await preview.waitFor();
 await preview.evaluate(image=>image.decode());
 const sticker=await preview.getAttribute('src');
 assert.deepEqual(await preview.evaluate(image=>[image.naturalWidth,image.naturalHeight]),[1240,1710]);
 assert.match(await preview.getAttribute('alt'),/^David Vella\./);
 assert.equal(await dialog.getByText('Permanent seller link').count(),0);
 assert.equal(await dialog.evaluate(e=>e.scrollWidth>e.clientWidth),false);
 assert.equal(await page.locator('#browseControls').evaluate(e=>e.scrollWidth>e.clientWidth),false);
 assert.equal(await dialog.locator('.bag-close').getAttribute('aria-label'),'Close sharing');
 if(process.env.BAGDAY_QA_OUTPUT)await page.screenshot({path:resolve(process.env.BAGDAY_QA_OUTPUT,`seller-sharing-${theme}-v1.1.521.png`)});
 const downloadEvent=page.waitForEvent('download');
 await dialog.getByRole('link',{name:'Download QR code'}).click();
 const download=await downloadEvent;
 assert.equal(download.suggestedFilename(),'Bag-Day-Malta-Seller-QR-v1.1.521.png');
 assert.equal(readFileSync(await download.path()).toString('base64'),sticker.split(',')[1]);
 if(process.env.BAGDAY_QA_OUTPUT&&theme==='dark')await download.saveAs(resolve(process.env.BAGDAY_QA_OUTPUT,'seller-sticker-qa-v1.1.521.png'));
 await dialog.locator('.bag-close').click();
 await page.waitForFunction(()=>document.activeElement?.id==='shareMyItems');
 await button.click();
 await dialog.waitFor();
 assert.equal(await line1.inputValue(),'David Vella');
 assert.equal(await line2.inputValue(),'');
 await page.waitForFunction(()=>!window.BAG_DAY_VIEWPORT.gesturesBlocked());
 await dialog.getByRole('button',{name:'Load Defaults'}).click();
 assert.equal(await line1.inputValue(),'David');
 assert.equal(await line2.inputValue(),'Clearance Items');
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
 assert.equal(state.shareChecks,5);
 assert.deepEqual(errors,[]);
});
