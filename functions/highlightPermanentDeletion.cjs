const {onRequest}=require('firebase-functions/v2/https');
const {onSchedule}=require('firebase-functions/v2/scheduler');
const {getAuth}=require('firebase-admin/auth');
const {getFirestore,FieldValue,FieldPath}=require('firebase-admin/firestore');
const {getStorage}=require('firebase-admin/storage');
const {isMemory,weeklyDeadline,canonicalVideoPath}=require('./highlightRetentionPolicy.cjs');
const valid=s=>typeof s==='string'&&/^[A-Za-z0-9_-]{1,180}$/.test(s);
async function authorised(db,user,kind,ownerId){
 const root=kind==='field'?'leagueVenues':'clubs',ref=db.doc(`${root}/${ownerId}`),owner=(await ref.get()).data();if(!owner||owner.deleted)throw Error('This group is unavailable.');
 if(owner.ownerUid===user.uid||owner.createdByUid===user.uid)return;
 if(kind==='field'){const staff=(await ref.collection('staff').doc(user.uid).get()).data();if(staff?.status==='active'&&(staff.isAdministrator===true||staff.role==='referee'))return;}
 else{
  if((owner.adminUids||[]).includes(user.uid))return;
  const members=await ref.collection('members').get();for(const d of members.docs){const m=d.data();if(m.status==='active'&&['admin','captain'].includes(m.role)&&(m.uid===user.uid||String(m.email||'').toLowerCase()===String(user.email||'').toLowerCase()))return;}
 }throw Error('Only authorised group administrators can permanently delete clips.');
}
const mediaFields=['storagePath','mediaUrl','videoUrl','downloadUrl','fileUrl','publicUrl','previewUrl','url','uri','thumbnailUrl','posterUrl','previewImageUrl'];
function hasMedia(record){return mediaFields.slice(0,9).some(key=>typeof record?.[key]==='string'&&record[key]);}
async function listMatchClipIds(matchRef){
 const [raw,archive,parent]=await Promise.all([matchRef.collection('raw').get(),matchRef.collection('archived').get(),matchRef.get()]);
 const ids=new Set([...raw.docs,...archive.docs].map(doc=>doc.id));
 if(hasMedia(parent.data()))ids.add(matchRef.id);
 if(ids.size>5000)throw Error('This match needs a larger cleanup job. Nothing has been deleted.');
 return [...ids].sort();
}
function storedPath(record,bucketName){
 if(record.storagePath)return record.storagePath;
 for(const field of mediaFields.slice(1,9)){
  if(!record[field])continue;
  try{
   const url=new URL(record[field]);
   if(url.hostname==='firebasestorage.googleapis.com'){
    const match=url.pathname.match(/^\/v0\/b\/([^/]+)\/o\/(.+)$/);
    if(match&&decodeURIComponent(match[1])===bucketName)return decodeURIComponent(match[2]);
   }
   if(url.hostname==='storage.googleapis.com'&&url.pathname.startsWith('/'+bucketName+'/'))
    return decodeURIComponent(url.pathname.slice(bucketName.length+2));
  }catch{}
 }
 return '';
}
async function removeChatLinks(db,clipId,context,versions){
 const owner=db.doc(`${context.kind==='field'?'leagueVenues':'clubs'}/${context.ownerId}`);
 const urls=[...new Set(versions.flatMap(record=>mediaFields.slice(1,9).map(key=>record[key])).filter(value=>typeof value==='string'&&value))];
 const matches=new Map();
 for(const [field,value] of [['highlightId',clipId],...urls.map(url=>['highlightMediaUrl',url])]){
  const snapshot=await owner.collection('chatMessages').where(field,'==',value).get();
  for(const doc of snapshot.docs){
   const data=doc.data();
   if(urls.includes(data.highlightMediaUrl)||data.highlightMatchDayId===context.matchId)matches.set(doc.id,doc);
  }
 }
 const docs=[...matches.values()];
 for(let offset=0;offset<docs.length;offset+=200){
  const batch=db.batch();
  for(const doc of docs.slice(offset,offset+200)){
   const data=doc.data(),patch={attachmentType:FieldValue.delete(),attachmentRemoved:true};
   for(const key of Object.keys(data))if(key.startsWith('highlight')||(['attachmentUrl','mediaUrl'].includes(key)&&urls.includes(data[key])))patch[key]=FieldValue.delete();
   batch.update(doc.ref,patch);
  }
  await batch.commit();
 }
}
async function removeClip(db,matchRef,clipId,context,{protectWinner=false}={}){
 const [raw,archive,parent]=await Promise.all([matchRef.collection('raw').doc(clipId).get(),matchRef.collection('archived').doc(clipId).get(),matchRef.get()]);
 if(protectWinner&&archive.exists){await matchRef.collection('cleanup_queue').doc(clipId).delete();return {protected:true};}
 const parentMedia=hasMedia(parent.data())&&(clipId===matchRef.id||parent.data()?.clipId===clipId);
 const versions=[raw,archive,...(parentMedia?[parent]:[])].filter(doc=>doc.exists).map(doc=>doc.data());
 const bucket=getStorage().bucket();
 const paths=[...new Set(versions.flatMap(record=>[storedPath(record,bucket.name),record.playbackStoragePath,record.posterStoragePath]).concat(['stream.mp4','poster.jpg'].map(file=>`${context.kind==='field'?'leagueVenues':'clubs'}/${context.ownerId}/video_highlights/${context.matchId}/derived/${clipId}/${file}`)).filter(Boolean))];
 // Validate every file before deleting any file or metadata.
 if(versions.length&&versions.some(record=>hasMedia(record)&&!storedPath(record,bucket.name)))
  throw Error('An older or external video has no supported stored file reference. Its metadata was kept.');
 for(const path of paths)if(!canonicalVideoPath(path,context)&&!require('./highlightRetentionPolicy.cjs').canonicalDerivedPath(path,context,clipId))throw Error('The stored video path does not belong to this match. Metadata was kept.');
 // Tombstone first: comment and processing transactions cannot recreate deleted media.
 await matchRef.collection('deletions').doc(clipId).set({clipId,reason:'Video removed',at:FieldValue.serverTimestamp()},{merge:true});
 for(const path of paths)await bucket.file(path).delete({ignoreNotFound:true});
 await removeChatLinks(db,clipId,context,versions);
 for(;;){
  const likes=await matchRef.collection('likes').where('clipId','==',clipId).limit(100).get();
  if(!likes.docs.length)break;
  const batch=db.batch();for(const doc of likes.docs)batch.delete(doc.ref);await batch.commit();
 }
 const thread=db.doc(`highlightThreads/${require('./highlightDiscussion.cjs').threadKey({...context,clipId})}`);
 await db.recursiveDelete(thread);
 const batch=db.batch();
 for(const name of ['raw','archived','cleanup_queue'])batch.delete(matchRef.collection(name).doc(clipId));
 if(parentMedia)batch.update(matchRef,Object.fromEntries(mediaFields.map(key=>[key,FieldValue.delete()])));
 await batch.commit();return {deleted:true,filesDeleted:paths.length};
}
async function deleteAction({db,user,body}){
 const {kind,ownerId,matchId,clipId}=body||{};
 if(!['club','field'].includes(kind)||![ownerId,matchId].every(valid))throw Error('Invalid match reference.');
 await authorised(db,user,kind,ownerId);
 const matchRef=db.doc(`${kind==='field'?'leagueVenues':'clubs'}/${ownerId}/video_highlights/${matchId}`);
 const context={kind,ownerId,matchId},action=body.action||'deleteClip';
 if(action==='previewMatch')return {clipIds:await listMatchClipIds(matchRef)};
 let ids;
 if(action==='deleteBatch'){
  if(body.confirmMatchId!==matchId||!Array.isArray(body.clipIds)||body.clipIds.length<1||body.clipIds.length>3||!body.clipIds.every(valid))throw Error('Confirm this game before deleting its videos.');
  ids=[...new Set(body.clipIds)];
 }else if(action==='deleteClip'&&valid(clipId))ids=[clipId];
 else throw Error('Invalid deletion request.');
 let deleted=0,filesDeleted=0;
 for(const id of ids){
  try{
   const result=await removeClip(db,matchRef,id,context);
   await matchRef.collection('deletions').doc(id).set({clipId:id,actorUid:user.uid,reason:'Administrator permanent deletion',at:FieldValue.serverTimestamp()});
   deleted++;filesDeleted+=result.filesDeleted||0;
  }catch(error){return {deleted,filesDeleted,failedClipId:id,error:error.message||'Deletion stopped. Retry to check remaining videos.'};}
 }
 return {deleted,filesDeleted};
}
exports.permanentlyDeleteHighlight=onRequest({region:'us-central1',invoker:'public',cors:true,timeoutSeconds:180},async(req,res)=>{
 if(req.method!=='POST')return res.status(405).json({error:'Use POST.'});
 try{
  const token=String(req.headers.authorization||'').match(/^Bearer (.+)$/)?.[1];
  if(!token)return res.status(401).json({error:'Sign in first.'});
  const user=await getAuth().verifyIdToken(token,true);
  if(!user.email_verified||user.cameraSession)return res.status(403).json({error:'Use your verified administrator account.'});
  const result=await deleteAction({db:getFirestore(),user,body:req.body||{}});
  return res.status(result.error?400:200).json(result);
 }catch(error){console.error('Highlight deletion failed',error);return res.status(400).json({error:error.message||'Could not delete videos.'});}
});
exports.deleteAction=deleteAction;
async function closeWeek(db,matchRef,context,now=Date.now()){
 const {curateHighlights}=await import('./highlightCuration.mjs');
 await db.runTransaction(async tx=>{
  const [parent,raw,votes,archived,likes]=await Promise.all([tx.get(matchRef),tx.get(matchRef.collection('raw')),tx.get(matchRef.collection('votes')),tx.get(matchRef.collection('archived')),tx.get(matchRef.collection('likes'))]);
  if(parent.data()?.weeklyVotingClosed===true)return;
  const clips=raw.docs.map(d=>({...d.data(),id:d.id,clipId:d.id})).filter(c=>!isMemory(c));
  if(!clips.length||weeklyDeadline(clips,parent.data())>now)return;
  if(clips.length+archived.size>450)throw Error('This match requires paginated curation.');
  const ballot=Object.fromEntries(votes.docs.map(d=>[d.id,d.data()]));
  const approved=clips.filter(c=>c.status==='approved'||c.status==='archived');
  const counts={},unique=new Set(),priority={};for(const like of likes.docs){const l=like.data();if(!l.clipId||!l.userId)continue;const key=l.userId+'~'+l.clipId;if(unique.has(key))continue;unique.add(key);counts[l.clipId]=(counts[l.clipId]||0)+1;if(l.isAdmin===true||l.isModerator===true){const t=Date.parse(l.createdAtISO||l.createdAt||'');if(Number.isFinite(t))priority[l.clipId]=Math.min(priority[l.clipId]??Infinity,t);}}
  const selection=curateHighlights({highlights:approved.map(c=>({...c,votes:0})),votesByUser:ballot,...(likes.size?{voteCounts:counts}:{}),adminLikePriority:priority});
   for(const w of selection.winners||[]){tx.set(matchRef.collection('archived').doc(w.clipId||w.id),{...w,matchId:context.matchId,weeklyWinner:true,winnerCategory:w.archiveCategory,weeklyWinnerRank:w.archiveRank,weeklyVotingClosed:true,votingLocked:true,frozenWeeklyVoteCount:w.voteCount||0,weeklyVoteCount:w.voteCount||0,archived:true,status:'archived',archivedAtISO:new Date(now).toISOString(),archivedAt:new Date(now).toISOString(),updatedAtServer:FieldValue.serverTimestamp()},{merge:true});}
  for (const clip of clips) {
   tx.set(matchRef.collection('raw').doc(clip.clipId), {
    weeklyVotingClosed: true,
    votingLocked: true,
   }, {merge:true});
  }
  tx.set(matchRef,{weeklyVotingClosed:true,weeklyVotingClosedAt:FieldValue.serverTimestamp()},{merge:true});
 });
 await cleanupClosedWeek(db,matchRef,context,now);
}

