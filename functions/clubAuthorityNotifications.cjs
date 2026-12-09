const {onDocumentWritten}=require("firebase-functions/v2/firestore");
function buildHandler({db,region,sendBatch,testOnly=false}){
 const trigger=testOnly?(_options,fn)=>fn:onDocumentWritten;
 return trigger({document:"clubAuthorityRequests/{requestId}",region,retry:true},async event=>{
  const row=event.data?.after?.data(),before=event.data?.before?.data();if(!row)return;
  const runtime=require("./notificationRuntime.cjs");
  let recipients=[],title,body,data;
  if(row.status==="pending"&&(before?.status!=="pending"||before?.revision!==row.revision)){
   if(row.method!=="field")return; // Community applications remain in the private FANM review desk.
   const venue=(await db.doc(`leagueVenues/${row.venueId}`).get()).data(),trust=(await db.doc(`clubAuthorityVerifiers/${row.venueId}`).get()).data();
   if(!venue||trust?.status!=="approved"||(trust.ownerUid!==venue.ownerUid||trust.managementPhone!==venue.managementPhone))return;
   const staff=await db.collection(`leagueVenues/${row.venueId}/staff`).get();
   recipients=[venue.ownerUid,...staff.docs.filter(doc=>doc.data().status==="active"&&doc.data().role==="field_manager").map(doc=>doc.id)].filter(uid=>uid&&uid!==row.ownerUid);
   title="Club confirmation requested";body=`${row.representativeName} · ${row.clubName}. Please confirm their established playing relationship.`;
   data={type:"field_club_verification",route:"field",venueId:row.venueId,requestId:event.params.requestId};
  }else if(["approved","declined","needs_info"].includes(row.status)&&before?.status!==row.status){
   recipients=[row.ownerUid];title=row.status==="approved"?"Club authority confirmed":row.status==="needs_info"?"More Club details requested":"Club confirmation update";body=`${row.clubName}: ${row.status==="approved"?"return to Club registration to finish setup.":"open Club registration to review the response."}`;data={type:"club_authority_update",route:"home",requestId:event.params.requestId};
  }else return;
  const tokenRecords=await runtime.registeredTokens(db,[...new Set(recipients)]);
  if(!tokenRecords.length)return; // The durable in-app inbox does not depend on push permission.
  const result=await sendBatch({tokenRecords,title,body,data:{...data,eventId:`${event.params.requestId}:${row.revision}:${row.status}`} });
  if(!result.successCount)throw Error("Club verification push delivery failed.");
 });
}
module.exports={buildHandler};
