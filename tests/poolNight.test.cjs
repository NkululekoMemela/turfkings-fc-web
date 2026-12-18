const test=require('node:test'),assert=require('node:assert/strict');
const {handle}=require('../functions/poolNightService.cjs');
const host={uid:'host',email_verified:true,name:'Host'},player={uid:'player',email_verified:true,name:'Alex'},other={uid:'other',email_verified:true,name:'Sam'};
function fixture(){
 const records=new Map();let queue=Promise.resolve();
 const db={collection:path=>({where:(field,operator,value)=>({limit:()=>({get:async()=>({docs:[...records].filter(([key,data])=>{if(key.split('/').length!==path.split('/').length+1||!key.startsWith(path+'/'))return false;const actual=String(field).split('.').reduce((current,key)=>current?.[key],data);return operator==='in'?value.includes(actual):actual===value;}).map(([key,data])=>({id:key.split('/').at(-1),data:()=>structuredClone(data)}))})})})}),doc:path=>({path,get:async()=>({exists:records.has(path),data:()=>structuredClone(records.get(path))}),create:async data=>{if(records.has(path))throw Object.assign(Error('exists'),{code:6});records.set(path,structuredClone(data));}}),runTransaction:fn=>{
  const result=queue.then(async()=>{const changes=[];const tx={get:async ref=>({exists:records.has(ref.path),data:()=>structuredClone(records.get(ref.path))}),set:(ref,data)=>changes.push([ref.path,structuredClone(data)])};const value=await fn(tx);for(const [key,data]of changes)records.set(key,data);return value;});queue=result.catch(()=>{});return result;
 }};return {db,records};
}
async function setup(){const f=fixture();const call=(user,body)=>handle({db:f.db,user,body});let night=await call(host,{action:'create',name:'Host',tables:2,coins:20});const update=async(user,action,fields={})=>{const result=await call(user,{action,code:night.code,revision:night.revision,...fields});if(result.pool)night=result;else night=await call(host,{action:'load',code:night.code});return result;};return {f,call,update,get night(){return night;}};}
test('verified login required, camera and anonymous identities rejected',async()=>{const {db}=fixture();for(const user of [null,{uid:'anonymous'}, {...host,email_verified:false},{...host,cameraSession:true}])await assert.rejects(handle({db,user,body:{action:'create'}}),/verified/);});
test('night owner approves a UID-bound player before any score access',async()=>{const s=await setup();const request=await s.update(player,'join',{name:'Alex',role:'admin'});assert.equal(request.membership,'pending');assert.equal(request.pool,undefined);await assert.rejects(s.update(player,'approveMember',{uid:player.uid}),/host must approve/);await s.update(host,'approveMember',{uid:player.uid});assert.equal(s.night.pool.players[1].id,player.uid);await assert.rejects(s.update(player,'settings',{tables:3,coins:20,mode:'rotation'}),/Only the night admin/);const stranger=await s.call(other,{action:'load',code:s.night.code});assert.equal(stranger.pool,undefined);assert.equal(stranger.members,undefined);});
test('every approved player can log another table; only host verifies or corrects',async()=>{const s=await setup();await s.update(player,'join');await s.update(host,'approveMember',{uid:player.uid});await s.update(other,'join');await s.update(host,'approveMember',{uid:other.uid});await s.update(host,'start',{table:1,a:host.uid,b:player.uid});const game=s.night.pool.active[0];await s.update(other,'submit',{matchId:game.id,finish:'score',scoreA:7,scoreB:3,winner:'forged'});assert.equal(s.night.pool.active.length,0);assert.equal(s.night.pool.matches[0].verification,'pending');assert.equal(s.night.pool.matches[0].winner,host.uid);assert.equal(s.night.pool.matches[0].submittedByUid,other.uid);await assert.rejects(s.update(player,'verify',{matchId:game.id}),/Only the night admin/);await assert.rejects(s.update(player,'correct',{matchId:game.id,finish:'foul',winner:player.uid}),/Only the night admin/);await s.update(host,'verify',{matchId:game.id});assert.equal(s.night.pool.matches[0].verification,'verified');await s.update(host,'correct',{matchId:game.id,finish:'score',scoreA:2,scoreB:7});assert.equal(s.night.pool.matches[0].winner,player.uid);assert.equal(s.night.audit.length,2);assert.equal(s.night.audit[1].before.scoreA,7);});
test('simultaneous result submissions cannot spend a coin twice',async()=>{const s=await setup();await s.update(player,'join');await s.update(host,'approveMember',{uid:player.uid});await s.update(host,'start',{table:1,a:host.uid,b:player.uid});const game=s.night.pool.active[0],body={action:'submit',code:s.night.code,revision:s.night.revision,matchId:game.id,finish:'score',scoreA:7,scoreB:3};const results=await Promise.allSettled([s.call(player,body),s.call(host,body)]);assert.equal(results.filter(r=>r.status==='fulfilled').length,1);const state=await s.call(host,{action:'load',code:s.night.code});assert.equal(state.pool.coins,19);assert.equal(state.pool.matches.length,1);assert.equal(state.pool.active.length,0);});
test('multiple tables reserve different players; pending verification does not block the next game',async()=>{const s=await setup();for(const uid of ['p1','p2','p3']){const u={uid,email_verified:true,name:uid};await s.update(u,'join');await s.update(host,'approveMember',{uid});}await s.update(host,'start',{table:1,a:'host',b:'p1'});await assert.rejects(s.update(host,'start',{table:2,a:'host',b:'p2'}),/available/);await s.update(host,'start',{table:2,a:'p2',b:'p3'});assert.equal(s.night.pool.active.length,2);const game=s.night.pool.active[0];await s.update(host,'submit',{matchId:game.id,finish:'foul',winner:'host'});await s.update(host,'start',{table:1,a:'host',b:'p1'});assert.equal(s.night.pool.active.length,2);assert.equal(s.night.pool.matches[0].verification,'pending');});
test('bad scores, stale setup and cross-night mutations leave records unchanged',async()=>{const s=await setup();await s.update(player,'join');await s.update(host,'approveMember',{uid:player.uid});await s.update(host,'start',{table:1,a:'host',b:'player'});const before=JSON.stringify([...s.f.records]);await assert.rejects(s.update(player,'submit',{matchId:s.night.pool.active[0].id,finish:'score',scoreA:5,scoreB:3}),/normal finish/);await assert.rejects(s.call(host,{action:'settings',code:s.night.code,revision:0,tables:1,coins:1,mode:'rotation'}),/changed/);await assert.rejects(s.call(player,{action:'submit',code:'AAAAAAAAAA',revision:1}),/not found/);assert.equal(JSON.stringify([...s.f.records]),before);});
test('only verified scores count towards shared standings and server uses identical pairing engine',async()=>{const fs=require('node:fs');assert.equal(fs.readFileSync('functions/poolEngine.mjs','utf8'),fs.readFileSync('src/core/poolTable.mjs','utf8'));const {poolStandings}=await import('../functions/poolEngine.mjs');const players=[{id:'a',name:'A'},{id:'b',name:'B'}];const games=[{a:'a',b:'b',winner:'a',scoreA:7,scoreB:3,verification:'pending'}];assert.equal(poolStandings(players,games.filter(m=>m.verification==='verified'))[0].wins,0);});
test('pool namespace is denied and excluded from the broad legacy allow rule',()=>{const rules=require('node:fs').readFileSync('firestore.rules','utf8');assert.match(rules,/match \/poolNights\/\{document=\*\*\} \{ allow read, write: if false; \}/);assert.match(rules,/&& topLevel != "poolNights"/);});

