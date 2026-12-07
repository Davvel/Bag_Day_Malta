importScripts('./app-config.js?v=1.1.251');
const CACHE='bag-day-malta-'+globalThis.BAG_DAY_CONFIG.version;
const ASSETS=["./mass/arrival.mjs?v=1.1.251","./js/section-navigation.js?v=1.1.251","./js/public-account.mjs?v=1.1.251","./css/public-account.css?v=1.1.251","./css/section-header.css?v=1.1.251","./concerns/index.html","./concerns/public.mjs?v=1.1.251","./concerns/shared.mjs?v=1.1.251","./concerns/photo.mjs?v=1.1.251","./concerns/style.css?v=1.1.251","./js/concerns-home.js?v=1.1.251","./noticeboard/wizard.mjs?v=1.1.251","./noticeboard/wizard-save.mjs?v=1.1.251","./noticeboard/presentation.mjs?v=1.1.251","./js/home-shortcuts.js?v=1.1.251","./noticeboard/calendar-motion.mjs?v=1.1.251","./noticeboard/notice-dates.mjs?v=1.1.251","./noticeboard/calendar-model.mjs?v=1.1.251","./noticeboard/options.mjs?v=1.1.251","./noticeboard/editor-help.mjs?v=1.1.251","./noticeboard/discovery.mjs?v=1.1.251","./noticeboard/symbol-picker.mjs?v=1.1.251","./icons/sunday-features.webp","./css/sunday-hub.css?v=1.1.251","./js/sunday-hub.js?v=1.1.251","./icons/bag-organic-light.webp","./icons/bag-mixed-light.webp","./icons/bag-recycle-light.webp","./icons/glass-light.webp","./noticeboard/links.mjs?v=1.1.251","./app-config.js?v=1.1.251","./reuse/show-until.mjs?v=1.1.251","./reuse/app.mjs?v=1.1.251","./reuse/style.css?v=1.1.251","./js/sponsors.js?v=1.1.251","./js/home-fit.js?v=1.1.251","./css/home-redesign.css?v=1.1.251","./noticeboard/sponsors.mjs?v=1.1.251","./js/home-link.js?v=1.1.251","./icons/bag-day-malta-brand.svg","./css/brand.css?v=1.1.251","./noticeboard/routes.mjs?v=1.1.251","./icons/community-notices.png","./noticeboard/appearance.js?v=1.1.251","./reuse/public-feed.mjs?v=1.1.251","./reuse/feed-data.mjs?v=1.1.251","./reuse/config.mjs?v=1.1.251","./reuse/client.mjs?v=1.1.251","./noticeboard/index.html","./noticeboard/style.css?v=1.1.251","./noticeboard/shared.mjs?v=1.1.251","./noticeboard/public.mjs?v=1.1.251","./icons/council-website.svg","./icons/council-bulky.svg","./icons/council-truck.svg","./icons/hospice-battery.svg","./js/zoom-awareness.js?v=1.1.251","./css/zoom-awareness.css?v=1.1.251","./reuse/custom-emoji.mjs?v=1.1.251","./js/help-preferences.js?v=1.1.251","./css/discovery.css?v=1.1.251","./icons/reuse-free-stuff-v1.png","./reuse/purchase-info.mjs?v=1.1.251","./js/startup.js?v=1.1.251","./css/startup.css?v=1.1.251","./js/advert-policy.js?v=1.1.251","./js/community-adverts.js?v=1.1.251","./js/sponsor-carousel.js?v=1.1.251","./css/sponsor-carousel.css?v=1.1.251","./reuse/title-text.mjs?v=1.1.251","./reuse/title-icons.mjs?v=1.1.251","./reuse/ai-icon-state.mjs?v=1.1.251","./reuse/item-attributes.mjs?v=1.1.251","./reuse/emoji-palette.mjs?v=1.1.251","./reuse/item-symbols.mjs?v=1.1.251","./reuse/item-dates.mjs?v=1.1.251","./js/analytics.js?v=1.1.251","./reuse/analytics-ui.js?v=1.1.251","./reuse/location.mjs?v=1.1.251","./reuse/index.html","./reuse/client.mjs","./reuse/config.mjs","./reuse/entry.mjs?v=1.1.251","./icons/card-recycling.svg","./icons/sorting-minute.svg","./js/bulky-refuse.js?v=1.1.251","./icons/council-backdrop.svg","./icons/card-botanical.svg","./js/local-preview-data.js?v=1.1.251","./data/councils.csv","./js/info-panel.js?v=1.1.251","./css/info-panel.css?v=1.1.251","./js/home-hints.js?v=1.1.251","./icons/hint-hand.svg","./js/usage-streak.js?v=1.1.251","./js/navigation.js?v=1.1.251","./","./index.html","./mass/index.html","./mass/finder.mjs?v=1.1.251","./mass/cache.mjs?v=1.1.251","./noticeboard/locality-centres.mjs?v=1.1.251","./noticeboard/locality-centres.mjs","./css/styles.css?v=1.1.251","./js/data.js?v=1.1.251","./js/app.js?v=1.1.251","./js/waste-guide.js?v=1.1.251","./manifest.webmanifest?v=1.1.251","./icons/icon-192.png?v=1.1.251","./icons/icon-512.png?v=1.1.251","./icons/icon-maskable-512.png?v=1.1.251","./icons/apple-touch-icon.png?v=1.1.251","./icons/favicon-32.png?v=1.1.251","./icons/zejtunsoft-profile.png","./mass/schedule.mjs?v=1.1.251","./noticeboard/mass-editor.css?v=1.1.251"];
self.addEventListener('install',event=>{
  event.waitUntil(caches.open(CACHE)
    .then(cache=>cache.addAll(ASSETS.map(asset=>new Request(new URL(asset,self.location.href),{cache:'reload'}))))
    .then(()=>self.skipWaiting()));
});
self.addEventListener('activate',event=>{event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith('bag-day-malta-')&&key!==CACHE).map(key=>caches.delete(key)))).then(()=>self.clients.claim()));});
self.addEventListener('fetch',event=>{
  if(event.request.method!=='GET')return;
  const url=new URL(event.request.url);
  if(url.origin!==self.location.origin)return;
  if(/\/mass\/(churches|version)\.json$/.test(url.pathname))return;
  if(url.pathname.includes('/api/')||event.request.headers.has('Authorization'))return;
  if(/^\/Edit(?:Police|Council|Church)NoticeBoard(?:\/|$)/.test(url.pathname)||/\/EditorPage[1-9]\d*(?:\/|$)/.test(url.pathname)||url.pathname.includes('/noticeboard/editor'))return;
  // Admin manages its own application shell; never intercept it here.
  const adminRoot=new URL('./admin/',self.location.href).pathname;
  if(url.pathname===adminRoot.slice(0,-1)||url.pathname.startsWith(adminRoot))return;
  // Old bundled sponsor CSV files are no longer a public data source.
  if(url.pathname.endsWith('/data/sponsors.csv')||url.pathname.endsWith('/data/sponsor_slots.csv'))return;
  // Optional game assets use their own worker/cache and never enter the core precache.
  const optionalGameRoot=new URL('./game/',self.location.href).pathname;
  if(url.pathname.startsWith(optionalGameRoot)||url.pathname.endsWith('/js/game-launcher.js')||url.pathname.endsWith('/css/game-launcher.css'))return;
  // Live configuration must never be satisfied from the service-worker cache.
  if(url.pathname.endsWith('/game_config.txt')||url.pathname.endsWith('/donation_config.txt')||url.pathname.endsWith('/analytics_config.txt')||url.pathname.endsWith('/service-worker.js')){
    event.respondWith(fetch(event.request,{cache:'no-store'}));
    return;
  }
  // Online navigation always fetches the latest HTML; cached pages are offline fallbacks.
  if(event.request.mode==='navigate'){
    const homeRoot=new URL('./',self.location.href);
    const homeDocument=url.pathname===homeRoot.pathname||url.pathname===new URL('./index.html',self.location.href).pathname;
    const noticeDocument=url.pathname===new URL('./noticeboard/',self.location.href).pathname||url.pathname===new URL('./noticeboard/index.html',self.location.href).pathname;
    const concernDocument=['/concerns/','/concerns/index.html'].includes(url.pathname);
    const massRoot=new URL('./mass/',self.location.href).pathname;
    const massDocument=url.pathname===massRoot||url.pathname===new URL('./mass/index.html',self.location.href).pathname;
    const key=homeDocument?new URL('./index.html',self.location.href).href:noticeDocument?new URL('./noticeboard/index.html',self.location.href).href:concernDocument?new URL('./concerns/index.html',self.location.href).href:massDocument?new URL('./mass/index.html',self.location.href).href:event.request;
    event.respondWith((async()=>{
      const cache=await caches.open(CACHE);
      try{
        const response=await fetch(event.request,{cache:'no-store'});
        if(response.ok)await cache.put(key,response.clone()).catch(()=>{});
        return response;
      }catch{
        // Use this release's canonical Home shell for Settings too. Never
        // search older caches or return a stale query-specific Home copy.
        return (await cache.match(key))||Response.error();
      }
    })());
    return;
  }
  // Versioned code/styles and local images are immutable within this release.
  if(url.searchParams.has('v') || /\.(?:svg|png|webp|ico)$/.test(url.pathname)){
    event.respondWith((async()=>{
      const cache=await caches.open(CACHE),cached=await cache.match(event.request);
      if(cached)return cached;
      const response=await fetch(event.request);
      if(response.ok)event.waitUntil(cache.put(event.request,response.clone()).catch(()=>{}));
      return response;
    })());
    return;
  }
  event.respondWith(fetch(event.request).then(response=>{
    if(response.ok){const copy=response.clone();caches.open(CACHE).then(cache=>cache.put(event.request,copy));}
    return response;
  }).catch(()=>caches.match(event.request).then(hit=>hit||(event.request.mode==='navigate'&&new URL(event.request.url).searchParams.get('panel')==='settings'?caches.match('./index.html'):undefined))));
});

// v34: versioned shell assets prevent old installed PWAs from mixing HTML with stale JS/CSS.
