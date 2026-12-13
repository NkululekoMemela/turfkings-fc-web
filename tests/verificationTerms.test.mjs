import test from 'node:test';
import assert from 'node:assert/strict';
import {LEGAL,VERIFICATION_TERMS,PLATFORM_TERMS_VERSION,legalText,publicLegalGroups} from '../src/legal/policies.js';
import {publicTermsPage} from '../scripts/payfastPublicTerms.mjs';
import {publicTermsPage as lightweightTerms} from '../scripts/publicTerms.mjs';
test('Verification terms remain self-contained in each role agreement and appear once in public pages',()=>{
 for(const scope of ['club','field']){
  assert.equal(LEGAL[scope].version,`${scope}-${PLATFORM_TERMS_VERSION}`);
  for(const [title,body] of VERIFICATION_TERMS){assert.equal(LEGAL[scope].sections.filter(row=>row[0]===title).length,1);assert.ok(legalText(scope).includes(body));}
  assert.equal(new Set(LEGAL[scope].sections.map(row=>row[0])).size,LEGAL[scope].sections.length);
 }
 for(const generate of [publicTermsPage,lightweightTerms]){
  const html=generate().split('<script>')[0];assert.match(html,/<section id="club-verification"><h2>Club identity and authority verification/);
  for(const [title] of VERIFICATION_TERMS)assert.equal(html.split(`<h3>${title}</h3>`).length-1,1);
  assert.ok(html.includes(PLATFORM_TERMS_VERSION));
 }
 assert.equal(publicLegalGroups().filter(group=>group.id==='club-verification').length,1);
});
test('Published wording separates recognition, setup and payment activation, and describes practical review routes concisely',()=>{
 const text=VERIFICATION_TERMS.flat().join(' ');
 for(const phrase of ['recent photo','in-app notification','office reminder','callback','independently checked management number','own application','independent FANM review','free community grounds','alternative contacts','pending','does not activate PayFast payments'])assert.ok(text.includes(phrase),phrase);
 assert.ok(text.split(/\s+/).length<370);
 assert.doesNotMatch(text,/PayFast-approved Club|PayFast endorsement|government identity verified/i);
});
