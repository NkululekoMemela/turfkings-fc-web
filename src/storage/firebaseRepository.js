import {bindClubState} from "../core/clubStateBoundary.mjs";
// src/storage/firebaseRepository.js

import { db, auth } from "../firebaseConfig.js";
import {
  doc,
  getDoc,
  runTransaction,
  setDoc,
  onSnapshot,
  collection,
  addDoc,
  serverTimestamp,
  deleteDoc,
  query,
  orderBy,
} from "firebase/firestore";

import {
  getClubStateDoc,
  getPeerRatingsCollection,
  getScopedStateDoc,
} from "../core/clubFirestorePaths.js";

import {memberWorkspaceRequest} from "./memberWorkspaceGateway.js";
const operatorReady = new Map();
async function prepareClubStateOperator(clubId) {
  const uid = auth.currentUser?.uid;
  if (!uid) throw Error("Sign in before changing your Club setup.");
  const key = `${uid}:${clubId}`;
  if (!operatorReady.has(key)) {
    const ready = memberWorkspaceRequest("clubTeamChat", {action:"prepareOperator",clubId})
      .catch(error => { operatorReady.delete(key); throw error; });
    operatorReady.set(key, ready);
  }
  await operatorReady.get(key);
}

const DEFAULT_CLUB_ID = "turf-kings";

const STATE_COLLECTION = "appState";
const STATE_DOC_ID = "main";

/*
 * Resolve the V2 football state document.
 *
 * Backwards compatibility is intentional:
 * - Existing callers supplying only clubId remain Official.
 * - Practice must explicitly supply a DataScope.
 *
 * This prevents an omitted scope from ever silently selecting
 * Practice storage.
 */
function resolveV2StateDoc(
  clubId = DEFAULT_CLUB_ID,
  dataScope = null
) {
  if (dataScope) {
    return getScopedStateDoc(db, dataScope);
  }

  return getClubStateDoc(db, clubId);
}

function stripUndefinedDeep(value) {
  if (value === undefined) return null;

  if (Array.isArray(value)) {
    return value.map(stripUndefinedDeep);
  }

  if (value && typeof value === "object" && !(value instanceof Date)) {
    return Object.fromEntries(
      Object.entries(value)
        .filter(([, v]) => v !== undefined)
        .map(([k, v]) => [k, stripUndefinedDeep(v)])
    );
  }

  return value;
}

export async function saveStateToFirebase(state) {
  try {
    const ref = doc(db, STATE_COLLECTION, STATE_DOC_ID);

    await setDoc(
      ref,
      {
        state: stripUndefinedDeep(state),
        updatedAt: new Date().toISOString(),
      },
      { merge: true }
    );
  } catch (err) {
    console.error("Failed to save state to Firebase:", err);
  }
}

export async function loadStateFromFirebase() {
  try {
    const ref = doc(db, STATE_COLLECTION, STATE_DOC_ID);
    const snap = await getDoc(ref);

    if (!snap.exists()) return null;

    const data = snap.data();
    return data?.state ?? null;
  } catch (err) {
    console.error("Failed to load state from Firebase:", err);
    return null;
  }
}

export function subscribeToState(callback) {
  const ref = doc(db, STATE_COLLECTION, STATE_DOC_ID);

  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) {
        callback(null);
        return;
      }

      callback(snap.data()?.state ?? null);
    },
    (err) => {
      console.error("State subscription error:", err);
    }
  );
}

