/* Single source of truth for the frontend release. Change the version here only. */
(()=>{
 const staffVersions=Object.freeze({
  church:'1.1.405',
  council:'1.1.362',
  police:'1.1.362',
  admin:'1.1.371'
 });
 const config=Object.freeze({version:'1.1.406',staffVersions,splashEnabled:false});
 globalThis.BAG_DAY_CONFIG=config;
 if(typeof document==='undefined')return; // Also imported by the offline workers.
 function showVersion(){
  for(const node of document.querySelectorAll('[data-app-version]'))node.textContent=(node.dataset.versionPrefix??'v ')+config.version;
  for(const node of document.querySelectorAll('[data-app-version-label]'))node.setAttribute('aria-label',node.dataset.appVersionLabel.replace('{version}',config.version));
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',showVersion,{once:true});
 else showVersion();
})();
