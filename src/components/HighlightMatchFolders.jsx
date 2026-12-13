import React,{useEffect,useState} from 'react';
import './HighlightMatchFolders.css';
import VideoFramePreview from './VideoFramePreview.jsx';
import MatchVotingCountdown from './MatchVotingCountdown.jsx';
import { FANM_NATIONAL_TEAMS, FANM_PRO_CLUBS } from '../data/fanm/fanmTeamLibrary.js';
function FixtureCrest({url,name}) {
 const key=String(name||'').trim().toLowerCase();
 const canonical=FANM_PRO_CLUBS.find(team=>team.name.toLowerCase()===key||team.abbr.toLowerCase()===key);
 const sources=[url,canonical?.logo32].filter(Boolean);
 const [attempt,setAttempt]=useState(0);
 useEffect(()=>setAttempt(0),[url,name]);
 const flag=FANM_NATIONAL_TEAMS.find(team=>team.name.toLowerCase()===key)?.flag;
 const initials=String(name||'Team').trim().split(/\s+/).slice(0,2).map(word=>word[0]).join('').toUpperCase();
 return sources[attempt]?<img src={sources[attempt]} alt="" loading="lazy" onError={()=>setAttempt(value=>value+1)}/>:<span className="highlight-crest-fallback" aria-hidden="true">{flag||initials}</span>;
}
function FixtureScore({fixture}) {
 const names=String(fixture.label||'').split(/\s+vs\s+/i);
 const nameA=fixture.teamAName||names[0]||'Team A',nameB=fixture.teamBName||names.slice(1).join(' vs ')||'Team B';
 const scored=fixture.goalsA!=null&&fixture.goalsB!=null;
 return <span className="highlight-folder-match">
  <strong><FixtureCrest url={fixture.teamALogoUrl} name={nameA}/><span className="highlight-team-name">{nameA}</span></strong>
  {scored?<b>{fixture.goalsA} – {fixture.goalsB}</b>:<span className="highlight-versus">vs</span>}
  <strong><FixtureCrest url={fixture.teamBLogoUrl} name={nameB}/><span className="highlight-team-name">{nameB}</span></strong>
 </span>;
}
export default function HighlightMatchFolders({fixtures=[],value='',onChange,kind='field',ownerId='',voting=true,compact=false,renderMatchMenu=null}){
 if(value){
  const available=fixtures.filter(f=>f.clipCount>0);
  const match=available.find(f=>f.matchId===value);
  return <section className="highlight-match-open">
   <button type="button" className="highlight-match-back" onClick={()=>onChange('')}>‹ Matches</button>
   {match&&<div className="highlight-open-identity"><FixtureScore fixture={match}/></div>}
   {match&&renderMatchMenu&&<div className="highlight-open-menu">{renderMatchMenu(match)}</div>}
  </section>;
 }
 return <section className="highlight-folders" aria-label="Matches with highlights">
  <div className="highlight-folders-heading"><h3>Match highlights</h3>{value&&<button type="button" onClick={()=>onChange('')}>All matches</button>}</div>
  {!fixtures.some(match=>match.clipCount>0)&&<p className="muted small">Match highlights will appear here.</p>}
  <div className="highlight-folders-grid">{fixtures.filter(f=>f.clipCount>0||f.matchId===value).map((f, folderIndex)=>{
   return <article key={f.matchId} className={`highlight-match-folder${compact?' is-compact':''}${value===f.matchId?' is-selected':''}`}>
   <button type="button" className="highlight-folder-open" aria-pressed={value===f.matchId} onClick={()=>onChange(value===f.matchId?'':f.matchId)}>
    <span className="highlight-folder-date">{f.date||'Recorded match'}</span>
    <FixtureScore fixture={f}/>
    {Boolean(f.previews?.length)&&<span className="highlight-folder-previews">{(f.previews||[]).slice(0,compact?1:3).map((clip,index)=><span className="highlight-folder-preview" key={clip.id||index}>{clip.poster?<img src={clip.poster} alt="" loading={folderIndex < 2 ? "eager" : "lazy"} decoding="async"/>:clip.src?<VideoFramePreview src={clip.src} muted tabIndex={-1} aria-hidden="true"/>:<span className="highlight-preview-placeholder" aria-hidden="true">▶</span>}<span>{clip.type==='goal'?'⚽ ':''}{clip.label}</span></span>)}</span>}
    {voting&&ownerId&&<MatchVotingCountdown kind={kind} ownerId={ownerId} matchId={f.matchId}/>}
    <span className="highlight-folder-count">{f.clipCount} {f.clipCount===1?'clip':'clips'} <span>{value===f.matchId?'Viewing this match':'View highlights →'}</span></span>
   </button>
   {renderMatchMenu&&<div className="highlight-folder-menu">{renderMatchMenu(f)}</div>}
   </article>;
  })}</div>
 </section>;
}
