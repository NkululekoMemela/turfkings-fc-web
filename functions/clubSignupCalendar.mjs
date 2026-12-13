const MAX_PLAYERS=25,COST_PER_GAME=65;
const CHALLENGE_PLAYER_LIMIT_OPTIONS=[5,6,10,12,15];
const WEEKDAY_OPTIONS=["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"].map((label,value)=>({label,value}));
export const DEFAULT_MATCH_SIGNUP_SETTINGS={weeklyDay:3,weeklyStartTime:"18:00",weeklyPrice:65,challenge:{enabled:true,title:"Challenge",date:"2026-04-28",maxPlayers:10,price:65}};
export function mergeMatchSignupSettings(raw = {}) {
  const defaultChallenge = DEFAULT_MATCH_SIGNUP_SETTINGS.challenge;
  const rawChallenge = raw?.challenge || {};

  const weeklyDay = Number(raw?.weeklyDay);
  const weeklyStartTimeRaw = String(
    raw?.weeklyStartTime || DEFAULT_MATCH_SIGNUP_SETTINGS.weeklyStartTime
  ).trim();
  const weeklyStartTime = /^([01]\d|2[0-3]):[0-5]\d$/.test(weeklyStartTimeRaw)
    ? weeklyStartTimeRaw
    : DEFAULT_MATCH_SIGNUP_SETTINGS.weeklyStartTime;
  const weeklyPrice = Number(raw?.weeklyPrice);
  const challengeMaxPlayers = Number(rawChallenge?.maxPlayers);
  const challengePrice = Number(rawChallenge?.price);

  return {
    weeklyDay: Number.isInteger(weeklyDay) && weeklyDay >= 0 && weeklyDay <= 6
      ? weeklyDay
      : DEFAULT_MATCH_SIGNUP_SETTINGS.weeklyDay,
    weeklyStartTime,
    maxPlayers: Number.isInteger(Number(raw.maxPlayers)) &&
      Number(raw.maxPlayers) >= 1 && Number(raw.maxPlayers) <= 100
      ? Number(raw.maxPlayers) : MAX_PLAYERS,
    weeklyPrice: Number.isFinite(weeklyPrice) && weeklyPrice > 0
      ? weeklyPrice
      : DEFAULT_MATCH_SIGNUP_SETTINGS.weeklyPrice,
    challenge: {
      enabled: typeof rawChallenge?.enabled === "boolean"
        ? rawChallenge.enabled
        : defaultChallenge.enabled,
      title: String(rawChallenge?.title || defaultChallenge.title || "Challenge").trim() || "Challenge",
      date: String(rawChallenge?.date || defaultChallenge.date || "").trim(),
      maxPlayers: CHALLENGE_PLAYER_LIMIT_OPTIONS.includes(challengeMaxPlayers)
        ? challengeMaxPlayers
        : defaultChallenge.maxPlayers,
      price: Number.isFinite(challengePrice) && challengePrice > 0
        ? challengePrice
        : defaultChallenge.price,
    },
  };
}

