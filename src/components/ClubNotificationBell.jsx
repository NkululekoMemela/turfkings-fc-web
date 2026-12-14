import React,{createContext,useCallback,useContext,useEffect,useMemo,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import './ClubChallengeInbox.css';
import './ClubNotificationBell.css';
const Notices=createContext(null);
// Shared by the existing Club challenge/Field invitation system and guest scouting.
export function useClubNotificationNotice(id,{clubId,count=0,title,onOpen}){
 const context=useContext(Notices),callback=useRef(onOpen);callback.current=onOpen;
 useEffect(()=>{
  if(!context||!count)return;
  return context.register(id,{clubId,count,title,onOpen:()=>callback.current?.()});
 },[context,id,clubId,count,title]);
}
export default function ClubNotificationBell({clubId,enabled,children}){
 const [sources,setSources]=useState({}),[chooser,setChooser]=useState(false),[top,setTop]=useState(112);
 const register=useCallback((id,notice)=>{setSources(old=>({...old,[id]:notice}));return()=>setSources(old=>{const next={...old};delete next[id];return next;});},[]);
 const context=useMemo(()=>({register}),[register]);
 const items=Object.entries(sources).filter(([,notice])=>notice.clubId===clubId&&notice.count>0);
 const count=items.reduce((total,[,notice])=>total+notice.count,0);
 useEffect(()=>{setChooser(false);},[clubId,enabled,count]);
 useEffect(()=>{
  if(!enabled)return;
  let ribbon=null;
  const resize=typeof ResizeObserver==='function'?new ResizeObserver(()=>fit()):null;
  const fit=()=>{
   const current=document.querySelector('.app-root--landing .landing-header-sticky, .app-root--landing .club-page-ribbon');
   if(current!==ribbon){resize?.disconnect();ribbon=current;if(ribbon)resize?.observe(ribbon);}
   setTop(Math.max(8,(ribbon?.getBoundingClientRect().bottom||100)+8));
  };fit();
  const changes=typeof MutationObserver==='function'?new MutationObserver(fit):null;
  const root=document.querySelector('.app-root');if(root)changes?.observe(root,{childList:true,subtree:true});
  window.addEventListener('resize',fit);window.addEventListener('scroll',fit,true);window.addEventListener('transitionend',fit);
  return()=>{resize?.disconnect();changes?.disconnect();window.removeEventListener('resize',fit);window.removeEventListener('scroll',fit,true);window.removeEventListener('transitionend',fit);};
 },[enabled,clubId]);
 const open=()=>{if(items.length===1)items[0][1].onOpen();else setChooser(value=>!value);};
 return <Notices.Provider value={context}>{children}{enabled&&count>0&&createPortal(
  <div className="tk-admin-notification-dock club-challenge-notification-dock club-shared-notification-dock" style={{top}}>
   <button type="button" className="tk-admin-notification-bell" onClick={open} aria-label={`Open ${count} Club notifications`} aria-expanded={chooser}>
    <span aria-hidden="true">🔔</span><em className="tk-admin-notification-count">{count}</em>
   </button>
   {chooser&&<div className="club-notification-menu" role="group" aria-label="Club notifications">{items.map(([id,notice])=><button type="button" key={id} onClick={()=>{setChooser(false);notice.onOpen();}}>{notice.title}<strong>{notice.count}</strong></button>)}</div>}
  </div>,document.body)}</Notices.Provider>;
}
