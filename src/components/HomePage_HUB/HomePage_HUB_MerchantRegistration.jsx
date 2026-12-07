import React from 'react';
import './HomePage_HUB_MerchantRegistration.css';

export default function HomePage_HUB_MerchantRegistration({draft,onChange,disabled=false}) {
  const change=values=>onChange({...draft,...values});
  const connecting=draft.mode==='connect';
  return <section className="hub-form-panel hub-merchant">
    <div className="hub-form-panel__head">
      <h3>Set up Club payments</h3>
    </div>
    <div className="hub-merchant__choices" role="group" aria-label="Payfast setup">
      <button type="button" disabled={disabled} aria-pressed={connecting}
        onClick={()=>change({mode:'connect'})}>Connect Payfast</button>
      <button type="button" disabled={disabled} aria-pressed={!connecting}
        onClick={()=>change({mode:'later'})}>Set up later</button>
    </div>
    {connecting&&<div className="hub-form-grid">
      <label className="hub-field hub-field--wide"><span>Account holder’s full name</span>
        <input autoComplete="name" disabled={disabled} maxLength={120}
          value={draft.representativeName||''}
          onChange={e=>change({representativeName:e.target.value})}/>
      </label>
      <label className="hub-field"><span>Payfast email</span>
        <input type="email" autoComplete="email" disabled={disabled} maxLength={254}
          value={draft.payfastEmail||''}
          onChange={e=>change({payfastEmail:e.target.value})}/>
      </label>
      <label className="hub-field"><span>Merchant ID</span>
        <input inputMode="numeric" autoComplete="off" disabled={disabled} maxLength={8}
          placeholder="8-digit live Merchant ID" value={draft.merchantId||''}
          onChange={e=>change({merchantId:e.target.value.replace(/\D/g,'')})}/>
      </label>
      <label className="hub-merchant__consent hub-field--wide">
        <input type="checkbox" disabled={disabled} checked={draft.authorityConfirmed===true}
          onChange={e=>change({authorityConfirmed:e.target.checked})}/>
        <span>I’m authorised to receive payments for this Club.</span>
      </label>
    </div>}
    <a className="hub-merchant__register" href="https://payfast.io/gateway-aggregator-selector/"
      target="_blank" rel="noopener noreferrer">New to Payfast? Register ↗</a>
    <p className="hub-merchant__notice" role="note">Payments stay inactive until approved.</p>
    <div className="hub-merchant__help">
      <details><summary>Why Payfast?</summary>
        <p>Payfast is the planned provider for Club payments. FANM’s integration is awaiting approval.</p>
      </details>
      <details><summary>What details do I need?</summary>
        <p>Use the account holder’s full name, Payfast email and live Merchant ID. These details are saved privately for FANM’s connection review. Do not enter a Merchant Key, passphrase, banking password, PIN or OTP.</p>
      </details>
      <details><summary>How verification works</summary>
        <p>Complete identity, address and bank-account checks directly with Payfast. Submitting this form requests a FANM connection review; it does not verify the account or enable payments.</p>
        <p>You can create your Club now and finish payment setup from your Club profile.</p>
        <a href="https://support.payfast.help/portal/en/kb/articles/verify-your-account-20-9-2022"
          target="_blank" rel="noopener noreferrer">Payfast verification guide ↗</a>
      </details>
    </div>
  </section>;
}
