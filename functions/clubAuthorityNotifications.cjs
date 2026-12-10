const {onDocumentWritten}=require("firebase-functions/v2/firestore");
async function operatorUid(){
 try{return (await require("firebase-admin/auth").getAuth().getUserByEmail("nkululekolerato@gmail.com")).uid;}catch(error){if(error.code==="auth/user-not-found")return null;throw error;}
}
function buildHandler({db,region,sendBatch,testOnly=false,resolveOperatorUid=operatorUid}){
 const trigger=testOnly?(_options,fn)=>fn:onDocumentWritten;
 return trigger({document:"clubAuthorityRequests/{requestId}",region,retry:true},async event=>{
  const row=event.data?.after?.data(),before=event.data?.before?.data();if(!row)return;
  const runtime=require("./notificationRuntime.cjs");
  const deliver=async(uids,title,body,data)=>{
   const tokenRecords=await runtime.registeredTokens(db,[...new Set(uids.filter(Boolean))]);if(!tokenRecords.length)return;
   const result=await sendBatch({tokenRecords,title,body,data:{...data,eventId:`${event.params.requestId}:${row.revision}:${row.status}:${data.type}`}});
   if(!result.successCount)throw Error("Club verification push delivery failed.");
  };
  if(row.status==="pending"&&(before?.status!=="pending"||before?.revision!==row.revision)){
   if(row.method==="field"){
    const venue=(await db.doc(`leagueVenues/${row.venueId}`).get()).data();
    if(venue&&!venue.deleted&&venue.status!=="deleted"){
     const staff=await db.collection(`leagueVenues/${row.venueId}/staff`).get();
     const recipients=[venue.ownerUid,...staff.docs.filter(doc=>doc.data().status==="active"&&doc.data().role==="field_manager").map(doc=>doc.id)].filter(uid=>uid&&uid!==row.ownerUid);
     await deliver(recipients,"Club confirmation requested",`${row.representativeName} · ${row.clubName}. Please review their playing relationship.`,{type:"field_club_verification",route:"field",venueId:row.venueId,requestId:event.params.requestId});
    }
   }
   if(row.method==="community"||row.needsPlatformReview||row.alternativeEvidence){
    const uid=await resolveOperatorUid();if(uid&&uid!==row.ownerUid)await deliver([uid],"Club identity review",`${row.clubName} needs an independent review.`,{type:"club_authority_review",route:"home",requestId:event.params.requestId});
   }
  }else if(["approved","declined","needs_info"].includes(row.status)&&before?.status!==row.status){
   const title=row.status==="approved"?"Club identity confirmed":row.status==="needs_info"?"More Club details requested":"Club confirmation update";
   await deliver([row.ownerUid],title,`${row.clubName}: open your Club profile to review the response.`,{type:"club_authority_update",route:"home",requestId:event.params.requestId});
  }
 });
}
module.exports={buildHandler};
