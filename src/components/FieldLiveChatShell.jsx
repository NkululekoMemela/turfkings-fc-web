import React, {useEffect, useRef, useState} from "react";
import {createPortal} from "react-dom";
import FieldChatBoundary from "./FieldChatBoundary.jsx";
import VenueFieldChatPage from "../pages/VenueFieldChatPage.jsx";

// Keep the live match mounted while viewers read or post in the existing Field chat.
export default function FieldLiveChatShell({children, ...chatProps}) {
  const [open, setOpen] = useState(false);
  const button = useRef(null);
  const dialog = useRef(null);
  const close = () => {setOpen(false); button.current?.focus();};
  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const focusable = () => [...dialog.current.querySelectorAll('button:not(:disabled),a[href],input:not(:disabled),textarea:not(:disabled),[tabindex="0"]')].filter(node => node.getClientRects().length);
    (focusable()[0] || dialog.current).focus();
    const key = event => {
      if (event.key === "Escape") {event.preventDefault(); close();}
      if (event.key === "Tab") {
        const items = focusable(), first = items[0], last = items.at(-1);
        if (!first) {event.preventDefault(); dialog.current.focus();}
        else if (event.shiftKey && (document.activeElement === first || document.activeElement === dialog.current)) {event.preventDefault(); last.focus();}
        else if (!event.shiftKey && document.activeElement === last) {event.preventDefault(); first.focus();}
      }
    };
    document.addEventListener("keydown", key);
    return () => {document.removeEventListener("keydown", key); document.body.style.overflow = previousOverflow;};
  }, [open]);
  return <div style={{width:"100%", minWidth:0}}>
    <div style={{display:"flex", justifyContent:"flex-end", padding:"8px 12px"}}>
      <button ref={button} type="button" className="secondary-btn"
        aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(true)}>
        💬 Field chat
      </button>
    </div>
    {children}
    {open && createPortal(<div ref={dialog} tabIndex={-1} role="dialog" aria-modal="true" aria-label="Field chat">
      <FieldChatBoundary onBack={close}>
        <VenueFieldChatPage {...chatProps} onBack={close}/>
      </FieldChatBoundary>
    </div>, document.body)}
  </div>;
}
