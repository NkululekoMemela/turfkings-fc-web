import test from 'node:test';
import assert from 'node:assert/strict';
import {compactBoothJournal,reclaimBoothStorage} from '../src/core/fieldBoothStorage.mjs';
const photo='data:image/jpeg;base64,'+'x'.repeat(150000);
function record(){return {scope:{venueId:'v',seasonId:'s'},context:{guest:false,venue:{id:'v',name:'Field',logoUrl:photo},
 season:{id:'s',gameFormat:'5_V_5',matchSeconds:1200,matchDayHistory:[{photo}],savedLineups:{photo}},
 teams:[{id:'a',players:[{fullName:'Alice',photoData:photo}]}]},state:{status:'live',fixtureId:'f',boothEpoch:'epoch',
 liveMatchController:{uid:'ref',deviceId:'phone'},currentEvents:[{id:'goal',scorer:'Alice'}],
 paidSquads:{a:[{fullName:'Alice',jerseyNumber:0,photoData:photo}]},confirmedLineupSnapshot:{a:{positions:{p1:'Alice'}}}},
 pending:[{seq:1,sent:true,patch:{currentEvents:[{id:'goal',scorer:'Alice'}]}}],finishSummary:{goalsA:1,goalsB:0}};}
test('large display caches are excluded while offline match data and exact uploads survive',()=>{
 const original=record(),next=compactBoothJournal(original);
 assert(JSON.stringify(next).length<2500);assert(JSON.stringify(original).length>400000);
 assert.deepEqual(next.pending,original.pending);assert.deepEqual(next.finishSummary,original.finishSummary);
 assert.deepEqual(next.state.currentEvents,original.state.currentEvents);
 assert.deepEqual(next.state.confirmedLineupSnapshot,original.state.confirmedLineupSnapshot);
 assert.equal(next.state.paidSquads.a[0].jerseyNumber,0);assert.equal(next.context.season.id,'s');
 assert.equal(next.state.boothEpoch,'epoch');assert.equal(next.context.guest,false);
});
function storage(entries){const map=new Map(entries);return {map,get length(){return map.size;},key:i=>[...map.keys()][i],
 getItem:key=>map.get(key)||null,setItem:(key,value)=>map.set(key,value),removeItem:key=>map.delete(key)};}
test('quota recovery preserves live, pending-final, conflicting and review journals',()=>{
 const prefix='fanm-field-booth:project:ref:';
 const journals=[['live',record()],['finish',{...record(),pending:[]}],
 ['review:old',{...record(),pending:[],finishSummary:null,state:{...record().state,status:'completed'}}],
 ['conflict',{...record(),conflict:true,pending:[],finishSummary:null,state:{...record().state,status:'completed'}}]];
 const store=storage(journals.map(([id,r])=>[prefix+id,JSON.stringify(r)]));
 reclaimBoothStorage(store,prefix,prefix+'active');
 for(const [id,r]of journals){assert(store.map.has(prefix+id));assert.deepEqual(JSON.parse(store.getItem(prefix+id)).pending,r.pending);}
});
test('only acknowledged retired journals from the same account can be retired',()=>{
 const prefix='fanm-field-booth:project:ref:';
 const retired={...record(),pending:[],finishSummary:null,state:{...record().state,status:'completed'}};
 const store=storage([[prefix+'old',JSON.stringify(retired)],['fanm-field-booth:project:other:old',JSON.stringify(retired)],
  [prefix+'active',JSON.stringify(retired)],['unrelated-cache','keep']]);
 reclaimBoothStorage(store,prefix,prefix+'active');
 assert.equal(store.getItem(prefix+'old'),null);assert(store.getItem(prefix+'active'));
 assert(store.getItem('fanm-field-booth:project:other:old'));assert.equal(store.getItem('unrelated-cache'),'keep');
});
