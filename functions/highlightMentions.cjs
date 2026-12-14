const cache=new Map();
function handle(name){return String(name||"").trim().replace(/\s+/g,"_").replace(/[^\p{L}\p{N}_-]/gu,"");}
async function clubsFor(db,c){
 if(c.kind==="club")return [c.ownerId];
 const links=await db.collection("clubFieldMemberships").where("venueId","==",c.ownerId).get();
 return links.docs.filter(d=>d.data().status==="active").map(d=>d.id);
}
async function candidates(db,c,query,now){
 const key=JSON.stringify([db.projectId,c.kind,c.ownerId]);let record=cache.get(key);
 if(!record||now-record.at>20000){
  const clubs=await clubsFor(db,c),players=[];
  for(const clubId of clubs){const [club,members]=await Promise.all([db.doc(`clubs/${clubId}`).get(),db.collection(`clubs/${clubId}/members`).limit(200).get()]);
   if(club.data()?.deleted||club.data()?.status==="deleted")continue;
   for(const member of members.docs){const m=member.data(),name=String(m.fullName||m.displayName||m.name||m.shortName||"").trim();if(m.status!=="active"||["spectator","viewer"].includes(m.role)||!m.playerId||!name)continue;
    players.push({id:clubId+"__"+member.id,clubId,memberId:member.id,name,handle:handle(name),clubName:club.data()?.name||"Club"});
   }
  }
  record={at:now,players};cache.set(key,record);if(cache.size>100)cache.delete(cache.keys().next().value);
 }
 const q=String(query||"").toLowerCase().replace(/_/g," ");
 return record.players.filter(player=>player.name.toLowerCase().includes(q)).slice(0,8);
}
async function resolve(db,c,references,text){
 if(!Array.isArray(references)||references.length>5)throw Error("Tag up to five players in one comment.");
 const chosen=[...references];
 const tags=[...new Set(text.match(/@[\p{L}\p{N}_-]+/gu)||[])];
 if(tags.length>5)throw Error("Tag up to five players in one comment.");
 for(const tag of tags){const matches=(await candidates(db,c,tag.slice(1),Date.now())).filter(player=>player.handle.toLowerCase()===tag.slice(1).toLowerCase());if(matches.length===1&&!chosen.some(reference=>reference.clubId===matches[0].clubId&&reference.memberId===matches[0].memberId))chosen.push(matches[0]);}
 if(!chosen.length)return [];
 if(chosen.length>5)throw Error("Tag up to five players in one comment.");
 const allowed=new Set(await clubsFor(db,c)),found=new Map();
 for(const reference of chosen){const {clubId,memberId}=reference||{};
  if(!allowed.has(clubId)||!/^[A-Za-z0-9_-]{1,180}$/.test(memberId||""))throw Error("Choose a player from the mention suggestions.");
  const m=(await db.doc(`clubs/${clubId}/members/${memberId}`).get()).data(),name=String(m?.fullName||m?.displayName||m?.name||m?.shortName||"").trim();
  if(!m||m.status!=="active"||["spectator","viewer"].includes(m.role)||!m.playerId)throw Error("This player is no longer available to tag.");
  if(text.includes("@"+handle(name)))found.set(clubId+"__"+memberId,{clubId,memberId,name,handle:handle(name),uid:String(m.uid||"")});
 }
 return [...found.values()];
}
module.exports={candidates,resolve,handle};
