import {test} from 'node:test';import assert from 'node:assert/strict';
import {buildFieldMatchReport} from '../src/core/fieldMatchReport.mjs';
import {fieldOpenMatchDays} from '../src/core/fieldRouteSafety.mjs';
const season=()=>({id:'s',fixtures:[{id:'f',matchDayId:'day',clubAId:'a',clubBId:'b'}],results:[{fixtureId:'f',teamAId:'a',teamBId:'b',teamAName:'Alpha',teamBName:'Beta',matchNo:1,status:'completed',goalsA:1,goalsB:0,winnerId:'a',events:[{id:'goal',type:'goal',teamId:'a',scorer:'Alpha 0',matchNo:1}],confirmedLineupSnapshot:Object.fromEntries(['a','b'].map((id,j)=>[id,{formationId:'2-0-2',positions:Object.fromEntries(Array.from({length:5},(_,i)=>['p'+(i+1),`${j?'Beta':'Alpha'} ${i}`])),benchSnapshot:[`${j?'Beta':'Alpha'} sub`],kitNumbers:[{key:'p0',name:`${j?'Beta':'Alpha'} 0`,number:9}]}]))}],allEvents:[{id:'other',fixtureId:'other',type:'goal',teamId:'a',scorer:'Alpha 0'}]});
test('both recorded teams are on opposite pitch halves with recorded numbers and substitutes',()=>{const s=season(),before=structuredClone(s),r=buildFieldMatchReport({season:s,resultId:'f'});assert.equal(r.sides.length,2);assert(r.sides[0].players.every(p=>p.y<50));assert(r.sides[1].players.every(p=>p.y>50));assert.equal(r.sides[0].players[0].number,9);assert.equal(r.sides[0].bench[0].name,'Alpha sub');assert.equal(r.sides[0].players[0].decor.icons.goals,1);assert.deepEqual(s,before);});
test('events from a different match do not affect displayed rating badges',()=>{const r=buildFieldMatchReport({season:season(),resultId:'f'});assert.equal(r.events.filter(e=>e.type==='goal').length,1);assert.ok(r.events.every(e=>e.fixtureId==='f'));});
test('missing historical snapshots are explicit and never replaced with today’s squad',()=>{const s=season();delete s.results[0].confirmedLineupSnapshot;s.teams=[{id:'a',players:['Today player']}];const r=buildFieldMatchReport({season:s,resultId:'f'});assert.equal(r.sides[0].hasSnapshot,false);assert.equal(r.sides[0].players.length,0);});
test('archived results are available and current corrected result takes precedence',()=>{const s=season();s.matchDayHistory=[{results:[{...s.results[0],goalsA:8}]}];assert.equal(buildFieldMatchReport({season:s,resultId:'f'}).result.goalsA,1);s.results=[];assert.equal(buildFieldMatchReport({season:s,resultId:'f'}).result.goalsA,8);});
test('unknown or incomplete results cannot produce a report',()=>{assert.equal(buildFieldMatchReport({season:season(),resultId:'missing'}),null);const s=season();s.results[0].status='live';assert.equal(buildFieldMatchReport({season:s,resultId:'f'}),null);});
test('yesterday’s unclosed match day remains visible until explicitly closed',()=>{const s={matchDays:[{id:'old',dateLocal:'2026-11-04',status:'scheduled'},{id:'next',dateLocal:'2026-11-11',status:'scheduled'}]};assert.deepEqual(fieldOpenMatchDays(s).map(d=>d.id),['old','next']);s.matchDayHistory=[{scheduledMatchDayId:'old'}];assert.deepEqual(fieldOpenMatchDays(s).map(d=>d.id),['next']);});
test('Dismissed starters stay in their recorded pitch position, never the substitute bench',()=>{
 const s=season(),r=s.results[0],name='Alpha 2';r.confirmedLineupSnapshot.a.positions.p3=null;r.confirmedLineupSnapshot.a.benchSnapshot.push(name);
 r.events.push({id:'red',fixtureId:'f',type:'red_card',teamId:'a',playerName:name,removedPositionId:'p3',timeSeconds:20});
 const before=structuredClone(s),report=buildFieldMatchReport({season:s,resultId:'f'});
 const player=report.sides[0].players.find(p=>p.name===name);assert.equal(player.slotId,'p3');assert.equal(player.decor.icons.redCards,1);assert(!report.sides[0].bench.some(p=>p.name===name));assert.deepEqual(s,before);
});
test('Substitute red cards remain on the bench',()=>{
 const s=season();s.results[0].events.push({id:'red',fixtureId:'f',type:'red_card',teamId:'a',playerName:'Alpha sub',removedPositionId:'p3',wasSubstitute:true,timeSeconds:20});
 const side=buildFieldMatchReport({season:s,resultId:'f'}).sides[0];assert(!side.players.some(p=>p.name==='Alpha sub'));assert.equal(side.bench.find(p=>p.name==='Alpha sub').decor.icons.redCards,1);
});
test('Dismissal location can be recovered from the recorded timeline',()=>{
 const s=season(),r=s.results[0];r.lineupTimeline=[{timeSeconds:0,snapshots:structuredClone(r.confirmedLineupSnapshot)}];r.confirmedLineupSnapshot.a.positions.p3=null;
 r.events.push({id:'red',fixtureId:'f',type:'red_card',teamId:'a',playerName:'Alpha 2',timeSeconds:20});
 assert.equal(buildFieldMatchReport({season:s,resultId:'f'}).sides[0].players.find(p=>p.name==='Alpha 2').slotId,'p3');
});
test('An allowed replacement and a dismissed starter remain visible without overlap or duplicate bench entry',()=>{
 const s=season(),r=s.results[0];r.confirmedLineupSnapshot.a.positions.p3='Alpha sub';r.confirmedLineupSnapshot.a.benchSnapshot.push('Alpha 2');r.events.push({id:'red',fixtureId:'f',type:'red_card',teamId:'a',playerName:'Alpha 2',removedPositionId:'p3',timeSeconds:20});
 const side=buildFieldMatchReport({season:s,resultId:'f'}).sides[0],a=side.players.find(p=>p.name==='Alpha 2'),b=side.players.find(p=>p.name==='Alpha sub');assert(a&&b);assert.notEqual(a.x,b.x);assert(!side.bench.some(p=>p.name==='Alpha 2'));
});
test('Reported numbered kits use the result snapshot, with completed-match colour recovery',()=>{
 const s=season();s.results[0].confirmedLineupSnapshot.a.kitAppearance={color:'#000000'};
 const model=buildFieldMatchReport({season:s,resultId:'f',recordedMatch:{fixtureId:'f',status:'completed',matchTeamColorOverrides:{a:{teamColorHex:'#ffffff'}}}});
 assert.equal(model.sides[0].players[0].number,9);assert.equal(model.sides[0].players[0].kit.color,'#ffffff');assert.equal(model.sides[0].players[0].kit.known,true);
});
