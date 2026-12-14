const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const esbuild=require('esbuild');
const code=esbuild.buildSync({entryPoints:[path.resolve(__dirname,'../src/core/clubIdentity.js')],bundle:true,write:false,platform:'node',format:'cjs',loader:{'.png':'empty','.jpeg':'empty','.jpg':'empty'}}).outputFiles[0].text;
const moduleData={exports:{}};Function('module','exports',code)(moduleData,moduleData.exports);const {buildClubIdentity}=moduleData.exports;
test('A real Club ID, branding and booking context survive repeated identity construction',()=>{
 const raw={id:'ZeeLadiesA1',name:'Zee Ladies FC',weeklyPlayTime:'Monday 17:00',schedule:{weeklyPlayTime:'Monday 17:00'},branding:{logoUrl:'https://example.test/crest.png'},bookingSettings:{maxPlayers:10},paymentSettings:{collectionMethod:'external'}};
 const once=buildClubIdentity(raw),twice=buildClubIdentity(once);
 for(const value of [once,twice]){assert.equal(value.id,raw.id);assert.equal(value.name,raw.name);assert.equal(value.logoUrl,raw.branding.logoUrl);assert.equal(value.weeklyPlayTime,'Monday 17:00');assert.equal(value.bookingSettings.maxPlayers,10);assert.equal(value.paymentSettings.collectionMethod,'external');}
 assert.throws(()=>buildClubIdentity({id:'../wrong'}),/Invalid Club ID/);
});
test('Accept resolves and stores the host identity before opening its signup page',async()=>{
 const fs=require('node:fs'),source=fs.readFileSync(path.resolve(__dirname,'../src/App.jsx'),'utf8');
 const start=source.indexOf('  const clubNavigationEpoch='),end=source.indexOf('  const [highlightNightFocus',start),fragment=source.slice(start,end);
 const club={id:'ZeeLadiesA1',name:'Zee Ladies FC'},identity={uid:'me',clubId:club.id,role:'player'},order=[];
 const handlers=Function('useRef','loadClubEntry','buildClubIdentity','ensureIdentityShape','window','getIdentityStorageKey','setSelectedHomeClub','setIdentity','setSessionMode','writeSessionModeIntent','setShowSessionSelector','setSignupInvitationFocus','setPage','PAGE_MATCH_SIGNUP',fragment+';return {openExistingGuestHost};')(
  ()=>({current:0}),async()=>({club,identity}),value=>value,value=>value,
  {localStorage:{setItem:(key,value)=>{assert.equal(key,club.id);assert.equal(JSON.parse(value).clubId,club.id);order.push('saved')}}},value=>value,
  value=>{assert.equal(value.name,club.name);order.push('club')},value=>{assert.equal(value.role,'player');order.push('identity')},()=>{},()=>{},()=>{},
  value=>{assert.equal(value.matchDayId,'2026-12-14');order.push('date')},page=>{assert.equal(page,'signup');order.push('page')},'signup');
 await handlers.openExistingGuestHost({clubId:club.id,matchDayId:'2026-12-14'});
 assert.deepEqual(order,['saved','club','identity','date','page']);
});
