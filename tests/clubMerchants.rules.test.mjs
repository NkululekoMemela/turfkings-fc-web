import test from 'node:test';import {readFile} from 'node:fs/promises';
test('private merchant requests and audit data deny every direct client read/write', {skip:!process.env.FIRESTORE_EMULATOR_HOST},async()=>{
 const {initializeTestEnvironment,assertFails}=await import('@firebase/rules-unit-testing');const {doc,getDoc,setDoc,collection,getDocs}=await import('firebase/firestore');
 const [host,port]=process.env.FIRESTORE_EMULATOR_HOST.split(':');
 const env=await initializeTestEnvironment({projectId:'demo-fanm-merchant',firestore:{host,port:Number(port),rules:await readFile(new URL('../firestore.rules',import.meta.url),'utf8')}});
 try{await env.withSecurityRulesDisabled(async context=>{await setDoc(doc(context.firestore(),'clubs','one'),{ownerUid:'owner',createdByUid:'owner',adminUids:['owner']});await setDoc(doc(context.firestore(),'clubMerchantConnections','one'),{ownerUid:'owner',merchantId:'12345678'});});
 for(const context of [env.unauthenticatedContext(),env.authenticatedContext('owner',{email_verified:true}),env.authenticatedContext('stranger',{email_verified:true}),env.authenticatedContext('camera',{cameraSession:true,dataScope:'official'})]){
  const db=context.firestore();for(const name of ['clubMerchantConnections','clubMerchantAudit']){
   await assertFails(getDoc(doc(db,name,'one')));await assertFails(setDoc(doc(db,name,'one'),{status:'ready'}));await assertFails(getDocs(collection(db,name)));await assertFails(setDoc(doc(db,name,'one','private','nested'),{merchantId:'12345678'}));
  }
 }
 }finally{await env.cleanup();}
});
