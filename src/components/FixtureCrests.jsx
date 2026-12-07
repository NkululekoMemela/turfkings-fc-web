import ReadyCrest from "./ReadyCrest.jsx";
import React from "react";

export default function FixtureCrests({teams}) {
  return <span className="field-tile-crests" aria-hidden="true">
    {teams.map(({id, badge, abbreviation, colour}, index) => <React.Fragment key={id || index}>
      {index > 0 && <small>vs</small>}
      <span className="field-tile-crest" style={colour ? {borderColor: colour} : undefined}>
        {badge ? <ReadyCrest src={badge} fallback={abbreviation||'FC'}/> : abbreviation}
      </span>
    </React.Fragment>)}
  </span>;
}
