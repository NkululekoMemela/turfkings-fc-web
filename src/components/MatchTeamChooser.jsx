import ReadyCrest from "./ReadyCrest.jsx";
import { FANM_NATIONAL_TEAMS, FANM_PRO_CLUBS } from "../data/fanm/fanmTeamLibrary.js";
import React from "react";
import FriendlyKitShield from "./FriendlyKitShield.jsx";
import "./MatchTeamChooser.css";

function TeamBadge({ team, ringColour, fallbackTone }) {
  const name = String(team?.name || team?.label || "Team");
  const normalize = value => String(value || "").trim().toLowerCase();
  const library = [...FANM_NATIONAL_TEAMS, ...FANM_PRO_CLUBS];
  const identity = library.find(item =>
    normalize(item.name) === normalize(team?.label) ||
    normalize(item.name) === normalize(team?.name)
  );
  const logo = [
    team?.transparentLogoUrl, team?.logoUrl, team?.branding?.logoUrl,
    team?.fantasyLogo32, team?.logo32, team?.image, team?.logo,
    identity?.fantasyLogo32, identity?.logo32,
  ].find(value => typeof value === "string" && value.trim());
  const flag = team?.flag || identity?.flag;
  const kitName = normalize(team?.id || team?.label || team?.name);
  const kitTone = !logo && !flag && fallbackTone &&
    (!team || kitName === "dark" || kitName === "light")
    ? (kitName === "dark" || kitName === "light" ? kitName : fallbackTone) : "";
  const initials = name.split(/\s+/).filter(Boolean)
    .slice(0, 2).map(word => word[0]).join("").toUpperCase();
  return (
    <span className="match-team-chooser__badge" style={ringColour ? {"--fixture-kit-ring": ringColour} : undefined} aria-hidden="true">
      {kitTone ? <FriendlyKitShield tone={kitTone}/> : logo
        ? <ReadyCrest src={logo} fallback={initials||'FC'}/>
        : flag
        ? <span className="match-team-chooser__flag">{flag}</span>
        : <svg viewBox="0 0 64 72" fill="none">
            <path d="M32 3 58 12v22c0 16-13 28-26 35C19 62 6 50 6 34V12L32 3Z"
              fill="currentColor" fillOpacity=".13"
              stroke="currentColor" strokeWidth="2" />
            <text x="32" y="42" textAnchor="middle" fill="currentColor"
              fontSize="18" fontWeight="800">{initials || "FC"}</text>
          </svg>}
    </span>
  );
}

export default function MatchTeamChooser({
  label, value, teams = [], renderLabel, onChange, disabled, side, roundCrest = false,
  compactFixture = false, hideReadOnlyHint = false, dayPairingRole, ringColour, fallbackName, fallbackTone,
}) {
  const selected = teams.find(team => String(team.id) === String(value));
  const nameOf = team => renderLabel
    ? renderLabel(team)
    : team.label || team.name || "Team";
  const identity = (
    <>
      <TeamBadge team={selected} ringColour={ringColour} fallbackTone={fallbackTone} />
      <span className="match-team-chooser__identity">
        {!compactFixture && <small>{label}</small>}
        <strong>{selected ? nameOf(selected) : fallbackName || "Choose team"}</strong>
        {!compactFixture && (dayPairingRole === undefined ? !(disabled && hideReadOnlyHint) : dayPairingRole) && <span>{dayPairingRole || disabled ? "Match pairing" : "Tap to choose"}</span>}
      </span>
      {!disabled && <span className="match-team-chooser__arrow" aria-hidden="true">⌄</span>}
    </>
  );
  return (
    <div className={`match-team-chooser match-team-chooser--${side}${roundCrest ? " match-team-chooser--round" : ""}${compactFixture ? " match-team-chooser--compact-fixture" : ""}`}>
      {disabled ? (
        <div className="match-team-chooser__card">{identity}</div>
      ) : (
        <details className="match-team-chooser__details">
          <summary className="match-team-chooser__card">{identity}</summary>
          <div className="match-team-chooser__options"
            role="group" aria-label={`Choose ${label.toLowerCase()}`}>
            <p>Select your team</p>
            {teams.map(team => (
              <button key={team.id} type="button" className="match-team-chooser__option"
                aria-pressed={String(team.id) === String(value)}
                onClick={event => {
                  const details = event.currentTarget.closest("details");
                  onChange?.({ target: { value: String(team.id) } });
                  if (details) {
                    details.open = false;
                    details.querySelector("summary")?.focus();
                  }
                }}>
                <TeamBadge team={team} />
                <strong>{nameOf(team)}</strong>
                <span aria-hidden="true">
                  {String(team.id) === String(value) ? "✓" : "›"}
                </span>
              </button>
            ))}
            {!teams.length && <p>No teams available yet.</p>}
          </div>
        </details>
      )}
    </div>
  );
}
