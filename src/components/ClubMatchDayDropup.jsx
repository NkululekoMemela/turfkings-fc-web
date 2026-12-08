import React, {useEffect,useRef} from 'react';
import './ClubMatchDayDropup.css';

// Local disclosure only: no portal, backdrop or page scroll lock.
export default function ClubMatchDayDropup({value,options,onChange}) {
  const root=useRef(null);
  useEffect(()=>{
    const outside=event=>{
      if(root.current&&!root.current.contains(event.target))root.current.open=false;
    };
    const escape=event=>{
      if(event.key==='Escape'&&root.current?.open){
        root.current.open=false;
        root.current.querySelector('summary')?.focus();
      }
    };
    document.addEventListener('pointerdown',outside);
    document.addEventListener('keydown',escape);
    return()=>{
      document.removeEventListener('pointerdown',outside);
      document.removeEventListener('keydown',escape);
    };
  },[]);
  const selected=options.find(option=>option.value===value);
  return <details className="club-matchday-dropup" ref={root}>
    <summary aria-label="Filter mini-league by match day">
      <span>{selected?.label||'Full season'}</span><span aria-hidden="true">⌃</span>
    </summary>
    <div className="club-matchday-dropup__dates" role="group" aria-label="Match days">
      {options.map(option=><button key={option.value} type="button"
        aria-pressed={option.value===value}
        onClick={()=>{
          onChange(option.value);
          if(root.current){root.current.open=false;root.current.querySelector('summary')?.focus();}
        }}>
        <span>{option.label}</span><span aria-hidden="true">{option.value===value?'✓':''}</span>
      </button>)}
    </div>
  </details>;
}
