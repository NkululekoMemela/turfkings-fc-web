const {test}=require('node:test');
const assert=require('node:assert/strict');
const {closeClubMatchDays}=require('../functions/clubMatchDayClose.cjs');
test('Midnight closure is atomic and idempotent in Firestore', {skip:!process.env.FIRESTORE_EMULATOR_HOST}, async()=>{
 const {createRequire}=require('node:module');
 const requireFunctions=createRequire(require.resolve('../functions/package.json'));
 const {initializeApp,deleteApp}=requireFunctions('firebase-admin/app');
 const {getFirestore}=requireFunctions('firebase-admin/firestore');
 const app=initializeApp({projectId:'demo-club-day-close'},'club-day-test');
 const db=getFirestore(app),club=db.doc('clubs/day-test'),now=Date.parse('2026-12-09T00:00:00+02:00');
 try{
  await club.set({clubType:'community'});
  const result={matchType:'LEAGUE',matchNo:1,teamAId:'a',teamBId:'b',goalsA:2,goalsB:1,kickoffAt:'2026-12-08T17:30:00+02:00'};
  await club.collection('state').doc('main').set({state:{clubId:'day-test',activeSeasonId:'s',seasons:[{seasonId:'s',teams:[{id:'a',label:'A',players:['One']},{id:'b',label:'B',players:['Two']}],results:[result],allEvents:[],liveMatchDraft:{status:'completed'}}]}});
  await club.collection('members').doc('member-one').set({fullName:'One'});
  await club.collection('matches').doc('current').set({isFinished:true});
  await Promise.all([closeClubMatchDays(db,now),closeClubMatchDays(db,now)]);
  const state=(await club.collection('state').doc('main').get()).data().state;
  assert.equal(state.seasons[0].results.length,0);assert.equal(state.seasons[0].matchDayHistory.length,1);assert.equal(state.lastAutoClosedMatchDay.rows[0].goalsA,2);
  const attendance=await club.collection('seasons').doc('s').collection('attendance').get();assert.equal(attendance.size,2);assert(attendance.docs.some(d=>d.data().playerId==='member-one'));
  assert.equal((await closeClubMatchDays(db,now)).closed,0);
 }finally{await deleteApp(app);}
});
