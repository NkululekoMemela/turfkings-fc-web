import React,{useEffect,useState} from 'react';
import {auth} from '../firebaseConfig.js';
import {clubAuthorityRequest as request} from '../storage/clubAuthorityGateway.js';
import './ClubAuthorityPanel.css';
function ReviewRequest({row,platform,fieldPhone,onDone}){
 const [checks,setChecks]=useState({}),[note,setNote]=useState(''),[remindAt,setRemindAt]=useState(()=>new Date(Date.now()+3*3600000).toISOString().slice(0,16)),[busy,setBusy]=useState(false),[error,setError]=useState('');
 async function decide(approve,extra={}){setBusy(true);setError('');try{await request({action:'decide',requestId:row.id,revision:row.revision,approve,note:extra.defer&&!note?'Office booking records need checking.':!platform&&!note?(extra.needInfo?'Please add a booking reference or more details about the booking name and playing dates.':approve?'Confirmed as an established Club and recognised organiser.':'I cannot confirm this Club relationship from the information provided.'):note,...checks,...extra});onDone();}catch(e){setError(e.message);}finally{setBusy(false);}}
 return <article className="authority-request"><h4>{row.clubName} · {row.representativeName}</h4><>{row.representativePhotoUrl&&<img className="authority-profile-photo" src={row.representativePhotoUrl} alt={`${row.representativeName}, applicant`} referrerPolicy="no-referrer"/>}</><p>{row.ownerEmail}{row.contactPhone?` · Provided contact: ${row.contactPhone}`:''}</p>
  {row.method==='field'&&<dl className="authority-recognition"><dt>Booking name</dt><dd>{row.bookingName||'Not provided'}</dd><dt>Usual slot</dt><dd>{row.usualSlot||'Not provided'}</dd><dt>Dates to check</dt><dd>{row.firstPlayed} · {row.lastPlayed}</dd>{row.bookingReference&&<><dt>Reference</dt><dd>{row.bookingReference}</dd></>}</dl>}
  <p>{row.notes}</p>{row.alternativeEvidence&&<p><strong>Alternative evidence:</strong> {row.alternativeEvidence}</p>}{row.officeCheckRequestedAtMs&&<p role="status">{row.remindAtMs<=Date.now()?'Office-check reminder due.':'Office check postponed.'} {row.remindAtMs?new Date(row.remindAtMs).toLocaleString('en-ZA',{timeZone:'Africa/Johannesburg'}):''} · {row.officeCheckNote||''}</p>}
  {platform&&row.method==='field'&&<><p>Callback alternative · Field management: {fieldPhone?<a href={`tel:${fieldPhone}`}>{fieldPhone}</a>:'number missing'}</p>
   <label>Field manager who answered<input value={checks.contactPerson||''} maxLength={100} onChange={event=>setChecks(old=>({...old,contactPerson:event.target.value}))}/></label>
   <label className="authority-check"><input type="checkbox" checked={!!checks.phoneCheck} onChange={event=>setChecks(old=>({...old,phoneCheck:event.target.checked}))}/>I called the approved Field management number and recorded the response.</label></>}
  {row.contact&&<p>{row.contact.name} · {row.contact.role} · {row.contact.organisation} · {row.contact.contact}</p>}
  <p>Confirm only facts you know. A booking name alone is insufficient: recognise the signed-in email or check with the organiser through a contact you already have. This does not verify a bank account or enable payments.</p>
  {[['knowsRepresentative','I know this account’s user as the named person.'],['regularClub','This is an established club that regularly plays here or in our recognised competition/community.'],['authorisedContact','I recognise this person as an authorised Club organiser.'],...(platform?[['independentCheck','I independently checked and contacted the stated organisation; my evidence is recorded below.']]:[])].map(([field,label])=><label className="authority-check" key={field}><input type="checkbox" checked={!!checks[field]} onChange={e=>setChecks(old=>({...old,[field]:e.target.checked}))}/>{label}</label>)}
  <label>Factual reason, details needed, or independent-check evidence<textarea rows={2} maxLength={600} value={note} onChange={e=>setNote(e.target.value)}/></label>
  <button type="button" disabled={busy} onClick={()=>decide(true)}>Confirm</button><button type="button" disabled={busy} onClick={()=>decide(false)}>Cannot confirm</button><button type="button" disabled={busy} onClick={()=>decide(false,{needInfo:true})}>Need more details</button>{row.method==='field'&&<details><summary>Check office records later</summary>
   <label>Remind me at (South African time)<input type="datetime-local" value={remindAt} onChange={event=>setRemindAt(event.target.value)}/></label>
   <p>Add an optional factual note above. Choose a time within seven days. We will remind you around that time; this does not approve the Club.</p>
   <button type="button" disabled={busy||!remindAt} onClick={()=>decide(false,{defer:true,remindAtISO:new Date(`${remindAt}+02:00`).toISOString()})}>Set reminder</button>
  </details>}
  {error&&<p role="alert">{error}</p>}
 </article>;
}
export function ClubAuthorityInbox({venueId}){
 const [data,setData]=useState(null),[error,setError]=useState(''),[retry,setRetry]=useState(0);
 useEffect(()=>{let active=true;setError('');request({action:'inbox',venueId}).then(value=>{if(active)setData(value);}).catch(e=>{if(active)setError(e.message);});return()=>{active=false;};},[venueId,retry]);
 useEffect(()=>{const timer=setInterval(()=>{if(!document.hidden)setRetry(v=>v+1);},60000);const refresh=()=>setRetry(v=>v+1);window.addEventListener('focus',refresh);return()=>{clearInterval(timer);window.removeEventListener('focus',refresh);};},[]);
 return <section className="club-authority-panel"><h3>Club confirmations {data?.requests?.length?`(${data.requests.length})`:''}</h3>
  {!data&&!error&&<p role="status">Loading requests…</p>}{data&&!data.trusted&&<p>This Field needs FANM approval before it can verify club representatives. Contact support to arrange an independent check.</p>}
  {data?.trusted&&!data.requests.length&&<p>No outstanding requests.</p>}
  {data?.requests.map(row=><ReviewRequest key={row.id+row.revision} row={row} onDone={()=>setRetry(v=>v+1)}/>)}
  {error&&<p role="alert">{error}</p>}<button type="button" onClick={()=>setRetry(v=>v+1)}>Refresh</button>
 </section>;
}
export function ClubAuthorityDesk(){
 const user=auth.currentUser;
 const [data,setData]=useState(null),[error,setError]=useState(''),[retry,setRetry]=useState(0),[venueId,setVenueId]=useState(''),[note,setNote]=useState(''),[independentCheck,setCheck]=useState(false),[busy,setBusy]=useState(false);
 // This control is for the existing FANM operator; the backend also checks signed token authority.
 const operator=user?.emailVerified&&user.email==='nkululekolerato@gmail.com';
 useEffect(()=>{let active=true;if(!operator)return;request({action:'platform'}).then(value=>{if(active){setData(value);setError('');}}).catch(e=>{if(active)setError(e.message);});return()=>{active=false;};},[operator,retry]);
 async function trust(approve){setBusy(true);try{await request({action:'trustField',venueId,approve,note,independentCheck});setRetry(v=>v+1);setError('');}catch(e){setError(e.message);}finally{setBusy(false);}}
 if(!operator)return null;
 return <details className="club-authority-panel"><summary>FANM verification desk</summary><h3>Recognised Field verifiers</h3><label>Field<select value={venueId} onChange={e=>setVenueId(e.target.value)}><option value="">Choose a Field</option>{data?.venues.map(venue=><option key={venue.id} value={venue.id}>{venue.name}{venue.trusted?' · approved':''}</option>)}</select></label>
  {data?.venues.find(venue=>venue.id===venueId)?.managementPhone&&<p>Field management: <a href={`tel:${data.venues.find(venue=>venue.id===venueId).managementPhone}`}>{data.venues.find(venue=>venue.id===venueId).managementPhone}</a></p>}
  <label>Independent Field/manager verification evidence<textarea value={note} maxLength={600} onChange={e=>setNote(e.target.value)}/></label>
  <label className="authority-check"><input type="checkbox" checked={independentCheck} onChange={e=>setCheck(e.target.checked)}/>I independently checked this Field and its current manager.</label>
  <button type="button" disabled={busy||!venueId} onClick={()=>trust(true)}>Approve verifier</button><button type="button" disabled={busy||!venueId} onClick={()=>trust(false)}>Revoke verifier</button>
  <h3>Community-ground and callback applications</h3>{data?.requests.map(row=><ReviewRequest key={row.id+row.revision} row={row} platform fieldPhone={data?.venues.find(venue=>venue.id===row.venueId)?.managementPhone} onDone={()=>setRetry(v=>v+1)}/>)}
  {error&&<p role="alert">{error}</p>}<button type="button" onClick={()=>setRetry(v=>v+1)}>Refresh desk</button>
 </details>;
}
