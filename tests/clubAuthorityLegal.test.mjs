import test from 'node:test';
import assert from 'node:assert/strict';
import {publicTermsPage} from '../scripts/payfastPublicTerms.mjs';
import {LEGAL,legalText} from '../src/legal/policies.js';
test('public privacy text is shown once while signed agreements remain self-contained',()=>{
 const html=publicTermsPage().split('<script>')[0];
 assert.equal(html.split('We process account and contact details').length-1,1);
 for(const scope of ['club','field']){assert(legalText(scope).includes('We process account and contact details'));assert.equal(new Set(LEGAL[scope].sections.map(row=>row[0])).size,LEGAL[scope].sections.length);}
 assert.match(html,/community grounds/);assert.match(html,/does not itself verify authority/);assert.doesNotMatch(html,/Golden Ticket match credits apply across Clubs/);
});
