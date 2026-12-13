import React, {useEffect, useRef, useState} from 'react';
import './FieldChatLauncher.css';

const storageKey = 'fanm_field_chat_launcher_bottom';
const clamp = value => Math.min(Math.max(Number(value) || 96, 96), Math.max(96, window.innerHeight - 144));

export default function FieldChatLauncher({onOpen, buttonRef}) {
  const [bottom, setBottom] = useState(() => {
    try { return clamp(localStorage.getItem(storageKey)); } catch { return 96; }
  });
  const [idle, setIdle] = useState(false);
  const [dragging, setDragging] = useState(false);
  const drag = useRef(null), timer = useRef(null);
  const wake = () => {
    setIdle(false);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => { if (!drag.current) setIdle(true); }, 10000);
  };
  useEffect(() => {
    const events = ['pointerdown', 'pointermove', 'keydown', 'scroll'];
    const fit = () => setBottom(value => clamp(value));
    wake();
    events.forEach(name => window.addEventListener(name, wake, {passive: true}));
    window.addEventListener('resize', fit);
    return () => {
      clearTimeout(timer.current);
      events.forEach(name => window.removeEventListener(name, wake));
      window.removeEventListener('resize', fit);
    };
  }, []);
  const finish = (event, cancelled = false) => {
    const start = drag.current;
    if (!start || start.id !== event.pointerId) return;
    const position = clamp(start.bottom + start.y - event.clientY);
    if (start.moved && !cancelled) {
      setBottom(position);
      try { localStorage.setItem(storageKey, String(position)); } catch { /* optional */ }
    } else if (cancelled) setBottom(start.bottom);
    drag.current = null;
    setDragging(false);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
    wake();
    if (!start.moved && !cancelled) onOpen();
  };
  return <button ref={buttonRef} type="button"
    className={`field-chat-launcher${idle ? ' is-idle' : ''}${dragging ? ' is-dragging' : ''}`}
    style={{bottom: `calc(${bottom}px + env(safe-area-inset-bottom, 0px))`}}
    aria-label="Open Field chat" title="Field chat · Drag up or down to move"
    onFocus={wake}
    onPointerDown={event => {
      if (!event.isPrimary || event.button !== 0) return;
      wake();
      drag.current = {id: event.pointerId, x: event.clientX, y: event.clientY, bottom, moved: false};
      event.currentTarget.setPointerCapture(event.pointerId);
    }}
    onPointerMove={event => {
      const start = drag.current;
      if (!start || start.id !== event.pointerId) return;
      if (Math.hypot(start.x - event.clientX, start.y - event.clientY) > 12) start.moved = true;
      if (start.moved) { setDragging(true); setBottom(clamp(start.bottom + start.y - event.clientY)); }
    }}
    onPointerUp={event => finish(event)}
    onPointerCancel={event => finish(event, true)}
    onLostPointerCapture={event => { if (drag.current) finish(event, true); }}
    onClick={event => {
      // Pointer taps open on release. Click remains for keyboard and accessibility.
      if (event.detail === 0 && !event.nativeEvent?.pointerType) { wake(); onOpen(); }
    }}>
    <span aria-hidden="true">💬</span>
  </button>;
}