test('admin handover is atomic, UID-bound, audited and preserves every game and player',async()=>{
 const s=await setup();await s.update(player,'join');await s.update(host,'approveMember',{uid:player.uid});
 await s.update(host,'start',{table:1,a:host.uid,b:player.uid});
 const poolBefore=structuredClone(s.night.pool),code=s.night.code;
 await s.update(host,'transferAdmin',{uid:player.uid});
 assert.equal(s.night.ownerUid,player.uid);assert.deepEqual(s.night.pool,poolBefore);
 assert.equal(s.night.members[host.uid].status,'approved');
 assert.equal(s.night.audit.at(-1).previousOwnerUid,host.uid);assert.equal(s.night.audit.at(-1).nextOwnerUid,player.uid);
 await s.update(host,'settings',{tables:2,coins:20,mode:'rotation'});
 assert.equal(require('../functions/poolAdminPolicy.cjs').isAdmin(s.night,host.uid),true);
 await s.update(other,'join');await s.update(player,'approveMember',{uid:other.uid});
 const game=s.night.pool.active[0];await s.update(host,'submit',{matchId:game.id,finish:'score',scoreA:7,scoreB:3});
 await s.update(host,'verify',{matchId:game.id});assert.equal(s.night.pool.matches[0].verifiedByUid,host.uid);
 const returned=await s.call(player,{action:'load',code});assert.equal(returned.ownerUid,player.uid);
});
test('handover rejects pending, absent, foreign, self and forged or stale requests',async()=>{
 const s=await setup();await s.update(player,'join');
 await assert.rejects(s.update(host,'transferAdmin',{uid:player.uid}),/approved player/);
 await assert.rejects(s.update(host,'transferAdmin',{uid:'stranger'}),/approved player/);
 await assert.rejects(s.update(host,'transferAdmin',{uid:host.uid}),/already/);
 await s.update(host,'approveMember',{uid:player.uid});
 await assert.rejects(s.update(player,'transferAdmin',{uid:player.uid,ownerUid:player.uid}),/Only the night admin/);
 await s.update(host,'presence',{uid:player.uid,present:false});await assert.rejects(s.update(host,'transferAdmin',{uid:player.uid}),/approved player/);
 await s.update(host,'presence',{uid:player.uid,present:true});
 await assert.rejects(s.call(host,{action:'transferAdmin',code:s.night.code,revision:s.night.revision-1,uid:player.uid}),/changed/);
 assert.equal(s.night.ownerUid,host.uid);
});
test('concurrent handovers cannot create two admins',async()=>{
 const s=await setup();for(const u of [player,other]){await s.update(u,'join');await s.update(host,'approveMember',{uid:u.uid});}
 const original=s.night;
 const results=await Promise.allSettled([player,other].map(u=>s.call(host,{action:'transferAdmin',code:original.code,revision:original.revision,uid:u.uid})));
 assert.equal(results.filter(r=>r.status==='fulfilled').length,1);
 const final=await s.call(host,{action:'load',code:original.code});assert.equal(final.audit.filter(item=>item.action==='transferAdmin').length,1);assert.ok([player.uid,other.uid].includes(final.ownerUid));
});

