const valid=uid=>typeof uid==='string'&&/^[A-Za-z0-9_-]{1,150}$/.test(uid);
const canDiscuss=row=>row.status==='active'&&!['spectator','viewer'].includes(row.role);
async function commentAudience(db,context,auth){
 const ids=new Set();
 async function club(clubId){
  const ref=db.doc(`clubs/${clubId}`),[snapshot,members]=await Promise.all([ref.get(),ref.collection('members').get()]),data=snapshot.data();
  if(!data||data.deleted||data.status==='deleted')return;
  for(const uid of [data.ownerUid,data.createdByUid,...(data.adminUids||[])])if(valid(uid))ids.add(uid);
  for(const doc of members.docs){const m=doc.data();if(!canDiscuss(m))continue;
   if(valid(m.uid)){ids.add(m.uid);continue;}
   if(m.email)try{const user=await auth.getUserByEmail(String(m.email).trim().toLowerCase());if(user.emailVerified&&!user.disabled&&valid(user.uid))ids.add(user.uid);}catch(error){if(!['auth/user-not-found','auth/invalid-email'].includes(error.code))throw error;}
  }
 }
 if(context.kind==='club')await club(context.ownerId);
 else{
  const ref=db.doc(`leagueVenues/${context.ownerId}`),[snapshot,staff,links]=await Promise.all([ref.get(),ref.collection('staff').get(),db.collection('clubFieldMemberships').where('venueId','==',context.ownerId).get()]),data=snapshot.data();
  if(!data||data.deleted||data.status==='deleted')return [];
  for(const uid of [data.ownerUid,data.createdByUid,...(data.adminUids||[])])if(valid(uid))ids.add(uid);
  for(const doc of staff.docs){const row=doc.data();if(canDiscuss(row)&&valid(row.uid||doc.id))ids.add(row.uid||doc.id);}
  const active=links.docs.filter(doc=>doc.data().status==='active');
  for(let start=0;start<active.length;start+=4)await Promise.all(active.slice(start,start+4).map(doc=>club(doc.id)));
 }
 return [...ids];
}
module.exports={commentAudience};

// A Field administrator can also be a player at one of the recorded match's Clubs.
async function crossRoleCommentRecipient(db,context,uid,clip,auth){
 if(context.kind!=="field"||!valid(uid))return false;
 const ref=db.doc(`leagueVenues/${context.ownerId}`);
 const [snapshot,staffSnap]=await Promise.all([ref.get(),ref.collection("staff").doc(uid).get()]);
 const field=snapshot.data(),staff=staffSnap.data();
 if(!field||field.deleted||field.status==="deleted")return false;
 const isAdmin=[field.ownerUid,field.createdByUid,...(field.adminUids||[])].includes(uid)||
  (staff?.status==="active"&&(staff.isAdministrator===true||["field_manager","assistant_manager","admin"].includes(staff.role)));
 if(!isAdmin)return false;
 const participants=new Set([clip.clubAId,clip.clubBId,clip.teamAId,clip.teamBId,
  clip.matchContext?.clubAId,clip.matchContext?.clubBId,clip.matchContext?.teamAId,clip.matchContext?.teamBId,
  clip.matchContext?.teamA?.clubId,clip.matchContext?.teamB?.clubId].filter(valid));
 if(!participants.size)return false;
 const account=await auth.getUser(uid);
 if(!account.emailVerified||account.disabled)return false;
 const links=await db.collection("clubFieldMemberships").where("venueId","==",context.ownerId).get();
 for(const link of links.docs){
  if(link.data().status!=="active"||!participants.has(link.id))continue;
  const club=db.doc(`clubs/${link.id}`),[clubSnap,members]=await Promise.all([club.get(),club.collection("members").get()]);
  if(!clubSnap.exists||clubSnap.data().deleted||clubSnap.data().status==="deleted")continue;
  if(members.docs.some(doc=>{
   const row=doc.data();return canDiscuss(row)&&(row.uid===uid||(!row.uid&&account.email&&String(row.email||"").trim().toLowerCase()===account.email.toLowerCase()));
  }))return true;
 }
 return false;
}
module.exports.crossRoleCommentRecipient=crossRoleCommentRecipient;
