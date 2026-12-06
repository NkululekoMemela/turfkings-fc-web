const test=require('node:test'),assert=require('node:assert/strict');
const {squadColumn,squadPayload,squadText}=require('../functions/notificationSquads.cjs');
const {readableBody}=require('../functions/notificationPresentation.cjs');
test('squad columns preserve team and player order with a bounded UTF-8 payload',()=>{
 const columns=Array.from({length:8},(_,i)=>squadColumn('Team '+i,Array.from({length:12},(_,j)=>({fullName:'Player '+j+' ⚽'.repeat(10)}))));
 const json=squadPayload(columns);assert(Buffer.byteLength(json)<=1800);const result=JSON.parse(json);assert.equal(result.length,6);assert.equal(result[0].name,'Team 0');assert(result.every(c=>c.players.length<=8));
});
test('squad text remains a numbered list, never a merged paragraph',()=>{
 const columns=[squadColumn('Reds',[{shortName:'Mark'},{fullName:'Nkululeko Memela'}]),squadColumn('Blues',['Alex'])];
 assert.equal(squadText(columns),'Reds\n1. Mark\n2. Nkululeko Memela\n\nBlues\n1. Alex');
});
test('ordinary message formatting preserves line breaks and removes HTML',()=>{
 assert.equal(readableBody('<b>Match day</b>\r\n  Kickoff   18:00\n\n\nVenue'),'Match day\nKickoff 18:00\n\nVenue');
});
test('club reminder and payment destinations point to the relevant page',async()=>{
 const {notificationDestination}=await import('../src/core/notificationDestination.mjs');
 for(const [type,page] of [['match_day_player_reminder','squads'],['match_day_squads_required','squads'],['payment_confirmation','signup'],['payment_received_admin','payments']]){
  assert.deepEqual(notificationDestination({type,clubId:'club',matchDayId:'day'}),{kind:'club-page',clubId:'club',page,matchDayId:'day'});
 }
 assert.equal(notificationDestination({type:'match_day_player_reminder',clubId:'../club'}),null);
});
