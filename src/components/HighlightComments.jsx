import React,{useEffect,useRef,useState} from 'react';
import {onAuthStateChanged} from 'firebase/auth';
import {auth} from '../firebaseConfig.js';
import {highlightDiscussionRequest} from '../storage/highlightDiscussionGateway.js';
import './HighlightComments.css';
function Avatar({url,name}){return <span className="fanm-comment-avatar"><span>{String(name||'P').trim().slice(0,1).toUpperCase()}</span>{url&&<img src={url} alt="" loading="lazy" onError={event=>{event.currentTarget.hidden=true;}}/>}</span>;}
export default function HighlightComments({scope,highlight,initialOpen=false}){
 const section=useRef(null),epoch=useRef(0),request=useRef(null),snapshot=useRef({open:false,next:null});
 const [user,setUser]=useState(()=>auth.currentUser),[open,setOpen]=useState(initialOpen),[near,setNear]=useState(false),[items,setItems]=useState([]),[text,setText]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false),[muted,setMuted]=useState(false),[next,setNext]=useState(null),[allowed,setAllowed]=useState(true),[ownPhoto,setOwnPhoto]=useState('');
 const matchId=String(highlight.matchId||highlight.matchContext?.matchId||''),clipId=String(highlight.clipId||highlight.id||''),key=JSON.stringify([scope?.kind,scope?.ownerId,matchId,clipId,user?.uid]);
 const body={kind:scope?.kind,ownerId:scope?.ownerId,matchId,clipId};
 const canPost=Boolean(user?.emailVerified&&scope?.canComment!==false&&allowed);
 snapshot.current={open,next};
 const load=async(append=false)=>{
  if(!user?.emailVerified||!scope?.ownerId||!matchId||!clipId)return;
  const version=epoch.current;
  try{const result=await highlightDiscussionRequest({...body,omitClip:true,action:open?'list':'preview',...(append&&next?{before:next}:{})});if(version!==epoch.current)return;
   setOwnPhoto(result.ownPhotoUrl||'');setItems(old=>append?[...old,...result.comments.filter(c=>!old.some(o=>o.id===c.id))]:result.comments);setNext(result.next);setMuted(result.muted);setAllowed(result.canComment!==false);setError('');
  }catch(e){if(version===epoch.current)setError(e.message);}
 };
 useEffect(()=>onAuthStateChanged(auth,setUser),[]);
 useEffect(()=>{epoch.current++;setItems([]);setNext(null);setText('');setError('');setAllowed(true);setOwnPhoto('');request.current=null;
  try{const focus=JSON.parse(sessionStorage.getItem('fanm-highlight-comment-focus')||'null');if(focus&&focus.kind===scope?.kind&&focus.ownerId===scope?.ownerId&&focus.matchId===matchId&&focus.clipId===clipId){setOpen(true);sessionStorage.removeItem('fanm-highlight-comment-focus');requestAnimationFrame(()=>section.current?.scrollIntoView({block:'center',behavior:'smooth'}));}else setOpen(initialOpen);}catch{}
  return()=>{epoch.current++;};
 },[key]);
 useEffect(()=>{const node=section.current;if(!node)return;if(typeof IntersectionObserver!=='function'){setNear(true);return;}const observer=new IntersectionObserver(entries=>setNear(entries[0]?.isIntersecting===true),{rootMargin:'100px'});observer.observe(node);return()=>observer.disconnect();},[]);
 useEffect(()=>{if(!near||!user?.emailVerified)return;load();const timer=setInterval(()=>{if(!document.hidden&&!(snapshot.current.open&&snapshot.current.next))load();},20000);return()=>{clearInterval(timer);epoch.current++;};},[near,open,key]);
 const post=async event=>{
  event.preventDefault();if(busy||!canPost||!text.trim())return;const version=epoch.current;setBusy(true);setError('');
  if(!request.current||request.current.text!==text)request.current={text,id:crypto.randomUUID()};
  try{await highlightDiscussionRequest({...body,action:'post',text,requestId:request.current.id});if(version!==epoch.current)return;setText('');request.current=null;await load();}catch(e){if(version===epoch.current)setError(e.message);}finally{setBusy(false);}
 };
 if(!scope?.ownerId||!matchId||!clipId)return null;
 const latest=items[0];
 return <section ref={section} id={`comment-${clipId}`} className="fanm-comments" aria-label="Comments">
 <button type="button" className="fanm-comment-preview" aria-expanded={open} aria-label={open?'Close comments':'Open comments'} onClick={()=>setOpen(v=>!v)}><Avatar url={latest?.photoUrl||(!latest?(ownPhoto||user?.photoURL):'')} name={latest?.name||user?.displayName}/><span>{latest?<><strong>{latest.name}</strong> {latest.text}</>:<span className="fanm-comment-placeholder">{user?.emailVerified?'Add a comment…':'Sign in to comment'}</span>}</span><span className="fanm-comment-chevron" aria-hidden="true">{open?'⌃':'💬'}</span></button>
 {open&&<div className="fanm-comments-panel">
 <div className="fanm-comments-toolbar"><small>Comments</small>{user?.emailVerified&&<button type="button" onClick={async()=>{try{const result=await highlightDiscussionRequest({...body,action:'mute',muted:!muted});setMuted(result.muted);}catch(e){setError(e.message);}}}>{muted?'Unmute':'Mute'}</button>}</div>
 <ol>{[...items].reverse().map(comment=><li key={comment.id}><Avatar url={comment.photoUrl} name={comment.name}/><div><strong>{comment.name}</strong><span>{comment.text}</span>{comment.canDelete&&<button type="button" aria-label={`Delete comment by ${comment.name}`} onClick={async()=>{try{await highlightDiscussionRequest({...body,action:'delete',commentId:comment.id});await load();}catch(e){setError(e.message);}}}>Remove</button>}</div></li>)}</ol>
 {next&&<button type="button" onClick={()=>load(true)}>Earlier comments</button>}
 {canPost?<form onSubmit={post}><Avatar url={(ownPhoto||user?.photoURL)} name={user?.displayName}/><label className="fanm-comments-label"><span className="fanm-comment-sr">Your comment</span><textarea value={text} maxLength={400} rows={1} placeholder="Add a comment…" onChange={event=>setText(event.target.value)}/></label><button disabled={busy||!text.trim()} aria-label="Send comment">{busy?'…':'➤'}</button></form>:<p className="fanm-comment-placeholder">{user?.emailVerified?'Only Club members and Field staff can comment.':'Sign in with your player account to comment.'}</p>}
 {error&&<p role="alert">{error}<button type="button" onClick={()=>load()}>Retry</button></p>}
 </div>}
 </section>;
}
