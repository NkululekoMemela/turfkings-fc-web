import {warmCrest} from './crestImages.mjs';
// Warm actual public crests through the shared bounded device cache.
const defaultImage=()=>new Image();
export function createLogoWarmer(makeImage=defaultImage){
 const records=new Map(),queue=[];let active=0;
 const pump=()=>{
  while(active<4&&queue.length){
   const entry=queue.shift();active++;entry.status='loading';
   if(makeImage===defaultImage){
    warmCrest(entry.url).then(ok=>{entry.status=ok?'ready':'failed';entry.at=Date.now();active--;pump();});
    continue;
   }
   const image=makeImage();entry.image=image;
   let finished=false;
   const done=ok=>{
    if(finished)return;finished=true;clearTimeout(entry.timer);
    image.onload=null;image.onerror=null;
    entry.status=ok?'ready':'failed';entry.at=Date.now();active--;pump();
   };
   image.onload=()=>done(true);image.onerror=()=>done(false);
   entry.timer=setTimeout(()=>{image.src='';done(false);},15000);
   entry.timer.unref?.();
   image.decoding='async';image.src=entry.url;
   if(image.complete&&image.naturalWidth>0)done(true);
  }
 };
 return urls=>{
  for(const url of [...new Set(urls)].slice(0,8)){
   if(typeof url!=='string'||!url||url.startsWith('data:'))continue;
   const previous=records.get(url);
   if(previous&&(previous.status!=='failed'||Date.now()-previous.at<30000))continue;
   if(previous)records.delete(url);
   if(records.size>=32){
    const oldest=[...records].find(([,item])=>['ready','failed'].includes(item.status));
    if(!oldest)continue;records.delete(oldest[0]);
   }
   const entry={url,status:'queued'};records.set(url,entry);queue.push(entry);
  }
  pump();
 };
}
export const warmCarouselLogos=createLogoWarmer();
export const clubCarouselLogo=club=>club?.branding?.carouselLogo||club?.image||club?.logoUrl||'';
export const fieldCarouselLogo=venue=>venue?.branding?.carouselLogo||venue?.branding?.logoUrl||venue?.logoUrl||venue?.image||'';
export function warmCachedCarouselLogos(projectId){
 try{
  const clubs=JSON.parse(localStorage.getItem('fanm_homepage_hub_clubs_v1')||'[]');
  if(Array.isArray(clubs))warmCarouselLogos(clubs.map(clubCarouselLogo));
 }catch{}
 try{
  const cache=JSON.parse(sessionStorage.getItem(`fanm-field-hub-v1:${projectId}`)||'null');
  if(Array.isArray(cache?.venues)&&Date.now()-cache.savedAt<300000)
   warmCarouselLogos(cache.venues.filter(v=>!v.deleted&&v.status!=='deleted'&&v.visibility?.listed===true).map(fieldCarouselLogo));
 }catch{}
}
