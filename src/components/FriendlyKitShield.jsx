import React, {useId} from 'react';

export default function FriendlyKitShield({tone = 'dark'}) {
  const id = useId().replace(/:/g, '');
  const light = tone === 'light';
  return <svg viewBox="0 0 64 72" aria-hidden="true" focusable="false">
    <defs>
      <linearGradient id={`${id}-base`} x1="0" y1="0" x2="1" y2="1"><stop stopColor={light ? '#fff' : '#35465d'}/><stop offset="1" stopColor={light ? '#cbd5e1' : '#080d16'}/></linearGradient>
      <pattern id={`${id}-weave`} width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(35)"><rect width="5" height="12" fill={light ? '#fff' : '#7591ad'} opacity={light ? '.65' : '.22'}/></pattern>
      <clipPath id={`${id}-clip`}><path d="M32 3 58 12v22c0 16-13 28-26 35C19 62 6 50 6 34V12L32 3Z"/></clipPath>
    </defs>
    <g clipPath={`url(#${id}-clip)`}><rect width="64" height="72" fill={`url(#${id}-base)`}/><rect width="64" height="72" fill={`url(#${id}-weave)`}/></g>
    <path d="M32 3 58 12v22c0 16-13 28-26 35C19 62 6 50 6 34V12L32 3Z" fill="none" stroke={light ? '#f8fafc' : '#a5b8ce'} strokeWidth="2"/>
  </svg>;
}
