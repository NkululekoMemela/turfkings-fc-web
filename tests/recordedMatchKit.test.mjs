import test from 'node:test';import assert from 'node:assert/strict';
import {captureKitAppearance,recordedMatchKit,kitColour} from '../src/core/recordedMatchKit.mjs';
const result={fixtureId:'f',teamAId:'a',teamBId:'b'};
const player={playerId:'alex',name:'Alex One'};
test('Verified match-day appearance preserves the selected colour and individual bibs',()=>{
 const team={teamColorHex:'#2563eb',players:[{sourcePlayerId:'alex',fullName:'Alex One',bibColor:'Gold'}]},verified={players:[{key:'alex',name:'Alex One',number:9}]};
 const before=structuredClone(team),appearance=captureKitAppearance(team,verified);
 assert.equal(appearance.color,'#2563eb');assert.equal(appearance.players[0].color,'#d4af37');assert.deepEqual(team,before);
 assert.equal(captureKitAppearance(team,verified,{teamColorHex:'#dc2626'}).players[0].color,'#dc2626');
});
test('Archived snapshot supplies the historical colour without consulting current club kit',()=>{
 const snapshot={kitAppearance:{color:'#2563eb',players:[{key:'alex',name:'Alex One',color:'#d4af37'}]}};
 assert.deepEqual(recordedMatchKit({result,clubId:'a',snapshot,player}),{color:'#d4af37',known:true});
});
test('Matching completed match can recover historical colours from the worn bib or final override',()=>{
 const saved={fixtureId:'f',status:'completed',paidSquads:{a:[{sourcePlayerId:'alex',bibColor:'Orange'}]}};
 assert.equal(recordedMatchKit({result,clubId:'a',player,recordedMatch:saved}).color,'#f97316');
 saved.matchTeamColorOverrides={a:{teamColorHex:'#ffffff'}};
 assert.equal(recordedMatchKit({result,clubId:'a',player,recordedMatch:saved}).color,'#ffffff');
});
test('A different fixture, live match or another club cannot provide a player’s historical kit',()=>{
 for(const saved of [{fixtureId:'other',status:'completed',matchTeamColorDefaults:{a:'Red'}},{fixtureId:'f',status:'live',matchTeamColorDefaults:{a:'Red'}},{fixtureId:'f',status:'completed',paidSquads:{b:[{sourcePlayerId:'alex',bibColor:'Red'}]}}]){
  assert.deepEqual(recordedMatchKit({result,clubId:'a',player,recordedMatch:saved}),{color:'#94a3b8',known:false});
 }
});
test('A verified home or away choice is used when saved',()=>{
 const snapshot={kitChoice:'away',homeColor:'#ffffff',awayColor:'#000000'};
 assert.equal(recordedMatchKit({result,clubId:'a',snapshot,player}).color,'#000000');
});
test('Missing or invalid historical colours stay neutral rather than inventing match-day colours',()=>{
 assert.equal(kitColour('url(bad)'), '');assert.equal(kitColour('#bad'),'');assert.equal(kitColour('Blue'),'#38bdf8');
 assert.equal(recordedMatchKit({result,clubId:'a',snapshot:{kitAppearance:{color:'bad'}},player}).known,false);
});
