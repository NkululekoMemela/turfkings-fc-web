const test=require('node:test'),assert=require('node:assert/strict');
const req=require('node:module').createRequire(require('node:path').resolve(__dirname,'../functions/package.json'));
const {initializeApp}=req('firebase-admin/app'),{getFirestore}=req('firebase-admin/firestore');
if(!process.env.FIRESTORE_EMULATOR_HOST)throw Error('Use the Firestore emulator.');initializeApp({projectId:'demo-fanm-social'});const db=getFirestore();
const {clubEntry,clubLogo}=require('../functions/clubNavigation.cjs');
const id='ZeeLadiesA1',user={uid:'invited-player',email:'p@example.test',email_verified:true};
test('Invitation destination uses the actual case-sensitive Club, its settings, own membership and six existing bookings',async()=>{
 await db.doc('clubs/'+id).set({name:'Zee Ladies FC',branding:{uploadedLogoUrl:'https://example.test/zee.png'},weeklyPlayTime:'Monday 17:00',ownerUid:'another-owner',bookingSettings:{maxPlayers:10},paymentSettings:{collectionMethod:'external'}});
 await db.doc(`clubs/${id}/members/own-member`).set({uid:user.uid,email:user.email,status:'active',role:'player',playerId:'own-player',fullName:'Nkululeko'});
 await db.doc('clubs/previous-home').set({ownerUid:user.uid});
 for(let i=0;i<6;i++)await db.doc(`clubs/${id}/matchSignups/player-${i}`).set({playerId:'player-'+i,selectedWeeks:['2026-12-14']});
 const entry=await clubEntry(db,user,id);assert.equal(entry.club.id,id);assert.equal(entry.club.name,'Zee Ladies FC');assert.equal(entry.club.weeklyPlayTime,'Monday 17:00');assert.equal(entry.club.bookingSettings.maxPlayers,10);
 assert.equal(entry.identity.memberId,'own-member');assert.equal(entry.identity.playerId,'own-player');assert.equal(entry.identity.role,'player');assert.equal(entry.identity.clubId,id);assert.equal(entry.identity.uid,user.uid);
 assert.equal(clubLogo(entry.club),'https://example.test/zee.png');
 assert.equal((await db.collection(`clubs/${entry.club.id}/matchSignups`).get()).size,6);
 assert.equal((await db.doc('clubs/'+id.toLowerCase()).get()).exists,false);
 assert.equal((await db.collection(`clubs/${id}/members`).get()).size,1);
});
test('Missing destinations fail instead of making placeholder Clubs or borrowing another Club’s admin identity',async()=>{
 await assert.rejects(clubEntry(db,user,'missingClub'),/unavailable/);
 assert.equal((await db.doc('clubs/missingClub').get()).exists,false);
 await db.doc('clubs/incomplete-profile').set({ownerUid:user.uid});
 await assert.rejects(clubEntry(db,user,'incomplete-profile'),/incomplete/);
 const entry=await clubEntry(db,{...user,uid:'unrelated',email:'other@example.test'},id);assert.equal(entry.identity.role,'spectator');assert.equal(entry.identity.memberId,null);assert.equal(entry.identity.whatsappNumber,'');
 await assert.rejects(clubEntry(db,{...user,email_verified:false},id),/verified/);
});
