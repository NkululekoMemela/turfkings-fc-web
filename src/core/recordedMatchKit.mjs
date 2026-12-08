const list=value=>Array.isArray(value)?value:[];
const norm=value=>String(value||"").trim().toLowerCase().replace(/\s+/g," ");
const colours={black:"#0f172a",white:"#f8fafc",blue:"#38bdf8",green:"#22c55e",red:"#dc2626",orange:"#f97316",gold:"#d4af37",yellow:"#eab308",purple:"#7c3aed",pink:"#ec4899",navy:"#1e3a8a",grey:"#94a3b8",gray:"#94a3b8"};
export function kitColour(value){
 const text=norm(value);return /^#[0-9a-f]{6}$/.test(text)?text:colours[text]||"";
}
const colourOf=value=>typeof value==="string"?kitColour(value):kitColour(value?.kitColor||value?.teamColorHex||value?.colorHex||value?.teamColorName||value?.colorName||value?.bibColor||value?.color);
export function captureKitAppearance(team={},verified={},override){
 const rows=list(team.players);
 const selected=verified.kitColor || (verified.kitChoice==="away"?verified.awayColor:verified.kitChoice==="home"?verified.homeColor:"");
 const colour=colourOf(override)||kitColour(selected)||colourOf(team);
 return {color:colour,players:list(verified.players).map(row=>{
  const matches=rows.filter(player=>typeof player==="object"&&[player.sourcePlayerId,player.playerId,player.id,player.memberId,player.fullName,player.name].some(value=>value&&[row.key,row.name,...list(row.aliases)].map(norm).includes(norm(value))));
  const player=matches.length===1?matches[0]:null;
  return {key:row.key,name:row.name,color:colourOf(override)||kitColour(player?.matchBib?.color||player?.bibColor)||colour};
 })};
}
export function recordedMatchKit({result={},clubId,snapshot={},player={},recordedMatch=null}){
 const id=result.fixtureId||result.id;
 const saved=recordedMatch && recordedMatch.fixtureId===id && recordedMatch.status==="completed"?recordedMatch:null;
 const appearance=snapshot.kitAppearance||{};
 const matches=list(appearance.players).filter(row=>[row.key,row.name].some(value=>value&&[player.playerId,player.name].filter(Boolean).map(norm).includes(norm(value))));
 const paid=list(saved?.paidSquads?.[clubId]).filter(row=>[row.sourcePlayerId,row.playerId,row.id,row.memberId,row.fullName,row.name].some(value=>value&&[player.playerId,player.name].filter(Boolean).map(norm).includes(norm(value))));
 const archivedTeam=String(result.teamAId)===String(clubId)?result.teamASnapshot:result.teamBSnapshot;
 const selected=snapshot.kitColor || (snapshot.kitChoice==="away"?snapshot.awayColor:snapshot.kitChoice==="home"?snapshot.homeColor:"");
 const colour=colourOf(saved?.matchTeamColorOverrides?.[clubId]) ||
  (matches.length===1?kitColour(matches[0].color):"") || kitColour(appearance.color)||kitColour(selected)||
  (paid.length===1?kitColour(paid[0].matchBib?.color||paid[0].bibColor):"") ||
  colourOf(saved?.matchTeamColorDefaults?.[clubId])||colourOf(archivedTeam);
 return {color:colour||"#94a3b8",known:Boolean(colour)};
}
