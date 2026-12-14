const {onRequest}=require("firebase-functions/v2/https");
const {getApps,initializeApp}=require("firebase-admin/app");
const {FieldValue,getFirestore}=require("firebase-admin/firestore");
async function deviceAction({db,user,body}){
 if(!user?.uid||!user.email_verified||user.cameraSession)throw Error("Sign in with your verified player account.");
 if(body.action==="clubEntry")return require("./clubNavigation.cjs").clubEntry(db,user,body.clubId);
 const valid=require("./notificationRuntime.cjs").valid;
 if(!valid(body.deviceId))throw Error("Invalid device registration.");
 if(body.action==="disable"){
  const ref=db.doc(`notificationRegistrations/${body.deviceId}`);
  return db.runTransaction(async tx=>{const row=(await tx.get(ref)).data();if(row?.firebaseUid!==user.uid)return {disabled:false};tx.set(ref,{enabled:false,updatedAt:FieldValue.serverTimestamp()},{merge:true});return {disabled:true};});
 }
 if(body.action!=="register"||typeof body.token!=="string"||body.token.length<=20||body.token.length>=4096||!["android","ios"].includes(body.platform))throw Error("Invalid device registration.");
 await db.doc(`notificationRegistrations/${body.deviceId}`).set({deviceId:body.deviceId,token:body.token,firebaseUid:user.uid,enabled:true,platform:body.platform,rendererVersion:"2",liveScoreVersion:body.liveScoreVersion==="1"?"1":"0",updatedAt:FieldValue.serverTimestamp()});
 return {registered:true};
}
exports.notificationDevice=onRequest({region:"us-central1",cors:true,invoker:"public",timeoutSeconds:30,maxInstances:5},async(req,res)=>{
 res.set("Cache-Control","no-store");if(req.method!=="POST")return res.status(405).json({error:"Use POST."});
 try{
  if(!getApps().length)initializeApp();
  const token=String(req.headers.authorization||"").match(/^Bearer (.+)$/)?.[1];if(!token)return res.status(401).json({error:"Sign in first."});
  if(Buffer.byteLength(JSON.stringify(req.body||{}))>12000)return res.status(413).json({error:"Request too large."});
  const user=await require("firebase-admin/auth").getAuth().verifyIdToken(token,true);
  return res.json(await deviceAction({db:getFirestore(),user,body:req.body||{}}));
 }catch(error){console.error("[Phone registration]",error.code||error.message);return res.status(400).json({error:error.message||"Phone registration failed."});}
});
exports.deviceAction=deviceAction;
