const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const source=fs.readFileSync(path.resolve(__dirname,'../functions/clubAuthorityNotifications.cjs'),'utf8');
function setup(){const rows=new Map([['leagueVenues/field',{name:'Field',ownerUid:'manager'}],['clubAuthorityVerifiers/field',{status:'approved',ownerUid:'manager'}]]),sent=[],audiences=[];
 const db={doc:key=>({get:async()=>({data:()=>rows.get(key)})}),collection:()=>({get:async()=>({docs:[{id:'second-manager',data:()=>({status:'active',role:'field_manager'})},{id:'referee',data:()=>({status:'active',role:'referee'})},{id:'applicant',data:()=>({status:'active',role:'field_manager'})}]})})};
 const module={exports:{}};vm.runInNewContext(source,{module,exports:module.exports,require:name=>name==='firebase-functions/v2/firestore'?{}:{registeredTokens:async(_db,uids)=>{audiences.push(uids);return uids.map(uid=>({uid,token:'token-'+uid}));}}});
 const handler=module.exports.buildHandler({db,testOnly:true,resolveOperatorUid:async()=>"platform-operator",sendBatch:async message=>{sent.push(message);return {successCount:1};}});
 const event=(after,before)=>({params:{requestId:'applicant__club'},data:{after:{data:()=>after},before:{data:()=>before}}});
 return {rows,sent,audiences,handler,event};}
test('Field owner and managers receive a safe in-app destination, excluding applicant and referees',async()=>{
 const {sent,audiences,handler,event}=setup();await handler(event({status:'pending',method:'field',venueId:'field',ownerUid:'applicant',clubName:'Club',representativeName:'Sam',revision:1}));
 assert.deepEqual([...audiences[0]],['manager','second-manager']);assert.equal(sent[0].data.type,'field_club_verification');assert.equal(sent[0].data.venueId,'field');assert.match(sent[0].data.eventId,/:1:pending:/);assert.equal(sent[0].data.approve,undefined);
});
test('missed push does not decide a request; updates notify only the applicant',async()=>{
 const {sent,handler,event}=setup();await handler(event({status:'approved',ownerUid:'applicant',clubName:'Club',revision:1},{status:'pending'}));assert.equal(sent[0].tokenRecords[0].uid,'applicant');assert.equal(sent[0].data.type,'club_authority_update');
 await handler(event({status:'approved',ownerUid:'applicant',revision:1},{status:'approved'}));assert.equal(sent.length,1);
});
test('Field requests notify management without issuing approval; community review reaches FANM',async()=>{
 const {sent,handler,event}=setup();await handler(event({status:'pending',method:'field',venueId:'field',ownerUid:'applicant',revision:1}));assert.equal(sent[0].data.type,'field_club_verification');
 await handler(event({status:'pending',method:'community',ownerUid:'applicant',revision:1}));assert.equal(sent[1].data.type,'club_authority_review');assert.equal(sent[1].tokenRecords[0].uid,'platform-operator');
});
