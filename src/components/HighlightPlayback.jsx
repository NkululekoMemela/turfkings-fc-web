import React,{createContext,useCallback,useContext,useEffect,useLayoutEffect,useRef,useState} from 'react';
import {flushSync} from 'react-dom';
import HighlightComments from './HighlightComments.jsx';
import {allowsVideoWarmup} from '../core/highlightFeedPolicy.mjs';
import './HighlightPlayback.css';
const Playback=createContext(null);
export function HighlightPlaybackProvider({children,scope}){
 const videos=useRef(new Map()),active=useRef(null);
 const play=useCallback((node,manual=false)=>{
  if(!node)return Promise.resolve();
  for(const other of videos.current.keys())if(other!==node)other.pause();
  active.current=node;node.muted=!manual;
  const promise=node.play();return promise?.catch(()=>{if(active.current===node)active.current=null;})||Promise.resolve();
 },[]);
 const visibility=useCallback((node,ratio)=>{
  const entry=videos.current.get(node);if(!entry)return;entry.ratio=ratio;
  if(ratio<.35&&active.current===node){node.pause();active.current=null;}
  if(document.hidden||!allowsVideoWarmup(navigator.connection)||active.current)return;
  const best=[...videos.current].filter(([,value])=>value.ratio>=.66).sort((a,b)=>b[1].ratio-a[1].ratio)[0];
  if(best)play(best[0]);
 },[play]);
 const register=useCallback(node=>{if(!node)return()=>{};videos.current.set(node,{ratio:0});return()=>{node.pause();videos.current.delete(node);if(active.current===node)active.current=null;};},[]);
 useEffect(()=>{const hide=()=>{if(document.hidden){for(const node of videos.current.keys())node.pause();active.current=null;}};document.addEventListener('visibilitychange',hide);return()=>{document.removeEventListener('visibilitychange',hide);for(const node of videos.current.keys())node.pause();videos.current.clear();};},[]);
 const ready=useCallback(node=>visibility(node,videos.current.get(node)?.ratio||0),[visibility]);
 return <Playback.Provider value={{scope,register,visibility,play,ready}}>{children}</Playback.Provider>;
}
export function usableHighlightPoster(highlight){
 return [highlight.thumbnailUrl,highlight.posterUrl,highlight.previewImageUrl].find(url=>typeof url==='string'&&url&&!/placeholder|play[-_]?button|video[-_]?(icon|placeholder)|default[-_]?(video|thumbnail)|\/play\.(png|svg|jpe?g)/i.test(url))||'';
}
export function HighlightThumbnail({highlight,onWatched}){
 const playback=useContext(Playback),video=useRef(null),container=useRef(null),marked=useRef(false);
 const [prepared,setPrepared]=useState(false),[near,setNear]=useState(false),[frame,setFrame]=useState(false),[playing,setPlaying]=useState(false),[loading,setLoading]=useState(false),[error,setError]=useState('');
 const poster=usableHighlightPoster(highlight),media=highlight.mediaUrl;
 useLayoutEffect(()=>playback?.register(video.current),[playback?.register,media]);
 useEffect(()=>{setPrepared(false);setNear(false);setFrame(false);setPlaying(false);setLoading(false);setError('');marked.current=false;},[media]);
 useEffect(()=>{
  const node=container.current;if(!node)return;
  if(typeof IntersectionObserver!=='function'){setPrepared(true);setNear(true);return;}
  const warm=new IntersectionObserver(entries=>{const visible=entries[0]?.isIntersecting===true;setNear(visible);if(visible)setPrepared(true);},{rootMargin:'180px'});
  const visible=new IntersectionObserver(entries=>{const entry=entries[0];if(entry)playback?.visibility(video.current,entry.intersectionRatio);},{threshold:[0,.35,.66,1]});
  warm.observe(node);visible.observe(node);return()=>{warm.disconnect();visible.disconnect();video.current?.pause();};
 },[media,playback?.visibility]);
 const start=()=>{
  flushSync(()=>{setPrepared(true);setLoading(true);setError('');});const node=video.current;if(!node)return;
  if(error)node.load();playback?.play(node,true)?.then(()=>{if(node.paused)setLoading(false);});
 };
 return <div ref={container} className={`fanm-inline-clip${playing?' is-playing':''}${frame?' has-frame':''}`}>
  {poster&&<img className="fanm-inline-poster" src={poster} alt="" loading="lazy" onError={event=>{event.currentTarget.hidden=true;}}/>}
  <video ref={video} className="fanm-clip-preview" src={prepared?media:undefined} poster={poster||undefined} muted playsInline controls={frame||playing} preload={near&&allowsVideoWarmup(navigator.connection)?'auto':prepared?'metadata':'none'}
   onLoadedMetadata={event=>{const node=event.currentTarget;if(node.paused&&node.duration>.15)try{node.currentTime=.1;}catch{}}}
   onLoadedData={()=>{setFrame(true);playback?.ready(video.current);}} onPlaying={()=>{setPlaying(true);setFrame(true);setLoading(false);setError('');}} onWaiting={()=>setLoading(true)}
   onPause={()=>{setPlaying(false);setLoading(false);}} onEnded={()=>{setPlaying(false);setLoading(false);}} onError={()=>{setLoading(false);if(prepared)setError('Video unavailable. Tap to retry.');}}
   onPlay={event=>{for(const other of document.querySelectorAll('.fanm-inline-clip video'))if(other!==event.currentTarget)other.pause();}}
   onTimeUpdate={event=>{const node=event.currentTarget;if(!node.paused&&!marked.current&&node.currentTime>=Math.min(3,(Number.isFinite(node.duration)&&node.duration>0?node.duration:6)*.5)){marked.current=true;onWatched?.(highlight);}}}/>
  {!frame&&!poster&&<div className="fanm-inline-placeholder" aria-hidden="true"><span>⚽</span><small>Match highlight</small></div>}
  {!playing&&<button type="button" className="fanm-inline-play" onClick={start} aria-label={`Play ${highlight.playerName||'match'} highlight`}>{loading?<span className="fanm-inline-buffering" role="status" aria-label="Loading video"/>:error?'↻':'▶'}</button>}
  {error&&<div className="fanm-inline-caption"><span role="status">{error}</span></div>}
 </div>;
}
export function HighlightDiscussion({highlight}){const playback=useContext(Playback);return <HighlightComments scope={playback?.scope} highlight={highlight}/>;}
