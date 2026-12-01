import React,{useMemo,useCallback,useState,useEffect} from "react";
import {getFieldMatchDaySquads} from "../storage/fieldSeasonSquadRepository.js";
import VenueLeagueLiveMatchPage from "../pages/VenueLeagueLiveMatchPage.jsx";
import {build} from "../core/fieldStartingFormation.js";
import {fieldPageKey,readFieldPage,subscribeFieldPage,saveFieldPage} from "../storage/fieldPageMemory.js";
import {fieldMatchColours,validatedFieldLineupDraft} from "../core/fieldBoothPresentation.mjs";
import "./FieldBoothPolish.css";
const previewTransport=Object.freeze({});

// Position edits stay local until server approval grants the referee control.
export default function FieldStartingBooth({venue,season,fixture,teams,identity,activeRole,live=null,onDraftChange=null,initialDraft=null}){
 const handleDraft=useCallback(lineups=>onDraftChange?.({
  venueId:venue.id,seasonId:season.id,fixtureId:fixture.id,lineups
 }),[venue.id,season.id,fixture.id,onDraftChange]);
 const cacheKey=fieldPageKey("squads",venue.id,season.id,fixture.matchDayId,"official","");
 const [cachedPage,setCachedPage]=useState(()=>({key:cacheKey,value:readFieldPage(cacheKey)}));
 useEffect(()=>subscribeFieldPage(cacheKey,value=>setCachedPage({key:cacheKey,value})),[cacheKey]);
 const cached=cachedPage.key===cacheKey?cachedPage.value:null;
 useEffect(()=>{
  if(live?.paidSquads || readFieldPage(cacheKey)?.clubs?.some(club=>club.players?.length))return;
  let active=true;
  // Reuse the landing warm-up request if it is still in flight.
  getFieldMatchDaySquads({venueId:venue.id,seasonId:season.id,matchDayId:fixture.matchDayId})
   .then(result=>{if(active)saveFieldPage(cacheKey,result);}).catch(()=>{});
  return()=>{active=false;};
 },[cacheKey,venue.id,season.id,fixture.matchDayId,Boolean(live?.paidSquads)]);
 const preview=useMemo(()=>{
  const squads={},fingerprints={},assigned={};
  for(const id of [fixture.clubAId,fixture.clubBId]){
   const club=cached?.clubs?.find(item=>item.clubId===id);
   squads[id]=live?.paidSquads?.[id] || club?.players || [];
   fingerprints[id]=club?.fingerprint || "";
   assigned[id]=live?.matchTeamColorDefaults?.[id] || club?.matchColour || "";
  }
  const scope={venueId:venue.id,seasonId:season.id,fixtureId:fixture.id};
  let lineups=validatedFieldLineupDraft(initialDraft,{
   ...scope,awaitingKitVerification:true,gameFormat:season.gameFormat,
   currentMatch:{teamAId:fixture.clubAId,teamBId:fixture.clubBId},paidSquads:squads,
   confirmedLineupSnapshot:live?.confirmedLineupSnapshot
  },scope,initialDraft?.uid) || live?.confirmedLineupSnapshot || null;
  if(!lineups){
   try{lineups=build({season,fixture,squads,squadFingerprints:fingerprints}).startingLineups;}
   catch{lineups=null;}
  }
  const coloured=fieldMatchColours({squads,assigned});
  return {squads,lineups,coloured,teams:teams.map(team=>({...team,
   ...(coloured[team.id]||{}),players:squads[team.id]||[]}))};
 },[venue.id,season,fixture,teams,live,initialDraft,cached]);
 return <div className="field-starting-booth">
  <div className="field-starting-booth-status" role="status">
   <strong>Referee booth · Check your lineups</strong>
   <span>Choose your starters now. Confirm lineups becomes available once match control is ready.</span>
  </div>
  <VenueLeagueLiveMatchPage lineupPreviewOnly lineupDraftEditable
   onPreviewLineupsChange={handleDraft} canControlMatch={false}
   canControlCurrentLiveMatch={false} matchTransport={previewTransport}
   awaitingKitVerification teams={preview.teams} fieldPaidSquads={preview.squads}
   matchSeconds={Number(season.matchSeconds)||2400} secondsLeft={Number(season.matchSeconds)||2400}
   running={false} timeUp={false} currentEvents={[]} results={season.results||[]}
   currentMatchNo={Number(live?.currentMatchNo||season.currentMatchNo)||1}
   currentMatch={{fixtureId:fixture.id,teamAId:fixture.clubAId,teamBId:fixture.clubBId,
    standbyId:teams.find(team=>![fixture.clubAId,fixture.clubBId].includes(team.id))?.id}}
   gameFormat={season.gameFormat} identity={identity} activeRole={activeRole}
   confirmedLineupSnapshot={preview.lineups} matchTeamColorOverrides={preview.coloured}
   externalSavedLineups={season.savedLineups||{}} activeClubId={venue.id}
   activeClub={venue} dataScope={{kind:"venueLeague",environment:"official",venueId:venue.id,seasonId:season.id,fixtureId:fixture.id}}/>
 </div>;
}
