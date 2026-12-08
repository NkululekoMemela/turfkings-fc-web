var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));
async function closeClubMatchDays(db, now = Date.now()) {
  const { sastDay, closeClubDaySeason } = await import("./clubMatchDayPolicy.mjs");
  const yesterday = sastDay(now - 864e5);
  const clubs = await db.collection("clubs").select("clubType", "deleted", "status").get();
  let closed = 0;
  for (const club of clubs.docs) {
    if (club.data().clubType === "company" || club.data().deleted === true || club.data().status === "deleted") continue;
    const stateRef = club.ref.collection("state").doc("main");
    const liveRef = club.ref.collection("matches").doc("current");
    const changed = await db.runTransaction(async (tx) => {
      const [snap, live, memberSnap] = await Promise.all([tx.get(stateRef), tx.get(liveRef), tx.get(club.ref.collection("members"))]);
      if (!snap.exists) return;
      const state = snap.data().state;
      if (!state || !Array.isArray(state.seasons)) return;
      const index = state.seasons.findIndex((s) => s.seasonId === state.activeSeasonId);
      if (index < 0) return;
      const season = state.seasons[index];
      if (season.liveMatchDraft && season.liveMatchDraft.status !== "completed") return;
      if (live.exists && (live.data().isFinished === false || live.data().running === true || live.data().status === "live")) return;
      const result = closeClubDaySeason(season, yesterday, now, memberSnap.docs.map((d) => ({ ...d.data(), id: d.id })));
      if (!result) return;
      const seasons = state.seasons.slice();
      seasons[index] = result.season;
      const updatedAt = new Date(now).toISOString();
      const attendance = /* @__PURE__ */ new Map();
      for (const key of ["matchDayHistory", "friendlyMatchDayHistory"]) for (const day of result.season[key] || []) {
        if (day.closedAt !== updatedAt) continue;
        for (const row of day.playerAppearances || []) {
          if (!row.playerId || String(row.playerId).includes("/")) continue;
          const prior = attendance.get(row.playerId);
          attendance.set(row.playerId, { ...row, matchesPlayed: Number(prior?.matchesPlayed || 0) + Number(row.matchesPlayed || 0) });
        }
      }
      for (const [playerId, row] of attendance) tx.set(club.ref.collection("seasons").doc(season.seasonId).collection("attendance").doc(`${yesterday}__${playerId}`), {
        ...row,
        seasonId: season.seasonId,
        seasonNo: season.seasonNo || 1,
        matchDayId: yesterday,
        createdAtISO: updatedAt,
        source: "automatic_end_match_day",
        participationRate: Number(row.expectedFullMatches) > 0 ? Number(row.matchesPlayed || 0) / Number(row.expectedFullMatches) : 0
      }, { merge: true });
      tx.update(stateRef, { state: { ...state, seasons, lastAutoClosedMatchDay: result.summary, updatedAt }, updatedAt });
      return true;
    });
    if (changed) closed++;
  }
  return { closed };
}
module.exports = { closeClubMatchDays };