function compactArchivedPlayerCardSnapshots(state) {
  if (!state || typeof state !== "object") return state;

  const activeSeasonId =
    String(state.activeSeasonId || "");

  const seasons = Array.isArray(state.seasons)
    ? state.seasons
    : [];

  let changed = false;

  const compactedSeasons = seasons.map((season) => {
    const seasonId = String(season?.seasonId || "");
    const snapshot = season?.finalPlayerCardSnapshot;

    if (
      !seasonId ||
      seasonId === activeSeasonId ||
      !snapshot ||
      typeof snapshot !== "object"
    ) {
      return season;
    }

    const players =
      snapshot.players &&
      typeof snapshot.players === "object"
        ? snapshot.players
        : {};

    if (Object.keys(players).length === 0) {
      return season;
    }

    changed = true;

    return {
      ...season,
      finalPlayerCardSnapshot: {
        createdAt:
          snapshot.createdAt ||
          season.finalPlayerCardSnapshotCreatedAt ||
          null,
        seasonId,
        seasonNo: Number(season?.seasonNo || 0),
        source:
          "outgoing_state_compact_rebuild_from_archived_history",
        players: {},
        renderedSnapshotCreatedAt:
          snapshot.renderedSnapshotCreatedAt || null,
        rebuildFromArchivedHistory: true,
        preventedEmbeddedPlayerCount:
          Object.keys(players).length,
      },
    };
  });

  return changed
    ? {
        ...state,
        seasons: compactedSeasons,
      }
    : state;
}

export async function saveStateToFirebaseV2(
  state,
  clubId = DEFAULT_CLUB_ID,
  dataScope = null
) {
  try {
    if(dataScope?.clubId&&dataScope.clubId!==clubId)throw Error("Club and data scope do not match.");
    state=bindClubState(state,clubId);
    const ref = resolveV2StateDoc(clubId, dataScope);
    const compactState =
      compactArchivedPlayerCardSnapshots(state);
    const cleanedState =
      stripUndefinedDeep(compactState);

    const jsonBytes = (value) => {
      try {
        return new TextEncoder().encode(
          JSON.stringify(value ?? null)
        ).length;
      } catch {
        return -1;
      }
    };

    const topLevelSizes = Object.entries(cleanedState || {})
      .map(([field, value]) => ({
        field,
        bytes: jsonBytes(value),
        count: Array.isArray(value)
          ? value.length
          : value && typeof value === "object"
            ? Object.keys(value).length
            : "",
      }))
      .sort((a, b) => b.bytes - a.bytes);

    const seasonSizes = (
      Array.isArray(cleanedState?.seasons)
        ? cleanedState.seasons
        : []
    )
      .map((season) => ({
        seasonId: season?.seasonId || "",
        bytes: jsonBytes(season),
        matchDayHistoryBytes: jsonBytes(
          season?.matchDayHistory || []
        ),
        friendlyHistoryBytes: jsonBytes(
          season?.friendlyMatchDayHistory || []
        ),
        finalSnapshotBytes: jsonBytes(
          season?.finalPlayerCardSnapshot || null
        ),
      }))
      .sort((a, b) => b.bytes - a.bytes);

    console.log("[FIREBASE SAVE V2] attempting", {
      clubId,
      dataEnvironment:
        dataScope?.environment || "official",
      activeSeasonId: cleanedState?.activeSeasonId,
      seasonsCount: cleanedState?.seasons?.length || 0,
      approximateStateBytes: jsonBytes(cleanedState),
    });

    console.table(topLevelSizes);
    console.table(seasonSizes);

    if (dataScope?.environment !== "practice") await prepareClubStateOperator(clubId);
    const payload={state:cleanedState,updatedAt:new Date().toISOString(),clubId};
    if(dataScope?.environment==="practice")await setDoc(ref,payload,{merge:true});
    else await runTransaction(db,async transaction=>{
      const snapshot=await transaction.get(ref);
      const cloud=snapshot.data()?.state;
      if(cloud?.lastAutoClosedMatchDay?.id&&cloud.lastAutoClosedMatchDay.id!==cleanedState.lastAutoClosedMatchDay?.id){
        const error=new Error("The match day has closed. Synchronising its saved results.");
        error.code="club/match-day-closed";error.latestClubState=cloud;throw error;
      }
      transaction.set(ref,payload,{merge:true});
    });

    console.log("[FIREBASE SAVE V2] success");
  } catch (err) {
    console.error("[FIREBASE SAVE V2] FAILED:", err);
    if(err?.code!=="club/match-day-closed")window.alert(`Firebase save failed: ${err?.code || ""} ${err?.message || err}`);
    throw err;
  }
}

