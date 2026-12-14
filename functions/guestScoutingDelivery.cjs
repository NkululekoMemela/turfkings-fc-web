const {FieldPath}=require("firebase-admin/firestore");
const runtime=require("./notificationRuntime.cjs");
const path=/^clubs\/([^/]+)\/members\/[^/]+$/;
async function deliver({db,auth,messaging,now=Date.now(),campaignId=null}){
 // Explicit deletion rather than relying on Firestore TTL's eventual timing.
 for(const collection of ["guest-players"]){
  const expired=await db.collection(collection).where("expiresAtMs","<=",now).limit(300).get();
  if(expired.size){const batch=db.batch();expired.docs.forEach(d=>batch.delete(d.ref));await batch.commit();}
 }
 // Keep completed bookings and financial/refund audit documents intact.
 const campaigns=campaignId?{docs:[await db.doc("guestScoutCampaigns/"+campaignId).get()].filter(d=>d.exists)}:await db.collection("guestScoutCampaigns").where("status","==","open").get();
 for(const document of campaigns.docs){const c=document.data();
  if(c.kickoffMs<=now){await document.ref.update({status:"closed"});continue;}
  const host=(await db.doc(`clubs/${c.clubId}`).get()).data();if(!host||host.deleted||host.status==="deleted"){await document.ref.update({status:"closed"});continue;}
  if(c.status!=="open"||(c.audienceComplete&&c.audienceVersion===2))continue;
  let query=db.collectionGroup("members").orderBy(FieldPath.documentId()).limit(100);
  if(c.memberCursor&&c.audienceVersion===2)query=query.startAfter(db.doc(c.memberCursor));
  const page=await query.get();
  for(const member of page.docs){const match=member.ref.path.match(path),m=member.data();if(!match||match[1]===c.clubId||m.status!=="active"||m.role==="spectator"||!m.playerId)continue;
   let user;try{user=m.uid?await auth.getUser(m.uid):m.email?await auth.getUserByEmail(m.email):null;}catch(error){if(["auth/user-not-found","auth/invalid-email"].includes(error.code))continue;throw error;}
   if(!user?.emailVerified||user.disabled||(m.uid&&m.uid!==user.uid))continue;
   const home=(await db.doc(`clubs/${match[1]}`).get()).data();if(!home||home.deleted||["deleted","archived","suspended"].includes(home.status))continue;
   const prefs=(await db.doc(`guestScoutPreferences/${user.uid}`).get()).data();if(prefs?.enabled===false)continue;
   const inbox=db.doc(`guestScoutInboxes/${user.uid}/invitations/${document.id}`);
   const previous=(await inbox.get()).data();
   if(previous?.rejectedVersion===Number(c.revision||1))continue;
   await inbox.set({campaignId:document.id,createdAtMs:c.createdAtMs,expiresAtMs:c.kickoffMs,homeClubIds:require("firebase-admin/firestore").FieldValue.arrayUnion(match[1]),audienceVersion:2},{merge:true});
   const count=await import("./clubMatchReadiness.mjs");
   const rows=await Promise.all(["pendingSignups","matchSignups"].map(kind=>db.collection(`clubs/${c.clubId}/${kind}`).get()));
   const spots=Math.max(0,10-count.countClubSignups({weekId:c.matchDayId,pending:rows[0].docs.map(d=>({...d.data(),docId:d.id})),confirmed:rows[1].docs.map(d=>({...d.data(),docId:d.id}))}));
   if(!spots)break;
   const records=await runtime.registeredTokens(db,[user.uid]);
   await runtime.reliableBatch({db,messaging,tokenRecords:records,title:`${c.clubName} needs ${spots} guest player${spots===1?"":"s"}`,
    body:`Play on ${new Date(c.kickoffMs).toLocaleString("en-ZA",{timeZone:"Africa/Johannesburg",weekday:"short",day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"})}. R${c.price} contribution. ${c.location}. Tap to accept and book.`,
    data:{type:"guest_scout_invitation",homeClubId:match[1],clubId:c.clubId,campaignId:document.id,eventId:document.id+":"+Number(c.revision||1),matchDayId:c.matchDayId,route:"guest-scout"}});
  }
  await document.ref.update({memberCursor:page.docs.at(-1)?.ref.path||c.memberCursor||"",audienceComplete:page.size<100,audienceVersion:2});
 }
 return {ok:true};
}
async function notifyRefund({db,auth,messaging,event}){
 const r=event.data?.data();if(!r)return;
 const clubId=event.params.clubId,club=(await db.doc(`clubs/${clubId}`).get()).data();if(!club)return;
 const uids=new Set([club.ownerUid,club.createdByUid,...(club.adminUids||[])]);
 const members=await db.collection(`clubs/${clubId}/members`).get();
 for(const d of members.docs){const m=d.data();if(m.status==="active"&&["captain","admin"].includes(m.role)&&m.uid)uids.add(m.uid);}
 const emails=[...(club.adminEmails||[]),...(club.captainEmails||[]),club.captainEmail,club.captain?.email,...members.docs.filter(d=>d.data().status==="active"&&["captain","admin"].includes(d.data().role)).map(d=>d.data().email)].filter(Boolean);
 for(const email of emails){try{const user=await auth.getUserByEmail(email);if(user.emailVerified&&!user.disabled)uids.add(user.uid);}catch(error){if(!["auth/user-not-found","auth/invalid-email"].includes(error.code))throw error;}}
 const records=await runtime.registeredTokens(db,[...uids].filter(Boolean));
 return runtime.reliableBatch({db,messaging,tokenRecords:records,title:"Guest refund request",body:`${r.playerName} requested a review for ${r.matchDayId}. Open guest bookings to review.`,data:{type:"guest_scout_refund",clubId,eventId:event.params.requestId,matchDayId:r.matchDayId}});
}
module.exports={deliver,notifyRefund};
