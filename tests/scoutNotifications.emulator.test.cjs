const test=require('node:test'),assert=require('node:assert/strict');
const req=require('node:module').createRequire(require('node:path').resolve(__dirname,'../functions/package.json'));
const {initializeApp}=req('firebase-admin/app'),{getFirestore}=req('firebase-admin/firestore');
if(!process.env.FIRESTORE_EMULATOR_HOST)throw Error('Use the Firestore emulator.');
initializeApp({projectId:'demo-fanm-social'});const db=getFirestore();
test('DEV comment self-test sends a real notification to the author; normal mode still excludes the author',async()=>{
 const {notifyComment,threadKey}=require('../functions/highlightDiscussion.cjs');
 const context={kind:'club',ownerId:'self-test-club',matchId:'self-test-match',clipId:'goal'},id=threadKey(context),uid='self-test-player';
 await db.doc('clubs/'+context.ownerId).set({name:'Self test Club'});
 await db.doc(`clubs/${context.ownerId}/members/${uid}`).set({uid,status:'active',role:'player'});
 await db.doc(`clubs/${context.ownerId}/video_highlights/${context.matchId}/raw/goal`).set({status:'approved',mediaUrl:'https://example.test/goal.mp4'});
 await db.doc(`highlightThreads/${id}`).set(context);
 await db.doc(`highlightThreads/${id}/comments/comment`).set({uid,name:'Nkululeko',text:'Testing my notification'});
 await db.doc(`notificationRegistrations/${uid}`).set({enabled:true,firebaseUid:uid,token:'self-test-token',rendererVersion:'2',platform:'android'});
 const calls=[],options={db,threadId:id,commentId:'comment',send:async payload=>calls.push(payload),auth:{getUser:async uid=>({uid,emailVerified:true})}};
 await notifyComment({...options,includeSender:false});assert.equal(calls.length,0);
 await notifyComment({...options,includeSender:true});assert.equal(calls.length,1);
 assert.equal(calls[0].tokenRecords[0].uid,uid);assert.equal(calls[0].data.selfTest,'true');assert.equal(calls[0].data.type,'highlight_comment');assert.match(calls[0].title,/Nkululeko/);
});
