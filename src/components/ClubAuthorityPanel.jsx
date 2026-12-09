import React,{useEffect,useState} from 'react';
import {ref,uploadBytes,getDownloadURL} from 'firebase/storage';
import {auth,storage} from '../firebaseConfig.js';
import {clubAuthorityRequest as request} from '../storage/clubAuthorityGateway.js';
import './ClubAuthorityPanel.css';
export default function ClubAuthorityPanel({clubId,clubName,representativeName,contactPhone="",onApproved,onPhoto}){
 const [status,setStatus]=useState(null),[fields,setFields]=useState([]),[draft,setDraft]=useState({method:'field',venueId:'',firstPlayed:'',lastPlayed:'',notes:'',bookingName:'',usualSlot:'',bookingReference:'',declaration:false}),[error,setError]=useState(''),[busy,setBusy]=useState(false),[retry,setRetry]=useState(0),[photo,setPhoto]=useState(null);
 useEffect(()=>{let active=true;setStatus(null);setError('');onApproved?.(false);
  if(!clubId||!clubName)return;
  Promise.all([request({action:'status',clubId,clubName}),request({action:'fields'})]).then(([row,choices])=>{if(active){setStatus(row);setFields(choices.fields);if(row.request&&!row.approved)setDraft(old=>({...old,...Object.fromEntries(["bookingName","usualSlot","bookingReference","firstPlayed","lastPlayed","notes"].map(field=>[field,row.request[field]||old[field]||""]))}));onApproved?.(row.approved);}}).catch(e=>{if(active)setError(e.message);});
  return()=>{active=false;};
 },[clubId,clubName,representativeName,retry]);
 const update=(field,value)=>setDraft(old=>({...old,[field]:value}));
 async function uploadPhoto(file){if(!file)return;setBusy(true);setError('');try{
 if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>5*1024*1024)throw Error('Choose a JPEG, PNG or WebP photo under 5 MB.');
 const uid=auth.currentUser?.uid;if(!uid)throw Error('Sign in first.');
 const extension=file.type==='image/jpeg'?'jpg':file.type==='image/png'?'png':'webp';
 const path=`clubAuthorityPhotos/${uid}/${crypto.randomUUID()}.${extension}`,target=ref(storage,path);
 await uploadBytes(target,file,{contentType:file.type,customMetadata:{ownerUid:uid}});
 const url=await getDownloadURL(target);setPhoto({path,url});onPhoto?.(url);
 }catch(e){setError(e.message);}finally{setBusy(false);}}
 async function submit(action){setBusy(true);setError('');try{await request(action!=='request'?{action,clubId}:{...draft,action:'request',clubId,clubName,representativeName,contactPhone,representativePhotoPath:photo?.path});setRetry(v=>v+1);}catch(e){setError(e.message);}finally{setBusy(false);}}
 return <section className="club-authority-panel"><h3>Confirm your Club</h3>
  <p>For established clubs that already play regularly. Confirmation checks your Club relationship and authority to represent it. Payfast verification is separate.</p>
  {status?.approved?<p role="status" className="authority-good">Club authority confirmed. You can finish registration.</p>:status?.request?.status==='pending'&&status.request.expiresAtMs>Date.now()?<>
   <p role="status">Awaiting {status.request.method==='field'?status.request.venueName:'FANM community-ground review'}. We will notify you when a decision is recorded. Return here to check; requests expire after 14 days.</p>
   <button type="button" disabled={busy} onClick={()=>setRetry(v=>v+1)}>Check response</button>
   <button type="button" disabled={busy} onClick={()=>submit('cancel')}>Cancel request</button>
   {status.request.method==='field'&&<details><summary>Need another way?</summary>
    {status.request.callbackRequestedAtMs?<p>FANM phone follow-up requested. Your Field can still confirm through the app.</p>:<button type="button" disabled={busy} onClick={()=>submit('requestCall')}>Ask FANM to verify by phone</button>}
   </details>}

  </>:<>
   {status?.request?.decisionNote&&<p>Previous response: {status.request.decisionNote}</p>}
   <label>Your profile photo (required for Club organisers)<input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={event=>uploadPhoto(event.target.files?.[0])}/></label>
   <small>Upload a clear, recent photo of yourself. It is shared with your verifier to help them recognise you. Other players do not need a photo.</small>
   {photo&&<img className="authority-profile-photo" src={photo.url} alt="Your verification profile"/>}
   <label>Verification route<select value={draft.method} onChange={e=>update('method',e.target.value)}><option value="field">A Field where we regularly play</option><option value="community">Free-access community ground</option></select></label>
   {draft.method==='field'?<label>Recognised Field<select value={draft.venueId} onChange={e=>update('venueId',e.target.value)}><option value="">Choose a Field</option>{fields.map(field=><option key={field.id} value={field.id}>{field.name}</option>)}</select><small>Only independently approved Fields can confirm clubs. If yours is missing, contact support or use the community review route.</small></label>:<>
    <p>Free community grounds are welcome. Give an independent local league, sports association or municipal sports officer who knows your established club. FANM checks their role and contacts them independently. Teammate votes alone are insufficient.</p>
    {[['contactName','Contact person'],['organisation','League, association or municipality'],['contactRole','Their official role'],['contact','Official email or telephone']].map(([field,label])=><label key={field}>{label}<input value={draft[field]||''} maxLength={150} onChange={e=>update(field,e.target.value)}/></label>)}
   </>}
   {draft.method==='field'&&<>
    <label>Name used for bookings<input value={draft.bookingName} maxLength={100} placeholder="The name the office writes in its book" onChange={e=>update('bookingName',e.target.value)}/></label>
    <label>Usual playing day and time<input value={draft.usualSlot} maxLength={120} placeholder="For example Wednesdays, 17:30–19:00" onChange={e=>update('usualSlot',e.target.value)}/></label>
    <label>Booking or receipt reference, if available<input value={draft.bookingReference} maxLength={80} onChange={e=>update('bookingReference',e.target.value)}/></label>
   </>}
   <div className="authority-dates">{[['firstPlayed','Earlier playing date'],['lastPlayed','Recent playing date']].map(([field,label])=><label key={field}>{label}<input type="date" value={draft[field]} onChange={e=>update(field,e.target.value)}/></label>)}</div>
   <small>Give two actual playing dates at least one week apart.</small>
   <label>{draft.method==='field'?'Anything else to help the Field recognise your Club? (optional)':'Where and how regularly do you play?'}<textarea rows={3} maxLength={600} value={draft.notes} onChange={e=>update('notes',e.target.value)}/></label>
   <label className="authority-check"><input type="checkbox" checked={draft.declaration} onChange={e=>update('declaration',e.target.checked)}/>I am authorised to represent this established Club and agree to share these details with its verifier.</label>
   <button type="button" disabled={busy||!status||!photo} onClick={()=>submit('request')}>{busy?'Sending…':'Request confirmation'}</button>
  </>}
  {error&&<p role="alert">{error}</p>}{error&&<button type="button" disabled={busy} onClick={()=>setRetry(v=>v+1)}>Retry</button>}
 </section>;
}