export function buildDateId(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(
    date.getDate()
  ).padStart(2, "0")}`;
}

export function getMatchStartTimeForWeek(
  week,
  settings = DEFAULT_MATCH_SIGNUP_SETTINGS
) {
  const fixture = week?.fixturePayload || {};

  const candidates = [
    fixture.proposedKickoff,
    fixture.kickoff,
    fixture.kickoffTime,
    fixture.startTime,
    fixture.time,
    week?.kickoff,
    week?.kickoffTime,
    settings?.weeklyStartTime,
    DEFAULT_MATCH_SIGNUP_SETTINGS.weeklyStartTime,
  ];

  for (const candidate of candidates) {
    const value = String(candidate || "").trim();

    const match = value.match(/(?:^|T)([01]\d|2[0-3]):([0-5]\d)/);
    if (match) {
      return `${match[1]}:${match[2]}`;
    }
  }

  return DEFAULT_MATCH_SIGNUP_SETTINGS.weeklyStartTime;
}

export function buildMatchKickoffDate(
  week,
  settings = DEFAULT_MATCH_SIGNUP_SETTINGS
) {
  if (!(week?.date instanceof Date) || Number.isNaN(week.date.getTime())) {
    return null;
  }

  const startTime = getMatchStartTimeForWeek(week, settings);
  const [hoursText, minutesText] = startTime.split(":");

  const kickoff = new Date(
    week.date.getFullYear(),
    week.date.getMonth(),
    week.date.getDate(),
    Number(hoursText),
    Number(minutesText),
    0,
    0
  );

  return Number.isNaN(kickoff.getTime()) ? null : kickoff;
}


export function parseClubWeeklySchedule(text) {
  const raw = String(text || "").trim().toLowerCase();
  if (!raw) return null;

  const dayMap = {
    sunday: 0, sundays: 0,
    monday: 1, mondays: 1,
    tuesday: 2, tuesdays: 2,
    wednesday: 3, wednesdays: 3,
    thursday: 4, thursdays: 4,
    friday: 5, fridays: 5,
    saturday: 6, saturdays: 6,
  };

  const dayKey = Object.keys(dayMap).find((key) => raw.includes(key));
  const timeMatch = raw.match(/(\d{1,2})[:h](\d{2})/);

  if (!dayKey || !timeMatch) return null;

  const [, hourText, minuteText] = timeMatch;
  const hour = Number(hourText);
  const minute = Number(minuteText);

  if (
    !Number.isInteger(hour) ||
    hour < 0 ||
    hour > 23 ||
    !Number.isInteger(minute) ||
    minute < 0 ||
    minute > 59
  ) {
    return null;
  }

  return {
    day: dayMap[dayKey],
    startTime: `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`,
  };
}

export function getWeekdayName(dayNumber) {
  return WEEKDAY_OPTIONS.find((item) => Number(item.value) === Number(dayNumber))?.label || "Wednesday";
}

export function buildMatchDayFromDate(date, overrides = {}) {
  const id = overrides.id || buildDateId(date);
  const isChallenge = Boolean(overrides.isChallenge);
  const title = String(overrides.title || (isChallenge ? "Challenge" : "Match day")).trim();

  return {
    id,
    type: isChallenge ? "challenge" : "weekly",
    title,
    isChallenge,
    maxPlayers: Number(overrides.maxPlayers || MAX_PLAYERS),
    costPerGame: Number(overrides.costPerGame || COST_PER_GAME),
    label: date.toLocaleDateString("en-ZA", {
      weekday: "short",
      day: "2-digit",
      month: "short",
      year: "numeric",
    }),
    shortLabel: date.toLocaleDateString("en-ZA", {
      day: "2-digit",
      month: "short",
    }),
    fullLabel: date.toLocaleDateString("en-ZA", {
      weekday: "long",
      day: "2-digit",
      month: "long",
      year: "numeric",
    }),
    date,
  };
}

export function getPrimarySignupScopeMonth() {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const shouldShiftToNextMonth = today.getDate() >= 24;
  const targetYear = shouldShiftToNextMonth
    ? now.getMonth() === 11
      ? now.getFullYear() + 1
      : now.getFullYear()
    : now.getFullYear();
  const targetMonth = shouldShiftToNextMonth
    ? (now.getMonth() + 1) % 12
    : now.getMonth();

  return new Date(targetYear, targetMonth, 1).toLocaleDateString("en-ZA", {
    year: "numeric",
    month: "2-digit",
  });
}

export function getMonthWednesdays({ visibleOnly = true, settings = DEFAULT_MATCH_SIGNUP_SETTINGS, now = new Date() } = {}) {
  const mergedSettings = mergeMatchSignupSettings(settings);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const shouldShiftToNextMonth = today.getDate() >= 24;

  const monthTargets = [];

  monthTargets.push({
    year: now.getFullYear(),
    month: now.getMonth(),
    includeOnlyFuture: visibleOnly,
  });

  if (shouldShiftToNextMonth) {
    monthTargets.push({
      year: now.getMonth() === 11 ? now.getFullYear() + 1 : now.getFullYear(),
      month: (now.getMonth() + 1) % 12,
      includeOnlyFuture: false,
    });
  }

  const override=String(settings.signupMonthOverride || "");
  if(/^\d{4}-(0[1-9]|1[0-2])$/.test(override)){
    const [year,month]=override.split("-").map(Number);
    const target=new Date(year,month-1,1);
    if(target>=new Date(now.getFullYear(),now.getMonth(),1)){
      monthTargets.splice(0,monthTargets.length,{
        year,month:month-1,includeOnlyFuture:visibleOnly
      });
    }
  }

  const byId = new Map();

  monthTargets.forEach(({ year, month, includeOnlyFuture }) => {
    const d = new Date(year, month, 1);

    while (d.getMonth() === month) {
      const candidate = new Date(d.getFullYear(), d.getMonth(), d.getDate());
      const isTargetWeekday = candidate.getDay() === Number(mergedSettings.weeklyDay);
      const shouldInclude = includeOnlyFuture ? candidate >= today : true;

      if (isTargetWeekday && shouldInclude) {
        const matchDay = buildMatchDayFromDate(candidate, {
          type: "weekly",
          title: getWeekdayName(mergedSettings.weeklyDay),
          maxPlayers: mergedSettings.maxPlayers,
          costPerGame: mergedSettings.weeklyPrice,
        });
        byId.set(matchDay.id, matchDay);
      }

      d.setDate(d.getDate() + 1);
    }
  });

  const challenge = mergedSettings.challenge || {};
  if (challenge.enabled && challenge.date) {
    const challengeDate = new Date(`${challenge.date}T12:00:00`);
    if (!Number.isNaN(challengeDate.getTime())) {
      const shouldIncludeChallenge = visibleOnly
        ? challengeDate >= today
        : true;

      if (shouldIncludeChallenge) {
        const challengeMatchDay = buildMatchDayFromDate(challengeDate, {
          id: challenge.date,
          isChallenge: true,
          title: challenge.title || "Challenge",
          maxPlayers: challenge.maxPlayers,
          costPerGame: challenge.price,
        });
        byId.set(challengeMatchDay.id, challengeMatchDay);
      }
    }
  }

  return Array.from(byId.values()).sort((a, b) => a.date - b.date);
}


export function signupMatrixWeeks({settings, fixtures=[], blockedDates=[], now=new Date()}) {
 const merged=mergeMatchSignupSettings(settings);
 const byId=new Map(getMonthWednesdays({visibleOnly:false,settings,now}).map(week=>[week.id,week]));
 for(const fixture of fixtures){
  if(fixture.source!=="club_challenge"||["cancelled","declined","rejected"].includes(fixture.status))continue;
  const dateText=fixture.proposedDate||fixture.date;
  if(!/^\d{4}-\d{2}-\d{2}$/.test(dateText||""))continue;
  const fixtureDate=new Date(`${dateText}T12:00:00`);
  if(!Number.isFinite(fixtureDate.getTime()))continue;
  const fixtureId=fixture.fixtureId||fixture.challengeId||buildDateId(fixtureDate);
  const opponentName=fixture.opponentName||fixture.awayClubName||fixture.homeClubName||"Challenge";
  const week=buildMatchDayFromDate(fixtureDate,{id:fixtureId,isChallenge:true,title:`${opponentName} (${String(fixture.format||"5v5").toUpperCase()})`,maxPlayers:Number(fixture.maxPlayers||merged.challenge.maxPlayers),costPerGame:Number(fixture.price||merged.challenge.price)});
  Object.assign(week,{fixtureSource:"shared_club_fixture",fixtureId,opponentName,fixturePayload:fixture});
  byId.set(week.id,week);
 }
 const today=new Date(now.getFullYear(),now.getMonth(),now.getDate());
 return [...byId.values()].filter(week=>week.date>=today&&(week.isChallenge||!blockedDates.includes(week.id))).sort((a,b)=>a.date-b.date);
}
export function signupWeekKickoff(week,settings){
 if(!week?.date)return null;
 const date=buildDateId(week.date),clock=getMatchStartTimeForWeek(week,settings);
 const time=Date.parse(`${date}T${clock}:00+02:00`);
 return Number.isFinite(time)?time:null;
}
export function effectiveSignupSettings({settings={},booking={},weeklyText="",practice=false}){
 const merged=mergeMatchSignupSettings(settings),weekly=parseClubWeeklySchedule(weeklyText);
 return {...merged,signupMonthOverride:practice?"":booking.signupMonthOverride,maxPlayers:booking.maxPlayers||25,weeklyDay:weekly?.day??merged.weeklyDay,weeklyStartTime:weekly?.startTime||merged.weeklyStartTime};
}
