import test from 'node:test';import assert from 'node:assert/strict';
import {applyFieldClubBaseline as apply} from '../src/core/fieldCardBaselines.mjs';
const card={name:'Alex',statsScore10:8,formScore10:8,overall:8,points:5,defensiveBlocks:3};
test('Club baselines populate attributes and shape overall without changing match counts',()=>{
 const result=apply(card,{clubId:'a',baselines:{a:[{targetName:'Alex',attack:4,defence:3,playmaking:5,gk:0}]}});
 assert.equal(result.attackAvg,4);assert.equal(result.defenceAvg,3);assert.equal(result.playmakingAvg,5);assert.equal(result.peerScore10,8);assert.equal(result.overall,8);assert.equal(result.defensiveBlocks,3);
});
test('baseline weighting matches the Club combination',()=>{
 const result=apply(card,{clubId:'a',baselines:{a:[{targetName:'Alex',attack:2}]}});
 assert.equal(result.formScore10,6.2);assert.equal(result.overall,6.3);
});
test('same-named opponents never inherit another Club rating',()=>{
 assert.equal(apply(card,{clubId:'b',baselines:{a:[{targetName:'Alex',attack:5}]}}),card);
});
test('an unrated or ambiguous player keeps their Field performance',()=>{
 for(const rows of [[{targetName:'Alex',attack:0}],[{targetName:'Alex',attack:5},{targetName:'Alex',attack:1}]])assert.equal(apply(card,{clubId:'a',baselines:{a:rows}}),card);
});
test('unique profile aliases resolve a canonical Club baseline',()=>{
 const result=apply(card,{clubId:'a',profiles:[{clubId:'a',shortName:'Alex',fullName:'Alexander Smith'}],baselines:{a:[{targetName:'Alexander Smith',attack:4}]}});
 assert.equal(result.attackAvg,4);
});

import {buildFieldPlayerCards} from '../src/core/fieldPlayerCards.mjs';
test('completed Field matches use only their own Club baseline and retain recorded events',()=>{
 const season={results:[{fixtureId:'m',status:'completed',teamAId:'a',teamBId:'b',winnerId:'a',goalsA:1,goalsB:0,events:[{id:'goal',teamId:'a',type:'goal',scorer:'Alex'}],confirmedLineupSnapshot:{a:{positions:{p1:'Alex'},kitNumbers:[{name:'Alex',key:'a1',number:1}]},b:{positions:{p1:'Alex'},kitNumbers:[{name:'Alex',key:'b1',number:2}]}}}]};
 const before=buildFieldPlayerCards({season});
 const after=buildFieldPlayerCards({season,baselines:{a:[{targetName:'Alex',attack:4,defence:3,playmaking:5}]}});
 const a=after.find(c=>c.clubId==='a'),b=after.find(c=>c.clubId==='b');
 assert.equal(a.attackAvg,4);assert.equal(a.defenceAvg,3);assert.equal(a.playmakingAvg,5);
 for(const field of ['goals','assists','defensiveBlocks','gamesPlayed','points','statsScore10'])assert.equal(a[field],before.find(c=>c.clubId==='a')[field]);
 assert.equal(b.peerScore10,null);assert.equal(b.overall,before.find(c=>c.clubId==='b').overall);
});
