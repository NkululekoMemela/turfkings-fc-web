const test=require('node:test'),assert=require('node:assert/strict');
const {fixture}=require('./helpers/playerWorkflowFirestore.cjs');
const shop=require('../functions/kitShop.cjs'),payments=require('../functions/kitShopPayments.cjs');
const {requireRelease,publicRelease}=require('../functions/clubShopRelease.cjs');
const operator={uid:'owner',email:'nkululekolerato@gmail.com',email_verified:true};
const config={enabled:true,collectionEnabled:true,collectionAddress:'Depot',deliveryEnabled:false};
const call=(f,body,user=operator)=>shop.handle({db:f.db,user,body});
test('unreleased by default; only operators can publish and stale writes cannot override closure',async()=>{
 const f=fixture({'kitShopConfig/store':config});assert.deepEqual(await publicRelease(f.db),{released:false});await assert.rejects(requireRelease(f.db),/not released/);
 await assert.rejects(call(f,{action:'setRelease',released:true,expectedRevision:0},{uid:'captain',email_verified:true}),/operator/);
 await call(f,{action:'setRelease',released:true,expectedRevision:0});assert.deepEqual(await publicRelease(f.db),{released:true});
 await call(f,{action:'setRelease',released:false,expectedRevision:1});await assert.rejects(call(f,{action:'setRelease',released:true,expectedRevision:1}),/changed/);assert.deepEqual(await publicRelease(f.db),{released:false});
});
test('release cannot bypass disabled or incomplete fulfilment settings',async()=>{
 const f=fixture({'kitShopConfig/store':{enabled:false}});await assert.rejects(call(f,{action:'setRelease',released:true,expectedRevision:0}),/enable/);
 f.records.set('kitShopConfig/store',{enabled:true});await assert.rejects(call(f,{action:'setRelease',released:true,expectedRevision:0}),/delivery or collection/);
});
test('public response exposes no operator, customer or payment configuration',async()=>{
 const f=fixture({'kitShopConfig/store':{...config,paymentInstructions:'private'},'kitShopConfig/release':{released:true,updatedByUid:'private',revision:3}});assert.deepEqual(await publicRelease(f.db),{released:true});
 f.records.set('kitShopConfig/store',{enabled:false});assert.deepEqual(await publicRelease(f.db),{released:false});
});
test('closed release blocks new payment creation without changing a saved order',async()=>{
 const id='a'.repeat(64),row={ownerUid:'buyer',status:'awaiting_payment',paymentStatus:'unpaid',totalMinor:10000,currency:'ZAR',clubId:'club'};
 const f=fixture({['kitShopOrders/'+id]:row});let calls=0;await assert.rejects(payments.checkout({db:f.db,user:{uid:'buyer',email_verified:true},body:{orderId:id},secret:'sk_test_example',request:async()=>{calls++;}}),/not released/);assert.equal(calls,0);assert.deepEqual(f.records.get('kitShopOrders/'+id),row);
});
test('closing does not invalidate already confirmed payment receipts',async()=>{
 const id='a'.repeat(64),f=fixture({['kitShopOrders/'+id]:{ownerUid:'buyer',paymentStatus:'confirmed'}});const result=await payments.checkout({db:f.db,user:{uid:'buyer',email_verified:true},body:{orderId:id},secret:'sk_test_example',request:()=>{throw Error('must not charge');}});assert.equal(result.paid,true);
});
