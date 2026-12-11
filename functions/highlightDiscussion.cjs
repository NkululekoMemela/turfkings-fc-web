const {createHash}=require('node:crypto');
const {onRequest}=require('firebase-functions/v2/https');
const {onDocumentCreated}=require('firebase-functions/v2/firestore');
const {getFirestore,FieldValue}=require('firebase-admin/firestore');
const {getAuth}=require('firebase-admin/auth');
const {getMessaging}=require('firebase-admin/messaging');
const valid=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,180}$/.test(v);
const threadKey=({kind,ownerId,matchId,clipId})=>createHash('sha256').update(JSON.stringify([kind,ownerId,matchId,clipId])).digest('hex');
async function access(db,user,kind,ownerId){
 const group=db.doc(`${kind==='field'?'leagueVenues':'clubs'}/${ownerId}`),data=(await group.get()).data();
 if(!data||data.deleted)throw Error('This group is unavailable.');
 if([data.ownerUid,data.createdByUid,...(data.adminUids||[])].includes(user.uid))return {moderator:true};
 if(kind==='field'){
  const staff=(await group.collection('staff').doc(user.uid).get()).data();
  if(staff?.status==='active')return {moderator:staff.isAdministrator===true||staff.role==='referee'};
  const links=await db.collection('clubFieldMemberships').where('venueId','==',ownerId).get();
  for(const link of links.docs)if(link.data().status==='active')try{await access(db,user,'club',link.id);return {moderator:false};}catch{}
 }else{
  const members=await group.collection('members').get();
  for(const doc of members.docs){const m=doc.data();if(m.status==='active'&&(m.uid===user.uid||(user.email&&String(m.email||'').toLowerCase()===user.email.toLowerCase())))return {moderator:['admin','captain'].includes(m.role)};}
 }
 throw Error('Join this Club or Field to take part in its video discussion.');
}
function context(body){
 const {kind,ownerId,matchId,clipId}=body||{};
 if(!['club','field'].includes(kind)||![ownerId,matchId,clipId].every(valid))throw Error('Invalid video reference.');
 return {kind,ownerId,matchId,clipId};
}
async function discussionAction({db,user,body,now=Date.now()}){
 const c=context(body),permission=await access(db,user,c.kind,c.ownerId),key=threadKey(c);
 const match=db.doc(`${c.kind==='field'?'leagueVenues':'clubs'}/${c.ownerId}/video_highlights/${c.matchId}`),thread=db.doc(`highlightThreads/${key}`);
 const [raw,archived,deleted]=await Promise.all([match.collection('raw').doc(c.clipId).get(),match.collection('archived').doc(c.clipId).get(),match.collection('deletions').doc(c.clipId).get()]);
 const clip=archived.data()||raw.data();
 if(deleted.exists||!clip||(!permission.moderator&&!['approved','archived'].includes(clip.status)))throw Error('This video is no longer available.');
 const action=body.action||'list',preferences=thread.collection('preferences').doc(user.uid);
 if(action==='mute'){await preferences.set({muted:body.muted===true,uid:user.uid});return {muted:body.muted===true};}
 if(action==='list'){
  const limit=30;let query=thread.collection('comments').orderBy('createdAtMs','desc').orderBy('__name__','desc');
  if(body.before){if(!Number.isFinite(body.before.time)||!valid(body.before.id))throw Error('Invalid comment cursor.');query=query.startAfter(body.before.time,body.before.id);}
  const [snap,pref]=await Promise.all([query.limit(limit).get(),preferences.get()]);
  return {clip:{...clip,id:c.clipId,clipId:c.clipId,matchId:c.matchId},comments:snap.docs.map(d=>({id:d.id,...d.data(),canDelete:permission.moderator||d.data().uid===user.uid})),muted:pref.data()?.muted===true,next:snap.size===limit?{time:snap.docs.at(-1).data().createdAtMs,id:snap.docs.at(-1).id}:null};
 }
 if(action==='delete'){
  if(!valid(body.commentId))throw Error('Choose a comment.');
  const ref=thread.collection('comments').doc(body.commentId);
  await db.runTransaction(async tx=>{const old=await tx.get(ref);if(!old.exists)return;if(!permission.moderator&&old.data().uid!==user.uid)throw Error('Only its author or a moderator can remove this comment.');tx.delete(ref);});return {deleted:true};
 }
 if(action!=='post'||!valid(body.requestId))throw Error('Invalid comment request.');
 const text=String(body.text||'').trim();if(!text||text.length>400)throw Error('Write a comment of 1–400 characters.');
 const id=createHash('sha256').update(user.uid+':'+body.requestId).digest('hex'),ref=thread.collection('comments').doc(id),rate=db.doc(`highlightDiscussionLimits/${user.uid}`);
 await db.runTransaction(async tx=>{
  const [existing,limit,tombstone,liveRaw,liveArchive]=await Promise.all([tx.get(ref),tx.get(rate),tx.get(match.collection('deletions').doc(c.clipId)),tx.get(raw.ref),tx.get(archived.ref)]);
  if(tombstone.exists||(!liveRaw.exists&&!liveArchive.exists))throw Error('This video has been removed.');
  if(existing.exists)return;
  if(now-(limit.data()?.lastPostMs||0)<3000)throw Error('Give your last comment a moment before sending another.');
  tx.set(thread,{...c,updatedAtMs:now},{merge:true});
  tx.set(thread.collection('participants').doc(user.uid),{uid:user.uid,joinedAtMs:now},{merge:true});
  tx.set(ref,{uid:user.uid,name:String(user.name||'Player').slice(0,80),text,createdAtMs:now});
  tx.set(rate,{lastPostMs:now});
 });return {id};
}
exports.highlightDiscussion=onRequest({region:'us-central1',cors:true,invoker:'public',timeoutSeconds:60},async(req,res)=>{
 if(req.method!=='POST')return res.status(405).json({error:'Use POST.'});
 try{const token=String(req.headers.authorization||'').match(/^Bearer (.+)$/)?.[1];if(!token)return res.status(401).json({error:'Sign in first.'});const user=await getAuth().verifyIdToken(token,true);if(!user.email_verified||user.cameraSession)return res.status(403).json({error:'Use your verified player account.'});return res.json(req.body?.action==='recent'?await require('./recentHighlightNight.cjs').recentNight(getFirestore(),user,req.body):await discussionAction({db:getFirestore(),user,body:req.body}));}catch(e){console.error('Highlight discussion',e.message);return res.status(400).json({error:e.message||'Could not open this discussion.'});}
});
async function notifyComment({db,threadId,commentId,send,auth=getAuth()}){
 const thread=db.doc(`highlightThreads/${threadId}`),[parent,comment,people]=await Promise.all([thread.get(),thread.collection('comments').doc(commentId).get(),thread.collection('participants').limit(100).get()]);
 if(!parent.exists||!comment.exists)return;
 const c=parent.data(),message=comment.data(),match=db.doc(`${c.kind==='field'?'leagueVenues':'clubs'}/${c.ownerId}/video_highlights/${c.matchId}`);
 const [raw,archive,tombstone]=await Promise.all([match.collection('raw').doc(c.clipId).get(),match.collection('archived').doc(c.clipId).get(),match.collection('deletions').doc(c.clipId).get()]);
 const clip=archive.data()||raw.data();if(!clip||tombstone.exists||!['approved','archived'].includes(clip.status))return;
 const runtime=require('./notificationRuntime.cjs'),ids=new Set([...people.docs.map(d=>d.id),clip.createdByUid,clip.uploadedByUid].filter(valid));
 ids.delete(message.uid);
 for(const uid of ids){
  const pref=(await thread.collection('preferences').doc(uid).get()).data();if(pref?.muted)continue;
  let recipient;try{recipient=await auth.getUser(uid);if(!recipient.emailVerified||recipient.disabled)continue;await access(db,recipient,c.kind,c.ownerId);}catch{continue;}
  const image=clip.thumbnailUrl||clip.posterUrl||clip.previewImageUrl||'';
  await send({tokenRecords:await runtime.registeredTokens(db,[uid]),title:`${message.name} · Video banter`,body:runtime.preview(message.text),imageUrl:image,data:{type:'highlight_comment',eventId:commentId,matchId:c.matchId,clipId:c.clipId,kind:c.kind,ownerId:c.ownerId,[c.kind==='field'?'venueId':'clubId']:c.ownerId,groupLogoUrl:image,contentImageUrl:image}});
 }
}
exports.onHighlightComment=onDocumentCreated({region:'us-central1',document:'highlightThreads/{threadId}/comments/{commentId}',retry:true},event=>notifyComment({db:getFirestore(),...event.params,send:options=>require('./notificationRuntime.cjs').reliableBatch({db:getFirestore(),messaging:getMessaging(),...options})}));
exports.discussionAction=discussionAction;exports.threadKey=threadKey;exports.notifyComment=notifyComment;
exports.access=access;
