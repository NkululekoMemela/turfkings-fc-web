const {onRequest}=require("firebase-functions/v2/https");
const {getApps,initializeApp}=require("firebase-admin/app");
exports.guestScouting=onRequest({region:"us-central1",cors:true,invoker:"public",maxInstances:10,timeoutSeconds:120},async(req,res)=>{
 res.set("Cache-Control","no-store");if(req.method!=="POST")return res.status(405).json({error:"Use POST."});
 const token=String(req.headers.authorization||"").match(/^Bearer (.+)$/)?.[1];if(!token)return res.status(401).json({error:"Sign in first."});
 if(Buffer.byteLength(JSON.stringify(req.body||{}))>50000)return res.status(413).json({error:"Request too large."});
 try{
  if(!getApps().length)initializeApp();
  const user=await require("firebase-admin/auth").getAuth().verifyIdToken(token,true);
  return res.json(await require("./guestScouting.cjs").handle({db:require("firebase-admin/firestore").getFirestore(),user,body:req.body||{}}));
 }catch(error){console.error("[Guest scouting]",error.code||error.message);return res.status(409).json({error:error.message||"Guest scouting is unavailable. Please retry."});}
});
