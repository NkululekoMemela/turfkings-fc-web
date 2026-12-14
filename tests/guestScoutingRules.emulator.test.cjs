const test=require('node:test'),fs=require('node:fs'),path=require('node:path');
const {initializeTestEnvironment,assertFails,assertSucceeds}=require('@firebase/rules-unit-testing');
const {doc,getDoc,setDoc,updateDoc}=require('firebase/firestore');
let env;
test.before(async()=>{if(!process.env.FIRESTORE_EMULATOR_HOST)throw Error('Use the Firestore emulator.');env=await initializeTestEnvironment({projectId:'demo-fanm-social',firestore:{rules:fs.readFileSync(path.resolve(__dirname,'../firestore.rules'),'utf8')}});await env.withSecurityRulesDisabled(async ctx=>{
 const db=ctx.firestore();await setDoc(doc(db,'clubs/rules-host'),{ownerUid:'admin'});
 await setDoc(doc(db,'guest-players/private-visit'),{uid:'guest',expiresAtMs:9999999999999});
 await setDoc(doc(db,'clubs/rules-host/matchSignups/guest_booking'),{guestGrantId:'private-visit',isGuest:true,profileOwnerUid:'guest',payerUserId:'guest_player',paidWeeks:[]});
 await setDoc(doc(db,'clubs/rules-host/guestRefundRequests/private-visit'),{guestUid:'guest',status:'pending'});
 });});
test.after(async()=>env?.cleanup());
test('Guest grants, invitation queues and refund records are server-only, even for a signed-in host administrator',async()=>{
 const guest=env.authenticatedContext('guest',{email:'g@example.test',email_verified:true}).firestore();
 const admin=env.authenticatedContext('admin',{email:'a@example.test',email_verified:true}).firestore();
 for(const db of [guest,admin,env.unauthenticatedContext().firestore()]){
  for(const p of ['guest-players/private-visit','guestScoutCampaigns/campaign','guestScoutInboxes/guest/invitations/campaign','guestScoutPreferences/guest','clubs/rules-host/guestRefundRequests/private-visit']){await assertFails(getDoc(doc(db,p)));await assertFails(setDoc(doc(db,p),{uid:'guest',status:'paid'}));}
 }
});
test('Guest booking owners can read their receipt but cannot forge payment, replace the grant marker or create another guest booking',async()=>{
 const db=env.authenticatedContext('guest',{email:'g@example.test',email_verified:true}).firestore();
 await assertSucceeds(getDoc(doc(db,'clubs/rules-host/matchSignups/guest_booking')));
 await assertFails(updateDoc(doc(db,'clubs/rules-host/matchSignups/guest_booking'),{paidWeeks:['2026-12-15']}));
 await assertFails(updateDoc(doc(db,'clubs/rules-host/matchSignups/guest_booking'),{guestGrantId:'',isGuest:false,paidWeeks:['2026-12-15']}));
 await assertFails(setDoc(doc(db,'clubs/rules-host/pendingSignups/guest_fake'),{profileOwnerUid:'guest',isGuest:true}));
 const admin=env.authenticatedContext('admin',{email:'a@example.test',email_verified:true}).firestore();
 await assertSucceeds(updateDoc(doc(admin,'clubs/rules-host/matchSignups/guest_booking'),{paidWeeks:['2026-12-15']}));
});
test('Guest payment records cannot be created or edited by clients or have their guest markers stripped',async()=>{
 await env.withSecurityRulesDisabled(async ctx=>setDoc(doc(ctx.firestore(),'payments/guest-receipt'),{signupDocId:'guest_booking',userId:'guest',activeClubId:'rules-host',amountRequested:65,status:'pending'}));
 const db=env.authenticatedContext('guest',{email:'g@example.test',email_verified:true}).firestore();
 await assertSucceeds(getDoc(doc(db,'payments/guest-receipt')));
 const outsider=env.authenticatedContext('other',{email:'o@example.test',email_verified:true}).firestore();
 await assertFails(getDoc(doc(outsider,'payments/guest-receipt')));
 await assertFails(setDoc(doc(db,'payments/fake-guest'),{signupDocId:'guest_booking',status:'paid'}));
 await assertFails(updateDoc(doc(db,'payments/guest-receipt'),{status:'paid'}));
 await assertFails(setDoc(doc(db,'payments/guest-receipt'),{signupDocId:'normal',status:'paid'}));
 await assertSucceeds(setDoc(doc(db,'payments/legacy-non-guest'),{signupDocId:'normal',status:'pending'}));
});

test('Live guest capacity can be read by verified players but never changed by a client',async()=>{
 const db=env.authenticatedContext('guest',{email:'g@example.test',email_verified:true}).firestore();
 await env.withSecurityRulesDisabled(async ctx=>setDoc(doc(ctx.firestore(),'guestScoutAvailability/campaign'),{clubId:'host',spots:2,open:true,version:1}));
 await assertSucceeds(getDoc(doc(db,'guestScoutAvailability/campaign')));
 await assertFails(setDoc(doc(db,'guestScoutAvailability/campaign'),{spots:10,open:true}));
 await assertFails(getDoc(doc(env.unauthenticatedContext().firestore(),'guestScoutAvailability/campaign')));
});
