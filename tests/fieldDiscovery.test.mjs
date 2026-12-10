import test from 'node:test';import assert from 'node:assert/strict';
import {coordinates,nearbyFields} from '../src/core/fieldDiscovery.mjs';
import {scorerPhoto,clipForGoal} from '../src/core/spectatorPlayerIdentity.mjs';
test('Unknown coordinates never become 0,0 and valid equator points remain valid',()=>{assert.equal(coordinates({latitude:null,longitude:null}),null);assert.equal(coordinates({latitude:'',longitude:''}),null);assert.deepEqual(coordinates({latitude:0,longitude:18}),{lat:0,lng:18});assert.equal(coordinates({latitude:100,longitude:18}),null);});
test('Field tiles sort by the Club address, keeping unpinned Fields available',()=>{
 const result=nearbyFields([{id:'far',name:'Far',latitude:-33.2,longitude:18.4},{id:'unknown',name:'Unpinned',city:'Cape Town'},{id:'near',name:'Near',latitude:-34,longitude:18.4}],{latitude:-34.01,longitude:18.4,city:'Cape Town'});
 assert.deepEqual(result.map(row=>row.id),['near','far','unknown']);assert(result[0].distanceKm<2);assert.equal(result[2].distanceKm,null);
});
test('Scorer photos use a stable player identity and goal clips match the event',()=>{
 const team={players:[{id:'one',name:'Sam',photoData:'sam.jpg'},{id:'two',name:'Sam',photoData:'other.jpg'}]};
 assert.equal(scorerPhoto('Sam',{playerId:'two'},team),'other.jpg');assert.equal(scorerPhoto('Missing',{},team),'');
 const goal={id:'goal-1',scorer:'Sam',timeSeconds:25};assert.equal(clipForGoal({eventId:'goal-1'},goal),true);assert.equal(clipForGoal({playerName:'Sam',timeSeconds:26},goal),true);assert.equal(clipForGoal({playerName:'Other',timeSeconds:25},goal),false);assert.equal(clipForGoal({playerName:'Sam',timeSeconds:250},goal),false);
});
