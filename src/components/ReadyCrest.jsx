import React from 'react';
import CrestImage from './CrestImage.jsx';
export default function ReadyCrest({src,label='',fallback='FC',className='',style={}}){
 return <span className={className} role={label?'img':undefined} aria-label={label||undefined}
  aria-hidden={label?undefined:true} style={{display:'inline-grid',placeItems:'center',position:'relative',width:'100%',height:'100%',minWidth:0,overflow:'hidden',verticalAlign:'middle',...style}}>
  {src?<CrestImage src={src} alt="" fetchPriority="high" style={{width:'100%',height:'100%',display:'block',objectFit:'contain'}}/>:<span>{String(fallback).slice(0,3)}</span>}
 </span>;
}
