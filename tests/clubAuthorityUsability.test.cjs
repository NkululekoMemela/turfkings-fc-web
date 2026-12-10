const test=require('node:test'),assert=require('node:assert/strict');
const {operate}=require('../functions/clubAuthority.cjs');
const operator={uid:'operator',email:'nkululekolerato@gmail.com',email_verified:true};
function database(projectId){
 const rows=new Map([['leagueVenues/ready',{name:'Approved Ground',ownerUid:'manager',managementPhone:'+27211234567'}],['leagueVenues/waiting',{name:'Community Ground',ownerUid:'other',managementPhone:'+27217654321'}],['leagueVenues/mine',{name:'My Field',ownerUid:'operator',managementPhone:'+27210000000'}],['clubAuthorityVerifiers/ready',{status:'approved',ownerUid:'manager',managementPhone:'+27211234567'}]]);
 const snapshot=path=>({id:path.split('/').at(-1),data:()=>rows.get(path)});
 const db={projectId,rows,doc:path=>({path,get:async()=>snapshot(path)}),collection:name=>{const query={where:()=>query,limit:()=>query,get:async()=>({docs:[...rows.keys()].filter(key=>key.startsWith(name+'/')).map(snapshot)}),doc:()=>({path:name+'/event'})};return query;},runTransaction:async callback=>callback({get:async ref=>snapshot(ref.path),set:(ref,row)=>rows.set(ref.path,row),create:(ref,row)=>rows.set(ref.path,row)})};return db;
}
const body={action:'devTest',clubId:'test-club',clubName:'DEV Test FC',representativeName:'Test Organiser',representativePhotoPath:'clubAuthorityPhotos/operator/picture.jpg'};
const resolvePhoto=async path=>{if(!path)throw Error('Photo required');return 'https://example.test/photo.jpg';};
test('Registered Fields are visible with honest approval status and self-verification is unavailable',async()=>{
 const result=await operate({db:database('five-asides-near-me-staging'),user:operator,body:{action:'fields'}});
 assert.equal(result.fields.length,3);assert.equal(result.fields.find(row=>row.id==='ready').available,true);assert.equal(result.fields.find(row=>row.id==='waiting').available,false);assert.equal(result.fields.find(row=>row.id==='mine').available,false);
});
test('Production and ordinary DEV accounts cannot use operator test approval',async()=>{
 await assert.rejects(operate({db:database('five-asides-near-me'),user:operator,body,resolvePhoto}),/DEV test approval/);
 await assert.rejects(operate({db:database('five-asides-near-me-staging'),user:{...operator,email:'player@example.test'},body,resolvePhoto}),/DEV test approval/);
});
test('DEV operator can complete a marked test registration, with a photo and audit record',async()=>{
 const db=database('five-asides-near-me-staging');await operate({db,user:operator,body,resolvePhoto});
 const result=await operate({db,user:operator,body:{action:'status',clubId:body.clubId,clubName:body.clubName}});
 assert.equal(result.approved,true);assert.equal(result.devTest,true);assert.equal(result.canDevTest,true);assert.equal(db.rows.get('clubAuthorityAudit/event').action,'dev_test_approved');
 assert.equal(db.rows.has('clubMerchantConnections/test-club'),false);
});
test('DEV test still requires a photo and cannot replace a pending real request',async()=>{
 const db=database('five-asides-near-me-staging');await assert.rejects(operate({db,user:operator,body:{...body,representativePhotoPath:null},resolvePhoto}),/Photo required/);
 db.rows.set('clubAuthorityRequests/operator__test-club',{status:'pending'});await assert.rejects(operate({db,user:operator,body,resolvePhoto}),/Cancel the pending/);
});
