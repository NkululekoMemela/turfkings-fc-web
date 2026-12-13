import {collection,onSnapshot,query,where} from "firebase/firestore";
import {guestScoutingEnabled} from "../core/guestScoutingEnabled.js";
import {useEffect,useState} from 'react';
import {onAuthStateChanged} from 'firebase/auth';
import {auth,db} from '../firebaseConfig.js';
import {guestScoutRequest,invalidateGuestScoutCache} from '../storage/guestScouting.js';
export default function useGuestPlayers(clubId,practice=false){
 const [result,setResult]=useState({clubId:null,players:[]});
 useEffect(()=>{
  if(!guestScoutingEnabled||!clubId||practice){setResult({clubId,players:[]});return;}
  let live=true,epoch=0,refreshTimer;
  const refresh=async()=>{const request=++epoch;if(!guestScoutingEnabled||!clubId||practice||!auth.currentUser?.emailVerified){setResult({clubId,players:[]});return;}
   try{const r=await guestScoutRequest({action:'roster',clubId});if(live&&epoch===request)setResult({clubId,players:[...new Map(r.players.sort((a,b)=>a.kickoffMs-b.kickoffMs).map(p=>[p.playerId,p])).values()]});}catch{/* Keep an already loaded roster through a temporary connection error. */}
  };
  const schedule=()=>{clearTimeout(refreshTimer);refreshTimer=setTimeout(refresh,50);};
  const changed=()=>{invalidateGuestScoutCache();schedule();};
  const stop=onAuthStateChanged(auth,schedule),stopBookings=onSnapshot(query(collection(db,'clubs',clubId,'publicMatchSignups'),where('isGuest','==',true)),changed,()=>{}),timer=setInterval(refresh,60000);window.addEventListener('guest-booking-changed',schedule);
  return()=>{live=false;epoch++;stop();stopBookings();clearInterval(timer);clearTimeout(refreshTimer);window.removeEventListener('guest-booking-changed',schedule);};
 },[clubId,practice]);
 return result.clubId===clubId?result.players:[];
}
