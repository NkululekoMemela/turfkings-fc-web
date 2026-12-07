import React from 'react';
import './HomePage_HUB_MerchantRegistration.css';
export default function HomePage_HUB_MerchantRegistration({draft,onChange,disabled=false}){
 const change=values=>onChange({...draft,...values});const connecting=draft.mode==='connect';
 return <section className="hub-form-panel hub-merchant">
  <div className="hub-form-panel__head"><span className="hub-merchant__eyebrow">FINAL STEP · CLUB PAYMENTS</span><h3>Set up Club payments</h3><p>Choose who will receive your Club’s player payments through Payfast.</p></div>
  <div className="hub-merchant__choices" role="group" aria-label="Payfast setup">
   <button type="button" disabled={disabled} aria-pressed={connecting} onClick={()=>change({mode:'connect'})}><strong>I have a Payfast account</strong><small>Submit your receiving merchant for review</small></button>
   <button type="button" disabled={disabled} aria-pressed={!connecting} onClick={()=>change({mode:'later'})}><strong>Set it up later</strong><small>Create your Club while payment setup is pending</small></button>
  </div>
  <div className="hub-merchant__guidance"><strong>New to Payfast?</strong><p>Register with Payfast and complete their identity, address and bank-account checks. Use the account type that matches your circumstances. You can create your Club first using Set it up later, then finish this in your Club profile.</p><a href="https://payfast.io/gateway-aggregator-selector/" target="_blank" rel="noopener noreferrer">Register with Payfast ↗</a><a href="https://support.payfast.help/portal/en/kb/articles/verify-your-account-20-9-2022" target="_blank" rel="noopener noreferrer">Verification guide ↗</a></div>
  {connecting&&<div className="hub-form-grid">
   <label className="hub-field hub-field--wide">Payfast account holder’s full name<input autoComplete="name" disabled={disabled} maxLength={120} value={draft.representativeName||''} onChange={e=>change({representativeName:e.target.value})}/></label>
   <label className="hub-field">Payfast email<input type="email" autoComplete="email" disabled={disabled} maxLength={254} value={draft.payfastEmail||''} onChange={e=>change({payfastEmail:e.target.value})}/></label>
   <label className="hub-field">Live Payfast Merchant ID<input inputMode="numeric" autoComplete="off" disabled={disabled} maxLength={8} value={draft.merchantId||''} onChange={e=>change({merchantId:e.target.value.replace(/\D/g,'')})}/><small>Your eight-digit Merchant ID from Payfast. Do not enter a Merchant Key or passphrase.</small></label>
   <label className="hub-merchant__consent hub-field--wide"><input type="checkbox" disabled={disabled} checked={draft.authorityConfirmed===true} onChange={e=>change({authorityConfirmed:e.target.checked})}/><span>I am authorised by this Club to arrange receipt of its player payments, and these details identify the intended receiving account.</span></label>
  </div>}
  <p className="hub-merchant__privacy">Your Merchant ID and contact details are saved privately for FANM’s connection review. Upload identity and bank documents directly to Payfast. FANM does not need your banking password, PIN or OTP.</p>
  <div className="hub-merchant__status" role="note"><strong>Online payments are not active yet</strong><span>{connecting?'Submitting these details requests a review. It does not confirm Payfast verification or activate collection.':'You can finish creating your Club now. Payfast collection will remain unavailable until the receiving account and connection are approved.'}</span></div>
 </section>;
}
