import React from "react";
export default function RecordedPlayerShirt({color="#94a3b8",number=null}){
 const rgb=parseInt(color.slice(1),16),light=(((rgb>>16)*299+((rgb>>8)&255)*587+(rgb&255)*114)/1000)>150;
 const ink=light?"#101c30":"#ffffff";
 return <svg className="recorded-player-shirt" viewBox="0 0 64 72" aria-hidden="true" focusable="false">
  <path d="M20 4 9 9 1 24l12 7 5-8v43h28V23l5 8 12-7-8-15-11-5-7 4H27Z" fill="none" stroke="#effff4" strokeWidth="4.5" strokeLinejoin="round"/>
  <path d="M20 4 9 9 1 24l12 7 5-8v43h28V23l5 8 12-7-8-15-11-5-7 4H27Z" fill={color} stroke="#071522" strokeWidth="2.6" strokeLinejoin="round"/>
  <path d="M24 5q8 10 16 0M19 61h26M4 22l10 6m36 0 10-6" fill="none" stroke={ink} strokeOpacity=".4" strokeWidth="2"/>
  <path d="M22 17v39M42 17v39" stroke={ink} strokeOpacity=".08" strokeWidth="3"/>
  <text x="32" y="46" fill={ink} textAnchor="middle" fontFamily="system-ui,sans-serif" fontSize={String(number??"–").length>2?21:27} fontWeight="900">{number??"–"}</text>
 </svg>;
}