test('saved nights recover existing sessions across devices and preserve admin handover roles',async()=>{
 const s=await setup();await s.update(player,'join');await s.update(host,'approveMember',{uid:player.uid});
 const pending=await s.update(other,'join');assert.equal(pending.membership,'pending');
 let list=await s.call(host,{action:'list',uid:'forged'});assert.equal(list.nights.length,1);assert.equal(list.nights[0].role,'admin');assert.equal(list.nights[0].code,s.night.code);assert.equal(list.nights[0].members,undefined);
 await s.update(host,'transferAdmin',{uid:player.uid});
 list=await s.call(player,{action:'list'});assert.equal(list.nights[0].role,'admin');
 list=await s.call(host,{action:'list'});assert.equal(list.nights[0].role,'admin');
 list=await s.call(other,{action:'list'});assert.equal(list.nights[0].role,'pending');
 const stranger={uid:'stranger',email_verified:true};assert.deepEqual((await s.call(stranger,{action:'list',uid:player.uid})).nights,[]);
});

test('retrying a night creation resumes the same code instead of making a duplicate league',async()=>{
 const f=fixture(),body={action:'create',name:'Host',tables:2,coins:20,requestId:'12345678-1234-1234-1234-123456789abc'};
 const first=await handle({db:f.db,user:host,body}),second=await handle({db:f.db,user:host,body});assert.equal(first.code,second.code);assert.equal([...f.records.keys()].filter(path=>path.split('/').length===2).length,1);
});

