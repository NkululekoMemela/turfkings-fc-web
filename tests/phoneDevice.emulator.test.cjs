const test=require('node:test'),assert=require('node:assert/strict');
const req=require('node:module').createRequire(require('node:path').resolve(__dirname,'../functions/package.json'));
const {initializeApp}=req('firebase-admin/app'),{getFirestore}=req('firebase-admin/firestore');
if(!process.env.FIRESTORE_EMULATOR_HOST)throw Error('Use the Firestore emulator.');initializeApp({projectId:'demo-fanm-social'});const db=getFirestore();
const {deviceAction}=require('../functions/notificationDevice.cjs');
const user={uid:'phone-owner',email:'phone@example.test',email_verified:true},body={action:'register',deviceId:'phone-device',platform:'android',token:'test-phone-token-longer-than-20'};
test('Phone registration is bound to verified token identity, never client-provided ownership',async()=>{
 await deviceAction({db,user,body:{...body,firebaseUid:'impersonate'}});
 const row=(await db.doc('notificationRegistrations/phone-device').get()).data();assert.equal(row.firebaseUid,user.uid);assert.equal(row.enabled,true);
 await assert.rejects(deviceAction({db,user:{...user,email_verified:false},body}),/verified/);
 await assert.rejects(deviceAction({db,user:{...user,cameraSession:true},body}),/verified/);
 await assert.rejects(deviceAction({db,user,body:{...body,deviceId:'../other'}}),/Invalid/);
});
test('The temporary phone testing API is no longer available',async()=>{
 await assert.rejects(deviceAction({db,user,body:{action:'test',deviceId:'phone-device'}}),/Invalid device registration/);
});
test('An account can disable its own phone registration but cannot disable another account’s device',async()=>{
 const body={action:'disable',deviceId:'phone-device'};
 assert.equal((await deviceAction({db,user:{...user,uid:'someone-else'},body})).disabled,false);
 assert.equal((await db.doc('notificationRegistrations/phone-device').get()).data().enabled,true);
 assert.equal((await deviceAction({db,user,body})).disabled,true);
 assert.equal((await db.doc('notificationRegistrations/phone-device').get()).data().enabled,false);
});
