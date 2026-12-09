const {onRequest}=require("firebase-functions/v2/https");
exports.clubAuthority=onRequest({region:"us-central1",cors:true,invoker:"public",maxInstances:5},async(req,res)=>{
 res.set("Cache-Control","no-store");
 if(req.method!=="POST")return res.status(405).json({error:"Use POST."});
 try{
  const token=String(req.headers.authorization||"").match(/^Bearer (.+)$/)?.[1];
  if(!token)return res.status(401).json({error:"Sign in first."});
  if(Buffer.byteLength(JSON.stringify(req.body||{}))>8192)return res.status(413).json({error:"Request too large."});
  const {getApps,initializeApp}=require("firebase-admin/app"),app=getApps()[0]||initializeApp();
  const user=await require("firebase-admin/auth").getAuth(app).verifyIdToken(token,true);
  const result=await require("./clubAuthority.cjs").operate({db:require("firebase-admin/firestore").getFirestore(app),user,body:req.body||{}});
  return res.json(result);
 }catch(error){const status=error.status||500;return res.status(status).json({error:status===500?"Verification is unavailable. Your application has not been approved. Please retry.":error.message});}
});
