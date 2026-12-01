import test from 'node:test';
import assert from 'node:assert/strict';
import {mapConcurrent,adjacentClip,allowsVideoWarmup} from '../src/core/highlightFeedPolicy.mjs';

test('metadata reads stay bounded and retain input order',async()=>{
 let active=0,peak=0;
 const result=await mapConcurrent([0,1,2,3,4,5],2,async n=>{
  active++;peak=Math.max(peak,active);
  await new Promise(r=>setTimeout(r,6-n));
  active--;return n*2;
 });
 assert.equal(peak,2);
 assert.deepEqual(result,[0,2,4,6,8,10]);
});
test('clip navigation respects list boundaries',()=>{
 const a={},b={},entries=[{anchor:a},{anchor:b}];
 assert.equal(adjacentClip(entries,a,1),entries[1]);
 assert.equal(adjacentClip(entries,a,-1),null);
 assert.equal(adjacentClip(entries,b,1),null);
 assert.equal(adjacentClip(entries,{},1),null);
});
test('Data Saver and slow connections disable next-video preloading',()=>{
 assert.equal(allowsVideoWarmup({saveData:true}),false);
 assert.equal(allowsVideoWarmup({effectiveType:'2g'}),false);
 assert.equal(allowsVideoWarmup({effectiveType:'4g'}),true);
});
