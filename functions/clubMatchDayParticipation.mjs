function safeLower(value) {
  return String(value || "").trim().toLowerCase();
}
function toTitleCaseLoose(value) {
  return String(value || "").trim().toLowerCase().split(/\s+/).filter(Boolean).map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join(" ");
}
function slugFromLooseName(value) {
  return String(value || "").trim().toLowerCase().replace(/\s+/g, "_").replace(/[^a-z0-9_]/g, "");
}
function getPlayerDisplayNameFromTeamEntry(entry) {
  if (typeof entry === "string") return toTitleCaseLoose(entry);
  if (!entry || typeof entry !== "object") return "";
  return toTitleCaseLoose(
    entry.fullName || entry.displayName || entry.shortName || entry.name || entry.playerName || ""
  );
}
function getPlayerShortNameFromTeamEntry(entry) {
  if (typeof entry === "string") {
    const pretty = toTitleCaseLoose(entry);
    return pretty.split(/\s+/)[0] || pretty;
  }
  if (!entry || typeof entry !== "object") return "";
  return toTitleCaseLoose(
    entry.shortName || entry.name || entry.displayName || entry.fullName || entry.playerName || ""
  );
}
function getPlayerIdFromTeamEntry(entry) {
  if (typeof entry === "string") {
    const pretty = toTitleCaseLoose(entry);
    return slugFromLooseName(pretty);
  }
  if (!entry || typeof entry !== "object") return "";
  const direct = entry.playerId || entry.memberId || entry.id || entry.uid || "";
  if (String(direct || "").trim()) return String(direct).trim();
  const fallbackName = getPlayerDisplayNameFromTeamEntry(entry);
  return fallbackName ? slugFromLooseName(fallbackName) : "";
}
function buildMemberLookup(members = []) {
  const lookup = /* @__PURE__ */ new Map();
  const add = (key, member) => {
    const k = safeLower(key);
    if (!k) return;
    if (!lookup.has(k)) lookup.set(k, member);
  };
  (Array.isArray(members) ? members : []).forEach((member) => {
    const values = [
      member?.id,
      member?.memberId,
      member?.playerId,
      member?.fullName,
      member?.shortName,
      member?.displayName,
      member?.name,
      member?.playerName,
      member?.email
    ].map((v) => String(v || "").trim()).filter(Boolean);
    values.forEach((v) => {
      add(v, member);
      add(toTitleCaseLoose(v), member);
      add(slugFromLooseName(v), member);
      const first = String(v).trim().split(/\s+/)[0] || "";
      if (first) add(first, member);
    });
  });
  return lookup;
}
function resolveMemberFromEntry(entry, memberLookup) {
  if (!memberLookup || !(memberLookup instanceof Map)) return null;
  const candidates = [];
  if (typeof entry === "string") {
    const pretty = toTitleCaseLoose(entry);
    candidates.push(entry, pretty, slugFromLooseName(pretty));
    const first = pretty.split(/\s+/)[0] || "";
    if (first) candidates.push(first);
  } else if (entry && typeof entry === "object") {
    const values = [
      entry.playerId,
      entry.memberId,
      entry.id,
      entry.uid,
      entry.fullName,
      entry.shortName,
      entry.displayName,
      entry.name,
      entry.playerName
    ].map((v) => String(v || "").trim()).filter(Boolean);
    values.forEach((v) => {
      candidates.push(v, toTitleCaseLoose(v), slugFromLooseName(v));
      const first = v.split(/\s+/)[0] || "";
      if (first) candidates.push(first);
    });
  }
  for (const candidate of candidates) {
    const hit = memberLookup.get(safeLower(candidate));
    if (hit) return hit;
  }
  return null;
}
function normalizeTeamPlayersForParticipation(team, memberLookup) {
  const rawPlayers = Array.isArray(team?.players) ? team.players : [];
  const seen = /* @__PURE__ */ new Set();
  const out = [];
  rawPlayers.forEach((entry) => {
    const matchedMember = resolveMemberFromEntry(entry, memberLookup);
    const playerId = matchedMember ? String(
      matchedMember.id || matchedMember.memberId || matchedMember.playerId || getPlayerIdFromTeamEntry(entry)
    ).trim() : getPlayerIdFromTeamEntry(entry);
    const playerName = matchedMember ? toTitleCaseLoose(
      matchedMember.fullName || matchedMember.displayName || matchedMember.shortName || matchedMember.name || matchedMember.playerName || ""
    ) : getPlayerDisplayNameFromTeamEntry(entry);
    const shortName = matchedMember ? toTitleCaseLoose(
      matchedMember.shortName || matchedMember.name || matchedMember.displayName || matchedMember.fullName || ""
    ) : getPlayerShortNameFromTeamEntry(entry);
    if (!playerId || !playerName) return;
    if (seen.has(playerId)) return;
    seen.add(playerId);
    out.push({
      playerId,
      playerName,
      shortName: shortName || playerName
    });
  });
  return out;
}
function countTeamMatches(results = []) {
  const counts = {};
  (Array.isArray(results) ? results : []).forEach((r) => {
    if (r?.teamAId) counts[r.teamAId] = (counts[r.teamAId] || 0) + 1;
    if (r?.teamBId) counts[r.teamBId] = (counts[r.teamBId] || 0) + 1;
  });
  return counts;
}
function computeExpectedFullMatches(teamMatches, squadSize) {
  const matches = Number(teamMatches || 0);
  const size = Number(squadSize || 0);
  if (matches <= 0) return 0;
  if (size <= 5) return matches;
  return Math.round(matches * 5 / size);
}
function buildParticipationEntryKey(teamId, playerId) {
  return `${String(teamId || "").trim()}__${String(playerId || "").trim()}`;
}
function buildDefaultParticipationEntries({
  teams = [],
  results = [],
  members = []
}) {
  const safeTeams = Array.isArray(teams) ? teams : [];
  const safeResults = Array.isArray(results) ? results : [];
  const memberLookup = buildMemberLookup(members);
  const matchCounts = countTeamMatches(safeResults);
  const out = [];
  safeTeams.forEach((team) => {
    const teamId = team?.id || "";
    if (!teamId) return;
    const teamName = team?.label || teamId;
    const players = normalizeTeamPlayersForParticipation(team, memberLookup);
    const squadSize = players.length;
    const teamMatches = matchCounts[teamId] || 0;
    const expectedFullMatches = computeExpectedFullMatches(teamMatches, squadSize);
    players.forEach((player) => {
      out.push({
        key: buildParticipationEntryKey(teamId, player.playerId),
        playerId: player.playerId,
        playerName: player.playerName,
        shortName: player.shortName || player.playerName,
        teamId,
        teamName,
        squadSize,
        teamMatches,
        expectedFullMatches,
        matchesPlayed: expectedFullMatches
      });
    });
  });
  return out;
}
export {
  buildDefaultParticipationEntries
};
