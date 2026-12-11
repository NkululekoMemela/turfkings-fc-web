const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),{execFileSync}=require('node:child_process');
const functionsRequire=require('node:module').createRequire(require('node:path').resolve(__dirname,'../functions/package.json'));
const {initializeApp}=functionsRequire('firebase-admin/app'),{getFirestore}=functionsRequire('firebase-admin/firestore'),{getStorage}=functionsRequire('firebase-admin/storage');
if(!process.env.FIRESTORE_EMULATOR_HOST||!process.env.STORAGE_EMULATOR_HOST)throw Error('Use Firebase emulators for these tests.');
const projectId='demo-fanm-social';
test.before(async()=>{const response=await fetch(`http://${process.env.FIRESTORE_EMULATOR_HOST}/emulator/v1/projects/${projectId}/databases/(default)/documents`,{method:'DELETE'});assert.equal(response.ok,true);});initializeApp({projectId,storageBucket:projectId+'.appspot.com'});const db=getFirestore(),bucket=getStorage().bucket();
const {discussionAction,threadKey}=require('../functions/highlightDiscussion.cjs');
const {closeWeek,removeClip}=require('../functions/highlightPermanentDeletion.cjs');
const user={uid:'player',name:'Player One',email:'p@example.test',email_verified:true};
const c={kind:'club',ownerId:'social',matchId:'match',clipId:'goal'};
async function seed(){await db.doc('clubs/social').set({ownerUid:'captain'});await db.doc('clubs/social/members/player').set({uid:'player',email:user.email,status:'active',role:'player'});await db.doc('clubs/social/video_highlights/match/raw/goal').set({status:'approved',playerName:'Player One',createdAtISO:'2026-12-01T12:00:00Z',type:'goal'});}
test('Comment identity survives graduation; unrelated users cannot read or delete it',async()=>{
 await seed();const posted=await discussionAction({db,user,body:{...c,action:'post',text:'Great finish!',requestId:'same-send'},now:10000});
 await discussionAction({db,user,body:{...c,action:'post',text:'Great finish!',requestId:'same-send'},now:10001});
 let listed=await discussionAction({db,user,body:{...c,action:'list'}});assert.equal(listed.comments.length,1);
 await assert.rejects(discussionAction({db,user:{uid:'outsider'},body:{...c,action:'list'}}),/Join/);
 await db.doc('clubs/social/video_highlights/match/archived/goal').set({status:'archived',weeklyWinner:true});await db.doc('clubs/social/video_highlights/match/raw/goal').delete();
 listed=await discussionAction({db,user,body:{...c,action:'list'}});assert.equal(listed.comments[0].id,posted.id);
 await discussionAction({db,user,body:{...c,action:'mute',muted:true}});assert.equal((await discussionAction({db,user,body:{...c,action:'list'}})).muted,true);
 await db.doc('clubs/social/video_highlights/match/deletions/goal').set({reason:'expired'});
 await assert.rejects(discussionAction({db,user,body:{...c,action:'post',text:'too late',requestId:'after-delete'},now:20000}),/no longer available/);
});
test('Weekly closure removes losers on already closed weeks, keeps winners and explicit memories, removes discussion',async()=>{
 const match=db.doc('clubs/social/video_highlights/cleanup');await match.set({weeklyVotingClosed:true});
 for(const [id,extra]of [['loser',{}],['winner',{}],['memory',{isThrowback:true}]])await match.collection('raw').doc(id).set({status:'approved',createdAtISO:'2026-11-01T12:00:00Z',...extra});
 await match.collection('archived').doc('winner').set({status:'archived',weeklyWinner:true});
 const context={kind:'club',ownerId:'social',matchId:'cleanup'},key=threadKey({...context,clipId:'loser'});await db.doc(`highlightThreads/${key}/comments/one`).set({text:'Banter'});
 await closeWeek(db,match,context,Date.parse('2026-12-11T12:00:00Z'));
 assert.equal((await match.collection('raw').doc('loser').get()).exists,false);assert.equal((await match.collection('raw').doc('winner').get()).exists,true);assert.equal((await match.collection('raw').doc('memory').get()).exists,true);assert.equal((await db.doc(`highlightThreads/${key}/comments/one`).get()).exists,false);
 await closeWeek(db,match,context);assert.equal((await match.collection('deletions').doc('loser').get()).exists,true);
});
test('Fast-start conversion generates playable media and poster; deletion removes original, derivatives and discussion',async()=>{
 const ffmpeg=process.env.FANM_TEST_FFMPEG||functionsRequire('ffmpeg-static');
 const input=require('node:path').join(require('node:os').tmpdir(),'fanm-social-test-'+process.pid+'.mp4');execFileSync(ffmpeg,['-hide_banner','-loglevel','error','-f','lavfi','-i','color=c=green:s=1280x720:d=1','-c:v','libx264','-threads','1','-y',input]);
 // Production uses the pinned ffmpeg-static binary. This executor exercises identical arguments using its installed ffmpeg.
 const binary=functionsRequire.resolve('ffmpeg-static');require.cache[binary]={id:binary,filename:binary,loaded:true,exports:ffmpeg};
 const match=db.doc('clubs/social/video_highlights/media'),ref=match.collection('raw').doc('clip'),path='clubs/social/video_highlights/media/raw/upload/clip.mp4';
 await bucket.upload(input,{destination:path});await ref.set({status:'approved',storagePath:path});
 await require('../functions/highlightMedia.cjs').optimize(ref);const data=(await ref.get()).data();assert.match(data.playbackUrl,/stream.mp4/);assert.match(data.thumbnailUrl,/poster.jpg/);assert.ok(data.playbackBytes>0);
 const [stream]=await bucket.file(data.playbackStoragePath).download();assert.ok(stream.indexOf(Buffer.from('moov'))<stream.indexOf(Buffer.from('mdat')));
 const context={kind:'club',ownerId:'social',matchId:'media'};await removeClip(db,match,'clip',context);
 for(const file of [path,data.playbackStoragePath,data.posterStoragePath])assert.equal((await bucket.file(file).exists())[0],false);
 assert.equal((await ref.get()).exists,false);await fs.unlink(input);
});
test('Private discussions, rate limits and processing jobs cannot be read or forged through either client rules baseline',async()=>{
 const {initializeTestEnvironment,assertFails}=require('@firebase/rules-unit-testing');const {doc,getDoc,setDoc}=require('firebase/firestore');
 const rules=await fs.readFile(process.env.FANM_SOCIAL_RULES||require('node:path').join(__dirname,'../firestore.rules'),'utf8');
 const environment=await initializeTestEnvironment({projectId,firestore:{host:process.env.FIRESTORE_EMULATOR_HOST.split(':')[0],port:Number(process.env.FIRESTORE_EMULATOR_HOST.split(':')[1]),rules}});
 try{const client=environment.authenticatedContext('player',{email:'p@example.test',email_verified:true}).firestore();for(const root of ['highlightThreads','highlightDiscussionLimits','highlightMediaJobs']){await assertFails(setDoc(doc(client,root,'forged'),{uid:'player',text:'forged'}));await assertFails(getDoc(doc(client,root,'forged')));}}finally{await environment.cleanup();}
});
test('Fresh weekly curation preserves two winning goals and deletes remaining goals without splitting their threads',async()=>{
 const match=db.doc('clubs/social/video_highlights/fresh');await match.set({});
 for(let i=0;i<5;i++)await match.collection('raw').doc('goal'+i).set({clipId:'goal'+i,type:'goal',status:'approved',playerName:'P'+i,createdAtISO:'2026-11-01T12:00:00Z'});
 for(let i=0;i<5;i++)await match.collection('likes').doc('like'+i).set({clipId:'goal'+i,userId:'liker'+i});
 await closeWeek(db,match,{kind:'club',ownerId:'social',matchId:'fresh'});
 assert.equal((await match.collection('archived').get()).size,2);assert.equal((await match.collection('raw').get()).size,2);assert.equal((await match.collection('deletions').get()).size,3);
});
test('Banter push goes to an eligible uploader with the video frame and respects thread mute',async()=>{
 const {notifyComment}=require('../functions/highlightDiscussion.cjs');
 await db.doc('clubs/social/members/uploader').set({uid:'uploader',status:'active',role:'player'});
 await db.doc('notificationRegistrations/device').set({firebaseUid:'uploader',enabled:true,token:'test-token'});
 const context={kind:'club',ownerId:'social',matchId:'push',clipId:'clip'},key=threadKey(context),match=db.doc('clubs/social/video_highlights/push');
 await match.collection('raw').doc('clip').set({status:'approved',createdByUid:'uploader',thumbnailUrl:'https://example.test/frame.jpg'});
 await db.doc(`highlightThreads/${key}`).set(context);await db.doc(`highlightThreads/${key}/comments/reply`).set({uid:'player',name:'Player One',text:'What a goal!'});
 const calls=[],params={db,threadId:key,commentId:'reply',send:async payload=>calls.push(payload),auth:{getUser:async uid=>({uid,emailVerified:true})}};
 await notifyComment(params);assert.equal(calls.length,1);assert.equal(calls[0].imageUrl,'https://example.test/frame.jpg');assert.equal(calls[0].data.contentImageUrl,calls[0].imageUrl);assert.equal(calls[0].data.matchId,'push');assert.equal(calls[0].tokenRecords[0].uid,'uploader');
 await db.doc(`highlightThreads/${key}/preferences/uploader`).set({muted:true});await notifyComment(params);assert.equal(calls.length,1);
});
test('Post-match landing reads the real saved state envelope, requires playable approved footage, and yields to an active match',async()=>{
 const {recentNight}=require('../functions/recentHighlightNight.cjs'),state=db.doc('clubs/social/state/main'),match=db.doc('clubs/social/video_highlights/night');
 const season={seasonId:'season',matchType:'FRIENDLY',liveMatchDraft:{status:'completed',videoHighlightsMatchId:'night',completedAtISO:new Date(Date.now()-3600000).toISOString()}};
 await state.set({state:{activeSeasonId:'season',seasons:[season]}});
 assert.equal((await recentNight(db,user,{kind:'club',ownerId:'social'})).night,null);
 await match.collection('raw').doc('clip').set({status:'approved',mediaUrl:'https://example.test/night.mp4'});
 assert.equal((await recentNight(db,user,{kind:'club',ownerId:'social'})).night.matchId,'night');
 await state.set({state:{activeSeasonId:'season',seasons:[{...season,liveMatchDraft:{status:'paused',startedAtISO:new Date().toISOString()},results:[season.liveMatchDraft]}]}});
 assert.equal((await recentNight(db,user,{kind:'club',ownerId:'social'})).night,null);
});
