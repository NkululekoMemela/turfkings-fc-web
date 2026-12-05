import test from 'node:test';
import assert from 'node:assert/strict';
import {publicTermsPage} from '../scripts/payfastPublicTerms.mjs';
import {BOOKING_TERMS,BOOKING_SUPPORT} from '../src/legal/bookingTerms.js';

test('public HTML includes every checkout policy without JavaScript or authentication',()=>{
 const html=publicTermsPage();
 assert.match(html,/<!doctype html>/i);
 assert.doesNotMatch(html,/<script\b/i);
 for(const [title]of BOOKING_TERMS)assert(html.includes(title),title);
 for(const text of ['Refunds &amp; returns','Cancellations','Delivery &amp; fulfilment','South African rand (ZAR)',BOOKING_SUPPORT])assert(html.includes(text),text);
});
test('policy navigation links resolve to actual sections and support is reachable by email',()=>{
 const html=publicTermsPage();
 for(const [,id]of html.matchAll(/href="#([^"]+)"/g))assert(html.includes(`id="${id}"`),id);
 assert(html.includes(`href="mailto:${BOOKING_SUPPORT}"`));
});
