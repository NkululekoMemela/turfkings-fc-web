import {guestScoutingEnabled} from "../core/guestScoutingEnabled.js";
import React,{useEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {auth} from '../firebaseConfig.js';
import {guestScoutRequest} from '../storage/guestScouting.js';
const MatchSignupPage=React.lazy(()=>import('../pages/MatchSignupPage.jsx'));
const PaymentPage=React.lazy(()=>import('../pages/PaymentPage.jsx'));
import './GuestScoutHub.css';
const date=ms=>new Date(ms).toLocaleString('en-ZA',{timeZone:'Africa/Johannesburg',weekday:'short',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
export default function GuestScoutHub({clubId,canManage=false,enabled=true,showBell=false}){
 const [inbox,setInbox]=useState({invitations:[],visits:[],enabled:true}),[prompt,setPrompt]=useState(null),[open,setOpen]=useState(false),[focusCampaign,setFocusCampaign]=useState('');
 const [visit,setVisit]=useState(null),[host,setHost]=useState(null),[payment,setPayment]=useState(null),[error,setError]=useState(''),[busy,setBusy]=useState(false),[refunds,setRefunds]=useState([]),[reason,setReason]=useState('');
 const [managerTarget,setManagerTarget]=useState('');
 const managerRef=useRef('');
 const manageClub=managerTarget||clubId,manager=Boolean(canManage||managerTarget);
 const epoch=useRef(0),dialog=useRef(null);
 enabled=enabled&&guestScoutingEnabled;
 const user=auth.currentUser;
 async function refresh(){
  const generation=++epoch.current;
  if(!enabled||!user?.emailVerified)return;
  try{
   const next=await guestScoutRequest({action:'inbox'});if(generation!==epoch.current)return;setInbox(next);
   const target=managerRef.current||clubId;
   if((canManage||managerRef.current)&&target){const [p,r]=await Promise.all([guestScoutRequest({action:'inspect',clubId:target}),guestScoutRequest({action:'refunds',clubId:target})]);if(generation!==epoch.current)return;setPrompt(p.prompt);setRefunds(r.requests);
    if(p.prompt&&!p.prompt.launched&&!sessionStorage.getItem('guest-scout-prompt:'+user.uid+':'+p.prompt.id)){setOpen(true);sessionStorage.setItem('guest-scout-prompt:'+user.uid+':'+p.prompt.id,'shown');}
   }
  }catch(e){if(generation===epoch.current)setError(e.message);}
 }
 useEffect(()=>{managerRef.current='';setManagerTarget('');setInbox({invitations:[],visits:[],enabled:true});setPrompt(null);setVisit(null);setHost(null);setPayment(null);setOpen(false);setError('');},[clubId,enabled,user?.uid]);
 useEffect(()=>{refresh();const timer=setInterval(refresh,60000);return()=>{epoch.current++;clearInterval(timer);};},[clubId,canManage,enabled,user?.uid]);
 useEffect(()=>{
  const show=event=>{if(!enabled)return;setFocusCampaign(event.detail?.campaignId||'');setOpen(true);refresh();if(event.detail?.guestGrantId)openVisit(event.detail.guestGrantId).catch(e=>setError(e.message));if(event.detail?.manageClubId){const target=event.detail.manageClubId;guestScoutRequest({action:'refunds',clubId:target}).then(r=>{managerRef.current=target;setManagerTarget(target);setRefunds(r.requests);refresh();}).catch(e=>setError(e.message));}};
  try{const request=JSON.parse(sessionStorage.getItem('fanm_guest_scout_open')||'null');if(request&&request.recipientUid===user?.uid&&(!request.homeClubId||request.homeClubId===clubId)){sessionStorage.removeItem('fanm_guest_scout_open');show({detail:request});}}catch{}
  const returnedVisit=new URL(window.location.href).searchParams.get('guestVisit');if(/^[a-f0-9]{64}$/.test(returnedVisit||'')&&enabled){const url=new URL(window.location.href);url.searchParams.delete('guestVisit');window.history.replaceState({},'',url);show({detail:{guestGrantId:returnedVisit}});}
  window.addEventListener('guest-scout-open',show);return()=>window.removeEventListener('guest-scout-open',show);
 },[enabled,user?.uid,clubId]);
 useEffect(()=>{
  if(!open)return;const previous=document.activeElement,overflow=document.body.style.overflow;document.body.style.overflow='hidden';dialog.current?.focus();
  const key=e=>{if(e.key==='Escape'){setOpen(false);setVisit(null);setPayment(null);}if(e.key==='Tab'){
   const items=[...dialog.current.querySelectorAll('button:not(:disabled),a[href],input:not(:disabled),textarea:not(:disabled),select:not(:disabled)')].filter(n=>n.getClientRects().length);const first=items[0],last=items.at(-1);
   if(!first){e.preventDefault();dialog.current.focus();}else if(e.shiftKey&&(document.activeElement===first||document.activeElement===dialog.current)){e.preventDefault();last.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}
  }};
  document.addEventListener('keydown',key);return()=>{document.body.style.overflow=overflow;document.removeEventListener('keydown',key);previous?.focus?.();};
 },[open]);
 async function run(action){if(busy)return;setBusy(true);setError('');try{await action();await refresh();window.dispatchEvent(new Event('guest-booking-changed'));}catch(e){setError(e.message);}finally{setBusy(false);}}
 async function openVisit(id){const r=await guestScoutRequest({action:'visit',guestGrantId:id});setVisit(r.visit);setHost(r.club);setPayment(null);setOpen(true);}
 if(!enabled||!user?.emailVerified)return null;
 const invitations=inbox.invitations.filter(c=>c.clubId!==clubId&&!inbox.visits.some(v=>v.campaignId===c.id));
 const count=invitations.length+inbox.visits.length+refunds.filter(r=>r.status==='pending').length;
 const identity=visit?{uid:user.uid,email:user.email,role:'player',actingRole:'player',isGuest:true,clubId:visit.hostClubId,playerId:visit.playerId,fullName:visit.hostDisplayName||visit.fullName,shortName:visit.hostDisplayName||visit.shortName,guestGrantId:visit.id,whatsappNumber:visit.whatsappNumber}:null;
 return <>
  {(count>0||prompt||managerTarget||showBell)&&<button type="button" className="guest-scout-launcher guest-scout-bell" aria-label={`Notifications · ${count} pending guest invitations or bookings`} onClick={()=>{setOpen(true);refresh();}}><span aria-hidden="true">🔔</span>{count>0&&<em>{count}</em>}</button>}
  {open&&createPortal(<section ref={dialog} tabIndex={-1} role="dialog" aria-modal="true" aria-label="Guest players" className="guest-scout-overlay">
   <div className="guest-scout-content"><header style={{display:'flex',justifyContent:'space-between',alignItems:'center'}}><h2>{visit?'Your guest booking':'Guest invitations'}</h2><button type="button" className="secondary-btn" onClick={()=>{setOpen(false);setVisit(null);setPayment(null);}}>Close</button></header>
   {error&&<p role="alert" className="guest-scout-error">{error}</p>}
   {busy&&<p role="status">Please wait…</p>}
   <React.Suspense fallback={<p role="status">Opening your booking…</p>}>
   {visit&&host?<>
    <p><span className="guest-scout-badge">Guest</span> {visit.fullName} · {host.name} · {date(visit.kickoffMs)}</p>
    <p className="small">Your home Club membership and player card stay with {visit.homeClubName}. Guest access ends {date(visit.expiresAtMs)}.</p>
    {visit.kickoffMs<=Date.now()?<p>This match day has passed. You can still request a refund review during your guest access period.</p>:payment?<PaymentPage activeClubId={host.id} activeSeasonId={visit.activeSeasonId} identity={identity} activeRole="player" paymentContext={payment} onBack={()=>setPayment(null)} onDone={()=>setPayment(null)}/>:<MatchSignupPage key={visit.id} guestVisit={visit} identity={identity} currentUser={user} activeRole="player" activeClubId={host.id} activeClub={host} activeSeasonId={visit.activeSeasonId} onBack={()=>{setVisit(null);setPayment(null);}} onProceedToPayment={setPayment}/>}
    <details className="guest-scout-tile"><summary>Request a refund review</summary><p>Your host’s refund policy applies. A request does not automatically approve or send a refund.</p><textarea aria-label="Reason for refund request" value={reason} maxLength={1000} onChange={e=>setReason(e.target.value)}/><button disabled={busy||reason.trim().length<10} className="secondary-btn" onClick={()=>run(async()=>{await guestScoutRequest({action:'refund',guestGrantId:visit.id,reason});setReason('');window.alert('Refund review requested. Your captain will be notified.');})}>Submit request</button></details>
   </>:<>
    {manager&&prompt&&<article className="guest-scout-tile guest-scout-invite-card">
      <span className="guest-scout-eyebrow">YOUR MATCH, FULL OF POSSIBILITIES</span>
      <svg className="guest-scout-pitch" viewBox="0 0 320 130" role="img" aria-label={`${prompt.signupCount} players signed up, ${prompt.spots} open places to fill to ten`}>
        <rect x="14" y="12" width="292" height="106" rx="16" fill="#134e43" stroke="#69ddb2" strokeOpacity=".5"/>
        <path d="M160 12v106M14 42h28v46H14M306 42h-28v46h28" fill="none" stroke="#b3f9db" strokeOpacity=".35"/>
        <circle cx="160" cy="65" r="25" fill="none" stroke="#b3f9db" strokeOpacity=".35"/>
        {Array.from({length:10},(_,i)=><g key={i} transform={`translate(${66+(i%5)*47} ${i<5?42:88})`}><circle r="13" fill={i<Math.min(10,prompt.signupCount)?'#afffc9':'#153d39'} stroke={i<Math.min(10,prompt.signupCount)?'#afffc9':'#afffc9'} strokeDasharray={i<prompt.signupCount?undefined:'3 3'}/><text textAnchor="middle" y="4" fill={i<prompt.signupCount?'#07372e':'#afffc9'} fontSize="12" fontWeight="800">{i<prompt.signupCount?'✓':'+'}</text></g>)}
      </svg>
      <h3>{prompt.spots} open place{prompt.spots===1?'':'s'}. One invitation.</h3><p className="guest-scout-count">{prompt.signupCount} players ready · Fill your match to 10</p><p>{date(prompt.kickoffMs)} · Invite players from other FANM Clubs to fill your match to 10.</p><p>Invite the FANM community. Guests book and pay, while keeping their home Club profile.</p><div className="guest-scout-actions"><button disabled={busy||prompt.launched} className="primary-btn" onClick={()=>run(()=>guestScoutRequest({action:'launch',clubId:manageClub,matchDayId:prompt.matchDayId}))}>{prompt.closed?'Invitations closed':prompt.launched?'Invitation sent':'Scout from other clubs'}</button>{prompt.launched&&!prompt.closed&&<button disabled={busy} className="secondary-btn" onClick={()=>run(()=>guestScoutRequest({action:'close',clubId:manageClub,campaignId:prompt.id}))}>Stop inviting</button>}</div></article>}
    {invitations.map(c=><article key={c.id} className="guest-scout-tile" style={focusCampaign===c.id?{borderColor:'#a7ffcd'}:undefined}><h3>{c.clubName} needs {c.spots} guest player{c.spots===1?'':'s'}</h3><p>{date(c.kickoffMs)} · R{c.price} match contribution</p><p>{c.location}</p><p>Accepting adds your name to this match’s signup matrix. You still need to pay using the host’s available payment method.</p><p className="small">The host can see your name, photo and home Club player card to balance teams. Temporary access ends seven days after the match day; match, payment and submitted refund records remain in history.</p><button disabled={busy} className="primary-btn" onClick={()=>run(async()=>{const r=await guestScoutRequest({action:'accept',campaignId:c.id,homeClubId:clubId});await openVisit(r.visit.id);})}>Accept & book my spot</button></article>)}
    {inbox.visits.map(v=><article key={v.id} className="guest-scout-tile"><span className="guest-scout-badge">Guest booking</span><h3>{v.fullName}</h3><p>{date(v.kickoffMs)} · {v.hostClubId}</p><button className="primary-btn" disabled={busy} onClick={()=>run(()=>openVisit(v.id))}>Open signup & payment</button></article>)}
    {!prompt&&!invitations.length&&!inbox.visits.length&&<p>No open guest invitations or bookings right now.</p>}
    {manager&&refunds.length>0&&<section><h3>Guest refund reviews</h3>{refunds.map(r=><article key={r.id} className="guest-scout-tile"><strong>{r.playerName} · {r.matchDayId}</strong><p>{r.reason}</p><p>Status: {r.status}</p><div className="guest-scout-actions">{['approved','declined','refunded'].map(status=><button disabled={busy||status===r.status} key={status} className="secondary-btn" onClick={()=>{const note=window.prompt(status==='refunded'?'Payment/refund reference (after sending the refund)':'Review note');if(note)run(()=>guestScoutRequest({action:'reviewRefund',clubId:manageClub,requestId:r.id,status,note}));}}>{status==='refunded'?'Record refund paid':status==='approved'?'Approve review':'Decline'}</button>)}</div><p className="small">Recording a decision does not move money.</p></article>)}</section>}
    <div className="guest-scout-preference"><div><strong>Open to a game?</strong><p>Receive invitations from other Clubs.</p></div><button type="button" role="switch" aria-label="Receive guest invitations from other Clubs" aria-checked={inbox.enabled} disabled={busy} onClick={()=>run(()=>guestScoutRequest({action:'preferences',enabled:!inbox.enabled}))}><span/></button></div>
   </>}
   </React.Suspense>
   </div>
  </section>,document.body)}
 </>;
}
