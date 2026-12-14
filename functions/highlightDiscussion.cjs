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
  if(staff?.status==='active')return {moderator:staff.isAdministrator===true||staff.role==='referee',canComment:!['spectator','viewer'].includes(staff.role)};
  const links=await db.collection('clubFieldMemberships').where('venueId','==',ownerId).get();
  for(const link of links.docs)if(link.data().status==='active')try{const member=await access(db,user,'club',link.id);return {...member,moderator:false,clubId:link.id};}catch{}
 }else{
  const members=await group.collection('members').get();
  for(const doc of members.docs){const m=doc.data();if(m.status==='active'&&(m.uid===user.uid||(user.email&&String(m.email||'').toLowerCase()===user.email.toLowerCase())))return {moderator:['admin','captain'].includes(m.role),canComment:!['spectator','viewer'].includes(m.role),clubId:ownerId,member:m};}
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
 if(action==='list'||action==='preview'){
  const limit=action==='preview'?1:30;let query=thread.collection('comments').orderBy('createdAtMs','desc').orderBy('__name__','desc');
  if(body.before){if(!Number.isFinite(body.before.time)||!valid(body.before.id))throw Error('Invalid comment cursor.');query=query.startAfter(body.before.time,body.before.id);}
  const [snap,pref]=await Promise.all([query.limit(limit).get(),preferences.get()]);
  const portraits=new Map();
  const portrait=uid=>{if(!portraits.has(uid))portraits.set(uid,require('./notificationMedia.cjs').senderPortrait(db,permission.clubId||(c.kind==='club'?c.ownerId:''),uid));return portraits.get(uid);};
  const comments=await Promise.all(snap.docs.map(async d=>({id:d.id,...d.data(),photoUrl:await portrait(d.data().uid)||d.data().photoUrl||'',canDelete:d.data().uid===user.uid,canEdit:d.data().uid===user.uid})));
  const ownPhotoUrl=await portrait(user.uid)||user.picture||'';
  return {ownPhotoUrl,canComment:permission.canComment!==false,...((body.includeClip===true||(action==='list'&&body.omitClip!==true))?{clip:{...clip,id:c.clipId,clipId:c.clipId,matchId:c.matchId}}:{}),comments,muted:pref.data()?.muted===true,next:action!=='preview'&&snap.size===limit?{time:snap.docs.at(-1).data().createdAtMs,id:snap.docs.at(-1).id}:null};
 }
 if(action==='mentionCandidates'){
  if(permission.canComment===false)throw Error('Sign in as a player to tag players.');
  return {players:await require('./highlightMentions.cjs').candidates(db,c,String(body.query||'').slice(0,40),now)};
 }
 if(action==='edit'){
  if(!valid(body.commentId)||permission.canComment===false)throw Error('Choose your own comment.');
  const text=String(body.text||'').trim();if(!text||text.length>400)throw Error('Write a comment of 1–400 characters.');
  const mentions=await require('./highlightMentions.cjs').resolve(db,c,body.mentions||[],text);
  const ref=thread.collection('comments').doc(body.commentId);
  await db.runTransaction(async tx=>{const old=await tx.get(ref);if(!old.exists||old.data().uid!==user.uid)throw Error('Only the author can edit this comment.');tx.update(ref,{text,mentions,editedAtMs:now});});
  return {edited:true};
 }
 if(action==='delete'){
  if(!valid(body.commentId))throw Error('Choose a comment.');
  const ref=thread.collection('comments').doc(body.commentId);
  await db.runTransaction(async tx=>{const old=await tx.get(ref);if(!old.exists)return;if(old.data().uid!==user.uid)throw Error('Only the author can remove this comment.');tx.delete(ref);});return {deleted:true};
 }
 if(action==='post'&&permission.canComment===false)throw Error('Spectator accounts cannot post comments.');
 if(action!=='post'||!valid(body.requestId))throw Error('Invalid comment request.');
 const text=String(body.text||'').trim();if(!text||text.length>400)throw Error('Write a comment of 1–400 characters.');
 const mentions=await require('./highlightMentions.cjs').resolve(db,c,body.mentions||[],text);
 const photoUrl=await require('./notificationMedia.cjs').senderPortrait(db,permission.clubId||(c.kind==='club'?c.ownerId:''),user.uid)||(String(user.picture||'').startsWith('https://')?user.picture:'');
 const id=createHash('sha256').update(user.uid+':'+body.requestId).digest('hex'),ref=thread.collection('comments').doc(id),rate=db.doc(`highlightDiscussionLimits/${user.uid}`);
 await db.runTransaction(async tx=>{
  const [existing,limit,tombstone,liveRaw,liveArchive]=await Promise.all([tx.get(ref),tx.get(rate),tx.get(match.collection('deletions').doc(c.clipId)),tx.get(raw.ref),tx.get(archived.ref)]);
  if(tombstone.exists||(!liveRaw.exists&&!liveArchive.exists))throw Error('This video has been removed.');
  if(existing.exists)return;
  if(now-(limit.data()?.lastPostMs||0)<3000)throw Error('Give your last comment a moment before sending another.');
  tx.set(thread,{...c,updatedAtMs:now},{merge:true});
  tx.set(thread.collection('participants').doc(user.uid),{uid:user.uid,joinedAtMs:now},{merge:true});
  tx.set(ref,{uid:user.uid,name:String(permission.member?.fullName||permission.member?.name||user.name||'Player').slice(0,80),photoUrl,text,mentions,createdAtMs:now});
  tx.set(rate,{lastPostMs:now});
 });return {id};
}
exports.highlightDiscussion=onRequest({region:'us-central1',cors:true,invoker:'public',timeoutSeconds:60},async(req,res)=>{
 if(req.method!=='POST')return res.status(405).json({error:'Use POST.'});
 try{const token=String(req.headers.authorization||'').match(/^Bearer (.+)$/)?.[1];if(!token)return res.status(401).json({error:'Sign in first.'});const user=await getAuth().verifyIdToken(token,true);if(!user.email_verified||user.cameraSession)return res.status(403).json({error:'Use your verified player account.'});return res.json(req.body?.action==='recent'?await require('./recentHighlightNight.cjs').recentNight(getFirestore(),user,req.body):await discussionAction({db:getFirestore(),user,body:req.body}));}catch(e){console.error('Highlight discussion',e.message);return res.status(400).json({error:e.message||'Could not open this discussion.'});}
});
async function notifyComment({db,threadId,commentId,send,auth=getAuth(),includeSender=true}){
 const thread=db.doc(`highlightThreads/${threadId}`),[parent,comment]=await Promise.all([thread.get(),thread.collection('comments').doc(commentId).get()]);
 if(!parent.exists||!comment.exists)return;
 const c=parent.data(),message=comment.data(),match=db.doc(`${c.kind==='field'?'leagueVenues':'clubs'}/${c.ownerId}/video_highlights/${c.matchId}`);
 const [raw,archive,tombstone]=await Promise.all([match.collection('raw').doc(c.clipId).get(),match.collection('archived').doc(c.clipId).get(),match.collection('deletions').doc(c.clipId).get()]);
 const clip=archive.data()||raw.data();if(!clip||tombstone.exists||!['approved','archived'].includes(clip.status))return;
 const runtime=require('./notificationRuntime.cjs');
 const audience=require('./highlightCommentAudience.cjs');
 const ids=(await audience.commentAudience(db,c,auth)).filter(uid=>uid!==message.uid);
 if(includeSender||await audience.crossRoleCommentRecipient(db,c,message.uid,clip,auth))ids.push(message.uid);
 if(!ids.length)return;
 const records=await runtime.registeredTokens(db,ids),devices=new Map();
 for(const record of records){if(!devices.has(record.uid))devices.set(record.uid,[]);devices.get(record.uid).push(record);}
 const wanted=ids.filter(uid=>devices.has(uid));
 for(let start=0;start<wanted.length;start+=6){
  const outcomes=await Promise.allSettled(wanted.slice(start,start+6).map(async uid=>{
   if(!(includeSender&&uid===message.uid)&&(await thread.collection('preferences').doc(uid).get()).data()?.muted)return;
   let recipient;try{recipient=await auth.getUser(uid);}catch(error){if(['auth/user-not-found','auth/invalid-uid'].includes(error.code))return;throw error;}
   if(!recipient.emailVerified||recipient.disabled)return;
   const image=clip.thumbnailUrl||clip.posterUrl||clip.previewImageUrl||'';
   await send({tokenRecords:devices.get(uid),title:`${message.name} · ${message.mentions?.some(mention=>mention.uid===uid)?'Mentioned you':'Video comment'}`,body:runtime.preview(message.text),imageUrl:image,data:{type:'highlight_comment',senderUid:message.uid,senderName:message.name,senderPhotoUrl:message.photoUrl||'',sentAtMs:String(message.createdAtMs||Date.now()),...(includeSender&&uid===message.uid?{selfTest:'true'}:{}),eventId:commentId,matchId:c.matchId,clipId:c.clipId,kind:c.kind,ownerId:c.ownerId,[c.kind==='field'?'venueId':'clubId']:c.ownerId,contentImageUrl:image}});
  }));
  const failed=outcomes.find(result=>result.status==='rejected');if(failed)throw failed.reason;
 }
}
exports.onHighlightComment=onDocumentCreated({region:'us-central1',document:'highlightThreads/{threadId}/comments/{commentId}',retry:true,timeoutSeconds:180,maxInstances:5},event=>notifyComment({db:getFirestore(),...event.params,send:options=>require('./notificationRuntime.cjs').reliableBatch({db:getFirestore(),messaging:getMessaging(),...options})}));
exports.discussionAction=discussionAction;exports.threadKey=threadKey;exports.notifyComment=notifyComment;
exports.access=access;
