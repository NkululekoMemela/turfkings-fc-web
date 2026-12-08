import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
const app=readFileSync(new URL('../src/App.jsx',import.meta.url),'utf8');
const landing=readFileSync(new URL('../src/pages/LandingPage.jsx',import.meta.url),'utf8');
test('Blocked start clicks only give feedback and never start a match or exhibition',()=>{
 const a=landing.indexOf('  const handleStartMatchClick ='),b=landing.indexOf('  const canSeeCaptainStyleControls',a);
 let starts=0,nudges=0;
 const create=new Function('canStartMatch','startGate','onBlockedStart','nextExhibition','onOpenExhibition','onStartMatch',landing.slice(a,b).replace('const handleStartMatchClick =','return'));
 create(true,{allowed:false},()=>nudges++,{fixtureId:'x'},()=>starts++,()=>starts++)();assert.equal(starts,0);assert.equal(nudges,1);
 create(true,{allowed:true},()=>nudges++,null,()=>starts++,()=>starts++)();assert.equal(starts,1);
});
test('Both roles can open the end-day summary; repeated blocked attempts reveal useful guidance',()=>{
 assert(landing.includes('blockedStartAttempts>1'));assert(landing.includes('club-match-readiness--blocked'));assert(landing.includes('aria-disabled={startGate?!startGate.allowed:undefined}'));
 const start=app.slice(app.indexOf('  const handleStartMatch ='),app.indexOf('  const handleGoToLiveAsSpectator ='));
 assert(start.indexOf('if(!clubStartGate.allowed)')<start.indexOf('const startContext ='));
 const open=app.slice(app.indexOf('  const openBackupModal ='),app.indexOf('  const closeBackupModal'));
 assert(open.includes('if (!canStartMatch)'));assert(open.includes('friendlyMatchDayHistory'));assert(app.includes('clubDayRecap&&canStartMatch&&page!==PAGE_VENUE_ENTRY'));
});
test('Live Field routes hide both ribbon and bottom navigation for all roles and practice',()=>{
 const frame=readFileSync(new URL('../src/components/FieldPageFrame.jsx',import.meta.url),'utf8');
 assert(frame.includes('const isRefereeView=["live","liveSpectator"].includes(page);'));
 assert(app.includes('!["live","liveSpectator"].includes(fieldNav.page) &&'));
 const entry=readFileSync(new URL('../src/pages/VenueEntryPage.jsx',import.meta.url),'utf8');assert(entry.includes('const requestedPage = fieldSessionChoice === "practice" ? practicePage : venuePage;'));
});
test('A stale client cannot replace an automatically closed official match day',async()=>{
 const s=readFileSync(new URL('../src/storage/firebaseRepository.js',import.meta.url),'utf8');
 const a=s.indexOf('    const payload={state:cleanedState'),b=s.indexOf('\n\n    console.log("[FIREBASE SAVE V2] success")',a);
 const execute=new Function('cleanedState','clubId','dataScope','ref','db','setDoc','runTransaction',`return (async()=>{${s.slice(a,b)}})();`);
 const cloud={lastAutoClosedMatchDay:{id:'s__yesterday'}};let writes=0;
 const transaction={get:async()=>({data:()=>({state:cloud})}),set:()=>writes++};
 await assert.rejects(execute({},'club',{}, {},{},()=>writes++,async(db,fn)=>fn(transaction)),e=>e.code==='club/match-day-closed'&&e.latestClubState===cloud);
 assert.equal(writes,0);
 await execute(cloud,'club',{}, {},{},()=>writes++,async(db,fn)=>fn(transaction));assert.equal(writes,1);
 await execute({},'club',{environment:'practice'}, {},{},()=>writes++,()=>{throw Error('Practice touched official lock');});assert.equal(writes,2);
});
