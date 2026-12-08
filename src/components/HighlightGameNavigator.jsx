import React,{useEffect,useId,useRef,useState} from "react";
import {createPortal} from "react-dom";
import {highlightFixtureId} from "../core/highlightFixtures.mjs";
import "./HighlightGameNavigator.css";

export default function HighlightGameNavigator({
  fixtures=[],clips=[],value,onChange,unassigned,searchable=true
}){
  const [open,setOpen]=useState(false);
  const [query,setQuery]=useState("");
  const trigger=useRef(null),search=useRef(null),dialog=useRef(null);
  const titleId=useId();
  const counts=new Map();
  for(const clip of clips){
    const id=String(highlightFixtureId(clip,unassigned));
    counts.set(id,(counts.get(id)||0)+1);
  }
  const games=fixtures.filter(game=>game.matchId);
  const index=games.findIndex(game=>String(game.matchId)===String(value));
  const current=games[index];
  const dateLabel=value=>{
    if(!value)return "";
    const date=typeof value?.toDate==="function"?value.toDate():new Date(value);
    return Number.isFinite(+date)?date.toLocaleDateString("en-ZA",{
      day:"numeric",month:"short",year:"numeric",timeZone:"Africa/Johannesburg"
    }):String(value);
  };
  const count=game=>Number.isFinite(game.clipCount)?game.clipCount:counts.get(String(game.matchId))||0;
  const visible=games.filter(game=>
    (dateLabel(game.date)+" "+(game.label||"")).toLowerCase()
      .includes(query.trim().toLowerCase()));
  const choose=game=>{
    onChange(String(game.matchId));
    setOpen(false);
  };

  useEffect(()=>{
    if(!open)return;
    const previous=document.activeElement;
    const overflow=document.body.style.overflow;
    document.body.style.overflow="hidden";
    if(searchable)search.current?.focus();
    else dialog.current?.querySelector('button[aria-pressed="true"],button')?.focus();
    const key=event=>{
      if(event.key==="Escape"){event.preventDefault();setOpen(false);}
      if(event.key==="Tab"){
        const nodes=[...dialog.current.querySelectorAll(
          'button:not(:disabled),input,[tabindex="0"]'
        )];
        const first=nodes[0],last=nodes[nodes.length-1];
        if(event.shiftKey&&document.activeElement===first){
          event.preventDefault();last?.focus();
        }else if(!event.shiftKey&&document.activeElement===last){
          event.preventDefault();first?.focus();
        }
      }
    };
    document.addEventListener("keydown",key);
    return()=>{
      document.body.style.overflow=overflow;
      document.removeEventListener("keydown",key);
      if(previous?.isConnected)previous.focus();
    };
  },[open,searchable]);

  return <section className="fanm-game-navigator" aria-label="Browse highlights by game">
    <div className="fanm-game-navigator-heading">
      <strong>{current?"Game "+(index+1)+" of "+games.length:"Match highlights"}</strong>
      <span>{current?count(current)+" clips":games.length+" games"}</span>
    </div>
    <button ref={trigger} type="button" className="fanm-game-picker-trigger"
      disabled={!games.length} aria-haspopup="dialog" aria-expanded={open}
      onClick={()=>{setQuery("");setOpen(true);}}>
      <span><small>{current?dateLabel(current.date):"Browse by game"}</small>
        <strong>{current?.label||"Choose a game to watch"}</strong></span>
      <span aria-hidden="true">⌄</span>
    </button>
    <div className="fanm-game-picker-arrows">
      <button type="button" disabled={index<=0}
        onClick={()=>{if(index>0)choose(games[index-1]);}}>‹ Previous game</button>
      <button type="button" disabled={!games.length||index>=games.length-1}
        onClick={()=>{if(index<games.length-1)choose(games[index+1]);}}>Next game ›</button>
    </div>
    {!games.length&&<p>No games match these filters.</p>}
    {open&&createPortal(
      <div className="fanm-game-sheet-backdrop"
        onClick={event=>{if(event.target===event.currentTarget)setOpen(false);}}>
        <section ref={dialog} className="fanm-game-sheet" role="dialog"
          aria-modal="true" aria-labelledby={titleId}>
          <header>
            <div><small>THE HIGHLIGHTS ROOM</small>
              <h2 id={titleId}>Choose your game</h2>
              <p>{games.length} games · Browse the moments</p></div>
            <button type="button" aria-label="Close game picker"
              onClick={()=>setOpen(false)}>×</button>
          </header>
          {searchable&&<label className="fanm-game-sheet-search">
            <span>Search games</span>
            <input ref={search} value={query} type="search"
              placeholder="Team name or date"
              onChange={event=>setQuery(event.target.value)}/>
          </label>}
          <div className="fanm-game-sheet-list">
            {visible.map(game=>{
              const selected=String(game.matchId)===String(value);
              return <button key={game.matchId} type="button"
                className={selected?"is-selected":""}
                aria-pressed={selected} onClick={()=>choose(game)}>
                {(game.teamALogoUrl || game.teamBLogoUrl)&&<span className="fanm-game-sheet-crests" aria-hidden="true">
                  {game.teamALogoUrl&&<img src={game.teamALogoUrl} alt="" loading="lazy" onError={event=>{event.currentTarget.hidden=true;}}/>}
                  {game.teamBLogoUrl&&<img src={game.teamBLogoUrl} alt="" loading="lazy" onError={event=>{event.currentTarget.hidden=true;}}/>}
                </span>}
                <span className="fanm-game-sheet-copy">
                  <small>{dateLabel(game.date)||"Match highlights"}</small>
                  <strong>{game.label||"Match highlights"}</strong>
                  <span>{count(game)} {count(game)===1?"clip":"clips"}</span>
                </span>
                <span className="fanm-game-sheet-check" aria-hidden="true">
                  {selected?"✓":"›"}
                </span>
              </button>;
            })}
            {!visible.length&&<p>No matching games. Try another team or date.</p>}
          </div>
        </section>
      </div>,document.body)}
  </section>;
}
