import useGuestPlayers from "../hooks/useGuestPlayers.js";
const GuestPlayerCards=React.lazy(()=>import("../components/GuestPlayerCards.jsx"));
import "./PlayerCardDownload.css";
import ClubPageRibbon from '../components/ClubPageRibbon.jsx';
// src/pages/PlayerCardPage.jsx
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { db } from "../firebaseConfig";
import { getDoc, getDocs } from "firebase/firestore";
import {
  getClubStateDoc,
  getScopedStateDoc,
  getPlayersCollection,
  getPeerRatingBaselinesCollection,
  getScopedPeerRatingBaselinesCollection,
  getPlayerPhotosCollection,
} from "../core/clubFirestorePaths";
import { useAuth } from "../auth/AuthContext.jsx";
import {capturePlayerCard} from "../core/playerCardExport.mjs";
import {saveFieldExport} from "../core/saveFieldExport.js";
import { buildClubIdentity } from "../core/clubIdentity.js";
import {
  FANM_PRO_CLUBS,
} from "../data/fanm/fanmTeamLibrary.js";

import { buildPlayerEventStats } from "../core/playerEventStats.js";
// ---------------- HELPERS ----------------

function toTitleCase(name) {
  return String(name || "")
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

function slugFromName(name) {
  return String(name || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "_")
    .replace(/[^a-z0-9_]/g, "");
}

function safeLower(s) {
  return String(s || "").trim().toLowerCase();
}

function safeNumber(v) {
  if (typeof v === "number" && !Number.isNaN(v)) return v;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function valueOrZero(v) {
  const n = safeNumber(v);
  return n == null ? 0 : n;
}

function clamp(min, val, max) {
  return Math.max(min, Math.min(max, val));
}

function round1(v) {
  return Math.round(Number(v || 0) * 10) / 10;
}

function hasPositiveNumber(v) {
  return typeof v === "number" && !Number.isNaN(v) && v > 0;
}

function firstNameOf(name) {
  const parts = String(name || "").trim().split(/\s+/).filter(Boolean);
  return parts.length ? parts[0] : "";
}

function getInitials(name) {
  if (!name || typeof name !== "string") return "?";
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function getForcedCanonicalName(rawName) {
  const raw = String(rawName || "").trim();
  if (!raw) return "";

  const lowered = safeLower(raw);
  const compact = lowered.replace(/[^a-z0-9]/g, "");

  if (
    lowered === "joshua daniel" ||
    lowered === "roshi* joshua daniel" ||
    lowered === "roshi joshua daniel" ||
    compact === "joshuadaniel" ||
    compact === "roshijoshuadaniel"
  ) {
    return "Joshua Daniel";
  }

  if (
    lowered === "humbu mlaudzii" ||
    lowered === "humbu mlaudzi" ||
    lowered === "humbulani mulaudzi" ||
    compact === "humbumlaudzii" ||
    compact === "humbumlaudzi" ||
    compact === "humbulanimulaudzi"
  ) {
    return "Humbulani Mulaudzi";
  }

  return "";
}

function blendPeerValue(adminVal, squadVal) {
  const admin = safeNumber(adminVal);
  const squad = safeNumber(squadVal);

  const hasAdmin = hasPositiveNumber(admin);
  const hasSquad = squad != null;

  if (hasAdmin && hasSquad) {
    return round1(admin * 0.5 + squad * 0.5);
  }
  if (hasAdmin) return round1(admin);
  if (hasSquad) return round1(squad);
  return null;
}

/**
 * Remap a 0–10 score into a visible 3–10 floor.
 * Used for both OVERALL and FORM.
 */
function applyScoreFloor(score10) {
  const raw = clamp(0, Number(score10 || 0), 10);
  return round1(3 + (raw / 10) * 7);
}

function normalizeMode(...values) {
  const joined = values.map((v) => safeLower(v)).filter(Boolean).join(" ");
  if (joined.includes("friendly") || joined.includes("friendlies")) return "FRIENDLY";
  return "LEAGUE";
}

function isFriendlyMode(mode) {
  return normalizeMode(mode) === "FRIENDLY";
}

function isTurfKingsTeamName(teamName = "") {
  const key = safeLower(teamName);
  return (
    key === "turf kings" ||
    key === "turfkings" ||
    key.includes("turf kings") ||
    key.includes("turfkings")
  );
}

function makeStyleLabel(attackAvg, defenceAvg, playmakingAvg, gkAvg) {
  const vals = [
    { key: "attack", val: attackAvg ?? -1 },
    { key: "defence", val: defenceAvg ?? -1 },
    { key: "playmaking", val: playmakingAvg ?? -1 },
    { key: "gk", val: gkAvg ?? -1 },
  ];

  const best = vals.reduce(
    (acc, cur) => (cur.val > acc.val ? cur : acc),
    { key: null, val: -1 }
  );

  if (best.val < 0) return "";

  if (best.key === "attack") {
    return "Profile: direct attacker, loves getting into scoring positions.";
  }
  if (best.key === "defence") {
    return "Profile: defensive anchor, breaks up play and protects the back.";
  }
  if (best.key === "playmaking") {
    return "Profile: playmaker, links the team and creates chances.";
  }
  if (best.key === "gk") {
    return "Profile: safe hands in goal, big presence between the posts.";
  }
  return "";
}

function resolveCanonicalNameFromMap(rawName, map) {
  if (!rawName || typeof rawName !== "string") return "";

  const forced = getForcedCanonicalName(rawName);
  if (forced) return forced;

  const tc = toTitleCase(rawName);
  if (!tc) return "";

  const direct = map[safeLower(tc)];
  if (direct) return direct;

  const bySlug = map[slugFromName(tc)];
  if (bySlug) return bySlug;

  const fn = safeLower(firstNameOf(tc));
  if (fn && map[fn]) return map[fn];

  return tc;
}

function buildPlayersRegistry(playersSnap) {
  const mapNameToCanon = {};
  const mapCanonToShort = {};

  playersSnap.forEach((docSnap) => {
    const data = docSnap.data() || {};

    const fullName = toTitleCase(
      data.fullName ||
        data.displayName ||
        data.name ||
        data.playerName ||
        ""
    );

    const shortName = toTitleCase(
      data.shortName ||
        data.name ||
        data.displayName ||
        firstNameOf(fullName) ||
        fullName
    );

    if (!fullName) return;

    mapCanonToShort[safeLower(fullName)] = shortName || fullName;

    const keys = new Set();

    const addKey = (value) => {
      const raw = String(value || "").trim();
      if (!raw) return;

      const pretty = toTitleCase(raw);

      keys.add(safeLower(raw));
      keys.add(safeLower(pretty));
      keys.add(slugFromName(raw));
      keys.add(slugFromName(pretty));

      const first = safeLower(firstNameOf(pretty));
      if (first) keys.add(first);
    };

    addKey(fullName);
    addKey(shortName);
    addKey(data.fullName);
    addKey(data.shortName);
    addKey(data.displayName);
    addKey(data.name);
    addKey(data.playerName);
    addKey(docSnap.id);

    const aliases = Array.isArray(data.aliases) ? data.aliases : [];
    aliases.forEach((a) => addKey(a));

    keys.forEach((k) => {
      if (!k) return;
      if (!mapNameToCanon[k]) mapNameToCanon[k] = fullName;
    });
  });

  return { mapNameToCanon, mapCanonToShort };
}

function dedupeEvents(events = []) {
  const seen = new Set();
  const out = [];

  (events || []).forEach((e) => {
    if (!e) return;

    const key =
      e.id ??
      [
        e.matchNo ?? "m?",
        e.timeSeconds ?? "t?",
        e.type ?? "type?",
        e.teamId ?? "team?",
        e.scorer ?? e.playerName ?? "p?",
        e.assist ?? "a?",
        e.role ?? "role?",
      ].join("|");

    if (seen.has(key)) return;
    seen.add(key);
    out.push(e);
  });

  return out;
}

function getEventSeconds(event) {
  const direct = safeNumber(event?.timeSeconds ?? event?.seconds);
  if (direct != null) return Math.max(0, direct);

  const minute = safeNumber(event?.minute ?? event?.timeMinute ?? event?.matchMinute);
  if (minute != null) return Math.max(0, minute * 60);

  return 0;
}

function getEventTeamId(event) {
  return String(event?.teamId || event?.scoringTeamId || "").trim();
}

function isDefensiveRoleText(roleLike = "") {
  const role = safeLower(roleLike);

  return (
    role === "gk" ||
    role === "def" ||
    role.includes("goalkeeper") ||
    role.includes("keeper") ||
    role.includes("defender") ||
    role.includes("defence") ||
    role.includes("defense") ||
    role.includes("back") ||
    role.includes("cb") ||
    role.includes("lb") ||
    role.includes("rb")
  );
}

function isGkRoleText(roleLike = "") {
  const role = safeLower(roleLike);
  return role === "gk" || role.includes("goalkeeper") || role.includes("keeper");
}

function getPlayerRawName(playerLike) {
  if (typeof playerLike === "string") return playerLike;
  return (
    playerLike?.name ||
    playerLike?.displayName ||
    playerLike?.fullName ||
    playerLike?.playerName ||
    playerLike?.shortName ||
    ""
  );
}

function getPlayerRoleText(playerLike) {
  if (!playerLike || typeof playerLike === "string") return "";
  return (
    playerLike.role ||
    playerLike.position ||
    playerLike.lineupRole ||
    playerLike.ratingRole ||
    playerLike.formationRole ||
    playerLike.positionLabel ||
    ""
  );
}

function buildTeamPlayerMeta(teams = [], canonicalMap = {}) {
  const out = {};

  (teams || []).forEach((team) => {
    const teamId = String(team?.id || team?.teamId || team?.key || "").trim();
    const teamName = String(team?.label || team?.name || team?.title || "").trim();

    (team?.players || []).forEach((playerLike) => {
      const raw = getPlayerRawName(playerLike);
      const canon = resolveCanonicalNameFromMap(raw, canonicalMap);
      if (!canon) return;

      if (!out[canon]) {
        out[canon] = {
          teamId,
          teamName,
          roleText: getPlayerRoleText(playerLike),
          isDefensive: isDefensiveRoleText(getPlayerRoleText(playerLike)),
          isGk: isGkRoleText(getPlayerRoleText(playerLike)),
        };
      } else {
        out[canon] = {
          ...out[canon],
          teamId: out[canon].teamId || teamId,
          teamName: out[canon].teamName || teamName,
          roleText: out[canon].roleText || getPlayerRoleText(playerLike),
          isDefensive:
            out[canon].isDefensive || isDefensiveRoleText(getPlayerRoleText(playerLike)),
          isGk: out[canon].isGk || isGkRoleText(getPlayerRoleText(playerLike)),
        };
      }
    });
  });

  return out;
}

function buildParticipationForSeason(season, canonicalMap) {
  if (!season) return {};

  const history = Array.isArray(season.matchDayHistory)
    ? season.matchDayHistory
    : [];

  const next = {};

  const ensure = (canonName) => {
    if (!next[canonName]) {
      next[canonName] = {
        gamesPlayed: 0,
        matchDaysPresent: 0,
      };
    }
    return next[canonName];
  };

  history.forEach((day) => {
    const dayId = String(day?.id || day?.matchDayId || day?.date || "").trim();
    const appearances = Array.isArray(day?.playerAppearances)
      ? day.playerAppearances
      : [];

    const seenThisDay = new Set();

    appearances.forEach((entry) => {
      const raw =
        entry?.playerName ||
        entry?.shortName ||
        entry?.playerId ||
        "";

      const canon = resolveCanonicalNameFromMap(raw, canonicalMap);
      if (!canon) return;

      const p = ensure(canon);
      p.gamesPlayed += Number(entry?.matchesPlayed || 0);

      const key = `${dayId}|${safeLower(canon)}`;
      if (!seenThisDay.has(key)) {
        seenThisDay.add(key);
        p.matchDaysPresent += 1;
      }
    });
  });

  return next;
}

function buildParticipationFromMainDoc(mainSnap, canonicalMap, activeSeasonId) {
  if (!mainSnap.exists()) return {};

  const data = mainSnap.data() || {};
  const state = data.state || {};
  const seasons = Array.isArray(state.seasons) ? state.seasons : [];

  const targetSeason =
    seasons.find((s) => s?.seasonId === activeSeasonId) ||
    seasons[0] ||
    null;

  return buildParticipationForSeason(targetSeason, canonicalMap);
}

function buildBaselinesBySeasonFromSnap(baselinesSnap, canonicalMap) {
  const out = {};

  baselinesSnap.forEach((docSnap) => {
    const data = docSnap.data() || {};
    const seasonId = String(data.seasonId || "UNKNOWN_SEASON").trim();
    const canonical = resolveCanonicalNameFromMap(data.targetName || "", canonicalMap);

    if (!canonical) return;

    if (!out[seasonId]) out[seasonId] = {};

    out[seasonId][canonical] = {
      attack: hasPositiveNumber(Number(data.attack)) ? Number(data.attack) : null,
      defence: hasPositiveNumber(Number(data.defence)) ? Number(data.defence) : null,
      playmaking: hasPositiveNumber(Number(data.playmaking)) ? Number(data.playmaking) : null,
      gk: hasPositiveNumber(Number(data.gk)) ? Number(data.gk) : null,
    };
  });

  return out;
}

function buildBaselinesFromSnap(baselinesSnap, canonicalMap, activeSeasonId) {
  const allBySeason = buildBaselinesBySeasonFromSnap(baselinesSnap, canonicalMap);
  const seasonMatches = allBySeason[String(activeSeasonId || "")] || {};
  const fallbackUnknown = allBySeason.UNKNOWN_SEASON || {};
  const next = {};

  const allNames = new Set([
    ...Object.keys(seasonMatches),
    ...Object.keys(fallbackUnknown),
  ]);

  allNames.forEach((name) => {
    next[name] = seasonMatches[name] || fallbackUnknown[name];
  });

  return next;
}

function buildCloudPhotosIndex(photoSnap) {
  const idx = {};

  photoSnap.forEach((docSnap) => {
    const data = docSnap.data() || {};
    const docId = docSnap.id;
    const name = toTitleCase(data.name || "");

    if (!data.photoData) return;

    const keys = new Set();

    if (name) {
      keys.add(safeLower(name));
      keys.add(slugFromName(name));
      const fn = safeLower(firstNameOf(name));
      if (fn) keys.add(fn);
    }

    if (docId) keys.add(safeLower(docId));

    keys.forEach((k) => {
      if (!k) return;
      if (!idx[k]) idx[k] = data.photoData;
    });
  });

  return idx;
}

function collectSeasonEvents(season) {
  const history = Array.isArray(season?.matchDayHistory)
    ? season.matchDayHistory
    : [];
  return history.flatMap((day) =>
    Array.isArray(day?.allEvents) ? day.allEvents : []
  );
}

function buildLeagueStatsByPlayer(events, canonicalMap) {
  const stats = {};

  const ensure = (canonName) => {
    if (!stats[canonName]) {
      stats[canonName] = {
        goals: 0,
        assists: 0,
        cleanSheets: 0,
        gkCleanSheets: 0,
        defCleanSheets: 0,
        points: 0,
        rawStatsScore: 0,
      };
    }
    return stats[canonName];
  };

  dedupeEvents(events).forEach((e) => {
    if (!e) return;

    if (e.type === "clean_sheet") {
      const holderName = e.playerName || e.scorer || "";
      const canonHolder = resolveCanonicalNameFromMap(holderName, canonicalMap);
      if (!canonHolder) return;

      const s = ensure(canonHolder);
      s.cleanSheets += 1;
      if (e.role === "gk") s.gkCleanSheets += 1;
      if (e.role === "def") s.defCleanSheets += 1;
      return;
    }

    if (e.scorer && e.type === "goal") {
      const canonScorer = resolveCanonicalNameFromMap(e.scorer, canonicalMap);
      if (canonScorer) {
        const s = ensure(canonScorer);
        s.goals += 1;
      }
    }

    if (e.assist) {
      const canonAssist = resolveCanonicalNameFromMap(e.assist, canonicalMap);
      if (canonAssist) {
        const a = ensure(canonAssist);
        a.assists += 1;
      }
    }
  });

  Object.values(stats).forEach((p) => {
    p.points = p.goals + p.assists + p.defCleanSheets + p.gkCleanSheets;
    p.rawStatsScore = p.points;
  });

  return stats;
}

function buildFriendlyStatsByPlayer(events, teams, canonicalMap) {
  const unique = dedupeEvents(events);
  const teamMetaByPlayer = buildTeamPlayerMeta(teams, canonicalMap);
  const stats = {};

  const ensure = (canonName) => {
    if (!canonName) return null;

    if (!stats[canonName]) {
      stats[canonName] = {
        goals: 0,
        assists: 0,
        shibobos: 0,

        cleanMinutes: 0,
        cleanSheetPm: 0,

        defensiveBlocks: 0,
        gkDefensiveBlocks: 0,
        defDefensiveBlocks: 0,

        defensive7MinSupportBlocks: 0,
        friendlyRatingPoints: 0,
        rawStatsScore: 0,
        minutesPlayed: 60,
        points: 0,
      };
    }

    return stats[canonName];
  };

  Object.keys(teamMetaByPlayer).forEach((canonName) => {
    ensure(canonName);
  });

  /*
   * Goals, assists and permanent Defensive Blocks now come from the
   * same shared event pipeline used by StatsPage.
   */
  const sharedRows = buildPlayerEventStats({
    events: unique,

    resolveCanonicalName: (rawName) =>
      resolveCanonicalNameFromMap(rawName, canonicalMap),

    resolveTeamName: (canonName) =>
      teamMetaByPlayer?.[canonName]?.teamId || "—",
  });

  sharedRows.forEach((row) => {
    const canonName = resolveCanonicalNameFromMap(
      row?.name || "",
      canonicalMap
    );

    const player = ensure(canonName);
    if (!player) return;

    player.goals = Number(row.goals || 0);
    player.assists = Number(row.assists || 0);

    player.defensiveBlocks = Number(
      row.defensiveBlocks || 0
    );

    player.gkDefensiveBlocks = Number(
      row.gkDefensiveBlocks || 0
    );

    player.defDefensiveBlocks = Number(
      row.defDefensiveBlocks || 0
    );

    player.cleanMinutes = player.defensiveBlocks * 5;
  });

  unique
    .filter((event) => event?.type === "shibobo")
    .forEach((event) => {
      const rawName =
        event.playerName ||
        event.scorer ||
        "";

      const canonName = resolveCanonicalNameFromMap(
        rawName,
        canonicalMap
      );

      const player = ensure(canonName);
      if (player) player.shibobos += 1;
    });

  Object.entries(stats).forEach(([, player]) => {
    /*
     * Permanent defensive_block events are authoritative.
     * Eligibility was already determined from the referee-confirmed
     * lineup when the Friendly ended, so current formation metadata
     * must never erase a previously earned Defensive Block.
     */
    /*
     * Friendly rating rule:
     * every permanent five-minute Defensive Block contributes
     * exactly one rating point.
     */
    const defensiveBlockPoints = Number(
      player.defensiveBlocks || 0
    );

    player.defensive7MinSupportBlocks = 0;

    player.friendlyRatingPoints =
      Number(player.goals || 0) +
      Number(player.assists || 0) +
      Number(player.shibobos || 0) * 0.25 +
      defensiveBlockPoints;

    player.rawStatsScore = player.friendlyRatingPoints;
    player.points = round1(player.friendlyRatingPoints);
  });

  return stats;
}

function combineRatingStats(leagueStats = {}, friendlyStats = {}) {
  const out = {};
  const names = new Set([
    ...Object.keys(leagueStats || {}),
    ...Object.keys(friendlyStats || {}),
  ]);

  names.forEach((name) => {
    const l = leagueStats[name] || {};
    const f = friendlyStats[name] || {};
    const leaguePoints = valueOrZero(l.rawStatsScore ?? l.points);
    const friendlyPoints = valueOrZero(f.rawStatsScore ?? f.friendlyRatingPoints);

    out[name] = {
      goals: valueOrZero(l.goals) + valueOrZero(f.goals) * 0.7,
      assists: valueOrZero(l.assists) + valueOrZero(f.assists) * 0.7,
      points: leaguePoints + friendlyPoints,
      rawStatsScore: leaguePoints + friendlyPoints,
    };
  });

  return out;
}

const PERFORMANCE_ACTION_VALUE = 0.7;
const MATCH_PERFORMANCE_BASE = 4.5;
const MAX_AUTOMATIC_PERFORMANCE_SCORE = 9.5;

function buildDiminishingActionValues(count = 0) {
  const safeCount = Math.max(0, Math.floor(Number(count || 0)));
  const values = [];

  for (let index = 0; index < safeCount; index += 1) {
    if (index < 3) values.push(1);
    else if (index === 3) values.push(0.75);
    else if (index === 4) values.push(0.5);
    else if (index === 5) values.push(0.4);
    else if (index === 6) values.push(0.3);
    else values.push(0.25);
  }

  return values;
}

function upgradeLowestDiscountedAction(values = [], upgrades = 0) {
  const ladder = new Map([
    [0.25, 0.3],
    [0.3, 0.4],
    [0.4, 0.5],
    [0.5, 0.75],
    [0.75, 1],
  ]);

  for (
    let upgradeIndex = 0;
    upgradeIndex < Math.max(0, Number(upgrades || 0));
    upgradeIndex += 1
  ) {
    let lowestIndex = -1;

    values.forEach((value, index) => {
      if (value >= 1) return;
      if (lowestIndex < 0 || value < values[lowestIndex]) {
        lowestIndex = index;
      }
    });

    if (lowestIndex < 0) break;

    values[lowestIndex] =
      ladder.get(values[lowestIndex]) ?? values[lowestIndex];
  }

  return values;
}

function buildFriendlyAttackingContribution(goals = 0, assists = 0) {
  const goalValues = buildDiminishingActionValues(goals);
  const assistValues = buildDiminishingActionValues(assists);

  upgradeLowestDiscountedAction(goalValues, assists);
  upgradeLowestDiscountedAction(assistValues, goals);

  return (
    goalValues.reduce((sum, value) => sum + value, 0) +
    assistValues.reduce((sum, value) => sum + value, 0)
  );
}

function buildLeaguePerformanceContribution(stats = {}) {
  const goals = Math.max(0, Number(stats.goals || 0));
  const assists = Math.max(0, Number(stats.assists || 0));
  const assistValues = buildDiminishingActionValues(assists);

  // League goals remain full-value and restore discounted assists.
  upgradeLowestDiscountedAction(assistValues, goals);

  const assistContribution = assistValues.reduce(
    (sum, value) => sum + value,
    0
  );

  return (
    goals +
    assistContribution +
    Math.max(0, Number(stats.gkCleanSheets || 0)) +
    Math.max(0, Number(stats.defCleanSheets || 0))
  );
}

function buildRecentFormScoreForPlayer({
  matchHistory = [],
  mode = "LEAGUE",
  canonName,
  canonicalMap,
  maxScore = MAX_AUTOMATIC_PERFORMANCE_SCORE,
}) {
  const completed = Array.isArray(matchHistory)
    ? [...matchHistory].reverse()
    : [];

  const scores = [];

  for (const day of completed) {
    const appearances = Array.isArray(day?.playerAppearances)
      ? day.playerAppearances
      : [];

    const participated = appearances.some((entry) => {
      const rawName =
        entry?.playerName ||
        entry?.shortName ||
        entry?.playerId ||
        "";

      const entryCanon = resolveCanonicalNameFromMap(rawName, canonicalMap);

      return (
        safeLower(entryCanon) === safeLower(canonName) &&
        Number(entry?.matchesPlayed || 0) > 0
      );
    });

    if (!participated) continue;

    const events = Array.isArray(day?.allEvents) ? day.allEvents : [];

    if (mode === "FRIENDLY") {
      const stats = buildFriendlyStatsByPlayer(
        events,
        Array.isArray(day?.teams) ? day.teams : [],
        canonicalMap
      )?.[canonName] || {};

      const goals = Number(stats.goals || 0);
      const assists = Number(stats.assists || 0);
      const defensiveBlocks = Number(stats.defensiveBlocks || 0);

      const score = clamp(
        0,
        MATCH_PERFORMANCE_BASE +
          (
              buildFriendlyAttackingContribution(goals, assists) +
              defensiveBlocks
            ) * PERFORMANCE_ACTION_VALUE,
          maxScore
      );

      scores.push(score);
      if (scores.length >= 3) break;
      continue;
    }

    const stats = buildLeagueStatsByPlayer(events, canonicalMap)?.[canonName] || {};
    scores.push(clamp(0, MATCH_PERFORMANCE_BASE +
          buildLeaguePerformanceContribution(stats) *
            PERFORMANCE_ACTION_VALUE,
        maxScore
      ));
    break;
  }

  if (!scores.length) return null;

  if (mode === "LEAGUE") {
    return round1(scores[0]);
  }

  const weights = [3, 2, 1].slice(0, scores.length);
  const totalWeight = weights.reduce((sum, weight) => sum + weight, 0);
  const weightedScore = scores.reduce(
    (sum, score, index) => sum + score * weights[index],
    0
  );

  return round1(weightedScore / totalWeight);
}

function buildSeasonStatsScoreForPlayer({
  matchHistory = [],
  mode = "LEAGUE",
  canonName,
  canonicalMap,
}) {
  const scores = [];

  (Array.isArray(matchHistory) ? matchHistory : []).forEach((day) => {
    const appearances = Array.isArray(day?.playerAppearances)
      ? day.playerAppearances
      : [];

    const participated = appearances.some((entry) => {
      const rawName =
        entry?.playerName ||
        entry?.shortName ||
        entry?.playerId ||
        "";

      const entryCanon = resolveCanonicalNameFromMap(rawName, canonicalMap);

      return (
        safeLower(entryCanon) === safeLower(canonName) &&
        Number(entry?.matchesPlayed || 0) > 0
      );
    });

    if (!participated) return;

    const events = Array.isArray(day?.allEvents) ? day.allEvents : [];

    if (mode === "FRIENDLY") {
      const stats = buildFriendlyStatsByPlayer(
        events,
        Array.isArray(day?.teams) ? day.teams : [],
        canonicalMap
      )?.[canonName] || {};

      const goals = Number(stats.goals || 0);
      const assists = Number(stats.assists || 0);
      const defensiveBlocks = Number(stats.defensiveBlocks || 0);

      scores.push(
        clamp(
          0,
          MATCH_PERFORMANCE_BASE +
            (
              buildFriendlyAttackingContribution(goals, assists) +
              defensiveBlocks
            ) * PERFORMANCE_ACTION_VALUE,
          MAX_AUTOMATIC_PERFORMANCE_SCORE
        )
      );
      return;
    }

    const stats =
      buildLeagueStatsByPlayer(events, canonicalMap)?.[canonName] || {};

    scores.push(
      clamp(0, MATCH_PERFORMANCE_BASE +
          buildLeaguePerformanceContribution(stats) *
            PERFORMANCE_ACTION_VALUE,
        MAX_AUTOMATIC_PERFORMANCE_SCORE
      )
    );
  });

  if (!scores.length) return null;

  return round1(
    scores.reduce((sum, score) => sum + score, 0) / scores.length
  );
}

function combineAvailableRatingComponents(components = []) {
  const available = components.filter(
    ({ value, weight }) =>
      value != null &&
      Number.isFinite(Number(value)) &&
      Number(weight) > 0
  );

  const totalWeight = available.reduce(
    (sum, component) => sum + Number(component.weight),
    0
  );

  if (totalWeight <= 0) return null;

  const weightedTotal = available.reduce(
    (sum, component) =>
      sum + Number(component.value) * Number(component.weight),
    0
  );

  return round1(weightedTotal / totalWeight);
}

function buildPeerScore10FromBaseline(baseline) {
  if (!baseline) return null;

  const vals = [
    safeNumber(baseline.attack),
    safeNumber(baseline.defence),
    safeNumber(baseline.playmaking),
    safeNumber(baseline.gk),
  ].filter((v) => v != null);

  if (!vals.length) return null;

  const avg = vals.reduce((a, b) => a + b, 0) / vals.length;
  return clamp(0, 2 * avg, 10);
}


function buildParticipationFromFrozenAppearances(playerAppearances = [], canonicalMap) {
  const out = {};
  const seenDays = new Set();

  const ensure = (canonName) => {
    if (!out[canonName]) {
      out[canonName] = { gamesPlayed: 0, matchDaysPresent: 0 };
    }
    return out[canonName];
  };

  (Array.isArray(playerAppearances) ? playerAppearances : []).forEach((entry, idx) => {
    const raw = entry?.playerName || entry?.shortName || entry?.playerId || "";
    const canon = resolveCanonicalNameFromMap(raw, canonicalMap);
    if (!canon) return;

    const p = ensure(canon);
    const matchesPlayed = Number(entry?.matchesPlayed || 0);
    p.gamesPlayed += matchesPlayed;

    const dayId = String(entry?.matchDayId || entry?.dayId || entry?.createdAtISO || entry?.createdAt || "").trim();
    const key = dayId ? dayId + "|" + safeLower(canon) : "row-" + idx + "|" + safeLower(canon);
    if (!seenDays.has(key) && matchesPlayed > 0) {
      seenDays.add(key);
      p.matchDaysPresent += 1;
    }
  });

  return out;
}

function buildPeerRatingsCanonFromRaw(peerRatingsRaw = {}, canonicalMap) {
  const out = {};
  Object.entries(peerRatingsRaw || {}).forEach(([rawName, val]) => {
    const canon = resolveCanonicalNameFromMap(rawName, canonicalMap);
    if (!canon) return;
    if (!out[canon]) out[canon] = val;
  });
  return out;
}

function normalizeFrozenPlayerCardSnapshotPlayers(snapshotPlayers = {}, canonicalMap = {}) {
  if (!snapshotPlayers || typeof snapshotPlayers !== "object") return {};

  const out = {};

  Object.entries(snapshotPlayers).forEach(([rawName, rawCard]) => {
    if (!rawCard || typeof rawCard !== "object") return;

    const canon = resolveCanonicalNameFromMap(
      rawCard.name || rawCard.displayName || rawCard.playerName || rawName,
      canonicalMap
    );

    if (!canon) return;

    out[canon] = {
      goals: Number(rawCard.goals || 0),
      assists: Number(rawCard.assists || 0),
      cleanSheets: Number(rawCard.cleanSheets || 0),
      gkCleanSheets: Number(rawCard.gkCleanSheets || 0),
      defCleanSheets: Number(rawCard.defCleanSheets || 0),
      points: Number(rawCard.points || 0),
      rawStatsScore: Number(rawCard.rawStatsScore || rawCard.points || 0),
      statsScore10: rawCard.statsScore10 != null ? round1(rawCard.statsScore10) : 0,
      gamesPlayed: Number(rawCard.gamesPlayed || 0),
      matchDaysPresent: Number(rawCard.matchDaysPresent || 0),
      overall: rawCard.overall != null ? round1(rawCard.overall) : 0,
      form: rawCard.formScore10 != null
        ? round1(rawCard.formScore10)
        : rawCard.form != null
          ? round1(rawCard.form)
          : null,
      peerScore10: rawCard.peerScore10 != null ? round1(rawCard.peerScore10) : null,
      attackAvg: rawCard.attackAvg != null ? round1(rawCard.attackAvg) : null,
      defenceAvg: rawCard.defenceAvg != null ? round1(rawCard.defenceAvg) : null,
      playmakingAvg: rawCard.playmakingAvg != null ? round1(rawCard.playmakingAvg) : null,
      gkAvg: rawCard.gkAvg != null ? round1(rawCard.gkAvg) : null,
      teamName: rawCard.teamName || "",
    };
  });

  return out;
}

function buildExactRenderedSnapshotFromPlayers(players = [], activeSeasonId = null) {
  const snapshotPlayers = {};

  (Array.isArray(players) ? players : []).forEach((p) => {
    if (!p?.name && !p?.displayName) return;
    const key = p.name || p.displayName;
    snapshotPlayers[key] = {
      name: p.name || p.displayName || key,
      displayName: p.displayName || p.name || key,
      teamName: p.teamName || "",
      goals: Number(p.goals || 0),
      assists: Number(p.assists || 0),
      gkCleanSheets: Number(p.gkCleanSheets || 0),
      defCleanSheets: Number(p.defCleanSheets || 0),
      points: Number(p.points || 0),
      gamesPlayed: Number(p.gamesPlayed || 0),
      matchDaysPresent: Number(p.matchDaysPresent || 0),
      statsScore10: p.statsScore10 != null ? round1(p.statsScore10) : 0,
      formScore10: p.formScore10 != null ? round1(p.formScore10) : null,
      peerScore10: p.peerScore10 != null ? round1(p.peerScore10) : null,
      attackAvg: p.attackAvg != null ? round1(p.attackAvg) : null,
      defenceAvg: p.defenceAvg != null ? round1(p.defenceAvg) : null,
      playmakingAvg: p.playmakingAvg != null ? round1(p.playmakingAvg) : null,
      gkAvg: p.gkAvg != null ? round1(p.gkAvg) : null,
      overall: p.overall != null ? round1(p.overall) : 0,
    };
  });

  return {
    createdAt: new Date().toISOString(),
    seasonId: activeSeasonId || "",
    source: "player_card_page_exact_rendered_snapshot",
    players: snapshotPlayers,
  };
}

function buildCarrySnapshotsFromFrozenSnapshot(snapshot, canonicalMap, baselinesBySeason) {
  if (!snapshot || typeof snapshot !== "object") return {};

  const exactPlayers = normalizeFrozenPlayerCardSnapshotPlayers(
    snapshot?.players || snapshot?.playerCards || {},
    canonicalMap
  );

  if (Object.keys(exactPlayers || {}).length > 0) {
    return exactPlayers;
  }

  const seasonId = String(snapshot?.seasonId || "").trim();
  const events = Array.isArray(snapshot?.events) ? snapshot.events : [];
  const statsByPlayer = buildLeagueStatsByPlayer(events, canonicalMap);
  const participationByPlayer = buildParticipationFromFrozenAppearances(snapshot?.playerAppearances || [], canonicalMap);
  const baselinesForSeason = baselinesBySeason[seasonId] || baselinesBySeason.UNKNOWN_SEASON || {};
  const peerRatingsCanon = buildPeerRatingsCanonFromRaw(snapshot?.peerRatingsByPlayer || {}, canonicalMap);

  const allNames = new Set([
    ...Object.keys(statsByPlayer || {}),
    ...Object.keys(participationByPlayer || {}),
    ...Object.keys(baselinesForSeason || {}),
    ...Object.keys(peerRatingsCanon || {}),
  ]);

  let maxRaw = 0;
  let maxPpg = 0;
  Object.entries(statsByPlayer || {}).forEach(([canonName, p]) => {
    if (p.rawStatsScore > maxRaw) maxRaw = p.rawStatsScore;
    const gp = Number(participationByPlayer?.[canonName]?.gamesPlayed || 0);
    const ppg = gp > 0 ? p.points / gp : 0;
    if (ppg > maxPpg) maxPpg = ppg;
  });
  if (maxRaw <= 0) maxRaw = 1;
  if (maxPpg <= 0) maxPpg = 1;

  const out = {};
  allNames.forEach((canonName) => {
    if (!canonName) return;
    const stats = statsByPlayer[canonName] || { goals: 0, assists: 0, cleanSheets: 0, gkCleanSheets: 0, defCleanSheets: 0, points: 0, rawStatsScore: 0 };
    const participation = participationByPlayer[canonName] || { gamesPlayed: 0, matchDaysPresent: 0 };
    const peer = peerRatingsCanon[canonName] || null;
    const baseline = baselinesForSeason[canonName] || null;

    const squadAttackAvg = peer ? safeNumber(peer.attackAvg) : null;
    const squadDefenceAvg = peer ? safeNumber(peer.defenceAvg) : null;
    const squadPlaymakingAvg = peer ? safeNumber(peer.playmakingAvg ?? peer.playmakerAvg ?? peer.passingAvg) : null;
    const squadGkAvg = peer ? safeNumber(peer.gkAvg) : null;

    const adminAttack = baseline ? safeNumber(baseline.attack) : null;
    const adminDefence = baseline ? safeNumber(baseline.defence) : null;
    const adminPlaymaking = baseline ? safeNumber(baseline.playmaking) : null;
    const adminGk = baseline ? safeNumber(baseline.gk) : null;

    const attackAvg = blendPeerValue(adminAttack, squadAttackAvg);
    const defenceAvg = blendPeerValue(adminDefence, squadDefenceAvg);
    const playmakingAvg = blendPeerValue(adminPlaymaking, squadPlaymakingAvg);
    const gkAvg = blendPeerValue(adminGk, squadGkAvg);

    let peerScore10 = null;
    const validVals = [attackAvg, defenceAvg, playmakingAvg, gkAvg].filter((v) => v != null);
    if (validVals.length > 0) {
      const avgAttr = validVals.reduce((a, b) => a + b, 0) / validVals.length;
      peerScore10 = clamp(0, 2 * avgAttr, 10);
    }

    const gamesPlayed = Number(participation.gamesPlayed || 0);
    const pointsPerGame = gamesPlayed > 0 ? stats.points / gamesPlayed : 0;
    const statsScore10 = clamp(0, (stats.rawStatsScore / maxRaw) * 10, 10);
    const ppgScore10 = clamp(0, (pointsPerGame / maxPpg) * 10, 10);

    let visibleForm = null;
    let visibleOverall = 0;
    if (gamesPlayed > 0) {
      const rawForm = peerScore10 != null ? round1(ppgScore10 * 0.55 + peerScore10 * 0.45) : round1(ppgScore10);
      const rawOverall = peerScore10 != null ? round1(statsScore10 * 0.4 + peerScore10 * 0.3 + rawForm * 0.3) : round1(statsScore10 * 0.65 + rawForm * 0.35);
      visibleForm = applyScoreFloor(rawForm);
      visibleOverall = applyScoreFloor(rawOverall);
    } else {
      visibleForm = peerScore10 != null ? applyScoreFloor(peerScore10) : null;
      visibleOverall = peerScore10 != null ? applyScoreFloor(peerScore10) : 0;
    }

    out[canonName] = {
      goals: Number(stats.goals || 0),
      assists: Number(stats.assists || 0),
      cleanSheets: Number(stats.cleanSheets || 0),
      gkCleanSheets: Number(stats.gkCleanSheets || 0),
      defCleanSheets: Number(stats.defCleanSheets || 0),
      points: Number(stats.points || 0),
      rawStatsScore: Number(stats.rawStatsScore || 0),
      statsScore10: round1(statsScore10),
      gamesPlayed,
      matchDaysPresent: Number(participation.matchDaysPresent || 0),
      overall: round1(visibleOverall),
      form: visibleForm != null ? round1(visibleForm) : null,
      peerScore10: peerScore10 != null ? round1(peerScore10) : null,
      attackAvg,
      defenceAvg,
      playmakingAvg,
      gkAvg,
    };
  });
  return out;
}

function buildCarrySnapshotsForPreviousSeason(previousSeason, canonicalMap, baselinesBySeason) {
  if (!previousSeason) return {};

  const seasonId = String(previousSeason?.seasonId || "").trim();
  const events = collectSeasonEvents(previousSeason);
  const statsByPlayer = buildLeagueStatsByPlayer(events, canonicalMap);
  const participationByPlayer = buildParticipationForSeason(previousSeason, canonicalMap);
  const baselinesForSeason =
    baselinesBySeason[seasonId] || baselinesBySeason.UNKNOWN_SEASON || {};

  const allNames = new Set([
    ...Object.keys(statsByPlayer || {}),
    ...Object.keys(participationByPlayer || {}),
    ...Object.keys(baselinesForSeason || {}),
  ]);

  let maxRaw = 0;
  let maxPpg = 0;

  Object.entries(statsByPlayer || {}).forEach(([canonName, p]) => {
    if (p.rawStatsScore > maxRaw) maxRaw = p.rawStatsScore;
    const gp = Number(participationByPlayer?.[canonName]?.gamesPlayed || 0);
    const ppg = gp > 0 ? p.points / gp : 0;
    if (ppg > maxPpg) maxPpg = ppg;
  });

  if (maxRaw <= 0) maxRaw = 1;
  if (maxPpg <= 0) maxPpg = 1;

  const out = {};

  allNames.forEach((canonName) => {
    if (!canonName) return;

    const stats = statsByPlayer[canonName] || {
      goals: 0,
      assists: 0,
      cleanSheets: 0,
      gkCleanSheets: 0,
      defCleanSheets: 0,
      points: 0,
      rawStatsScore: 0,
    };

    const participation = participationByPlayer[canonName] || {
      gamesPlayed: 0,
      matchDaysPresent: 0,
    };

    const gamesPlayed = Number(participation.gamesPlayed || 0);
    const pointsPerGame = gamesPlayed > 0 ? stats.points / gamesPlayed : 0;
    const statsScore10 = clamp(0, (stats.rawStatsScore / maxRaw) * 10, 10);
    const peerScore10 = buildPeerScore10FromBaseline(baselinesForSeason[canonName]);

    let visibleForm = null;
    let visibleOverall = 0;

    if (gamesPlayed > 0) {
      const rawForm =
        peerScore10 != null
          ? round1((pointsPerGame / maxPpg) * 10 * 0.55 + peerScore10 * 0.45)
          : round1((pointsPerGame / maxPpg) * 10);

      const rawOverall =
        peerScore10 != null
          ? round1(statsScore10 * 0.4 + peerScore10 * 0.3 + rawForm * 0.3)
          : round1(statsScore10 * 0.65 + rawForm * 0.35);

      visibleForm = applyScoreFloor(rawForm);
      visibleOverall = applyScoreFloor(rawOverall);
    } else {
      visibleForm = peerScore10 != null ? applyScoreFloor(peerScore10) : null;
      visibleOverall = peerScore10 != null ? applyScoreFloor(peerScore10) : 0;
    }

    out[canonName] = {
      goals: Number(stats.goals || 0),
      assists: Number(stats.assists || 0),
      cleanSheets: Number(stats.cleanSheets || 0),
      gkCleanSheets: Number(stats.gkCleanSheets || 0),
      defCleanSheets: Number(stats.defCleanSheets || 0),
      points: Number(stats.points || 0),
      rawStatsScore: Number(stats.rawStatsScore || 0),
      statsScore10: round1(statsScore10),
      gamesPlayed,
      matchDaysPresent: Number(participation.matchDaysPresent || 0),
      overall: round1(visibleOverall),
      form: visibleForm != null ? round1(visibleForm) : null,
    };
  });

  return out;
}

function buildTeamStandingsFromResults(results = [], teamsSnapshot = []) {
  const standings = {};

  (teamsSnapshot || []).forEach((t) => {
    if (!t?.id) return;
    standings[t.id] = {
      teamId: t.id,
      name: t.label || "",
      points: 0,
      goalDiff: 0,
      goalsFor: 0,
      played: 0,
    };
  });

  (results || []).forEach((r) => {
    const a = standings[r?.teamAId];
    const b = standings[r?.teamBId];
    if (!a || !b) return;

    const gA = Number(r?.goalsA || 0);
    const gB = Number(r?.goalsB || 0);

    a.played += 1;
    b.played += 1;

    a.goalsFor += gA;
    b.goalsFor += gB;

    a.goalDiff += gA - gB;
    b.goalDiff += gB - gA;

    if (r?.isDraw) {
      a.points += 1;
      b.points += 1;
    } else if (r?.winnerId === r?.teamAId) {
      a.points += 3;
    } else if (r?.winnerId === r?.teamBId) {
      b.points += 3;
    }
  });

  return Object.values(standings).sort((x, y) => {
    if (y.points !== x.points) return y.points - x.points;
    if (y.goalDiff !== x.goalDiff) return y.goalDiff - x.goalDiff;
    if (y.goalsFor !== x.goalsFor) return y.goalsFor - x.goalsFor;
    return String(x.name || "").localeCompare(String(y.name || ""));
  });
}

function collectResultsFromMatchDayHistory(history = []) {
  return (history || []).flatMap((day) =>
    Array.isArray(day?.results) ? day.results : []
  );
}

function collectCurrentLiveResults(mainData = {}, activeSeason = null) {
  const state = mainData?.state || {};

  const candidates = [
    state.results,
    state.currentResults,
    state.matchResults,
    mainData.results,
    mainData.currentResults,
    mainData.matchResults,
    activeSeason?.results,
    activeSeason?.currentResults,
    state.currentMatchDay?.results,
    mainData.currentMatchDay?.results,
  ];

  for (const arr of candidates) {
    if (Array.isArray(arr) && arr.length > 0) return arr;
  }

  return [];
}

function getCurrentTeamsSnapshot(mainData = {}, activeSeason = null) {
  const state = mainData?.state || {};

  const candidates = [
    activeSeason?.teamsSnapshot,
    activeSeason?.teams,
    state.teams,
    state.currentTeams,
    mainData.teams,
    mainData.currentTeams,
  ];

  for (const arr of candidates) {
    if (Array.isArray(arr) && arr.length > 0) return arr;
  }

  return [];
}

/**
 * Stars represent completed championships, not the live table.
 * The active season is excluded so stars only count completed seasons.
 */
function buildChampionshipStarsByPlayer(mainSnap, canonicalMap, activeSeasonId) {
  if (!mainSnap.exists()) return {};

  const mainData = mainSnap.data() || {};
  const state = mainData.state || {};
  const seasons = Array.isArray(state.seasons) ? state.seasons : [];
  const activeId = String(activeSeasonId || "").trim();

  const stars = {};

  seasons.forEach((season) => {
    const seasonId = String(season?.seasonId || "").trim();

    if (activeId && seasonId === activeId) return;

    const teamsSnapshot =
      Array.isArray(season?.teamsSnapshot) && season.teamsSnapshot.length > 0
        ? season.teamsSnapshot
        : Array.isArray(season?.teams)
          ? season.teams
          : [];

    const results = collectResultsFromMatchDayHistory(
      Array.isArray(season?.matchDayHistory) ? season.matchDayHistory : []
    );

    if (!teamsSnapshot.length || !results.length) return;

    const standings = buildTeamStandingsFromResults(results, teamsSnapshot);
    const winner = standings[0] || null;
    if (!winner) return;

    const championTeam =
      teamsSnapshot.find((t) => String(t?.id || "") === String(winner.teamId || "")) ||
      null;

    const players = Array.isArray(championTeam?.players)
      ? championTeam.players
      : [];

    players.forEach((p) => {
      const raw = typeof p === "string" ? p : p?.name || p?.displayName || "";
      const canon = resolveCanonicalNameFromMap(raw, canonicalMap);
      if (!canon) return;
      stars[canon] = Number(stars[canon] || 0) + 1;
    });
  });

  return stars;
}

function getCarryWeights(matchDaysPresent) {
  const md = Number(matchDaysPresent || 0);

  if (md <= 0) return { prev: 1, current: 0 };
  if (md === 1) return { prev: 0.7, current: 0.3 };
  if (md === 2) return { prev: 0.35, current: 0.65 };
  return { prev: 0, current: 1 };
}


function compareNumberDesc(a, b) {
  return Number(b || 0) - Number(a || 0);
}

function buildTournamentAwardBadges(players = []) {
  const safePlayers = Array.isArray(players) ? players : [];
  const badgesByPlayerId = {};

  if (!safePlayers.length) return badgesByPlayerId;

  const addBadge = (playerId, label) => {
    const key = safeLower(playerId);
    if (!key || !label) return;
    if (!badgesByPlayerId[key]) badgesByPlayerId[key] = [];
    if (!badgesByPlayerId[key].includes(label)) {
      badgesByPlayerId[key].push(label);
    }
  };

  const mvp = [...safePlayers]
    .filter((p) => Number(p?.gamesPlayed || 0) > 0)
    .sort((a, b) => {
      let diff = compareNumberDesc(a.overall, b.overall);
      if (diff !== 0) return diff;

      diff = compareNumberDesc(a.points, b.points);
      if (diff !== 0) return diff;

      diff = compareNumberDesc(a.peerScore10, b.peerScore10);
      if (diff !== 0) return diff;

      diff = compareNumberDesc(a.goals, b.goals);
      if (diff !== 0) return diff;

      diff = compareNumberDesc(a.assists, b.assists);
      if (diff !== 0) return diff;

      return String(a.displayName || a.name || "").localeCompare(
        String(b.displayName || b.name || "")
      );
    })[0];

  if (mvp?.id) addBadge(mvp.id, "MVP 💎");

  const maxGkCleanSheets = Math.max(
    0,
    ...safePlayers.map((p) => Number(p?.gkCleanSheets || 0))
  );

  const gkCandidates = safePlayers
    .map((p) => {
      const gkCleanSheets = Number(p?.gkCleanSheets || 0);
      const gkAvg = p?.gkAvg != null ? Number(p.gkAvg) : null;
      const hasKeeperEvidence = gkCleanSheets > 0 || gkAvg != null;

      const cleanSheetScore10 =
        maxGkCleanSheets > 0
          ? clamp(0, (gkCleanSheets / maxGkCleanSheets) * 10, 10)
          : 0;
      const gkPeerScore10 = gkAvg != null ? clamp(0, gkAvg * 2, 10) : 0;

      return {
        ...p,
        gkAwardScore: hasKeeperEvidence
          ? round1(cleanSheetScore10 * 0.5 + gkPeerScore10 * 0.5)
          : 0,
        gkCleanSheets,
        gkPeerScore10,
      };
    })
    .filter((p) => Number(p?.gamesPlayed || 0) > 0 && p.gkAwardScore > 0);

  const bestKeeper = [...gkCandidates].sort((a, b) => {
    let diff = compareNumberDesc(a.gkAwardScore, b.gkAwardScore);
    if (diff !== 0) return diff;

    diff = compareNumberDesc(a.gkCleanSheets, b.gkCleanSheets);
    if (diff !== 0) return diff;

    diff = compareNumberDesc(a.gkPeerScore10, b.gkPeerScore10);
    if (diff !== 0) return diff;

    diff = compareNumberDesc(a.overall, b.overall);
    if (diff !== 0) return diff;

    diff = compareNumberDesc(a.gamesPlayed, b.gamesPlayed);
    if (diff !== 0) return diff;

    return String(a.displayName || a.name || "").localeCompare(
      String(b.displayName || b.name || "")
    );
  })[0];

  if (bestKeeper?.id) addBadge(bestKeeper.id, "GK 🧤");

  return badgesByPlayerId;
}

function getArchivedSessionTimestamp(session = {}) {
  const candidates = [
    session?.completedAtISO,
    session?.createdAt,
    session?.date,
    session?.matchDayId,
    session?.id,
  ];

  for (const candidate of candidates) {
    const timestamp = new Date(candidate || "").getTime();
    if (Number.isFinite(timestamp)) return timestamp;
  }

  return 0;
}

function buildPlayerActivityByName(matchHistory = [], canonicalMap) {
  const out = {};

  (Array.isArray(matchHistory) ? matchHistory : []).forEach((session) => {
    const timestamp = getArchivedSessionTimestamp(session);
    const appearances = Array.isArray(session?.playerAppearances)
      ? session.playerAppearances
      : [];

    appearances.forEach((entry) => {
      if (Number(entry?.matchesPlayed || 0) <= 0) return;

      const rawName =
        entry?.playerName ||
        entry?.shortName ||
        entry?.playerId ||
        "";

      const canonName = resolveCanonicalNameFromMap(
        rawName,
        canonicalMap
      );

      if (!canonName) return;

      const key = safeLower(canonName);

      if (!out[key]) {
        out[key] = {
          hasCurrentSeasonAppearance: true,
          latestAppearanceAt: 0,
        };
      }

      out[key].latestAppearanceAt = Math.max(
        Number(out[key].latestAppearanceAt || 0),
        timestamp
      );
    });
  });

  return out;
}

// ---------------- PAGE ----------------

export function PlayerCardPage({
  fieldCards = null,
  guestPreview = false,
  onlyPlayerNames = null,
  teams,
  matchHistory = [],
  allEvents,
  archivedEvents = [],
  peerRatingsByPlayer,
  playerPhotosByName,
  activeSeasonId = null,
  activeSeasonNo = null,
  finalPlayerCardSnapshot = null,
  activeMatchType = "LEAGUE",
  matchType = "",
  currentMatchType = "",
  statsMode = "",
  onBack,
  activeClubId = "turf-kings",
  activeClub = null,
  isPracticeMode = false,
  dataScope = null,
}) {
  const [cardAudience,setCardAudience] = useState("club");
  const safeActiveClubId = activeClubId || "turf-kings";
  const visitingPlayers=useGuestPlayers(safeActiveClubId,isPracticeMode||guestPreview||fieldCards!==null);
  useEffect(()=>{setCardAudience("club");},[safeActiveClubId]);
  useEffect(()=>{if(!visitingPlayers.length)setCardAudience("club");},[visitingPlayers.length]);

  const footballStateDocRef = () =>
    isPracticeMode
      ? getScopedStateDoc(db, dataScope)
      : getClubStateDoc(db, safeActiveClubId);

  const peerBaselinesCollectionRef = () =>
    isPracticeMode
      ? getScopedPeerRatingBaselinesCollection(db, dataScope)
      : getPeerRatingBaselinesCollection(db, safeActiveClubId);

  const activeClubIdentity = useMemo(
    () => buildClubIdentity(activeClub || { id: safeActiveClubId }),
    [activeClub, safeActiveClubId]
  );
  const isTurfKingsClub = activeClubIdentity.isTurfKings;
  const activeClubName = String(activeClubIdentity.shortName || activeClubIdentity.name || "Club").trim();
  const activeClubWatermarkLogo = (fieldCards !== null ? activeClub?.branding?.logoUrl || activeClub?.logoUrl || activeClub?.logo : "") || activeClubIdentity.transparentLogoUrl || activeClubIdentity.logoUrl || activeClubIdentity.logo;
  const { authUser } = useAuth() || {};
  const user = authUser || null;

  const cardMode = normalizeMode(activeMatchType, matchType, currentMatchType, statsMode);
  const friendlyCardMode = cardMode === "FRIENDLY";

  const authIdentityKey = useMemo(() => {
    const dn = safeLower(user?.displayName || "");
    const em = safeLower(user?.email || "");
    return dn || em || "";
  }, [user]);

  const seasonEvents = useMemo(
    () => [...(archivedEvents || []), ...(allEvents || [])],
    [archivedEvents, allEvents]
  );

  const peerRatingsRaw = peerRatingsByPlayer || {};

  const [playersLoaded, setPlayersLoaded] = useState(false);
  const [nameToCanonical, setNameToCanonical] = useState({});
  const [canonicalToShort, setCanonicalToShort] = useState({});
  const [participationByPlayer, setParticipationByPlayer] = useState({});
  const [participationLoaded, setParticipationLoaded] = useState(false);

  const [baselineByPlayer, setBaselineByPlayer] = useState({});
  const [baselineLoaded, setBaselineLoaded] = useState(false);

  const [cloudPhotosIndex, setCloudPhotosIndex] = useState({});
  const [savingCardId, setSavingCardId] = useState("");
  const cardSaveBusy = useRef(false);
  const [carrySnapshotByPlayer, setCarrySnapshotByPlayer] = useState({});
  const [championshipStarsByPlayer, setChampionshipStarsByPlayer] = useState({});
  const [headerScrolled, setHeaderScrolled] = useState(false);

  const cardRefs = useRef({});
  const longPressTimers = useRef({});
  const pressOrigin = useRef(null);
  useEffect(() => () => Object.values(longPressTimers.current).forEach(window.clearTimeout), []);
  const didHandlePhoneBackRef = useRef(false);
  const canonicalNameCacheRef = useRef({});

  useEffect(() => {
    const handleScroll = () => setHeaderScrolled(window.scrollY > 6);
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // ---------------- LOAD ALL PAGE DATA ----------------
  useEffect(() => {
    let isMounted = true;

    async function loadPageData() {
      if (fieldCards !== null) {
        setPlayersLoaded(true); setParticipationLoaded(true); setBaselineLoaded(true);
        return;
      }
      try {
        setPlayersLoaded(false);
        setParticipationLoaded(false);
        setBaselineLoaded(false);

        const alreadyLoaded =
          playerPhotosByName &&
          Object.keys(playerPhotosByName).length > 20;

        const [playersSnap, mainSnap, baselinesSnap, photosSnap] = await Promise.all([
          // Real-club identity/profile inputs remain authoritative.
          getDocs(getPlayersCollection(db, safeActiveClubId)),

          // Football state is environment-scoped.
          getDoc(footballStateDocRef()),

          // Peer-review baselines are disposable in Practice.
          getDocs(peerBaselinesCollectionRef()),

          // Player photos remain real-club profile input.
          alreadyLoaded
            ? Promise.resolve(null)
            : getDocs(getPlayerPhotosCollection(db, safeActiveClubId)),
        ]);

        if (!isMounted) return;

        const { mapNameToCanon, mapCanonToShort } = buildPlayersRegistry(playersSnap);

        const participation = buildParticipationFromMainDoc(
          mainSnap,
          mapNameToCanon,
          activeSeasonId
        );
        const baselines = buildBaselinesFromSnap(
          baselinesSnap,
          mapNameToCanon,
          activeSeasonId
        );
        const baselinesBySeason = buildBaselinesBySeasonFromSnap(
          baselinesSnap,
          mapNameToCanon
        );
        const cloudPhotos = photosSnap ? buildCloudPhotosIndex(photosSnap) : {};

        const mainData = mainSnap.exists() ? mainSnap.data() || {} : {};
        const seasons = Array.isArray(mainData?.state?.seasons)
          ? mainData.state.seasons
          : [];

        const activeIndex = seasons.findIndex(
          (s) => String(s?.seasonId || "") === String(activeSeasonId || "")
        );

        const previousSeason = activeIndex > 0 ? seasons[activeIndex - 1] : null;

        const carrySnapshotsFromFrozen = buildCarrySnapshotsFromFrozenSnapshot(
          finalPlayerCardSnapshot,
          mapNameToCanon,
          baselinesBySeason
        );

        const carrySnapshots = isPracticeMode
          ? {}
          : Object.keys(carrySnapshotsFromFrozen || {}).length > 0
            ? carrySnapshotsFromFrozen
            : buildCarrySnapshotsForPreviousSeason(
                previousSeason,
                mapNameToCanon,
                baselinesBySeason
              );

        const starsByPlayer = isPracticeMode
          ? {}
          : buildChampionshipStarsByPlayer(
              mainSnap,
              mapNameToCanon,
              activeSeasonId
            );

        canonicalNameCacheRef.current = {};

        setNameToCanonical(mapNameToCanon);
        setCanonicalToShort(mapCanonToShort);
        setParticipationByPlayer(participation);
        setBaselineByPlayer(baselines);
        setCloudPhotosIndex(cloudPhotos);
        setCarrySnapshotByPlayer(carrySnapshots);
        setChampionshipStarsByPlayer(starsByPlayer);

        setPlayersLoaded(true);
        setParticipationLoaded(true);
        setBaselineLoaded(true);
      } catch (err) {
        console.error("Failed to load PlayerCardPage data:", err);

        if (!isMounted) return;

        canonicalNameCacheRef.current = {};
        setNameToCanonical({});
        setCanonicalToShort({});
        setParticipationByPlayer({});
        setBaselineByPlayer({});
        setCloudPhotosIndex({});
        setCarrySnapshotByPlayer({});
        setChampionshipStarsByPlayer({});

        setPlayersLoaded(true);
        setParticipationLoaded(true);
        setBaselineLoaded(true);
      }
    }

    loadPageData();

    return () => {
      isMounted = false;
    };
  }, [
    fieldCards,
    activeSeasonId,
    finalPlayerCardSnapshot,
    safeActiveClubId,
    isPracticeMode,
    dataScope,
  ]);

  const resolveCanonicalName = useCallback(
    (rawName) => {
      const rawKey = String(rawName || "");
      if (!rawKey) return "";

      const cached = canonicalNameCacheRef.current[rawKey];
      if (cached) return cached;

      const resolved = resolveCanonicalNameFromMap(rawName, nameToCanonical);
      canonicalNameCacheRef.current[rawKey] = resolved;
      return resolved;
    },
    [nameToCanonical]
  );

  const resolveShortDisplay = useCallback(
    (canonicalFullName) => {
      const key = safeLower(canonicalFullName);
      return canonicalToShort[key] || canonicalFullName;
    },
    [canonicalToShort]
  );

  const mergedPhotoIndex = useMemo(() => {
    const idx = {};

    const addPhotoKey = (key, url) => {
      const k = safeLower(key);
      if (!k || !url) return;
      if (!idx[k]) idx[k] = url;
    };

    Object.entries(playerPhotosByName || {}).forEach(([k, url]) => {
      addPhotoKey(k, url);
      addPhotoKey(slugFromName(k), url);
      addPhotoKey(firstNameOf(k), url);
    });

    Object.entries(cloudPhotosIndex || {}).forEach(([k, url]) => {
      addPhotoKey(k, url);
    });

    (teams || []).forEach((t) => {
      if (t?.playerPhotos) {
        Object.entries(t.playerPhotos).forEach(([k, url]) => {
          addPhotoKey(k, url);
          addPhotoKey(slugFromName(k), url);
          addPhotoKey(firstNameOf(k), url);
        });
      }

      (t?.players || []).forEach((p) => {
        if (p && typeof p === "object") {
          const nm = p.name || p.displayName || "";
          if (nm && p.photoUrl) {
            addPhotoKey(nm, p.photoUrl);
            addPhotoKey(slugFromName(nm), p.photoUrl);
            addPhotoKey(firstNameOf(nm), p.photoUrl);
          }
        }
      });
    });

    return idx;
  }, [playerPhotosByName, cloudPhotosIndex, teams]);

  const getPlayerPhoto = useCallback(
    (canonicalFullName, shortName = "") => {
      const candidates = [];

      const cn = toTitleCase(canonicalFullName || "");
      const sn = toTitleCase(shortName || "");

      if (cn) candidates.push(cn);
      if (sn && sn !== cn) candidates.push(sn);

      const fn1 = firstNameOf(cn);
      const fn2 = firstNameOf(sn);
      if (fn1) candidates.push(fn1);
      if (fn2 && fn2 !== fn1) candidates.push(fn2);

      if (cn) candidates.push(slugFromName(cn));
      if (sn) candidates.push(slugFromName(sn));

      for (const c of candidates) {
        const k = safeLower(c);
        if (k && mergedPhotoIndex[k]) return mergedPhotoIndex[k];
      }

      return null;
    },
    [mergedPhotoIndex]
  );

  // ---------------- EVENTS / STATS ----------------
  const uniqueEvents = useMemo(() => dedupeEvents(seasonEvents), [seasonEvents]);

  const peerRatingsCanon = useMemo(() => {
    const out = {};
    Object.entries(peerRatingsRaw || {}).forEach(([rawName, val]) => {
      const canon = resolveCanonicalName(rawName);
      if (!canon) return;
      if (!out[canon]) out[canon] = val;
    });
    return out;
  }, [peerRatingsRaw, resolveCanonicalName]);

  const leagueStatsByPlayer = useMemo(() => {
    return buildLeagueStatsByPlayer(uniqueEvents, nameToCanonical);
  }, [uniqueEvents, nameToCanonical]);

  const friendlyStatsByPlayer = useMemo(() => {
    return buildFriendlyStatsByPlayer(uniqueEvents, teams, nameToCanonical);
  }, [uniqueEvents, teams, nameToCanonical]);

  // Important: ratings are intentionally NOT mode-switched.
  // Mode changes only alter the card wording/stat fields shown.
  const ratingStatsByPlayer = useMemo(() => {
    return combineRatingStats(leagueStatsByPlayer, friendlyStatsByPlayer);
  }, [leagueStatsByPlayer, friendlyStatsByPlayer]);

  const activeSeasonHasStarted = useMemo(() => {
    if ((uniqueEvents || []).length > 0) return true;

    return Object.values(participationByPlayer || {}).some((p) => {
      return (
        Number(p?.gamesPlayed || 0) > 0 ||
        Number(p?.matchDaysPresent || 0) > 0
      );
    });
  }, [uniqueEvents, participationByPlayer]);

  const playerTeamMap = useMemo(() => {
    const map = {};

    const identityKey = (value) =>
      String(value || "")
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "");

    (teams || []).forEach((t) => {
      const embeddedIdentity =
        t?.teamIdentity ||
        t?.identity ||
        t?.clubIdentity ||
        null;

      const teamKeys = new Set(
        [
          t?.id,
          t?.teamId,
          t?.label,
          t?.name,
          t?.shortName,
          t?.abbr,
          embeddedIdentity?.id,
          embeddedIdentity?.name,
          embeddedIdentity?.shortName,
          embeddedIdentity?.abbr,
        ]
          .map(identityKey)
          .filter(Boolean)
      );

      const canonicalIdentity =
        (FANM_PRO_CLUBS || []).find((identity) =>
          [
            identity?.id,
            identity?.clubId,
            identity?.name,
            identity?.shortName,
            identity?.abbr,
            identity?.code,
          ]
            .map(identityKey)
            .filter(Boolean)
            .some((key) => teamKeys.has(key))
        ) || null;

      const identity =
        canonicalIdentity ||
        embeddedIdentity ||
        t;

      const badgeUrl =
        identity?.fantasyLogo32 ||
        identity?.logo32 ||
        identity?.badge ||
        identity?.badgeUrl ||
        identity?.logo ||
        "";

      const teamName =
        t?.label ||
        t?.name ||
        identity?.name ||
        "—";

      (t.players || []).forEach((p) => {
        const raw = getPlayerRawName(p);
        const canon = resolveCanonicalName(raw);

        if (canon && !map[canon]) {
          map[canon] = {
            teamName,
            badgeUrl,
          };
        }
      });
    });

    return map;
  }, [teams, resolveCanonicalName]);

  const activeClubPlayerNames = useMemo(() => {
    return new Set(
      Object.values(nameToCanonical || {})
        .map((name) => String(name || "").trim())
        .filter(Boolean)
    );
  }, [nameToCanonical]);

  const allowFallbackPlayers =
    safeActiveClubId === "turf-kings" ||
    activeClubPlayerNames.size > 0;

  const playersWithRatings = useMemo(() => {
    if (fieldCards !== null) return fieldCards;
    const allNames = new Set([
      ...Object.keys(ratingStatsByPlayer || {}),
      ...Object.keys(leagueStatsByPlayer || {}),
      ...Object.keys(friendlyStatsByPlayer || {}),
      ...Object.keys(peerRatingsCanon || {}),
      ...Object.keys(participationByPlayer || {}),
      ...Object.keys(baselineByPlayer || {}),
      ...Object.keys(carrySnapshotByPlayer || {}),
      ...Object.keys(championshipStarsByPlayer || {}),
    ]);

    (teams || []).forEach((t) => {
      (t.players || []).forEach((p) => {
        const raw = getPlayerRawName(p);
        const canon = resolveCanonicalName(raw);
        if (canon) allNames.add(canon);
      });
    });

    let maxRaw = 0;
    let maxPpg = 0;

    Object.entries(ratingStatsByPlayer || {}).forEach(([canonName, p]) => {
      if (p.rawStatsScore > maxRaw) maxRaw = p.rawStatsScore;

      const gp = Number(participationByPlayer?.[canonName]?.gamesPlayed || 0);
      const ppg = gp > 0 ? p.points / gp : p.points;
      if (ppg > maxPpg) maxPpg = ppg;
    });

    if (maxRaw <= 0) maxRaw = 1;
    if (maxPpg <= 0) maxPpg = 1;

    const out = [];

    allNames.forEach((canonName) => {
      if (!canonName) return;
      if (
        allowFallbackPlayers &&
        activeClubPlayerNames.size > 0 &&
        !activeClubPlayerNames.has(canonName)
      ) {
        return;
      }

      if (
        !allowFallbackPlayers &&
        activeClubPlayerNames.size === 0
      ) {
        return;
      }

      const ratingStats = ratingStatsByPlayer[canonName] || {
        points: 0,
        rawStatsScore: 0,
      };

      const leagueStats = leagueStatsByPlayer[canonName] || {
        goals: 0,
        assists: 0,
        cleanSheets: 0,
        gkCleanSheets: 0,
        defCleanSheets: 0,
        points: 0,
        rawStatsScore: 0,
      };

      const friendlyStats = friendlyStatsByPlayer[canonName] || {
        goals: 0,
        assists: 0,
        shibobos: 0,
        cleanMinutes: 0,
        cleanSheetPm: 0,
        defensiveBlocks: 0,
        defensive7MinSupportBlocks: 0,
        friendlyRatingPoints: 0,
        minutesPlayed: 60,
        points: 0,
      };

      const visibleStats = friendlyCardMode ? friendlyStats : leagueStats;

      const peer = peerRatingsCanon[canonName] || null;
      const baseline = baselineByPlayer[canonName] || null;
      const carry = carrySnapshotByPlayer[canonName] || null;

      const participation = participationByPlayer[canonName] || {
        gamesPlayed: 0,
        matchDaysPresent: 0,
      };

      const gamesPlayed = Number(participation.gamesPlayed || 0);
      const matchDaysPresent = Number(participation.matchDaysPresent || 0);

      const statsScore10 = buildSeasonStatsScoreForPlayer({
        matchHistory,
        mode: cardMode,
        canonName,
        canonicalMap: nameToCanonical,
      });

      const squadAttackAvg = peer
        ? safeNumber(
            peer.attackAvg ??
              peer.attack ??
              peer.attackingAvg ??
              peer.attacking ??
              peer.attackRating
          )
        : null;

      const squadDefenceAvg = peer
        ? safeNumber(
            peer.defenceAvg ??
              peer.defenseAvg ??
              peer.defence ??
              peer.defense ??
              peer.defendingAvg ??
              peer.defending ??
              peer.defenceRating ??
              peer.defenseRating
          )
        : null;

      const squadPlaymakingAvg = peer
        ? safeNumber(
            peer.playmakingAvg ??
              peer.playmakerAvg ??
              peer.playmaking ??
              peer.playmaker ??
              peer.passingAvg ??
              peer.passing ??
              peer.plyAvg ??
              peer.ply ??
              peer.creativityAvg ??
              peer.creativity
          )
        : null;

      const squadGkAvg = peer
        ? safeNumber(
            peer.gkAvg ??
              peer.goalkeeperAvg ??
              peer.keeperAvg ??
              peer.gk ??
              peer.goalkeeper ??
              peer.keeper
          )
        : null;

      const adminAttack = baseline ? safeNumber(baseline.attack) : null;
      const adminDefence = baseline ? safeNumber(baseline.defence) : null;
      const adminPlaymaking = baseline ? safeNumber(baseline.playmaking) : null;
      const adminGk = baseline ? safeNumber(baseline.gk) : null;

      const attackAvg = blendPeerValue(adminAttack, squadAttackAvg);
      const defenceAvg = blendPeerValue(adminDefence, squadDefenceAvg);
      const playmakingAvg = blendPeerValue(adminPlaymaking, squadPlaymakingAvg);
      const gkAvg = blendPeerValue(adminGk, squadGkAvg);

      const baselineValues = [
        adminAttack,
        adminDefence,
        adminPlaymaking,
        adminGk,
      ].filter((value) => value != null);

      const baselineScore10 =
        baselineValues.length > 0
          ? clamp(
              0,
              2 *
                (
                  baselineValues.reduce((sum, value) => sum + value, 0) /
                  baselineValues.length
                ),
              10
            )
          : null;

      const squadValues = [
        squadAttackAvg,
        squadDefenceAvg,
        squadPlaymakingAvg,
        squadGkAvg,
      ].filter((value) => value != null);

      const genuinePeerScore10 =
        squadValues.length > 0
          ? clamp(
              0,
              2 *
                (
                  squadValues.reduce((sum, value) => sum + value, 0) /
                  squadValues.length
                ),
              10
            )
          : null;

      // Until a player has genuine Peer evidence, Baseline fills
      // the Peer component. Missing evidence never becomes zero.
      const peerScore10 =
        genuinePeerScore10 != null
          ? genuinePeerScore10
          : baselineScore10;

      const recentFormScore10 = buildRecentFormScoreForPlayer({
        matchHistory,
        mode: cardMode,
        canonName,
        canonicalMap: nameToCanonical,
      });

      const currentVisibleForm = recentFormScore10;

      const currentVisibleOverall =
        combineAvailableRatingComponents([
          { value: baselineScore10, weight: 40 },
          { value: peerScore10, weight: 25 },
          { value: recentFormScore10, weight: 25 },
          { value: statsScore10, weight: 10 },
        ]) ?? 0;

      // Bragging-rights carryover:
      // Keep previous-season stats/ratings visible only before the first
      // game/event of the new active season. Once the new season starts,
      // the previous season is forgotten for the card display.
      const shouldUseCarry = !!carry && !activeSeasonHasStarted;

      const visibleForm = shouldUseCarry && carry?.form != null
        ? round1(carry.form)
        : currentVisibleForm;

      const visibleOverall = shouldUseCarry && carry?.overall != null
        ? round1(carry.overall)
        : currentVisibleOverall;

      const displayGoals = shouldUseCarry
        ? Number(carry.goals || 0)
        : Number(visibleStats.goals || 0);

      const displayAssists = shouldUseCarry
        ? Number(carry.assists || 0)
        : Number(visibleStats.assists || 0);

      const displayGkCleanSheets = shouldUseCarry
        ? Number(carry.gkCleanSheets || 0)
        : Number(visibleStats.gkCleanSheets || 0);

      const displayDefCleanSheets = shouldUseCarry
        ? Number(carry.defCleanSheets || 0)
        : Number(visibleStats.defCleanSheets || 0);

      const displayPoints = shouldUseCarry
        ? Number(carry.points || 0)
        : Number(visibleStats.points || 0);
      const displayGamesPlayed = shouldUseCarry
        ? Number(carry.gamesPlayed || 0)
        : gamesPlayed;
      const displayStatsScore10 = shouldUseCarry && carry?.statsScore10 != null
        ? round1(carry.statsScore10)
        : (statsScore10 != null ? round1(statsScore10) : 0);

      const displayPeerScore10 = shouldUseCarry && carry?.peerScore10 != null
        ? round1(carry.peerScore10)
        : (peerScore10 != null ? round1(peerScore10) : null);
      const displayAttackAvg = shouldUseCarry && carry?.attackAvg != null
        ? round1(carry.attackAvg)
        : attackAvg;
      const displayDefenceAvg = shouldUseCarry && carry?.defenceAvg != null
        ? round1(carry.defenceAvg)
        : defenceAvg;
      const displayPlaymakingAvg = shouldUseCarry && carry?.playmakingAvg != null
        ? round1(carry.playmakingAvg)
        : playmakingAvg;
      const displayGkAvg = shouldUseCarry && carry?.gkAvg != null
        ? round1(carry.gkAvg)
        : gkAvg;

      const styleLabel = makeStyleLabel(
        displayAttackAvg,
        displayDefenceAvg,
        displayPlaymakingAvg,
        displayGkAvg
      );
      const displayName = canonName;
      const shortName = resolveShortDisplay(canonName);
      const photoUrl = getPlayerPhoto(canonName, shortName);

      const isYou =
        !!authIdentityKey &&
        safeLower(resolveCanonicalName(authIdentityKey)) === safeLower(canonName);

      out.push({
        id: safeLower(canonName),
        name: canonName,
        displayName,
        shortName,
        teamName:
          playerTeamMap[canonName]?.teamName ||
          (friendlyCardMode ? activeClubName : "—"),
        teamBadgeUrl:
          playerTeamMap[canonName]?.badgeUrl ||
          "",
        photoUrl,

        goals: friendlyCardMode && !shouldUseCarry ? valueOrZero(visibleStats.goals) : displayGoals,
        assists: friendlyCardMode && !shouldUseCarry ? valueOrZero(visibleStats.assists) : displayAssists,
        gkCleanSheets:
          friendlyCardMode && !shouldUseCarry
            ? valueOrZero(visibleStats.gkCleanSheets)
            : displayGkCleanSheets,
        defCleanSheets:
          friendlyCardMode && !shouldUseCarry
            ? valueOrZero(visibleStats.defCleanSheets)
            : displayDefCleanSheets,
        cleanMinutes: valueOrZero(visibleStats.cleanMinutes),
        cleanSheetPm: valueOrZero(visibleStats.cleanSheetPm),
        defensiveBlocks: valueOrZero(visibleStats.defensiveBlocks),
        defensive7MinSupportBlocks: valueOrZero(visibleStats.defensive7MinSupportBlocks),
        friendlyMinutes: valueOrZero(visibleStats.minutesPlayed),
        shibobos: valueOrZero(visibleStats.shibobos),
        points:
          friendlyCardMode && !shouldUseCarry
            ? round1(valueOrZero(visibleStats.points))
            : displayPoints,

        gamesPlayed: displayGamesPlayed,
        matchDaysPresent,

        statsScore10: displayStatsScore10,
        formScore10: visibleForm != null ? round1(visibleForm) : null,
        peerScore10: displayPeerScore10,
        attackAvg: displayAttackAvg,
        defenceAvg: displayDefenceAvg,
        playmakingAvg: displayPlaymakingAvg,
        gkAvg: displayGkAvg,
        overall: round1(visibleOverall),
        styleLabel,
        isYou,
        championshipStars: Number(championshipStarsByPlayer[canonName] || 0),
      });
    });

    out.sort((a, b) => {
      if (b.overall !== a.overall) return b.overall - a.overall;

      const aForm = a.formScore10 == null ? -1 : a.formScore10;
      const bForm = b.formScore10 == null ? -1 : b.formScore10;
      if (bForm !== aForm) return bForm - aForm;

      if (b.points !== a.points) return b.points - a.points;
      if (b.goals !== a.goals) return b.goals - a.goals;

      return String(a.displayName || "").localeCompare(String(b.displayName || ""));
    });

    const awardBadgesByPlayerId = !activeSeasonHasStarted
      ? buildTournamentAwardBadges(out)
      : {};

    return out.map((player) => ({
      ...player,
      honorBadges: awardBadgesByPlayerId[player.id] || [],
    }));
  }, [
    fieldCards,
    ratingStatsByPlayer,
    leagueStatsByPlayer,
    friendlyStatsByPlayer,
    peerRatingsCanon,
    baselineByPlayer,
    participationByPlayer,
    playerTeamMap,
    teams,
    authIdentityKey,
    getPlayerPhoto,
    resolveCanonicalName,
    resolveShortDisplay,
    carrySnapshotByPlayer,
    championshipStarsByPlayer,
    friendlyCardMode,
    activeSeasonHasStarted,
    activeClubPlayerNames,
  ]);

  useEffect(() => {
    if (fieldCards !== null || guestPreview) return;
    if (typeof window === "undefined") return;
    if (!activeSeasonId) return;
    if (!playersLoaded || !participationLoaded || !baselineLoaded) return;
    if (!activeSeasonHasStarted) return;
    if (!Array.isArray(playersWithRatings) || playersWithRatings.length === 0) return;

    try {
      const exactSnapshot = buildExactRenderedSnapshotFromPlayers(
        playersWithRatings,
        activeSeasonId
      );

      let seasonSnapshotKey =
        `tk_player_card_snapshot_${activeSeasonId}`;
      let latestSnapshotKey =
        "tk_player_card_snapshot_latest";

      if (isPracticeMode) {
        const practiceSessionId = String(
          dataScope?.practiceSessionId || ""
        ).trim();

        if (!practiceSessionId) {
          console.warn(
            "Practice player-card snapshot skipped: authoritative Practice session ID is missing."
          );
          return;
        }

        const safeStoragePart = (value) =>
          String(value || "")
            .trim()
            .replace(/[^a-zA-Z0-9_-]/g, "_");

        const practicePrefix =
          `tk_player_card_snapshot_practice_` +
          `${safeStoragePart(safeActiveClubId)}_` +
          `${safeStoragePart(practiceSessionId)}`;

        seasonSnapshotKey =
          `${practicePrefix}_${safeStoragePart(activeSeasonId)}`;
        latestSnapshotKey =
          `${practicePrefix}_latest`;
      }

      window.localStorage.setItem(
        seasonSnapshotKey,
        JSON.stringify(exactSnapshot)
      );
      window.localStorage.setItem(
        latestSnapshotKey,
        JSON.stringify(exactSnapshot)
      );
    } catch (err) {
      console.warn("Could not save player-card rendered snapshot:", err);
    }
  }, [
    activeSeasonId,
    activeSeasonHasStarted,
    playersLoaded,
    participationLoaded,
    baselineLoaded,
    playersWithRatings,
    isPracticeMode,
    dataScope,
    safeActiveClubId,
  ]);

  const seasonContextLabel = useMemo(() => {
    const currentLabel = activeSeasonNo ? `Season ${activeSeasonNo}` : activeSeasonId || "Current season";
    const carryNo = Number(finalPlayerCardSnapshot?.seasonNo || 0);
    const carryId = String(finalPlayerCardSnapshot?.seasonId || "").trim();
    const carryLabel = carryNo ? `Season ${carryNo}` : carryId;

    if (!activeSeasonHasStarted && carryLabel) {
      return `${currentLabel} · showing ${carryLabel} card carry-over`;
    }

    return currentLabel;
  }, [activeSeasonNo, activeSeasonId, activeSeasonHasStarted, finalPlayerCardSnapshot]);

  const [teamFilter, setTeamFilter] = useState("ALL");
  const [seasonActivityFilter, setSeasonActivityFilter] =
    useState("CURRENT_SEASON");
  const [attendanceFilter, setAttendanceFilter] =
    useState("THIS_MONTH");
  const [search, setSearch] = useState("");

  useEffect(() => {
    if (friendlyCardMode && teamFilter !== "ALL" && teamFilter !== "Turf Kings") {
      setTeamFilter("ALL");
    }
  }, [friendlyCardMode, teamFilter]);

  const searchLower = useMemo(() => search.trim().toLowerCase(), [search]);

  const playerActivityByName = useMemo(
    () => buildPlayerActivityByName(matchHistory, nameToCanonical),
    [matchHistory, nameToCanonical]
  );

  const playersWithPeriodLeader = useMemo(() => {
    if (fieldCards !== null) return fieldCards;
    const candidates = playersWithRatings
      .map((player) => {
        const canonName = player.name || player.displayName || "";

        const rawFormScore = buildRecentFormScoreForPlayer({
          matchHistory,
          mode: cardMode,
          canonName,
          canonicalMap: nameToCanonical,
          maxScore: Number.POSITIVE_INFINITY,
        });

        return {
          player,
          rawFormScore,
        };
      })
      .filter(({ rawFormScore }) => rawFormScore != null)
      .sort((a, b) => {
        let difference =
          Number(b.rawFormScore || 0) -
          Number(a.rawFormScore || 0);

        if (difference !== 0) return difference;

        difference =
          Number(b.player.assists || 0) -
          Number(a.player.assists || 0);

        if (difference !== 0) return difference;

        const defensiveA =
          Number(a.player.defensiveBlocks || 0) +
          Number(a.player.gkCleanSheets || 0) +
          Number(a.player.defCleanSheets || 0);

        const defensiveB =
          Number(b.player.defensiveBlocks || 0) +
          Number(b.player.gkCleanSheets || 0) +
          Number(b.player.defCleanSheets || 0);

        difference = defensiveB - defensiveA;
        if (difference !== 0) return difference;

        difference =
          Number(b.player.goals || 0) -
          Number(a.player.goals || 0);

        if (difference !== 0) return difference;

        difference =
          Number(b.player.peerScore10 || 0) -
          Number(a.player.peerScore10 || 0);

        if (difference !== 0) return difference;

        return String(
          a.player.displayName || a.player.name || ""
        ).localeCompare(
          String(b.player.displayName || b.player.name || "")
        );
      });

    const leaderId = candidates[0]?.player?.id || null;

    return playersWithRatings.map((player) => {
      if (!leaderId || player.id !== leaderId) return player;

      const previousForm = Number(player.formScore10 || 0);
      const overallIncrease = Math.max(0, 10 - previousForm) * 0.25;

      return {
        ...player,
        form: 10,
        formScore10: 10,
        overall: round1(
          clamp(
            0,
            Number(player.overall || 0) + overallIncrease,
            10
          )
        ),
      };
    });
  }, [
    playersWithRatings,
    matchHistory,
    fieldCards,
    cardMode,
    nameToCanonical,
  ]);

  const filteredPlayers = useMemo(() => {
    const thirtyDaysAgo = Date.now() - 30 * 24 * 60 * 60 * 1000;

    return playersWithPeriodLeader.filter((p) => {
      if(onlyPlayerNames)return onlyPlayerNames.some(name=>safeLower(resolveCanonicalName(name))===safeLower(p.name||p.displayName));
      const playerKey = safeLower(p.name || p.displayName || "");
      const activity = playerActivityByName[playerKey] || null;
      const playedThisSeason = fieldCards !== null ? p.gamesPlayed > 0 :
        activity?.hasCurrentSeasonAppearance === true;
      const playedThisMonth =
        Number(activity?.latestAppearanceAt || 0) >= thirtyDaysAgo;

      if (
        !friendlyCardMode &&
        seasonActivityFilter === "CURRENT_SEASON" &&
        !playedThisSeason
      ) {
        return false;
      }

      if (
        !friendlyCardMode &&
        seasonActivityFilter === "OFF_SEASON" &&
        playedThisSeason
      ) {
        return false;
      }

      if (
        friendlyCardMode &&
        attendanceFilter === "THIS_MONTH" &&
        !playedThisMonth
      ) {
        return false;
      }

      if (
        friendlyCardMode &&
        attendanceFilter === "NO_SHOW" &&
        playedThisMonth
      ) {
        return false;
      }

      if (
        teamFilter !== "ALL" &&
        p.teamName &&
        p.teamName !== teamFilter
      ) {
        return false;
      }

      if (!searchLower) return true;

      const dn = (p.displayName || "").toLowerCase();
      const tn = (p.teamName || "").toLowerCase();

      return dn.includes(searchLower) || tn.includes(searchLower);
    });
  }, [
    playersWithPeriodLeader,
    onlyPlayerNames,
    resolveCanonicalName,
    fieldCards,
    playerActivityByName,
    seasonActivityFilter,
    attendanceFilter,
    teamFilter,
    searchLower,
    friendlyCardMode,
  ]);

  const uniqueTeams = useMemo(() => {
    if (friendlyCardMode) return ["ALL", "Turf Kings"];

    const set = new Set();
    (teams || []).forEach((t) => {
      if (t?.label || (fieldCards !== null && t?.name)) set.add(t.label || t.name);
    });
    return ["ALL", ...Array.from(set)];
  }, [teams, friendlyCardMode, fieldCards]);

  const teamFilterOptions = useMemo(
    () =>
      uniqueTeams.map((teamName) => {
        if (teamName === "ALL") {
          return {
            value: "ALL",
            label: "All teams",
            badgeUrl: "",
          };
        }

        const sourceTeam = (teams || []).find(
          (team) =>
            String(team?.label || team?.name || "")
              .trim()
              .toLowerCase() ===
            String(teamName).trim().toLowerCase()
        );

        const embedded = sourceTeam?.teamIdentity || {};

        const abbreviation = String(
          embedded?.abbr ||
          sourceTeam?.abbrev ||
          sourceTeam?.code ||
          ""
        )
          .trim()
          .toUpperCase();

        const canonical = (FANM_PRO_CLUBS || []).find(
          (identity) =>
            (
              abbreviation &&
              String(identity?.abbr || "")
                .trim()
                .toUpperCase() === abbreviation
            ) ||
            String(identity?.name || "")
              .trim()
              .toLowerCase() ===
              String(teamName).trim().toLowerCase()
        );

        return {
          value: teamName,
          label: teamName,
          badgeUrl:
            canonical?.fantasyLogo32 ||
            canonical?.logo32 ||
            embedded?.fantasyLogo32 ||
            embedded?.logo32 ||
            sourceTeam?.badgeUrl ||
            sourceTeam?.logoUrl ||
            "",
        };
      }),
    [uniqueTeams, teams]
  );

  // ---------------- PHONE BACK BUTTON SUPPORT ----------------
  useEffect(() => {
    if (typeof window === "undefined" || typeof onBack !== "function") return;

    didHandlePhoneBackRef.current = false;

    const stateMarker = {
      tkPage: "player-cards",
      tkTs: Date.now(),
    };

    window.history.pushState(stateMarker, "", window.location.href);

    const handlePopState = () => {
      if (didHandlePhoneBackRef.current) return;
      didHandlePhoneBackRef.current = true;
      onBack();
    };

    window.addEventListener("popstate", handlePopState);

    return () => window.removeEventListener("popstate", handlePopState);
  }, [onBack]);

  async function saveCardImage(player) {
    const node = cardRefs.current[player.id];
    if (!node || cardSaveBusy.current) return;
    cardSaveBusy.current = true;
    try {

      setSavingCardId(player.id);

      const blob = await capturePlayerCard(node);
      const result = await saveFieldExport(blob, `${slugFromName(player.displayName || player.name)}_card.png`, "Player card");
      if (result?.saved && result.location) window.alert(`Player card saved to ${result.location}.`);
    } catch (err) {
      console.error("Failed to save card:", err);
      window.alert(`Could not save this card. ${err?.message || "Please try again."}`);
    } finally {
      const node=cardRefs.current[player.id];if(node)delete node.dataset.exporting;
      cardSaveBusy.current = false;
      setSavingCardId("");
    }
  }

  function startLongPress(player, event) {
    if (event.pointerType === "mouse" || !event.isPrimary || event.target.closest("button,a")) return;
    const {clientX:x,clientY:y}=event;
    pressOrigin.current = {id:player.id,x,y};
    clearLongPress(player.id);
    longPressTimers.current[player.id] = window.setTimeout(() => {
      saveCardImage(player);
    }, 650);
  }

  function clearLongPress(playerId) {
    const t = longPressTimers.current[playerId];
    if (t) {
      window.clearTimeout(t);
      delete longPressTimers.current[playerId];
    }
  }

  function getFormArrow(player) {
    if (player.formScore10 == null) return { symbol: "", color: "transparent" };
    if (player.formScore10 > player.overall) return { symbol: "↑", color: "#22c55e" };
    if (player.formScore10 < player.overall) return { symbol: "↓", color: "#ef4444" };
    return { symbol: "", color: "transparent" };
  }

  const audienceToggle = !guestPreview && !isPracticeMode && fieldCards===null && visitingPlayers.length>0 &&
    <button type="button" className="guest-cards-toggle" aria-pressed={cardAudience==='guests'}
      onClick={()=>setCardAudience(value=>value==='guests'?'club':'guests')}>
      <span aria-hidden="true">✦</span> Guest players · {visitingPlayers.length}
    </button>;

  return (
    <div className="page player-cards-page">
      {fieldCards === null && !guestPreview && <ClubPageRibbon title={<>
                Player cards

              </>} onHome={onBack} meta={<><div
                style={{
                  marginTop: "0.18rem",
                  fontSize: "0.72rem",
                  fontWeight: 800,
                  letterSpacing: "0.08em",
                  textTransform: "uppercase",
                  color: "rgba(255,255,255,0.76)",
                }}
              >
                {seasonContextLabel}
              </div></>}/>}

      <section className="card player-card-filters">
        <div className="player-card-filters-row">
          {!friendlyCardMode && (
            <div className="player-card-filter player-card-filter-view">
              <label>{fieldCards ? "Participation" : "Season"}</label>

            <div
              className="segmented-toggle"
              role="tablist"
              aria-label="Season participation filter"
            >
              <button
                type="button"
                className={
                  seasonActivityFilter === "CURRENT_SEASON"
                    ? "segmented-option active"
                    : "segmented-option"
                }
                onClick={() =>
                  setSeasonActivityFilter("CURRENT_SEASON")
                }
                aria-pressed={
                  seasonActivityFilter === "CURRENT_SEASON"
                }
              >
                Played this season
              </button>

              <button
                type="button"
                className={
                  seasonActivityFilter === "OFF_SEASON"
                    ? "segmented-option active"
                    : "segmented-option"
                }
                onClick={() =>
                  setSeasonActivityFilter("OFF_SEASON")
                }
                aria-pressed={
                  seasonActivityFilter === "OFF_SEASON"
                }
              >
                Off-season
              </button>
            </div>
            </div>
          )}

          {friendlyCardMode && (
            <div className="player-card-filter player-card-filter-view">
              <label>Attendance</label>

            <div
              className="segmented-toggle"
              role="tablist"
              aria-label="Recent attendance filter"
            >
              <button
                type="button"
                className={
                  attendanceFilter === "THIS_MONTH"
                    ? "segmented-option active"
                    : "segmented-option"
                }
                onClick={() => setAttendanceFilter("THIS_MONTH")}
                aria-pressed={attendanceFilter === "THIS_MONTH"}
              >
                Played this month
              </button>

              <button
                type="button"
                className={
                  attendanceFilter === "NO_SHOW"
                    ? "segmented-option active"
                    : "segmented-option"
                }
                onClick={() => setAttendanceFilter("NO_SHOW")}
                aria-pressed={attendanceFilter === "NO_SHOW"}
              >
                No show in a while
              </button>
            </div>
            </div>
          )}

          <div className="player-card-filter">
            <label>Team</label>

            <div
              className="player-card-team-filter-options"
              role="listbox"
              aria-label="Filter Player Cards by team"
            >
              {teamFilterOptions.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  role="option"
                  aria-selected={teamFilter === option.value}
                  className={
                    teamFilter === option.value
                      ? "player-card-team-filter-option active"
                      : "player-card-team-filter-option"
                  }
                  onClick={() => setTeamFilter(option.value)}
                >
                  {option.badgeUrl ? (
                    <img
                      src={option.badgeUrl}
                      alt=""
                      aria-hidden="true"
                      onError={(event) => {
                        event.currentTarget.style.display = "none";
                      }}
                    />
                  ) : (
                    <span
                      className="player-card-team-filter-all"
                      aria-hidden="true"
                    >
                      ◈
                    </span>
                  )}

                  <span>{option.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="player-card-filter">
            <div className="player-card-search-heading"><label>Search</label>{audienceToggle}</div>
            <input
              type="text"
              aria-label="Search by player or team"
              placeholder="Search by player or team"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>
      </section>

      {savingCardId&&<p className="player-card-save-status" role="status">Preparing your player card…</p>}
      <section className="card player-card-grid-card">
        {cardAudience==='guests' && visitingPlayers.length>0 ? (
          <React.Suspense fallback={<p role="status">Loading guest player cards…</p>}><GuestPlayerCards clubId={safeActiveClubId} players={visitingPlayers}/></React.Suspense>
        ) : !playersLoaded || !participationLoaded || !baselineLoaded ? (
          <p className="muted">Loading player cards…</p>
        ) : filteredPlayers.length === 0 ? (
          <p className="muted">
            No players found for these season and attendance filters.
          </p>
        ) : (
          <div className="player-card-grid">
            {filteredPlayers.map((p) => {
              const displayName = p.displayName || p.name || "";
              const formArrow = getFormArrow(p);
              const showForm = p.formScore10 != null;
              const starCount = Number(p.championshipStars || 0);

              return (
                <article
                  key={p.id}
                  ref={(el) => {
                    if (el) cardRefs.current[p.id] = el;
                  }}
                  onDoubleClick={() => saveCardImage(p)}
                  onPointerDown={event => startLongPress(p,event)}
                  onPointerUp={() => clearLongPress(p.id)}
                  onPointerLeave={() => clearLongPress(p.id)}
                  onPointerCancel={() => clearLongPress(p.id)}
                  onPointerMove={event => {
                    const start=pressOrigin.current;
                    if (start?.id===p.id && Math.hypot(event.clientX-start.x,event.clientY-start.y)>10) clearLongPress(p.id);
                  }}
                  onContextMenu={event => event.preventDefault()}
                  className={
                    p.isYou
                      ? "player-card fifa-card player-card-you"
                      : "player-card fifa-card"
                  }
                  style={{
                    cursor: "pointer",
                    WebkitTouchCallout:"none",
                    userSelect:"none",
                    position: "relative",
                    opacity: savingCardId === p.id ? 0.88 : 1,
                    overflow: "hidden",
                  }}
                  title="Tap the glowing logo to save this card."
                >
                  {activeClubWatermarkLogo && (
                    <button type="button" className="player-card-download-badge"
                      style={{position:"absolute",top:"auto",left:"auto",right:"0.8rem",bottom:"1rem",width:"110px",height:"110px",zIndex:3,padding:0,margin:0,border:0,borderRadius:"50%",background:"transparent"}}
                      aria-label={`Download ${displayName} player card`} title="Download player card"
                      disabled={Boolean(savingCardId)}
                      onDoubleClick={event=>event.stopPropagation()}
                      onClick={event=>{event.stopPropagation();clearLongPress(p.id);saveCardImage(p);}}>
                      <img src={activeClubWatermarkLogo} alt="" className="player-card-watermark-logo"/>
                    </button>
                  )}

                  <div style={{ position: "relative", zIndex: 1 }}>
                    <div className="fifa-card-top">
                      <div className="fifa-rating-block">
                        {starCount > 0 ? (
                          <div
                            title={`${starCount} championship title${starCount > 1 ? "s" : ""}`}
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: "0.12rem",
                              marginBottom: "0.18rem",
                              minHeight: "0.95rem",
                              flexWrap: "wrap",
                            }}
                          >
                            {Array.from({ length: starCount }).map((_, idx) => (
                              <span
                                key={`${p.id}-star-${idx}`}
                                style={{
                                  color: "#facc15",
                                  fontSize: "0.82rem",
                                  lineHeight: 1,
                                  textShadow: "0 0 8px rgba(250,204,21,0.45)",
                                }}
                              >
                                ★
                              </span>
                            ))}
                          </div>
                        ) : (
                          <div style={{ minHeight: "0.95rem" }} />
                        )}

                        <div
                          style={{
                            display: "flex",
                            alignItems: "flex-start",
                            gap: "0.28rem",
                          }}
                        >
                          <span className="fifa-rating-score">
                            {p.overall.toFixed(1)}
                          </span>

                          {showForm ? (
                            <sup
                              title={`Form ${p.formScore10.toFixed(1)}/10`}
                              style={{
                                fontSize: "1rem",
                                fontWeight: 900,
                                lineHeight: 1,
                                marginTop: "0.18rem",
                                display: "inline-flex",
                                flexDirection: "column",
                                alignItems: "flex-start",
                                gap: "0.08rem",
                                minWidth: "2.5rem",
                              }}
                            >
                              <span
                                style={{
                                  display: "inline-flex",
                                  alignItems: "center",
                                  gap: "0.14rem",
                                }}
                              >
                                <span style={{ display: "inline-block", minWidth: "0.18rem" }} />
                                <span>{p.formScore10.toFixed(1)}</span>
                                {formArrow.symbol ? (
                                  <span style={{ color: formArrow.color, fontWeight: 900 }}>
                                    {formArrow.symbol}
                                  </span>
                                ) : null}
                              </span>

                              <span
                                style={{
                                  fontSize: "0.52rem",
                                  fontWeight: 800,
                                  letterSpacing: "0.08em",
                                  opacity: 1.2,
                                  paddingLeft: "0.18rem",
                                }}
                              >
                                FORM
                              </span>
                            </sup>
                          ) : null}
                        </div>

                        <span className="fifa-rating-pos">OVERALL</span>
                      </div>

                      <div className="fifa-photo-wrap">
                        {p.photoUrl ? (
                          <img
                            src={p.photoUrl}
                            alt={displayName}
                            className="fifa-photo-img"
                            loading="lazy"
                            decoding="async"
                          />
                        ) : (
                          <span className="fifa-photo-placeholder">
                            {getInitials(displayName)}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="fifa-name-bar">
                      <span className="fifa-name">
                        {displayName}
                        {p.isYou && <span className="you-pill"> • You</span>}
                      </span>
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          gap: "0.45rem",
                          minWidth: 0,
                        }}
                      >
                        <span
                          className="fifa-team"
                          style={{
                            minWidth: 0,
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "0.45rem",
                          }}
                        >
                          {p.teamBadgeUrl ? (
                            <img
                              src={p.teamBadgeUrl}
                              alt=""
                              aria-hidden="true"
                              className="player-card-team-badge"
                              onError={(event) => {
                                event.currentTarget.style.display = "none";
                              }}
                            />
                          ) : null}

                          <span>{p.teamName}</span>
                        </span>

                        {Array.isArray(p.honorBadges) && p.honorBadges.length > 0 ? (
                          <span
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              justifyContent: "flex-end",
                              gap: "0.25rem",
                              flexWrap: "wrap",
                              flexShrink: 0,
                            }}
                          >
                            {p.honorBadges.map((badge) => {
                              const isMvp = badge.includes("MVP");

                              return (
                                <span
                                  key={`${p.id}-${badge}`}
                                  title={isMvp ? "Most Valuable Player" : "Best Keeper"}
                                  style={{
                                    display: "inline-flex",
                                    alignItems: "center",
                                    justifyContent: "center",
                                    padding: "0.12rem 0.36rem",
                                    borderRadius: "999px",
                                    border: isMvp
                                      ? "1px solid rgba(250,204,21,0.62)"
                                      : "1px solid rgba(125,211,252,0.58)",
                                    background: isMvp
                                      ? "linear-gradient(135deg, rgba(250,204,21,0.22), rgba(245,158,11,0.13))"
                                      : "linear-gradient(135deg, rgba(125,211,252,0.18), rgba(59,130,246,0.12))",
                                    color: isMvp ? "#fde68a" : "#bae6fd",
                                    boxShadow: isMvp
                                      ? "0 0 12px rgba(250,204,21,0.16)"
                                      : "0 0 12px rgba(125,211,252,0.14)",
                                    fontSize: "0.56rem",
                                    fontWeight: 950,
                                    letterSpacing: "0.065em",
                                    lineHeight: 1.15,
                                    textTransform: "uppercase",
                                    whiteSpace: "nowrap",
                                  }}
                                >
                                  {badge}
                                </span>
                              );
                            })}
                          </span>
                        ) : null}
                      </div>
                    </div>

                    <div className="fifa-mid-row">
                      <div className="fifa-chip">
                        <span className="chip-label">Stats</span>
                        <span className="chip-value">{p.statsScore10.toFixed(1)}/10</span>
                      </div>
                      <div className="fifa-chip">
                        <span className="chip-label">{fieldCards !== null ? "Club baseline" : "Peer"}</span>
                        <span className="chip-value">
                          {p.peerScore10 != null
                            ? `${p.peerScore10.toFixed(1)}/10`
                            : "Not rated yet"}
                        </span>
                      </div>
                    </div>

                    <div className="fifa-attr-grid">
                      <div className="fifa-attr-cell">
                        <span className="fifa-attr-label">ATT</span>
                        {p.attackAvg != null ? (
                          <>
                            <span className="fifa-attr-value">{p.attackAvg.toFixed(1)}/5</span>
                            <span className="fifa-attr-desc">ATTACK</span>
                          </>
                        ) : (
                          <span className="fifa-attr-desc fifa-attr-unrated">{fieldCards !== null ? "Not assessed" : "No votes yet"}</span>
                        )}
                      </div>

                      <div className="fifa-attr-cell">
                        <span className="fifa-attr-label">DEF</span>
                        {p.defenceAvg != null ? (
                          <>
                            <span className="fifa-attr-value">{p.defenceAvg.toFixed(1)}/5</span>
                            <span className="fifa-attr-desc">DEFENCE</span>
                          </>
                        ) : (
                          <span className="fifa-attr-desc fifa-attr-unrated">{fieldCards !== null ? "Not assessed" : "No votes yet"}</span>
                        )}
                      </div>

                      <div className="fifa-attr-cell">
                        <span className="fifa-attr-label">PLY</span>
                        {p.playmakingAvg != null ? (
                          <>
                            <span className="fifa-attr-value">{p.playmakingAvg.toFixed(1)}/5</span>
                            <span className="fifa-attr-desc">PLAYMAKING</span>
                          </>
                        ) : (
                          <span className="fifa-attr-desc fifa-attr-unrated">{fieldCards !== null ? "Not assessed" : "No votes yet"}</span>
                        )}
                      </div>

                      <div className="fifa-attr-cell">
                        <span className="fifa-attr-label">TOTAL</span>
                        <span className="fifa-attr-value">{p.points}</span>
                        <span className="fifa-attr-desc">
                          {friendlyCardMode
                            ? "rating points"
                            : `points in ${p.gamesPlayed} matches`}
                        </span>
                      </div>
                    </div>

                    {friendlyCardMode || fieldCards !== null ? (
                      <div className="fifa-bottom-stats">
                        <span>⚽ {p.goals} Goals</span>
                        <span>🎯 {p.assists} Assists</span>
                        <span>🧱 {p.defensiveBlocks}x 5-min Defensive Blocks</span>
                      </div>
                    ) : (
                      <div className="fifa-bottom-stats">
                        <span>⚽ {p.goals} Goals</span>
                        <span>🎯 {p.assists} Assists</span>
                        <span>🥅 {p.gkCleanSheets} Saves CS</span>
                        <span>🌀 {p.defCleanSheets} Defence CS</span>
                      </div>
                    )}

                    {p.styleLabel && (
                      <p
                        className="player-card-style"
                        style={{
                          maxWidth: "65%",
                          width: "65%",
                          paddingRight: "0.35rem",
                          boxSizing: "border-box",
                          position: "relative",
                          zIndex: 1,
                        }}
                      >
                        {p.styleLabel}
                      </p>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

export default PlayerCardPage;