import FriendlyKitShield from "../components/FriendlyKitShield.jsx";
import {clubFixtureHighlightMatchId,clipBelongsToLiveFixture} from "../core/liveFixtureClips.mjs";
// src/pages/SpectatorPage.jsx

import React, { useEffect, useMemo, useState } from "react";
import {
  FANM_NATIONAL_TEAMS,
  FANM_PRO_CLUBS,
} from "../data/fanm/fanmTeamLibrary.js";
import { db } from "../firebaseConfig.js";
import {
  getMatchDoc,
  getScopedMatchDoc,
} from "../core/clubFirestorePaths";
import { doc, onSnapshot } from "firebase/firestore";
import { subscribeToMatchHighlights } from "../storage/VideoHighlightsRepository.js";

// same helper used in LiveMatchPage (reimplemented here)
function formatSeconds(s) {
  const v = typeof s === "number" && !Number.isNaN(s) ? s : 0;
  const m = Math.floor(v / 60)
    .toString()
    .padStart(2, "0");
  const sec = (v % 60).toString().padStart(2, "0");
  return `${m}:${sec}`;
}

// Compact label for mobile
function getShortName(label) {
  if (!label) return "";
  const map = {
    
    Madrid: "MAD",
    
  };
  if (map[label]) return map[label];

  const cleaned = label.replace(/team/gi, "").trim();
  if (!cleaned) return label;
  return cleaned.slice(0, 3).toUpperCase();
}

