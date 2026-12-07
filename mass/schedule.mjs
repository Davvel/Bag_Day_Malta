// Time arrays remain compatible with older published files. Language is per time.
export const MASS_LANGUAGES={mt:'Maltese',en:'English',it:'Italian',la:'Latin',pl:'Polish',es:'Spanish',tl:'Tagalog',fil:'Filipino',ml:'Malayalam',de:'German',fr:'French',el:'Greek',uk:'Ukrainian',ur:'Urdu',ar:'Arabic',ta:'Tamil',pt:'Portuguese'};
export function massLanguages(church,date,clock){
 const special=Object.hasOwn(church.exceptions||{},date);
 const key=special?date:['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][new Date(date+'T12:00:00Z').getUTCDay()];
 const values=(special?church.exceptionLanguages:church.languages)?.[key]?.[clock];
 return Array.isArray(values)?[...new Set(values.filter(code=>Object.hasOwn(MASS_LANGUAGES,code)))]:[];
}
export function languageLabel(codes){return codes.map(code=>MASS_LANGUAGES[code]).filter(Boolean).join(' / ')}
