import React,{useState} from "react";
export default function HubClubLogo({src,name,initials,hideInitials=false}){
 const [result,setResult]=useState({src:'',status:'loading'});
 const status=result.src===src?result.status:'loading';
 return <>
  {(!src||status!=='ready')&&<span className="hub-logo-fallback" aria-label={`${name} logo placeholder`}>{hideInitials?'⚽':initials}</span>}
  {src&&<img key={src} className="hub-logo-image" src={src} alt={`${name} logo`} width="108" height="108" loading="eager" fetchPriority="high" decoding="async" style={{opacity:status==='failed'?0:1,transition:'none'}} onLoad={()=>setResult({src,status:'ready'})} onError={()=>setResult({src,status:'failed'})}/>}
 </>;
}
