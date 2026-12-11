(() => {
 'use strict';
 const key='bag-day-usage-streak-v1';
 const day=(date=new Date())=>{const parts=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Malta',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(date);const part=name=>parts.find(p=>p.type===name).value;return `${part('year')}-${part('month')}-${part('day')}`;};
 const ordinal=value=>Date.parse(`${value}T12:00:00Z`)/86400000;
 function read(){
  let saved={};
  try{saved=JSON.parse(localStorage.getItem(key)||'{}')||{};}catch(_){}
  const count=value=>Number.isFinite(Number(value))?Math.max(0,Math.floor(Number(value))):0;
  const validDay=value=>typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&Number.isFinite(ordinal(value));
  return {firstDay:validDay(saved.firstDay)?saved.firstDay:null,current:count(saved.current),longest:count(saved.longest),lastDay:validDay(saved.lastDay)?saved.lastDay:null};
 }
 function snapshot(date=new Date()){
  const record=read();
  const missed=record.lastDay?Math.max(0,ordinal(day(date))-ordinal(record.lastDay)-1):record.current;
  record.current=Math.max(0,record.current-missed);
  return record;
 }
 function visit(date=new Date()){
  const today=day(date),record=snapshot(date);
  if(record.lastDay&&today<=record.lastDay)return record;
  record.current++;
  record.lastDay=today;
  record.firstDay||=today;
  record.longest=Math.max(record.longest,record.current);
  try{localStorage.setItem(key,JSON.stringify(record));}catch(_){}
  return {...record,creditedToday:true};
 }
 window.BAG_DAY_STREAK={snapshot,visit};
})();
