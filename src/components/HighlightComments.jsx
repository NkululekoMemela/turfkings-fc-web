import React,{useEffect,useRef,useState} from 'react';
import {onAuthStateChanged} from 'firebase/auth';
import {auth} from '../firebaseConfig.js';
import {highlightDiscussionRequest} from '../storage/highlightDiscussionGateway.js';
import './HighlightComments.css';
function Avatar({url,name}){return <span className="fanm-comment-avatar"><span>{String(name||'P').trim().slice(0,1).toUpperCase()}</span>{url&&<img src={url} alt="" loading="lazy" onError={event=>{event.currentTarget.hidden=true;}}/>}</span>;}
export default function HighlightComments({scope,highlight,initialOpen=false}){
 const section=useRef(null),epoch=useRef(0),request=useRef(null),snapshot=useRef({open:false,next:null});
 const [user,setUser]=useState(()=>auth.currentUser),[open,setOpen]=useState(initialOpen),[near,setNear]=useState(false),[items,setItems]=useState([]),[text,setText]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false),[muted,setMuted]=useState(false),[next,setNext]=useState(null),[allowed,setAllowed]=useState(true),[ownPhoto,setOwnPhoto]=useState('');
 const composer=useRef(null);
 const [editing,setEditing]=useState(null),[mentions,setMentions]=useState([]),[suggestions,setSuggestions]=useState([]),[cursor,setCursor]=useState(0);
 const mentionQuery=text.slice(0,cursor).match(/@([\p{L}\p{N}_-]{0,40})$/u);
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
 useEffect(()=>{epoch.current++;setItems([]);setNext(null);setText('');setError('');setAllowed(true);setOwnPhoto('');request.current=null;setEditing(null);setMentions([]);setSuggestions([]);
  try{const focus=JSON.parse(sessionStorage.getItem('fanm-highlight-comment-focus')||'null');if(focus&&focus.kind===scope?.kind&&focus.ownerId===scope?.ownerId&&focus.matchId===matchId&&focus.clipId===clipId){setOpen(true);sessionStorage.removeItem('fanm-highlight-comment-focus');requestAnimationFrame(()=>section.current?.scrollIntoView({block:'center',behavior:'smooth'}));}else setOpen(initialOpen);}catch{}
  return()=>{epoch.current++;};
 },[key]);
 useEffect(()=>{const node=section.current;if(!node)return;if(typeof IntersectionObserver!=='function'){setNear(true);return;}const observer=new IntersectionObserver(entries=>setNear(entries[0]?.isIntersecting===true),{rootMargin:'100px'});observer.observe(node);return()=>observer.disconnect();},[]);
 useEffect(()=>{if(!near||!user?.emailVerified)return;load();const timer=setInterval(()=>{if(!document.hidden&&!(snapshot.current.open&&snapshot.current.next))load();},20000);return()=>{clearInterval(timer);epoch.current++;};},[near,open,key]);
 useEffect(()=>{
  if(!mentionQuery||!canPost){setSuggestions([]);return;}
  let stopped=false;
  const timer=setTimeout(()=>highlightDiscussionRequest({...body,action:'mentionCandidates',query:mentionQuery[1]}).then(result=>{if(!stopped)setSuggestions(result.players||[]);}).catch(()=>{if(!stopped)setSuggestions([]);}),220);
  return()=>{stopped=true;clearTimeout(timer);};
 },[key,mentionQuery?.[1],Boolean(mentionQuery),canPost]);
 const selectMention=player=>{
  if(!mentionQuery)return;
  const start=cursor-mentionQuery[0].length,value='@'+player.handle+' ';
  setText(previous=>previous.slice(0,start)+value+previous.slice(cursor));setMentions(previous=>[...previous.filter(m=>m.clubId!==player.clubId||m.memberId!==player.memberId),player].slice(-5));setSuggestions([]);setCursor(start+value.length);
  requestAnimationFrame(()=>{composer.current?.focus();composer.current?.setSelectionRange(start+value.length,start+value.length);});
 };
 const cancelEdit=()=>{setEditing(null);setText('');setMentions([]);setSuggestions([]);};
 const post=async event=>{
  event.preventDefault();if(busy||!canPost||!text.trim())return;const version=epoch.current;setBusy(true);setError('');
  if(!request.current||request.current.text!==text)request.current={text,id:crypto.randomUUID()};
  try{await highlightDiscussionRequest({...body,action:editing?'edit':'post',...(editing?{commentId:editing}:{}),text,mentions:mentions.map(({clubId,memberId})=>({clubId,memberId})),requestId:request.current.id});if(version!==epoch.current)return;cancelEdit();request.current=null;await load();}catch(e){if(version===epoch.current)setError(e.message);}finally{setBusy(false);}
 };
 if(!scope?.ownerId||!matchId||!clipId)return null;
 const latest=items[0];
 return <section ref={section} id={`comment-${clipId}`} className="fanm-comments" aria-label="Comments">
 <button type="button" className="fanm-comment-preview" aria-expanded={open} aria-label={open?'Close comments':'Open comments'} onClick={()=>setOpen(v=>!v)}><Avatar url={latest?.photoUrl||(!latest?(ownPhoto||user?.photoURL):'')} name={latest?.name||user?.displayName}/><span>{latest?<><strong>{latest.name}</strong> {latest.text}</>:<span className="fanm-comment-placeholder">{user?.emailVerified?'Add a comment…':'Sign in to comment'}</span>}</span><span className="fanm-comment-chevron" aria-hidden="true">{open?'⌃':'💬'}</span></button>
 {open&&<div className="fanm-comments-panel">
 <div className="fanm-comments-toolbar"><small>Comments</small>{user?.emailVerified&&<button type="button" onClick={async()=>{try{const result=await highlightDiscussionRequest({...body,action:'mute',muted:!muted});setMuted(result.muted);}catch(e){setError(e.message);}}}>{muted?'Unmute':'Mute'}</button>}</div>
 <ol>{[...items].reverse().map(comment=><li key={comment.id}><Avatar url={comment.photoUrl} name={comment.name}/><div><strong>{comment.name}</strong><span>{String(comment.text).split(/(@[\p{L}\p{N}_-]+)/u).map((part,index)=>part.startsWith('@')?<mark className="fanm-mention" key={index}>{part}</mark>:part)}</span>{comment.editedAtMs&&<small className="fanm-comment-edited">Edited</small>}{comment.uid===user?.uid&&comment.canEdit&&<button type="button" onClick={()=>{setEditing(comment.id);setText(comment.text);setMentions(comment.mentions||[]);requestAnimationFrame(()=>composer.current?.focus());}}>Edit</button>}{comment.uid===user?.uid&&comment.canDelete&&<button type="button" aria-label={`Delete comment by ${comment.name}`} onClick={async()=>{try{await highlightDiscussionRequest({...body,action:'delete',commentId:comment.id});await load();}catch(e){setError(e.message);}}}>Remove</button>}</div></li>)}</ol>
 {next&&<button type="button" onClick={()=>load(true)}>Earlier comments</button>}
 {editing&&<div className="fanm-comment-editing">Editing your comment <button type="button" onClick={cancelEdit}>Cancel</button></div>}
 {canPost?<form onSubmit={post}><Avatar url={(ownPhoto||user?.photoURL)} name={user?.displayName}/><label className="fanm-comments-label"><span className="fanm-comment-sr">Your comment</span><textarea ref={composer} role="combobox" aria-autocomplete="list" aria-expanded={suggestions.length>0} aria-controls={`mention-options-${clipId}`} value={text} maxLength={400} rows={1} placeholder="Add a comment…" onChange={event=>{setText(event.target.value);setCursor(event.target.selectionStart);}} onSelect={event=>setCursor(event.target.selectionStart)} onKeyDown={event=>{if(event.key==='Escape')setSuggestions([]);if(event.key==='Enter'&&suggestions.length){event.preventDefault();selectMention(suggestions[0]);}}}/></label><button disabled={busy||!text.trim()} aria-label={editing?'Save comment':'Send comment'}>{busy?'…':editing?'✓':'➤'}</button></form>:<p className="fanm-comment-placeholder">{user?.emailVerified?'Only Club members and Field staff can comment.':'Sign in with your player account to comment.'}</p>}
 {suggestions.length>0&&<div className="fanm-mention-options" id={`mention-options-${clipId}`} role="listbox" aria-label="Players to mention">{suggestions.map(player=><button type="button" role="option" aria-selected="false" key={player.id} onMouseDown={event=>event.preventDefault()} onClick={()=>selectMention(player)}><strong>{player.name}</strong><small>{player.clubName}</small></button>)}</div>}
 {error&&<p role="alert">{error}<button type="button" onClick={()=>load()}>Retry</button></p>}
 </div>}
 </section>;
}
