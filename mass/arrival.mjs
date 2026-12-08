const travelMinutesPerKm=2.5;
const churchRankingMinutesPerKm=4;

// Use straight-line distance as a rough estimate of driving time.
export function estimatedDrivingMinutes(distanceKm){
 if(!Number.isFinite(distanceKm)||distanceKm<0)return Infinity;
 return Math.ceil(distanceKm*travelMinutesPerKm);
}
export function massStillVisible(startMinute,currentMinute){
 return Number.isFinite(startMinute)&&Number.isFinite(currentMinute)&&startMinute>=currentMinute-5;
}
function massScore(mass,baselineMinute,minutesPerKm){
 return Math.max(0,mass.minutes-baselineMinute)+mass.distance*minutesPerKm;
}
export function reachableRecommendation(matches,currentMinute,windowMinutes=45){
 const eligible=matches.filter(row=>{
  const wait=row.minutes-currentMinute;
  return wait>0&&wait<=windowMinutes&&estimatedDrivingMinutes(row.distance)<=wait;
 });
 return eligible.sort((a,b)=>massScore(a,currentMinute,travelMinutesPerKm)-massScore(b,currentMinute,travelMinutesPerKm)||a.minutes-b.minutes||a.distance-b.distance)[0]??null;
}

// Each church's Masses are already in chronological order.
export function orderChurchGroups(groups,baselineMinute){
 return groups.map(masses=>{
  const first=masses[0];
  return {masses,church:first.church,distance:first.distance,score:massScore(first,baselineMinute,churchRankingMinutesPerKm)};
 }).sort((a,b)=>{
  if(a.score!==b.score)return a.score-b.score;
  if(a.distance!==b.distance)return a.distance-b.distance;
  return a.church.name.localeCompare(b.church.name,'mt')||a.church.locality.localeCompare(b.church.locality,'mt');
 }).map(group=>group.masses);
}
