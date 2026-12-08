const clean=value=>String(value||"").replace(/[\r\n\t]/g," ").trim();
function squadColumn(name, players=[]){
 return {name:clean(name).slice(0,45),players:players.slice(0,8).map(player=>
  clean(typeof player==="string"?player:player.shortName||player.fullName||player.playerName||player.name||"Player").slice(0,35))};
}
function squadPayload(columns=[]){
 const selected=columns.filter(Boolean).slice(0,6).map(column=>squadColumn(column.name,column.players));
 // Reserve room for the destination, title and badge within FCM's 4KB payload.
 while(Buffer.byteLength(JSON.stringify(selected),"utf8")>1800){
  const longest=selected.reduce((a,b)=>a.players.length>b.players.length?a:b);
  if(!longest.players.length)break;
  longest.players.pop();
 }
 return JSON.stringify(selected);
}
function squadText(columns=[]){
 const text=columns.filter(Boolean).map(column=>[clean(column.name),...column.players.map((name,i)=>`${i+1}. ${clean(name)}`)].join("\n")).join("\n\n");
 let result="";for(const character of text){if(Buffer.byteLength(result+character,"utf8")>800)return result+"…\nTap for full squads";result+=character;}return result;
}
module.exports={squadColumn,squadPayload,squadText};
