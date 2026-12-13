import React,{useEffect,useState} from 'react';
import {doc,onSnapshot} from 'firebase/firestore';
import {db} from '../firebaseConfig.js';
import {getClubStateDoc} from '../core/clubFirestorePaths.js';
import {usePeerRatings} from '../hooks/usePeerRatings.js';
import useGuestPlayers from '../hooks/useGuestPlayers.js';
import {guestHomeCardInputs} from '../core/guestHomeCardInputs.mjs';
import {PlayerCardPage} from '../pages/PlayerCardPage.jsx';

function HomeCard({guest}){
 const [home,setHome]=useState(null),[main,setMain]=useState(null),[profile,setProfile]=useState(null),[error,setError]=useState('');
 useEffect(()=>{
  setHome(null);setMain(null);setProfile(null);setError('');
  const fail=()=>setError('The home Club card could not load. Retry when connected.');
  const stops=[onSnapshot(doc(db,'clubs',guest.homeClubId,'publicPlayers',guest.homePlayerId),snap=>setProfile(snap.data()||{}),fail),onSnapshot(doc(db,'clubs',guest.homeClubId),snap=>setHome({id:guest.homeClubId,...snap.data()}),fail),onSnapshot(getClubStateDoc(db,guest.homeClubId),snap=>setMain(snap.data()||{}),fail)];
  return()=>stops.forEach(stop=>stop());
 },[guest.homeClubId]);
 const input=main?guestHomeCardInputs(main):null;
 const ratings=usePeerRatings(input?.activeSeasonId||null,{activeClubId:guest.homeClubId});
 return <article className="guest-home-card">
  <p><span className="guest-scout-badge">Guest</span> {guest.fullName} · {guest.homeClubName}</p>
  <p className="muted small">Home Club ratings · Guest match: {guest.matchDayId}</p>
  {error?<p role="alert">{error}</p>:!home||!input?<p role="status">Loading home Club card…</p>:<PlayerCardPage {...input} guestPreview onlyPlayerNames={[profile?.fullName,profile?.name,profile?.shortName,...(guest.homePlayerNames||[]),guest.homeFullName||guest.fullName].filter(Boolean)} peerRatingsByPlayer={ratings} activeClubId={guest.homeClubId} activeClub={home}/>}
 </article>;
}
export default function GuestPlayerCards({clubId,players}){
 const roster=useGuestPlayers(clubId,Array.isArray(players)),guests=players||roster,unique=[...new Map(guests.map(g=>[g.playerId,g])).values()];
 return <section>
  <p className="muted small">These cards use each guest’s home Club ratings. Guest match events remain in this Club’s match history.</p>
  {unique.length?unique.map(guest=><HomeCard key={guest.playerId} guest={guest}/>):<p>No active guest players. Guests stay visible until seven days after their match day.</p>}
 </section>;
}
