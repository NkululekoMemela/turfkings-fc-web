import React,{useEffect,useMemo,useState} from 'react';
import {ref,uploadBytes,getDownloadURL} from 'firebase/storage';
import {auth,storage} from '../firebaseConfig.js';
import {clubAuthorityRequest as request} from '../storage/clubAuthorityGateway.js';
import {nearbyFields} from '../core/fieldDiscovery.mjs';
import './ClubAuthorityPanel.css';
export default function ClubAuthorityPanel({clubId,clubName,representativeName,contactPhone='',location={},usualSlot='',onApproved,onPhoto,onSubmitted}){
 const [status,setStatus]=useState(null),[fields,setFields]=useState([]),[venueId,setVenueId]=useState(''),[community,setCommunity]=useState(false),[consent,setConsent]=useState(false),[notes,setNotes]=useState(''),[photo,setPhoto]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[retry,setRetry]=useState(0),[limit,setLimit]=useState(6),[evidence,setEvidence]=useState('');
 useEffect(()=>{let active=true;onApproved?.(false);
  Promise.all([request({action:'status',clubId,clubName}),request({action:'fields'})]).then(([value,choices])=>{if(!active)return;setStatus(value);setFields(choices.fields||[]);onApproved?.(value.approved||value.setupAllowed);if(value.request?.representativePhotoUrl){setPhoto({url:value.request.representativePhotoUrl,path:value.request.representativePhotoPath});onPhoto?.(value.request.representativePhotoUrl);}}).catch(e=>active&&setError(e.message));return()=>{active=false;};
 },[clubId,clubName,retry]);
 const ordered=useMemo(()=>nearbyFields(fields,location),[fields,location]),selected=fields.find(field=>field.id===venueId);
 async function upload(file){if(!file)return;setBusy(true);setError('');try{if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>=5*1024*1024)throw Error('Choose a clear JPG, PNG or WebP photo under 5 MB.');const uid=auth.currentUser?.uid;if(!uid)throw Error('Sign in first.');const ext=file.type==='image/jpeg'?'jpg':file.type==='image/png'?'png':'webp',path=`clubAuthorityPhotos/${uid}/${crypto.randomUUID()}.${ext}`,target=ref(storage,path);await uploadBytes(target,file,{contentType:file.type,customMetadata:{ownerUid:uid}});const url=await getDownloadURL(target);setPhoto({path,url});onPhoto?.(url);}catch(e){setError(e.message);}finally{setBusy(false);}}
 async function send(action='request'){setBusy(true);setError('');try{
  await request(action==='alternative'?{action,clubId,evidence}:{action,clubId,clubName,representativeName,representativePhotoPath:photo?.path,method:community?'community':'field',venueId,contactPhone,bookingName:representativeName,usualSlot,notes,declaration:consent});
  const value=await request({action:'status',clubId,clubName});setStatus(value);onApproved?.(value.setupAllowed||value.approved);if(action==='request'||action==='devTest')onSubmitted?.();
 }catch(e){setError(e.message);}finally{setBusy(false);}}
 const sent=status?.setupAllowed||status?.approved;
 return <section className="club-authority-panel authority-simple"><h3>{status?.approved?'Your Club identity':'Who knows your Club?'}</h3>
  {sent?<><p role="status" className="authority-good">{status.approved?(status.devTest?'DEV test saved.':'Identity confirmed.'):'Request sent. Finish your Club setup while we check.'}</p>{status.request?.venueName&&<p>{status.request.venueName}</p>}{status.request?.decisionNote&&<p>{status.request.decisionNote}</p>}
   {!status.approved&&<details><summary>Need another way to verify?</summary><p>Send a league contact, booking reference or evidence link for FANM to check. Payfast setup remains in the payments step.</p><textarea rows={3} maxLength={1200} value={evidence} onChange={e=>setEvidence(e.target.value)} aria-label="Alternative verification details"/><button type="button" disabled={busy||evidence.trim().length<15} onClick={()=>send('alternative')}>Send to FANM</button>{status.request?.alternativeRequestedAtMs&&<p role="status">Alternative details received.</p>}</details>}
  </>:<>
   <p>Select a registered Field that knows {clubName||'your Club'}. With your permission, we’ll contact its management to confirm your role.</p>
   <label className="authority-photo-choice">{photo&&<img className="authority-profile-photo" src={photo.url} alt="Your profile"/>}<span>{photo?'Change your photo':'Add your photo'}</span><input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={e=>upload(e.target.files?.[0])}/></label>
   <div className="authority-fields" role="group" aria-label="Fields near your Club">{ordered.slice(0,limit).map(field=><button type="button" key={field.id} className="authority-field-tile" aria-pressed={!community&&venueId===field.id} onClick={()=>{setCommunity(false);setVenueId(field.id);setConsent(false);}}>{field.logoUrl?<img src={field.logoUrl} alt="" loading="lazy"/>:<span className="authority-field-placeholder" aria-hidden="true">⚽</span>}<strong>{field.name}</strong><small>{[field.suburb,field.city].filter(Boolean).join(', ')||'Registered Field'}</small>{field.distanceKm!=null&&<small>{field.distanceKm<1?'Less than 1':Math.round(field.distanceKm)} km from your Club</small>}{field.managerName&&<small>{field.managerName}</small>}{field.self&&<small>Independent FANM review</small>}</button>)}</div>
   {!fields.length&&status&&<p>No Fields found yet. You can use the community-ground option.</p>}
   {ordered.length>limit&&<button type="button" onClick={()=>setLimit(value=>value+6)}>Show more Fields</button>}
   <button type="button" className="authority-community" aria-pressed={community} onClick={()=>{setCommunity(value=>!value);setVenueId('');setConsent(false);}}>We use a free community ground</button>
   {(selected||community)&&<><label className="authority-check"><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)}/>{community?'I agree that FANM may contact me to confirm my Club and role.':`I agree that ${selected.name} management may be contacted to confirm I lead ${clubName}.`}</label><details><summary>Add a booking name or note (optional)</summary><textarea rows={2} maxLength={600} value={notes} onChange={e=>setNotes(e.target.value)} aria-label="Booking note"/></details></>}
   <button type="button" disabled={busy||!photo||!consent||(!venueId&&!community)} onClick={()=>send()}>{busy?'Sending…':'Send check & continue'}</button>
   {status?.canDevTest&&<details className="authority-dev-test"><summary>DEV testing</summary><button type="button" disabled={busy||!photo} onClick={()=>send('devTest')}>Finish a DEV test without contacting a Field</button></details>}
  </>}
  {error&&<p role="alert">{error}</p>}{!sent&&<button type="button" disabled={busy} onClick={()=>setRetry(value=>value+1)}>Refresh Fields</button>}
 </section>;
}
