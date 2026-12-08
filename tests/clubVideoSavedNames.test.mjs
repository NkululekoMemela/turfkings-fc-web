import test from 'node:test';
import assert from 'node:assert/strict';
import {clubHighlightResults,clubHighlightFixtureOptions} from '../src/core/highlightFixtures.mjs';

test('Video folders use saved team identities instead of internal season IDs',()=>{
 const a='2026-S7-team-3',b='2026-S7-team-1';
 const season={seasonId:'2026-S7',teams:[],matchDayHistory:[{id:'2026-11-25',teams:[
   {id:a,label:'Team 3',teamIdentity:{name:'Inter Milan'}},
   {id:b,label:'Team 1',teamIdentity:{name:'Barcelona'}}
 ],results:[{teamAId:a,teamBId:b,teamALabel:a,teamBLabel:b,matchNo:1,goalsA:2,goalsB:0,videoHighlightsMatchId:'league__s7__m1'}]}]};
 const results=clubHighlightResults([season]);
 assert.equal(results[0].label,'Inter Milan vs Barcelona');
 const fixtures=clubHighlightFixtureOptions([{id:'clip',matchId:'league__s7__m1',teamAId:a,teamBId:b,teamAName:a,teamBName:b}],[],()=>'', '',results);
 assert.equal(fixtures[0].label,'Inter Milan vs Barcelona');
 assert.equal(fixtures[0].goalsB,0);
});