export async function loadStateFromFirebaseV2(
  clubId = DEFAULT_CLUB_ID,
  dataScope = null
) {
  try {
    const ref = resolveV2StateDoc(clubId, dataScope);
    const snap = await getDoc(ref);

    if (!snap.exists()) return null;

    const data = snap.data();
    return data?.state ?? null;
  } catch (err) {
    console.error("Failed to load state from Firebase (V2):", err);
    return null;
  }
}

export function subscribeToStateV2(
  callback,
  clubId = DEFAULT_CLUB_ID,
  dataScope = null
) {
 if(dataScope?.clubId&&dataScope.clubId!==clubId)throw Error("Club and data scope do not match.");
 let stopped=false;
 let serverStateReceived=false;
 const stop=onSnapshot(resolveV2StateDoc(clubId,dataScope),{includeMetadataChanges:true},snap=>{
  if(stopped)return;
  // Initial cached documents can contain the old Dark/Light bootstrap state.
  // Wait for server confirmation once per Club/session, including existing cache entries.
  if(!serverStateReceived && snap.metadata.fromCache)return;
  if(!snap.metadata.fromCache)serverStateReceived=true;
  const state=snap.exists()?snap.data()?.state:null;
  let scopedState;
  try{scopedState=state?bindClubState(state,clubId):null;}catch(error){
   console.error("Club football state was rejected:",error);
   callback(null,{scopeMismatch:true});return;
  }
  callback(scopedState,{unbound:Boolean(state&&!state.clubId)});
 },error=>{if(!stopped)console.error("State subscription error (V2):",error);});
 return()=>{stopped=true;stop();};
}

export async function submitPeerRating(payload, clubId = DEFAULT_CLUB_ID) {
  const cleanRater = String(payload?.raterName || "").trim();
  const cleanTarget = String(payload?.targetName || "").trim();

  if (!cleanRater || !cleanTarget) {
    throw new Error("Missing rater or target name");
  }

  const toNumOrNull = (v) => {
    if (typeof v === "number" && !Number.isNaN(v)) return v;
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  };

  const docPayload = {
    raterName: cleanRater,
    raterNameNormalized: String(payload?.raterNameNormalized || cleanRater)
      .trim()
      .toLowerCase(),

    targetName: cleanTarget,
    targetNameNormalized: String(payload?.targetNameNormalized || cleanTarget)
      .trim()
      .toLowerCase(),

    attack: toNumOrNull(payload?.attack),
    defence: toNumOrNull(payload?.defence),
    gk: toNumOrNull(payload?.gk),

    comment: String(payload?.comment || "").trim() || null,

    weekKey: String(payload?.weekKey || "").trim() || null,
    seasonId: String(payload?.seasonId || "").trim() || null,

    createdAtMs: Number.isFinite(Number(payload?.createdAtMs))
      ? Number(payload.createdAtMs)
      : Date.now(),

    source: String(payload?.source || "peer-review-page").trim(),

    createdAt: serverTimestamp(),
  };

  await addDoc(getPeerRatingsCollection(db, clubId), docPayload);
}

const KIT_ORDERS_COLLECTION = "kitOrders";

export function subscribeToKitOrders(callback) {
  const q = query(
    collection(db, KIT_ORDERS_COLLECTION),
    orderBy("nameLower", "asc")
  );

  return onSnapshot(
    q,
    (snap) => {
      const list = [];

      snap.forEach((d) => {
        list.push({
          memberId: d.id,
          ...(d.data() || {}),
        });
      });

      callback(list);
    },
    (err) => {
      console.error("Kit orders subscription error:", err);
      callback([]);
    }
  );
}

export async function upsertKitOrder({ memberId, name }) {
  const cleanId = String(memberId || "").trim();
  const cleanName = String(name || "").trim();

  if (!cleanId || !cleanName) {
    throw new Error("Missing memberId or name");
  }

  await setDoc(
    doc(db, KIT_ORDERS_COLLECTION, cleanId),
    {
      memberId: cleanId,
      name: cleanName,
      nameLower: cleanName.toLowerCase(),
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );
}

export async function removeKitOrder(memberId) {
  const cleanId = String(memberId || "").trim();
  if (!cleanId) return;

  await deleteDoc(doc(db, KIT_ORDERS_COLLECTION, cleanId));
}