import test from 'node:test';import assert from 'node:assert/strict';
import {signupMatrixWeeks,signupWeekKickoff,effectiveSignupSettings,getMatchStartTimeForWeek} from '../src/core/clubSignupCalendar.mjs';
import {clubBrowseMode} from '../src/core/clubBrowseMode.mjs';
const now=new Date('2026-12-08T12:00:00+02:00');
const settings={weeklyDay:3,weeklyStartTime:'17:30',challenge:{enabled:false}};
test('Preview and matrix use January override instead of next weekly banner date',()=>{
 const options=effectiveSignupSettings({settings,booking:{signupMonthOverride:'2027-01'},weeklyText:'Wednesdays · 17:30'});
 const weeks=signupMatrixWeeks({settings:options,now});assert.equal(weeks[0].id,'2027-01-06');assert.equal(signupWeekKickoff(weeks[0],options),Date.parse('2027-01-06T17:30:00+02:00'));
});
test('Blocked December dates are excluded from the same matrix selector',()=>{
 const weeks=signupMatrixWeeks({settings,blockedDates:['2026-12-09','2026-12-16'],now});assert.equal(weeks[0].id,'2026-12-23');
});
test('Exhibition date and proposed kickoff take precedence over weekly time',()=>{
 const fixtures=[{fixtureId:'challenge-1',source:'club_challenge',status:'accepted',proposedDate:'2026-12-10',proposedKickoff:'19:45'}];
 const weeks=signupMatrixWeeks({settings,fixtures,blockedDates:['2026-12-09'],now});assert.equal(weeks[0].fixtureId,'challenge-1');assert.equal(getMatchStartTimeForWeek(weeks[0],settings),'19:45');assert.equal(signupWeekKickoff(weeks[0],settings),Date.parse('2026-12-10T19:45:00+02:00'));
});
test('Cancelled and invalid exhibition fixtures cannot become the next match',()=>{
 const fixtures=[{source:'club_challenge',status:'cancelled',proposedDate:'2026-12-08'},{source:'club_challenge',status:'accepted',proposedDate:'bad'}];assert.equal(signupMatrixWeeks({settings,fixtures,now})[0].id,'2026-12-09');
});
test('Viewer browsing never changes published mode; admins retain their settings',()=>{
 for(const canManage of [true,false]){
  const choice={clubId:'club',uid:'user',published:'FRIENDLY',value:'LEAGUE'};
  assert.equal(clubBrowseMode({published:'FRIENDLY',choice,clubId:'club',uid:'user',canManage}),canManage?'FRIENDLY':'LEAGUE');assert.equal(choice.published,'FRIENDLY');
  assert.equal(clubBrowseMode({published:'FRIENDLY',choice,clubId:'other',uid:'user',canManage}),'FRIENDLY');
 }
});
test('Planning the browsed mode compares with published mode and opens the protected change dialog',async()=>{
 const {readFileSync}=await import('node:fs');const source=readFileSync(new URL('../src/pages/LandingPage.jsx',import.meta.url),'utf8');
 const start=source.indexOf('  const requestProtectedFormatChange = (change) => {');const end=source.indexOf('\n  const requestMatchTypeChange',start);
 const body=source.slice(start,end).replace('const requestProtectedFormatChange =','return');
 const calls=[];const handler=new Function('canSeeCaptainStyleControls','publishedMatchType','resolvedMatchType','resolvedGameFormat','resolvedLeagueMode','normalizeMatchMode','setPendingGameFormat','setFormatCode','setFormatError','setShowFormatModal',body)(true,'FRIENDLY','LEAGUE','5_V_5','round_robin',v=>v,v=>calls.push(v),()=>{},()=>{},v=>calls.push(v));
 handler({kind:'matchType',value:'LEAGUE'});assert.equal(calls[0].value,'LEAGUE');assert.equal(calls[1],true);
});
