export function portalVersion(section){
 if(!['church','council','police'].includes(section))return '';
 const version=globalThis.BAG_DAY_CONFIG?.staffVersions?.[section];
 const displayed=/^\d+\.\d+\.\d+$/.test(version)?'v'+version:'Version unavailable';
 return '<span class="staff-version">'+displayed+'</span>';
}
