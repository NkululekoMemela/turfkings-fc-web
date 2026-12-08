import {before,after,beforeEach,test} from 'node:test';
import {readFileSync} from 'node:fs';
import {initializeTestEnvironment,assertSucceeds,assertFails} from '@firebase/rules-unit-testing';
import {doc,setDoc,writeBatch,serverTimestamp,getDoc} from 'firebase/firestore';
let env;
const base='leagueVenues/claim-field';
const approved={uid:'request-one',requestId:'request-one',requestedByUid:'owner',name:'Approved Staff',email:'staff@example.com',role:'field_manager',status:'active',isCreator:false,isAdministrator:true};
before(async()=>{env=await initializeTestEnvironment({projectId:'demo-field-approved-claim',firestore:{rules:readFileSync('firestore.rules','utf8')}});});
after(async()=>env?.cleanup());
beforeEach(async()=>{
 await env.clearFirestore();await env.withSecurityRulesDisabled(async c=>{
  await setDoc(doc(c.firestore(),base),{id:'claim-field',ownerUid:'owner',createdByUid:'owner',adminUids:['owner']});
  await setDoc(doc(c.firestore(),base+'/staff/request-one'),approved);
 });
});
function claim(email='staff@example.com',role='field_manager'){
 const db=env.authenticatedContext('staff-user',{email,email_verified:true}).firestore();
 const batch=writeBatch(db);
 batch.set(doc(db,base+'/staff/staff-user'),{...approved,uid:'staff-user',role,claimedFromRequestId:'request-one',claimedAt:serverTimestamp(),updatedAt:serverTimestamp()});
 batch.update(doc(db,base+'/staff/request-one'),{status:'claimed',claimedByUid:'staff-user',claimedAt:serverTimestamp(),updatedAt:serverTimestamp()});
 return batch.commit();
}
test('Approved staff can claim their profile using the app batch flow',async()=>{await assertSucceeds(claim());const db=env.authenticatedContext('staff-user',{email:'staff@example.com'}).firestore();await assertSucceeds(getDoc(doc(db,base+'/staff/staff-user')));});
test('A different account cannot claim the approved profile',async()=>{await assertFails(claim('stranger@example.com'));});
test('Claim cannot change the approved role',async()=>{await assertFails(claim('staff@example.com','assistant_manager'));});
