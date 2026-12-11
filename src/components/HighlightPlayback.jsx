import HighlightComments from "./HighlightComments.jsx";
import React,{createContext,useContext,useEffect,useLayoutEffect,useRef,useState,useCallback} from "react";
import {createPortal,flushSync} from "react-dom";
import {adjacentClip,allowsVideoWarmup} from "../core/highlightFeedPolicy.mjs";
import "./HighlightPlayback.css";
const Playback=createContext(null);
export function HighlightPlaybackProvider({children,scope}){
 const [selected,setSelected]=useState(null),[minimized,setMinimized]=useState(false);
 const [slots,setSlots]=useState([null,null]),[active,setActive]=useState(0);
 const [status,setStatus]=useState('loading'),[actionSlot,setActionSlot]=useState(null);
 const [revision,setRevision]=useState(0);
 const registry=useRef(new Map()),decks=useRef([]),selectedRef=useRef(null),activeRef=useRef(0),slotsRef=useRef(slots);
 const deckHost=useRef(null);
 if(!deckHost.current&&typeof document!=='undefined')deckHost.current=document.createElement('div');
 const dialog=useRef(null),gesture=useRef(null),watched=useRef(new Map());
 const ordered=()=>[...registry.current.values()].map(read=>read()).filter(entry=>entry?.anchor?.isConnected)
  .sort((a,b)=>a.anchor===b.anchor?0:a.anchor.compareDocumentPosition(b.anchor)&4?-1:1);
 const finish=useCallback(()=>{
  decks.current.forEach(node=>node?.pause());deckHost.current?.remove();
  const entry=selectedRef.current;selectedRef.current=null;setSelected(null);setMinimized(false);
  if(entry?.played)watched.current.set(entry.anchor,entry);
  entry?.onFinish?.();
  const completed=[...watched.current.values()];watched.current.clear();
  completed.forEach(item=>item.onPlayed?.());
  if(entry?.anchor?.isConnected)entry.anchor.focus({preventScroll:true});
 },[]);
 const register=useCallback((anchor,read)=>{
  registry.current.set(anchor,read);setRevision(value=>value+1);
  return()=>{registry.current.delete(anchor);setRevision(value=>value+1);
   if(selectedRef.current?.anchor===anchor)finish();};
 },[finish]);
 const play=()=>{
  const node=decks.current[activeRef.current];
  const entry=selectedRef.current;
  node?.play()?.catch(()=>{if(selectedRef.current===entry)setStatus('paused');});
 };
 const select=useCallback((clip,onPlayed,onFinish,anchor)=>{
  if(!clip?.mediaUrl)return;
  if(selectedRef.current?.anchor===anchor){setMinimized(false);play();return;}
  const previous=selectedRef.current;
  decks.current.forEach(node=>node?.pause());
  const prepared=slotsRef.current.findIndex(item=>item?.mediaUrl===clip.mediaUrl);
  const index=prepared>=0?prepared:activeRef.current;
  const nextSlots=[...slotsRef.current];nextSlots[index]=clip;
  const entry={clip,onPlayed,onFinish,anchor,played:false};
  activeRef.current=index;slotsRef.current=nextSlots;selectedRef.current=entry;
  flushSync(()=>{setSlots(nextSlots);setActive(index);setSelected(entry);setMinimized(false);setStatus('loading');});
  const node=decks.current[index];
  if(node?.readyState>=3)setStatus('ready');
  play();
  // Keep watched-filter rows mounted until the viewer closes, so Previous stays available.
  if(previous?.played)watched.current.set(previous.anchor,previous);
  previous?.onFinish?.();
 },[]);
 const move=direction=>{
  const next=adjacentClip(ordered(),selectedRef.current?.anchor,direction);
  if(next)select(next.clip,next.onPlayed,next.onFinish,next.anchor);
 };
 useEffect(()=>{
  if(!selected){
   if(!allowsVideoWarmup(navigator.connection))return;
   const first=ordered().slice(0,2).map(entry=>entry.clip);
   if(!first.length)return;
   if(first.every((clip,index)=>clip?.mediaUrl===slotsRef.current[index]?.mediaUrl))return;
   const updated=[first[0]||null,first[1]||null];slotsRef.current=updated;setSlots(updated);return;
  }
  const next=!minimized&&allowsVideoWarmup(navigator.connection)
   ?adjacentClip(ordered(),selected.anchor,1)?.clip:null;
  const other=1-activeRef.current;
  if(slotsRef.current[other]?.mediaUrl===next?.mediaUrl)return;
  const updated=[...slotsRef.current];updated[other]=next||null;slotsRef.current=updated;setSlots(updated);
 },[selected,revision,minimized]);
 useEffect(()=>{
  if(!selected||minimized)return;
  const oldOverflow=document.body.style.overflow;document.body.style.overflow='hidden';
  const frame=requestAnimationFrame(()=>dialog.current?.querySelector('button')?.focus());
  const keys=event=>{
   if(event.key==='Escape'){event.preventDefault();finish();}
   if(['ArrowDown','ArrowUp'].includes(event.key)&&!['INPUT','TEXTAREA','VIDEO'].includes(event.target.tagName)){
    event.preventDefault();move(event.key==='ArrowDown'?1:-1);
   }
   if(event.key==='Tab'){
    const buttons=[...dialog.current.querySelectorAll('button:not(:disabled),video[controls],a[href]')].filter(node=>!node.hidden&&node.getClientRects().length);
    const first=buttons[0],last=buttons.at(-1);
    if(event.shiftKey&&document.activeElement===first){event.preventDefault();last?.focus();}
    else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first?.focus();}
   }
  };
  document.addEventListener('keydown',keys);
  return()=>{cancelAnimationFrame(frame);document.body.style.overflow=oldOverflow;document.removeEventListener('keydown',keys);};
 },[selected,minimized,finish]);
 useEffect(()=>{
  const hide=()=>{if(document.hidden)decks.current.forEach(node=>node?.pause());};
  document.addEventListener('visibilitychange',hide);
  return()=>{document.removeEventListener('visibilitychange',hide);decks.current.forEach(node=>node?.pause());deckHost.current?.remove();};
 },[]);
 const list=ordered(),index=list.findIndex(entry=>entry.anchor===selected?.anchor);
 const toggleSize=()=>{decks.current[activeRef.current]?.pause();setMinimized(value=>!value);};
 const clip=selected?.clip;
 const caption=clip?.fixtureLabel||clip?.matchLabel||clip?.matchContext?.label||
  (clip?.teamAName&&clip?.teamBName?`${clip.teamAName} vs ${clip.teamBName}`:'')||clip?.teamName||clip?.title||'Match highlights';
 return <Playback.Provider value={{scope,select,register,selectedAnchor:selected?.anchor,selectedUrl:selected?.clip.mediaUrl||'',actionSlot}}>
  {children}
  {deckHost.current&&createPortal(<div className="fanm-reel-decks">    {slots.map((clip,slot)=><video key={slot} ref={node=>{decks.current[slot]=node;}}
     className="tkh-video" hidden={slot!==active} style={{display:slot===active?'block':'none'}}
     src={clip?.mediaUrl||undefined} poster={clip?.thumbnailUrl||clip?.posterUrl||clip?.previewImageUrl||undefined}
     preload={clip?('auto'):'none'} controls={slot===active} playsInline tabIndex={slot===active?0:-1}
     onWaiting={()=>{if(slot===activeRef.current)setStatus('loading');}}
     onPlaying={()=>{if(slot===activeRef.current){setStatus('ready');if(selectedRef.current)selectedRef.current.played=true;}}}
     onPause={()=>{if(slot===activeRef.current)setStatus(value=>value==='ended'?'ended':'paused');}}
     onEnded={()=>{if(slot===activeRef.current)setStatus('ended');}}
     onError={()=>{if(slot===activeRef.current&&clip)setStatus('error');}}/>) }
</div>,deckHost.current)}
  {selected&&createPortal(<aside ref={dialog} className={`fanm-highlight-player fanm-reel-player ${minimized?'is-minimized':''}`}
   role={minimized?'region':'dialog'} aria-modal={minimized?undefined:true} aria-label="Highlight viewer">
   <div className="fanm-highlight-player-bar">
    <strong>{selected.clip.playerName||'Highlight'}</strong>
    <button type="button" onClick={toggleSize} aria-label={minimized?'Expand highlight player':'Minimise highlight player'}>{minimized?'↗':'−'}</button>
    <button type="button" onClick={finish} aria-label="Close highlight player">×</button>
   </div>
   <div className="fanm-reel-stage" onTouchStart={event=>{
    const point=event.touches[0],rect=event.currentTarget.getBoundingClientRect();
    gesture.current=event.touches.length===1&&point.clientY<rect.bottom-64?{x:point.clientX,y:point.clientY}:null;
   }} onTouchCancel={()=>{gesture.current=null;}} onTouchEnd={event=>{
    const start=gesture.current;gesture.current=null;const point=event.changedTouches[0];
    if(!start||!point)return;const dx=point.clientX-start.x,dy=point.clientY-start.y;
    if(Math.abs(dy)>75&&Math.abs(dy)>Math.abs(dx)*1.5)move(dy<0?1:-1);
   }}>
    <div className="fanm-reel-screen" ref={node=>{if(node&&deckHost.current)node.appendChild(deckHost.current);}}/>
    <div className="fanm-reel-status" role="status" aria-live="polite">
     {status==='loading'?'Loading video…':status==='ended'?'Clip finished. Like, comment, replay or swipe to the next clip.':status==='error'?'This clip could not load. Retry or move to the next clip.':''}
    </div>
    {['ended','error','paused'].includes(status)&&<button className="fanm-reel-replay" type="button" onClick={()=>{
     const node=decks.current[activeRef.current];if(!node)return;
     if(status==='ended')node.currentTime=0;if(status==='error')node.load();play();
    }}>{status==='ended'?'↻ Replay':status==='error'?'Retry video':'▶ Play'}</button>}
   </div>
   <div className="fanm-reel-caption"><strong>{caption}</strong><span>{selected.clip.normalizedType||'Highlight'} · Clip {Math.max(1,index+1)} of {Math.max(1,list.length)}</span></div>
   <div className="fanm-highlight-player-actions" ref={setActionSlot}/>
   <HighlightComments key={clip?.clipId||clip?.id} scope={scope} highlight={clip||{}}/>
   <nav className="fanm-reel-navigation" aria-label="Browse clips">
    <button type="button" disabled={index<=0} onClick={()=>move(-1)}>↑ Previous</button>
    <span>Swipe ↑ next · ↓ previous</span>
    <button type="button" disabled={index<0||index>=list.length-1} onClick={()=>move(1)}>Next ↓</button>
   </nav>
  </aside>,document.body)}
 </Playback.Provider>;
}
export function HighlightThumbnail({highlight,onWatched,onFinish,playerActions}){
 const playback=useContext(Playback),preview=useRef(null),timer=useRef(null),point=useRef(null),held=useRef(false);
 const anchor=useRef(null);
 const poster = highlight.thumbnailUrl || highlight.posterUrl || highlight.previewImageUrl;
 const entry=useRef(null);
 entry.current={clip:highlight,anchor:anchor.current,onPlayed:()=>onWatched?.(highlight),onFinish};
 useLayoutEffect(()=>playback?.register(anchor.current,()=>({...entry.current,anchor:anchor.current})),[playback?.register]);
 const [near,setNear]=useState(false);
 useLayoutEffect(()=>{
  const node=preview.current;
  if(!node)return;
  const {top,bottom}=node.getBoundingClientRect();
  if(typeof IntersectionObserver!=="function" || (top < innerHeight && bottom > 0)){
    setNear(true);return;
  }
  setNear(false);
  const observer=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)){setNear(true);observer.disconnect();}},{rootMargin:"140px"});
  observer.observe(node);return()=>observer.disconnect();
 },[highlight.mediaUrl]);
 const [previewing,setPreviewing]=useState(false),[previewError,setPreviewError]=useState("");
 const stop=()=>{clearTimeout(timer.current);preview.current?.pause();if(preview.current?.readyState>=2 && preview.current.currentTime>.15)preview.current.currentTime=.1;setPreviewing(false);};
 useEffect(()=>{const hide=()=>{if(document.hidden)stop();};document.addEventListener("visibilitychange",hide);return()=>{clearTimeout(timer.current);preview.current?.pause();document.removeEventListener("visibilitychange",hide);};},[]);
 const down=e=>{if(e.button!==0||playback?.selectedUrl===highlight.mediaUrl)return;held.current=false;point.current={x:e.clientX,y:e.clientY};timer.current=setTimeout(()=>{held.current=true;setPreviewError("");setPreviewing(true);const element=preview.current;if(element){element.defaultMuted=true;element.muted=true;element.volume=0;}const promise=element?.play();promise?.catch(()=>{setPreviewError("Preview unavailable. Tap to watch.");setPreviewing(false);});},260);};
 return <>
 {playerActions && playback?.actionSlot && playback.selectedAnchor && playback.selectedAnchor===anchor.current
  ? createPortal(playerActions,playback.actionSlot) : null}
 <button ref={anchor} type="button" className="fanm-clip-thumb" aria-label={`Watch ${highlight.playerName||"player"} ${highlight.normalizedType||"highlight"}. Hold for muted preview.`} onPointerDown={e=>{setNear(true);down(e);}} onPointerMove={e=>{if(point.current&&Math.hypot(e.clientX-point.current.x,e.clientY-point.current.y)>12){held.current=true;stop();}}} onPointerUp={stop} onPointerCancel={()=>{held.current=true;stop();}} onPointerLeave={stop} onContextMenu={e=>e.preventDefault()} onClick={e=>{if(held.current){e.preventDefault();held.current=false;return;}playback?.select(highlight,()=>onWatched?.(highlight),onFinish,e.currentTarget);}}>
  <video ref={preview} className="fanm-clip-preview" src={near?highlight.mediaUrl:undefined} onLoadedMetadata={e=>{if(!highlight.thumbnailUrl&&!highlight.posterUrl&&!highlight.previewImageUrl&&Number.isFinite(e.currentTarget.duration)&&e.currentTarget.duration>.1)e.currentTarget.currentTime=.1;}} poster={poster||undefined} muted onVolumeChange={e=>{const element=e.currentTarget;if(!element.muted)element.muted=true;if(element.volume!==0)element.volume=0;}} playsInline preload={near?"metadata":"none"} loop tabIndex={-1}/><span className="fanm-clip-overlay"><strong>{highlight.playerName||"Player"}</strong><span>{previewError||(previewing?"Muted preview":playback?.selectedUrl===highlight.mediaUrl?"Now selected":"▶ Tap to watch · Hold to preview")}</span></span>
 </button></>;
}

export function HighlightDiscussion({highlight}){const playback=useContext(Playback);return <HighlightComments scope={playback?.scope} highlight={highlight}/>;}
