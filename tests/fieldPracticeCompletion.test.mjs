import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';
import {computeNextFromResult} from '../src/core/rotation.js';
import {fieldMatchStatEvents} from '../src/core/fieldDefensiveStats.mjs';
import {venueLeagueRootPath} from '../src/core/venueLeaguePaths.js';
import {GAME_FORMAT,normalizeGameFormat} from '../src/core/matchConfig.js';
const source=await readFile(new URL('../src/storage/leagueSeasonRepository.js',import.meta.url),'utf8');
const start=source.indexOf('export async function completeVenueFixture('),end=source.indexOf('\nasync function requireVenueStaffPower',start);
const code=source.slice(start,end).replace('export async function','async function');
const scope={kind:'venueLeague',environment:'practice',venueId:'field',seasonId:'season',practiceSessionId:'practice-one'};
function setup({rejectCommit=false}={}){
 const root=venueLeagueRootPath(scope),livePath=`${root}/seasons/season/matches/current`;
 const fixtures=[{id:'fixture',clubAId:'a',clubBId:'b',clubAName:'A',clubBName:'B',status:'scheduled'}];
 const season={id:'season',clubIds:['a','b','c'],gameFormat:'5_V_5',fixtures,currentMatchNo:1,liveMatches:{fixture:{fixtureId:'fixture',teamAId:'a',teamBId:'b',standbyId:'c',status:'live'}},results:[],allEvents:[]};
 const records=new Map([[root,{league:{activeSeason:season}}],[livePath,{status:'live'}]]);let commits=0;
 const values={auth:{currentUser:{uid:'owner'}},db:{},venueLeagueRootPath,
 doc:(_db,...parts)=>parts.join('/'),serverTimestamp:()=>1234,
 getVenueLiveMatchDoc:(_db,value)=>`${venueLeagueRootPath(value)}/seasons/${value.seasonId}/matches/current`,
 requireFieldPracticeMatchSession:async(_tx,value)=>assert.equal(value.practiceSessionId,'practice-one'),
 runTransaction:async(_db,operation)=>{const writes=[];const result=await operation({get:async path=>({exists:()=>records.has(path),data:()=>records.get(path)}),set:(path,value,options)=>writes.push(()=>records.set(path,options?.merge?{...records.get(path),...value}:value)),update:(path,value)=>writes.push(()=>{const row={...records.get(path)};for(const [key,item]of Object.entries(value)){if(key==='league.activeSeason')row.league={activeSeason:item};else row[key]=item;}records.set(path,row);})});if(rejectCommit)throw Error('Commit failed');writes.forEach(write=>write());commits++;return result;},
 computeNextFromResult,fieldMatchStatEvents,GAME_FORMAT,normalizeGameFormat,
 FORMATIONS_5:{},FORMATIONS_6:{},FORMATIONS_7:{},FORMATIONS_11:{},
 buildCurrentMatchFromFixture:()=>({}),recordVenueAction:()=>{throw Error('Official action log must not be written');}};
 const complete=new Function(...Object.keys(values),code+'\nreturn completeVenueFixture;')(...Object.values(values));
 return {complete,records,root,livePath,commits:()=>commits};
}
const args={scope,venueId:'field',fixtureId:'fixture',summary:{teamAId:'a',teamBId:'b',goalsA:2,goalsB:1},currentEvents:[{id:'goal-one',type:'goal',teamId:'a',player:'Player One',timeSeconds:20}]};
test('completing Practice saves its result, Stats events and closed live state in one transaction',async()=>{
 const ctx=setup();const result=await ctx.complete(args);const saved=ctx.records.get(ctx.root).league.activeSeason;
 assert.equal(result.result.goalsA,2);assert.equal(saved.results.length,1);assert.equal(saved.fixtures[0].status,'completed');assert.ok(saved.allEvents.some(event=>event.id==='goal-one'));assert.equal(ctx.records.get(ctx.livePath).status,'completed');assert.equal(ctx.records.get(ctx.livePath).finalSummary.goalsB,1);assert.equal(ctx.commits(),1);assert.ok([...ctx.records.keys()].every(path=>path.startsWith(ctx.root)));
});
test('a failed transaction cannot leave a saved result with an open live match',async()=>{const ctx=setup({rejectCommit:true});await assert.rejects(ctx.complete(args),/Commit failed/);assert.equal(ctx.records.get(ctx.root).league.activeSeason.results.length,0);assert.equal(ctx.records.get(ctx.livePath).status,'live');});
test('non-array events do not crash completion',async()=>{const ctx=setup();const result=await ctx.complete({...args,currentEvents:null});assert.equal(result.result.status,'completed');});
