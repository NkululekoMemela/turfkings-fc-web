import React from 'react';
export default function ClubMatchDaySummary({rows=[],day=''}){
 return <section className="club-day-summary" aria-label="Match-day score summary">
  {day&&<p>{new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'Africa/Johannesburg'}).format(new Date(day+'T12:00:00+02:00'))}</p>}
  <strong>{rows.length} {rows.length===1?'match':'matches'} played</strong>
  {rows.map((r,i)=><div key={`${r.matchNo}:${i}`} className="club-day-summary__score"><span>{r.teamA}</span><b>{r.goalsA} – {r.goalsB}</b><span>{r.teamB}</span></div>)}
  {!rows.length&&<p>No completed games to close.</p>}
 </section>;
}
