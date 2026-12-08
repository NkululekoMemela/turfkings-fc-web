import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {clubMatchIsLive,clubViewerMatch,clubViewerSeconds,clubCompletedMatchView} from '../src/core/clubCompletedMatchView.mjs';
const now=Date.parse('2026-12-08T12:00:00Z');
const live={matchType:'LEAGUE',isFinished:false,createdAt:{seconds:now/1000-600},lastUpdated:{seconds:now/1000},teamAId:'a',teamBId:'b',secondsLeft:290};
const archived={...live,isFinished:true,status:'completed',secondsLeft:0,_playedSortTime:now-86400000};
test('Viewer clock is the published value, never elapsed local viewing time',()=>{
 assert.equal(clubViewerSeconds(live),290);
 assert.equal(clubViewerSeconds(live),290);
 assert.equal(clubViewerSeconds({...live,secondsLeft:287}),287);
 assert.equal(clubViewerSeconds({...live,running:false,secondsLeft:123}),123);
 assert.equal(clubViewerSeconds({...live,secondsLeft:0}),0);
 assert.equal(clubViewerSeconds(archived),null);
 assert.equal(clubViewerSeconds({...live,secondsLeft:undefined}),null);
});
test('Friendly never displays the league live or completed document',()=>{
 assert.equal(clubViewerMatch({current:live,mode:'FRIENDLY',now}),null);
 const friendly={...archived,matchType:'FRIENDLY'};
 assert.equal(clubViewerMatch({current:live,completed:friendly,mode:'FRIENDLY',now}),friendly);
 assert.equal(clubViewerMatch({current:archived,mode:'FRIENDLY',now}),null);
});
test('Old unfinished document cannot revive a historical match',()=>{
 const stale={...live,createdAt:{seconds:now/1000-86400},lastUpdated:{seconds:now/1000-86400}};
 assert.equal(clubMatchIsLive(stale,{mode:'LEAGUE',now}),false);
 assert.equal(clubViewerMatch({current:stale,completed:archived,mode:'LEAGUE',now}),archived);
});
test('Matching live referee state takes priority and transitions to FT',()=>{
 assert.equal(clubViewerMatch({current:live,completed:archived,mode:'LEAGUE',now}),live);
 const finished={...live,isFinished:true,finalSummary:{goalsA:2,goalsB:1}};
 assert.equal(clubViewerMatch({current:finished,completed:archived,mode:'LEAGUE',now}),finished);
 assert.equal(clubViewerSeconds(finished),null);
});
test('Regulation time zero stays live until the final whistle',()=>{
 assert.equal(clubMatchIsLive({...live,timeUp:true,secondsLeft:0},{mode:'LEAGUE',now}),true);
});
test('Archived scores, events, clip identifiers and date are retained at FT',()=>{
 const result={matchType:'FRIENDLY',goalsA:3,goalsB:2,matchNo:4,teamAId:'a',teamBId:'b',videoHighlightsMatchId:'original',events:[{id:'g',type:'goal'}]};
 const completed=clubCompletedMatchView({result,dateLabel:'Wed, 25 Nov 2026',time:now-86400000,teams:[]});
 assert.equal(completed.isFinished,true);assert.equal(completed.videoHighlightsMatchId,'original');
 assert.equal(completed.events[0].id,'g');assert.equal(completed.dateLabel,'Wed, 25 Nov 2026');assert.deepEqual(completed.finalSummary,{goalsA:3,goalsB:2});
});
test('Spectator page has no local clock and still subscribes when displaying history',()=>{
 const s=readFileSync(new URL('../src/pages/SpectatorPage.jsx',import.meta.url),'utf8');
 assert(!s.includes('setInterval('));assert(!s.includes('setLocalSecondsLeft'));
 assert(s.includes('clubViewerSeconds(displayMatchDoc)'));assert(!s.includes('if (external || completedMatchView)'));
 const app=readFileSync(new URL('../src/App.jsx',import.meta.url),'utf8');
 const a=app.indexOf('  const handleGoToLiveAsSpectator = async'),b=app.indexOf('  const handleGoToSquads',a);const handler=app.slice(a,b);
 assert(handler.includes('mode:matchType'));assert(!handler.includes('liveMode'));
 assert(!handler.includes('setRunning'));assert(!handler.includes('setSecondsLeft'));
});
