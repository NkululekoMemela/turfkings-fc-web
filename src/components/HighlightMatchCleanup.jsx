import React,{useState} from 'react';
import {deleteHighlightRequest} from '../storage/highlightDeletionGateway.js';
export default function HighlightMatchCleanup({kind,ownerId,matchId,label,onDeleted,compact=false}){
 const [busy,setBusy]=useState(false),[message,setMessage]=useState('');
 async function remove(){
  if(busy||!matchId)return;
  setBusy(true);setMessage('Checking videos in this game…');let removed=0,changed=false;
  try{
   const preview=await deleteHighlightRequest({action:'previewMatch',kind,ownerId,matchId});
   const ids=preview.clipIds||[];
   if(!ids.length){setMessage('This game has no stored video records to delete.');return;}
   if(!window.confirm(`Delete all ${ids.length} videos in ${label||'this game'}?\n\nIncludes archived winners and linked chat video attachments. Match results and chat messages stay. Stored files will be permanently removed. This cannot be undone.`)){setMessage('Deletion cancelled.');return;}
   if(window.prompt('Type DELETE to permanently remove these videos:')!=='DELETE'){setMessage('Deletion cancelled.');return;}
   for(let offset=0;offset<ids.length;offset+=3){
    setMessage(`Deleting videos: ${removed} of ${ids.length}…`);changed=true;
    const result=await deleteHighlightRequest({action:'deleteBatch',kind,ownerId,matchId,confirmMatchId:matchId,clipIds:ids.slice(offset,offset+3)});
    removed+=Number(result.deleted||0);
   }
   setMessage(`Deleted ${removed} video records and their referenced files. New uploads during cleanup are retained.`);
  }catch(error){removed+=Number(error.deleted||0);setMessage(`${removed} video records confirmed deleted. ${error.message} Remaining records are kept; retry checks the remaining videos.`);}
  finally{
   if(changed)try{await onDeleted?.();}catch{setMessage(previous=>previous+' Refresh this page to reload the library.');}
   setBusy(false);
  }
 }
 const Container=compact?'details':'section';
 return <Container className="fanm-match-cleanup" data-compact={compact?"true":"false"} style={compact?{margin:0,color:'#b6cbd5',fontSize:12}:{margin:'12px 0',padding:14,border:'1px solid #f59e0b55',borderRadius:16,background:'#241b1b',color:'#fff'}}>
  {compact?<summary aria-label={`Manage videos for ${label||'this match'}`} title="Match options">⋯</summary>:<strong>Clean up this game’s videos</strong>}
  <div className={compact?'fanm-match-cleanup-menu':undefined}>
  <p style={{fontSize:'.8rem'}}>Permanently remove this match’s videos. Match results stay.</p>
  <button type="button" className="secondary-btn" disabled={busy||!matchId} onClick={remove} style={{minHeight:40,width:compact?'auto':'100%',fontSize:compact?12:undefined}}>
   {busy?'Deleting…':'Delete match videos'}
  </button>
  {message&&<p role="status" aria-live="polite" style={{fontSize:'.8rem',overflowWrap:'anywhere'}}>{message}</p>}
  </div>
 </Container>;
}
