import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {build} from 'esbuild';
const require=createRequire(import.meta.url);
const React=require('react');
const {renderToStaticMarkup}=require('react-dom/server');
let Preview;
test.before(async()=>{
 const result=await build({entryPoints:['src/components/FieldStartingBooth.jsx'],bundle:true,
  platform:'node',format:'cjs',write:false,external:['react'],packages:'external',logLevel:'silent',plugins:[{
   name:'preview-boundaries',setup(b){
    b.onResolve({filter:/VenueLeagueLiveMatchPage\.jsx$/},()=>({path:'page',namespace:'test'}));
    b.onResolve({filter:/fieldSeasonSquadRepository\.js$/},()=>({path:'squad',namespace:'test'}));
    b.onResolve({filter:/fieldPageMemory\.js$/},()=>({path:'memory',namespace:'test'}));
    b.onResolve({filter:/\.css$/},()=>({path:'css',namespace:'test'}));
    b.onLoad({filter:/.*/,namespace:'test'},args=>({contents:args.path==='css'?'':args.path==='squad'?'export const getFieldMatchDaySquads=async()=>({clubs:[]});':args.path==='memory'
     ? 'export const fieldPageKey=(...parts)=>parts.join(":"); export const readFieldPage=()=>globalThis.__fieldPreviewCache;export const saveFieldPage=()=>{};export const subscribeFieldPage=(_k,cb)=>{cb(globalThis.__fieldPreviewCache);return ()=>{};};'
     : 'import React from "react";export default function Page(props){globalThis.__fieldPreviewProps=props;return React.createElement("div",null,"lineups");}'}));
   }
  }]});
 const module={exports:{}};new Function('require','module','exports',result.outputFiles[0].text)(require,module,module.exports);
 Preview=module.exports.default;
});
function props(){return {venue:{id:'v'},season:{id:'s',gameFormat:'5_V_5',matchSeconds:1200},
 fixture:{id:'f',matchDayId:'day',clubAId:'a',clubBId:'b'},teams:[{id:'a'},{id:'b'},{id:'c'}]};}
test('the same lineup editor opens without authority or a write callback while approval is pending',()=>{
 globalThis.__fieldPreviewCache=null;
 const html=renderToStaticMarkup(React.createElement(Preview,props()));
 assert.match(html,/Referee booth/);
 const p=globalThis.__fieldPreviewProps;
 assert.equal(p.lineupPreviewOnly,true);assert.equal(p.lineupDraftEditable,true);assert.equal(p.canControlMatch,false);
 assert.equal(p.canControlCurrentLiveMatch,false);assert.equal(p.running,false);
 assert.equal(p.onConfirmPreMatchLineups,undefined);assert.equal(p.onAddEvent,undefined);
 assert.equal(p.currentMatch.teamAId,'a');assert.equal(p.currentMatch.teamBId,'b');
});
test('a cached squad uses the shared formation policy and assigned colours without a network read',()=>{
 globalThis.__fieldPreviewCache={clubs:['a','b'].map(clubId=>({clubId,matchColour:clubId==='a'?'blue':'orange',
  fingerprint:clubId,players:Array.from({length:5},(_,i)=>({fullName:`${clubId} Player ${i}`}))}))};
 renderToStaticMarkup(React.createElement(Preview,props()));
 const p=globalThis.__fieldPreviewProps;
 assert.equal(Object.values(p.confirmedLineupSnapshot.a.positions).length,5);
 assert.equal(p.matchTeamColorOverrides.a.teamColorName,'Blue');
 assert.equal(p.matchTeamColorOverrides.b.teamColorName,'Orange');
 assert.equal(p.canControlMatch,false);
});
