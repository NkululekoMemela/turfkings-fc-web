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
