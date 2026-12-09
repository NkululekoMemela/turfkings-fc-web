const {randomUUID}=require("node:crypto");
async function deliverDue({db,sendBatch,now=Date.now(),runtime=require("./notificationRuntime.cjs")}){
 const reminders=await db.collection("clubAuthorityReminders").where("dueAtMs","<=",now).limit(100).get();
 let delivered=0;
 for(const reminder of reminders.docs){
  const claim=randomUUID();
  const work=await db.runTransaction(async tx=>{
   const current=(await tx.get(reminder.ref)).data();if(!current||current.dueAtMs>now||current.leaseUntilMs>now)return null;
   const requestRef=db.doc(`clubAuthorityRequests/${current.requestId}`),row=(await tx.get(requestRef)).data();
   if(!row||row.status!=="pending"||row.expiresAtMs<=now||row.revision!==current.revision){tx.delete(reminder.ref);return null;}
   const venue=(await tx.get(db.doc(`leagueVenues/${row.venueId}`))).data(),trust=(await tx.get(db.doc(`clubAuthorityVerifiers/${row.venueId}`))).data(),staff=(await tx.get(db.doc(`leagueVenues/${row.venueId}/staff/${current.managerUid}`))).data();
   const authorized=venue&&(venue.ownerUid===current.managerUid||staff?.status==="active"&&staff.role==="field_manager");
   if(!authorized||venue.deleted||venue.status==="deleted"||trust?.status!=="approved"||trust.ownerUid!==venue.ownerUid||trust.managementPhone!==venue.managementPhone||current.managerUid===row.ownerUid){tx.delete(reminder.ref);return null;}
   tx.update(reminder.ref,{claim,leaseUntilMs:now+180000});return {current,row,requestRef};
  });
  if(!work)continue;
  try{
   const tokens=await runtime.registeredTokens(db,[work.current.managerUid]);
   if(tokens.length){const result=await sendBatch({tokenRecords:tokens,title:"Club confirmation reminder",body:`${work.row.clubName} · booking under ${work.row.bookingName||work.row.representativeName}. Your office-record check is due.`,data:{type:"field_club_verification",route:"field",venueId:work.row.venueId,requestId:work.current.requestId,eventId:`${work.current.requestId}:${work.current.revision}:reminder:${work.current.managerUid}:${work.current.dueAtMs}`}});if(!result.successCount)throw Error("No reminder push was delivered.");}
   await db.runTransaction(async tx=>{const fresh=(await tx.get(reminder.ref)).data();if(fresh?.claim!==claim)return;tx.delete(reminder.ref);tx.create(db.collection("clubAuthorityAudit").doc(),{action:tokens.length?"reminder_sent":"reminder_due_in_app",requestId:work.current.requestId,actorUid:work.current.managerUid,atMs:now,dueAtMs:work.current.dueAtMs});});
   delivered++;
  }catch(error){await db.runTransaction(async tx=>{const fresh=(await tx.get(reminder.ref)).data();if(fresh?.claim===claim)tx.update(reminder.ref,{leaseUntilMs:0});});throw error;}
 }
 return {delivered};
}
module.exports={deliverDue};
