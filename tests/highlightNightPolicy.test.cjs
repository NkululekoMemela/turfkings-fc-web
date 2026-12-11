const test=require('node:test'),assert=require('node:assert/strict');
const {recentRecordedMatches}=require('../functions/highlightNightPolicy.cjs');
const now=Date.parse('2026-12-11T12:00:00+02:00');
test('Only completed recorded matches inside the 24-hour window qualify',()=>{
 const state={seasons:[{seasonId:'s',matchType:'FRIENDLY',liveMatchDraft:{videoHighlightsMatchId:'recent',completedAtISO:'2026-12-10T21:00:00+02:00',status:'completed'},results:[{videoHighlightsMatchId:'old',completedAtISO:'2026-12-09T21:00:00+02:00'},{videoHighlightsMatchId:'future',completedAtISO:'2026-12-12T21:00:00+02:00'},{videoHighlightsMatchId:'only-uploaded',createdAtISO:new Date(now).toISOString()}]}]};
 const rows=recentRecordedMatches(state,{kind:'club',ownerId:'c',now});assert.deepEqual(rows.map(r=>r.matchId),['recent']);assert.equal(rows[0].matchType,'FRIENDLY');
});
test('Field records derive their canonical match ID without treating scheduled games as completed',()=>{
 const state={id:'season',results:[{fixtureId:'one',completedAtMs:now-1000}],fixtures:[{fixtureId:'not-played',scheduledAt:new Date(now).toISOString()}]};
 assert.deepEqual(recentRecordedMatches(state,{kind:'field',ownerId:'venue',now}).map(r=>r.matchId),['venue__venue__season__one']);
});
