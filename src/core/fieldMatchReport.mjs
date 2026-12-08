import {recordedMatchKit} from './recordedMatchKit.mjs';
import {fieldMatchStatEvents} from './fieldDefensiveStats.mjs';
import {FORMATIONS_5,FORMATIONS_6,FORMATIONS_7,FORMATIONS_11} from './lineups.js';
import {buildFormationDecorations} from './matchDayFormationRatings.js';
const list=x=>Array.isArray(x)?x:[];
const norm=x=>String(x||'').trim().toLowerCase().replace(/\s+/g,' ');
// Report-only reconstruction. A dismissal never turns a starter into a substitute.
function reportPositions(result,clubId,snapshot,events){
 const positions={...(snapshot?.positions||{})},extra=[];
 if(!snapshot)return {positions,extra};
 for(const event of events){
  if(event.type!=="red_card"||event.teamId!==clubId||event.wasSubstitute)continue;
  const name=event.playerName||event.scorer;
  if(!name||Object.values(positions).some(value=>norm(value)===norm(name)))continue;
  let slotId=event.removedPositionId||event.positionId;
  if(!slotId){
   const timeline=list(result.lineupTimeline).filter(entry=>Number(entry.timeSeconds)<=Number(event.timeSeconds||0)).sort((a,b)=>Number(b.timeSeconds)-Number(a.timeSeconds));
   for(const entry of timeline){slotId=Object.entries(entry.snapshots?.[clubId]?.positions||{}).find(([,value])=>norm(value)===norm(name))?.[0];if(slotId)break;}
  }
  if(!slotId)continue;
  if(!positions[slotId])positions[slotId]=name;
  else if(!extra.some(item=>norm(item.name)===norm(name)))extra.push({name,slotId});
 }
 return {positions,extra};
}
export function buildFieldMatchReport({season={},resultId,recordedMatch=null}){
 const histories=list(season.matchDayHistory);
 const rows=[...histories.flatMap(d=>list(d.results)),...list(season.results)];
 const result=rows.filter(r=>String(r.fixtureId||r.id)===String(resultId)&&r.status==='completed').at(-1);
 if(!result)return null;
 const fixture=list(season.fixtures).find(f=>f.id===(result.fixtureId||result.id))||{};
 const matchId=result.fixtureId||result.id;
 const all=[...list(result.events),...list(season.allEvents),...histories.flatMap(d=>list(d.allEvents))];
 const numberMatches=new Set(rows.filter(r=>r.matchNo===result.matchNo).map(r=>r.fixtureId||r.id));
 const seen=new Set();
 const rawEvents=all.filter(e=>{
  const belongs=list(result.events).includes(e)||e.fixtureId===matchId||(!e.fixtureId&&result.matchNo!=null&&e.matchNo===result.matchNo&&numberMatches.size===1);
  if(!belongs)return false;
  const key=e.id||JSON.stringify([e.fixtureId,e.matchNo,e.type,e.teamId,e.timeSeconds,e.scorer,e.playerName,e.assist]);
  if(seen.has(key))return false;seen.add(key);return true;
 });
 const events=fieldMatchStatEvents({...result,gameFormat:result.gameFormat||season.gameFormat},rawEvents);
 const sides=[result.teamAId||fixture.clubAId,result.teamBId||fixture.clubBId].map((clubId,index)=>{
  const snapshot=result.confirmedLineupSnapshot?.[clubId];
  const {positions,extra}=reportPositions(result,clubId,snapshot,events);
  const kit=list(snapshot?.kitNumbers);
  const names=[...new Set([...Object.values(positions),...extra.map(item=>item.name),...list(snapshot?.benchSnapshot),...kit.map(p=>p.name)].filter(n=>typeof n==='string'&&n.trim()))];
  const byName=new Map(kit.map(p=>[norm(p.name),p]));
  const decorations=buildFormationDecorations({ratingMode:"FIELD",teamId:clubId,players:names,events:events.filter(e=>!e.teamId||e.teamId===clubId),results:[result],resolveCanonicalName:norm});
  const count=Object.values(positions).filter(Boolean).length;
  const formations=count===11?FORMATIONS_11:count===7?FORMATIONS_7:count===6?FORMATIONS_6:FORMATIONS_5;
  const definition=Object.values(formations).find(f=>f.id===snapshot?.formationId)||Object.values(formations)[0];
  const make=(name,slot={})=>{
   const player={name,number:byName.get(norm(name))?.number??null,playerId:byName.get(norm(name))?.key||'',photoData:byName.get(norm(name))?.photoData||'',decor:decorations[norm(name)]||null,...slot};
   return {...player,kit:recordedMatchKit({result,clubId,snapshot,player,recordedMatch})};
  };
  const assigned=new Set([...Object.values(positions),...extra.map(item=>item.name)].map(norm));
  const location=p=>({x:index===0?100-p.x:p.x,y:p.label==="GK"?(index===0?7:93):(index===0?51-p.y*.4:49+p.y*.4)});
  const dismissedExtras=extra.flatMap(item=>{const slot=definition?.positions.find(p=>p.id===item.slotId);return slot?[make(item.name,{slotId:`${item.slotId}:dismissed`,...location(slot),x:Math.max(8,Math.min(92,location(slot).x+8))})]:[];});
  return {clubId,name:(index===0?result.teamAName||fixture.clubAName:result.teamBName||fixture.clubBName)||season.invitations?.[clubId]?.clubName||clubId,formationId:snapshot?.formationId||'',hasSnapshot:Boolean(snapshot&&count),players:[...(definition?.positions||[]).filter(p=>positions[p.id]).map(p=>make(positions[p.id],{slotId:p.id,...location(p)})),...dismissedExtras],bench:names.filter(n=>!assigned.has(norm(n))).map(n=>make(n))};
 });
 return {result,events,sides};
}
