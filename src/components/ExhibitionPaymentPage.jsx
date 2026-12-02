import React,{useEffect,useState} from 'react';
import './ExhibitionPaymentPage.css';
import {clubChallengeRequest} from '../storage/clubChallengeGateway.js';
const money=value=>`R${(Number(value||0)/100).toFixed(2)}`;
export default function ExhibitionPaymentPage({clubId,fixtureId,onBack,onDone}){
 const [breakdown,setBreakdown]=useState(false);
 const [view,setView]=useState(null),[reference,setReference]=useState(''),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const call=data=>clubChallengeRequest('exhibitionBooking',{clubId,fixtureId,...data});
 const load=async()=>{const result=await call({operation:'view'});setView(result);};
 useEffect(()=>{let active=true;call({operation:'view'}).then(result=>{if(active)setView(result);}).catch(error=>{if(active)setMessage(error.message);});return()=>{active=false;};},[clubId,fixtureId]);
 async function run(data){if(busy)return;setBusy(true);setMessage('');try{await call(data);await load();setMessage(data.operation==='submitPayment'?'Payment reference submitted. Your captain must confirm receipt before this is marked paid.':'Ticket applied.');}catch(error){setMessage(error.message);}finally{setBusy(false);}}
 const booking=view?.booking;
 const date=view?.proposedDate?new Date(view.proposedDate+'T12:00:00').toLocaleDateString('en-ZA',{weekday:'short',day:'numeric',month:'long',year:'numeric'}):'';
 return <main className="page payment-page exhibition-payment-page">
  <section className="card payment-hero-card"><div className="payment-hero-top"><div><h2>Payment</h2><p className="muted">Your exhibition match booking</p></div><button type="button" className="secondary-btn" onClick={onBack}>← Back</button></div></section>
  {!view?<section className="card"><p role="status">{message||'Loading your booking…'}</p></section>:!booking?<section className="card"><p>Join this exhibition in Match signup first.</p></section>:<section className="card payment-grid-card"><div className="payment-panel payment-main-panel">
   <div className="payment-main-top"><div><h3>vs {view.opponentName}</h3><p className="muted small">{date} · {view.proposedKickoff}</p><p className="muted small">{view.venue}</p></div><span className={'payment-status-pill is-'+(booking.paid?'paid':booking.paymentSubmitted?'pending':'unpaid')}>{booking.paid?'Paid':booking.paymentSubmitted?'Awaiting confirmation':'Unpaid'}</span></div>
   <div className="payment-total-block"><span className="payment-total-label">{booking.paid?'Payment confirmed':'Total to pay'}</span><strong className="payment-total-value">{money(booking.amountDueCents)}</strong></div>
   <button type="button" className="secondary-btn payment-breakdown-toggle" aria-expanded={breakdown} onClick={()=>setBreakdown(value=>!value)}>{breakdown?'Hide payment breakdown':'View payment breakdown'}</button>
   {breakdown&&<div className="payment-summary-simple"><div className="summary-row"><span>Club contribution</span><strong>{money(booking.clubShareCents)}</strong></div><div className="summary-row"><span>Service fee</span><strong>{money(booking.platformFeeCents)}</strong></div>{booking.creditAppliedCents>0&&<div className="summary-row"><span>Match Ticket applied</span><strong>−{money(booking.creditAppliedCents)}</strong></div>}<div className="summary-row total-row"><span>Total to pay</span><strong>{money(booking.amountDueCents)}</strong></div></div>}
   {booking.paid?<div className="payment-paid-banner">✓ Your place is paid and confirmed.</div>:<>
    <p className="muted small payment-help-text">Pay {view.recipientName}, your captain/admin, then submit your payment reference below.</p>
    {(view.bank.accountNumber||view.bank.bankName)&&<div className="payment-summary-simple"><div className="summary-row"><span>Bank</span><strong>{view.bank.bankName}</strong></div><div className="summary-row"><span>Account</span><strong>{view.bank.accountNumber}</strong></div>{view.bank.branchCode&&<div className="summary-row"><span>Branch</span><strong>{view.bank.branchCode}</strong></div>}</div>}
    {!view.bank.accountNumber&&<p className="muted small">Ask your captain for payment details.</p>}
    {view.bank.instructions&&<p className="muted small">{view.bank.instructions}</p>}
    <label className="exhibition-payment-reference">Payment reference<input value={reference} placeholder="Your name or bank reference" maxLength={120} disabled={busy} onChange={event=>setReference(event.target.value)}/></label>
    <button type="button" className="primary-btn payment-action-btn" disabled={busy||!reference.trim()} onClick={()=>run({operation:'submitPayment',reference,expectedPriceCents:booking.priceCents})}>{busy?'Saving…':booking.paymentSubmitted?'Update payment reference':'Confirm payment'}</button>
    <p className="muted small payment-help-text">Your captain confirms receipt before your booking is marked paid.</p>
    {(view.tickets||[]).map(ticket=><button type="button" className="secondary-btn" key={ticket.id} disabled={busy} onClick={()=>run({operation:'useTicket',ticketId:ticket.id})}>Use Match Ticket · {money(ticket.balanceCents)}</button>)}
   </>}
   {message&&<p role="status" className="muted small">{message}</p>}
   <div className="exhibition-payment-footer"><button type="button" className="secondary-btn" disabled={busy} onClick={()=>load().catch(error=>setMessage(error.message))}>Check payment status</button><button type="button" className="secondary-btn" onClick={onDone||onBack}>Back to signups</button></div>
  </div></section>}
 </main>;
}
