const test=require('node:test'),assert=require('node:assert/strict');
const {nextFieldMatchNotice:label}=require('../functions/nextFieldMatchNotice.cjs');
const fixture=(id,time,clubAId='a')=>({id,status:'scheduled',clubAId,clubBId:'b',matchDayId:'day',scheduledLocal:'2026-12-14T'+time});
test('next reminder uses this Club and first kickoff in South African local time',()=>{
 const season={fixtures:[fixture('late','20:00'),fixture('other','17:00','c'),fixture('first','18:50')]};
 assert.match(label(season,'a','day'),/Mon, 14 Dec 2026 · 18:50 SAST/);
 assert.equal(season.fixtures[0].id,'late');
});
test('completed and live fixtures are excluded and match-day selection stays scoped',()=>{
 const season={fixtures:[{...fixture('old','17:00'),status:'completed'},fixture('live','18:00'),fixture('next','19:00')],liveMatches:{live:{status:'live'}}};
 assert.match(label(season,'a','day'),/19:00 SAST/);assert.equal(label(season,'a','other-day'),'');
});
test('missing dates or kickoff times are marked TBC rather than invented',()=>{
 assert.equal(label({fixtures:[{...fixture('one','18:00'),scheduledLocal:''}]},'a'),'Date TBC · Kickoff TBC');
 assert.match(label({matchDays:[{id:'day',dateLocal:'2026-12-14'}],fixtures:[{...fixture('one','18:00'),scheduledLocal:''}]},'a'),/14 Dec 2026 · Kickoff TBC/);
 assert.equal(label({fixtures:[]},'a'),'');
});
