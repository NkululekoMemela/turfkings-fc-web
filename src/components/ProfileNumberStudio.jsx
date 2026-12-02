import {kitShopRequest} from "../storage/kitShopGateway.js";
import {createPortal} from "react-dom";
import {kitColourName} from "./ProfileKitEditor.jsx";
import React,{useEffect,useRef,useState} from "react";
import {doc,onSnapshot} from "firebase/firestore";
import {auth,db,getActiveFirebaseFunctionsBaseUrl} from "../firebaseConfig.js";
export async function numberRequest(body){const user=auth.currentUser;if(!user?.uid||!user.emailVerified)throw new Error("Sign in first.");const response=await fetch(`${getActiveFirebaseFunctionsBaseUrl()}/clubPlayerNumbers`,{method:"POST",headers:{"Content-Type":"application/json",Authorization:`Bearer ${await user.getIdToken()}`},body:JSON.stringify(body)});const result=await response.json();if(auth.currentUser?.uid!==user.uid)throw new Error("Your account changed.");if(!response.ok||result.error)throw new Error(result.error||"Number operation failed.");return result;}
const clubKitCache=new Map();
export function useClubKit(clubId){const [value,setValue]=useState(()=>({clubId,kit:clubKitCache.get(clubId)||{}}));useEffect(()=>{setValue({clubId,kit:clubKitCache.get(clubId)||{}});if(!clubId)return;return onSnapshot(doc(db,"clubs",clubId),snap=>{const data=snap.data()||{};const kit={homeColor:data.homeColor,awayColor:data.awayColor};clubKitCache.set(clubId,kit);setValue({clubId,kit});},()=>{});},[clubId]);return value.clubId===clubId?value.kit:clubKitCache.get(clubId)||{};}
function colour(value){const known={red:"#dc2626",blue:"#2563eb",green:"#16a34a",yellow:"#facc15",orange:"#f97316",white:"#ffffff",black:"#111827",purple:"#9333ea",pink:"#ec4899",navy:"#172554"};return /^#[0-9a-f]{6}$/i.test(value||"")?value:known[String(value||"").toLowerCase()]||"#64748b";}
function Kit({label,color,number,bib=false}){const fill=colour(color),n=parseInt(fill.slice(1),16),light=((n>>16)*299+((n>>8)&255)*587+(n&255)*114)>150000;return <figure className="studio-kit"><svg viewBox="0 0 120 125" role="img" aria-label={`${label}, ${color||"colour not set"}, number ${number??"unassigned"}`}><defs><linearGradient id={`kit-${label.replace(/\W/g,"")}`} x2="1" y2="1"><stop stopColor="white" stopOpacity=".2"/><stop offset="1" stopColor="black" stopOpacity=".22"/></linearGradient></defs><path d={bib?"M35 10H46Q60 28 74 10H85L88 44V112H32V44Z":"M35 10 9 28l13 26 15-8v66h46V46l15 8 13-26-26-18-14 9H49Z"} fill={fill} stroke="currentColor" strokeOpacity=".22"/><path d={bib?"M35 10H46Q60 28 74 10H85L88 44V112H32V44Z":"M35 10 9 28l13 26 15-8v66h46V46l15 8 13-26-26-18-14 9H49Z"} fill={`url(#kit-${label.replace(/\W/g,"")})`}/>{bib?<><path d="M35 12v24l5 8v63M85 12v24l-5 8v63M46 14Q60 32 74 14M38 107h44" fill="none" stroke={light?"#111827":"#ffffff"} strokeOpacity=".25" strokeWidth="1.5"/><path d="m43 40 5 64M77 40l-5 64" stroke="#000" strokeOpacity=".12" strokeWidth="3"/></>:<><path d="m35 13 14 10q11 7 22 0l14-10M24 46l8-4M88 42l8 4M39 106h42" fill="none" stroke={light?"#111827":"#ffffff"} strokeOpacity=".3" strokeWidth="2"/><path d="M42 36v65M78 36v65" stroke="#000" strokeOpacity=".13" strokeWidth="3"/><path d="M53 23h14" stroke="#fff" strokeOpacity=".4" strokeWidth="2"/></>}<path d="M48 36h24v54H48Z" fill="#ffffff" fillOpacity=".025"/><text x="60" y="81" textAnchor="middle" fill={light?"#111827":"#ffffff"} fontSize="36" fontWeight="850" fontFamily="system-ui">{number??"—"}</text></svg><figcaption>{label}<small>{kitColourName(color)||"Colour not set"}</small></figcaption></figure>;}
export function ProfileKitDisplay({club,clubId,draft,number,onOpenShop}){
 const [assignment,setAssignment]=useState(null);
 useEffect(()=>{let active=true;setAssignment(null);if(!clubId||!auth.currentUser?.emailVerified)return;
  kitShopRequest({action:"assignedBibs",clubId}).then(result=>{if(active)setAssignment({clubId,bibs:result.bibs||[]});}).catch(()=>{});
  return()=>{active=false;};
 },[clubId,auth.currentUser?.uid]);
 const assigned=assignment?.clubId===clubId?assignment.bibs:[];
 const bibs=assigned.length?assigned:(draft.ownsNumberedBib==="yes"?[{color:draft.bibColor,number},...(draft.additionalBibs||[]).slice(0,1).map(color=>({color,number}))]:[]);
 const tile=(key,label,color,available,bib=false,shirtNumber=number)=><div key={key} className={`profile-owned-kit ${available?"is-owned":"is-missing"}`}><span className="kit-ownership-status">{available?(bib?"✓ Assigned Club bib":"✓ I own"):(bib?"Ask your captain":"Not acquired")}</span><Kit label={label} color={color} number={available?shirtNumber:null} bib={bib}/></div>;
 return <section className="profile-kit-inventory" aria-label="Your kit and assigned Club bibs"><div className="profile-kit-inventory-heading"><strong>My kit</strong><span>My number · Club bibs</span></div><div className="studio-kit-rail">
  {tile("home","Home jersey",club.homeColor,draft.ownsHomeShirt==="yes")}
  {tile("away","Away jersey",club.awayColor,draft.ownsAwayShirt==="yes")}
  {bibs.length?bibs.slice(0,2).map((bib,index)=>tile(`bib-${index}`,index?"Second Club bib":"Assigned Club bib",bib.color,true,true,bib.number??number)):tile("bib","Club bib","",false,true)}
 </div><p className="kit-edit-hint">You own your number. Bibs belong to your Club and are assigned for your use while you play for the team. Ask your captain to arrange your bib.</p>
 {onOpenShop&&<button type="button" className="secondary-btn" onClick={()=>onOpenShop()}>Order Club bibs</button>}</section>;
}
export default function ProfileNumberStudio({clubId,member,club,onChanged}){
 const [open,setOpen]=useState(false),[offers,setOffers]=useState([]),[admin,setAdmin]=useState(false),[target,setTarget]=useState(""),[availability,setAvailability]=useState(null),[quote,setQuote]=useState(null),[discussed,setDiscussed]=useState(false),[error,setError]=useState(""),[busy,setBusy]=useState(false);
 const [transfer,setTransfer]=useState(null),[paid,setPaid]=useState(false);
 const refresh=async()=>{const result=await numberRequest({action:"inbox",clubId});setOffers(result.offers);setAdmin(result.isAdmin);return result;};
 useEffect(()=>{let active=true,previous=null;const load=()=>numberRequest({action:"inbox",clubId}).then(result=>{if(!active)return;const changed=previous&&result.offers.some(item=>["approved","completed"].includes(item.status)&&[item.buyerId,item.holderId].includes(member.id)&&previous.get(item.id)!==item.status);previous=new Map(result.offers.map(item=>[item.id,item.status]));setOffers(result.offers);setAdmin(result.isAdmin);if(changed)onChanged?.();}).catch(()=>{});load();const id=setInterval(load,30000);return()=>{active=false;clearInterval(id);};},[clubId,member.id]);
 const run=async task=>{setBusy(true);setError("");try{await task();await refresh();onChanged?.();}catch(error){setError(error.message);}finally{setBusy(false);}};
 const act=(offer,decision)=>run(()=>numberRequest({action:"respond",clubId,memberId:member.id,offerId:offer.id,decision}));
 const check=async()=>{setBusy(true);setError("");setQuote(null);setDiscussed(false);try{const result=await numberRequest({action:"availability",clubId,memberId:member.id,number:target});setAvailability(result.availability);}catch(error){setAvailability(null);setError(error.message);}finally{setBusy(false);}};
 const clear=()=>{setAvailability(null);setQuote(null);setTarget("");setDiscussed(false);};
 const count=offers.filter(item=>["pending","accepted"].includes(item.status)).length;
 return <details className="card profile-number-inline" open={open} onToggle={event=>setOpen(event.currentTarget.open)}>
  <summary><span>Shirt number requests</span><small>{count||"Choose your number"}</small></summary>
  <div className="profile-number-inline-body">
   <p className="muted">Available numbers go to your captain/admin for approval, free of charge. First come, first served. A number reservation does not include a jersey or bib.</p>
   {error&&<p role="alert" className="error-text">{error}</p>}
   <fieldset disabled={busy}><legend>Find your club number</legend>
    <label>Number<input className="text-input" inputMode="numeric" maxLength={3} value={target} onChange={e=>{setTarget(e.target.value);setAvailability(null);setQuote(null);setDiscussed(false);}}/></label>
    <button type="button" className="secondary-btn" disabled={!/^\d{1,3}$/.test(target)} onClick={check}>{busy?"Checking…":"Check number"}</button>
    {availability?.kind==="available"&&<div className="number-route-card"><strong>#{availability.number} is available</strong><p>Request it from your captain/admin. Your current number stays yours until approval.</p><button type="button" className="primary-btn" onClick={()=>run(async()=>{await numberRequest({action:"requestFree",clubId,memberId:member.id,number:availability.number});clear();})}>Request from captain/admin · Free</button></div>}
    {availability?.kind==="own"&&<p>You already hold #{availability.number}.</p>}
    {availability?.kind==="pending"&&<p>{availability.mine?"Your request is awaiting captain/admin approval.":"Another player requested this number first. Please choose another number or wait for the captain’s decision."}</p>}
    {availability?.kind==="conflict"&&<p>This number has conflicting records. Ask your captain/admin to resolve them.</p>}
    {availability?.kind==="held"&&<div className="number-route-card"><strong>#{availability.number} belongs to {availability.holderName}</strong>
     <p>Speak to {availability.holderName} first. Respect their first claim and right to decline without pressure; they may already have bought printed kit.</p>
     <label className="studio-consent"><input type="checkbox" checked={discussed} onChange={e=>setDiscussed(e.target.checked)}/>We have spoken, and I understand they can decline.</label>
     <button type="button" className="secondary-btn" disabled={!discussed} onClick={()=>run(async()=>{const result=await numberRequest({action:"quote",clubId,memberId:member.id});setQuote(result.quote);})}>Check transfer price · US$10</button>
     {quote&&<><p>{quote.currency} {quote.amount.toFixed(2)} · US$10<br/><small>Rate date: {quote.date} · <a href="https://www.exchangerate-api.com" target="_blank" rel="noreferrer">Rates by ExchangeRate-API</a>. Quote valid for 15 minutes. Pay your teammate directly after agreement.</small></p><button type="button" className="primary-btn" disabled={!discussed} onClick={()=>run(async()=>{await numberRequest({action:"offer",clubId,memberId:member.id,number:availability.number,holderId:availability.holderId,quoteId:quote.id,discussed});clear();})}>Send offer to {availability.holderName}</button></>}
    </div>}
   </fieldset>
   {offers.map(offer=><article key={offer.id} className="studio-offer">
    <strong>#{offer.number} · {offer.buyerName}{offer.kind==="allocation"?" → Captain/admin":` → ${offer.holderName}`}</strong>
    <p>{offer.kind==="allocation"?"Available-number request · Free":`${offer.quote.currency} ${offer.quote.amount.toFixed(2)}`} · {offer.status}</p>
    {offer.kind==="allocation"&&admin&&offer.status==="pending"&&<div className="actions-row">{["approved","declined"].map(decision=><button key={decision} type="button" disabled={busy} onClick={()=>run(()=>numberRequest({action:"decideFree",clubId,memberId:member.id,offerId:offer.id,decision}))}>{decision==="approved"?"Approve number":"Decline request"}</button>)}</div>}
    {offer.kind!=="allocation"&&offer.holderId===member.id&&["pending","accepted"].includes(offer.status)&&<>{offer.status==="pending"&&<button type="button" disabled={busy} onClick={()=>act(offer,"accepted")}>Accept</button>}<button type="button" disabled={busy} onClick={()=>act(offer,"declined")}>Decline</button></>}
    {offer.kind!=="allocation"&&offer.holderId===member.id&&offer.status==="declined"&&<button type="button" disabled={busy} onClick={()=>act(offer,"reopened")}>Reopen discussion</button>}
    {offer.kind!=="allocation"&&admin&&offer.status==="accepted"&&<><button type="button" disabled={busy} onClick={()=>{setTransfer(offer.id);setPaid(false);}}>Review transfer</button>{transfer===offer.id&&<div className="inline-transfer-review"><p>The buyer’s old number will be released. The seller becomes unassigned. Printed kit and saved match sheets stay as they are.</p><label className="studio-consent"><input type="checkbox" checked={paid} onChange={e=>setPaid(e.target.checked)}/>Both players confirmed payment of {offer.quote.currency} {offer.quote.amount.toFixed(2)} to the holder.</label><button type="button" className="primary-btn" disabled={busy||!paid} onClick={()=>run(async()=>{await numberRequest({action:"complete",clubId,memberId:member.id,offerId:offer.id,paymentConfirmed:true,holderPaymentConfirmed:true});setTransfer(null);setPaid(false);})}>Confirm transfer</button></div>}</>}
   </article>)}
  </div>
 </details>;
}