function normalizeIdentityLookup(value = "") {
  return String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

const FANM_TEAM_IDENTITY_LOOKUP = [
  ...(Array.isArray(FANM_NATIONAL_TEAMS) ? FANM_NATIONAL_TEAMS : []),
  ...(Array.isArray(FANM_PRO_CLUBS) ? FANM_PRO_CLUBS : []),
];

function resolveSpectatorTeamIdentity(team = {}) {
  const embeddedIdentity =
    team?.teamIdentity || null;

  const embeddedAbbr = String(
    embeddedIdentity?.abbr || ""
  )
    .trim()
    .toUpperCase();

  const canonicalIdentity =
    embeddedAbbr
      ? FANM_TEAM_IDENTITY_LOOKUP.find(
          (identity) =>
            String(identity?.abbr || "")
              .trim()
              .toUpperCase() === embeddedAbbr
        ) || null
      : null;

  if (canonicalIdentity) return canonicalIdentity;
  if (embeddedIdentity) return embeddedIdentity;

  const keys = [
    team?.abbr,
    team?.label,
    team?.name,
    team?.title,
  ]
    .map(normalizeIdentityLookup)
    .filter(Boolean);

  return (
    FANM_TEAM_IDENTITY_LOOKUP.find((identity) => {
      const identityKeys = [
        identity?.abbr,
        identity?.name,
      ]
        .map(normalizeIdentityLookup)
        .filter(Boolean);

      return keys.some((key) => identityKeys.includes(key));
    }) || null
  );
}

function getSpectatorTeamLabel(team = {}, short = false) {
  const identity = resolveSpectatorTeamIdentity(team);

  /*
   * Database-backed clubs already have official abbreviations.
   * Prefer that deliberate identity on the compact live scoreboard.
   */
  const storedAbbreviation =
    identity?.abbr ||
    team?.abbr ||
    team?.abbrev ||
    team?.abbreviation ||
    team?.clubAbbreviation;

  if (storedAbbreviation) {
    return String(storedAbbreviation).trim();
  }

  if (identity?.name) return identity.name;
  if (short) {
    return getShortName(
      team?.label || team?.name || team?.title
    );
  }

  return team?.label || team?.name || team?.title || "Team";
}

function SpectatorTeamBadge({ team, short = false, friendly = false }) {
  const identity = resolveSpectatorTeamIdentity(team);
  const logo = team?.transparentLogoUrl || team?.logoUrl || team?.branding?.logoUrl || team?.image || identity?.logo32;
  const label = getSpectatorTeamLabel(team, short);
  const kitName = String(team?.id || team?.label || team?.name || "").trim().toLowerCase();
  const kitTone = friendly && !logo && !identity?.flag &&
    ["dark", "light"].includes(kitName) ? kitName : "";

  return (
    <span className="fanm-live-team-badge spectator-team-badge">
      {kitTone ? (
        <span style={{display:"inline-block",width:28,height:32,flexShrink:0}}><FriendlyKitShield tone={kitTone}/></span>
      ) : identity?.type === "national" && identity.flag ? (
        <span className="fanm-live-team-flag">{identity.flag}</span>
      ) : logo ? (
        <img
          src={logo}
          alt=""
          className="fanm-live-team-logo"
          onError={(event) => {
            event.currentTarget.style.display = "none";
          }}
        />
      ) : null}
      <span>{label}</span>
    </span>
  );
}


function getSpectatorTeamAccent(seed = "") {
  const palette = [
    {
      soft: "rgba(34, 197, 94, 0.14)",
      border: "rgba(34, 197, 94, 0.42)",
      dot: "#22c55e",
    },
    {
      soft: "rgba(59, 130, 246, 0.14)",
      border: "rgba(59, 130, 246, 0.42)",
      dot: "#3b82f6",
    },
    {
      soft: "rgba(239, 68, 68, 0.14)",
      border: "rgba(239, 68, 68, 0.42)",
      dot: "#ef4444",
    },
    {
      soft: "rgba(168, 85, 247, 0.14)",
      border: "rgba(168, 85, 247, 0.42)",
      dot: "#a855f7",
    },
    {
      soft: "rgba(250, 204, 21, 0.13)",
      border: "rgba(250, 204, 21, 0.4)",
      dot: "#facc15",
    },
  ];

  const key = String(seed || "");
  const total = key.split("").reduce((sum, ch) => sum + ch.charCodeAt(0), 0);
  return palette[total % palette.length];
}

function displaySpectatorName(name) {
  const clean = String(name || "").trim();
  if (!clean) return "Unknown player";
  return clean;
}

function normalizeSpectatorMatchType(value = "") {
  return String(value || "").trim().toUpperCase();
}

function isSameSpectatorFixture({
  liveData = {},
  expectedMatchType = "",
}) {
  /*
   * Once the referee presses Start Match, the Firestore current-match
   * document is authoritative for teams, timer, score and events.
   *
   * Home's projected fixture can briefly differ from that document, so
   * team IDs and match numbers must not hide a legitimately live match.
   * We reject only a document explicitly belonging to the other mode.
   */
  const selectedType = normalizeSpectatorMatchType(expectedMatchType);
  const liveType = normalizeSpectatorMatchType(
    liveData?.matchType ||
      liveData?.type ||
      liveData?.matchMetadata?.matchType
  );

  if (selectedType && liveType && selectedType !== liveType) {
    return false;
  }

  return true;
}

function getSpectatorHighlightType(highlight = {}) {
  return String(
    highlight?.normalizedType ||
      highlight?.tag ||
      highlight?.type ||
      ""
  )
    .trim()
    .toLowerCase();
}

function getSpectatorHighlightPlayer(highlight = {}) {
  return displaySpectatorName(
    highlight?.goalScorerName ||
      highlight?.goalScorer ||
      highlight?.scorer ||
      highlight?.keeperName ||
      highlight?.skillPlayer ||
      highlight?.playerName ||
      highlight?.player ||
      ""
  );
}

function getSpectatorHighlightSeconds(highlight = {}) {
  const value = Number(
    highlight?.timeSeconds ??
      highlight?.matchTimeSeconds ??
      highlight?.eventTimeSeconds
  );

  return Number.isFinite(value) && value >= 0 ? value : null;
}

function getSpectatorHighlightCreatedAt(highlight = {}) {
  return (
    highlight?.createdAt?.toMillis?.() ||
    highlight?.createdAtServer?.toMillis?.() ||
    new Date(
      highlight?.createdAtISO ||
        highlight?.uploadedAtISO ||
        0
    ).getTime() ||
    0
  );
}

function getSpectatorHighlightPresentation(highlight = {}) {
  const type = getSpectatorHighlightType(highlight);

  if (type === "goal") return { icon: "⚽", label: "GOAL" };
  if (type === "save") return { icon: "🧤", label: "SAVE" };
  return { icon: "✨", label: "SKILL" };
}

function getSpectatorEventPresentation(event = {}) {
  const type = String(event?.type || "").trim().toLowerCase();

  if (type === "goal") return { icon: "⚽", label: "Goal" };
  if (type === "shibobo") return { icon: "🎯", label: "Shibobo" };
  if (type === "yellow_card") return { icon: "🟨", label: "Yellow card" };
  if (type === "red_card") return { icon: "🟥", label: "Red card" };

  if (type === "injury_knock") {
    return { icon: "🩹", label: "Playing with a knock" };
  }

  if (type === "injury_sitting_out") {
    return { icon: "🤕", label: "Sitting out injured" };
  }

  if (type === "injury_recovered") {
    return { icon: "✅", label: "Recovered and available" };
  }

  if (type === "injury") return { icon: "🤕", label: "Injury" };

  return { icon: "●", label: "Match event" };
}

function getSpectatorEventPlayer(event = {}) {
  return displaySpectatorName(
    event?.scorer ||
      event?.playerName ||
      event?.player ||
      event?.targetName ||
      ""
  );
}

function SpectatorEventCard({
  event,
  team,
  align = "left",
}) {
  const presentation = getSpectatorEventPresentation(event);
  const player = getSpectatorEventPlayer(event);
  const teamLabel = getSpectatorTeamLabel(team, false);
  const teamAbbrev = getSpectatorTeamLabel(team, true);
  const theme = getSpectatorTeamAccent(teamLabel);
  const isRight = align === "right";

  return (
    <article
      style={{
        display: "flex",
        flexDirection: isRight ? "row-reverse" : "row",
        alignItems: "center",
        gap: "0.55rem",
        padding: "0.65rem",
        border: `1px solid ${theme.border}`,
        borderRadius: "0.8rem",
        background: theme.soft,
        textAlign: isRight ? "right" : "left",
      }}
    >
      <span
        aria-hidden="true"
        style={{
          display: "grid",
          placeItems: "center",
          flex: "0 0 2rem",
          width: "2rem",
          height: "2rem",
          borderRadius: "999px",
          background: "rgba(2, 6, 23, 0.72)",
          fontSize: "1rem",
        }}
      >
        {presentation.icon}
      </span>

      <div style={{ minWidth: 0, flex: 1 }}>
        <div
          className="muted small"
          style={{
            display: "flex",
            flexDirection: isRight ? "row-reverse" : "row",
            gap: "0.35rem",
            flexWrap: "wrap",
          }}
        >
          <span>{formatSeconds(event?.timeSeconds)}</span>
          <span>{teamLabel}</span>
        </div>

        <div style={{ fontWeight: 800 }}>
          {player}{" "}
          <span className="muted small">
            ({teamAbbrev})
          </span>
        </div>

        <div className="small">
          {presentation.label}
          {event?.assist
            ? ` · Assist: ${displaySpectatorName(event.assist)}`
            : ""}
          {event?.reason
            ? ` · ${String(event.reason).trim()}`
            : ""}
        </div>
      </div>
    </article>
  );
}

function formatNextSpectatorMatchDay(scheduleText) {
  const raw = String(scheduleText || "").trim();
  const lower = raw.toLowerCase();

  if (!raw) return "the next scheduled match day";

  const dayMap = {
    sunday: 0,
    sundays: 0,
    monday: 1,
    mondays: 1,
    tuesday: 2,
    tuesdays: 2,
    wednesday: 3,
    wednesdays: 3,
    thursday: 4,
    thursdays: 4,
    friday: 5,
    fridays: 5,
    saturday: 6,
    saturdays: 6,
  };

  const dayKey = Object.keys(dayMap).find((key) =>
    lower.includes(key)
  );
  const timeMatch = lower.match(/(\d{1,2})[:h](\d{2})/);

  if (!dayKey || !timeMatch) return raw;

  const targetDay = dayMap[dayKey];
  const hours = Number(timeMatch[1]);
  const minutes = Number(timeMatch[2]);
  const now = new Date();

  let daysAhead = (targetDay - now.getDay() + 7) % 7;
  const currentMinutes = now.getHours() * 60 + now.getMinutes();
  const targetMinutes = hours * 60 + minutes;

  /*
   * When today's session has started or finished, the next future
   * match day is the same weekday next week.
   */
  if (daysAhead === 0 && currentMinutes >= targetMinutes) {
    daysAhead = 7;
  }

  const nextDate = new Date(now);
  nextDate.setDate(now.getDate() + daysAhead);
  nextDate.setHours(hours, minutes, 0, 0);

  const dateLabel = new Intl.DateTimeFormat(undefined, {
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(nextDate);

  const timeLabel = `${String(hours).padStart(2, "0")}:${String(
    minutes
  ).padStart(2, "0")}`;

  return `${dateLabel} at ${timeLabel}`;
}

export function SpectatorPage(props) {
  // support either prop name to be safe with your existing App.jsx
  const goBack = props.onBackToLanding || props.onBack || (() => {});

  const expectedMatch = props.currentMatch || {};
  const expectedMatchNo =
    props.currentMatchNo ??
    expectedMatch?.matchNumber ??
    expectedMatch?.matchNo ??
    null;
  const expectedMatchType = props.matchType || "";
  const activeClubId =
    String(props.activeClubId || "turf-kings").trim();
  const dataScope = props.dataScope || null;
  const matchDaySnapshot =
    props.matchDaySpectatorSnapshot &&
    typeof props.matchDaySpectatorSnapshot === "object"
      ? props.matchDaySpectatorSnapshot
      : null;
  const nextMatchDaySchedule =
    String(props.nextMatchDaySchedule || "").trim();
  const upcomingMatch = props.upcomingMatch || null;
  const isInsideMatchDayWindow =
    Boolean(props.isInsideMatchDayWindow);
  const hasUpcomingMatch =
    props.hasUpcomingMatch !== false;
  const highlightsClubId =
    String(props.videoHighlightsClubId || activeClubId).trim();

  const [matchDoc, setMatchDoc] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorText, setErrorText] = useState("");
  const [matchHighlights, setMatchHighlights] = useState([]);
  const [matchReelOpen, setMatchReelOpen] = useState(false);
  const [matchReelIndex, setMatchReelIndex] = useState(0);

  const external = props.externalView;
  const displayMatchDoc = external ? external.match : matchDoc || matchDaySnapshot;
  const highlightsMatchId = clubFixtureHighlightMatchId(
    displayMatchDoc, dataScope?.seasonId || props.activeSeasonId,
  );
  const highlightsKey = highlightsMatchId && [
    highlightsClubId, highlightsMatchId, displayMatchDoc?.matchNumber,
    displayMatchDoc?.startedAtISO || displayMatchDoc?.createdAt?.toMillis?.(),
    displayMatchDoc?.teamAId, displayMatchDoc?.teamBId,
  ].join(":");

  // local countdown state for smoother timer
  const [localSecondsLeft, setLocalSecondsLeft] = useState(null);

  useEffect(() => {
    if (external) return;
    const ref = dataScope
      ? getScopedMatchDoc(db, "current", dataScope)
      : getMatchDoc(db, "current", activeClubId);

    const unsub = onSnapshot(
      ref,
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() || {};

          const isSelectedFixture = isSameSpectatorFixture({
            liveData: data,
            expectedMatchType,
          });

          if (isSelectedFixture) {
            setMatchDoc(data);

            if (
              typeof data.secondsLeft === "number" &&
              Number.isFinite(data.secondsLeft)
            ) {
              setLocalSecondsLeft(Math.max(data.secondsLeft, 0));
            } else {
              setLocalSecondsLeft(null);
            }
          } else {
            // The shared current document still belongs to the other mode.
            setMatchDoc(null);
            setLocalSecondsLeft(null);
          }
        } else {
          setMatchDoc(null);
          setLocalSecondsLeft(null);
        }

        setErrorText("");
        setLoading(false);
      },
      (err) => {
        console.error("Spectator onSnapshot error:", err);
        setErrorText("Could not connect to live match data.");
        setLoading(false);
      }
    );

    return () => unsub();
  }, [expectedMatchType, activeClubId, dataScope, Boolean(external)]);

  useEffect(() => {
    if (external || !highlightsKey || dataScope?.environment === "practice") return;
    let active = true;
    const stop = subscribeToMatchHighlights({
      matchId: highlightsMatchId,
      clubId: highlightsClubId,
      onChange: items => { if (active) setMatchHighlights({key: highlightsKey, items}); },
      onError: () => { if (active) setMatchHighlights({key: highlightsKey, items: []}); },
    });
    return () => { active = false; stop(); };
  }, [highlightsKey, highlightsMatchId, highlightsClubId, dataScope?.environment, Boolean(external)]);

  const orderedMatchHighlights = useMemo(() => {
    if (external) return external.clips || [];
    const items = matchHighlights.key === highlightsKey ? matchHighlights.items : [];
    return items.filter(clip => clipBelongsToLiveFixture(clip, {matchId: highlightsMatchId, match: displayMatchDoc})).sort((a, b) => {
      const aSeconds = getSpectatorHighlightSeconds(a);
      const bSeconds = getSpectatorHighlightSeconds(b);

      if (aSeconds != null && bSeconds != null) {
        return aSeconds - bSeconds;
      }

      return (
        getSpectatorHighlightCreatedAt(a) -
        getSpectatorHighlightCreatedAt(b)
      );
    });
  }, [matchHighlights, highlightsKey, highlightsMatchId, displayMatchDoc, external]);

  useEffect(() => {
    if (!orderedMatchHighlights.length) {
      setMatchReelOpen(false);
      setMatchReelIndex(0);
      return;
    }

    setMatchReelIndex((currentIndex) =>
      Math.min(
        currentIndex,
        orderedMatchHighlights.length - 1
      )
    );
  }, [orderedMatchHighlights.length]);

  const activeMatchReelHighlight =
    orderedMatchHighlights[matchReelIndex] ||
    orderedMatchHighlights[0] ||
    null;

  const {
    teamALabel,
    teamBLabel,
    standbyLabel,
    teamAId,
    teamBId,
    standbyId,
    teamASnapshot,
    teamBSnapshot,
    standbySnapshot,
    matchNumber,
    events = [],
    finalSummary,
    isFinished,
  } = displayMatchDoc || {};

  /*
   * Compute from events while live. At FT, prefer the authoritative final
   * summary so defensive/statistical events can never alter the score.
   */
  const computedScores = useMemo(() => {
    if (!displayMatchDoc) return { goalsA: 0, goalsB: 0 };

    if (
      isFinished &&
      finalSummary &&
      Number.isFinite(Number(finalSummary.goalsA)) &&
      Number.isFinite(Number(finalSummary.goalsB))
    ) {
      return {
        goalsA: Number(finalSummary.goalsA),
        goalsB: Number(finalSummary.goalsB),
      };
    }

    if (events && events.length > 0) {
      let gA = 0;
      let gB = 0;

      for (const event of events) {
        if (event?.type !== "goal") continue;
        if (event.teamId === displayMatchDoc.teamAId) gA += 1;
        if (event.teamId === displayMatchDoc.teamBId) gB += 1;
      }

      return { goalsA: gA, goalsB: gB };
    }

    if (finalSummary && typeof finalSummary.goalsA === "number") {
      return {
        goalsA: finalSummary.goalsA,
        goalsB: finalSummary.goalsB,
      };
    }

    return { goalsA: 0, goalsB: 0 };
  }, [displayMatchDoc, events, finalSummary, isFinished]);

  const { goalsA, goalsB } = external?.scores || computedScores;

  const teamAForDisplay = teamASnapshot || {
    id: teamAId,
    label: teamALabel,
    name: teamALabel,
  };

  const teamBForDisplay = teamBSnapshot || {
    id: teamBId,
    label: teamBLabel,
    name: teamBLabel,
  };

  const standbyForDisplay = standbySnapshot || {
    id: standbyId,
    label: standbyLabel,
    name: standbyLabel,
  };

  // simple sorted copy by timeSeconds, just in case
  const sortedEvents = useMemo(() => {
    return [...events].sort(
      (a, b) => (a.timeSeconds || 0) - (b.timeSeconds || 0)
    );
  }, [events]);

  const goalEvents = useMemo(() => {
    return sortedEvents
      .filter((e) => e?.type === "goal")
      .slice()
      .reverse();
  }, [sortedEvents]);

  const reportableMatchEvents = useMemo(() => {
    const supportedTypes = new Set([
      "yellow_card",
      "red_card",
      "injury",
      "injury_knock",
      "injury_sitting_out",
      "injury_recovered",
    ]);

    return sortedEvents
      .filter((event) =>
        supportedTypes.has(
          String(event?.type || "").trim().toLowerCase()
        )
      )
      .slice()
      .reverse();
  }, [sortedEvents]);

  const spectatorTeams = Array.isArray(props.teams)
    ? props.teams
    : [];

  const upcomingTeamA = spectatorTeams.find(
    (team) => team?.id === upcomingMatch?.teamAId
  );

  const upcomingTeamB = spectatorTeams.find(
    (team) => team?.id === upcomingMatch?.teamBId
  );

  const upcomingTeamALabel =
    upcomingTeamA?.label ||
    upcomingTeamA?.name ||
    upcomingMatch?.teamALabel ||
    "Team A";

  const upcomingTeamBLabel =
    upcomingTeamB?.label ||
    upcomingTeamB?.name ||
    upcomingMatch?.teamBLabel ||
    "Team B";

  // 🔁 Local 1-second countdown for smoother timer
  useEffect(() => {
    if (!matchDoc) return;
    if (isFinished) return;
    if (
      localSecondsLeft == null ||
      !Number.isFinite(localSecondsLeft) ||
      localSecondsLeft <= 0
    ) {
      return;
    }

    const id = setInterval(() => {
      setLocalSecondsLeft((prev) => {
        if (prev == null) return prev;
        const next = prev - 1;
        return next >= 0 ? next : 0;
      });
    }, 1000);

    return () => clearInterval(id);
  }, [matchDoc, isFinished, localSecondsLeft]);

  const displaySeconds = external ? external.secondsLeft : localSecondsLeft;
  const hasLiveTimer = Number.isFinite(displaySeconds);

  const timerText = hasLiveTimer ? formatSeconds(displaySeconds) : "--:--";
  const regulationTimeComplete =
    !isFinished &&
    hasLiveTimer &&
    Number(displaySeconds) <= 0;

  const futureMatchDayLabel =
    formatNextSpectatorMatchDay(nextMatchDaySchedule);

  return (
    <div className="page live-page">
      <header className="header">
        <button
          className="secondary-btn"
          type="button"
          onClick={goBack}
          style={{ marginBottom: "0.75rem" }}
        >
          {external?.backLabel || "← Back to Home"}
        </button>

        <h1>Spectator View</h1>
        {matchNumber ? (
          <p>Watching match #{matchNumber}</p>
        ) : (
          <p>Live score tracker</p>
        )}
      </header>

      <section className="card">
        {!external && loading && (
          <p className="muted" style={{ textAlign: "center" }}>
            Connecting to live match…
          </p>
        )}

        {!loading && !displayMatchDoc && !errorText && (
          <div
            style={{
              textAlign: "center",
              padding: "1.2rem 0.75rem",
            }}
          >
            <div
              aria-hidden="true"
              style={{ fontSize: "1.6rem", marginBottom: "0.55rem" }}
            >
              📅
            </div>
            <strong style={{ display: "block", marginBottom: "0.35rem" }}>
              The match day has ended
            </strong>
            <p className="muted" style={{ margin: 0, lineHeight: 1.55 }}>
              Tune in on{" "}
              <strong>{futureMatchDayLabel}</strong>.
            </p>
          </div>
        )}

        {(external?.error || errorText) && (
          <p className="error-text" style={{ textAlign: "center" }}>
            {external?.error || errorText}
          </p>
        )}

        {displayMatchDoc && (
          <>
            <div className="timer-row" style={{ marginBottom: "1rem" }}>
              {isFinished ? (
                <span
                  className="timer-warning"
                  style={{
                    letterSpacing: "0.08em",
                    textTransform: "uppercase",
                    fontWeight: 900,
                  }}
                >
                  FT · Final score
                </span>
              ) : regulationTimeComplete ? (
                <>
                  <div className="timer-display">00:00</div>
                  <span
                    className="timer-warning"
                    style={{
                      marginLeft: "0.75rem",
                      fontWeight: 900,
                    }}
                  >
                    Regulation time complete · awaiting final whistle
                  </span>
                </>
              ) : (
                <>
                  <div className="timer-display">{timerText}</div>
                  <span className="muted" style={{ marginLeft: "0.75rem" }}>
                    Match in progress – updates are live.
                  </span>
                </>
              )}
              {external?.phase && !isFinished && <span className="muted"> · {external.phase}</span>}
            </div>

            {isFinished && (!external || nextMatchDaySchedule) && (
              <div
                style={{
                  margin: "0 0 1rem",
                  padding: "0.8rem 0.9rem",
                  borderRadius: "0.9rem",
                  border: "1px solid rgba(52, 211, 153, 0.28)",
                  background: "rgba(16, 185, 129, 0.1)",
                  textAlign: "center",
                  lineHeight: 1.5,
                }}
              >
                {isInsideMatchDayWindow &&
                hasUpcomingMatch &&
                upcomingMatch?.teamAId &&
                upcomingMatch?.teamBId ? (
                  <>
                    <strong>Up next today</strong>
                    <div className="muted small">
                      {upcomingTeamALabel} vs {upcomingTeamBLabel}
                      {" · "}
                      Starting shortly
                    </div>
                  </>
                ) : (
                  <>
                    <strong>Next match day</strong>
                    <div className="muted small">
                      {futureMatchDayLabel}
                    </div>
                  </>
                )}
              </div>
            )}

            {/* Scoreboard */}
            <div className="score-row">
              <div className="score-team">
                <strong className="score-team-name">
                  <SpectatorTeamBadge team={teamAForDisplay} friendly={String(expectedMatchType).toUpperCase() === "FRIENDLY"} />
                </strong>
                <div className="score-number">{goalsA}</div>
              </div>
              <div className="score-dash">–</div>
              <div className="score-team">
                <strong className="score-team-name">
                  <SpectatorTeamBadge team={teamBForDisplay} friendly={String(expectedMatchType).toUpperCase() === "FRIENDLY"} />
                </strong>
                <div className="score-number">{goalsB}</div>
              </div>
            </div>

            {goalEvents.length > 0 && (
              <div
                aria-label="Goal scorers"
                style={{
                  display: "grid",
                  gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr)",
                  gap: "1rem",
                  marginTop: "0.65rem",
                  padding: "0.55rem 0.2rem 0.75rem",
                }}
              >
                <div
                  style={{
                    display: "grid",
                    gap: "0.25rem",
                    textAlign: "left",
                  }}
                >
                  {goalEvents
                    .filter((event) => event?.teamId === teamAId)
                    .map((event, index) => (
                      <div
                        key={
                          event.id ||
                          `scorer-a-${event.timeSeconds}-${index}`
                        }
                        style={{
                          fontSize: "0.82rem",
                          lineHeight: 1.25,
                        }}
                      >
                        <strong>
                          ⚽ {displaySpectatorName(event.scorer)}
                        </strong>{" "}
                        <span className="muted">
                          {formatSeconds(event.timeSeconds)}
                        </span>
                        {event.assist ? (
                          <div className="muted small">
                            Assist:{" "}
                            {displaySpectatorName(event.assist)}
                          </div>
                        ) : null}
                      </div>
                    ))}
                </div>

                <div
                  style={{
                    display: "grid",
                    gap: "0.25rem",
                    textAlign: "right",
                  }}
                >
                  {goalEvents
                    .filter((event) => event?.teamId === teamBId)
                    .map((event, index) => (
                      <div
                        key={
                          event.id ||
                          `scorer-b-${event.timeSeconds}-${index}`
                        }
                        style={{
                          fontSize: "0.82rem",
                          lineHeight: 1.25,
                        }}
                      >
                        <strong>
                          {displaySpectatorName(event.scorer)} ⚽
                        </strong>{" "}
                        <span className="muted">
                          {formatSeconds(event.timeSeconds)}
                        </span>
                        {event.assist ? (
                          <div className="muted small">
                            Assist:{" "}
                            {displaySpectatorName(event.assist)}
                          </div>
                        ) : null}
                      </div>
                    ))}
                </div>
              </div>
            )}

            {reportableMatchEvents.length > 0 && (
              <div
                aria-label="Cards and injuries"
                style={{
                  display: "grid",
                  gridTemplateColumns:
                    "minmax(0, 1fr) minmax(0, 1fr)",
                  gap: "1rem",
                  marginTop: "0.55rem",
                  padding: "0.7rem 0.2rem 0.65rem",
                  borderTop:
                    "1px solid rgba(148, 163, 184, 0.16)",
                }}
              >
                <div
                  style={{
                    display: "grid",
                    gap: "0.28rem",
                    alignContent: "start",
                  }}
                >
                  {reportableMatchEvents
                    .filter((event) => event?.teamId === teamAId)
                    .map((event, index) => {
                      const presentation =
                        getSpectatorEventPresentation(event);

                      return (
                        <div
                          key={
                            event?.id ||
                            `event-a-${event?.type}-${event?.timeSeconds}-${index}`
                          }
                          style={{
                            fontSize: "0.78rem",
                            lineHeight: 1.25,
                          }}
                        >
                          <strong>
                            {presentation.icon}{" "}
                            {getSpectatorEventPlayer(event)}
                          </strong>{" "}
                          <span className="muted">
                            {formatSeconds(event?.timeSeconds)}
                          </span>
                          <div className="muted small">
                            {presentation.label}
                          </div>
                        </div>
                      );
                    })}
                </div>

                <div
                  style={{
                    display: "grid",
                    gap: "0.28rem",
                    alignContent: "start",
                    textAlign: "right",
                  }}
                >
                  {reportableMatchEvents
                    .filter((event) => event?.teamId === teamBId)
                    .map((event, index) => {
                      const presentation =
                        getSpectatorEventPresentation(event);

                      return (
                        <div
                          key={
                            event?.id ||
                            `event-b-${event?.type}-${event?.timeSeconds}-${index}`
                          }
                          style={{
                            fontSize: "0.78rem",
                            lineHeight: 1.25,
                          }}
                        >
                          <strong>
                            {getSpectatorEventPlayer(event)}{" "}
                            {presentation.icon}
                          </strong>{" "}
                          <span className="muted">
                            {formatSeconds(event?.timeSeconds)}
                          </span>
                          <div className="muted small">
                            {presentation.label}
                          </div>
                        </div>
                      );
                    })}
                </div>
              </div>
            )}

            {orderedMatchHighlights.length > 0 && (
              <div
                className="event-log spectator-match-highlights"
                style={{ marginTop: "1rem" }}
              >
                <div className="event-log-header spectator-feed-header">
                  <h3>🎬 Match Reel</h3>
                  <span className="muted small">
                    {orderedMatchHighlights.length}{" "}
                    {orderedMatchHighlights.length === 1
                      ? "highlight"
                      : "highlights"}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    if (!matchReelOpen) {
                      setMatchReelIndex(0);
                    }
                    setMatchReelOpen((open) => !open);
                  }}
                  aria-expanded={matchReelOpen}
                  style={{
                    position: "relative",
                    display: "block",
                    width: "100%",
                    minHeight: "108px",
                    padding: 0,
                    overflow: "hidden",
                    border: matchReelOpen
                      ? "2px solid #60a5fa"
                      : "1px solid rgba(96,165,250,0.48)",
                    borderRadius: "0.85rem",
                    background: "#020617",
                    color: "white",
                    cursor: "pointer",
                    textAlign: "left",
                  }}
                >
                  <video
                    src={orderedMatchHighlights[0]?.playableUrl}
                    poster={
                      orderedMatchHighlights[0]?.thumbnailUrl ||
                      orderedMatchHighlights[0]?.posterUrl ||
                      ""
                    }
                    muted
                    playsInline
                    preload="auto"
                    aria-hidden="true"
                    style={{
                      position: "absolute",
                      inset: 0,
                      width: "100%",
                      height: "100%",
                      objectFit: "cover",
                      pointerEvents: "none",
                    }}
                  />

                  <div
                    style={{
                      position: "absolute",
                      inset: 0,
                      background:
                        "linear-gradient(90deg, rgba(2,6,23,0.97) 0%, rgba(2,6,23,0.72) 52%, rgba(2,6,23,0.18) 100%)",
                    }}
                  />

                  <div
                    style={{
                      position: "relative",
                      zIndex: 1,
                      display: "flex",
                      alignItems: "center",
                      gap: "0.75rem",
                      minHeight: "108px",
                      padding: "0.85rem",
                    }}
                  >
                    <span
                      aria-hidden="true"
                      style={{
                        display: "grid",
                        placeItems: "center",
                        flex: "0 0 2.8rem",
                        width: "2.8rem",
                        height: "2.8rem",
                        borderRadius: "999px",
                        background: "rgba(37,99,235,0.86)",
                        border:
                          "1px solid rgba(255,255,255,0.76)",
                        fontSize: "1.15rem",
                      }}
                    >
                      {matchReelOpen ? "▴" : "▶"}
                    </span>

                    <div>
                      <div
                        style={{
                          fontWeight: 900,
                          fontSize: "1rem",
                        }}
                      >
                        Watch Match Highlights
                      </div>

                      <div
                        className="small"
                        style={{ marginTop: "0.18rem" }}
                      >
                        GOALS · SAVES · SKILLS
                      </div>

                      <div
                        className="muted small"
                        style={{ marginTop: "0.18rem" }}
                      >
                        Continuous live playlist
                      </div>
                    </div>
                  </div>
                </button>

                {matchReelOpen &&
                activeMatchReelHighlight ? (
                  <article
                    style={{
                      marginTop: "0.75rem",
                      padding: "0.7rem",
                      border:
                        "1px solid rgba(96,165,250,0.52)",
                      borderRadius: "0.85rem",
                      background: "rgba(8,15,31,0.9)",
                    }}
                  >
                    <video
                      key={activeMatchReelHighlight.id}
                      src={activeMatchReelHighlight.playableUrl}
                      controls
                      autoPlay
                      playsInline
                      preload="auto"
                      onEnded={() => {
                        if (
                          matchReelIndex <
                          orderedMatchHighlights.length - 1
                        ) {
                          setMatchReelIndex(
                            (index) => index + 1
                          );
                        } else {
                          setMatchReelOpen(false);
                          setMatchReelIndex(0);
                        }
                      }}
                      style={{
                        display: "block",
                        width: "100%",
                        aspectRatio: "16 / 9",
                        maxHeight: "420px",
                        objectFit: "contain",
                        borderRadius: "0.65rem",
                        background: "#020617",
                      }}
                    />

                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        gap: "0.6rem",
                        marginTop: "0.55rem",
                      }}
                    >
                      <div>
                        <strong>
                          {
                            getSpectatorHighlightPresentation(
                              activeMatchReelHighlight
                            ).icon
                          }{" "}
                          {
                            getSpectatorHighlightPresentation(
                              activeMatchReelHighlight
                            ).label
                          }
                        </strong>

                        <div className="small">
                          {getSpectatorHighlightPlayer(
                            activeMatchReelHighlight
                          )}{" "}
                          · {matchReelIndex + 1}/
                          {orderedMatchHighlights.length}
                        </div>
                      </div>

                      <div
                        style={{
                          display: "flex",
                          gap: "0.35rem",
                        }}
                      >
                        <button
                          type="button"
                          className="secondary-btn"
                          disabled={matchReelIndex === 0}
                          onClick={() =>
                            setMatchReelIndex((index) =>
                              Math.max(0, index - 1)
                            )
                          }
                        >
                          ‹
                        </button>

                        <button
                          type="button"
                          className="secondary-btn"
                          disabled={
                            matchReelIndex >=
                            orderedMatchHighlights.length - 1
                          }
                          onClick={() =>
                            setMatchReelIndex((index) =>
                              Math.min(
                                orderedMatchHighlights.length - 1,
                                index + 1
                              )
                            )
                          }
                        >
                          ›
                        </button>

                        <button
                          type="button"
                          className="secondary-btn"
                          onClick={() => {
                            setMatchReelOpen(false);
                            setMatchReelIndex(0);
                          }}
                        >
                          Minimize
                        </button>
                      </div>
                    </div>
                  </article>
                ) : null}
              </div>
            )}

          </>
        )}
      </section>
    </div>
  );
}
