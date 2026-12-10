import React from 'react';
import PlayerTableIdentity from './PlayerTableIdentity.jsx';
import './SpectatorScorerCard.css';
import {scorerPhoto} from '../core/spectatorPlayerIdentity.mjs';
export default function SpectatorScorerCard({event,team,photos={},clips=[],right=false,formatTime,name}){
 const assist=event.assist,source=scorerPhoto(event.scorer,event,team,photos);
 return <article className={`spectator-scorer-card${right?' is-right':''}`}>
  <div className="spectator-scorer-head"><PlayerTableIdentity name={event.scorer} label={name(event.scorer)} image={source}/><span className="spectator-goal-time">⚽ {formatTime(event.timeSeconds)}</span></div>
  {assist&&<div className="spectator-assist"><span>Assist</span><PlayerTableIdentity name={assist} label={name(assist)} image={scorerPhoto(assist,{},team,photos)}/></div>}
  {clips.map((clip,index)=><div className="spectator-event-clip" key={clip.id||clip.clipId||index}><small>Highlight {index+1}</small><video controls playsInline preload="none" poster={clip.thumbnailUrl||clip.posterUrl||undefined} src={clip.playbackUrl||clip.compressedUrl||clip.playableUrl||clip.mediaUrl||clip.videoUrl||clip.downloadUrl}/></div>)}
 </article>;
}
