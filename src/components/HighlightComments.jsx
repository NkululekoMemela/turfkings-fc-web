import React,{useEffect,useRef,useState} from 'react';
import {highlightDiscussionRequest} from '../storage/highlightDiscussionGateway.js';
import './HighlightComments.css';
export default function HighlightComments({scope,highlight,initialOpen=false}){
 const focus=(()=>{try{return JSON.parse(sessionStorage.getItem('fanm-highlight-comment-focus')||'null');}catch{return null;}})();
 const targeted=focus&&focus.kind===scope?.kind&&focus.ownerId===scope?.ownerId&&focus.matchId===String(highlight.matchId||highlight.matchContext?.matchId||'')&&focus.clipId===String(highlight.clipId||highlight.id||'');
 const [open,setOpen]=useState(initialOpen||targeted),[items,setItems]=useState([]),[text,setText]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false),[muted,setMuted]=useState(false),[next,setNext]=useState(null);
 const epoch=useRef(0),request=useRef(null);
 const matchId=String(highlight.matchId||highlight.matchContext?.matchId||''),clipId=String(highlight.clipId||highlight.id||'');
 const key=JSON.stringify([scope?.kind,scope?.ownerId,matchId,clipId]);
 const body={...scope,matchId,clipId};
 const load=async(append=false)=>{
  const version=epoch.current;
  try{const result=await highlightDiscussionRequest({...body,action:'list',...(append&&next?{before:next}:{})});if(version!==epoch.current)return;setItems(old=>append?[...old,...result.comments.filter(c=>!old.some(o=>o.id===c.id))]:result.comments);setNext(result.next);setMuted(result.muted);setError('');}catch(e){if(version===epoch.current)setError(e.message);}
 };
 useEffect(()=>{epoch.current++;setItems([]);setNext(null);setText('');request.current=null;setOpen(initialOpen||targeted);if(targeted){sessionStorage.removeItem('fanm-highlight-comment-focus');requestAnimationFrame(()=>document.getElementById(`comment-${clipId}`)?.scrollIntoView({block:'center',behavior:'smooth'}));}return()=>{epoch.current++;};},[key]);
 useEffect(()=>{if(!open)return;load();const timer=setInterval(()=>{if(!document.hidden)load();},15000);return()=>{clearInterval(timer);epoch.current++;};},[open,key]);
 const post=async event=>{
  event.preventDefault();if(busy||!text.trim())return;const version=epoch.current;setBusy(true);setError('');
  if(!request.current||request.current.text!==text)request.current={text,id:crypto.randomUUID()};
  try{await highlightDiscussionRequest({...body,action:'post',text,requestId:request.current.id});if(version!==epoch.current)return;setText('');request.current=null;await load();}catch(e){if(version===epoch.current)setError(e.message);}finally{setBusy(false);}
 };
 if(!scope?.ownerId||!matchId||!clipId)return null;
 return <section id={`comment-${clipId}`} className="fanm-comments" aria-label="Video comments"><button type="button" className="fanm-comments-toggle" aria-expanded={open} onClick={()=>setOpen(v=>!v)}>💬 {open?'Hide banter':'Join the banter'}{items.length?` · ${items.length}`:''}</button>
 {open&&<div className="fanm-comments-panel"><div className="fanm-comments-toolbar"><small>Keep it friendly.</small><button type="button" onClick={async()=>{try{const result=await highlightDiscussionRequest({...body,action:'mute',muted:!muted});setMuted(result.muted);}catch(e){setError(e.message);}}}>{muted?'Unmute replies':'Mute replies'}</button></div>
 <ol>{[...items].reverse().map(comment=><li key={comment.id}><strong>{comment.name}</strong><span>{comment.text}</span>{comment.canDelete&&<button type="button" aria-label={`Delete comment by ${comment.name}`} onClick={async()=>{try{await highlightDiscussionRequest({...body,action:'delete',commentId:comment.id});await load();}catch(e){setError(e.message);}}}>Remove</button>}</li>)}</ol>
 {next&&<button type="button" onClick={()=>load(true)}>Earlier comments</button>}
 <form onSubmit={post}><label className="fanm-comments-label">Your comment<textarea value={text} maxLength={400} rows={2} placeholder="What a finish…" onChange={event=>setText(event.target.value)}/></label><button disabled={busy||!text.trim()}>{busy?'Sending…':'Send'}</button></form>{error&&<p role="alert">{error}<button type="button" onClick={()=>load()}>Retry</button></p>}</div>}
 </section>;
}
