const test=require('node:test'),assert=require('node:assert/strict');
const {buildClubYearStats:build}=require('../functions/clubYearStatsPolicy.cjs');
const members=[{id:'mark',fullName:'Mark Smith',shortName:'Mark',profileNameAliases:['M Smith']},{id:'sam',fullName:'Sam Jones',shortName:'Sam'}];
const appearance=(id,n=3)=>({memberId:id,playerName:id,matchesPlayed:n});
const day=(date,entries)=>({id:'day-'+date,date,playerAppearances:entries});
const fallback=(date,id,n=3)=>({matchDayId:'day-'+date,createdAtISO:date+'T18:00:00+02:00',playerId:id,playerName:id,matchesPlayed:n,matchType:'LEAGUE'});
const state=days=>({seasons:[{id:'s',matchDayHistory:days}]});
const mark=r=>r.attendance.find(p=>p.id==='mark');
test('historical records fill missing players and dates when history is partially populated',()=>{
 const r=build({members,year:2026,state:state([day('2026-11-04',[appearance('sam')])]),fallbackRows:[fallback('2026-11-04','mark'),fallback('2026-11-11','mark')]});
 assert.equal(mark(r).attended,2);assert.equal(mark(r).gamesPlayed,6);assert.deepEqual(mark(r).dates,['2026-11-04','2026-11-11']);assert.equal(r.attendance[0].id,'mark');
});
test('confirmed history overrides duplicate fallback even with different team metadata',()=>{
 const r=build({members,year:2026,state:state([day('2026-11-04',[appearance('mark',4)])]),fallbackRows:[{...fallback('2026-11-04','mark',9),teamName:'Old team'}]});
 assert.equal(mark(r).attended,1);assert.equal(mark(r).gamesPlayed,4);
});
test('explicit absence in history cannot be changed by historical fallback',()=>{
 const r=build({members,year:2026,state:state([day('2026-11-04',[{...appearance('mark',0),attended:false}])]),fallbackRows:[fallback('2026-11-04','mark')]});assert.equal(mark(r).attended,0);
});
test('friendly and league games on the same date count one attendance date',()=>{
 const r=build({members,year:2026,state:{seasons:[{matchDayHistory:[day('2026-11-04',[appearance('mark',2)])],friendlyMatchDayHistory:[day('2026-11-04',[appearance('mark',1)])]}]},fallbackRows:[{...fallback('2026-11-04','mark'),matchType:undefined}]});assert.equal(mark(r).attended,1);assert.equal(mark(r).gamesPlayed,3);
});
test('year and practice exclusions remain intact; a booking alone is not attendance',()=>{
 const r=build({members,year:2026,state:state([day('2025-11-04',[appearance('mark')]),{...day('2026-11-04',[appearance('mark')]),isPracticeMode:true},day('2026-11-11',[{...appearance('mark',0),paid:true}])]),fallbackRows:[]});assert.equal(mark(r).attended,0);
});
test('unique aliases resolve and ambiguous names remain visible as unlinked records',()=>{
 const r=build({members:[...members,{id:'other',fullName:'Mark Other',shortName:'Mark'}],year:2026,state:state([day('2026-11-04',[{playerName:'M Smith',matchesPlayed:2}]),day('2026-11-11',[{playerName:'Mark',matchesPlayed:2}])])});assert.equal(mark(r).attended,1);assert.equal(r.unmatchedAttendance[0].name,'Mark');assert.deepEqual(r.unmatchedAttendance[0].dates,['2026-11-11']);
});
test('embedded match-day date takes precedence over a later database write timestamp',()=>{
 const r=build({members,year:2026,fallbackRows:[{...fallback('2026-11-04','mark'),createdAtISO:'2027-01-01T12:00:00Z',createdAt:{seconds:1798804800}}]});assert.equal(mark(r).attended,1);assert.deepEqual(mark(r).dates,['2026-11-04']);
});
