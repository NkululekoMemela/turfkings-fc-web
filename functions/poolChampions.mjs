import {poolStandings} from "./poolEngine.mjs";

export function tournamentTitle(code, night, cutoff){
 if(night.lifecycle!=="ended"&&!(night.lifecycle==="deleted"&&night.deleteReason==="retention"))return null;
 const players=night.pool?.players||[];
 const ids=new Set(players.map(p=>p.id));
 const recorded=night.pool?.matches||[];
 const last=Math.max(night.createdAt||0,night.lastActivityAt||0,...recorded.map(m=>m.finishedAt||m.submittedAt||0));
 if(!night.createdAt||last>=cutoff)return null;
 const matches=recorded.filter(m=>m.verification==="verified"&&ids.has(m.a)&&ids.has(m.b)&&m.a!==m.b&&[m.a,m.b].includes(m.winner));
 const rows=poolStandings(players,matches);
 if(matches.length<=15&&rows.filter(p=>p.played>1).length<5)return null;
 const [winner,runner]=rows;
 if(!winner?.wins)return null;
 if(runner?.wins===winner.wins&&runner.difference===winner.difference){
  const tied=new Set(rows.filter(p=>p.wins===winner.wins).map(p=>p.id));
  const head=uid=>matches.filter(m=>m.winner===uid&&tied.has(m.a)&&tied.has(m.b)).length;
  if(head(winner.id)===head(runner.id))return {code,unresolved:true,games:matches.length};
 }
 return {code,winnerUid:winner.id,name:winner.name,last,games:matches.length};
}

export function championHistory(titles=[], players, code, createdAt){
 const history=Object.create(null), ids=new Set(players.map(p=>p.id)), seen=new Set();
 for(const title of titles){
  const manual=title.source==="manual";
  if(title.code===code||(manual?title.historicalBefore>createdAt:title.last>=createdAt)||!ids.has(title.winnerUid)||seen.has(title.code))continue;
  seen.add(title.code);
  (history[title.winnerUid]??=[]).push({code:title.code,manual,last:manual?null:title.last,games:manual?null:title.games});
 }
 return history;
}
export function championCounts(...args){
 return Object.fromEntries(Object.entries(championHistory(...args)).map(([uid,titles])=>[uid,titles.length]));
}
