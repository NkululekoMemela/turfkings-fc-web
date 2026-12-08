import React from "react";
import useClubShopRelease from "../hooks/useClubShopRelease.js";
import {getBookingTerms,BOOKING_SUPPORT,BOOKING_TERMS_PATH} from "./bookingTerms.js";

export default function BookingTermsDetails(){
 const terms=getBookingTerms(useClubShopRelease());
 const keyHeadings=["Delivery and fulfilment","If you cancel a match booking","If a match is cancelled or moved","Refunds, returns and help","Club Shop release and existing orders"];
 return <section aria-label="Booking, refund, cancellation and delivery policies" style={{fontSize:".8rem",lineHeight:1.6,margin:"16px 0",padding:"14px",border:"1px solid #7aaab440",borderRadius:12,background:"#102133"}}>
  <strong>Booking, cancellation, refunds and delivery</strong>
  <p>Football takes place at the confirmed venue, date and time. Eligible paid Club cancellations at least 48 hours before kickoff normally receive a Golden Ticket. Cancellation does not automatically initiate a cash refund. Credits do not replace any refund you are entitled to by law.</p>
  <p>Contact your Club captain/admin first to request a refund if you do not want a ticket. If unresolved, escalate to 5 Asides Near Me at <a href={`mailto:${BOOKING_SUPPORT}`}>{BOOKING_SUPPORT}</a>.</p>
  <details><summary style={{cursor:"pointer",fontWeight:700}}>Read refund, cancellation and delivery policies</summary>
   {terms.filter(([title])=>keyHeadings.includes(title)).map(([title,body])=><p key={title}><strong>{title}:</strong> {body}</p>)}
  </details>
  <p><a href={BOOKING_TERMS_PATH} target="_blank" rel="noopener noreferrer">Full Terms and Conditions</a></p>
 </section>;
}
