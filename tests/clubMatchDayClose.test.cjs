const test=require('node:test'),assert=require('node:assert/strict');
const {closeClubMatchDays}=require('../functions/clubMatchDayClose.cjs');
const now=Date.parse('2026-12-09T00:00:00+02:00');
const result={matchType:'LEAGUE',matchNo:1,teamAId:'a',teamBId:'b',goalsA:2,goalsB:1,kickoffAt:'2026-12-08T17:30:00+02:00'};
function mock({draft={status:'completed'},live={isFinished:true},company=false}={}){
 const records=new Map([['clubs/one/state/main',{state:{activeSeasonId:'s',clubId:'one',seasons:[{seasonId:'s',teams:[{id:'a',players:['One']},{id:'b',players:['Two']}],results:[result],allEvents:[],liveMatchDraft:draft}]}}],['clubs/one/matches/current',live]]),writes=[];
 const ref=path=>({path,collection:name=>ref(path+'/'+name),doc:id=>ref(path+'/'+id)});
 const snapshot=path=>({exists:records.has(path),data:()=>records.get(path),docs:[]});
 const db={collection:name=>{assert.equal(name,'clubs');return {select:()=>({get:async()=>({docs:[{ref:ref('clubs/one'),data:()=>({clubType:company?'company':'community'})}]})})};},runTransaction:async fn=>fn({get:async r=>snapshot(r.path),update:(r,value)=>{writes.push(r.path);records.set(r.path,{...records.get(r.path),...value});},set:(r,value)=>{writes.push(r.path);records.set(r.path,value);}})};
 return {db,records,writes};
}
test('Server closing writes official archive and attendance atomically, then retries do nothing',async()=>{
 const m=mock();await closeClubMatchDays(m.db,now);assert.equal(m.records.get('clubs/one/state/main').state.seasons[0].results.length,0);assert(m.writes.some(p=>p.includes('/attendance/')));assert(m.writes.every(p=>p.startsWith('clubs/one/')));const n=m.writes.length;await closeClubMatchDays(m.db,now);assert.equal(m.writes.length,n);
});
test('An unfinished live referee session is preserved, never fabricated as FT',async()=>{
 for(const options of [{draft:{status:'live'}},{live:{isFinished:false}}]){const m=mock(options);await closeClubMatchDays(m.db,now);assert.equal(m.writes.length,0);}
});
test('Company booking workflow is kept separate',async()=>{const m=mock({company:true});await closeClubMatchDays(m.db,now);assert.equal(m.writes.length,0);});
