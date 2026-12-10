const test=require('node:test'),assert=require('node:assert/strict');
const {createRequire}=require('node:module');
const req=createRequire(require('node:path').resolve(__dirname,'../functions/package.json'));
const {operate}=require('../functions/clubAuthority.cjs');
const enabled=!!process.env.FIRESTORE_EMULATOR_HOST;
let db;
const user=uid=>({uid,email:`${uid}@example.test`,email_verified:true});
const applicant=user('applicant'),manager=user('manager'),platform={...user('platform'),fanmPlatformAdmin:true};
const prefix=`authority-${Date.now()}`,clubId=prefix,venueId=prefix;
const application={action:'request',clubId,clubName:'Established FC',representativeName:'Sam Organiser',method:'field',venueId,firstPlayed:'2026-11-01',lastPlayed:'2026-11-25',notes:'We play at the venue every Wednesday evening.',bookingName:'Sam Organiser',usualSlot:'Wednesdays 17:30',declaration:true,representativePhotoPath:'clubAuthorityPhotos/applicant/portrait.jpg'};
const decide={action:'decide',requestId:`applicant__${clubId}`,approve:true,revision:1,note:'I recognise Sam as the organiser of our regular Wednesday club.',knowsRepresentative:true,regularClub:true,authorisedContact:true};
const call=(who,body)=>operate({db,user:who,body,resolvePhoto:async(path)=>{if(!path)throw Error('Upload a clear profile photo');return 'https://example.test/portrait.jpg';},now:Date.parse('2026-12-09T10:00:00Z')});

