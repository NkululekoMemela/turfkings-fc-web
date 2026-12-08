// Read-only adapters for the club match viewer. Never starts or advances a match.
export function clubViewerMode(value) {
 const mode=String(value||'').toUpperCase();
 return ['FRIENDLY','5_V_5'].includes(mode)?'FRIENDLY':['LEAGUE','3_TEAM'].includes(mode)?'LEAGUE':null;
}
function millis(value){
 if(!value)return 0;
 if(typeof value.toMillis==='function')return value.toMillis();
 if(value.seconds!=null)return Number(value.seconds)*1000;
 if(value._seconds!=null)return Number(value._seconds)*1000;
 const n=typeof value==='number'?value:Date.parse(value);
 return Number.isFinite(n)?n:0;
}
function sameDay(time,now){
 const date=n=>new Date(n+7200000).toISOString().slice(0,10);
 return time>0&&time<=now+60000&&date(time)===date(now);
}
export function clubMatchIsLive(match,{mode,now=Date.now()}={}){
 if(!match||match.isFinished||['completed','cancelled','abandoned','finished'].includes(String(match.status||'').toLowerCase()))return false;
 if(mode&&clubViewerMode(match.matchType||match.gameFormat)!==clubViewerMode(mode))return false;
 // Old unfinished documents must not revive yesterday's game when a viewer enters.
 const stamp=millis(match.lastUpdated)||millis(match.startedAtISO)||millis(match.createdAt);
 return sameDay(stamp,now)&&Boolean(match.teamAId&&match.teamBId)&&
  (match.isFinished===false||match.running===true||['live','running'].includes(match.status));
}
export function clubCompletedMatchView(preview,histories=[]){
 const result=preview?.result;
 if(!result||result.goalsA==null||result.goalsB==null)return null;
 const day=histories.find(day=>Array.isArray(day.results)&&day.results.includes(result));
 const archivedEvents=(day?.allEvents||[]).filter(event=>result.fixtureId?event.fixtureId===result.fixtureId:result.matchNo!=null&&String(event.matchNo)===String(result.matchNo));
 return {...result,matchNumber:result.matchNo,matchType:result.matchType,
  teamAId:result.teamAId,teamBId:result.teamBId,
  teamALabel:result.teamALabel||preview.teams?.[0]?.label||preview.teams?.[0]?.name,
  teamBLabel:result.teamBLabel||preview.teams?.[1]?.label||preview.teams?.[1]?.name,
  teamASnapshot:result.teamASnapshot||preview.teams?.[0]||null,
  teamBSnapshot:result.teamBSnapshot||preview.teams?.[1]||null,
  events:Array.isArray(preview.events)?preview.events:Array.isArray(result.events)?result.events:archivedEvents,
  dateLabel:preview.dateLabel||'',_playedSortTime:preview.time||0,
  isFinished:true,status:'completed',running:false,
  finalSummary:{goalsA:Number(result.goalsA),goalsB:Number(result.goalsB)}};
}
export function clubViewerMatch({current,completed,mode,now=Date.now()}){
 const selected=clubViewerMode(mode);
 const matches=match=>Boolean(selected&&clubViewerMode(match?.matchType||match?.gameFormat)===selected);
 if(matches(current)&&clubMatchIsLive(current,{mode,now}))return current;
 // A final whistle received during today's game stays at FT while the archive saves.
 if(matches(current)&&current.isFinished===true){
  const time=millis(current.lastUpdated)||millis(current.startedAtISO)||millis(current.createdAt);
  if(sameDay(time,now)&&time>=Number(completed?._playedSortTime||0))return current;
 }
 return matches(completed)&&completed.isFinished===true?completed:null;
}
export function clubViewerSeconds(match){
 if(!match||match.isFinished||typeof match.secondsLeft!=='number'||!Number.isFinite(match.secondsLeft))return null;
 return Math.max(0,match.secondsLeft);
}
