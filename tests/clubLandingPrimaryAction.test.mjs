import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {clubCompletedMatchView,clubMatchIsLive} from '../src/core/clubCompletedMatchView.mjs';

const preview={result:{matchType:'LEAGUE',matchNo:2,teamAId:'a',teamBId:'b',goalsA:2,goalsB:1},teams:[{id:'a',label:'France'},{id:'b',label:'Brazil'}],events:[{id:'g',type:'goal',teamId:'a',scorer:'Scorer',matchNo:2}]};
function handler(context){
 const source=readFileSync(new URL('../src/App.jsx',import.meta.url),'utf8');const a=source.indexOf('  const handleGoToLiveAsSpectator = async'),b=source.indexOf('\n  const handleGoToSquads',a);
 return new Function('context','with(context){'+source.slice(a,b).replace('const handleGoToLiveAsSpectator =','return')+'}')(context);
}
function context(match=null){
 const calls={views:[],pages:[]};return {MATCH_TYPE:{FRIENDLY:'FRIENDLY',LEAGUE:'LEAGUE'},calls,safeV2ForStats:null,matchDayHistory:[],friendlyMatchDayHistory:[],results:[],allEvents:[],clubViewerKey:'scope',clubViewerKeyRef:{current:'scope'},setClubCompletedView:v=>calls.views.push(v),browsedExhibition:null,canStartMatch:false,clubChallengesEnabled:false,isPracticeMode:false,hasLiveMatch:false,running:false,activeClubId:'club',authUser:{uid:'u'},setPage:v=>calls.pages.push(v),PAGE_LANDING:'home',PAGE_LIVE:'live',PAGE_SPECTATOR:'spectator',getDoc:async()=>({exists:()=>Boolean(match),data:()=>match}),getScopedMatchDoc:()=>({}),db:{},footballDataScope:{},liveMatchDraft:null,publishedMatchType:'LEAGUE',matchType:'LEAGUE',clubCompletedMatchView,clubMatchIsLive,normalizeMatchMode:v=>v};
}
test('Landing viewer action opens the existing match viewer and never routes to Stats',async()=>{
 const source=readFileSync(new URL('../src/pages/LandingPage.jsx',import.meta.url),'utf8');const a=source.indexOf('  const handleSpectatorLiveClick = () => {'),b=source.indexOf('\n  const handleStartMatchClick',a);
 let received;new Function('nextExhibition','onGoToLiveAsSpectator','latestMatch',source.slice(a,b).replace('const handleSpectatorLiveClick =','return'))(null,p=>received=p,preview)();assert.equal(received,preview);
 assert(!source.slice(a,b).includes('onGoToStats'));
});
test('No live game opens the selected completed result with full score and events',async()=>{
 const ctx=context();await handler(ctx)(preview);assert.equal(ctx.calls.pages.at(-1),'spectator');const selected=ctx.calls.views.at(-1);assert.equal(selected.match.isFinished,true);assert.deepEqual(selected.match.finalSummary,{goalsA:2,goalsB:1});assert.equal(selected.match.events[0].id,'g');assert.equal(selected.match.teamASnapshot.label,'France');
});
test('Viewer navigation stays in the selected mode even with another live mode',async()=>{
 const ctx=context({isFinished:false,matchType:'FRIENDLY',teamAId:'dark',teamBId:'light'});await handler(ctx)(preview);assert.equal(ctx.calls.views.at(-1).match.isFinished,true);assert.equal(ctx.calls.views.at(-1).mode,'LEAGUE');assert.equal(ctx.calls.pages.at(-1),'spectator');
});
test('Role or club changes during a live check cannot navigate the new session',async()=>{
 const ctx=context();ctx.clubViewerKeyRef.current='different';await handler(ctx)(preview);assert.equal(ctx.calls.pages.length,0);assert.equal(ctx.calls.views.length,1);
});
test('Admin primary action remains Start Match independently of the preview state',()=>{
 const source=readFileSync(new URL('../src/pages/LandingPage.jsx',import.meta.url),'utf8');assert(source.includes('{canStartMatch ? ('));
 const a=source.indexOf('  const handleStartMatchClick = () => {'),b=source.indexOf('\n  const canSeeCaptainStyleControls',a);let started=0;
 new Function('canStartMatch','nextExhibition','onStartMatch','startGate','onBlockedStart',source.slice(a,b).replace('const handleStartMatchClick =','return'))(true,null,()=>started++,null,()=>{})();assert.equal(started,1);
});
test('Completed view uses its own archived events, never another match’s events',()=>{
 const history=[{id:'2026-11-11',results:[preview.result],allEvents:[...preview.events,{id:'other',matchNo:3,type:'goal'}]}];const view={...preview,events:undefined};assert.equal(clubCompletedMatchView(view,history).events[0].id,'g');assert.equal(clubCompletedMatchView(view,history).events.length,1);
});
