import test from 'node:test';
import assert from 'node:assert/strict';
import {fieldFixtureResult} from '../src/core/fieldFixtureResult.mjs';
import {fieldRecentResults} from '../src/core/fieldResultsStrip.mjs';
const fixture={id:'m1',status:'completed',clubAId:'a',clubBId:'b'};
const result={id:'m1',teamAId:'a',teamBId:'b',goalsA:2,goalsB:0};
test('a score must belong to this exact fixture and these Clubs',()=>{
 assert.equal(fieldFixtureResult(fixture,[{...result,id:'m2'}]),null);
 assert.equal(fieldFixtureResult(fixture,[{...result,teamBId:'c'}]),null);
 assert.equal(fieldFixtureResult(fixture,[result]),result);
});
test('reversed result sides display scores against the correct fixture Clubs',()=>{
 const reversed={...result,teamAId:'b',teamBId:'a',goalsA:1,goalsB:3};
 const shown=fieldFixtureResult(fixture,[reversed]);
 assert.equal(shown.teamAId,'a');assert.equal(shown.teamBId,'b');assert.equal(shown.goalsA,3);assert.equal(shown.goalsB,1);assert.equal(shown.id,'m1');assert.equal(reversed.goalsA,1);
});
test('upcoming and cancelled fixtures do not acquire score faces',()=>{
 for(const status of ['scheduled','pending','cancelled'])assert.equal(fieldFixtureResult({...fixture,status},[result]),null);
 assert.equal(fieldFixtureResult(fixture,[]),null);
});
test('corrected results replace archived scores and live matches never flip to a final score',()=>{
 const record={fixtureId:'m1',status:'completed',teamAId:'a',teamBId:'b',goalsA:2,goalsB:0};
 const season={fixtures:[fixture],matchDayHistory:[{results:[record]}],results:[{...record,goalsA:4}]};
 assert.equal(fieldFixtureResult(fixture,fieldRecentResults(season)).goalsA,4);
 season.liveMatches={m1:{status:'live'}};
 assert.equal(fieldFixtureResult(fixture,fieldRecentResults(season)),null);
});
