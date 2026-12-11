function milliseconds(value){if(typeof value?.toMillis==='function')return value.toMillis();return typeof value==='number'?value:Date.parse(value||'');}
function recentRecordedMatches(state,{kind,ownerId,now=Date.now()}={}){
 const found=new Map();let visits=0;
 function walk(value,seasonId='',type=''){
  if(!value||typeof value!=='object'||++visits>20000)return;
  const season=value.seasonId||((Array.isArray(value.fixtures)||Array.isArray(value.results))&&value.id)||seasonId,mode=value.matchType||type;
  const finished=milliseconds(value.completedAtISO||value.completedAtMs||value.finishedAt||value.endedAtISO);
  const id=value.videoHighlightsMatchId||(kind==='field'&&season&&value.fixtureId?`venue__${ownerId}__${season}__${value.fixtureId}`:'');
  if(id&&Number.isFinite(finished)&&finished<=now&&now-finished<24*3600000&&value.practice!==true&&value.environment!=='practice'&&value.status!=='cancelled')found.set(id,{matchId:id,completedAtMs:finished,matchType:mode||'LEAGUE'});
  for(const child of Object.values(value))if(child&&typeof child==='object')walk(child,season,mode);
 }
 walk(state);return [...found.values()].sort((a,b)=>b.completedAtMs-a.completedAtMs);
}
module.exports={recentRecordedMatches};