test('admin can remove a test player; ordinary players and the admin cannot remove the admin',async()=>{
 const s=await setup();await s.update(player,'join');await s.update(host,'approveMember',{uid:player.uid});
 await assert.rejects(s.update(player,'removePlayer',{uid:host.uid}),/Only the night admin/);
 await assert.rejects(s.update(host,'removePlayer',{uid:host.uid}),/creator keeps admin/);
 await s.update(host,'removePlayer',{uid:player.uid});assert.equal(s.night.pool.players.some(p=>p.id===player.uid),false);
 assert.equal(s.night.members[player.uid].status,'removed');const view=await s.call(player,{action:'load',code:s.night.code});assert.equal(view.pool,undefined);assert.equal(view.membership,'removed');
 assert.deepEqual((await s.call(player,{action:'list'})).nights,[]);
 await assert.rejects(s.update(player,'settings',{tables:2,coins:20,mode:'rotation'}),/host must approve/);
});
test('removal never deletes historical results or duplicates a reapproved player',async()=>{
 const s=await setup();await s.update(player,'join');await s.update(host,'approveMember',{uid:player.uid});await s.update(host,'start',{table:1,a:host.uid,b:player.uid});
 await assert.rejects(s.update(host,'removePlayer',{uid:player.uid}),/active game/);
 const game=s.night.pool.active[0];await s.update(player,'submit',{matchId:game.id,finish:'score',scoreA:7,scoreB:3});const history=structuredClone(s.night.pool.matches);
 await s.update(host,'removePlayer',{uid:player.uid});assert.deepEqual(s.night.pool.matches,history);assert.equal(s.night.pool.players.find(p=>p.id===player.uid).removed,true);
 const retry=await s.update(player,'join');assert.equal(retry.membership,'pending');await s.update(host,'approveMember',{uid:player.uid});assert.equal(s.night.pool.players.filter(p=>p.id===player.uid).length,1);assert.equal(s.night.pool.players.find(p=>p.id===player.uid).removed,false);assert.deepEqual(s.night.pool.matches,history);
});
test('creator retains permissions on existing transferred nights; both admins may finish the tournament',async()=>{const s=await setup();await s.update(player,'join');await s.update(host,'approveMember',{uid:player.uid});await s.update(host,'transferAdmin',{uid:player.uid});await assert.rejects(s.update(player,'removePlayer',{uid:host.uid}),/creator keeps/);const ended=await s.update(host,'endNight');assert.equal(ended.lifecycle,'ended');const legacy={ownerUid:'new',audit:[{action:'transferAdmin',previousOwnerUid:'original',nextOwnerUid:'new'}]};assert.equal(require('../functions/poolAdminPolicy.cjs').isAdmin(legacy,'original'),true);});
test('finish without scores releases table and players once; later score entry never spends a second coin',async()=>{const s=await setup();await s.update(player,'join');await s.update(host,'approveMember',{uid:player.uid});await s.update(host,'start',{table:1,a:host.uid,b:player.uid});const game=s.night.pool.active[0];await s.update(player,'finishUnscored',{matchId:game.id});assert.equal(s.night.pool.active.length,0);assert.equal(s.night.pool.coins,19);assert.equal(s.night.pool.matches[0].verification,'needsScore');await s.update(host,'start',{table:2,a:host.uid,b:player.uid});await s.update(player,'completeScore',{matchId:game.id,finish:'score',scoreA:7,scoreB:0});assert.equal(s.night.pool.coins,19);assert.equal(s.night.pool.matches[0].verification,'pending');await assert.rejects(s.update(player,'completeScore',{matchId:game.id,finish:'score',scoreA:7,scoreB:0}),/already been entered/);await s.update(host,'verify',{matchId:game.id});assert.equal(s.night.pool.active.length,1);});
test('attention inbox is returned to both admins but not other players and clean 7-0 excludes black-ball fouls',async()=>{const s=await setup();await s.update(player,'join');await s.update(host,'approveMember',{uid:player.uid});await s.update(other,'join');await s.update(host,'approveMember',{uid:other.uid});await s.update(host,'transferAdmin',{uid:player.uid});await s.update(host,'start',{table:1,a:host.uid,b:player.uid});await s.update(other,'finishUnscored',{matchId:s.night.pool.active[0].id});for(const admin of [host,player]){const list=await s.call(admin,{action:'list'});assert.equal(list.nights[0].attention.length,1);}assert.equal((await s.call(other,{action:'list'})).nights[0].attention.length,0);const {clearSevenZero}=await import('../src/core/poolAdminPolicy.mjs');assert.equal(clearSevenZero({scoreA:7,scoreB:0}),true);assert.equal(clearSevenZero({scoreA:0,scoreB:7,blackFoul:true}),false);});
test('deletion requires creator, ended night, exact typed code and fresh revision; restoration preserves results',async()=>{const s=await setup();await s.update(player,'join');await s.update(host,'approveMember',{uid:player.uid});await assert.rejects(s.update(host,'deleteNight',{confirmation:s.night.code}),/End the tournament/);await s.update(host,'transferAdmin',{uid:player.uid});await s.update(host,'endNight');await assert.rejects(s.update(player,'deleteNight',{confirmation:s.night.code}),/Only the tournament creator/);await assert.rejects(s.update(host,'deleteNight',{confirmation:'WRONG'}),/exact night code/);const before=structuredClone(s.night.pool);await s.update(host,'deleteNight',{confirmation:s.night.code});assert.equal(s.night.lifecycle,'deleted');await assert.rejects(s.update(host,'start',{table:1}),/deleted/);await s.update(host,'restoreNight');assert.equal(s.night.lifecycle,'ended');assert.deepEqual(s.night.pool,before);});
test('automatic cleanup skips active tournaments and archives completed nights only after seven days',async()=>{const s=await setup();const retention=require('../functions/poolRetention.cjs');const ref=s.f.records.get('poolNights/'+s.night.code);ref.createdAt=Date.now()-10*retention.week;assert.equal(retention.expired(ref),false);await s.update(host,'endNight');const ended=s.f.records.get('poolNights/'+s.night.code);assert.equal(retention.expired(ended),false);ended.endedAt=Date.now()-retention.week-1;const result=await retention.archive(s.f.db,s.night.code,{automatic:true});assert.equal(result.lifecycle,'deleted');const listed=await s.call(host,{action:'list'});assert.equal(listed.nights[0].deleted,true);assert.equal(listed.nights[0].canRestore,true);assert.ok(listed.nights[0].createdAt);});
test('expired recovery refuses restore and never removes payment records',async()=>{const s=await setup();await s.update(host,'endNight');await s.update(host,'deleteNight',{confirmation:s.night.code});const night=s.f.records.get('poolNights/'+s.night.code);night.deletedAt=Date.now()-8*24*3600000;night.contribution={state:'deferred',responsibleUid:host.uid};await assert.rejects(s.update(host,'restoreNight'),/recovery period/);assert.equal(s.f.records.get('poolNights/'+s.night.code).contribution.state,'deferred');});
test('a night remains active at six hours, can recover an earlier five-hour auto-close, and uses a 24-hour idle rule',async()=>{const s=await setup();const ref=s.f.records.get('poolNights/'+s.night.code),life=require('../functions/poolLifecycle.cjs');ref.createdAt=Date.now()-6*3600000;assert.equal((await life.close(s.f.db,s.night.code,{automatic:true})).lifecycle,'active');ref.lifecycle='ended';ref.endReason='inactive';ref.endedAt=Date.now();ref.unfinishedAtEnd=[];const resumed=await s.call(host,{action:'resumeNight',code:s.night.code,revision:ref.revision});assert.equal(resumed.lifecycle,'active');assert.equal(resumed.code,s.night.code);assert.equal(resumed.pool.matches.length,0);assert.equal(life.idleMs,24*3600000);});
test('verified platform super admin can join as second admin, take primary control and retain authority after handover',async()=>{
 const s=await setup(),superUser={uid:'platform',email:'nkululekolerato@gmail.com',email_verified:true,name:'Super admin'};
 await s.update(superUser,'join');await s.update(host,'approveMember',{uid:superUser.uid});
 const second=await s.update(superUser,'recoverAdmin',{mode:'second'});assert.equal(second.ownerUid,host.uid);assert.equal(second.superAdminUid,superUser.uid);assert.equal(second.canRecoverAdmin,true);
 await s.update(superUser,'settings',{tables:2,coins:20,mode:'rotation'});
 await assert.rejects(s.update(host,'removePlayer',{uid:superUser.uid}),/cannot be removed/);
 const primary=await s.update(superUser,'recoverAdmin',{mode:'primary'});assert.equal(primary.ownerUid,superUser.uid);assert.equal(primary.createdByUid,host.uid);
 await s.update(superUser,'transferAdmin',{uid:host.uid});await s.update(superUser,'settings',{tables:2,coins:20,mode:'rotation'});
});
test('normal members cannot claim platform authority and super admin must participate',async()=>{
 const s=await setup();await s.update(player,'join');await s.update(host,'approveMember',{uid:player.uid});
 await assert.rejects(s.update(player,'recoverAdmin',{mode:'primary',superAdminUid:player.uid}),/verified platform super admin/);
 await assert.rejects(s.update({...player,email:'nkululekolerato@gmail.com',email_verified:false},'recoverAdmin',{mode:'primary'}),/verified/);
 await assert.rejects(s.call({uid:'absent',email:'nkululekolerato@gmail.com',email_verified:true},{action:'recoverAdmin',code:s.night.code,revision:s.night.revision,mode:'primary'}),/host must approve/);
});

