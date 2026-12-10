export function coordinates(value={}){
 const source=value.location||value.locationDetails||value;
 const rawLat=source.latitude??source.lat??value.geo?.lat,rawLng=source.longitude??source.lng??value.geo?.lng;
 if(rawLat==null||rawLng==null||rawLat===''||rawLng==='')return null;
 const lat=Number(rawLat),lng=Number(rawLng);
 return Number.isFinite(lat)&&Math.abs(lat)<=90&&Number.isFinite(lng)&&Math.abs(lng)<=180?{lat,lng}:null;
}
export function nearbyFields(fields=[],location={}){
 const origin=coordinates(location),city=String(location.city||'').trim().toLowerCase();
 return fields.map(field=>{
  const point=coordinates(field);let distanceKm=null;
  if(origin&&point){const rad=value=>value*Math.PI/180,a=Math.sin(rad(point.lat-origin.lat)/2)**2+Math.cos(rad(origin.lat))*Math.cos(rad(point.lat))*Math.sin(rad(point.lng-origin.lng)/2)**2;distanceKm=6371*2*Math.atan2(Math.sqrt(Math.min(1,a)),Math.sqrt(Math.max(0,1-a)));}
  return {...field,distanceKm};
 }).sort((a,b)=>{if(a.distanceKm!=null&&b.distanceKm!=null)return a.distanceKm-b.distanceKm;if(a.distanceKm!=null)return -1;if(b.distanceKm!=null)return 1;const rank=row=>city&&String(row.city||'').toLowerCase()===city?0:1;return rank(a)-rank(b)||a.name.localeCompare(b.name);});
}
