import React,{useEffect,useState} from 'react';
import './FieldResumeStatus.css';
const star='0,-13 3.8,-4.6 12.4,-4 6,2.8 7.6,11 -0,6.5 -7.6,11 -6,2.8 -12.4,-4 -3.8,-4.6';
export default function FieldResumeStatus({error='',onRetry,onReturn}){
 const [visible,setVisible]=useState(false),[slow,setSlow]=useState(false);
 useEffect(()=>{const reveal=setTimeout(()=>setVisible(true),180),wait=setTimeout(()=>setSlow(true),8000);return()=>{clearTimeout(reveal);clearTimeout(wait);};},[]);
 if(!visible&&!error)return null;
 return <section className={`field-resume-status${error?' field-resume-status--error':''}`} role={error?'alert':'status'} aria-live="polite">
  <div className="field-resume-starfield" aria-hidden="true"><i/><i/><i/><i/><i/></div>
  <div className="field-resume-orbit" aria-hidden="true">
   <svg className="field-resume-ball" viewBox="0 0 160 160"><defs><radialGradient id="field-resume-glow"><stop stopColor="#f1f9ff" stopOpacity=".18"/><stop offset="1" stopColor="#d8edff" stopOpacity=".02"/></radialGradient></defs>
    <circle cx="80" cy="80" r="66" fill="url(#field-resume-glow)" stroke="currentColor" strokeOpacity=".35"/>
    <ellipse cx="80" cy="80" rx="32" ry="66" fill="none" stroke="currentColor" strokeOpacity=".18"/><ellipse cx="80" cy="80" rx="66" ry="28" fill="none" stroke="currentColor" strokeOpacity=".18"/>
    {[[80,32,0],[40,58,-25],[120,58,25],[80,87,0],[49,119,-20],[111,119,20]].map(([x,y,turn])=><polygon key={`${x}-${y}`} points={star} transform={`translate(${x} ${y}) rotate(${turn})`} fill="currentColor"/>)}</svg>
  </div>
  <h2>{error?'Could not open this Field':'Opening your Field'}</h2>
  <p>{error||(slow?'Still connecting. We will open your Field as soon as it is ready.':'Getting your football ready…')}</p>
  {!error&&<div className="field-resume-light" aria-hidden="true"><span/></div>}
  {error&&<div className="field-resume-actions"><button type="button" className="secondary-btn" onClick={onRetry}>Retry</button><button type="button" className="secondary-btn" onClick={onReturn}>Back</button></div>}
 </section>;
}