exports.closeHighlightWeek=onRequest({region:'us-central1',invoker:'public',cors:true,timeoutSeconds:180},async(req,res)=>{
 if(req.method!=='POST')return res.status(405).json({error:'Use POST.'});
 try{const bearer=String(req.headers.authorization||'').match(/^Bearer (.+)$/)?.[1];if(!bearer)throw Error('Sign in first.');const user=await getAuth().verifyIdToken(bearer,true);if(!user.email_verified||user.cameraSession)throw Error('Use your verified administrator account.');const {kind,ownerId,matchId}=req.body||{};if(!['club','field'].includes(kind)||![ownerId,matchId].every(valid))throw Error('Invalid weekly highlight reference.');const db=getFirestore();await authorised(db,user,kind,ownerId);const ref=db.doc(`${kind==='field'?'leagueVenues':'clubs'}/${ownerId}/video_highlights/${matchId}`);const [raw,parent]=await Promise.all([ref.collection('raw').get(),ref.get()]);if(!parent.data()?.weeklyVotingClosed&&weeklyDeadline(raw.docs.map(d=>d.data()),parent.data())>Date.now())throw Error('Weekly voting is still open. Winners are selected after five days.');await closeWeek(db,ref,{kind,ownerId,matchId});return res.json({closed:true});}catch(e){return res.status(400).json({error:e.message||'Could not close weekly voting.'});}
});
async function cleanupClosedWeek(db,matchRef,context,now=Date.now()){
 const [parent,raw,archived]=await Promise.all([matchRef.get(),matchRef.collection('raw').get(),matchRef.collection('archived').get()]);
 if(parent.data()?.weeklyVotingClosed!==true)return;
 const clips=raw.docs.map(d=>({...d.data(),id:d.id}));
 if(weeklyDeadline(clips,parent.data())>now)return;
 const kept=new Set(archived.docs.map(d=>d.id));
 for(const clip of clips){
  if(kept.has(clip.id)||isMemory(clip)||clip.weeklyWinner||clip.seasonWinner||clip.retentionStatus==='season_winner')continue;
  try{await removeClip(db,matchRef,clip.id,context,{protectWinner:true});}
  catch(error){console.error('Weekly clip cleanup requires attention',matchRef.path,clip.id,error.message);}
 }
}
exports.closeWeek=closeWeek;exports.cleanupClosedWeek=cleanupClosedWeek;exports.removeClip=removeClip;
exports.processHighlightRetention=onSchedule({schedule:'every 30 minutes',region:'us-central1',timeoutSeconds:540,memory:'512MiB',maxInstances:1},async()=>{
 const db=getFirestore(),cursorRef=db.doc('systemJobs/highlightRetention'),cursor=(await cursorRef.get()).data()?.cursor;
 let query=db.collectionGroup('raw').orderBy(FieldPath.documentId()).limit(500);if(cursor)query=query.startAfter(db.doc(cursor));
 const batch=await query.get(),matches=new Map();
 for(const clip of batch.docs){const match=clip.ref.path.match(/^(clubs|leagueVenues)\/([^/]+)\/video_highlights\/([^/]+)\/raw\/[^/]+$/);if(!match)continue;const context={kind:match[1]==='clubs'?'club':'field',ownerId:match[2],matchId:match[3]};matches.set(clip.ref.parent.parent.path,{ref:clip.ref.parent.parent,context});}
 for(const {ref,context}of matches.values())try{await closeWeek(db,ref,context);}catch(e){console.error('Highlight retention failed',ref.path,e.message);}
 await cursorRef.set({cursor:batch.size===500?batch.docs.at(-1).ref.path:null,at:FieldValue.serverTimestamp()});
});
