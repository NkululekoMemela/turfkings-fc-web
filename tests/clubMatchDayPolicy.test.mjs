import test from 'node:test';import assert from 'node:assert/strict';
import {clubStartAvailability as gate,clubDayNeedsAttention as overdue,clubScheduledDayEnd as end,closeClubDaySeason as close,clubDayScoreRows,sastDay} from '../functions/clubMatchDayPolicy.mjs';
const now=Date.parse('2026-12-09T00:00:00+02:00'),day='2026-12-08';
const result={matchType:'LEAGUE',matchNo:1,teamAId:'a',teamBId:'b',goalsA:2,goalsB:1,kickoffAt:'2026-12-08T17:30:00+02:00'};
const season={seasonId:'s',matchType:'LEAGUE',teams:[{id:'a',label:'A',players:['One']},{id:'b',label:'B',players:['Two']}],results:[result],allEvents:[{matchNo:1,type:'goal',matchType:'LEAGUE'}],currentMatchNo:2,liveMatchDraft:{status:'completed',startedAtISO:result.kickoffAt}};
test('Friendly needs 10, mini-league needs 15, practice is available to test',()=>{
 for(let n=0;n<10;n++)assert.equal(gate({count:n}).allowed,false);
 assert.equal(gate({count:10}).allowed,true);assert.equal(gate({mode:'LEAGUE',count:14}).allowed,false);assert.equal(gate({mode:'LEAGUE',count:15}).allowed,true);
 assert.equal(gate({mode:'LEAGUE',count:0,practice:true}).allowed,true);
 assert.equal(gate({count:5,exhibition:true,exhibitionMinimum:5}).allowed,true);
 assert.equal(gate({count:0,live:true}).allowed,true);
});
test('End-day attention begins strictly after one hour past the configured finish',()=>{
 const finish=end({day,text:'Wednesdays, 17:30–19:00'});assert.equal(finish,'2026-12-08T17:00:00.000Z');
 assert.equal(overdue({results:[result],finishAt:finish,now:Date.parse(finish)+3600000}),false);
 assert.equal(overdue({results:[result],finishAt:finish,now:Date.parse(finish)+3600001}),true);
 assert.equal(overdue({results:[],finishAt:finish,now}),false);assert.equal(end({day,text:'17:30'}),'');
 assert.equal(end({day,text:'23:00–01:00'}),'2026-12-08T23:00:00.000Z');
});
test('Midnight is South African midnight and archives actual completed games once',()=>{
 assert.equal(sastDay(now), '2026-12-09');const out=close(season,day,now);assert.equal(out.season.results.length,0);assert.equal(out.season.matchDayHistory[0].id,day);assert.equal(out.summary.rows[0].goalsA,2);assert.equal(out.summary.rows[0].teamA,'A');assert.equal(out.season.matchDayHistory[0].playerAppearances.length,2);
 assert.equal(close(out.season,day,now),null);assert.equal(close({...season,results:[]},day,now),null);
});
test('Friendly games already archived are marked closed and never duplicated',()=>{
 const friendly={...season,results:[],allEvents:[],friendlyMatchDayHistory:[{id:'friendly-one',results:[{...result,matchType:'FRIENDLY'}],playerAppearances:[{playerId:'one',matchesPlayed:1}]}]};
 const out=close(friendly,day,now);assert.equal(out.season.friendlyMatchDayHistory.length,1);assert.equal(out.season.friendlyMatchDayHistory[0].results.length,1);assert.equal(out.summary.rows.length,1);assert.equal(out.season.friendlyMatchDayHistory[0].playerAppearances[0].matchesPlayed,1);assert.equal(close(out.season,day,now),null);
});
test('New-day results, scheduling preferences and other seasons metadata survive closure',()=>{
 const future={...result,matchNo:2,kickoffAt:'2026-12-09T00:01:00+02:00'};
 const input={...season,matchMode:'scheduled_target',scheduledTarget:30,custom:'retained',results:[result,future],allEvents:[...season.allEvents,{matchNo:2,type:'goal'}]};
 const out=close(input,day,now);assert.deepEqual(out.season.results,[future]);assert.equal(out.season.allEvents.length,1);assert.equal(out.season.custom,'retained');assert.equal(out.season.matchMode,'scheduled_target');assert.equal(out.season.scheduledTarget,30);assert.equal(input.results.length,2);
});
test('Score summaries use recorded team names and scores without deriving goals from unrelated events',()=>{
 assert.deepEqual(clubDayScoreRows([{...result,teamASnapshot:{label:'Recorded A'}}],season.teams)[0],{matchNo:1,teamA:'Recorded A',teamB:'B',goalsA:2,goalsB:1,mode:'Mini-league'});
});
