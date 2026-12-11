import {collection,getDocs} from "firebase/firestore";
import {ref,getDownloadURL} from "firebase/storage";
import {db,storage,auth} from "../firebaseConfig.js";
import {mapConcurrent} from "../core/highlightFeedPolicy.mjs";

export function matchTime(match){
 const data=match.data?.()||{};
 for(const value of [data.matchDateISO,data.matchDate,data.date,data.proposedDate,data.startedAt,data.createdAt,data.updatedAt]){
  const ms=value?.toMillis?.()||Date.parse(value);
  if(Number.isFinite(ms))return ms;
 }
 const date=String(match.id).match(/20\d{2}-\d{2}-\d{2}/)?.[0];
 return date?Date.parse(date):Number(data.createdAtMs||0);
}
async function readProgressiveHighlights(scope,id,{onBatch=()=>{},isCancelled=()=>false}={}){
 if(!['clubs','leagueVenues'].includes(scope)||!id)throw Error('Choose a Club or Field.');
 const parents=await getDocs(collection(db,scope,id,'video_highlights'));
 const matches=[...parents.docs].sort((a,b)=>matchTime(b)-matchTime(a)||b.id.localeCompare(a.id,undefined,{numeric:true}));
 const clips=[];
 for(let offset=0;offset<matches.length;offset+=2){
  if(isCancelled())return clips;
  const batch=await mapConcurrent(matches.slice(offset,offset+2),2,async match=>{
   const groups=await Promise.all(['raw','archived'].map(async name=>{
    const snap=await getDocs(collection(match.ref,name));
    return mapConcurrent(snap.docs,3,async doc=>{
     const data=doc.data();
     let url=data.mediaUrl||data.videoUrl||data.downloadUrl||data.fileUrl||data.publicUrl||data.previewUrl||data.url||data.uri||'';
     if(!url&&data.storagePath){try{url=await getDownloadURL(ref(storage,data.storagePath));}catch{}}
     return {...data,id:doc.id,clipId:data.clipId||doc.id,matchId:match.id,clubId:id,activeClubId:id,
      mediaUrl:url,videoUrl:url,downloadUrl:url,
      ...(name==='archived'?{archivedClubFeed:true,weeklyVotingClosed:true,votingLocked:true}:{recentClubFeed:true})};
    });
   }));
   return groups.flat();
  });
  clips.push(...batch.flat());
  if(!isCancelled())onBatch([...clips],{loadedMatches:Math.min(offset+2,matches.length),totalMatches:matches.length});
  // Yield between batches so cards and interaction can paint.
  await new Promise(resolve=>setTimeout(resolve,0));
 }
 return clips;
}

const feedCache=new Map();let lastUser='';
export async function loadProgressiveHighlights(scope,id,options={}){
 const uid=auth.currentUser?.uid||'';
 if(lastUser!==uid){feedCache.clear();lastUser=uid;}
 const key=JSON.stringify([db.app.options.projectId,uid,scope,id]),old=feedCache.get(key);
 if(old&&Date.now()-old.at<60000){if(!options.isCancelled?.())options.onBatch?.(old.clips,{cached:true});return old.clips;}
 const clips=await readProgressiveHighlights(scope,id,options);
 if(auth.currentUser?.uid===uid&&!options.isCancelled?.())feedCache.set(key,{at:Date.now(),clips});
 return clips;
}
export function invalidateHighlightFeed(){feedCache.clear();}
