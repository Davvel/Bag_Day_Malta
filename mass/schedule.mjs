// Published schema v4: date exceptions > selected seasonal timetable. No legacy fallback.
export const MASS_LANGUAGES={mt:'Maltese',en:'English',it:'Italian',la:'Latin',pl:'Polish',es:'Spanish',tl:'Tagalog',fil:'Filipino',ml:'Malayalam',de:'German',fr:'French',el:'Greek',uk:'Ukrainian',ur:'Urdu',ar:'Arabic',ta:'Tamil',pt:'Portuguese'};
export function lastSunday(year,month){
 const day=new Date(Date.UTC(year,month,0));
 day.setUTCDate(day.getUTCDate()-day.getUTCDay());
 return day.toISOString().slice(0,10);
}
export function seasonForDate(church,date){
 const year=Number(date.slice(0,4)),rule=church.seasonRule||{mode:'eu-dst'};
 const summer=rule.mode==='annual'?year+'-'+rule.summerStart:lastSunday(year,rule.mode==='last-sunday'?rule.summerMonth:3);
 const winter=rule.mode==='annual'?year+'-'+rule.winterStart:lastSunday(year,rule.mode==='last-sunday'?rule.winterMonth:10);
 return date>=summer&&date<winter?'summer':'winter';
}
export function selectedMassSchedule(church,date){
 if(Object.hasOwn(church.exceptions||{},date))return {times:church.exceptions[date],languages:church.exceptionLanguages?.[date]||{},kind:'exception'};
 const day=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][new Date(date+'T12:00:00Z').getUTCDay()];
 const season=seasonForDate(church,date),entry=church.schedules?.[season];
 if(entry?.enabled&&(!entry.validFrom||date>=entry.validFrom)&&(!entry.validUntil||date<=entry.validUntil))return {times:entry.times?.[day]||[],languages:entry.languages?.[day]||{},kind:season};
 return {times:[],languages:{},kind:'unknown'};
}
export function massTimes(church,date){
 const values=selectedMassSchedule(church,date).times;
 return Array.isArray(values)?values.filter(t=>typeof t==='string'&&/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(t)):[];
}
export function massEntryId(church,date,clock){
 const {kind}=selectedMassSchedule(church,date);
 const weekday=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][new Date(date+'T12:00Z').getUTCDay()];
 const scope=kind==='exception'?'date:'+date:kind+':'+weekday;
 return church.entryIds?.[scope]?.[clock];
}
export function massLanguages(church,date,clock){
 const values=selectedMassSchedule(church,date).languages[clock];
 return Array.isArray(values)?[...new Set(values.filter(code=>Object.hasOwn(MASS_LANGUAGES,code)))]:[];
}
export function languageLabel(codes){return codes.map(code=>MASS_LANGUAGES[code]).filter(Boolean).join(' / ')}
