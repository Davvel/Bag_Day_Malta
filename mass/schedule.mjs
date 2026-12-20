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
// Gregorian Easter (Meeus/Jones/Butcher). Use UTC calendar days throughout.
export function easterSunday(year){
 const floor=Math.floor,a=year%19,b=floor(year/100),c=year%100;
 const f=floor((b+8)/25),g=floor((b-f+1)/3);
 const h=(19*a+b-floor(b/4)-g+15)%30;
 const l=(32+2*(b%4)+2*floor(c/4)-h-c%4)%7;
 const m=floor((a+11*h+22*l)/451),n=h+l-7*m+114;
 return new Date(Date.UTC(year,floor(n/31)-1,n%31+1)).toISOString().slice(0,10);
}
export function easterOffset(date){
 return (Date.parse(date)-Date.parse(easterSunday(Number(date.slice(0,4)))))/86400000;
}
export function repeatDate(source,repeat,year){
 if(repeat==='annual'){
  const date=year+source.slice(4);
  return new Date(date).toISOString().slice(0,10)===date?date:null;
 }
 if(repeat==='easter')return new Date(Date.parse(easterSunday(year))+easterOffset(source)*86400000).toISOString().slice(0,10);
 return null;
}
function overrideSource(church,date){
 const exceptions=church.exceptions||{};
 if(Object.hasOwn(exceptions,date))return date;
 const year=Number(date.slice(0,4));
 let match=null;
 for(const [source,info] of Object.entries(church.exceptionInfo||{})){
  if(!info?.repeat||source>=date||!Object.hasOwn(exceptions,source))continue;
  // Large Easter offsets can land in a neighbouring calendar year.
  const years=info.repeat==='easter'?[year,year-1,year+1]:[year];
  if(years.some(y=>y>Number(source.slice(0,4))&&repeatDate(source,info.repeat,y)===date)){
   if(!match||source>match)match=source;
  }
 }
 return match;
}
export function selectedMassSchedule(church,date){
 const source=overrideSource(church,date);
 if(source)return {times:church.exceptions[source],languages:church.exceptionLanguages?.[source]||{},kind:'exception',source};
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
 const {kind,source}=selectedMassSchedule(church,date);
 const weekday=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][new Date(date+'T12:00Z').getUTCDay()];
 const scope=kind==='exception'?'date:'+source:kind+':'+weekday;
 return church.entryIds?.[scope]?.[clock];
}
export function massLanguages(church,date,clock){
 const values=selectedMassSchedule(church,date).languages[clock];
 return Array.isArray(values)?[...new Set(values.filter(code=>Object.hasOwn(MASS_LANGUAGES,code)))]:[];
}
export function languageLabel(codes){return codes.map(code=>MASS_LANGUAGES[code]).filter(Boolean).join(' / ')}