test('admin deletes a recorded match, preserving coins and other results',async()=>{
 const s=await setup();
 await s.update(player,'join');await s.update(host,'approveMember',{uid:player.uid});
 await s.update(host,'start',{table:1,a:host.uid,b:player.uid});
 const firstId=s.night.pool.active[0].id;
 await s.update(player,'submit',{matchId:firstId,finish:'score',scoreA:7,scoreB:3});
 await s.update(host,'verify',{matchId:firstId});
 await s.update(other,'join');await s.update(host,'approveMember',{uid:other.uid});
 await s.update(host,'start',{table:1,a:host.uid,b:other.uid});
 const secondId=s.night.pool.active[0].id;
 await assert.rejects(s.update(host,'deleteMatch',{matchId:secondId}),/recorded match/);
 await assert.rejects(s.update(player,'deleteMatch',{matchId:firstId}),/Only the night admin/);
 await s.update(host,'submit',{matchId:secondId,finish:'score',scoreA:3,scoreB:7});
 await s.update(host,'verify',{matchId:secondId});
 await s.update(host,'endNight');
 const before=s.night;
 await assert.rejects(s.update(host,'deleteMatch',{matchId:firstId,revision:before.revision-1}),/changed on another phone/);
 await s.update(host,'deleteMatch',{matchId:firstId});
 assert.deepEqual(s.night.pool.matches.map(m=>m.id),[secondId]);
 for(const key of ['coins','gamesSpent','coinCheckpoint'])assert.equal(s.night.pool[key],before.pool[key]);
 assert.equal(s.night.pool.players.find(p=>p.id===other.uid).joinedAtGame,0);
 assert.equal(s.night.finalStandings.find(p=>p.id===host.uid).wins,0);
 assert.equal(s.night.finalStandings.find(p=>p.id===other.uid).wins,1);
 assert.equal(s.night.audit.at(-1).before.id,firstId);
});

