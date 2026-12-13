import {collection,doc,getDoc,getDocs,query,where,limit} from 'firebase/firestore';
import {auth,db} from '../firebaseConfig.js';
import {recentRecordedMatches} from '../core/highlightNightPolicy.mjs';
// Startup reads the same football records directly, without waiting for a cold HTTP function.
async function readRecent(kind,ownerId){
 if(!auth.currentUser?.emailVerified||!['club','field'].includes(kind)||!/^[A-Za-z0-9_-]{1,150}$/.test(ownerId||''))return null;
 const uid=auth.currentUser.uid,group=doc(db,kind==='field'?'leagueVenues':'clubs',ownerId);
 const snapshot=await getDoc(kind==='club'?doc(group,'state','main'):group);
 const saved=snapshot.data(),state=kind==='club'?(saved?.state??saved):saved?.league?.activeSeason;
 if(!state)return null;
 const active=kind==='club'?(state.seasons||[]).find(s=>s.seasonId===state.activeSeasonId):state;
 const draft=active?.liveMatchDraft;
 if(draft&&!['completed','cancelled','finished'].includes(draft.status)&&(draft.startedAtISO||draft.running||['active','running','live','paused'].includes(draft.status)))return null;
 if(kind==='field'&&active?.id){const live=(await getDoc(doc(group,'seasons',active.id,'matches','current'))).data();if(live&&!live.isFinished&&(live.startedAtMs||live.startedAtISO||live.running))return null;}
 for(const candidate of recentRecordedMatches(state,{kind,ownerId}).slice(0,8)){
  const match=doc(group,'video_highlights',candidate.matchId);
  const clips=await Promise.all(['raw','archived'].map(name=>getDocs(query(collection(match,name),where('status','in',['approved','archived']),limit(40)))));
  for(const record of clips.flatMap(s=>s.docs)){
   const clip=record.data();if(clip.isThrowback||clip.highlightEra==='throwback'||!(clip.playbackUrl||clip.mediaUrl||clip.videoUrl||clip.storagePath))continue;
   if((await getDoc(doc(match,'deletions',record.id))).exists())continue;
   return auth.currentUser?.uid===uid?candidate:null;
  }
 }
 return null;
}
export async function recentHighlightNight(kind,ownerId){
 let timer;try{return await Promise.race([readRecent(kind,ownerId),new Promise(resolve=>{timer=setTimeout(()=>resolve(null),1200);})]);}catch{return null;}finally{clearTimeout(timer);}
}
