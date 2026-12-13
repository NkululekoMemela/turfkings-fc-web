import React from "react";
import useClubShopRelease from "../hooks/useClubShopRelease.js";
import { BOOKING_TERMS, getBookingTerms, BOOKING_TERMS_VERSION, BOOKING_SUPPORT } from "./bookingTerms.js";
import { publicLegalGroups, PLATFORM_TERMS_VERSION } from "./policies.js";

export default function PublicTerms() {
  const terms=getBookingTerms(useClubShopRelease());
  return (
    <main style={{ maxWidth: "52rem", margin: "auto", padding: "2rem 1rem", lineHeight: 1.6 }}>
      <a href="/">5 Asides Near Me</a>
      <h1>Terms and Conditions</h1>
      <p>Bookings, cancellation, refunds and delivery · South Africa</p>
      <p>Booking policy: {BOOKING_TERMS_VERSION} · Platform terms: {PLATFORM_TERMS_VERSION}</p>
      {terms.map(([title, detail]) => (
        <section key={title}><h2>{title}</h2><p>{detail}</p></section>
      ))}
      <p><a href={`mailto:${BOOKING_SUPPORT}`}>Contact 5 Asides Near Me support</a></p>
      {publicLegalGroups().map(policy => {
        const Container = policy.open ? "section" : "details";
        return <Container key={policy.title} id={policy.id}>
          {policy.open ? <h2>{policy.title}</h2> : <summary>{policy.title}</summary>}
          {policy.sections.filter(section => !BOOKING_TERMS.includes(section)).map(([title, detail]) => (
            <section key={title}><h3>{title}</h3><p>{detail}</p></section>
          ))}
        </Container>;
      })}
    </main>
  );
}