test('Club authority workflow with real Firestore transactions',{skip:!enabled},async t=>{
 const {initializeApp,getApps}=req('firebase-admin/app');const {getFirestore}=req('firebase-admin/firestore');
 const app=getApps().find(app=>app.name==='club-authority-test')||initializeApp({projectId:'demo-club-authority'},'club-authority-test');db=getFirestore(app);
 await db.doc(`leagueVenues/${venueId}`).set({name:'Recognised Field',ownerUid:'manager',managementPhone:'+27211234567',status:'active'});
 t.beforeEach(async()=>{await db.doc('clubAuthorityLimits/applicant_2026-12-09').delete();});
 await t.test('new or self-appointed Fields cannot endorse Clubs',async()=>{
  await db.doc(`leagueVenues/${prefix}-untrusted-field`).set({name:'Unapproved Ground',ownerUid:'manager',managementPhone:'+27211234567'});const pending={...application,clubId:prefix+'-untrusted',venueId:prefix+'-untrusted-field'};await call(applicant,pending);const status=await call(applicant,{action:'status',clubId:pending.clubId,clubName:pending.clubName});assert.equal(status.approved,false);assert.equal(status.setupAllowed,true);
  await assert.rejects(call(manager,{action:'trustField',venueId,approve:true,independentCheck:true,note:'An applicant cannot confer trust on their own Field.'}),/review access/);
  await call(platform,{action:'trustField',venueId,approve:true,independentCheck:true,note:'Contacted the known operator using independently sourced municipal venue records.'});
 });
 await t.test('brand-new Clubs, future dates and unauthenticated callers are rejected',async()=>{
  await assert.rejects(call(applicant,{...application,representativePhotoPath:null}),/profile photo/);
  await assert.rejects(call(applicant,{...application,lastPlayed:application.firstPlayed}),/two actual/);
  await assert.rejects(call(applicant,{...application,lastPlayed:'2027-01-01'}),/two actual/);
  await assert.rejects(call(applicant,{...application,firstPlayed:'2026-02-31'}),/two actual/);
  await assert.rejects(call({...applicant,email_verified:false},application),/verified account/);
  await assert.rejects(call({...applicant,cameraSession:true},application),/verified account/);
 });
 await t.test('request is durable and duplicate submit is idempotent',async()=>{
  await call(applicant,application);await call(applicant,application);
  const inbox=await call(manager,{action:'inbox',venueId});assert.equal(inbox.requests.length,1);assert.equal(inbox.requests[0].revision,1);assert.equal(inbox.requests[0].representativePhotoUrl,'https://example.test/portrait.jpg');
  const status=await call(applicant,{action:'status',clubId,clubName:application.clubName});assert.equal(status.approved,false);assert.equal(status.setupAllowed,true);
 });
 await t.test('self approval, another user, referees and stale or incomplete decisions cannot approve',async()=>{
  await assert.rejects(call(applicant,decide),/cannot verify/);
  await assert.rejects(call(user('stranger'),decide),/not an independent/);
  await db.doc(`leagueVenues/${venueId}/staff/referee`).set({status:'active',role:'referee'});
  await assert.rejects(call(user('referee'),decide),/not an independent/);
  await assert.rejects(call(manager,{...decide,revision:2}),/expired or changed/);
  await assert.rejects(call(manager,{...decide,regularClub:false}),/all three/);
 });
 await t.test('approval and inbox removal are atomic; financial approval is not invented',async()=>{
  await call(manager,decide);await call(manager,decide);
  const status=await call(applicant,{action:'status',clubId,clubName:application.clubName});assert.equal(status.approved,true);
  assert.equal((await call(manager,{action:'inbox',venueId})).requests.length,0);
  assert.equal((await db.doc(`clubMerchantConnections/${clubId}`).get()).exists,false);
  assert.equal((await call(applicant,{action:'status',clubId,clubName:'Renamed FC'})).approved,false);
 });
 await t.test('office deferral never approves; clarification can be supplied without a 24-hour wait',async()=>{
  const details={...application,clubId:prefix+'-details'};await call(applicant,details);
  const review={...decide,requestId:`applicant__${details.clubId}`};
  await assert.rejects(call(manager,{...review,defer:true,remindAtISO:'2026-12-08T12:00:00Z'}),/Choose a reminder/);
  await call(manager,{...review,defer:true,remindAtISO:'2026-12-09T12:00:00Z'});
  const {deliverDue}=require('../functions/clubAuthorityReminders.cjs'),sent=[];
  const worker={db,runtime:{registeredTokens:async()=>[{uid:'manager',token:'test-token'}]},sendBatch:async message=>{sent.push(message);return {successCount:1};}};
  assert.equal((await deliverDue({...worker,now:Date.parse('2026-12-09T11:00:00Z')})).delivered,0);
  const concurrent=await Promise.all([deliverDue({...worker,now:Date.parse('2026-12-09T12:01:00Z')}),deliverDue({...worker,now:Date.parse('2026-12-09T12:01:00Z')})]);assert.equal(concurrent.reduce((sum,result)=>sum+result.delivered,0),1);assert.equal(sent.length,1);
  assert.equal(sent[0].data.type,'field_club_verification');assert.match(sent[0].data.eventId,/:reminder:/);
  assert.equal((await deliverDue({...worker,now:Date.parse('2026-12-09T12:02:00Z')})).delivered,0);
  assert.equal((await call(applicant,{action:'status',clubId:details.clubId,clubName:details.clubName})).approved,false);
  await call(manager,{...review,approve:false,needInfo:true,note:'Please provide the treasurer name used in our office book.'});
  await assert.rejects(call(applicant,details),/Update the requested/);
  await call(applicant,{...details,bookingName:'Pat Treasurer'});
  await call(manager,{...review,revision:2});assert.equal((await call(applicant,{action:'status',clubId:details.clubId,clubName:details.clubName})).approved,true);
 });
 await t.test('phone follow-up is optional and only FANM can record it against the approved Field number',async()=>{
  const callback={...application,clubId:prefix+'-callback'};await call(applicant,callback);
  await call(applicant,{action:'requestCall',clubId:callback.clubId});
  const review={...decide,requestId:`applicant__${callback.clubId}`};
  await assert.rejects(call(platform,review),/not an independent/);
  await call(platform,{...review,phoneCheck:true,independentCheck:true,contactPerson:'Field manager',note:'Called the independently checked Field office number; its manager confirmed Sam and the regular club.'});
  const row=(await db.doc(`clubAuthorityRequests/${review.requestId}`).get()).data();assert.equal(row.decisionMethod,'phone_callback');assert.equal(row.calledNumber,'+27211234567');
 });
 await t.test('Field ownership changes invalidate its authority grants',async()=>{
  await db.doc(`leagueVenues/${venueId}`).update({ownerUid:'new-manager'});
  assert.equal((await call(applicant,{action:'status',clubId,clubName:application.clubName})).approved,false);
 });
 await t.test('community grounds can qualify through an independently checked non-commercial route',async()=>{
  const local={...application,clubId:prefix+'-community',method:'community',contactName:'Local Sports Officer',organisation:'District Sports Association',contactRole:'League coordinator',contact:'official@example.test'};
  await call(applicant,local);const review={...decide,requestId:`applicant__${local.clubId}`};
  await assert.rejects(call(user('manager'),review),/FANM review/);
  await assert.rejects(call(platform,review),/independent contact/);
  await call(platform,{...review,independentCheck:true,note:'Called the district office using its published number; the officer confirmed this club and organiser.'});
  assert.equal((await call(applicant,{action:'status',clubId:local.clubId,clubName:local.clubName})).approved,true);
 });
 await t.test('another applicant cannot claim an existing Club profile',async()=>{
  const taken=prefix+'-taken';await db.doc(`clubs/${taken}`).set({name:'Established FC',ownerUid:'real-owner'});
  await assert.rejects(call(applicant,{...application,clubId:taken,method:'community',contactName:'Official',organisation:'Association',contactRole:'Coordinator',contact:'official@example.test'}),/different application/);
 });
});
