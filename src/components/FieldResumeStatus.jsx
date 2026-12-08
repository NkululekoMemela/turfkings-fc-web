import React, {useEffect,useState} from 'react';
export default function FieldResumeStatus({error='',onRetry,onReturn}) {
  const [visible,setVisible]=useState(false);
  useEffect(()=>{const timer=setTimeout(()=>setVisible(true),450);return()=>clearTimeout(timer);},[]);
  if(!visible&&!error)return null;
  return <div role={error?'alert':'status'} style={{padding:'20px 16px',color:'#cbd5e1',fontSize:14}}>
    {error||'Opening Field…'}
    {error&&<div style={{display:'flex',gap:10,marginTop:12}}>
      <button type="button" className="secondary-btn" onClick={onRetry}>Retry</button>
      <button type="button" className="secondary-btn" onClick={onReturn}>Back</button>
    </div>}
  </div>;
}
