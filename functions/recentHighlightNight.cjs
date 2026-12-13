const {recentRecordedMatches}=require('./highlightNightPolicy.cjs');
async function recentNight(db,user,body){
 const {kind,ownerId}=body;if(!['club','field'].includes(kind)||!require('./notificationRuntime.cjs').valid(ownerId))throw Error('Invalid football group.');
 await require('./highlightDiscussion.cjs').access(db,user,kind,ownerId);
 const group=db.doc(`${kind==='field'?'leagueVenues':'clubs'}/${ownerId}`);
 let state;
 if(kind==='club'){const saved=(await group.collection('state').doc('main').get()).data();state=saved?.state??saved;}
 else state=(await group.get()).data()?.league?.activeSeason;
 if(!state)return {night:null};
 const active=kind==='club'?(state.seasons||[]).find(s=>s.seasonId===state.activeSeasonId):state;
 if(active?.liveMatchDraft&&!['completed','cancelled','finished'].includes(active.liveMatchDraft.status)&&(active.liveMatchDraft.startedAtISO||active.liveMatchDraft.running||['active','running','live','paused'].includes(active.liveMatchDraft.status)))return {night:null};
 if(kind==='field'&&active?.id){const live=(await group.collection('seasons').doc(active.id).collection('matches').doc('current').get()).data();if(live&&!live.isFinished&&(live.startedAtMs||live.startedAtISO||live.running))return {night:null};}
 for(const candidate of recentRecordedMatches(state,{kind,ownerId}).slice(0,8)){
  const match=group.collection('video_highlights').doc(candidate.matchId),rawClips=await match.collection('raw').where('status','in',['approved','archived']).limit(40).get();
  const archivedClips=await match.collection('archived').where('status','in',['approved','archived']).limit(40).get();
  for(const doc of [...rawClips.docs,...archivedClips.docs]){const clip=doc.data();if(clip.isThrowback||clip.highlightEra==='throwback'||!(clip.playbackUrl||clip.mediaUrl||clip.videoUrl||clip.storagePath))continue;if((await match.collection('deletions').doc(doc.id).get()).exists)continue;return {night:candidate};}
 }
 return {night:null};
}
module.exports={recentNight};
