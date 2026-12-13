const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {initializeTestEnvironment,assertSucceeds,assertFails}=require('@firebase/rules-unit-testing');
const {doc,getDoc,setDoc}=require('firebase/firestore');
const functionsRequire=require('node:module').createRequire(path.resolve(__dirname,'../functions/package.json'));
const {initializeApp}=functionsRequire('firebase-admin/app'),{getFirestore}=functionsRequire('firebase-admin/firestore');
initializeApp({projectId:'demo-fanm-social'});const db=getFirestore();
const {recentNight}=require('../functions/recentHighlightNight.cjs');
test('A completed Club match with an approved video opens highlights; live and expired matches do not',async()=>{
 const club='recent-check';await db.doc('clubs/'+club).set({ownerUid:'owner'});
 const group=db.doc('clubs/'+club),context={kind:'club',ownerId:club};
 const season={seasonId:'season',matchType:'LEAGUE',results:[{matchType:'LEAGUE',completedAtISO:new Date().toISOString(),videoHighlightsMatchId:'recorded'}]};
 await group.collection('state').doc('main').set({state:{activeSeasonId:'season',seasons:[season]}});
 await group.collection('video_highlights').doc('recorded').collection('raw').doc('clip').set({status:'approved',mediaUrl:'https://example.test/video.mp4'});
 assert.equal((await recentNight(db,{uid:'owner'},context)).night.matchId,'recorded');
 season.liveMatchDraft={status:'running',startedAtISO:new Date().toISOString()};
 await group.collection('state').doc('main').set({state:{activeSeasonId:'season',seasons:[season]}});
 assert.equal((await recentNight(db,{uid:'owner'},context)).night,null);
 delete season.liveMatchDraft;season.results[0].completedAtISO=new Date(Date.now()-25*3600000).toISOString();
 await group.collection('state').doc('main').set({state:{activeSeasonId:'season',seasons:[season]}});
 assert.equal((await recentNight(db,{uid:'owner'},context)).night,null);
});
test('Anonymous spectators and players read the exact published news and polls; anonymous writes remain denied',async()=>{
 const rules=fs.readFileSync(process.env.FANM_SOCIAL_RULES||path.resolve(__dirname,'../firestore.rules'),'utf8');
 const env=await initializeTestEnvironment({projectId:'demo-fanm-social',firestore:{rules}});
 try{
  await env.withSecurityRulesDisabled(async context=>{for(const collection of ['newsStories','newsPolls'])await setDoc(doc(context.firestore(),collection,'shared'),{clubId:'club',title:'Published by captain',question:'Next match?',options:['Yes','No']});});
  for(const client of [env.unauthenticatedContext(),env.authenticatedContext('player',{email_verified:true})])for(const collection of ['newsStories','newsPolls']){
   const snap=await assertSucceeds(getDoc(doc(client.firestore(),collection,'shared')));assert.equal(snap.data().title,'Published by captain');
  }
  for(const collection of ['newsStories','newsPolls'])await assertFails(setDoc(doc(env.unauthenticatedContext().firestore(),collection,'fake'),{title:'Spoofed'}));
 }finally{await env.cleanup();}
});
