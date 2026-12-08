import test from 'node:test';
import assert from 'node:assert/strict';
import {clubHighlightMode, partitionMatchHighlights} from '../src/core/highlightFixtures.mjs';

test('Friendly and mini-league clips use their saved competition, including historical IDs', () => {
  assert.equal(clubHighlightMode({matchType:'FRIENDLY'}), 'FRIENDLY');
  assert.equal(clubHighlightMode({matchContext:{matchType:'MINI_LEAGUE'}}), 'LEAGUE');
  assert.equal(clubHighlightMode({matchId:'friendly__5v5__2026-11-04'}), 'FRIENDLY');
  assert.equal(clubHighlightMode({matchId:'league__s1__match_1__a_vs_b'}), 'LEAGUE');
  assert.equal(clubHighlightMode({matchType:'EXHIBITION'}), 'FRIENDLY');
});

test('Legacy fixture metadata resolves a clip without using the current club mode', () => {
  const fixtures=[{matchId:'old-game',matchType:'FRIENDLY'}];
  assert.equal(clubHighlightMode({matchId:'old-game'},fixtures), 'FRIENDLY');
  assert.equal(clubHighlightMode({matchId:'old-league'},[],[{id:'old-league',matchType:'LEAGUE'}]), 'LEAGUE');
  assert.equal(clubHighlightMode({matchId:'unknown'},fixtures), 'UNSORTED');
  assert.equal(clubHighlightMode({}), 'UNSORTED');
  assert.equal(clubHighlightMode({matchId:'old-game'},fixtures,[{id:'old-game',matchType:'LEAGUE'}]), 'UNSORTED');
});

test('Scoping both feed sources keeps old throwbacks and archived winners out of the other competition', () => {
  const clips=[
    {id:'f',matchId:'friendly__5v5__2026-11-04',mediaUrl:'f.mp4',matchDate:'2026-11-04'},
    {id:'l',matchId:'league__s1__match_1',mediaUrl:'l.mp4',matchDate:'2026-11-04'},
    {id:'u',mediaUrl:'u.mp4'},
  ];
  const archives=clips.map(clip=>({...clip,id:clip.id+'winner',weeklyWinner:true}));
  for(const [mode,expected] of [['FRIENDLY','f'],['LEAGUE','l'],['UNSORTED','u']]) {
    const scoped=clips.filter(clip=>clubHighlightMode(clip)===mode);
    const saved=archives.filter(clip=>clubHighlightMode(clip)===mode);
    assert.deepEqual(scoped.map(clip=>clip.id),[expected]);
    assert.deepEqual(saved.map(clip=>clip.id),[expected+'winner']);
    const {current,throwbacks}=partitionMatchHighlights(scoped,saved,{now:Date.parse('2026-12-08T10:00:00Z')});
    assert.equal(current.length,0);
    assert.deepEqual(throwbacks.map(clip=>clip.id),[expected]);
  }
});


test('Captured match identity takes precedence over an unrelated upload view; ordinary uploads keep their side', () => {
  assert.equal(clubHighlightMode({matchId:'league__s1__match_2',matchType:'FRIENDLY',uploadedInMode:'FRIENDLY'}),'LEAGUE');
  assert.equal(clubHighlightMode({matchId:'friendly__5v5__2026-11-04',matchType:'LEAGUE'}),'FRIENDLY');
  assert.equal(clubHighlightMode({matchId:'legacy-unassigned',uploadedInMode:'LEAGUE'}),'LEAGUE');
  assert.equal(clubHighlightMode({matchId:'legacy-unassigned',matchType:'FRIENDLY'}),'FRIENDLY');
});
