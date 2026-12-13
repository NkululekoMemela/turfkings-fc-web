import {BOOKING_TERMS,getBookingTerms,BOOKING_TERMS_VERSION,BOOKING_SUPPORT} from '../src/legal/bookingTerms.js';
import {publicLegalGroups,OPERATOR,PLATFORM_TERMS_VERSION} from '../src/legal/policies.js';
const escape=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const anchor=title=>title.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
export function publicTermsPage(){
 const renderSections=terms=>terms.map(([title,body])=>`<section id="${anchor(title)}"><h2>${escape(title)}</h2><p>${escape(body)}</p></section>`).join('\n');
 const sections=renderSections(BOOKING_TERMS);
 const openSections=renderSections(getBookingTerms(true));
 const privacy=publicLegalGroups().map(policy=>{
  const content=policy.sections.filter(section=>!BOOKING_TERMS.some(([title])=>title===section[0])).map(([title,body])=>`<h3>${escape(title)}</h3><p>${escape(body)}</p>`).join('');
  return policy.open?`<section id="${escape(policy.id)}"><h2>${escape(policy.title)}</h2>${content}</section>`:`<details><summary>${escape(policy.title)}</summary>${content}</details>`;
 }).join('\n');
 return `<!doctype html>
<html lang="en-ZA"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="description" content="FANM terms and conditions, refund, cancellation and delivery policies for football bookings in South Africa."><title>Terms, Refunds, Cancellation &amp; Delivery | 5 Asides Near Me</title><style>
:root{color-scheme:dark;font-family:system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;background:#081221;color:#eaf4fa}*{box-sizing:border-box}body{margin:0;line-height:1.75}a{color:#8ce5c1;text-underline-offset:4px}header,main,footer{max-width:900px;margin:auto;padding:24px}header{padding-top:40px}header>a{font-weight:750;text-decoration:none}h1{font-size:clamp(1.8rem,5vw,2.7rem);line-height:1.2;margin:22px 0 14px}h2{font-size:1.15rem;margin-top:0}h3{font-size:1rem}p{margin:10px 0;color:#c8d9e5}nav{display:flex;flex-wrap:wrap;gap:10px;margin-top:22px}nav a{padding:9px 15px;background:#12302f;border:1px solid #60d9a83b;border-radius:12px;text-decoration:none;font-size:.9rem}section,details{padding:24px;margin-bottom:16px;border:1px solid #88b5c329;border-radius:18px;background:#102133;scroll-margin-top:20px}summary{cursor:pointer;font-weight:700}small{color:#a7c0cd}footer{padding-bottom:45px}.contact{background:#12302f}a:focus-visible,summary:focus-visible{outline:3px solid #8ce5c1;outline-offset:5px}@media(max-width:500px){header,main,footer{padding:20px}section,details{padding:18px}}
html{scroll-behavior:smooth;scroll-padding-top:90px}
.policy-topbar{position:sticky;top:0;z-index:10;background:#081221f5;border-bottom:1px solid #88b5c329;backdrop-filter:blur(12px)}
.policy-topbar-inner{max-width:900px;margin:auto;padding:12px 24px;display:flex;align-items:center;justify-content:space-between;gap:12px}
.policy-brand{font-size:.9rem;font-weight:750;text-decoration:none}
.policy-home,.policy-top{display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:9px 16px;border-radius:12px;text-decoration:none;font-size:.85rem;font-weight:700}
.policy-home{background:#8ce5c1;color:#081221;border:1px solid #8ce5c1}
.policy-top{background:#102133;border:1px solid #88b5c340}
.policy-footer-actions{display:flex;flex-wrap:wrap;gap:12px}
section,details{scroll-margin-top:90px}
@media(prefers-reduced-motion:reduce){html{scroll-behavior:auto}}
@media(max-width:500px){.policy-topbar-inner{padding:10px 16px}.policy-brand{font-size:.78rem}.policy-home{padding:9px 12px}}
</style></head><body id="top"><div class="policy-topbar"><div class="policy-topbar-inner"><a class="policy-brand" href="/">5 Asides Near Me</a><a class="policy-home" href="/">← Home page</a></div></div><header><a href="/">5 Asides Near Me</a><h1>Terms and Conditions</h1><p>Club verification, payments, refunds and privacy</p><small>South Africa · Currency: South African rand (ZAR)<br>Booking policy: ${escape(BOOKING_TERMS_VERSION)}<br>Platform terms: ${escape(PLATFORM_TERMS_VERSION)}</small><nav aria-label="Policy sections"><a href="#club-verification">Club verification</a><a href="#refunds-returns-and-help">Refunds &amp; returns</a><a href="#if-you-cancel-a-match-booking">Cancellations</a><a href="#delivery-and-fulfilment">Delivery &amp; fulfilment</a><a href="#contact">Contact</a></nav></header><main><div id="booking-policy-sections">${sections}</div><section id="contact" class="contact"><h2>Customer service</h2><p>${escape(OPERATOR.name)} · South Africa</p><p>Email <a href="mailto:${escape(BOOKING_SUPPORT)}">${escape(BOOKING_SUPPORT)}</a> with your booking or order reference. Never send card numbers, CVVs or passwords.</p></section><h2>Platform terms and privacy</h2>${privacy}</main><footer><div class="policy-footer-actions"><a class="policy-home" href="/">← Back to home page</a><a class="policy-top" href="#top">↑ Back to top</a></div><p>These policies are available without creating an account or signing in.</p></footer><script>
(function(){
 var target=document.getElementById('booking-policy-sections');
 var closed=${JSON.stringify(sections).replace(/</g,'\\u003c')};
 var opened=${JSON.stringify(openSections).replace(/</g,'\\u003c')};
 function update(){fetch('/shop-release-status',{cache:'no-store'}).then(function(response){if(!response.ok)throw Error('unavailable');return response.json();}).then(function(value){var html=value.released===true?opened:closed;if(target.innerHTML!==html)target.innerHTML=html;}).catch(function(){if(target.innerHTML!==closed)target.innerHTML=closed;});}
 update();setInterval(function(){if(!document.hidden)update();},30000);window.addEventListener('focus',update);
})();
</script></body></html>`;
}
