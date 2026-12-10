const norm=value=>String(value||'').trim().toLowerCase().replace(/\s+/g,' ');
export function scorerPhoto(name,event={},team={},photos={}){
 const id=event.playerId||event.scorerId||event.sourcePlayerId||event.userId;
 const players=Array.isArray(team.players)?team.players:[];
 const named=players.filter(row=>row&&typeof row==='object'&&[row.name,row.fullName,row.playerName,row.displayName].some(value=>value&&norm(value)===norm(name)));
 const player=(id&&players.find(row=>row&&typeof row==='object'&&[row.id,row.playerId,row.sourcePlayerId,row.userId,row.uid].includes(id)))||(named.length===1?named[0]:null);
 return event.playerPhotoUrl||event.scorerPhotoUrl||event.photoUrl||player?.photoUrl||player?.photoData||player?.photoURL||player?.profilePhotoUrl||photos[id]||photos[norm(id)]||(named.length>1?'':photos[norm(name)]||photos[name])||'';
}
export function clipForGoal(clip,event){
 const eventId=event.id||event.eventId;
 if(event.clipId&&[clip.id,clip.clipId].includes(event.clipId))return true;
 if(eventId&&[clip.eventId,clip.goalEventId,clip.matchEventId].includes(eventId))return true;
 const who=clip.goalScorerName||clip.goalScorer||clip.scorer||clip.playerName||clip.player;
 const seconds=clip.timeSeconds??clip.matchTimeSeconds??clip.eventTimeSeconds;
 return seconds!=null&&event.timeSeconds!=null&&Math.abs(Number(seconds)-Number(event.timeSeconds))<=2&&norm(who)===norm(event.scorer);
}
