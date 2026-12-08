import test from 'node:test';
import assert from 'node:assert/strict';
import {fieldMatchColours,fieldDayReadyToClose,resumeOwnFieldLineups,ownsReadyFieldBooth,validatedFieldLineupDraft} from '../functions/fieldBoothPresentation.mjs';
const now=Date.parse('2026-12-01T15:00:00Z');
function season(){return {matchDays:[{id:'day',dateLocal:'2026-12-01',fixtureIds:['one','two']}],
 fixtures:['one','two'].map(id=>({id,matchDayId:'day',status:'completed'})),
 results:['one','two'].map(fixtureId=>({fixtureId,status:'completed'})),liveMatches:{},matchDayHistory:[]};}
test('the approved playing colours replace generic club defaults',()=>{
 const colours=fieldMatchColours({squads:{a:[{bibColor:'Blue'}],b:[{matchBib:{color:'Orange'}}]},assigned:{a:'green'}});
 assert.equal(colours.a.teamColorName,'Green');assert.equal(colours.b.colorHex,'#F97316');
});
test('conflicting kit data is never guessed, and explicit referee overrides survive',()=>{
 assert.deepEqual(fieldMatchColours({squads:{a:[{bibColor:'blue'},{bibColor:'red'}]}}),{});
 const override={teamColorName:'White',teamColorHex:'#ffffff'};
 assert.deepEqual(fieldMatchColours({assigned:{a:'blue'},overrides:{a:override}}).a,override);
 assert.equal(fieldMatchColours({assigned:{a:'blue'}}).a.teamColorName,'Blue');
});
test('End Match Day is highlighted only after every exact fixture is complete',()=>{
 assert.equal(fieldDayReadyToClose(season(),now),true);
 for(const mutate of [s=>s.results.pop(),s=>s.liveMatches.one={status:'live'},s=>s.results.push({...s.results[0]}),
  s=>s.fixtures[0].status='scheduled',s=>s.matchDays[0].fixtureIds=['one','one'],s=>s.fixtures=[],
  s=>s.matchDayHistory=[{scheduledMatchDayId:'day'}]]){
  const s=season();mutate(s);assert.equal(fieldDayReadyToClose(s,now),false);
 }
 assert.equal(fieldDayReadyToClose(null,now),false);
});
const live=()=>({status:'live',awaitingKitVerification:true,running:false,currentEvents:[],events:[],
 clockPhase:'first_half',goalsA:0,goalsB:0,secondsLeft:1200,confirmedLineupSnapshot:{a:{positions:{p1:'Alice'}}},
 liveMatchController:{uid:'ref',deviceId:'old-phone'},boothEpoch:'old'});
test('the same starter can reopen unplayed lineups on their phone without takeover',()=>{
 const original=live(),next=resumeOwnFieldLineups(original,'ref','new-phone','new');
 assert.equal(next.liveMatchController.deviceId,'new-phone');assert.equal(next.boothEpoch,'new');
 assert.equal(next.secondsLeft,1200);assert.deepEqual(next.confirmedLineupSnapshot,original.confirmedLineupSnapshot);
 assert.equal(original.liveMatchController.deviceId,'old-phone');
});
test('another official cannot acquire an unstarted match through the resume shortcut',()=>{
 assert.equal(resumeOwnFieldLineups(live(),'other','phone','new'),null);
 assert.equal(resumeOwnFieldLineups(live(),'ref','','new'),null);
});
test('any play, completed result, halftime or confirmed kickoff preserves takeover control',()=>{
 for(const patch of [{running:true},{awaitingKitVerification:false},{goalsA:1},{scoreB:1},
  {currentEvents:[{type:'yellow_card'}]},{timeUp:true},{clockPhase:'halftime'},{finalSummary:{}},{status:'completed'}])
  assert.equal(resumeOwnFieldLineups({...live(),...patch},'ref','phone','new'),null);
});

test('ready booth ownership requires exact Field, season, fixture, account and device',()=>{
 const scope={venueId:'v',seasonId:'s',fixtureId:'f'};
 const state={...scope,...live(),boothVersion:1};
 assert.equal(ownsReadyFieldBooth(state,scope,'ref','old-phone'),true);
 for(const patch of [{venueId:'other'},{seasonId:'other'},{fixtureId:'other'},
  {boothVersion:0},{boothEpoch:''},{liveMatchController:{uid:'other',deviceId:'old-phone'}}])
  assert.equal(ownsReadyFieldBooth({...state,...patch},scope,'ref','old-phone'),false);
});
function pendingDraft(){
 const scope={venueId:'v',seasonId:'s',fixtureId:'f'};
 const players=id=>Array.from({length:6},(_,i)=>({fullName:id+i}));
 const state={...scope,...live(),gameFormat:'5_V_5',teamAId:'a',teamBId:'b',paidSquads:{a:players('a'),b:players('b')}};
 const lineups=Object.fromEntries(['a','b'].map(id=>[id,{formationId:'1-2-1',
  positions:Object.fromEntries([1,2,3,4,5].map((slot,i)=>['p'+slot,id+(i===0?5:i)])),benchSnapshot:[id+'0']}]));
 return {scope,state,draft:{...scope,uid:'ref',lineups}};
}
test('a local starter/substitute swap survives approval and is checked against the server roster',()=>{
 const {scope,state,draft}=pendingDraft();
 const result=validatedFieldLineupDraft(draft,state,scope,'ref');
 assert.equal(result.a.positions.p1,'a5');assert.deepEqual(result.a.benchSnapshot,['a0']);
 assert.equal(result.a.kitVerification,undefined);
});
test('stale or foreign lineup drafts cannot be carried into another match',()=>{
 const {scope,state,draft}=pendingDraft();
 assert.equal(validatedFieldLineupDraft({...draft,fixtureId:'other'},state,scope,'ref'),null);
 assert.equal(validatedFieldLineupDraft(draft,state,scope,'other'),null);
 draft.lineups.a.positions.p1='foreign-player';
 assert.equal(validatedFieldLineupDraft(draft,state,scope,'ref'),null);
});
