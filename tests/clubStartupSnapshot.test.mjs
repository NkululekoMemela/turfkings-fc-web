import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {transformSync}=require('esbuild');
const source=fs.readFileSync(new URL('../src/storage/firebaseRepository.js',import.meta.url),'utf8');

test('Cold launch ignores an existing cached Dark/Light state until saved server teams arrive',()=>{
 let listener,stopped=false,options;
 const firestore={doc:()=>({}),onSnapshot:(ref,opts,callback)=>{options=opts;listener=callback;return()=>{stopped=true;}}};
 const module={exports:{}};
 const modules={
  '../core/clubStateBoundary.mjs':{bindClubState:state=>state},
  '../firebaseConfig.js':{db:{},auth:{}},
  'firebase/firestore':firestore,
  '../core/clubFirestorePaths.js':{getClubStateDoc:()=>({}),getScopedStateDoc:()=>({})},
  './memberWorkspaceGateway.js':{},
 };
 vm.runInNewContext(transformSync(source,{format:'cjs',loader:'js'}).code,{module,exports:module.exports,require:name=>{
   if(!(name in modules))throw Error('Unexpected import '+name);
   return modules[name];
 },console});
 const received=[];
 const unsubscribe=module.exports.subscribeToStateV2(state=>received.push(state),'test-club');
 const snapshot=(state,fromCache)=>({exists:()=>state!==null,data:()=>({state}),metadata:{fromCache}});
 const defaults={clubId:'test-club',matchType:'FRIENDLY',teams:['Dark','Light']};
 listener(snapshot(null,true));
 listener(snapshot(defaults,true));
 assert.equal(received.length,0);
 const saved={clubId:'test-club',matchType:'LEAGUE',teams:['Inter Milan','Barcelona']};
 listener(snapshot(saved,false));
 assert.equal(received.length,1);
 assert.equal(received[0],saved);
 // Cached/local updates continue working after the initial server confirmation.
 listener(snapshot({...saved,score:1},true));
 assert.equal(received.length,2);
 assert.equal(options.includeMetadataChanges,true);
 unsubscribe();
 assert.equal(stopped,true);
 listener(snapshot(defaults,false));
 assert.equal(received.length,2);
});
