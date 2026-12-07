import React,{useEffect,useState} from 'react';
import HomePage_HUB_MerchantRegistration from './HomePage_HUB_MerchantRegistration.jsx';
import {getClubMerchant,submitClubMerchant} from '../../storage/clubMerchantsGateway.js';
import {merchantDraftError,merchantSubmission} from '../../core/clubMerchantRegistration.mjs';
export default function ClubMerchantConnectionPanel({clubId}){
 const [connection,setConnection]=useState(null),[draft,setDraft]=useState({mode:'later'}),[error,setError]=useState(''),[busy,setBusy]=useState(false),[editing,setEditing]=useState(false),[retry,setRetry]=useState(0);
 useEffect(()=>{let active=true;setConnection(null);setError('');setEditing(false);setDraft({mode:'later'});getClubMerchant(clubId).then(row=>{if(active){setConnection(row);setDraft({mode:'later',representativeName:row.representativeName||'',payfastEmail:row.payfastEmail||''});}}).catch(e=>{if(active)setError(e.message);});return()=>{active=false;};},[clubId,retry]);
 async function submit(){const message=merchantDraftError(draft);if(message){setError(message);return;}setBusy(true);setError('');try{setConnection(await submitClubMerchant(clubId,merchantSubmission(draft),connection.revision));setEditing(false);setDraft({mode:'later'});}catch(e){setError(e.message);}finally{setBusy(false);}}
 return <div className="hub-form-section">
  <h3>Club payments</h3>
  {!connection&&!error&&<p role="status">Loading payment setup…</p>}
  {connection?.status==='pending_review'&&!editing&&<div className="hub-merchant__status"><strong>Registration submitted for review</strong><span>Payfast Merchant ID ending {connection.merchantIdLast4}. Online payments remain inactive.</span><button type="button" className="hub-secondary-button" onClick={()=>{setEditing(true);setDraft({...draft,mode:'connect',merchantId:'',authorityConfirmed:false});}}>Update registration details</button></div>}
  {connection&&(connection.status==='not_connected'||editing)&&<><HomePage_HUB_MerchantRegistration draft={draft} onChange={setDraft} disabled={busy}/>{draft.mode==='connect'&&<button type="button" className="hub-primary-button" disabled={busy} onClick={submit}>{busy?'Submitting…':'Submit payment registration'}</button>}</>}
  {error&&<p role="alert" className="hub-error-box">{error}</p>}
  {!connection&&error&&<button type="button" className="hub-secondary-button" onClick={()=>setRetry(retry+1)}>Retry</button>}
 </div>;
}
