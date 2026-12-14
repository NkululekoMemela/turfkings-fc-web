const {getApps,initializeApp}=require("firebase-admin/app");
if(!getApps().length)initializeApp();
const {onDocumentWritten,onDocumentUpdated}=require("firebase-functions/v2/firestore");
async function refreshAvailability(db,clubId,now=Date.now()){
 const campaigns=await db.collection("guestScoutCampaigns").where("clubId","==",clubId).get();
 const policy=await import("./clubMatchReadiness.mjs");
 for(const item of campaigns.docs){
  if(item.data().status!=="open")continue;
  await db.runTransaction(async tx=>{
   const [campaign,pending,confirmed]=await Promise.all([tx.get(item.ref),tx.get(db.collection(`clubs/${clubId}/pendingSignups`)),tx.get(db.collection(`clubs/${clubId}/matchSignups`))]);
   const c=campaign.data();if(c?.status!=="open")return;
   const n=policy.countClubSignups({weekId:c.matchDayId,pending:pending.docs.map(d=>({...d.data(),docId:d.id})),confirmed:confirmed.docs.map(d=>({...d.data(),docId:d.id}))});
   const spots=Math.max(0,10-n),open=spots>0&&c.kickoffMs>now;
   tx.set(db.doc(`guestScoutAvailability/${item.id}`),{clubId,spots,open,kickoffMs:c.kickoffMs,version:Number(c.revision||1),updatedAtMs:now});
   if(!open)tx.update(item.ref,{status:spots===0?"filled":"closed"});
  });
 }
}
function build(collection){return onDocumentWritten({region:"us-central1",document:`clubs/{clubId}/${collection}/{signupId}`,retry:true,timeoutSeconds:120},event=>refreshAvailability(require("firebase-admin/firestore").getFirestore(),event.params.clubId));}
exports.onGuestPendingCapacityChanged=build("pendingSignups");
exports.onGuestConfirmedCapacityChanged=build("matchSignups");
exports.refreshAvailability=refreshAvailability;

exports.onGuestScoutReopened=onDocumentUpdated({region:"us-central1",document:"guestScoutCampaigns/{campaignId}",retry:true,timeoutSeconds:540},event=>{
 const before=event.data?.before.data(),after=event.data?.after.data();
 if(after?.status!=="open"||Number(after.revision||1)===Number(before?.revision||1))return;
 return require("./guestScoutingDelivery.cjs").deliver({db:require("firebase-admin/firestore").getFirestore(),auth:require("firebase-admin/auth").getAuth(),messaging:require("firebase-admin/messaging").getMessaging(),campaignId:event.params.campaignId});
});
