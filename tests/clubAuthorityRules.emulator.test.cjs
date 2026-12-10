const test=require('node:test'),fs=require('node:fs'),path=require('node:path');
const enabled=!!process.env.FIRESTORE_EMULATOR_HOST;
test('Setup grants cannot be forged; pending setup never enables merchant payments',{skip:!enabled},async()=>{
 const {initializeTestEnvironment,assertFails,assertSucceeds}=require('@firebase/rules-unit-testing');
 const {doc,setDoc,getDoc}=require('firebase/firestore');
 const env=await initializeTestEnvironment({projectId:'demo-club-authority-rules',firestore:{rules:fs.readFileSync(path.resolve(__dirname,'../firestore.rules'),'utf8')}});
 try{
  const client=env.authenticatedContext('applicant',{email_verified:true,email:'applicant@example.test'}).firestore();
  const club={name:'Established FC',ownerUid:'applicant',createdByUid:'applicant',adminUids:['applicant'],clubType:'community'};
  await assertFails(setDoc(doc(client,'clubs','new-club'),club));
  await assertFails(setDoc(doc(client,'clubAuthorityGrants','applicant__new-club'),{status:'approved'}));
  await assertFails(setDoc(doc(client,'clubAuthorityVerifiers','field'),{status:'approved'}));
  await assertFails(getDoc(doc(client,'clubAuthorityRequests','someone-else__club')));
  await env.withSecurityRulesDisabled(async context=>{
   const db=context.firestore();
   await setDoc(doc(db,'clubAuthorityGrants','applicant__new-club'),{status:'approved',ownerUid:'applicant',clubId:'new-club',clubName:'Established FC',method:'field',venueId:'field'});
   await setDoc(doc(db,'clubAuthorityVerifiers','field'),{status:'approved',ownerUid:'manager',managementPhone:'+27211234567'});
   await setDoc(doc(db,'leagueVenues','field'),{ownerUid:'manager',managementPhone:'+27211234567'});
  });
  await assertSucceeds(setDoc(doc(client,'clubs','new-club'),club));
  await assertFails(setDoc(doc(client,'clubs','another-club'),club));
  await env.withSecurityRulesDisabled(async context=>{
   const db=context.firestore();await setDoc(doc(db,'clubAuthorityGrants','applicant__revoked-club'),{status:'approved',ownerUid:'applicant',clubId:'revoked-club',clubName:'Established FC',method:'field',venueId:'field'});
   await setDoc(doc(db,'clubAuthorityVerifiers','field'),{status:'revoked',ownerUid:'manager'});
  });
  await assertFails(setDoc(doc(client,'clubs','revoked-club'),club));
  await env.withSecurityRulesDisabled(async context=>{await setDoc(doc(context.firestore(),'clubAuthorityGrants','applicant__community-club'),{status:'approved',ownerUid:'applicant',clubId:'community-club',clubName:'Established FC',method:'community'});});
  await assertSucceeds(setDoc(doc(client,'clubs','community-club'),club));
  await env.withSecurityRulesDisabled(async context=>{await setDoc(doc(context.firestore(),'clubAuthorityGrants','applicant__pending-club'),{status:'pending',setupAllowed:true,ownerUid:'applicant',clubId:'pending-club',clubName:'Established FC',method:'field',venueId:'unapproved'});});
  await assertSucceeds(setDoc(doc(client,'clubs','pending-club'),club));
  await assertFails(setDoc(doc(client,'clubMerchantConnections','pending-club'),{status:'active',paymentsEnabled:true}));
 }finally{await env.cleanup();}
});
