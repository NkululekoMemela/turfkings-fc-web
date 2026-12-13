import { buildDefaultParticipationEntries } from "./clubMatchDayParticipation.mjs";
const list = (value) => Array.isArray(value) ? value : [];
function sastDay(value = Date.now()) {
  const time = typeof value === "number" ? value : Date.parse(value);
  return Number.isFinite(time) ? new Date(time + 72e5).toISOString().slice(0, 10) : "";
}
function clubResultDay(result = {}) {
  for (const value of [result.playedDate, result.matchDayId, result.kickoffAt, result.startedAtISO, result.playedAt, result.videoHighlightsMatchDate]) {
    if (typeof value !== "string") continue;
    if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
    const day = sastDay(value);
    if (day) return day;
  }
  return "";
}
function clubDayScoreRows(results = [], teams = []) {
  const label = (r, side) => r[`team${side}Snapshot`]?.label || r[`team${side}Snapshot`]?.name || teams.find((t) => t.id === r[`team${side}Id`])?.label || r[`team${side}Label`] || `Team ${side}`;
  return list(results).filter((r) => r.goalsA != null && r.goalsB != null).map((r) => ({ matchNo: r.matchNo ?? r.matchNumber ?? null, teamA: label(r, "A"), teamB: label(r, "B"), goalsA: Number(r.goalsA), goalsB: Number(r.goalsB), mode: r.matchType === "FRIENDLY" ? "Friendly" : "Mini-league" }));
}
function hasOpenMiniLeagueDay(season = {}) {
  return list(season.results).some(result =>
    (result.matchType || season.matchType) === "LEAGUE" &&
    result.goalsA != null && result.goalsB != null && !result.cancelled
  );
}
function clubStartAvailability({ mode = "FRIENDLY", count = 0, practice = false, exhibition = false, exhibitionMinimum = 5, live = false }) {
  const minimum = exhibition ? exhibitionMinimum : mode === "LEAGUE" ? 15 : 10;
  return { allowed: practice || live || Number(count) >= minimum, minimum, count: Math.max(0, Number(count) || 0) };
}
function clubDayNeedsAttention({ results = [], finishAt, now = Date.now() }) {
  const finish = Date.parse(finishAt || "");
  return list(results).length > 0 && Number.isFinite(finish) && now > finish + 36e5;
}
function closeClubDaySeason(season, day, now = Date.now(), members = []) {
  const all = list(season.results), closing = all.filter((r) => r.goalsA != null && r.goalsB != null && clubResultDay(r) === day);
  const friendlyDays = list(season.friendlyMatchDayHistory).filter((d) => !d.closedAt && list(d.results).some((r) => clubResultDay(r) === day));
  const alreadyArchived = friendlyDays.flatMap((d) => list(d.results));
  if (!closing.length && !alreadyArchived.length) return null;
  const others = all.filter((r) => !closing.includes(r));
  const matchNos = new Set(closing.map((r) => String(r.matchNo ?? r.matchNumber)));
  const events = list(season.allEvents).filter((e) => matchNos.has(String(e.matchNo ?? e.matchNumber)));
  const createdAt = new Date(now).toISOString();
  const modes = ["LEAGUE", "FRIENDLY"];
  let next = { ...season, results: others };
  for (const mode of modes) {
    const results = closing.filter((r) => (r.matchType || season.matchType || "LEAGUE") === mode);
    if (!results.length) continue;
    const historyKey = mode === "FRIENDLY" ? "friendlyMatchDayHistory" : "matchDayHistory";
    const history = list(season[historyKey]);
    const prior = history.find((d) => d.id === day);
    const rows = [...list(prior?.results), ...results];
    const appearances = /* @__PURE__ */ new Map();
    for (const r of rows) for (const p of list(r.playerAppearances)) {
      const key = p.key || `${p.teamId}__${p.playerId}`;
      const before = appearances.get(key);
      appearances.set(key, { ...p, matchesPlayed: Number(before?.matchesPlayed || 0) + Number(p.matchesPlayed || 0) });
    }
    const entry = {
      ...prior,
      id: day,
      playedDate: day,
      createdAt: prior?.createdAt || createdAt,
      closedAt: createdAt,
      autoClosed: true,
      matchType: mode,
      gameFormat: season.gameFormat || null,
      results: rows,
      allEvents: [...list(prior?.allEvents), ...events.filter((e) => (e.matchType || season.matchType || "LEAGUE") === mode)],
      teams: mode === "FRIENDLY" ? list(season.fiveVFiveTeams) : list(season.teams),
      playerAppearances: mode === "LEAGUE" ? buildDefaultParticipationEntries({ teams: list(season.teams), results: rows, members }) : [...appearances.values()]
    };
    next[historyKey] = [...history.filter((d) => d.id !== day), entry];
  }
  next.allEvents = list(season.allEvents).filter((e) => !events.includes(e));
  next.friendlyMatchDayHistory = list(next.friendlyMatchDayHistory || season.friendlyMatchDayHistory).map((d) => friendlyDays.includes(d) ? { ...d, closedAt: createdAt, autoClosed: true } : d);
  const draftDay = sastDay(season.liveMatchDraft?.startedAtISO);
  if (!others.length && (!draftDay || draftDay <= day)) {
    next = {
      ...next,
      currentMatchNo: 1,
      currentEvents: [],
      liveMatchDraft: null,
      streaks: Object.fromEntries(list(season.teams).map((t) => [t.id, 0])),
      currentMatch: { teamAId: season.teams?.[0]?.id || null, teamBId: season.teams?.[1]?.id || null, standbyId: season.teams?.[2]?.id || null }
    };
  }
  return { season: next, summary: { id: `${season.seasonId}__${day}`, day, closedAt: createdAt, automatic: true, rows: clubDayScoreRows([...closing, ...alreadyArchived], [...list(season.teams), ...list(season.fiveVFiveTeams)]) } };
}
function clubScheduledDayEnd({ day, text = "", endTime = "" }) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day || "")) return "";
  const times = [...String(text).matchAll(/([01]?\d|2[0-3]):([0-5]\d)/g)].map((m) => `${m[1].padStart(2, "0")}:${m[2]}`);
  const end = /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(endTime) ? endTime : times.length >= 2 ? times.at(-1) : "";
  if (!end) return "";
  let value = Date.parse(`${day}T${end}:00+02:00`);
  if (times[0] && end < times[0]) value += 864e5;
  return new Date(value).toISOString();
}
function clubOpenDayResults(season = {}) {
  return [...list(season.results), ...list(season.friendlyMatchDayHistory).filter((d) => !d.closedAt).flatMap((d) => list(d.results))];
}
export {
  hasOpenMiniLeagueDay,
  closeClubDaySeason,
  clubDayNeedsAttention,
  clubDayScoreRows,
  clubOpenDayResults,
  clubResultDay,
  clubScheduledDayEnd,
  clubStartAvailability,
  sastDay
};