test('both on black: a foul counts a win at 0–0 and can correct a prior 7–0',async()=>{
 const s=await setup();
 await s.update(player,'join');await s.update(host,'approveMember',{uid:player.uid});
 await s.update(host,'start',{table:1,a:host.uid,b:player.uid});
 const matchId=s.night.pool.active[0].id;
 await s.update(player,'submit',{matchId,finish:'foul',winner:host.uid});
 assert.deepEqual(s.night.pool.matches.map(m=>[m.scoreA,m.scoreB]),[[7,0]]);
 await s.update(host,'endNight');
 await s.update(host,'correct',{matchId,finish:'bothBlackFoul',winner:host.uid});
 const [m]=s.night.pool.matches;
 assert.deepEqual([m.scoreA,m.scoreB,m.winner,m.blackBall,m.blackFoul],[0,0,host.uid,true,true]);
 const row=s.night.finalStandings.find(r=>r.id===host.uid);
 assert.deepEqual([row.wins,row.difference],[1,0]);
});

test('a verified clean break and five-win medal survive a later loss',async()=>{
 const s=await setup();await s.update(player,'join');await s.update(host,'approveMember',{uid:player.uid});
 for(let i=0;i<6;i++){
  await s.update(host,'start',{table:1,a:host.uid,b:player.uid});
  const matchId=s.night.pool.active[0].id;
  await s.update(host,'submit',i===0?{matchId,finish:'cleanBreak',winner:host.uid}:{matchId,finish:'score',scoreA:i===5?2:7,scoreB:i===5?7:2});
  await s.update(host,'verify',{matchId});
 }
 await s.update(host,'endNight');
 const row=s.night.finalStandings.find(p=>p.id===host.uid);
 assert.deepEqual([row.wins,row.streak,row.fireMedal,row.cleanBreak],[5,0,true,true]);
 const first=s.night.pool.matches[0];
 assert.deepEqual([first.scoreA,first.scoreB,first.winner],[7,0,host.uid]);
});
test('head-to-head breaks ties before ball difference and groups multi-player ties',async()=>{
 for(const engine of [await import('../functions/poolEngine.mjs'),await import('../src/core/poolTable.mjs')]){
  const players=['a','b','c','d'].map(id=>({id,name:id}));
  const match=(a,b,winner,loserPoints)=>({a,b,winner,scoreA:winner===a?7:loserPoints,scoreB:winner===b?7:loserPoints});
  const games=[match('b','a','b',6),match('a','c','a',0),match('b','d','b',6),match('a','d','a',0)];
  assert.deepEqual(engine.poolStandings(players,games).slice(0,2).map(r=>r.id),['b','a']);
  const cycle=[match('a','b','a',4),match('b','c','b',6),match('c','a','c',1)];
  assert.deepEqual(engine.poolStandings(players,cycle).slice(0,3).map(r=>r.id),['c','b','a']);
 }
});

