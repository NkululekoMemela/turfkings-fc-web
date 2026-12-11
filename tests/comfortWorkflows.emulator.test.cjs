const test=require('node:test'),assert=require('node:assert/strict');
const functionsRequire=require('node:module').createRequire(require('node:path').resolve(__dirname,'../functions/package.json'));
const {initializeApp}=functionsRequire('firebase-admin/app'),{getFirestore,FieldValue}=functionsRequire('firebase-admin/firestore');
if(!process.env.FIRESTORE_EMULATOR_HOST)throw Error('Run these checks with Firebase emulators.');
initializeApp({projectId:'demo-fanm-social',storageBucket:'demo-fanm-social.appspot.com'});const db=getFirestore();
const {discussionAction,threadKey,notifyComment}=require('../functions/highlightDiscussion.cjs');
const {updateFieldProfile}=require('../functions/fieldProfileUpdate.cjs');
const fail=message=>{throw Error(message);};
test('An active Field manager can save a typed address and clear a stale map pin; a referee cannot edit the Field profile',async()=>{
 await db.doc('leagueVenues/location-edit').set({name:'Ground',ownerUid:'owner',banking:{accountHolder:'Existing owner'},location:{address:'Old address',city:'Cape Town',latitude:-34,longitude:18,googlePlaceId:'old-pin'}});
 await db.doc('leagueVenues/location-edit/staff/manager').set({status:'active',role:'field_manager'});
 const body={venueId:'location-edit',draft:{clubName:'Ground',city:'Cape Town',address:'Community ground, New Street',country:'South Africa'},logo:{unchanged:true},bankingDraft:{accountHolder:'Changed holder'}};
 const result=await updateFieldProfile({body,user:{uid:'manager'},db,admin:{firestore:{FieldValue}},fail});
 assert.equal(result.location.address,body.draft.address);assert.equal(result.location.latitude,null);assert.equal(result.location.googlePlaceId,'');assert.equal(result.location.verificationStatus,'self_reported');assert.equal(result.geo,null);assert.equal(result.banking.accountHolder,'Existing owner');
 await db.doc('leagueVenues/location-edit/staff/ref').set({status:'active',role:'referee'});
 await assert.rejects(updateFieldProfile({body,user:{uid:'ref'},db,admin:{firestore:{FieldValue}},fail}),/authorized/);
});
test('Member photos are kept with comments; spectators cannot post; collapsed previews return only the latest comment',async()=>{
 await db.doc('clubs/comments').set({ownerUid:'owner'});
 await db.doc('clubs/comments/members/member').set({uid:'member',status:'active',role:'player',playerId:'player-one',fullName:'Player One'});
 await db.doc('clubs/comments/publicPlayerPhotos/player-one').set({photoUrl:'https://example.test/player.jpg'});
 await db.doc('clubs/comments/members/spectator').set({uid:'spectator',status:'active',role:'spectator'});
 await db.doc('clubs/comments/video_highlights/game/raw/clip').set({status:'approved'});
 const context={kind:'club',ownerId:'comments',matchId:'game',clipId:'clip'},user={uid:'member',name:'Member'};
 await discussionAction({db,user,body:{...context,action:'post',requestId:'one',text:'What a goal!'},now:10000});
 await discussionAction({db,user,body:{...context,action:'post',requestId:'two',text:'Another great finish'},now:15000});
 const preview=await discussionAction({db,user,body:{...context,action:'preview'}});assert.equal(preview.clip,undefined);assert.equal(preview.comments.length,1);assert.equal(preview.comments[0].text,'Another great finish');assert.equal(preview.comments[0].photoUrl,'https://example.test/player.jpg');assert.equal(preview.next,null);
 await assert.rejects(discussionAction({db,user:{uid:'spectator'},body:{...context,action:'post',requestId:'forged',text:'No'},now:20000}),/Spectator/);
});
test('New comments notify eligible group members who have not joined the thread, using the video still and respecting mute',async()=>{
 const context={kind:'club',ownerId:'notify',matchId:'game',clipId:'clip'},key=threadKey(context);
 await db.doc('clubs/notify').set({ownerUid:'owner'});
 for(const [uid,role]of [['writer','player'],['other','player'],['spectator','spectator']]){
  await db.doc(`clubs/notify/members/${uid}`).set({uid,status:'active',role});
  await db.doc(`notificationRegistrations/${uid}`).set({firebaseUid:uid,enabled:true,token:uid+'-token'});
 }
 await db.doc('clubs/notify/video_highlights/game/raw/clip').set({status:'approved',thumbnailUrl:'https://example.test/frame.jpg'});
 await db.doc(`highlightThreads/${key}`).set(context);await db.doc(`highlightThreads/${key}/comments/one`).set({uid:'writer',name:'Writer',text:'Great game'});
 const calls=[],options={db,threadId:key,commentId:'one',auth:{getUser:async uid=>({uid,emailVerified:true})},send:async body=>calls.push(body)};
 await notifyComment(options);assert.equal(calls.length,1);assert.equal(calls[0].tokenRecords[0].uid,'other');assert.equal(calls[0].imageUrl,'https://example.test/frame.jpg');
 await db.doc(`highlightThreads/${key}/preferences/other`).set({muted:true});await notifyComment(options);assert.equal(calls.length,1);
});
test('Field comment audiences include active linked Clubs and staff, and exclude spectators and inactive links',async()=>{
 const {commentAudience}=require('../functions/highlightCommentAudience.cjs');
 await db.doc('leagueVenues/audience').set({ownerUid:'field-owner'});
 await db.doc('leagueVenues/audience/staff/referee').set({status:'active',role:'referee'});
 await db.doc('leagueVenues/audience/staff/viewer').set({status:'active',role:'spectator'});
 await db.doc('clubs/linked').set({ownerUid:'club-owner'});
 await db.doc('clubs/linked/members/player').set({uid:'player',status:'active',role:'player'});
 await db.doc('clubs/linked/members/spectator').set({uid:'spectator',status:'active',role:'spectator'});
 await db.doc('clubFieldMemberships/linked').set({venueId:'audience',status:'active'});
 await db.doc('clubs/not-linked').set({ownerUid:'outsider'});await db.doc('clubFieldMemberships/not-linked').set({venueId:'audience',status:'inactive'});
 assert.deepEqual((await commentAudience(db,{kind:'field',ownerId:'audience'},{})).sort(),['field-owner','referee','club-owner','player'].sort());
});
test('Club setup can finish pending independent Field confirmation without self-approval or payment activation',async()=>{
 const {operate}=require('../functions/clubAuthority.cjs'),captain={uid:'setup-captain',email:'captain@example.test',email_verified:true};
 await db.doc('leagueVenues/setup-ground').set({ownerUid:captain.uid,name:'Existing Field',managementPhone:'+27211234567'});
 const call=body=>operate({db,user:captain,body,resolvePhoto:async()=> 'https://example.test/captain.jpg',now:Date.now()});
 await call({action:'request',clubId:'setup-club',clubName:'Established FC',representativeName:'Captain',representativePhotoPath:'clubAuthorityPhotos/setup-captain/photo.jpg',method:'field',venueId:'setup-ground',declaration:true});
 const status=await call({action:'status',clubId:'setup-club',clubName:'Established FC'});assert.equal(status.setupAllowed,true);assert.equal(status.approved,false);
 const {initializeTestEnvironment,assertFails,assertSucceeds}=require('@firebase/rules-unit-testing'),{doc,setDoc}=require('firebase/firestore'),fs=require('node:fs'),path=require('node:path');
 const rules=fs.readFileSync(process.env.FANM_SOCIAL_RULES||path.join(__dirname,'../firestore.rules'),'utf8');
 const environment=await initializeTestEnvironment({projectId:'demo-fanm-social',firestore:{host:process.env.FIRESTORE_EMULATOR_HOST.split(':')[0],port:Number(process.env.FIRESTORE_EMULATOR_HOST.split(':')[1]),rules}});
 try{
  const client=environment.authenticatedContext(captain.uid,{email:captain.email,email_verified:true}).firestore();
  await assertSucceeds(setDoc(doc(client,'clubs','setup-club'),{name:'Established FC',ownerUid:captain.uid,createdByUid:captain.uid,adminUids:[captain.uid],clubType:'community'}));
  await assertFails(setDoc(doc(client,'clubMerchantConnections','setup-club'),{status:'active',paymentsEnabled:true}));
  const request=(await db.doc('clubAuthorityRequests/setup-captain__setup-club').get()).data();
  await assert.rejects(call({action:'decide',requestId:'setup-captain__setup-club',revision:request.revision,approve:true,note:'I know this captain and Club',knowsRepresentative:true,regularClub:true,authorisedContact:true}),/cannot verify/);
 }finally{await environment.cleanup();}
});
