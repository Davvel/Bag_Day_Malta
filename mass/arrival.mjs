// Distance-based estimate, not a road route or live traffic ETA.
// Approximate road distance as 1.4 times the straight-line distance at 30 km/h.
export function estimatedDrivingMinutes(distanceKm){
 if(!Number.isFinite(distanceKm)||distanceKm<0)return Infinity;
 return Math.ceil(distanceKm*1.4/30*60);
}
export function massStillVisible(startMinute,currentMinute){
 return Number.isFinite(startMinute)&&Number.isFinite(currentMinute)&&startMinute>currentMinute-5;
}
export function reachableRecommendation(matches,currentMinute,windowMinutes=45){
 return matches.filter(row=>{
  const wait=row.minutes-currentMinute;
  return wait>0&&wait<=windowMinutes&&estimatedDrivingMinutes(row.distance)<=wait;
 }).sort((a,b)=>a.minutes-b.minutes||a.distance-b.distance)[0]??null;
}
