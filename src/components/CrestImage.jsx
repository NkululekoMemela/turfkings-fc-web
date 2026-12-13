import React,{useEffect,useState} from 'react';
import {crestSource,warmCrest} from '../core/crestImages.mjs';
// This component is for public Club/Field crests only, never personal images.
export default function CrestImage({src,onLoad,onError,style,...props}){
 const [result,setResult]=useState(()=>({key:src,url:crestSource(src)||src,failed:false}));
 useEffect(()=>{let active=true;warmCrest(src).then(ok=>{if(active)setResult({key:src,url:ok?crestSource(src):'',failed:!ok});});return()=>{active=false;};},[src]);
 const current=result.key===src?result:{url:crestSource(src)||src,failed:false};
 useEffect(()=>{if(current?.failed)onError?.();},[src,current?.failed]);
 if(current?.failed)return <span role="img" aria-label={`${props.alt||'Club or Field logo'} unavailable`} className={props.className} style={{...style,fontSize:10,display:'inline-grid',placeItems:'center'}}>Logo unavailable</span>;
 return <img {...props} src={current?.url||undefined} loading="eager" decoding="async"
  onLoad={onLoad} onError={onError} style={{...style,visibility:current?.url?'visible':'hidden'}}/>;
}
