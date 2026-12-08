import test from 'node:test';import assert from 'node:assert/strict';
import {latestClubMatch,matchDateLabel} from '../src/core/clubMatchPreview.mjs';
const result={matchType:'LEAGUE',teamAId:'france',teamBId:'brazil',goalsA:2,goalsB:1};
test('Archive time 16:14 never masquerades as the historical kickoff',()=>{
 const p=latestClubMatch({mode:'LEAGUE',leagueHistory:[{createdAt:'2026-11-11T14:14:00Z',results:[result]}]});
 assert.equal(p.dateLabel,'');
});
test('Save time and ambiguous legacy video dates never become a playing date',()=>{
 for(const key of ['createdAt','completedAtISO']){
  const p=latestClubMatch({mode:'LEAGUE',results:[{...result,[key]:'2026-11-11T14:14:00Z'}]});
  assert.equal(p.dateLabel,'');
 }
});
test('Explicit recorded kickoff overrides later save times and preserves SAST',()=>{
 const p=latestClubMatch({mode:'LEAGUE',results:[{...result,kickoffAt:'2026-11-11T17:30:00+02:00',createdAt:'2026-11-12T10:00:00Z',videoHighlightsMatchDate:'2026-11-11T14:14:00Z'}]});
 assert.match(p.dateLabel,/11 Nov 2026 · 17:30 SAST/);
});
test('An explicit start timestamp is valid, while missing times remain absent',()=>{
 assert.match(latestClubMatch({mode:'LEAGUE',results:[{...result,startedAtISO:'2026-11-11T18:00:00+02:00'}]}).dateLabel,/18:00 SAST/);
 assert.equal(latestClubMatch({mode:'LEAGUE',results:[result]}).dateLabel,'');
});
test('Upcoming signup dates still retain their known kickoff time',()=>{
 assert.match(matchDateLabel('2027-01-20T17:30:00+02:00'),/20 Jan 2027 · 17:30 SAST/);
});

test('Explicit past played date is displayed without inventing a kickoff',()=>{
 const p=latestClubMatch({mode:'LEAGUE',now:Date.parse('2026-12-08T12:00:00+02:00'),results:[{...result,playedDate:'2026-11-11'}]});
 assert.match(p.dateLabel,/11 Nov 2026/);assert.doesNotMatch(p.dateLabel,/:|SAST/);
});
test('Future and invalid playing dates remain blank; scoreline remains available',()=>{
 const now=Date.parse('2026-12-08T12:00:00+02:00');
 for(const dates of [{kickoffAt:'2026-12-09T17:30:00+02:00'},{playedDate:'2027-01-01'},{playedDate:'2026-02-30'}]){
  const p=latestClubMatch({mode:'LEAGUE',now,results:[{...result,...dates}]});assert.equal(p.dateLabel,'');assert.equal(p.result.goalsA,2);
 }
});

test('Historical preview restores the containing match-day date used by Stats',()=>{
 const now=Date.parse('2026-12-08T12:00:00+02:00');
 const p=latestClubMatch({mode:'LEAGUE',now,leagueHistory:[
  {id:'2026-11-11',createdAt:'2026-12-01T14:14:00Z',results:[result]}
 ]});
 assert.match(p.dateLabel,/11 Nov 2026/);
 assert.doesNotMatch(p.dateLabel,/16:14|SAST|:/);
});
test('Friendly IDs and Stats metadata retain the playing day',()=>{
 const now=Date.parse('2026-12-08T12:00:00+02:00');
 for(const fields of [
  {matchDayId:'2026-11-11'},
  {_tkMatchDayId:'friendly_5v5_2026-11-11'}
 ]){
  const p=latestClubMatch({mode:'LEAGUE',now,results:[{...result,...fields}]});
  assert.match(p.dateLabel,/11 Nov 2026/);
 }
});
test('Latest result follows playing dates rather than later archive saves',()=>{
 const p=latestClubMatch({mode:'LEAGUE',leagueHistory:[
  {id:'2026-11-11',createdAt:'2026-12-07T14:00:00Z',results:[{...result,goalsA:8}]},
  {id:'2026-11-18',createdAt:'2026-11-18T18:00:00Z',results:[result]}
 ]});
 assert.match(p.dateLabel,/18 Nov 2026/);
 assert.equal(p.result.goalsA,2);
});

 test('Legacy dev result shows its recorded date without inventing kickoff',()=>{
  const now=Date.parse('2026-12-08T12:00:00Z');
  const p=latestClubMatch({mode:'LEAGUE',now,results:[{...result,videoHighlightsMatchDate:'2026-11-11T14:14:44.931Z'}]});
  assert.match(p.dateLabel,/^Wed, 11 Nov 2026$/);
  assert.doesNotMatch(p.dateLabel,/16:14|SAST/);
  const archived=latestClubMatch({mode:'LEAGUE',now,leagueHistory:[{id:'2026-11-09',results:[{...result,videoHighlightsMatchDate:'2026-11-11T14:14:44.931Z'}]}]});
  assert.match(archived.dateLabel,/9 Nov 2026/);assert.doesNotMatch(archived.dateLabel,/Recorded/);
 });
