import React, {useId, useLayoutEffect, useRef, useState} from 'react';
import './RibbonLayoutPolish.css';

export default function RibbonArtwork({modeLabel, dotColor = '#facc15'}) {
  const id = useId().replace(/:/g, '');
  const desktop = useRef(null);
  const [width, setWidth] = useState(1200);
  useLayoutEffect(() => {
    const svg = desktop.current;
    if (!svg) return;
    const measure = () => {
      const actual = Math.round(svg.getBoundingClientRect().width);
      if (actual > 0) setWidth(actual);
    };
    measure();
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(measure) : null;
    observer?.observe(svg);
    window.addEventListener('resize', measure);
    return () => { observer?.disconnect(); window.removeEventListener('resize', measure); };
  }, []);
  const mobilePath = 'M0 0 H390 V86 H190 C171 86 164 119 144 119 H55 C43 119 38 86 28 86 H0 Z';
  const desktopPath = `M0 0 H${width} V86 H240 C216 86 207 119 182 119 H69 C54 119 48 86 35 86 H0 Z`;
  return <>
    <svg className="tk-ribbon-wave-svg tk-ribbon-wave-svg--mobile" viewBox="0 0 390 122" preserveAspectRatio="none" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={`${id}-wave`} x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stopColor="#1d4ed8"/><stop offset="42%" stopColor="#071329"/><stop offset="100%" stopColor="#22c55e"/></linearGradient>
        <radialGradient id={`${id}-glow`} cx="22%" cy="86%" r="56%"><stop offset="0%" stopColor="rgba(34,211,238,.34)"/><stop offset="58%" stopColor="rgba(34,211,238,.08)"/><stop offset="100%" stopColor="rgba(34,211,238,0)"/></radialGradient>
      </defs>
      <path d={mobilePath} fill={`url(#${id}-wave)`}/><path d={mobilePath} fill={`url(#${id}-glow)`} opacity=".9"/>
      <path d="M28 86 C38 86 43 119 55 119 H144 C164 119 171 86 190 86" fill="none" stroke="rgba(34,211,238,.35)" strokeWidth="1.2"/>
    </svg>
    <svg ref={desktop} className="tk-ribbon-desktop-lip" viewBox={`0 0 ${width} 122`} preserveAspectRatio="none" aria-hidden="true" focusable="false">
      <defs><linearGradient id={`${id}-desktop`} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2={width} y2="0"><stop offset="0%" stopColor="#1d4ed8"/><stop offset="42%" stopColor="#071329"/><stop offset="100%" stopColor="#22c55e"/></linearGradient></defs>
      <path d={desktopPath} fill={`url(#${id}-desktop)`}/>
      <path d="M35 86 C48 86 54 119 69 119 H182 C207 119 216 86 240 86" fill="none" stroke="rgba(34,211,238,.38)" strokeWidth="1.2" vectorEffect="non-scaling-stroke"/>
    </svg>
    <div className="tk-ribbon-mode-label" aria-label={modeLabel}><span className="tk-ribbon-mode-label-dot" style={{color: dotColor}} aria-hidden="true"/><span>{modeLabel}</span></div>
  </>;
}
