import React, {useCallback, useEffect, useState} from "react";
import FieldMatchReport from "../components/FieldMatchReport.jsx";
import FieldResultsStrip from "../components/FieldResultsStrip.jsx";
import FieldScheduleFixtures from "../components/FieldScheduleFixtures.jsx";

export default function VenueFixturesPage({
  venue, season, teams = [], myClubId = "", onBack, onShareReport, onStandings, onHighlights,
}) {
  const [selectedResult, setSelectedResult] = useState(null);
  const closeReport = useCallback(() => setSelectedResult(null), []);
  useEffect(() => setSelectedResult(null), [season?.id]);
  return (
    <div className="page field-fixtures-page"
      style={{width: "100%", minWidth: 0}}>

      <FieldResultsStrip season={season} teams={teams} onStandings={onStandings} onHighlights={onHighlights} venueId={venue?.id} onShareReport={onShareReport} />

      <section className="card" style={{minWidth: 0}}>
        {season ? (
          <FieldScheduleFixtures
            season={season}
            teams={teams}
            myClubId={myClubId}
            venueName={venue?.name || ""}
            onOpenResult={setSelectedResult}
          />
        ) : <p className="muted">No active season yet.</p>}
      </section>
      {selectedResult && <FieldMatchReport season={season} resultId={selectedResult}
        teams={teams} venueId={venue?.id} onShareReport={onShareReport}
        onStandings={onStandings} onHighlights={onHighlights} onClose={closeReport}/>}
    </div>
  );
}
