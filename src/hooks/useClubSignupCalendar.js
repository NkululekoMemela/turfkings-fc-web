import {useEffect,useState} from "react";
import {onSnapshot,doc,collection} from "firebase/firestore";
import {db} from "../firebaseConfig.js";
import {countClubSignups} from "../core/clubMatchReadiness.mjs";
import {getClubDoc,getPendingSignupsCollection,getMatchSignupsCollection} from "../core/clubFirestorePaths.js";
import {effectiveSignupSettings,signupMatrixWeeks,signupWeekKickoff} from "../core/clubSignupCalendar.mjs";
export default function useClubSignupCalendar({clubId,uid,practice,weeklyText}){
 const [value,setValue]=useState(null);
 const key=JSON.stringify([clubId,uid||null,Boolean(practice),weeklyText||""]);
 useEffect(()=>{
  setValue(null);if(!clubId||practice)return;
  let active=true;const state={settings:null,booking:null,fixtures:null,pending:null,confirmed:null};
  const emit=()=>{if(!active||Object.values(state).some(v=>v===null))return;
   const settings=effectiveSignupSettings({settings:state.settings,booking:state.booking,weeklyText});
   const weeks=signupMatrixWeeks({settings,fixtures:state.fixtures,blockedDates:state.booking.blockedSignupDates||[]});
   setValue({key,weeks:weeks.map(week=>({...week,kickoffMs:signupWeekKickoff(week,settings),signupCount:countClubSignups({weekId:week.id,pending:state.pending,confirmed:state.confirmed})}))});
  };
  const fail=()=>{if(active)setValue({key,weeks:[]});};
  const stops=[
   onSnapshot(getClubDoc(db,"state","matchSignupSettings",clubId),s=>{state.settings=s.data()||{};emit();},fail),
   onSnapshot(doc(db,"clubs",clubId),s=>{state.booking=s.data()?.bookingSettings||{};emit();},fail),
   onSnapshot(collection(db,"clubs",clubId,"fixtures"),s=>{state.fixtures=s.docs.map(d=>({...d.data(),fixtureId:d.id}));emit();},fail),
  ];
  stops.push(
   onSnapshot(getPendingSignupsCollection(db,clubId),s=>{state.pending=s.docs.map(d=>({...d.data(),docId:d.id}));emit();},fail),
   onSnapshot(getMatchSignupsCollection(db,clubId),s=>{state.confirmed=s.docs.map(d=>({...d.data(),docId:d.id}));emit();},fail),
  );
  const timer=setInterval(emit,60000);
  return()=>{active=false;clearInterval(timer);stops.forEach(stop=>stop());};
 },[key]);
 return value?.key===key?value.weeks:[];
}
