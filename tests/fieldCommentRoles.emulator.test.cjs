const test=require('node:test'),assert=require('node:assert/strict');
const functionsRequire=require('node:module').createRequire(require('node:path').resolve(__dirname,'../functions/package.json'));
const {initializeApp}=functionsRequire('firebase-admin/app'),{getFirestore}=functionsRequire('firebase-admin/firestore');
if(!process.env.FIRESTORE_EMULATOR_HOST)throw Error('Use the Firestore emulator.');
initializeApp({projectId:'demo-fanm-social'});const db=getFirestore();
const {notifyComment,threadKey}=require('../functions/highlightDiscussion.cjs');
const {crossRoleCommentRecipient}=require('../functions/highlightCommentAudience.cjs');
const auth={getUser:async uid=>({uid,emailVerified:true,email:uid+'@example.test'})};
async function seed(suffix){
 const context={kind:'field',ownerId:'dual-field-'+suffix,matchId:'match',clipId:'goal'},club='dual-club-'+suffix;
 await db.doc('leagueVenues/'+context.ownerId).set({ownerUid:'dual'});
 await db.doc('clubs/'+club).set({ownerUid:'club-owner'});
 await db.doc('clubFieldMemberships/'+club).set({venueId:context.ownerId,status:'active'});
 for(const uid of ['dual','teammate']){
  await db.doc(`clubs/${club}/members/${uid}`).set({uid,status:'active',role:'player'});
  await db.doc(`notificationRegistrations/dual-test-${uid}`).set({firebaseUid:uid,enabled:true,token:uid+'-phone'});
 }
 const clip={status:'approved',teamAId:club,teamBId:'opponents',thumbnailUrl:'https://example.test/video-frame.jpg'};
 await db.doc(`leagueVenues/${context.ownerId}/video_highlights/match/raw/goal`).set(clip);
 const key=threadKey(context);await db.doc('highlightThreads/'+key).set(context);await db.doc(`highlightThreads/${key}/comments/comment`).set({uid:'dual',name:'Field Admin',text:'Great finish'});
 return {context,club,key,clip};
}
test('Field admin receives a comment through their participating Club-player role, once per recipient, with the video thumbnail',async()=>{
 const {key}=await seed('notify'),calls=[];
 await notifyComment({db,threadId:key,commentId:'comment',auth,send:async payload=>calls.push(payload)});
 const own=calls.filter(call=>call.tokenRecords.some(record=>record.uid==='dual'));
 assert.equal(own.length,1);assert.equal(own[0].imageUrl,'https://example.test/video-frame.jpg');
 assert.equal(calls.filter(call=>call.tokenRecords.some(record=>record.uid==='teammate')).length,1);
 await db.doc(`highlightThreads/${key}/preferences/dual`).set({muted:true});calls.length=0;
 await notifyComment({db,threadId:key,commentId:'comment',auth,send:async payload=>calls.push(payload)});
 assert.equal(calls.some(call=>call.tokenRecords.some(record=>record.uid==='dual')),false);
});
test('The cross-role exception requires Field administration, an active participating Club link and an active player membership',async()=>{
 const {context,club,clip}=await seed('guards');
 assert.equal(await crossRoleCommentRecipient(db,context,'dual',clip,auth),true);
 assert.equal(await crossRoleCommentRecipient(db,context,'teammate',clip,auth),false);
 assert.equal(await crossRoleCommentRecipient(db,{...context,kind:'club'},'dual',clip,auth),false);
 assert.equal(await crossRoleCommentRecipient(db,context,'dual',{...clip,teamAId:'unrelated'},auth),false);
 await db.doc(`clubs/${club}/members/dual`).update({role:'spectator'});
 assert.equal(await crossRoleCommentRecipient(db,context,'dual',clip,auth),false);
 await db.doc(`clubs/${club}/members/dual`).update({role:'player'});await db.doc('clubFieldMemberships/'+club).update({status:'inactive'});
 assert.equal(await crossRoleCommentRecipient(db,context,'dual',clip,auth),false);
});
