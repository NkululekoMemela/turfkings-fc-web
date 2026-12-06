import React,{useEffect,useRef,useState} from "react";
import FieldTravelSplash from "./FieldTravelSplash.jsx";
import "./FieldCurtainReveal.css";
export default function FieldCurtainReveal({ready,destination,destinationKind="field",onComplete}){
 const [phase,setPhase]=useState("waiting"),started=useRef(Date.now()),complete=useRef(onComplete);
 complete.current=onComplete;
 useEffect(()=>{if(!ready||phase!=="waiting")return;
  const timer=setTimeout(()=>setPhase("opening"),Math.max(0,2050-(Date.now()-started.current)));
  return()=>clearTimeout(timer);
 },[ready,phase]);
 useEffect(()=>{if(phase!=="opening")return;
  const reduced=window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const timer=setTimeout(()=>{setPhase("done");complete.current?.();},destinationKind==="club"||reduced?80:4550);
  return()=>clearTimeout(timer);
 },[phase,destinationKind]);
 if(phase==="done")return null;
 if(destinationKind==="club")return <div className="field-return-splash"><FieldTravelSplash destination={destination} destinationKind="club"/></div>;
 return <div className={`field-curtain field-curtain--${phase}`} role="status" aria-label="Opening your Field">
  {["left","right"].map(side=><div key={side} className={`field-curtain__panel field-curtain__panel--${side}`} aria-hidden="true" inert="">
   <div className="field-curtain__canvas"><FieldTravelSplash destination={destination}/></div>
   <div className="field-curtain__folds"/>
  </div>)}
 </div>;
}
