const test=require('node:test'),assert=require('node:assert/strict');
const req=require('node:module').createRequire(require('node:path').resolve(__dirname,'../functions/package.json'));
const {initializeApp}=req('firebase-admin/app'),{getFirestore}=req('firebase-admin/firestore');
if(!process.env.FIRESTORE_EMULATOR_HOST)throw Error('Run against the Firestore emulator only.');
initializeApp({projectId:'demo-fanm-social'});const db=getFirestore();
const scout=require('../functions/guestScouting.cjs');
const now=Date.parse('2026-12-13T18:00:00+02:00'),week='2026-12-15';
const user=uid=>({uid,email:uid+'@example.test',email_verified:true});
async function seed(name,n=8){
 const host='scout-host-'+name,owner=user('scout-owner-'+name);
 await db.doc('clubs/'+host).set({name:'Host '+name,ownerUid:owner.uid,weeklyPlayTime:'Tuesday 18:00',bookingSettings:{maxPlayers:25},paymentSettings:{pricingModel:{serviceFeePerPlayer:0}}});
 await db.doc(`clubs/${host}/state/matchSignupSettings`).set({weeklyDay:2,weeklyStartTime:'18:00',weeklyPrice:65});
 for(let i=0;i<n;i++){const data={playerId:'local-'+i,beneficiaryStableKey:'uid:local-'+i,selectedWeeks:[week]};for(const kind of ['pendingSignups','matchSignups'])await db.doc(`clubs/${host}/${kind}/local-${i}`).set(data);}
 const home='scout-home-'+name;await db.doc('clubs/'+home).set({name:'Home '+name});
 const users=[];for(let i=0;i<5;i++){const u=user('scout-'+name+'-'+i);users.push(u);await db.doc(`clubs/${home}/members/${u.uid}`).set({uid:u.uid,email:u.email,status:'active',role:'player',playerId:'home-'+i,fullName:'Person '+i,shortName:'Person'+i});await db.doc(`clubs/${home}/players/home-${i}`).set({platformIdentityUid:u.uid,name:'Person '+i,fullName:'Person '+i,photoUrl:'https://example.test/p.png',overall:8.9});}
 return {host,owner,home,users};
}
test('Captain popup is limited to 48 hours, under 10 signups, with deduplication of pending and paid records',async()=>{
 const f=await seed('prompt');const p=await scout.inspect(db,f.host,f.owner,now);assert.equal(p.signupCount,8);assert.equal(p.spots,2);
 assert.equal(await scout.inspect(db,f.host,f.owner,now-1),null);
 await assert.rejects(scout.launch(db,f.host,week,user('outsider'),now),/captain/);
 await db.doc(`clubs/${f.host}/members/captain`).set({uid:'captain',status:'active',role:'captain'});
 const a=await scout.launch(db,f.host,week,user('captain'),now),b=await scout.launch(db,f.host,week,f.owner,now);assert.equal(a.id,b.id);assert.equal(a.target,10);
});
test('Concurrent acceptance fills exactly two places, creates no host members/players and does not change home ratings',async()=>{
 const f=await seed('race');const c=await scout.launch(db,f.host,week,f.owner,now);
 const results=await Promise.allSettled(f.users.map(u=>scout.accept(db,c.id,u,now+1000)));
 const accepted=results.filter(r=>r.status==='fulfilled');assert.equal(accepted.length,2);assert.equal(results.filter(r=>r.status==='rejected').length,3);
 assert.equal((await db.collection(`clubs/${f.host}/members`).get()).size,0);assert.equal((await db.collection(`clubs/${f.host}/players`).get()).size,0);assert.equal((await db.collection(`clubs/${f.home}/players`).get()).docs.every(d=>d.data().overall===8.9),true);
 const v=accepted[0].value,u=f.users.find(u=>scout.visitId(c.id,u.uid)===v.id);
 const repeated=await scout.accept(db,c.id,u,now+2000);assert.equal(repeated.id,v.id);
 assert.equal(v.homeClubId,f.home);assert.ok(v.playerId.startsWith('guest_'));assert.equal(v.uid,undefined);
});
test('Guest booking is account-bound, single-date and cannot mark itself paid or write another profile',async()=>{
 const f=await seed('security'),c=await scout.launch(db,f.host,week,f.owner,now),u=f.users[0];
 const v=await scout.accept(db,c.id,u,now+1000);const base={clubId:f.host,docId:v.signupDocId,guestGrantId:v.id};
 await scout.updateSignup({db,user:u,now:now+2000,body:{...base,data:{selectedWeeks:[week],paidWeeks:[week],primaryPaidWeeks:[week],costPerGame:1,profileOwnerUid:'other',roles:{admin:true},whatsappNumber:'+27820000000'}}});
 const data=(await db.doc(`clubs/${f.host}/matchSignups/${v.signupDocId}`).get()).data();assert.deepEqual(data.paidWeeks,[]);assert.equal(data.costPerGame,65);assert.equal(data.profileOwnerUid,u.uid);assert.equal(data.roles,undefined);
 await assert.rejects(scout.updateSignup({db,user:f.users[1],body:{...base,data:{selectedWeeks:[week]}},now}),/another player/);
 await assert.rejects(scout.updateSignup({db,user:u,body:{...base,data:{selectedWeeks:['2026-12-22']}},now}),/invited match day/);
 await assert.rejects(scout.updateSignup({db,user:u,body:{...base,clubId:f.home,data:{}},now}),/not part/);
 await assert.rejects(scout.accept(db,c.id,user('spectator'),now),/active player profile/);
 await assert.rejects(scout.handle({db,user:{...u,email_verified:false},body:{action:'accept',campaignId:c.id},now}),/verified/);
});
test('Paid guests enter the roster under their own IDs; visit expiry revokes access but preserves payment and refund history',async()=>{
 const f=await seed('expiry'),c=await scout.launch(db,f.host,week,f.owner,now),u=f.users[0],v=await scout.accept(db,c.id,u,now);
 const ref=db.doc(`clubs/${f.host}/matchSignups/${v.signupDocId}`);assert.equal((await scout.roster(db,f.host,now))[0].paid,false);
 await ref.update({paidWeeks:[week],primaryPaidWeeks:[week],paymentStatus:'paid'});
 const roster=await scout.roster(db,f.host,now);assert.equal(roster[0].paid,true);assert.equal(roster[0].playerId,v.playerId);
 await scout.refund(db,v.id,u,'Match cancellation refund review',v.expiresAtMs-1);
 await assert.rejects(scout.ownVisit(db,v.id,u,v.expiresAtMs),/expired/);
 await assert.rejects(scout.refund(db,v.id,u,'Another request',v.expiresAtMs),/expired/);
 await require('../functions/guestScoutingDelivery.cjs').deliver({db,auth:{},messaging:{},now:v.expiresAtMs+1});
 assert.equal((await db.doc('guest-players/'+v.id).get()).exists,false);assert.equal((await ref.get()).exists,true);assert.equal((await db.doc(`clubs/${f.host}/guestRefundRequests/${v.id}`).get()).data().status,'pending');
});
test('Scouting sends real push payloads only to eligible other-Club players, honours opt-out and retries without duplicate notifications',async()=>{
 const f=await seed('push'),c=await scout.launch(db,f.host,week,f.owner,now);
 for(const u of f.users)await db.doc('notificationRegistrations/'+u.uid).set({enabled:true,firebaseUid:u.uid,token:u.uid+'-phone',rendererVersion:'2',platform:'android'});
 await db.doc('guestScoutPreferences/'+f.users[1].uid).set({enabled:false});
 await db.doc(`clubs/${f.home}/members/${f.users[2].uid}`).update({role:'spectator'});
 await db.doc(`clubs/${f.host}/members/${f.users[3].uid}`).set({uid:f.users[3].uid,status:'active',role:'player'});
 const calls=[],lookup=new Map(f.users.map(u=>[u.uid,{...u,emailVerified:true}]));
 const auth={getUser:async uid=>lookup.get(uid)||{uid,disabled:true},getUserByEmail:async()=>null};
 const messaging={send:async payload=>{calls.push(payload);return 'mock-delivered';}};
 const delivery=require('../functions/guestScoutingDelivery.cjs');
 await delivery.deliver({db,auth,messaging,now,campaignId:c.id});
 const ids=calls.map(p=>p.data.recipientUid);assert.deepEqual(ids.sort(),[f.users[0].uid,f.users[3].uid,f.users[4].uid].sort());
 for(const p of calls){assert.equal(p.data.type,'guest_scout_invitation');assert.equal(p.data.campaignId,c.id);assert.equal(p.data.clubId,f.host);assert.equal(p.data.homeClubId,f.home);assert.ok(p.data.body.includes('R65'));assert.equal(p.android.priority,'high');}
 // Replaying the same scan cannot send another phone notification.
 await db.doc('guestScoutCampaigns/'+c.id).update({memberCursor:'',audienceComplete:false});
 await delivery.deliver({db,auth,messaging,now,campaignId:c.id});assert.equal(calls.length,3);
 const inbox=await scout.handle({db,user:f.users[3],body:{action:'inbox'},now});
 assert(inbox.invitations.some(row=>row.id===c.id&&row.homeClubIds.includes(f.home)));
 await assert.rejects(scout.accept(db,c.id,f.users[3],now),/already a player/);
});
test('Provider settlement updates only the hosting guest booking, never home or legacy pending bookings, and rejects underpayment',async()=>{
 const f=await seed('settlement'),c=await scout.launch(db,f.host,week,f.owner,now),u=f.users[0],v=await scout.accept(db,c.id,u,now);
 const signupRef=db.doc(`clubs/${f.host}/matchSignups/${v.signupDocId}`),signupData=(await signupRef.get()).data();
 const homeRef=db.doc(`clubs/${f.home}/matchSignups/home-booking`),legacyRef=db.doc('pendingSignups/legacy-guest-boundary');
 await homeRef.set({userId:u.uid,selectedWeeks:[week],paidWeeks:[],paymentStatus:'pending'});await legacyRef.set({userId:u.uid,selectedWeeks:[week],paidWeeks:[],paymentStatus:'pending'});
 const paymentRef=db.doc('payments/guest-scout-settlement'),paymentData={provider:'yoco',activeClubId:f.host,signupDocId:v.signupDocId,playerId:v.playerId,userId:u.uid,amountRequested:65,currency:'ZAR',unpaidPrimaryWeeks:[week],secondSelectedWeeks:[],status:'pending'};
 await paymentRef.set(paymentData);
 await assert.rejects(scout.settleGuestPayment({db,paymentRef,paymentData,signupData,payload:{data:{amount:6400}}}),/does not cover/);
 assert.deepEqual((await signupRef.get()).data().paidWeeks,[]);
 await scout.settleGuestPayment({db,paymentRef,paymentData,signupData,payload:{data:{amount:6500}}});
 await scout.settleGuestPayment({db,paymentRef,paymentData,signupData,payload:{data:{amount:6500}}});
 assert.deepEqual((await signupRef.get()).data().paidWeeks,[week]);assert.deepEqual((await db.doc(`clubs/${f.host}/pendingSignups/${v.signupDocId}`).get()).data().paidWeeks,[week]);
 assert.deepEqual((await homeRef.get()).data().paidWeeks,[]);assert.deepEqual((await legacyRef.get()).data().paidWeeks,[]);assert.equal((await paymentRef.get()).data().status,'paid');
 assert.equal((await db.collection(`clubs/${f.host}/players`).get()).size,0);assert.equal((await db.collection(`clubs/${f.host}/members`).get()).size,0);
});
test('Guest checkout binds the verified payer, hosting Club, single signup and server fee, and rejects another account',async()=>{
 const f=await seed('checkout'),c=await scout.launch(db,f.host,week,f.owner,now),u=f.users[0],v=await scout.accept(db,c.id,u,now);
 const signup=(await db.doc(`clubs/${f.host}/matchSignups/${v.signupDocId}`).get()).data();
 const auth=req('firebase-admin/auth').getAuth(),original=auth.verifyIdToken;
 auth.verifyIdToken=async token=>token==='own'?u:f.users[1];
 const request=token=>({headers:{authorization:'Bearer '+token},body:{activeClubId:f.host,signupDocId:v.signupDocId,serviceFeePerGame:0,userId:'forged'}});
 try{
  await assert.rejects(scout.checkoutGuard(db,signup,request('own'),now),/not active/);
  await db.doc('clubs/'+f.host).update({paymentSettings:{collectionMethod:'platform',provider:'yoco',onboardingStatus:'active',allowedActions:{canCollectOnline:true},pricingModel:{serviceFeePerPlayer:0}}});
  const own=request('own');await scout.checkoutGuard(db,signup,own,now);assert.equal(own.body.userId,u.uid);assert.equal(own.body.playerId,v.playerId);
  await assert.rejects(scout.checkoutGuard(db,signup,request('other'),now),/another player/);
  const wrong=request('own');wrong.body.activeClubId=f.home;await assert.rejects(scout.checkoutGuard(db,signup,wrong,now),/hosting Club booking/);
  const fee=request('own');fee.body.serviceFeePerGame=2;await assert.rejects(scout.checkoutGuard(db,signup,fee,now),/fees changed/);
  await assert.rejects(scout.checkoutGuard(db,signup,request('own'),v.kickoffMs),/closed or has changed/);
 }finally{auth.verifyIdToken=original;}
});
test('A guest with multiple memberships can use their current home Club card, but cannot select another account’s profile',async()=>{
 const f=await seed('preferred'),c=await scout.launch(db,f.host,week,f.owner,now),u=f.users[0],other='scout-other-home-preferred';
 await db.doc('clubs/'+other).set({name:'Other Home'});
 await db.doc(`clubs/${other}/members/own`).set({uid:u.uid,email:u.email,role:'player',status:'active',playerId:'other-home-profile',fullName:'Same Account'});
 await db.doc(`clubs/${other}/players/other-home-profile`).set({platformIdentityUid:u.uid,fullName:'Same Account',overall:9.1});
 const v=await scout.accept(db,c.id,u,now,other);assert.equal(v.homeClubId,other);assert.equal(v.homePlayerId,'other-home-profile');
 const v2=await scout.accept(db,c.id,f.users[1],now,other);assert.equal(v2.homeClubId,f.home);assert.notEqual(v2.homePlayerId,'other-home-profile');
});
test('Reject hides this invitation, Later keeps it, and a reopened invitation can be answered again',async()=>{
 const f=await seed('responses'),c=await scout.launch(db,f.host,week,f.owner,now),u=f.users[0];
 const ref=db.doc(`guestScoutInboxes/${u.uid}/invitations/${c.id}`);await ref.set({campaignId:c.id,expiresAtMs:c.kickoffMs});
 const inbox=()=>scout.handle({db,user:u,body:{action:'inbox'},now});
 assert((await inbox()).invitations.some(i=>i.id===c.id));
 await scout.handle({db,user:u,body:{action:'respond',campaignId:c.id,response:'later',version:1},now});
 assert((await inbox()).invitations.some(i=>i.id===c.id));
 await scout.handle({db,user:u,body:{action:'respond',campaignId:c.id,response:'reject',version:1},now});
 assert(!(await inbox()).invitations.some(i=>i.id===c.id));
 await assert.rejects(scout.handle({db,user:f.users[1],body:{action:'respond',campaignId:c.id,response:'reject',version:1},now}),/unavailable/);
 await scout.handle({db,user:f.owner,body:{action:'close',clubId:f.host,campaignId:c.id},now});
 assert.equal((await scout.inspect(db,f.host,f.owner,now)).launched,false);
 const next=await scout.launch(db,f.host,week,f.owner,now+1000);assert.equal(next.revision,2);
 assert((await inbox()).invitations.some(i=>i.id===c.id&&i.version===2));
 await assert.rejects(scout.handle({db,user:u,body:{action:'respond',campaignId:c.id,response:'reject',version:1},now}),/changed/);
});
test('Live availability shrinks on acceptance and closes every invitation when the tenth place is taken',async()=>{
 const f=await seed('capacity'),c=await scout.launch(db,f.host,week,f.owner,now);
 const availability=db.doc('guestScoutAvailability/'+c.id);assert.equal((await availability.get()).data().spots,2);
 await scout.accept(db,c.id,f.users[0],now);assert.equal((await availability.get()).data().spots,1);
 await scout.accept(db,c.id,f.users[1],now);assert.equal((await availability.get()).data().spots,0);assert.equal((await availability.get()).data().open,false);
 assert.equal((await db.doc('guestScoutCampaigns/'+c.id).get()).data().status,'filled');
 const g=await seed('regular-capacity'),regular=await scout.launch(db,g.host,week,g.owner,now);
 for(const i of [8,9])await db.doc(`clubs/${g.host}/matchSignups/local-${i}`).set({playerId:'local-'+i,beneficiaryStableKey:'uid:local-'+i,selectedWeeks:[week]});
 await require('../functions/guestAvailability.cjs').refreshAvailability(db,g.host,now);
 assert.equal((await db.doc('guestScoutAvailability/'+regular.id).get()).data().open,false);
});

test('An invited account already playing for the host opens normal signup without a duplicate guest identity',async()=>{
 const f=await seed('normal-member'),c=await scout.launch(db,f.host,week,f.owner,now),u=f.users[0];
 await db.doc(`clubs/${f.host}/members/${u.uid}`).set({uid:u.uid,email:u.email,status:'active',role:'player',playerId:'regular'});
 await db.doc(`clubs/${f.host}/players/regular`).set({name:'Existing Player',status:'active'});
 const result=await scout.handle({db,user:u,body:{action:'accept',campaignId:c.id,homeClubId:f.home},now});
 assert.equal(result.existingMember,true);assert.equal(result.clubId,f.host);
 assert.equal((await db.doc('guest-players/'+scout.visitId(c.id,u.uid)).get()).exists,false);
});
