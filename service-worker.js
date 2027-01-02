importScripts('./app-config.js?v=1.1.547');
const CACHE='bag-day-malta-'+globalThis.BAG_DAY_CONFIG.version;
const ASSETS=["./css/pick-list.css?v=1.1.528","./js/pick-list.mjs?v=1.1.528","./css/filter-ribbon.css?v=1.1.511","./reuse/preferences-copy.mjs?v=1.1.533","./reuse/preferences.mjs?v=1.1.540","./reuse/seller-sharing.mjs?v=1.1.538","./icons/discover-compass.svg","./css/dialog-header.css?v=1.1.430","./icons/bagday-home.svg","./reuse/listing-photo.mjs?v=1.1.427","./js/feature-discovery.js?v=1.1.473","./css/feature-discovery.css?v=1.1.452","./js/game-launcher.js?v=1.1.354","./js/week-streak.js?v=1.1.529","./css/week-streak.css?v=1.1.529","./js/home-sharing.js?v=1.1.316","./css/close-button.css?v=1.1.307","./js/test-clock.js?v=1.1.333","./css/test-clock.css?v=1.1.317","./mass/arrival.mjs?v=1.1.257","./js/section-navigation.js?v=1.1.252","./js/public-account.mjs?v=1.1.546","./js/sign-in-dialog.mjs?v=1.1.546","./css/sign-in-dialog.css?v=1.1.546","./css/public-account.css?v=1.1.252","./css/public-account.css?v=1.1.542","./css/section-header.css?v=1.1.542","./concerns/index.html","./concerns/public.mjs?v=1.1.546","./concerns/shared.mjs?v=1.1.252","./concerns/photo.mjs?v=1.1.475","./concerns/style.css?v=1.1.546","./js/concerns-home.js?v=1.1.252","./noticeboard/wizard.mjs?v=1.1.307","./noticeboard/wizard-save.mjs?v=1.1.252","./noticeboard/presentation.mjs?v=1.1.307","./js/home-shortcuts.js?v=1.1.252","./noticeboard/calendar-motion.mjs?v=1.1.252","./noticeboard/notice-dates.mjs?v=1.1.252","./noticeboard/calendar-model.mjs?v=1.1.252","./noticeboard/options.mjs?v=1.1.252","./noticeboard/editor-help.mjs?v=1.1.307","./noticeboard/discovery.mjs?v=1.1.252","./noticeboard/symbol-picker.mjs?v=1.1.252","./icons/sunday-features.webp","./css/sunday-hub.css?v=1.1.452","./js/sunday-hub.js?v=1.1.452","./icons/bag-organic-light.webp","./icons/bag-mixed-light.webp","./icons/bag-recycle-light.webp","./icons/glass-light.webp","./noticeboard/links.mjs?v=1.1.252","./app-config.js?v=1.1.547","./reuse/show-until.mjs?v=1.1.456","./reuse/app.mjs?v=1.1.546","./reuse/seller-profile.mjs?v=1.1.535","./reuse/next-step-hint.mjs?v=1.1.486","./reuse/listing-phone.mjs?v=1.1.462","./reuse/vendor/libphonenumber-min.js?v=1.13.19","./reuse/style.css?v=1.1.546","./js/sponsors.js?v=1.1.505","./js/home-fit.js?v=1.1.397","./css/home-redesign.css?v=1.1.457","./noticeboard/sponsors.mjs?v=1.1.252","./js/home-link.js?v=1.1.252","./icons/bag-day-malta-brand.svg","./css/brand.css?v=1.1.252","./noticeboard/routes.mjs?v=1.1.252","./icons/community-notices.png","./noticeboard/appearance.js?v=1.1.252","./reuse/public-feed.mjs?v=1.1.487","./reuse/feed-data.mjs?v=1.1.487","./reuse/preferences.mjs?v=1.1.503","./reuse/preferences-copy.mjs?v=1.1.503","./reuse/preferred-items.mjs?v=1.1.494","./reuse/listing-preference-options.mjs?v=1.1.494","./reuse/listing-suggestion.mjs?v=1.1.499","./reuse/item-dictionary.mjs?v=1.1.485","./reuse/listing-emoji-picker.mjs?v=1.1.485","./reuse/emoji-catalogue.mjs?v=1.1.454","./reuse/config.mjs?v=1.1.252","./reuse/client.mjs?v=1.1.453","./reuse/client.mjs?v=1.1.503","./noticeboard/index.html","./noticeboard/style.css?v=1.1.451","./noticeboard/shared.mjs?v=1.1.252","./noticeboard/public.mjs?v=1.1.430","./icons/council-website.svg","./icons/council-bulky.svg","./icons/council-truck.svg","./icons/hospice-battery.svg","./js/zoom-awareness.js?v=1.1.252","./css/zoom-awareness.css?v=1.1.252","./reuse/custom-emoji.mjs?v=1.1.252","./js/help-preferences.js?v=1.1.252","./css/discovery.css?v=1.1.307","./icons/reuse-free-stuff-v1.png","./reuse/purchase-info.mjs?v=1.1.252","./js/startup.js?v=1.1.252","./css/startup.css?v=1.1.252","./js/advert-policy.js?v=1.1.252","./js/community-adverts.js?v=1.1.252","./js/sponsor-carousel.js?v=1.1.503","./css/sponsor-carousel.css?v=1.1.252","./reuse/title-text.mjs?v=1.1.252","./reuse/title-text.mjs?v=1.1.462","./reuse/title-icons.mjs?v=1.1.252","./reuse/ai-icon-state.mjs?v=1.1.252","./reuse/item-attributes.mjs?v=1.1.252","./reuse/emoji-palette.mjs?v=1.1.252","./reuse/item-symbols.mjs?v=1.1.252","./reuse/item-dates.mjs?v=1.1.252","./js/analytics.js?v=1.1.258","./reuse/analytics-ui.js?v=1.1.252","./reuse/location.mjs?v=1.1.252","./reuse/index.html","./reuse/client.mjs","./reuse/config.mjs","./reuse/entry.mjs?v=1.1.334","./icons/card-recycling.svg","./icons/sorting-minute.svg","./js/bulky-refuse.js?v=1.1.307","./icons/council-backdrop.svg","./icons/card-botanical.svg","./js/local-preview-data.js?v=1.1.252","./data/councils.csv","./js/info-panel.js?v=1.1.314","./css/info-panel.css?v=1.1.307","./js/home-hints.js?v=1.1.416","./icons/hint-hand.svg","./js/usage-streak.js?v=1.1.333","./js/navigation.js?v=1.1.252","./","./index.html","./mass/index.html","./mass/finder.mjs?v=1.1.482","./mass/sacristan-links.mjs?v=1.1.482","./mass/cache.mjs?v=1.1.252","./noticeboard/locality-centres.mjs?v=1.1.252","./noticeboard/locality-centres.mjs","./css/styles.css?v=1.1.411","./js/data.js?v=1.1.252","./js/app.js?v=1.1.411","./js/waste-guide.js?v=1.1.252","./manifest.webmanifest?v=1.1.252","./icons/icon-192.png?v=1.1.252","./icons/icon-512.png?v=1.1.252","./icons/icon-maskable-512.png?v=1.1.252","./icons/apple-touch-icon.png?v=1.1.252","./icons/favicon-32.png?v=1.1.252","./icons/zejtunsoft-profile.png","./mass/schedule.mjs?v=1.1.405","./mass/reporting.mjs?v=1.1.399","./noticeboard/mass-report-review.mjs?v=1.1.412","./noticeboard/mass-slots.mjs?v=1.1.412","./noticeboard/mass-monthly.mjs?v=1.1.407","./noticeboard/mass-dates.mjs?v=1.1.409","./noticeboard/mass-week.mjs?v=1.1.407","./noticeboard/mass-editor.css?v=1.1.409"];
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
