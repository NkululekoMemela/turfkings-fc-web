import test from 'node:test';import assert from 'node:assert/strict';
import {createCrestResolver,compactCrest} from '../src/core/crestAssetCache.mjs';
const url='https://firebasestorage.googleapis.com/club-v1.png';
test('a new app session reuses the real artwork without another download',async()=>{
 const stored=new Map();let downloads=0;
 const disk={get:async key=>stored.get(key),put:async(key,value)=>stored.set(key,value)};
 const blob=new Blob(['artwork'],{type:'image/png'});
 const options={disk,request:async()=>{downloads++;return {ok:true,blob:async()=>blob};},compact:async b=>b,objectURL:()=> 'blob:actual-artwork'};
 const first=createCrestResolver(options);assert.equal(await first(url),'blob:actual-artwork');
 const reopened=createCrestResolver(options);assert.equal(await reopened(url),'blob:actual-artwork');assert.equal(downloads,1);
});
test('concurrent carousel and ribbon requests share the download',async()=>{
 let requests=0;const resolve=createCrestResolver({disk:{get:async()=>null,put:async()=>{}},request:async()=>{requests++;return {ok:true,blob:async()=>new Blob(['x'],{type:'image/png'})};},compact:async b=>b,objectURL:()=> 'blob:crest'});
 assert.deepEqual(await Promise.all([resolve(url),resolve(url)]),['blob:crest','blob:crest']);assert.equal(requests,1);
});
test('blocked storage does not discard the real logo or turn it into a placeholder',async()=>{
 const resolve=createCrestResolver({disk:{get:async()=>{throw Error('Unavailable');}}});assert.equal(await resolve(url),url);
});
test('failed downloads can retry and changed URLs request the new artwork',async()=>{
 let calls=0;const resolve=createCrestResolver({disk:{get:async()=>null,put:async()=>{}},request:async()=>{calls++;if(calls===1)throw Error('Offline');return {ok:true,blob:async()=>new Blob(['x'],{type:'image/png'})};},compact:async b=>b,objectURL:()=> 'blob:crest'});
 assert.equal(await resolve(url),url);assert.equal(await resolve(url),'blob:crest');await resolve(url+'?v=2');assert.equal(calls,3);
});
test('large results do not fill the persistent cache',async()=>{
 let writes=0;const resolve=createCrestResolver({disk:{get:async()=>null,put:async()=>writes++},request:async()=>({ok:true,blob:async()=>new Blob([new Uint8Array(300000)],{type:'image/png'})}),compact:async b=>b,objectURL:()=> 'blob:crest'});
 assert.equal(await resolve(url),'blob:crest');assert.equal(writes,0);
});
test('stock SVG artwork is preserved without rasterising its lettering',async()=>{const svg=new Blob(['<svg/>'],{type:'image/svg+xml'});assert.equal(await compactCrest(svg),svg);});
