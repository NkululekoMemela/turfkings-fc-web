import useClubRibbonEdges from './useClubRibbonEdges.js';
import React,{createContext,useContext,useLayoutEffect,useRef} from 'react';
import FieldPageFrame from './FieldPageFrame.jsx';
import './ClubPageRibbon.css';
const Context=createContext({club:{name:'Your Club'},mode:'Friendly',onHome:null});
export function ClubRibbonProvider({club,mode,onHome,children}){return <Context.Provider value={{club,mode,onHome}}>{children}</Context.Provider>;}
export default function ClubPageRibbon({showLogo = false, title,onHome,meta}){
 const context=useContext(Context),ref=useClubRibbonEdges();
 const club=context.club||{};
 useLayoutEffect(() => {
   const ribbon = ref.current, parent = ribbon?.parentElement;
   if (!ribbon || !parent) return;

   const measure = () => {
     const bounds = ribbon.getBoundingClientRect();
     parent.style.setProperty('--club-preview-top', `${Math.max(0, bounds.bottom) + 18}px`);
     parent.style.setProperty('--club-preview-width', `${bounds.width}px`);
     parent.style.setProperty('--club-preview-left', `${bounds.left}px`);
   };

   measure();
   const observer = typeof ResizeObserver === 'function'
     ? new ResizeObserver(measure) : null;
   observer?.observe(ribbon);
   window.addEventListener('resize', measure);
   window.addEventListener('scroll', measure, true);

   return () => {
     observer?.disconnect();
     window.removeEventListener('resize', measure);
     window.removeEventListener('scroll', measure, true);
     for (const name of [
       '--club-preview-top', '--club-preview-width', '--club-preview-left'
     ]) parent.style.removeProperty(name);
   };
 }, [ref]);

 return <><div ref={ref} className="club-page-ribbon"><FieldPageFrame showLogo={showLogo} venue={{...club,name:club.name||'Your Club',logoUrl:club.logoUrl||club.logo||club.branding?.logoUrl}} page="club" homeLabel="Club home" titleOverride={title} modeLabel={context.mode||'Friendly'} onHome={onHome||context.onHome}/></div>{meta&&<div className="club-ribbon-context">{meta}</div>}</>;
}
