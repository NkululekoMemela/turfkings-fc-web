import React,{useEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {onAuthStateChanged} from 'firebase/auth';
import {auth} from '../firebaseConfig.js';
import {ClubAuthorityDesk,ClubAuthorityInbox} from './ClubAuthorityReview.jsx';
import './ClubAuthorityPanel.css';
export default function ClubAuthorityDialog({venueId,platform=false,onClose}){
 const dialog=useRef(null),close=useRef(onClose);close.current=onClose;
 useEffect(()=>{
  const previous=document.activeElement,overflow=document.body.style.overflow,uid=auth.currentUser?.uid;
  document.body.style.overflow='hidden';dialog.current?.querySelector('button')?.focus();
  const unsubscribe=onAuthStateChanged(auth,user=>{if(!user||user.uid!==uid)close.current();});
  function keys(event){
   if(event.key==='Escape'){event.preventDefault();close.current();return;}
   if(event.key!=='Tab')return;
   const items=[...dialog.current.querySelectorAll('button:not(:disabled),input:not(:disabled),select:not(:disabled),textarea:not(:disabled),a[href],summary')].filter(node=>node.getClientRects().length);
   if(!items.length){event.preventDefault();return;}
   const first=items[0],last=items.at(-1);
   if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}
   else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}
  }
  document.addEventListener('keydown',keys);
  return()=>{unsubscribe();document.removeEventListener('keydown',keys);document.body.style.overflow=overflow;if(previous?.isConnected)previous.focus();};
 },[]);
 return createPortal(<div className="authority-dialog-backdrop" onClick={event=>{if(event.target===event.currentTarget)onClose();}}>
  <section ref={dialog} className="authority-dialog" role="dialog" aria-modal="true" aria-label="Club verification">
   <header className="authority-dialog-header"><h2>Club verification</h2><button type="button" onClick={onClose}>Close</button></header>
   {platform?<ClubAuthorityDesk/>:<ClubAuthorityInbox venueId={venueId}/>}
  </section>
 </div>,document.body);
}
export function ClubAuthorityReviewButton({venueId}){
 const [open,setOpen]=useState(false);
 return <><button type="button" onClick={()=>setOpen(true)}>Club verification</button>{open&&<ClubAuthorityDialog venueId={venueId} onClose={()=>setOpen(false)}/>}</>;
}
