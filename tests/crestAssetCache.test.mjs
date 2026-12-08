import test from 'node:test';import assert from 'node:assert/strict';
import {createCrestResolver,compactCrest} from '../src/core/crestAssetCache.mjs';
const url='https://firebasestorage.googleapis.com/club-v1.png';
test('first display does not wait for a download, resize or cache write',async()=>{
 let requests=0,finish;const disk={get:async()=>null,put:async()=>{}};
 const resolve=createCrestResolver({disk,request:()=>{requests++;return new Promise(done=>finish=done);},compact:async b=>b,objectURL:()=> 'blob:crest'});
 assert.equal(await resolve(url),url);assert.equal(requests,0);
 const background=resolve.remember(url);assert.equal(await resolve(url),url);
 finish({ok:true,blob:async()=>new Blob(['art'],{type:'image/png'})});await background;
});
test('a new app session reuses saved actual artwork without another download',async()=>{
 const stored=new Map();let downloads=0;const blob=new Blob(['artwork'],{type:'image/png'});
 const options={disk:{get:async key=>stored.get(key),put:async(key,value)=>stored.set(key,value)},request:async()=>{downloads++;return {ok:true,blob:async()=>blob};},compact:async b=>b,objectURL:()=> 'blob:actual-artwork'};
 const first=createCrestResolver(options);assert.equal(await first(url),url);await first.remember(url);
 const reopened=createCrestResolver(options);assert.equal(await reopened(url),'blob:actual-artwork');assert.equal(downloads,1);
});
test('concurrent background saves share one request',async()=>{
 let requests=0;const resolve=createCrestResolver({disk:{get:async()=>null,put:async()=>{}},request:async()=>{requests++;return {ok:true,blob:async()=>new Blob(['x'],{type:'image/png'})};},compact:async b=>b});
 await Promise.all([resolve.remember(url),resolve.remember(url)]);assert.equal(requests,1);
});
test('blocked or unavailable storage cannot hold the real logo offscreen',async()=>{
 for(const get of [async()=>{throw Error('Unavailable');},()=>new Promise(()=>{})]){
  const resolve=createCrestResolver({disk:{get}});assert.equal(await resolve(url),url);
 }
});
test('failed optimisation can retry without changing the displayed original',async()=>{
 let calls=0;const resolve=createCrestResolver({disk:{get:async()=>null,put:async()=>{}},request:async()=>{calls++;if(calls===1)throw Error('Offline');return {ok:true,blob:async()=>new Blob(['x'],{type:'image/png'})};},compact:async b=>b});
 assert.equal(await resolve(url),url);assert.equal(await resolve.remember(url),false);assert.equal(await resolve.remember(url),true);assert.equal(calls,2);
});
test('large results do not fill the persistent cache',async()=>{
 let writes=0;const resolve=createCrestResolver({disk:{get:async()=>null,put:async()=>writes++},request:async()=>({ok:true,blob:async()=>new Blob([new Uint8Array(300000)],{type:'image/png'})}),compact:async b=>b});
 assert.equal(await resolve.remember(url),false);assert.equal(writes,0);
});
test('stock SVG artwork is preserved without rasterising its lettering',async()=>{const svg=new Blob(['<svg/>'],{type:'image/svg+xml'});assert.equal(await compactCrest(svg),svg);});
