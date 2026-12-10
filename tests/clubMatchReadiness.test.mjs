import test from 'node:test';import assert from 'node:assert/strict';
import {countClubSignups,selectClubNextMatch,nextClubSignupWeek} from '../src/core/clubMatchReadiness.mjs';
import {clubBrowseMode} from '../src/core/clubBrowseMode.mjs';
const week=n=>({id:'2027-01-20',signupCount:n});
test('League remains selected from 0 to 14 signups and only becomes ready at 15',()=>{
 for(const n of [0,1,5,9])assert.equal(selectClubNextMatch({preferred:'LEAGUE',week:week(n)}).ready,false);
 for(const n of [10,11,12,13,14]){const result=selectClubNextMatch({preferred:'LEAGUE',week:week(n)});assert.equal(result.mode,'LEAGUE');assert.equal(result.ready,false);assert.equal(result.minimum,15);}
 for(const n of [15,22])assert.equal(selectClubNextMatch({preferred:'LEAGUE',week:week(n)}).mode,'LEAGUE');
});
test('Explicit friendly preference remains friendly even with 15+ players',()=>{
 assert.equal(selectClubNextMatch({preferred:'FRIENDLY',week:week(18)}).mode,'FRIENDLY');
});
test('Exhibition needs only this club’s playing side',()=>{
 for(const n of [5,6])assert.equal(selectClubNextMatch({preferred:'LEAGUE',week:{...week(n),isChallenge:true,fixturePayload:{format:'5v5'}}}).mode,'FRIENDLY');
 assert.equal(selectClubNextMatch({week:{...week(4),isChallenge:true,fixturePayload:{format:'5v5'}}}).ready,false);
 assert.equal(selectClubNextMatch({week:{...week(10),isChallenge:true,fixturePayload:{format:'11v11'}}}).ready,false);
 assert.equal(selectClubNextMatch({week:{...week(11),isChallenge:true,fixturePayload:{format:'11v11'}}}).ready,true);
});
test('Missing date has no game and an already live match cannot change mode when signups change',()=>{
 assert.equal(selectClubNextMatch({preferred:'LEAGUE'}).ready,false);
 assert.equal(selectClubNextMatch({preferred:'LEAGUE',week:week(0),liveMode:'FRIENDLY'}).mode,'FRIENDLY');
});
test('One player counts once across pending, paid and duplicate monthly records',()=>{
 const pending=[{docId:'p1',beneficiaryStableKey:'uid:alex',selectedWeeks:['day']},{docId:'p2',userId:'bea',paidWeeks:['day']},{docId:'p3',userId:'other',selectedWeeks:['other-day']}];
 const confirmed=[{docId:'p1',beneficiaryStableKey:'uid:alex',paidWeeks:['day']},{docId:'extra',userId:'alex',selectedWeeks:['day']}];
 assert.equal(countClubSignups({weekId:'day',pending,confirmed}),2);
});
test('Guest bookings count beneficiaries, not a shared payer; withdrawals and cleared paid weeks stay out',()=>{
 const pending=[{docId:'a',payerUserId:'captain',beneficiaryType:'guest',beneficiaryName:'Alex Guest',selectedWeeks:['day']},{docId:'b',payerUserId:'captain',beneficiaryType:'guest',beneficiaryName:'Bea Guest',selectedWeeks:['day']},{docId:'c',userId:'gone',status:'withdrawn',selectedWeeks:['day']},{docId:'d',userId:'cancelled',selectedWeeks:[],paidWeeks:[],primaryPaidWeeks:['day']}];
 assert.equal(countClubSignups({weekId:'day',pending}),2);
});
test('Readiness never changes the selected admin mode or ribbon',()=>{
 const readiness=selectClubNextMatch({preferred:'LEAGUE',week:week(12)});
 const args={published:'LEAGUE',fallback:readiness.mode,clubId:'club',uid:'user'};
 assert.equal(clubBrowseMode({...args,canManage:true}),'LEAGUE');
 const choice={clubId:'club',uid:'user',published:'LEAGUE',value:'LEAGUE'};
 assert.equal(clubBrowseMode({...args,choice,canManage:true}),'LEAGUE');
 assert.equal(clubBrowseMode({...args,choice,canManage:false}),'LEAGUE');
 assert.equal(clubBrowseMode({...args,fallback:'FRIENDLY',canManage:true}),'LEAGUE');
 assert.equal(args.published,'LEAGUE');
});

test('An empty earlier signup date does not hide the next ready exhibition or regular match',()=>{
 const weeks=[{id:'empty',signupCount:0},{id:'exhibition',isChallenge:true,signupCount:5,fixturePayload:{format:'5v5'}},{id:'later-league',signupCount:15}];
 assert.equal(nextClubSignupWeek(weeks,'LEAGUE').id,'exhibition');
 assert.equal(nextClubSignupWeek([{id:'short',signupCount:3},{id:'ready',signupCount:15}],'LEAGUE').id,'ready');
});
