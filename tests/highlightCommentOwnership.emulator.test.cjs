const test=require('node:test'),assert=require('node:assert/strict');
const req=require('node:module').createRequire(require('node:path').resolve(__dirname,'../functions/package.json'));
const {initializeApp}=req('firebase-admin/app'),{getFirestore}=req('firebase-admin/firestore');
if(!process.env.FIRESTORE_EMULATOR_HOST)throw Error('Use the Firestore emulator.');initializeApp({projectId:'demo-fanm-social'});const db=getFirestore();
const {discussionAction,threadKey}=require('../functions/highlightDiscussion.cjs');
const c={kind:'club',ownerId:'ownership-club',matchId:'match',clipId:'clip'},author={uid:'author',email:'author@example.test',email_verified:true},admin={uid:'admin',email:'admin@example.test',email_verified:true};let id;
test.before(async()=>{
 await db.doc('clubs/'+c.ownerId).set({name:'Home Club',ownerUid:admin.uid});
 await db.doc(`clubs/${c.ownerId}/members/author`).set({uid:author.uid,email:author.email,role:'player',status:'active',playerId:'p1',fullName:'Nkululeko'});
 await db.doc(`clubs/${c.ownerId}/members/zizou`).set({uid:'zizou',email:'private@example.test',role:'player',status:'active',playerId:'p2',fullName:'Zizou'});
 await db.doc(`clubs/${c.ownerId}/video_highlights/match/raw/clip`).set({status:'approved'});
 id=(await discussionAction({db,user:author,body:{...c,action:'post',text:'Great goal',requestId:'first'},now:10000})).id;
});
test('Only the author receives editing/deletion controls, including when another viewer is administrator',async()=>{
 const mine=await discussionAction({db,user:author,body:{...c,action:'list'}}),others=await discussionAction({db,user:admin,body:{...c,action:'list'}});
 assert(mine.comments[0].canDelete&&mine.comments[0].canEdit);assert.equal(others.comments[0].canDelete,false);assert.equal(others.comments[0].canEdit,false);
 await assert.rejects(discussionAction({db,user:admin,body:{...c,action:'delete',commentId:id}}),/Only the author/);
 await assert.rejects(discussionAction({db,user:admin,body:{...c,action:'edit',commentId:id,text:'Changed'}}),/Only the author/);
});
test('An author can edit and mention a player without changing authorship or exposing contact details',async()=>{
 const suggestions=await discussionAction({db,user:author,body:{...c,action:'mentionCandidates',query:'Ziz'}});
 assert.equal(suggestions.players[0].name,'Zizou');assert.equal(suggestions.players[0].email,undefined);assert.equal(suggestions.players[0].uid,undefined);
 await discussionAction({db,user:author,body:{...c,action:'edit',commentId:id,text:'Great goal @Zizou',mentions:[{clubId:c.ownerId,memberId:'zizou'}]},now:20000});
 const saved=(await db.doc(`highlightThreads/${threadKey(c)}/comments/${id}`).get()).data();assert.equal(saved.uid,author.uid);assert.equal(saved.createdAtMs,10000);assert.equal(saved.editedAtMs,20000);assert.equal(saved.mentions[0].uid,'zizou');
 await assert.rejects(discussionAction({db,user:author,body:{...c,action:'edit',commentId:id,text:'@Stranger',mentions:[{clubId:'another-club',memberId:'stranger'}]}}),/Choose a player/);
 await discussionAction({db,user:author,body:{...c,action:'delete',commentId:id}});assert.equal((await db.doc(`highlightThreads/${threadKey(c)}/comments/${id}`).get()).exists,false);
});
