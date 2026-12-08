import test from 'node:test';
import assert from 'node:assert/strict';
import {publicTermsPage} from '../scripts/payfastPublicTerms.mjs';
import {BOOKING_TERMS,BOOKING_SUPPORT} from '../src/legal/bookingTerms.js';

test('public HTML includes every checkout policy before the optional live availability request',()=>{
 const html=publicTermsPage();
 assert.match(html,/<!doctype html>/i);
 assert(html.indexOf("What you are buying")<html.indexOf("<script>"));
 for(const [title]of BOOKING_TERMS)assert(html.includes(title),title);
 for(const text of ['Refunds &amp; returns','Cancellations','Delivery &amp; fulfilment','South African rand (ZAR)',BOOKING_SUPPORT])assert(html.includes(text),text);
});
test('policy navigation links resolve to actual sections and support is reachable by email',()=>{
 const html=publicTermsPage();
 for(const [,id]of html.matchAll(/href="#([^"]+)"/g))assert(html.includes(`id="${id}"`),id);
 assert(html.includes(`href="mailto:${BOOKING_SUPPORT}"`));
});

test('unreleased HTML has no shop advertising, notices or purchase policies',()=>{
 const html=publicTermsPage().split('<script>')[0];
 assert.doesNotMatch(html,/\bshop\b|kit purchases|kit orders|when released/i);
 assert(html.includes('Contact your Club captain')||html.includes('First contact your Club captain'));
});
test('release restores purchase policies and closure or failure removes them again',async()=>{
 const {runInNewContext}=await import('node:vm');
 let released=false,failed=false,refresh;
 const node={innerHTML:''},script=publicTermsPage().match(/<script>([\s\S]*?)<\/script>/)[1];
 runInNewContext(script,{document:{getElementById:()=>node,hidden:false},fetch:async()=>{if(failed)throw Error('offline');return {ok:true,json:async()=>({released})};},setInterval(){},window:{addEventListener:(name,fn)=>{refresh=fn;}}});
 const tick=()=>new Promise(resolve=>setImmediate(resolve));
 await tick();assert.doesNotMatch(node.innerHTML,/\bshop\b/i);
 released=true;refresh();await tick();assert.match(node.innerHTML,/Club Shop/);assert.match(node.innerHTML,/^<section/);
 released=false;refresh();await tick();assert.doesNotMatch(node.innerHTML,/\bshop\b/i);
 released=true;failed=true;refresh();await tick();assert.doesNotMatch(node.innerHTML,/\bshop\b/i);
});
