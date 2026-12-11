const {onDocumentWritten}=require('firebase-functions/v2/firestore');
const {onSchedule}=require('firebase-functions/v2/scheduler');
const {getFirestore,FieldValue,FieldPath}=require('firebase-admin/firestore');
const {getStorage}=require('firebase-admin/storage');
const {randomUUID}=require('node:crypto');
const {mkdtemp,rm,stat}=require('node:fs/promises');
const {tmpdir}=require('node:os');
const {join}=require('node:path');
const {promisify}=require('node:util');
const run=promisify(require('node:child_process').execFile);
const {canonicalVideoPath}=require('./highlightRetentionPolicy.cjs');
async function optimize(ref){
 const db=getFirestore(),match=ref.parent.parent,entry=ref.path.match(/^(clubs|leagueVenues)\/([^/]+)\/video_highlights\/([^/]+)\/raw\/([^/]+)$/);if(!entry)return;
 const context={kind:entry[1]==='clubs'?'club':'field',ownerId:entry[2],matchId:entry[3]},clipId=entry[4],job=db.doc(`highlightMediaJobs/${require('./highlightDiscussion.cjs').threadKey({...context,clipId})}`),claim=randomUUID();
 const data=await db.runTransaction(async tx=>{const [snapshot,old,deleted]=await Promise.all([tx.get(ref),tx.get(job),tx.get(match.collection('deletions').doc(clipId))]);const d=snapshot.data();if(!d||d.playbackStoragePath||deleted.exists||old.data()?.leaseUntilMs>Date.now()||!canonicalVideoPath(d.storagePath,context))return null;tx.set(job,{claim,leaseUntilMs:Date.now()+540000});return d;});
 if(!data)return;
 const bucket=getStorage().bucket(),directory=await mkdtemp(join(tmpdir(),'fanm-video-')),base=`${entry[1]}/${context.ownerId}/video_highlights/${context.matchId}/derived/${clipId}`,uploaded=[];
 try{
  const [metadata]=await bucket.file(data.storagePath).getMetadata();if(Number(metadata.size)>60*1024*1024)throw Error('Clip exceeds processing size limit.');
  const input=join(directory,'source'),output=join(directory,'stream.mp4'),poster=join(directory,'poster.jpg'),ffmpeg=require('ffmpeg-static');
  await bucket.file(data.storagePath).download({destination:input});
  await run(ffmpeg,['-hide_banner','-loglevel','error','-nostdin','-i',input,'-map','0:v:0','-map','0:a?','-vf','scale=min(1280\\,iw):min(720\\,ih):force_original_aspect_ratio=decrease:force_divisible_by=2','-c:v','libx264','-preset','veryfast','-crf','26','-pix_fmt','yuv420p','-c:a','aac','-b:a','96k','-movflags','+faststart','-threads','2','-y',output],{timeout:240000,maxBuffer:1024*1024});
  await run(ffmpeg,['-hide_banner','-loglevel','error','-nostdin','-i',output,'-frames:v','1','-vf','scale=480:-2','-q:v','3','-y',poster],{timeout:30000,maxBuffer:1024*1024});
  const urls={};
  for(const [local,name,type]of [[output,'stream.mp4','video/mp4'],[poster,'poster.jpg','image/jpeg']]){
   const path=`${base}/${name}`,token=randomUUID();await bucket.upload(local,{destination:path,metadata:{contentType:type,cacheControl:'public,max-age=31536000,immutable',metadata:{firebaseStorageDownloadTokens:token}}});uploaded.push(path);urls[name]=`https://firebasestorage.googleapis.com/v0/b/${bucket.name}/o/${encodeURIComponent(path)}?alt=media&token=${token}`;
  }
  const size=(await stat(output)).size;
  await db.runTransaction(async tx=>{const [current,deleted,archive]=await Promise.all([tx.get(ref),tx.get(match.collection('deletions').doc(clipId)),tx.get(match.collection('archived').doc(clipId))]);if(!current.exists||deleted.exists||current.data().storagePath!==data.storagePath)throw Error('Video removed or replaced during processing.');const patch={playbackUrl:urls['stream.mp4'],compressedUrl:urls['stream.mp4'],thumbnailUrl:urls['poster.jpg'],playbackStoragePath:`${base}/stream.mp4`,posterStoragePath:`${base}/poster.jpg`,playbackBytes:size,mediaOptimizedAt:FieldValue.serverTimestamp()};tx.update(ref,patch);if(archive.exists)tx.update(archive.ref,patch);tx.set(job,{claim,leaseUntilMs:0,status:'ready'});});
 }catch(error){for(const path of uploaded)await bucket.file(path).delete({ignoreNotFound:true});await job.set({claim,leaseUntilMs:Date.now()+3600000,status:'retry',error:String(error.message).slice(0,200)});throw error;}
 finally{await rm(directory,{recursive:true,force:true});}
}
for(const root of ['clubs','leagueVenues'])exports[root==='clubs'?'optimizeClubHighlight':'optimizeFieldHighlight']=onDocumentWritten({document:`${root}/{ownerId}/video_highlights/{matchId}/raw/{clipId}`,region:'us-central1',memory:'2GiB',cpu:2,concurrency:1,maxInstances:2,timeoutSeconds:360,retry:true},event=>event.data?.after?.exists?optimize(event.data.after.ref):undefined);
exports.backfillHighlightMedia=onSchedule({region:'us-central1',schedule:'every 30 minutes',memory:'2GiB',cpu:2,timeoutSeconds:540,maxInstances:1},async()=>{
 const db=getFirestore(),cursorRef=db.doc('systemJobs/highlightMedia'),cursor=(await cursorRef.get()).data()?.cursor;let query=db.collectionGroup('raw').orderBy(FieldPath.documentId()).limit(40);if(cursor)query=query.startAfter(db.doc(cursor));const snapshot=await query.get();
 let last=null;const deadline=Date.now()+200000;
 for(const doc of snapshot.docs){if(Date.now()>deadline)break;try{await optimize(doc.ref);}catch(e){console.error('Highlight media backfill',doc.ref.path,e.message);}last=doc.ref.path;}
 await cursorRef.set({cursor:last&&(snapshot.size===40||last!==snapshot.docs.at(-1)?.ref.path)?last:null});
});
exports.optimize=optimize;
