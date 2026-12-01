import {fieldFormat} from "./fieldBoothShared/fieldFormat.mjs";
import {fieldMatchDayClosureSummary} from "./fieldMatchDayArchive.mjs";
import {kitColourKey,teamBibColours} from "./opponentKitColours.mjs";
const colours={black:"#0F172A",white:"#F8FAFC",blue:"#38BDF8",green:"#22C55E",red:"#DC2626",orange:"#F97316",gold:"#D4AF37",yellow:"#D97706",purple:"#7C3AED"};
export function fieldColourRecord(value){
 const key=kitColourKey(value);
 const hex=colours[key] || (/^#[0-9a-f]{6}$/i.test(key)?key:"");
 if(!hex)return null;
 const name=key[0].toUpperCase()+key.slice(1);
 return {teamColorName:name,colorName:name,teamColorHex:hex,colorHex:hex};
}
export function fieldMatchColours({squads={},assigned={},overrides={}}={}){
 const result={};
 for(const id of new Set([...Object.keys(squads),...Object.keys(assigned)])){
  const worn=teamBibColours(squads[id]||[]);
  const colour=fieldColourRecord(assigned[id] || (worn.length===1?worn[0]:""));
  if(colour)result[id]=colour;
 }
 return {...result,...overrides};
}
export function fieldDayReadyToClose(season,now=Date.now()){
 const summary=fieldMatchDayClosureSummary({season,now});
 return Boolean(summary?.fixtures.length && summary.fixtures.every(f=>f.result&&!f.live&&!f.invalidResult) &&
  Array.isArray(summary.day.fixtureIds) && summary.day.fixtureIds.length===summary.fixtures.length &&
  new Set(summary.day.fixtureIds).size===summary.fixtures.length &&
  summary.fixtures.every(f=>summary.day.fixtureIds.includes(f.id)));
}
export function unplayedFieldLineups(live){
 return live?.status==="live" && live.awaitingKitVerification===true && live.running!==true &&
  !live.timeUp && !live.isFinished && !live.finalSummary && (!live.clockPhase||live.clockPhase==="first_half") &&
  ![live.goalsA,live.goalsB,live.scoreA,live.scoreB].some(n=>Number(n)>0) &&
  ![live.events,live.currentEvents,live.allEvents].some(events=>Array.isArray(events)&&events.length);
}
// Only the same official can move an unplayed lineup check to their current phone.
export function resumeOwnFieldLineups(live,userId,deviceId,epoch){
 if(!unplayedFieldLineups(live)||!userId||live.liveMatchController?.uid!==userId ||
  !/^[A-Za-z0-9_-]{1,150}$/.test(deviceId||"") || !epoch)return null;
 return {...live,liveMatchController:{...live.liveMatchController,deviceId},
  boothVersion:1,boothEpoch:epoch,boothLastSeq:0};
}

export function ownsReadyFieldBooth(live,scope,userId,deviceId){
 return Boolean(userId && deviceId && live?.status==="live" && live.boothVersion===1 && live.boothEpoch &&
  live.venueId===scope?.venueId && live.seasonId===scope?.seasonId &&
  live.fixtureId===scope?.fixtureId && live.liveMatchController?.uid===userId &&
  live.liveMatchController?.deviceId===deviceId);
}
export function validatedFieldLineupDraft(draft,live,scope,userId){
 if(!draft || live?.awaitingKitVerification!==true || draft.uid!==userId ||
  draft.venueId!==scope?.venueId || draft.seasonId!==scope?.seasonId || draft.fixtureId!==scope?.fixtureId)return null;
 const ids=[live.currentMatch?.teamAId||live.teamAId,live.currentMatch?.teamBId||live.teamBId];
 let formations;try{formations=fieldFormat(live.gameFormat).formations;}catch{return null;}
 const result={},norm=name=>String(name||"").trim().toLowerCase();
 for(const id of ids){
  const input=draft.lineups?.[id],formation=formations[input?.formationId];
  if(!id||!input||!formation)return null;
  const names=new Map((live.paidSquads?.[id]||[]).map(p=>[norm(p.fullName),p.fullName]));
  const positions=Object.fromEntries(formation.positions.map(slot=>[slot.id,names.get(norm(input.positions?.[slot.id]))]));
  const selected=Object.values(positions),bench=(input.benchSnapshot||[]).map(name=>names.get(norm(name)));
  const used=[...selected,...bench];
  if(used.some(name=>!name)||new Set(used.map(norm)).size!==used.length)return null;
  result[id]={...(live.confirmedLineupSnapshot?.[id]||{}),formationId:input.formationId,positions,benchSnapshot:bench,
   latePlayers:(input.latePlayers||[]).map(name=>names.get(norm(name))).filter(Boolean)};
 }
 return result;
}
