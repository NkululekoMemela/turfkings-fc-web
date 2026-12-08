// Presentation only. Never changes the published mode or match state.
const modeOf = record => {
  const value = String(record?.matchType || record?.cameraGameFormat || "").toUpperCase();
  return value === "FRIENDLY" || value === "5_V_5" ? "FRIENDLY" : value === "LEAGUE" || value === "3_TEAM" ? "LEAGUE" : null;
};
function timestamp(value) {
  if (!value) return 0;
  const date = value?.toDate?.() || (value?.seconds != null ? new Date(value.seconds * 1000) : new Date(value));
  return Number.isFinite(date.getTime()) ? date.getTime() : 0;
}
export function matchDateLabel(value, {includeTime=true} = {}) {
  const time = timestamp(value);
  if (!time) return "";
  const date = new Date(time);
  const options = {timeZone: "Africa/Johannesburg"};
  const day = new Intl.DateTimeFormat("en-GB", {...options, weekday: "short", day: "numeric", month: "short", year: "numeric"}).format(date);
  if (!includeTime) return day;
  const clock = new Intl.DateTimeFormat("en-GB", {...options, hour: "2-digit", minute: "2-digit", hourCycle: "h23"}).format(date);
  return `${day} · ${clock} SAST`;
}
function recordedPlayedMoment(result, day = {}, now = Date.now()) {
  const kickoff = timestamp(result.kickoffAt) || timestamp(result.startedAtISO) || timestamp(result.playedAt);
  if (kickoff && kickoff <= now) return {time:kickoff,includeTime:true};

  // Use the same saved match-day references as Stats.
  // createdAt and archive timestamps are not playing dates.
  const candidates=[
    result.playedDate,result.matchDate,result.matchDayId,result._tkMatchDayId,
    day.playedDate,day.matchDate,day.matchDayId,day.id,day.date,day.day
  ];

  for (const value of candidates) {
    if (typeof value !== "string") continue;
    const date=value.match(/(?:^|[^0-9])(\d{4}-\d{2}-\d{2})(?=$|[^0-9])/)?.[1];
    if (!date) continue;
    const time=Date.parse(`${date}T00:00:00+02:00`);
    if (!Number.isFinite(time) ||
        new Date(time+7200000).toISOString().slice(0,10)!==date ||
        date>new Date(now+7200000).toISOString().slice(0,10)) continue;
    return {time,includeTime:false};
  }
  return null;
}
export function recordedPlayedDate(result, day = {}, now = Date.now()) {
  const played=recordedPlayedMoment(result,day,now);
  return played?matchDateLabel(played.time,{includeTime:played.includeTime}):"";
}
// Legacy results may only retain a video record timestamp.
// Label it honestly as recorded, never as a verified playing date or kickoff.
export function recordedPreviewDateLabel(result,day={},now=Date.now()) {
  const played=recordedPlayedDate(result,day,now);
  if(played)return played;
  const recorded=timestamp(result.videoHighlightsMatchDate);
  if(!recorded || recorded>now)return "";
  return matchDateLabel(recorded,{includeTime:false});
}
export function latestClubMatch({mode, seasons = [], results = [], leagueHistory = [], friendlyHistory = [], teams = [], now = Date.now()}) {
  const candidates = [];
  const add = (records, fallbackMode, day = {}) => {
    for (const result of Array.isArray(records) ? records : []) {
      if ((modeOf(result) || fallbackMode) !== mode) continue;
      if (result.goalsA == null || result.goalsB == null) continue;
      const played = recordedPlayedMoment(result,day,now);
      // Save/archive metadata can order legacy records, but it is never
      // displayed as the date or time the game was played.
      const ownTime = played?.time || timestamp(result.videoHighlightsMatchDate) || timestamp(result.completedAtISO) || timestamp(result.createdAt);
      const time = ownTime || timestamp(day.createdAt);
      const archivedTeams = day.teams || teams;
      const team = side => result[`team${side}Snapshot`] || archivedTeams.find(item => String(item.id) === String(result[`team${side}Id`])) || {
        id: result[`team${side}Id`], label: result[`team${side}Label`] || `Team ${side}`, logoUrl: result[`team${side}LogoUrl`],
      };
      candidates.push({result, time, dateLabel: recordedPreviewDateLabel(result,day,now), teams: [team("A"), team("B")]});
    }
  };
  const history = (days, fallback) => (days || []).forEach(day => add(day.results, fallback, day));
  for (const season of seasons) {
    history(season.matchDayHistory, "LEAGUE");
    history(season.friendlyMatchDayHistory, "FRIENDLY");
    add(season.results, modeOf(season), {teams: mode === "FRIENDLY" ? season.fiveVFiveTeams || teams : season.teams || teams});
  }
  history(leagueHistory, "LEAGUE");
  history(friendlyHistory, "FRIENDLY");
  add(results, null);
  return candidates.map((item, index) => ({...item, index})).sort((a,b) => b.time - a.time || Number(Boolean(b.dateLabel))-Number(Boolean(a.dateLabel)) || b.index - a.index)[0] || null;
}
