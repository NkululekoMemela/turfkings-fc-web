import {guestScoutingEnabled} from "../core/guestScoutingEnabled.js";
import {auth,getActiveFirebaseFunctionsBaseUrl} from '../firebaseConfig.js';
const cache=new Map(),inflight=new Map();let lastUid="",generation=0;
const reads=new Set(['roster','inbox','inspect','refunds']);
export function invalidateGuestScoutCache(){cache.clear();generation++;}
async function sendGuestRequest(body,user){
 // Most Clubs have no guests. Their normal football pages should not wait for a cold guest service.
 if(body.action==='roster'){
  const {collection,getDocs,query,where,limit}=await import('firebase/firestore');
  const {db}=await import('../firebaseConfig.js');
  const existing=await getDocs(query(collection(db,'clubs',body.clubId,'publicMatchSignups'),where('isGuest','==',true),limit(1)));
  if(existing.empty)return {players:[]};
 }
 const response=await fetch(`${getActiveFirebaseFunctionsBaseUrl({allowExplicit:false})}/guestScouting`,{method:'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${await user.getIdToken()}`},body:JSON.stringify(body),signal:AbortSignal.timeout(15000)});
 const result=await response.json();if(auth.currentUser?.uid!==user.uid)throw Error('Your account changed. Sign in again.');
 if(!response.ok||result.error)throw Error(result.error||'Guest bookings could not load.');return result;
}
export async function guestScoutRequest(body){
 const user=auth.currentUser;if(!user?.emailVerified)throw Error('Sign in with your verified player account.');
 if(lastUid!==user.uid){lastUid=user.uid;invalidateGuestScoutCache();inflight.clear();}
 const read=reads.has(body.action),key=JSON.stringify([user.uid,body]);
 if(!read){invalidateGuestScoutCache();try{return await sendGuestRequest(body,user);}finally{invalidateGuestScoutCache();}}
 const old=cache.get(key);if(old&&Date.now()-old.at<15000)return old.result;
 const pending=inflight.get(key);if(pending?.generation===generation)return pending.promise;
 const version=generation;
 const promise=sendGuestRequest(body,user).then(result=>{if(auth.currentUser?.uid===user.uid&&version===generation)cache.set(key,{result,at:Date.now()});return result;}).finally(()=>{if(inflight.get(key)?.promise===promise)inflight.delete(key);});
 inflight.set(key,{generation:version,promise});return promise;
}
if(typeof window!=='undefined')window.addEventListener('guest-booking-changed',invalidateGuestScoutCache);
// Adapt a temporary roster to the read-only snapshot interface used by existing pipelines.
export async function withGuestPlayerSnapshot(snapshot,clubId,practice=false){
 if(!guestScoutingEnabled||practice||!auth.currentUser?.emailVerified)return snapshot;
 try{
  const {players}=await guestScoutRequest({action:'roster',clubId});
  const docs=[...new Map([...snapshot.docs,...players.filter(p=>p.paid).sort((a,b)=>a.kickoffMs-b.kickoffMs).map(p=>({id:p.playerId,exists:()=>true,data:()=>({...p,id:p.playerId,playerId:p.playerId,memberId:p.playerId,name:p.shortName,role:'guest',aliases:[p.playerId]})}))].map(d=>[d.id,d])).values()];
  return {...snapshot,docs,size:docs.length,empty:!docs.length,forEach:fn=>docs.forEach(fn)};
 }catch{return snapshot;}
}
