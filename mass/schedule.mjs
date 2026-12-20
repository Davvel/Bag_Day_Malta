// Published schema v4: date exceptions > monthly rules > seasonal timetable. No legacy fallback.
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
export const ordinals=['First','Second','Third','Fourth','Fifth','Last'];
export const weekdays=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
export function monthlyLabel(rule){
 return ordinals[rule.ordinal-1]+' '+weekdays[rule.weekday];
}
export function monthlyDate(rule,month){
 const first=new Date(month+'-01T00:00Z');
 const last=new Date(first);
 last.setUTCMonth(last.getUTCMonth()+1,0);
 const day=rule.ordinal===6?last.getUTCDate()-(last.getUTCDay()-rule.weekday+7)%7:
  1+(rule.weekday-first.getUTCDay()+7)%7+7*(rule.ordinal-1);
 if(day>last.getUTCDate())return null;
 const date=month+'-'+String(day).padStart(2,'0');
 return date>=rule.start&&(!rule.end||date<=rule.end)?date:null;
}
export function monthlyPreview(rule,today){
 if(!rule.start)return [];
 const from=rule.start>today?rule.start:today;
 const cursor=new Date(from.slice(0,7)+'-01T00:00Z');
 const result=[];
 for(let n=0;n<48&&result.length<6&&cursor.getUTCFullYear()<=9999;n++){
  const month=cursor.toISOString().slice(0,7);
  if(rule.end&&month>rule.end.slice(0,7))break;
  const date=monthlyDate(rule,month);
  if(date&&date>=from)result.push(date);
  cursor.setUTCMonth(cursor.getUTCMonth()+1);
 }
 return result;
}
export function selectedMassSchedule(church,date){
 const source=overrideSource(church,date);
 if(source)return {times:church.exceptions[source],languages:church.exceptionLanguages?.[source]||{},kind:'exception',source};
 const day=weekdays[new Date(date+'T12:00:00Z').getUTCDay()].slice(0,3);
 const season=seasonForDate(church,date),entry=church.schedules?.[season];
 const regular=entry?.enabled&&(!entry.validFrom||date>=entry.validFrom)&&(!entry.validUntil||date<=entry.validUntil)
  ?{times:entry.times?.[day]||[],languages:entry.languages?.[day]||{},kind:season}
  :{times:[],languages:{},kind:'unknown'};
 const matches=church.monthly?.filter(rule=>!rule.suspended&&monthlyDate(rule,date.slice(0,7))===date);
 if(!matches?.length)return regular;
 const replace=matches.some(rule=>rule.mode==='replace');
 const times=new Set(replace?[]:regular.times),languages=replace?{}:{...regular.languages},scopes={};
 for(const rule of matches){
  for(const time of rule.times){
   times.add(time);
   languages[time]=rule.languages?.[time]||[];
   scopes[time]='monthly:'+rule.id;
  }
 }
 return {times:[...times].sort(),languages,scopes,kind:regular.kind};
}
export function massTimes(church,date){
 const values=selectedMassSchedule(church,date).times;
 return Array.isArray(values)?values.filter(t=>typeof t==='string'&&/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(t)):[];
}
export function massEntryId(church,date,clock){
 const {kind,source,scopes}=selectedMassSchedule(church,date);
 if(scopes?.[clock])return church.entryIds?.[scopes[clock]]?.[clock];
 const weekday=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][new Date(date+'T12:00Z').getUTCDay()];
 const scope=kind==='exception'?'date:'+source:kind+':'+weekday;
 return church.entryIds?.[scope]?.[clock];
}
export function massLanguages(church,date,clock){
 const values=selectedMassSchedule(church,date).languages[clock];
 return Array.isArray(values)?[...new Set(values.filter(code=>Object.hasOwn(MASS_LANGUAGES,code)))]:[];
}
export function languageLabel(codes){return codes.map(code=>MASS_LANGUAGES[code]).filter(Boolean).join(' / ')}