test('auto-closes after 24 hours from actual play, not late scoring, and protects a recently started game',async()=>{
 const s=await setup(),life=require('../functions/poolLifecycle.cjs');
 const night=s.f.records.get('poolNights/'+s.night.code),now=Date.now(),played=now-24*3600000-1;
 night.createdAt=played-1000;
 night.pool.matches=[{id:'played',a:'host',b:'player',winner:null,verification:'needsScore',finishedAt:played,submittedAt:now-1000}];
 night.pool.active=[{id:'active',table:1,createdAt:now-60000}];
 assert.equal((await life.close(s.f.db,s.night.code,{automatic:true,now})).lifecycle,'active');
 night.pool.active=[];
 assert.equal((await life.close(s.f.db,s.night.code,{automatic:true,now:played+24*3600000})).lifecycle,'active');
 const closed=await life.close(s.f.db,s.night.code,{automatic:true,now});
 assert.equal(closed.lifecycle,'ended');
 assert.equal(closed.pendingAtEnd,1);
 assert.equal(closed.pool.matches[0].id,'played');
});

test('champion history opens eligible completed standings without exposing the night record',async()=>{
 const s=await setup();await s.update(player,'join');await s.update(host,'approveMember',{uid:player.uid});
 const titleCode='AAAAAAAAAB',now=s.night.createdAt;
 const night={lifecycle:'ended',title:'Previous final',pool:{players:[{id:host.uid,name:'Host'},{id:player.uid,name:'Alex'}],matches:[{a:host.uid,b:player.uid,winner:host.uid,scoreA:7,scoreB:2,verification:'verified'}]},members:{privateUid:{name:'Private'}}};
 s.f.records.set('poolNights/'+titleCode,night);
 s.f.records.set('poolNights/_champions',{titles:[{code:titleCode,winnerUid:host.uid,last:now-1,games:16}]});
 await assert.rejects(s.call(other,{action:'championResult',code:s.night.code,titleCode}),/Join this night/);
 await assert.rejects(s.call(player,{action:'championResult',code:s.night.code,titleCode:'AAAAAAAAAC'}),/not in the champion history/);
 const result=await s.call(player,{action:'championResult',code:s.night.code,titleCode});
 assert.deepEqual(Object.keys(result).sort(),['code','rows','title']);
 assert.equal(result.rows[0].wins,1);
 assert.equal(result.rows[0].id,undefined);
 night.lifecycle='active';
 await assert.rejects(s.call(player,{action:'championResult',code:s.night.code,titleCode}),/unavailable/);
});
