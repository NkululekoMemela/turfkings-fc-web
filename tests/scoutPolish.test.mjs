import test from 'node:test';
import assert from 'node:assert/strict';
import {fieldHighlightVenue} from '../src/core/fieldHighlightScope.mjs';
import {readFieldTheme,saveFieldTheme} from '../src/core/fieldTheme.mjs';
test('Field votes preserve case-sensitive Field IDs and support scoped legacy fixture IDs',()=>{
 assert.equal(fieldHighlightVenue('venue__WynbergMM__season__fixture','WynbergMM'),'WynbergMM');
 assert.equal(fieldHighlightVenue('venue__Field__With__Parts__season__fixture','Field__With__Parts'),'Field__With__Parts');
 assert.equal(fieldHighlightVenue('match-12','WynbergMM'),'WynbergMM');
 assert.throws(()=>fieldHighlightVenue('match-12'),/through its Field/);
 assert.throws(()=>fieldHighlightVenue('venue__Another__s__f','WynbergMM'),/another Field/);
 assert.throws(()=>fieldHighlightVenue('../other','WynbergMM'),/valid Field fixture/);
});
test('Every Field starts with theatre red; a selected theme stays in its own Field',()=>{
 const values=new Map([['field-theme','dark']]);const storage={getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v)};
 assert.equal(readFieldTheme(storage,'FieldA'),'pearl');assert.equal(readFieldTheme(storage,'FieldB'),'pearl');
 saveFieldTheme(storage,'FieldA','sandstone');assert.equal(readFieldTheme(storage,'FieldA'),'sandstone');assert.equal(readFieldTheme(storage,'FieldB'),'pearl');
 saveFieldTheme(storage,'FieldB','dark');assert.equal(readFieldTheme(storage,'FieldA'),'sandstone');assert.equal(readFieldTheme(storage,'FieldB'),'dark');
});
test('Fast startup preserves the existing 24-hour highlight policy and yields to a live match',async()=>{
 const {readFileSync}=await import('node:fs');
 const {recentRecordedMatches}=await import('../src/core/highlightNightPolicy.mjs');
 const {createRequire}=await import('node:module');const original=createRequire(import.meta.url)('../functions/highlightNightPolicy.cjs');
 const season={seasonId:'s',matchType:'FRIENDLY',liveMatchDraft:{status:'completed',videoHighlightsMatchId:'night',completedAtISO:new Date(Date.now()-3600000).toISOString()}};
 const state={activeSeasonId:'s',seasons:[season]};
 assert.deepEqual(recentRecordedMatches(state,{kind:'club',ownerId:'host'}),original.recentRecordedMatches(state,{kind:'club',ownerId:'host'}));
 const records=new Map([['clubs/host/state/main',{state}]]),auth={currentUser:{uid:'player',emailVerified:true}};
 const source=readFileSync(new URL('../src/storage/recentHighlightNight.js',import.meta.url),'utf8').replace(/^import[^\n]+\n/gm,'').replace('export async function','async function');
 const doc=(first,...parts)=>({path:[first?.path,...parts].filter(Boolean).join('/')});
 const getDoc=async ref=>({data:()=>records.get(ref.path),exists:()=>records.has(ref.path)});
 let playable=false;
 const getDocs=async ref=>({docs:ref.path.endsWith('/raw')&&playable?[{id:'clip',data:()=>({status:'approved',mediaUrl:'https://example.test/video.mp4'})}]:[]});
 const check=Function('collection','doc','getDoc','getDocs','query','where','limit','auth','db','recentRecordedMatches',source+';return recentHighlightNight;')(doc,doc,getDoc,getDocs,first=>first,()=>null,()=>null,auth,{},recentRecordedMatches);
 assert.equal(await check('club','host'),null);playable=true;assert.equal((await check('club','host')).matchId,'night');
 season.liveMatchDraft={status:'live',running:true};assert.equal(await check('club','host'),null);
});
