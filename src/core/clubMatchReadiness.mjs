const list=value=>Array.isArray(value)?value:[];
const clean=value=>String(value||"").trim().toLowerCase().replace(/\s+/g," ");
export function countClubSignups({weekId,pending=[],confirmed=[]}){
 if(!weekId)return 0;
 const docs=new Map();
 for(const record of [...pending,...confirmed]){
  const id=record.docId||record.id;
  if(id)docs.set(id,{...(docs.get(id)||{}),...record});
 }
 const players=new Set();
 for(const record of docs.values()){
  if(["cancelled","canceled","withdrawn","deleted"].includes(clean(record.status)))continue;
  const weeks=[...list(record.selectedWeeks),...list(Array.isArray(record.paidWeeks)?record.paidWeeks:record.primaryPaidWeeks)];
  if(!weeks.includes(weekId))continue;
  const name=record.beneficiaryName||record.playerName||record.fullName||record.shortName;
  const identity=record.beneficiaryStableKey || (record.beneficiaryType==="guest" ? (name?`guest:${clean(name)}`:"") :
   record.beneficiaryPlayerId||record.playerId||record.userId||name);
  if(identity)players.add(clean(identity).replace(/^uid:/,""));
 }
 return players.size;
}
export function selectClubNextMatch({preferred="FRIENDLY",week=null,liveMode=null}){
 if(liveMode)return {mode:liveMode,ready:true,count:null,minimum:null,reason:"live"};
 if(!week)return {mode:null,ready:false,count:0,minimum:10,reason:"no-date"};
 const count=Math.max(0,Number(week.signupCount)||0);
 if(week.isChallenge){
  const fixture=week.fixturePayload||{};
  const format=String(fixture.format||"5v5").replace(/[_\s]/g,"");
  const minimum=Number(format.match(/(11|7|6|5)[vV](?:s)?(11|7|6|5)/)?.[1]||5);
  return {mode:count>=minimum?"FRIENDLY":null,ready:count>=minimum,count,minimum,reason:"exhibition"};
 }
 if(count<10)return {mode:null,ready:false,count,minimum:10,reason:"short"};
 const mode=preferred==="LEAGUE"&&count>=15?"LEAGUE":"FRIENDLY";
 return {mode,ready:true,count,minimum:mode==="LEAGUE"?15:10,reason:preferred==="LEAGUE"&&mode==="FRIENDLY"?"friendly-fallback":"selected"};
}

export function nextClubSignupWeek(weeks=[],preferred="FRIENDLY"){
 return weeks.find(week=>selectClubNextMatch({preferred,week}).ready)||weeks[0]||null;
}
