import {loadClubEntry} from "./storage/clubNavigation.js";
import ClubNotificationBell from "./components/ClubNotificationBell.jsx";
import {ClubFieldSeasonInvitation} from "./components/FieldSeasonInvitations.jsx";
import GuestScoutHub from "./components/GuestScoutHub.jsx";
import useGuestPlayers from "./hooks/useGuestPlayers.js";
import {recentHighlightNight} from "./storage/recentHighlightNight.js";
import {highlightDiscussionRequest} from "./storage/highlightDiscussionGateway.js";
import ClubAuthorityDialog from './components/ClubAuthorityDialog.jsx';
import {buildDefaultParticipationEntries} from "../functions/clubMatchDayParticipation.mjs";
import ClubMatchDaySummary from "./components/ClubMatchDaySummary.jsx";
import {hasOpenMiniLeagueDay,clubStartAvailability,clubDayNeedsAttention,clubScheduledDayEnd,clubResultDay,clubDayScoreRows,sastDay,clubOpenDayResults} from "../functions/clubMatchDayPolicy.mjs";
import {identityBelongsToUser, readReturningIdentity, saveReturningIdentity} from "./auth/returningSession.mjs";
import FieldChatLauncher from "./components/FieldChatLauncher.jsx";
import FieldCurtainReveal from "./components/FieldCurtainReveal.jsx";
import useClubShopRelease from "./hooks/useClubShopRelease.js";
import ExhibitionPaymentPage from "./components/ExhibitionPaymentPage.jsx";
import {warmCachedCarouselLogos} from "./core/carouselLogoWarmup.mjs";
import CompanyWeeklySignup from "./components/CompanyWeeklySignup.jsx";
import ExhibitionPlayerNotice, {markExhibitionPushOpened} from "./components/ExhibitionPlayerNotice.jsx";
import {useClubExhibition} from "./storage/useClubExhibition.js";
import ClubChallengeInbox from "./components/ClubChallengeInbox.jsx";
import ExhibitionMatchRuntime from "./components/ExhibitionMatchRuntime.jsx";
import {clubChallengesEnabled, clubChallengeRequest} from "./storage/clubChallengeGateway.js";
import { clubHighlightResults } from "./core/highlightFixtures.mjs";
import PracticeHighlights from "./components/PracticeHighlights.jsx";
import ClubPracticeLeague from "./components/ClubPracticeLeague.jsx";
import PracticeGuide from "./components/PracticeGuide.jsx";
import {clubGuideSteps} from "./components/practiceGuideSteps.js";
import {ClubRibbonProvider} from "./components/ClubPageRibbon.jsx";
import FieldRecoveryGate from "./components/FieldRecoveryGate.jsx";
import {selectClubNextMatch,nextClubSignupWeek} from "./core/clubMatchReadiness.mjs";
import useClubSignupCalendar from "./hooks/useClubSignupCalendar.js";
import {clubCompletedMatchView} from "./core/clubCompletedMatchView.mjs";
import {latestClubMatch, matchDateLabel} from "./core/clubMatchPreview.mjs";
import {clubBrowseMode, exhibitionInClubBrowse} from "./core/clubBrowseMode.mjs";
import PremiumSelect from "./components/PremiumSelect.jsx";
import {emptyClubState} from "./core/clubStateBoundary.mjs";
import FieldRouteBoundary from "./components/FieldRouteBoundary.jsx";
import FieldPracticeTimer from "./components/FieldPracticeTimer.jsx";
import SessionSelector from "./components/SessionSelector.jsx";
import TeamChatWarmup from "./components/TeamChatWarmup.jsx";
import {saveClubMatchNumber} from "./storage/clubMatchNumberGateway.js";
import {notificationDestination} from "./core/notificationDestination.mjs";
import PoolNotificationBridge from "./components/PoolNotificationBridge.jsx";
import {PremiumNotificationToast} from "./components/PremiumNotification.jsx";
import KitShopPage from "./pages/KitShopPage.jsx";
import BookingPageBoundary from "./components/BookingPageBoundary.jsx";
import {preloadOwnPlayerProfile, cachedOwnPlayerProfile} from "./storage/playerProfileRepository.js";
import {canUsePlayerFeatures} from "./core/playerFeatureAccess.mjs";
import NumberOfferNotification from "./components/NumberOfferNotification.jsx";
import {finalizePlayerProfileVideoAwards} from "./storage/playerProfileAwardsRepository.js";
import FieldPageFrame from "./components/FieldPageFrame.jsx";
import ClubLeagueSeasonPage from "./pages/ClubLeagueSeasonPage.jsx";
import ClubLeagueSeasonEntry from "./components/ClubLeagueSeasonEntry.jsx";
import { db as notificationFieldDb } from "./firebaseConfig.js";
import {
  doc as notificationFieldDoc, getDoc as loadNotificationFieldDoc,
} from "firebase/firestore";
// src/App.jsx
import React, {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { EntryPage } from "./pages/EntryPage.jsx";
import { ClubChatPage } from "./pages/ClubChat/ClubChatPage.jsx";
import { ClubChatWidget } from "./components/ClubChat/ClubChatWidget.jsx";
import { LandingPage } from "./pages/LandingPage.jsx";
import { LiveMatchPage } from "./pages/LiveMatchPage.jsx";
import { StatsPage } from "./pages/StatsPage.jsx";
import { SquadsPage } from "./pages/SquadsPage.jsx";
import { FormationsPage } from "./pages/FormationsPage.jsx";
import { PlayerMentalitiesPage } from "./pages/PlayerMentalitiesPage.jsx";
import { SpectatorPage } from "./pages/SpectatorPage.jsx";
import { NewsPage } from "./pages/NewsPage.jsx";
import { PlayerCardPage } from "./pages/PlayerCardPage.jsx";
import { PeerReviewPage } from "./pages/PeerReviewPage.jsx";
import { MigrationPage } from "./pages/MigrationPage.jsx";
import MatchSignupPage from "./pages/MatchSignupPage.jsx";
import PaymentPage from "./pages/PaymentPage.jsx";
import VideoHighlightsPage from "./pages/VideoHighlightsPage.jsx";
import HomePage_HUB from "./pages/HomePage_HUB.jsx";
import WelcomePage from "./pages/WelcomePage.jsx";
import LeagueVenuesHub from "./pages/LeagueVenuesHub.jsx";
import VenueEntryPage from "./pages/VenueEntryPage.jsx";
import VideoHighlightsRepository from "./storage/VideoHighlightsRepository.js";
import PlayerProfilePage from "./pages/PlayerProfilePage.jsx";
import BottomNav from "./components/BottomNav.jsx";
import FieldBottomNav from "./components/FieldBottomNav.jsx";
import { buildClubIdentity, DEFAULT_CLUB_ID } from "./core/clubIdentity.js";
import {
  MATCH_MODE as MATCH_TYPE,
  GAME_FORMAT,
  normalizeMatchMode,
  normalizeGameFormat,
  resolveGameFormat, regularClubGameFormat, clubGameFormatsAfterModeSwitch,
} from "./core/matchConfig.js";


import {
  loadState,
  saveState,
  createDefaultState,
  loadStateV2,
  saveStateV2,
  createDefaultStateV2,
} from "./storage/gameRepository.js";

import { computeNextFromResult } from "./core/rotation.js";
import {
  subscribeToState,
  subscribeToStateV2,
} from "./storage/firebaseRepository.js";
import { usePeerRatings } from "./hooks/usePeerRatings.js";
import { useMembers } from "./hooks/useMembers.js";
import {
  FORMATIONS_5,
  FORMATIONS_6,
  FORMATIONS_7,
  FORMATIONS_11,
  buildCleanSheetEventsForMatch,
  buildFriendlyDefensiveBlockEvents,
} from "./core/lineups.js";
import {
  createPracticeRuntime,
  restorePracticeRuntime,
} from "./core/practiceRuntime.js";
import {
  getActivePracticeSession,
  endPracticeSession,
  transferPracticeCredit,
} from "./storage/practiceSessionGateway.js";
import {
  createCameraHandoff,
  buildAuthorizedCameraDeepLink,
} from "./storage/cameraHandoffGateway.js";
import { useAuth } from "./auth/AuthContext.jsx";
import { Capacitor } from "@capacitor/core";
import { initialiseNativePushNotifications, pendingNativeNotificationOpen } from "./core/notifications/nativePushNotifications.js";
import { FANM_PRO_CLUBS } from "./data/fanm/fanmTeamLibrary.js";

import {
  buildCurrentMatchFromFixture,
  computeScheduledPlan,
  findNearestValidTarget,
  getFirstPendingFixture,
  markScheduledFixtureCompleted,
} from "./core/scheduledFixtures.js";

import { db, auth, activeFirebaseProjectId } from "./firebaseConfig.js";
import { clubCollectionPath, clubDocPath } from "./core/clubPaths.js";
import { getScopedMatchDoc, getPlayerPhotosCollection } from "./core/clubFirestorePaths.js";
import {
  dataScopeDocPath,
  isPracticeDataScope,
} from "./core/dataScope.js";
import { doc, writeBatch, serverTimestamp, setDoc, collection, getDocs, getDoc, deleteDoc } from "firebase/firestore";

// Page constants
const PAGE_WELCOME = "welcome";
const PAGE_LEAGUE_VENUES = "league-venues";
const PAGE_VENUE_ENTRY = "venue-entry";
const PAGE_HOME = "home";
const PAGE_ENTRY = "entry";
const PAGE_SESSION_SELECTOR = "session-selector";
const PAGE_LANDING = "landing";
const PAGE_CLUB_CHAT = "club-chat";
const PAGE_LIVE = "live";
const PAGE_STATS = "stats";
const PAGE_SQUADS = "squads";
const PAGE_FORMATIONS = "formations";
const PAGE_PLAYER_MENTALITIES = "player-mentalities";
const PAGE_SPECTATOR = "spectator";
const PAGE_NEWS = "news";
const PAGE_PLAYER_PROFILE = "player-profile";
const PAGE_SHOP = "shop";
const PAGE_PLAYER_CARDS = "player-cards";
const PAGE_PEER_REVIEW = "peer-review";
const PAGE_MIGRATION = "migration";
const PAGE_MATCH_SIGNUP = "match-signup";
const PAGE_CLUB_LEAGUE_SEASON = "club-league-season";
const PAGE_PAYMENT = "payment";
const PAGE_VIEW_HIGHLIGHTS = "view-highlights";

const CAMERA_APP_DEEP_LINK_SCHEME = "fiveasidesnearmecamera://open";
const CAMERA_APP_INSTALL_URL = "/five-asides-near-me-camera.apk";
const CAMERA_APP_INSTALL_GUIDE_URL = "/camera-app";
const CAMERA_APP_OPEN_FALLBACK_MS = 1400;

const SESSION_MODE_INTENT_KEY = "fanm_session_mode_intent_v1";

function readSessionModeIntent() {
  if (typeof window === "undefined") return "official";

  try {
    const value = window.sessionStorage.getItem(
      SESSION_MODE_INTENT_KEY
    );

    return value === "practice" ? "practice" : "official";
  } catch {
    return "official";
  }
}

function writeSessionModeIntent(mode) {
  if (typeof window === "undefined") return;

  try {
    window.sessionStorage.setItem(
      SESSION_MODE_INTENT_KEY,
      mode === "practice" ? "practice" : "official"
    );
  } catch {
    // Session-mode choice still works in memory if storage is unavailable.
  }
}

const DEFAULT_LEAGUE_MATCH_SECONDS = 5 * 60;
const DEFAULT_FRIENDLY_MATCH_SECONDS = 60 * 60;
const DEFAULT_MATCH_SECONDS = DEFAULT_FRIENDLY_MATCH_SECONDS;
const MATCH_SECONDS_STORAGE_NAME = "match_seconds_by_type_v1";

const GUEST_OPPONENT_ID = "guest_opponent";
const TURF_KINGS_CHALLENGE_ID = "turf_kings_challenge";
const TURF_KINGS_SLOT_ID = "dark";
const GUEST_OPPONENT_SLOT_ID = "light";

const USE_V2 = true;

const IS_STAGING =
  String(import.meta.env.VITE_USE_STAGING || "").trim().toLowerCase() ===
  "true";

function buildClubStorageKey(name, clubId = DEFAULT_CLUB_ID) {
  const safeName = String(name || "value").trim().replace(/[^a-zA-Z0-9_-]/g, "_");
  const safeClubId = String(clubId || DEFAULT_CLUB_ID)
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "-")
    .replace(/[^a-z0-9_-]/g, "") || DEFAULT_CLUB_ID;

  return `fanm_${safeClubId}_${safeName}`;
}

function getIdentityStorageKey(clubId = DEFAULT_CLUB_ID) {
  return buildClubStorageKey("identity_v1", clubId);
}

function getRefereeDeviceStorageKey(clubId = DEFAULT_CLUB_ID) {
  return buildClubStorageKey("referee_device_id_v1", clubId);
}

function getOrCreateRefereeDeviceId(clubId = DEFAULT_CLUB_ID) {
  if (typeof window === "undefined") return "server-device";

  const key = getRefereeDeviceStorageKey(clubId);

  try {
    const existing = window.localStorage.getItem(key);

    if (existing) return existing;

    const created =
      `device-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

    window.localStorage.setItem(key, created);

    return created;
  } catch {
    return `device-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  }
}

function getSmartOffsetStorageKey(clubId = DEFAULT_CLUB_ID) {
  return buildClubStorageKey("smart_offset_v1", clubId);
}

function getMatchSecondsStorageKey(clubId = DEFAULT_CLUB_ID) {
  return buildClubStorageKey(MATCH_SECONDS_STORAGE_NAME, clubId);
}

function getPlayerCardSnapshotStorageKeys(seasonId, clubId = DEFAULT_CLUB_ID) {
  const safeClubId = String(clubId || DEFAULT_CLUB_ID).trim() || DEFAULT_CLUB_ID;
  const safeSeasonId = String(seasonId || "").trim();

  const keys = safeSeasonId
    ? [
        buildClubStorageKey(`player_card_snapshot_${safeSeasonId}`, safeClubId),
        buildClubStorageKey("player_card_snapshot_latest", safeClubId),
      ]
    : [buildClubStorageKey("player_card_snapshot_latest", safeClubId)];

  if (safeClubId === DEFAULT_CLUB_ID) {
    if (safeSeasonId) keys.push(`tk_player_card_snapshot_${safeSeasonId}`);
    keys.push("tk_player_card_snapshot_latest");
  }

  return keys;
}

/* ---------------- Identity helpers ---------------- */

function safeLower(value) {
  return String(value || "").trim().toLowerCase();
}

function toTitleCaseLoose(value) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

function slugFromLooseName(value) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "_")
    .replace(/[^a-z0-9_]/g, "");
}

function normalizeHexColor(v) {
  const raw = String(v || "").trim().replace(/[^#a-fA-F0-9]/g, "");
  if (!raw) return "";
  if (/^#[0-9a-fA-F]{6}$/.test(raw)) return raw.toUpperCase();
  if (/^[0-9a-fA-F]{6}$/.test(raw)) return `#${raw.toUpperCase()}`;
  return raw.toUpperCase();
}

function isValidHexColor(v) {
  return /^#[0-9A-F]{6}$/.test(String(v || "").trim().toUpperCase());
}

function hexToRgba(hex, alpha = 1) {
  const clean = String(hex || "").replace("#", "");
  if (!/^[0-9A-Fa-f]{6}$/.test(clean)) return `rgba(34, 197, 94, ${alpha})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function themeFromAccent(accent, colorName, text = "#E5E7EB") {
  return {
    accent,
    accentSoft: hexToRgba(accent, 0.18),
    glow: hexToRgba(accent, 0.24),
    text,
    colorName,
  };
}

function getThemeFromColorName(rawColorName = "") {
  const key = String(rawColorName || "").trim().toLowerCase();
  if (!key) return null;

  if (
    key.includes("red") ||
    key.includes("maroon") ||
    key.includes("crimson") ||
    key.includes("burgundy")
  ) {
    return themeFromAccent("#DC2626", "Red");
  }

  if (key.includes("white") || key.includes("cream") || key.includes("ivory")) {
    return themeFromAccent("#F8FAFC", "White", "#F8FAFC");
  }

  if (key.includes("black") || key.includes("dark") || key.includes("charcoal")) {
    return themeFromAccent("#0F172A", "Black", "#CBD5E1");
  }

  if (key.includes("blue") || key.includes("navy")) {
    return themeFromAccent("#2563EB", "Blue");
  }

  if (key.includes("sky") || key.includes("cyan") || key.includes("teal")) {
    return themeFromAccent("#06B6D4", "Sky Blue");
  }

  if (key.includes("green") || key.includes("lime")) {
    return themeFromAccent("#22C55E", "Green", "#BBF7D0");
  }

  if (key.includes("yellow") || key.includes("gold") || key.includes("amber")) {
    return themeFromAccent("#D97706", "Gold", "#FDE68A");
  }

  if (key.includes("orange")) {
    return themeFromAccent("#EA580C", "Orange", "#FED7AA");
  }

  if (key.includes("purple") || key.includes("violet")) {
    return themeFromAccent("#7C3AED", "Purple", "#DDD6FE");
  }

  if (key.includes("pink") || key.includes("magenta")) {
    return themeFromAccent("#DB2777", "Pink", "#FBCFE8");
  }

  if (
    key.includes("slate") ||
    key.includes("grey") ||
    key.includes("gray") ||
    key.includes("silver")
  ) {
    return themeFromAccent("#64748B", "Slate", "#CBD5E1");
  }

  return null;
}

function getTeamTheme(team = {}) {
  const explicitHex = normalizeHexColor(
    team.teamColorHex || team.colorHex || team.teamColor || ""
  );
  const explicitName = toTitleCaseLoose(
    team.teamColorName || team.colorName || ""
  );

  const nameTheme = getThemeFromColorName(explicitName);
  if (nameTheme) {
    return {
      ...nameTheme,
      colorName: explicitName || nameTheme.colorName,
    };
  }

  if (isValidHexColor(explicitHex)) {
    return {
      accent: explicitHex,
      accentSoft: hexToRgba(explicitHex, 0.18),
      glow: hexToRgba(explicitHex, 0.24),
      text: "#E5E7EB",
      colorName: explicitName || "Team Color",
    };
  }

  const key = String(team.label || "").trim().toLowerCase();

  if (
    key.includes("man u") ||
    key.includes("manu") ||
    key.includes("man united") ||
    key.includes("manchester united")
  ) {
    return themeFromAccent("#DC2626", "Red Shirt", "#FECACA");
  }

  if (key.includes("madrid") || key.includes("real madrid")) {
    return themeFromAccent("#F8FAFC", "White Shirt", "#F8FAFC");
  }

  if (key.includes("psg") || key.includes("paris")) {
    return themeFromAccent("#0F172A", "Black Shirt", "#CBD5E1");
  }

  return themeFromAccent("#22C55E", "Green", "#BBF7D0");
}

function getParticipationTeamTheme(team, teamIndex) {
  const baseTheme = getTeamTheme(team);
  if (baseTheme) {
    const normalizedAccent = normalizeHexColor(baseTheme.accent || "");
    const isBlack =
      safeLower(baseTheme.colorName || "").includes("black") ||
      normalizedAccent === "#0F172A" ||
      normalizedAccent === "#000000";

    return {
      accent: baseTheme.accent,
      border: hexToRgba(baseTheme.accent, 0.34),
      background: `linear-gradient(180deg, ${hexToRgba(baseTheme.accent, 0.10)}, rgba(15,23,42,0.86))`,
      soft: hexToRgba(baseTheme.accent, 0.14),
      glow: baseTheme.glow,
      text: baseTheme.text,
      colorName: baseTheme.colorName || "",
      isBlack,
    };
  }

  const fallbackThemes = [
    {
      accent: "#38bdf8",
      border: "rgba(56,189,248,0.34)",
      background:
        "linear-gradient(180deg, rgba(56,189,248,0.10), rgba(15,23,42,0.86))",
      soft: "rgba(56,189,248,0.14)",
      glow: "rgba(56,189,248,0.24)",
      text: "#E5E7EB",
    },
    {
      accent: "#22c55e",
      border: "rgba(34,197,94,0.34)",
      background:
        "linear-gradient(180deg, rgba(34,197,94,0.10), rgba(15,23,42,0.86))",
      soft: "rgba(34,197,94,0.14)",
      glow: "rgba(34,197,94,0.24)",
      text: "#BBF7D0",
    },
    {
      accent: "#facc15",
      border: "rgba(250,204,21,0.34)",
      background:
        "linear-gradient(180deg, rgba(250,204,21,0.10), rgba(15,23,42,0.86))",
      soft: "rgba(250,204,21,0.14)",
      glow: "rgba(250,204,21,0.24)",
      text: "#FDE68A",
    },
  ];

  return {
    ...fallbackThemes[teamIndex % fallbackThemes.length],
    colorName: "",
    isBlack: false,
  };
}

function getStoredRole(identity) {
  const role = String(identity?.actingRole || identity?.role || "spectator")
    .trim()
    .toLowerCase();

  if (
    role === "admin" ||
    role === "captain" ||
    role === "player" ||
    role === "spectator"
  ) {
    return role;
  }

  return "spectator";
}

function getRealStoredRole(identity) {
  const role = String(identity?.realRole || identity?.role || "spectator")
    .trim()
    .toLowerCase();

  if (
    role === "admin" ||
    role === "captain" ||
    role === "player" ||
    role === "spectator"
  ) {
    return role;
  }

  return "spectator";
}

function ensureIdentityShape(identity) {
  if (!identity || typeof identity !== "object") return null;

  const storedRole = getStoredRole(identity);

  return {
    ...identity,
    role: identity.role || storedRole,
    actingRole: identity.actingRole || storedRole,
  };
}

function getIdentityCandidateStrings(identity) {
  if (!identity || typeof identity !== "object") return [];

  const values = [
    identity.memberId,
    identity.playerId,
    identity.shortName,
    identity.fullName,
    identity.displayName,
    identity.name,
    identity.playerName,
    identity.email,
  ]
    .map((v) => String(v || "").trim())
    .filter(Boolean);

  const expanded = [];

  values.forEach((value) => {
    expanded.push(value);
    expanded.push(toTitleCaseLoose(value));

    const first = String(value).trim().split(/\s+/)[0] || "";
    if (first) expanded.push(first);
  });

  return Array.from(new Set(expanded.map((v) => safeLower(v)).filter(Boolean)));
}

function getTeamCaptainCandidateStrings(team = {}) {
  const values = [
    team?.captainId,
    team?.captain,
    team?.captainName,
    team?.captainEmail,
  ]
    .map((v) => String(v || "").trim())
    .filter(Boolean);

  return Array.from(
    new Set(
      values
        .flatMap((value) => {
          const first = String(value).trim().split(/\s+/)[0] || "";
          return [value, toTitleCaseLoose(value), first];
        })
        .map((v) => safeLower(v))
        .filter(Boolean)
    )
  );
}

function isCaptainFromTeams(identity, teams = []) {
  const identityKeys = getIdentityCandidateStrings(identity);
  if (identityKeys.length === 0) return false;

  return (teams || []).some((team) => {
    const captainKeys = getTeamCaptainCandidateStrings(team);
    if (captainKeys.length === 0) return false;

    return captainKeys.some((key) => identityKeys.includes(key));
  });
}

function deriveActiveRole(identity, teams = []) {
  const storedRole = getStoredRole(identity);

  // Admin "View As" is an explicit experience override.
  // When an admin deliberately chooses Captain, Player, or Spectator,
  // that selected role must win over dynamic captain detection.
  if (identity?.isRolePreview === true) {
    if (
      storedRole === "admin" ||
      storedRole === "captain" ||
      storedRole === "player" ||
      storedRole === "spectator"
    ) {
      return storedRole;
    }
  }

  const isDynamicCaptain = isCaptainFromTeams(identity, teams);

  if (storedRole === "spectator") return "spectator";
  if (storedRole === "admin") return "admin";
  if (isDynamicCaptain || storedRole === "captain") return "captain";

  return "player";
}

function buildDefaultFiveVFiveTeams() {
  return [
    {
      id: "dark",
      label: "Dark",
      abbrev: "DARK",
      teamColorName: "Black",
      teamColorHex: "#0F172A",
      players: [],
      captainId: null,
      captain: "",
    },
    {
      id: "light",
      label: "Light",
      abbrev: "LIGT",
      teamColorName: "White",
      teamColorHex: "#F8FAFC",
      players: [],
      captainId: null,
      captain: "",
    },
  ];
}

function normalizeFiveVFiveTeams(teams = []) {
  return (Array.isArray(teams) ? teams : []).map((team) => ({
    ...team,
    id: String(team?.id || "").trim(),
    label: String(team?.label || "").trim(),
    abbrev: String(team?.abbrev || "").trim(),
    teamColorName: String(team?.teamColorName || team?.colorName || "").trim(),
    teamColorHex: String(team?.teamColorHex || team?.colorHex || "").trim(),
    players: Array.isArray(team?.players) ? [...team.players] : [],
    captainId: team?.captainId || null,
    captain: String(team?.captain || "").trim(),
  }));
}

function isGuestOpponentTeam(team = {}) {
  return (
    team?.id === GUEST_OPPONENT_ID ||
    team?.isGuestOpponent === true ||
    team?.temporaryGuestOpponent === true
  );
}

function isTurfKingsChallengeTeam(team = {}) {
  return (
    team?.id === TURF_KINGS_CHALLENGE_ID ||
    team?.isTurfKingsChallengeTeam === true ||
    team?.temporaryChallengeTeam === true
  );
}

function stripFriendlyChallengeFlags(team = {}) {
  const {
    guestChallengeActive,
    isGuestOpponent,
    temporaryGuestOpponent,
    temporaryChallengeTeam,
    isTurfKingsChallengeTeam,
    challengeRole,
    originalFriendlySlotId,
    challengeDate,
    challengeKickoff,
    challengeVenue,
    ...safe
  } = team || {};

  return safe;
}

function ensureFiveVFiveTeamsShape(rawTeams) {
  const incoming = normalizeFiveVFiveTeams(rawTeams);
  const defaults = buildDefaultFiveVFiveTeams();

  const byId = new Map(
    incoming
      .filter((team) => team?.id === TURF_KINGS_SLOT_ID || team?.id === GUEST_OPPONENT_SLOT_ID)
      .map((team) => [team.id, stripFriendlyChallengeFlags(team)])
  );

  return defaults.map((baseTeam) => {
    const incomingTeam = byId.get(baseTeam.id) || {};

    return {
      ...baseTeam,
      ...incomingTeam,
      id: baseTeam.id,
      label:
        String(incomingTeam.label || "").trim() ||
        baseTeam.label,
      abbrev:
        String(incomingTeam.abbrev || "").trim() ||
        baseTeam.abbrev,
      teamColorName:
        String(incomingTeam.teamColorName || incomingTeam.colorName || baseTeam.teamColorName).trim() ||
        baseTeam.teamColorName,
      teamColorHex:
        String(incomingTeam.teamColorHex || incomingTeam.colorHex || baseTeam.teamColorHex).trim() ||
        baseTeam.teamColorHex,
      players: Array.isArray(incomingTeam.players) ? [...incomingTeam.players] : [],
      captainId: incomingTeam.captainId || null,
      captain: String(incomingTeam.captain || "").trim(),
    };
  });
}

function getActiveFriendlyTeams(fiveVFiveTeams = []) {
  return ensureFiveVFiveTeamsShape(fiveVFiveTeams).slice(0, 2);
}


function repairLeagueCurrentMatch(match, teams = [], fallbackActiveTeamIds = []) {
  const safeTeams = Array.isArray(teams) ? teams.filter((team) => team?.id) : [];
  const teamIds = safeTeams.map((team) => team.id);

  if (teamIds.length < 2) {
    return {
      teamAId: teamIds[0] || null,
      teamBId: teamIds[1] || null,
      standbyId: teamIds[2] || null,
    };
  }

  const fallbackIds = Array.from(
    new Set(
      (Array.isArray(fallbackActiveTeamIds) ? fallbackActiveTeamIds : []).filter(
        (teamId) => teamIds.includes(teamId)
      )
    )
  );

  const rawA = match?.teamAId || null;
  const rawB = match?.teamBId || null;
  const rawStandby = match?.standbyId || null;

  const hasValidDistinctPair =
    rawA && rawB && rawA !== rawB && teamIds.includes(rawA) && teamIds.includes(rawB);

  if (hasValidDistinctPair) {
    return {
      teamAId: rawA,
      teamBId: rawB,
      standbyId:
        rawStandby &&
        teamIds.includes(rawStandby) &&
        rawStandby !== rawA &&
        rawStandby !== rawB
          ? rawStandby
          : teamIds.find((teamId) => teamId !== rawA && teamId !== rawB) || null,
    };
  }

  const teamAId = fallbackIds[0] || teamIds[0] || null;
  const teamBId =
    fallbackIds.find((teamId) => teamId !== teamAId) ||
    teamIds.find((teamId) => teamId !== teamAId) ||
    null;

  return {
    teamAId,
    teamBId,
    standbyId: teamIds.find((teamId) => teamId !== teamAId && teamId !== teamBId) || null,
  };
}


/* ---------------- State helpers ---------------- */

function ensureSeasonSchedulingShape(season) {
  if (!season || typeof season !== "object") return season;

  const teamIds = Array.isArray(season?.teams)
    ? season.teams.map((team) => team?.id).filter(Boolean)
    : [];

  const rawActiveTeamIds = Array.isArray(season?.activeTeamIds)
    ? season.activeTeamIds.filter(Boolean)
    : [];

  const normalizedActiveTeamIds = Array.from(
    new Set(
      (rawActiveTeamIds.length ? rawActiveTeamIds : teamIds.slice(0, 2)).filter(
        (teamId) => teamIds.includes(teamId)
      )
    )
  ).slice(0, 2);

  const legacyGameFormat = season?.cameraGameFormat || GAME_FORMAT.FIVE_V_FIVE;
  const resolvedMatchType = normalizeMatchMode(
    season?.matchType || legacyGameFormat,
    MATCH_TYPE.FRIENDLY
  );
  const resolvedGameFormat = resolveGameFormat(season.gameFormat, legacyGameFormat);

  return {
    ...season,
    matchType: resolvedMatchType,
    gameFormat: resolvedGameFormat,
    activeTeamIds:
      normalizedActiveTeamIds.length >= 2
        ? normalizedActiveTeamIds
        : teamIds.slice(0, 2),
    fiveVFiveTeams:
      season?.isPracticeSeason || String(season?.seasonId || "").startsWith("practice")
        ? normalizeFiveVFiveTeams(season?.fiveVFiveTeams)
        : ensureFiveVFiveTeamsShape(season?.fiveVFiveTeams),
    matchMode: season?.matchMode || "round_robin",
    scheduledTarget:
      Number.isInteger(Number(season?.scheduledTarget)) &&
      Number(season?.scheduledTarget) > 0
        ? Number(season.scheduledTarget)
        : null,
    scheduledFixtures: Array.isArray(season?.scheduledFixtures)
      ? season.scheduledFixtures
      : [],
    liveMatchDraft: season?.liveMatchDraft || null,
  };
}

window.__TEST_NORMALIZE__ = ensureSeasonSchedulingShape;


function ensureV2StateShape(s) {
  const fallback = emptyClubState("unselected");
  if (!s || typeof s !== "object") return fallback;

  const activeSeasonId =
    s.activeSeasonId || s.seasons?.[0]?.seasonId || fallback.activeSeasonId;

  const seasons =
    Array.isArray(s.seasons) && s.seasons.length
      ? s.seasons.map(ensureSeasonSchedulingShape)
      : fallback.seasons.map(ensureSeasonSchedulingShape);

  return {
    ...fallback,
    ...s,
    activeSeasonId,
    seasons,
    playerPhotosByName: s.playerPhotosByName || {},
    yearEndAttendance: s.yearEndAttendance || [],
  };
}

function getActiveSeasonFromV2State(v2State) {
  const safe = ensureV2StateShape(v2State);
  const season =
    safe.seasons.find((x) => x?.seasonId === safe.activeSeasonId) ||
    safe.seasons[0];
  return { safeV2: safe, activeSeason: season };
}

function nextSeasonIdFromExisting(seasons) {
  const safe = Array.isArray(seasons) ? seasons : [];
  const maxNo = safe.reduce((acc, s) => {
    const n = Number(s?.seasonNo);
    return Number.isFinite(n) ? Math.max(acc, n) : acc;
  }, 0);

  const newSeasonNo = maxNo + 1;
  return { seasonId: `2026-S${newSeasonNo}`, seasonNo: newSeasonNo };
}

function buildUpdatedResultFromEvents(result, eventsForSeason) {
  if (!result) return result;

  const matchNo = Number(result?.matchNo);
  const safeEvents = Array.isArray(eventsForSeason) ? eventsForSeason : [];

  const goalsA = safeEvents.filter(
    (e) =>
      Number(e?.matchNo) === matchNo &&
      e?.type === "goal" &&
      e?.teamId === result?.teamAId
  ).length;

  const goalsB = safeEvents.filter(
    (e) =>
      Number(e?.matchNo) === matchNo &&
      e?.type === "goal" &&
      e?.teamId === result?.teamBId
  ).length;

  let winnerId = null;
  let isDraw = false;

  if (goalsA === goalsB) {
    isDraw = true;
  } else if (goalsA > goalsB) {
    winnerId = result?.teamAId ?? null;
  } else {
    winnerId = result?.teamBId ?? null;
  }

  return {
    ...result,
    goalsA,
    goalsB,
    winnerId,
    isDraw,
  };
}

/* ---------------- Participation helpers ---------------- */

function getPlayerDisplayNameFromTeamEntry(entry) {
  if (typeof entry === "string") return toTitleCaseLoose(entry);
  if (!entry || typeof entry !== "object") return "";
  return toTitleCaseLoose(
    entry.fullName ||
      entry.displayName ||
      entry.shortName ||
      entry.name ||
      entry.playerName ||
      ""
  );
}

function getPlayerShortNameFromTeamEntry(entry) {
  if (typeof entry === "string") {
    const pretty = toTitleCaseLoose(entry);
    return pretty.split(/\s+/)[0] || pretty;
  }
  if (!entry || typeof entry !== "object") return "";
  return toTitleCaseLoose(
    entry.shortName ||
      entry.name ||
      entry.displayName ||
      entry.fullName ||
      entry.playerName ||
      ""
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
  const lookup = new Map();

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
      member?.email,
    ]
      .map((v) => String(v || "").trim())
      .filter(Boolean);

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
      entry.playerName,
    ]
      .map((v) => String(v || "").trim())
      .filter(Boolean);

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
  const seen = new Set();
  const out = [];

  rawPlayers.forEach((entry) => {
    const matchedMember = resolveMemberFromEntry(entry, memberLookup);

    const playerId = matchedMember
      ? String(
          matchedMember.id ||
            matchedMember.memberId ||
            matchedMember.playerId ||
            getPlayerIdFromTeamEntry(entry)
        ).trim()
      : getPlayerIdFromTeamEntry(entry);

    const playerName = matchedMember
      ? toTitleCaseLoose(
          matchedMember.fullName ||
            matchedMember.displayName ||
            matchedMember.shortName ||
            matchedMember.name ||
            matchedMember.playerName ||
            ""
        )
      : getPlayerDisplayNameFromTeamEntry(entry);

    const shortName = matchedMember
      ? toTitleCaseLoose(
          matchedMember.shortName ||
            matchedMember.name ||
            matchedMember.displayName ||
            matchedMember.fullName ||
            ""
        )
      : getPlayerShortNameFromTeamEntry(entry);

    if (!playerId || !playerName) return;
    if (seen.has(playerId)) return;
    seen.add(playerId);

    out.push({
      playerId,
      playerName,
      shortName: shortName || playerName,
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

  return Math.round((matches * 5) / size);
}

function buildParticipationEntryKey(teamId, playerId) {
  return `${String(teamId || "").trim()}__${String(playerId || "").trim()}`;
}




/*
 * Friendly participation is based on actual verified pitch presence.
 *
 * A player receives matchesPlayed: 1 only when they appeared in a
 * confirmed on-pitch position at least once during the match.
 *
 * Bench membership alone does NOT count as an appearance.
 *
 * We deliberately retain zero-appearance squad members in the archive
 * so downstream Player Cards / Peer Review can distinguish:
 *   squad member who did not play
 * from
 *   player who actually entered the pitch.
 */
function buildFriendlyActualParticipationEntries({
  teams = [],
  results = [],
  members = [],
  verifiedLineups = null,
  lineupTimeline = [],
}) {
  const baseEntries = buildDefaultParticipationEntries({
    teams,
    results,
    members,
  });

  const appearedByTeam = new Map();

  const recordSnapshotBundle = (snapshotBundle) => {
    if (!snapshotBundle || typeof snapshotBundle !== "object") return;

    Object.entries(snapshotBundle).forEach(([teamId, snapshot]) => {
      if (!teamId || !snapshot || typeof snapshot !== "object") return;

      if (!appearedByTeam.has(teamId)) {
        appearedByTeam.set(teamId, new Set());
      }

      const appeared = appearedByTeam.get(teamId);

      Object.values(snapshot.positions || {}).forEach((rawName) => {
        const name = toTitleCaseLoose(rawName || "");
        if (!name) return;

        const slug = slugFromLooseName(name);
        if (slug) appeared.add(slug);
      });
    });
  };

  /*
   * The initial/final verified snapshot is valid evidence even for
   * older Friendly records that do not yet contain a timeline.
   */
  recordSnapshotBundle(verifiedLineups);

  (Array.isArray(lineupTimeline) ? lineupTimeline : []).forEach((entry) => {
    recordSnapshotBundle(entry?.snapshots || null);
  });

  return baseEntries.map((entry) => {
    const appeared =
      appearedByTeam.get(entry.teamId) ||
      new Set();

    const playerSlug = slugFromLooseName(
      entry.playerName ||
      entry.shortName ||
      entry.playerId ||
      ""
    );

    return {
      ...entry,

      /*
       * Friendly is a one-match archive entry.
       * Therefore actual participation is binary:
       * 1 = entered the pitch
       * 0 = remained off the pitch for the whole match.
       */
      expectedFullMatches: 1,
      matchesPlayed:
        playerSlug && appeared.has(playerSlug)
          ? 1
          : 0,
    };
  });
}


function getPeerReviewSessionTimestamp(session = {}) {
  const values = [
    session?.completedAtISO,
    session?.createdAtISO,
    session?.createdAt,
    session?.date,
    session?.matchDayId,
    session?.id,
  ];

  for (const value of values) {
    if (value?.toDate && typeof value.toDate === "function") {
      const timestamp = value.toDate().getTime();
      if (Number.isFinite(timestamp)) return timestamp;
    }

    const timestamp = new Date(value || "").getTime();
    if (Number.isFinite(timestamp)) return timestamp;
  }

  return 0;
}

function buildPeerReviewTeamsFromCompletedSession(session = null) {
  if (!session || typeof session !== "object") return [];

  const appearances = Array.isArray(session?.playerAppearances)
    ? session.playerAppearances
    : [];

  const archivedTeams = Array.isArray(session?.teams)
    ? session.teams
    : [];

  const archivedTeamByKey = new Map();

  archivedTeams.forEach((team) => {
    const keys = [
      team?.id,
      team?.label,
      team?.name,
    ]
      .map((value) => String(value || "").trim().toLowerCase())
      .filter(Boolean);

    keys.forEach((key) => archivedTeamByKey.set(key, team));
  });

  if (appearances.length > 0) {
    const teamsByKey = new Map();

    appearances.forEach((entry, index) => {
      const playerName = toTitleCaseLoose(
        entry?.playerName ||
        entry?.fullName ||
        entry?.displayName ||
        entry?.shortName ||
        entry?.name ||
        ""
      );

      if (!playerName) return;

      const rawTeamId = String(
        entry?.teamId ||
        entry?.teamName ||
        entry?.teamLabel ||
        `team-${index + 1}`
      ).trim();

      const teamLabel = toTitleCaseLoose(
        entry?.teamName ||
        entry?.teamLabel ||
        entry?.teamId ||
        `Team ${index + 1}`
      );

      const teamKey = rawTeamId || teamLabel;
      if (!teamKey) return;

      const archivedTeam =
        archivedTeamByKey.get(rawTeamId.toLowerCase()) ||
        archivedTeamByKey.get(teamLabel.toLowerCase()) ||
        null;

      if (!teamsByKey.has(teamKey)) {
        teamsByKey.set(teamKey, {
          id: rawTeamId || teamKey,
          label:
            String(
              archivedTeam?.label ||
              archivedTeam?.name ||
              teamLabel ||
              rawTeamId ||
              "Team"
            ).trim(),
          teamColorName: String(
            archivedTeam?.teamColorName ||
            archivedTeam?.colorName ||
            ""
          ).trim(),
          teamColorHex: String(
            archivedTeam?.teamColorHex ||
            archivedTeam?.colorHex ||
            archivedTeam?.teamColor ||
            ""
          ).trim(),
          players: [],
        });
      }

      const team = teamsByKey.get(teamKey);

      const playerKey = String(
        entry?.playerId ||
        entry?.memberId ||
        playerName
      )
        .trim()
        .toLowerCase();

      const alreadyPresent = team.players.some((player) => {
        const existingKey = String(
          player?.playerId ||
          player?.id ||
          player?.name ||
          ""
        )
          .trim()
          .toLowerCase();

        return existingKey === playerKey;
      });

      if (alreadyPresent) return;

      team.players.push({
        id:
          String(entry?.playerId || entry?.memberId || "").trim() ||
          playerKey,
        playerId:
          String(entry?.playerId || "").trim() ||
          playerKey,
        memberId: entry?.memberId || null,
        name: playerName,
        displayName: playerName,
        fullName: playerName,
        shortName:
          toTitleCaseLoose(entry?.shortName || "") ||
          playerName.split(/\s+/)[0] ||
          playerName,
      });
    });

    return Array.from(teamsByKey.values()).filter(
      (team) =>
        Array.isArray(team?.players) &&
        team.players.length > 0
    );
  }

  /*
    Compatibility with older archives:
    Friendly already saved full team snapshots even when
    playerAppearances was empty.
  */
  return archivedTeams
    .map((team, index) => ({
      ...team,
      id:
        String(team?.id || "").trim() ||
        `team-${index + 1}`,
      label:
        String(team?.label || team?.name || "").trim() ||
        `Team ${index + 1}`,
      players: Array.isArray(team?.players)
        ? team.players
        : [],
    }))
    .filter(
      (team) =>
        Array.isArray(team.players) &&
        team.players.length > 0
    );
}

function readRenderedPlayerCardSnapshotFromLocalStorage(seasonId, clubId = DEFAULT_CLUB_ID) {
  if (typeof window === "undefined") return null;

  const safeSeasonId = String(seasonId || "").trim();
  const keys = getPlayerCardSnapshotStorageKeys(safeSeasonId, clubId);

  for (const key of keys) {
    try {
      const raw = window.localStorage.getItem(key);
      if (!raw) continue;

      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object") continue;
      if (!parsed.players || typeof parsed.players !== "object") continue;

      if (safeSeasonId && parsed.seasonId && String(parsed.seasonId) !== safeSeasonId) {
        continue;
      }

      return parsed;
    } catch {
      // ignore bad localStorage snapshots
    }
  }

  return null;
}

function buildFinalPlayerCardSnapshot({
  season,
  renderedPlayerCardSnapshot = null,
}) {
  const safeSeason =
    season && typeof season === "object"
      ? season
      : {};

  /*
   * Keep the shared club state compact.
   *
   * Historical player cards are rebuilt from the archived season's
   * matchDayHistory, teams, results, events and appearances. Exact
   * rendered cards must never be embedded in clubs/{clubId}/state/main,
   * because that duplicates the season and can exceed Firestore's
   * one-document size limit.
   */
  return {
    createdAt: new Date().toISOString(),
    seasonId: safeSeason.seasonId || "",
    seasonNo: Number(safeSeason.seasonNo || 0),
    source: "end_season_compact_rebuild_from_archived_history",
    players: {},
    renderedSnapshotCreatedAt:
      renderedPlayerCardSnapshot?.createdAt || null,
    rebuildFromArchivedHistory: true,
    weights: {
      formStats: 0.55,
      formPeer: 0.45,
      attributeAdmin: 0.5,
      attributePeer: 0.5,
      overallStats: 0.4,
      overallPeer: 0.3,
      overallForm: 0.3,
    },
  };
}

async function saveParticipationForMatchDay({
  seasonId,
  seasonNo,
  matchDayId,
  createdAtISO,
  playerAppearances,
  dataScope = null,
}) {
  const safeSeasonId = String(seasonId || "").trim();
  const safeMatchDayId = String(matchDayId || "").trim();

  if (!safeSeasonId || !safeMatchDayId) return;

  const safeAppearances = Array.isArray(playerAppearances)
    ? playerAppearances
    : [];

  const batch = writeBatch(db);

  safeAppearances.forEach((entry) => {
    const attendanceDocId = `${safeMatchDayId}__${entry.playerId}`;
    const attendanceRef = isPracticeDataScope(dataScope)
      ? doc(
          db,
          dataScopeDocPath(
            "attendance",
            attendanceDocId,
            dataScope
          )
        )
      : doc(
          db,
          "clubs",
          dataScope?.clubId || DEFAULT_CLUB_ID,
          "seasons",
          safeSeasonId,
          "attendance",
          attendanceDocId
        );

    const teamMatches = Number(entry.teamMatches || 0);
    const expectedFullMatches = Number(entry.expectedFullMatches || 0);
    const matchesPlayed = Number(entry.matchesPlayed || 0);

    batch.set(
      attendanceRef,
      {
        seasonId: safeSeasonId,
        seasonNo: Number(seasonNo || 1),
        matchDayId: safeMatchDayId,
        playerId: entry.playerId,
        playerName: entry.playerName,
        shortName: entry.shortName || entry.playerName,
        teamId: entry.teamId,
        teamName: entry.teamName,
        squadSize: Number(entry.squadSize || 0),
        teamMatches,
        expectedFullMatches,
        matchesPlayed,
        participationRate:
          expectedFullMatches > 0 ? matchesPlayed / expectedFullMatches : 0,
        source: "end_match_day_confirmed_participation",
        createdAtISO,
        updatedAtISO: new Date().toISOString(),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  });

  await batch.commit();
}


function safeJsonParse(value, fallback = null) {
  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
}

function normalizeReturnedHighlight(raw, fallbackMatchNo = null, fallbackGameFormat = "5_V_5") {
  if (!raw || typeof raw !== "object") return null;

  const clipId =
    String(raw.clipId || raw.id || raw.highlightId || "").trim() ||
    `clip-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

  const tag = String(raw.tag || raw.type || raw.category || "goal").trim() || "goal";
  const normalizedTag = safeLower(tag).includes("save")
    ? "save"
    : safeLower(tag).includes("skill")
    ? "skill"
    : "goal";

  const scorerLike =
    raw.goalScorerName ||
    raw.goalScorer ||
    raw.scorer ||
    raw.playerName ||
    raw.keeperName ||
    raw.skillPlayer ||
    "";

  const teamName =
    raw.teamName ||
    raw.teamLabel ||
    raw.team ||
    "";

  const mediaUrl =
    raw.videoUrl ||
    raw.downloadUrl ||
    raw.mediaUrl ||
    raw.fileUrl ||
    raw.uri ||
    raw.videoUri ||
    "";

  return {
    clipId,
    id: clipId,
    highlightId: clipId,
    tag: normalizedTag,
    type: normalizedTag,
    title: raw.title || "",
    playerName: toTitleCaseLoose(scorerLike || "Unknown"),
    goalScorerName: normalizedTag === "goal" ? toTitleCaseLoose(scorerLike || "Unknown") : "",
    scorer: normalizedTag === "goal" ? toTitleCaseLoose(scorerLike || "Unknown") : "",
    keeperName: normalizedTag === "save" ? toTitleCaseLoose(scorerLike || "Unknown") : "",
    skillPlayer: normalizedTag === "skill" ? toTitleCaseLoose(scorerLike || "Unknown") : "",
    teamId: raw.teamId || null,
    teamName: teamName ? toTitleCaseLoose(teamName) : "",
    matchId: raw.matchId || raw.matchContext?.matchId || null,
    organisingClubId: raw.organisingClubId || raw.clubId || raw.matchContext?.organisingClubId || null,
    captureRequestId: raw.captureRequestId || raw.requestId || raw.event?.captureRequestId || null,
    capturedAtISO: raw.capturedAtISO || raw.capturedAt || null,
    capturedAtMs: raw.capturedAtMs || raw.capturedAtMillis || raw.requestedAtMillis || null,
    matchNo:
      Number(raw.matchNo || raw.matchContext?.matchNo) > 0
        ? Number(raw.matchNo || raw.matchContext?.matchNo)
        : fallbackMatchNo,
    seasonId: raw.seasonId || null,
    gameFormat: raw.gameFormat || fallbackGameFormat,
    videoUrl: mediaUrl,
    downloadUrl: mediaUrl,
    mediaUrl,
    fileUrl: mediaUrl,
    uri: mediaUrl,
    createdAt: raw.createdAt || raw.timestamp || new Date().toISOString(),
    thumbnailUrl: raw.thumbnailUrl || raw.thumbnail || "",
    votes: 0,
  };
}

function parseHighlightsReturnPayloadFromUrl(urlLike) {
  if (!urlLike || typeof urlLike !== "string") return [];
  const url = String(urlLike);
  const payloadMatch = url.match(/[?&]payload=([^&]+)/);
  if (!payloadMatch) return [];
  const decoded = decodeURIComponent(payloadMatch[1] || "");
  const parsed = safeJsonParse(decoded, null);
  if (!parsed) return [];

  if (Array.isArray(parsed)) return parsed;
  if (Array.isArray(parsed.highlights)) return parsed.highlights;
  if (Array.isArray(parsed.clips)) return parsed.clips;
  if (parsed.highlight || parsed.clip) return [parsed.highlight || parsed.clip];
  return [parsed];
}

function buildCurrentMatchDayId(activeSeasonId, gameFormat, currentMatchNo, matchType = null) {
  const today = new Date().toISOString().slice(0, 10);
  const resolvedType = normalizeMatchMode(matchType || gameFormat, MATCH_TYPE.FRIENDLY);

  if (resolvedType === MATCH_TYPE.LEAGUE) {
    return `${String(activeSeasonId || "season").trim() || "season"}__${today}`;
  }

  const safeFormat = normalizeGameFormat(gameFormat, GAME_FORMAT.FIVE_V_FIVE)
    .toLowerCase()
    .replace(/_/g, "");

  return `${safeFormat}__${today}`;
}

function buildVideoHighlightsMatchId({
  activeSeasonId,
  gameFormat,
  currentMatchNo,
  matchType,
  currentMatch,
  kickoffAt,
} = {}) {
  const today = new Date(kickoffAt || Date.now()).toISOString().slice(0, 10);
  const resolvedType = normalizeMatchMode(matchType || gameFormat, MATCH_TYPE.FRIENDLY);
  const resolvedFormat = normalizeGameFormat(gameFormat || GAME_FORMAT.FIVE_V_FIVE)
    .toLowerCase()
    .replace(/_/g, "");

  if (resolvedType === MATCH_TYPE.LEAGUE) {
    const seasonPart = String(activeSeasonId || "season").trim() || "season";
    const matchPart = Number(currentMatchNo || 1);
    const teamA = String(currentMatch?.teamAId || "teamA")
      .trim()
      .replace(/[^a-zA-Z0-9_-]/g, "");
    const teamB = String(currentMatch?.teamBId || "teamB")
      .trim()
      .replace(/[^a-zA-Z0-9_-]/g, "");

    return `league__${seasonPart}__match_${matchPart}__${teamA}_vs_${teamB}`;
  }

  const kickoffKey = kickoffAt ? `__${new Date(kickoffAt).getTime()}__${Number(currentMatchNo || 1)}` : "";
  return `friendly__${resolvedFormat}__${today}${kickoffKey}`;
}


function buildRawHighlightFirebaseDoc(highlight, options = {}) {
  const {
    matchDayId,
    currentMatchNo = 1,
    activeSeasonId = null,
    matchType = MATCH_TYPE.FRIENDLY,
    gameFormat = "5_V_5",
    identity = null,
  } = options;

  const safeClipId = String(
    highlight?.clipId || highlight?.id || highlight?.highlightId || ""
  ).trim();

  if (!safeClipId) return null;

  const safeTag = String(highlight?.tag || highlight?.type || "goal").trim() || "goal";
  const createdBy =
    identity?.memberId ||
    identity?.playerId ||
    identity?.email ||
    identity?.shortName ||
    identity?.fullName ||
    identity?.displayName ||
    null;

  return {
    clipId: safeClipId,
    matchDayId: String(matchDayId || "").trim() || null,
    matchId: highlight?.matchId || null,
    matchNo:
      Number.isFinite(Number(highlight?.matchNo)) && Number(highlight?.matchNo) > 0
        ? Number(highlight.matchNo)
        : Number(currentMatchNo || 1),
    seasonId: matchType === MATCH_TYPE.FRIENDLY ? null : activeSeasonId || highlight?.seasonId || null,
    matchType: normalizeMatchMode(matchType || highlight?.matchType || gameFormat),
    gameFormat: normalizeGameFormat(gameFormat || highlight?.cameraGameFormat || GAME_FORMAT.FIVE_V_FIVE),
    tag: safeTag,
    type: safeTag,
    playerName: highlight?.playerName || null,
    goalScorerName:
      safeLower(safeTag).includes("goal")
        ? highlight?.goalScorerName || highlight?.scorer || highlight?.playerName || null
        : null,
    scorer:
      safeLower(safeTag).includes("goal")
        ? highlight?.scorer || highlight?.goalScorerName || highlight?.playerName || null
        : null,
    keeperName:
      safeLower(safeTag).includes("save")
        ? highlight?.keeperName || highlight?.playerName || null
        : null,
    skillPlayer:
      safeLower(safeTag).includes("skill")
        ? highlight?.skillPlayer || highlight?.playerName || null
        : null,
    teamId: highlight?.teamId || null,
    teamName: highlight?.teamName || null,
    title: highlight?.title || null,
    videoUrl:
      highlight?.videoUrl ||
      highlight?.downloadUrl ||
      highlight?.mediaUrl ||
      highlight?.fileUrl ||
      highlight?.uri ||
      null,
    thumbnailUrl: highlight?.thumbnailUrl || highlight?.thumbnail || null,
    status: "raw",
    createdBy,
    createdAtISO: highlight?.createdAt || new Date().toISOString(),
    updatedAtISO: new Date().toISOString(),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}


async function saveHighlightVotesToFirebase({
  matchDayId,
  userId,
  userName,
  votesByUser,
  activeClubId = DEFAULT_CLUB_ID,
}) {
  const safeMatchDayId = String(matchDayId || "").trim();
  const safeUserId = String(userId || "").trim();
  if (!safeMatchDayId || !safeUserId) return;

  const userVotes = votesByUser?.[safeUserId] || {};
  const voteRef = doc(db, clubDocPath("matchdays", safeMatchDayId, activeClubId), "highlight_votes", safeUserId);

  await setDoc(
    voteRef,
    {
      userId: safeUserId,
      userName: String(userName || "").trim() || "Unknown",
      goal: userVotes.goal || null,
      skill: userVotes.skill || null,
      save: userVotes.save || null,
      updatedAtISO: new Date().toISOString(),
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );
}

async function loadHighlightVotesFromFirebase(matchDayId, activeClubId = DEFAULT_CLUB_ID) {
  const safeMatchDayId = String(matchDayId || "").trim();
  if (!safeMatchDayId) return {};

  const votesRef = collection(db, clubDocPath("matchdays", safeMatchDayId, activeClubId), "highlight_votes");
  const snapshot = await getDocs(votesRef);

  const votes = {};
  snapshot.forEach((docSnap) => {
    const raw = docSnap.data?.() || {};
    const userId = String(raw.userId || docSnap.id || "").trim();
    if (!userId) return;
    votes[userId] = {
      goal: raw.goal || null,
      skill: raw.skill || null,
      save: raw.save || null,
    };
  });

  return votes;
}


async function archiveWinningHighlightsToFirebase({
  matchDayId,
  archiveSelection,
  activeSeasonId,
  matchType = MATCH_TYPE.FRIENDLY,
  gameFormat,
  currentMatchNo,
  activeClubId = DEFAULT_CLUB_ID,
}) {
  const safeMatchDayId = String(matchDayId || "").trim();
  if (!safeMatchDayId) return;

  const selection = archiveSelection || {};
  const topGoals = Array.isArray(selection.topGoals) ? selection.topGoals : [];
  const bestSkill = selection.bestSkill || null;
  const bestSave = selection.bestSave || null;

  const winners = [
    ...topGoals.map((item, index) => ({
      ...item,
      archiveCategory: "goal",
      archiveRank: index + 1,
      goalScorerName: toTitleCaseLoose(
        item?.goalScorerName || item?.scorer || item?.playerName || "Unknown"
      ),
    })),
    ...(bestSkill
      ? [
          {
            ...bestSkill,
            archiveCategory: "skill",
            archiveRank: 1,
          },
        ]
      : []),
    ...(bestSave
      ? [
          {
            ...bestSave,
            archiveCategory: "save",
            archiveRank: 1,
          },
        ]
      : []),
  ];

  const batch = writeBatch(db);

  winners.forEach((winner, index) => {
    const clipId = String(winner?.clipId || winner?.id || `winner-${index}`).trim();
    if (!clipId) return;

    const archiveRef = doc(db, clubDocPath("matchdays", safeMatchDayId, activeClubId), "archived_highlights", clipId);

    batch.set(
      archiveRef,
      {
        ...winner,
        clipId,
        id: clipId,
        seasonId: matchType === MATCH_TYPE.FRIENDLY ? null : activeSeasonId || null,
        matchType: normalizeMatchMode(matchType || gameFormat),
        gameFormat: normalizeGameFormat(gameFormat || GAME_FORMAT.FIVE_V_FIVE),
        matchNo: Number(currentMatchNo || winner?.matchNo || 1),
        archivedAtISO: new Date().toISOString(),
        archivedAt: serverTimestamp(),
        status: "archived",
      },
      { merge: true }
    );
  });

  await batch.commit();
}

async function clearRawHighlightsFromFirebase(matchDayId, activeClubId = DEFAULT_CLUB_ID) {
  const safeMatchDayId = String(matchDayId || "").trim();
  if (!safeMatchDayId) return;

  const rawRef = collection(db, clubDocPath("matchdays", safeMatchDayId, activeClubId), "raw_highlights");
  const snapshot = await getDocs(rawRef);

  const deletions = snapshot.docs.map((docSnap) =>
    deleteDoc(doc(db, clubDocPath("matchdays", safeMatchDayId, activeClubId), "raw_highlights", docSnap.id))
  );
  await Promise.all(deletions);
}

function buildCameraPlayersFromLineupSnapshot(snapshot, teamId) {
  if (!snapshot || typeof snapshot !== "object") return [];

  const seen = new Set();
  const out = [];

  const pushPlayer = (rawName) => {
    const name = toTitleCaseLoose(rawName || "");
    if (!name) return;

    const id = slugFromLooseName(name);
    if (!id || seen.has(id)) return;

    seen.add(id);
    out.push({
      id,
      name,
      teamId: teamId || null,
    });
  };

  Object.values(snapshot.positions || {}).forEach(pushPlayer);
  (snapshot.benchSnapshot || []).forEach(pushPlayer);
  (snapshot.guestPlayers || []).forEach(pushPlayer);

  return out;
}

function buildCameraPlayersFromTeam(team = {}, teamId) {
  const seen = new Set();
  const out = [];

  (team?.players || []).forEach((entry) => {
    const rawName =
      typeof entry === "string"
        ? entry
        : entry?.name ||
          entry?.displayName ||
          entry?.fullName ||
          entry?.shortName ||
          "";

    const name = toTitleCaseLoose(rawName || "");
    if (!name) return;

    const id =
      String(
        (typeof entry === "object" &&
          (entry?.id || entry?.playerId || entry?.memberId)) ||
          slugFromLooseName(name)
      ).trim() || slugFromLooseName(name);

    if (!id || seen.has(id)) return;

    seen.add(id);
    out.push({
      id,
      name,
      teamId: teamId || null,
    });
  });

  return out;
}

function resolveCameraTeamLogoUrl(team = {}) {
  const abbrev = String(
    team?.teamIdentity?.abbr ||
    team?.abbrev ||
    ""
  )
    .trim()
    .toUpperCase();

  const canonicalIdentity =
    FANM_PRO_CLUBS.find(
      (identity) =>
        String(identity?.abbr || "")
          .trim()
          .toUpperCase() === abbrev
    ) || FANM_PRO_CLUBS.find(identity =>
      String(identity.name || "").toLowerCase() ===
      String(team?.label || team?.name || "").trim().toLowerCase()
    ) || null;

  const rawLogo = String(
    canonicalIdentity?.logo32 ||
    team?.teamIdentity?.logo32 ||
    team?.logo32 ||
    team?.logoUrl ||
    team?.logo ||
    ""
  ).trim();

  if (!rawLogo) return "";

  // Already absolute: leave it untouched.
  if (/^https?:\/\//i.test(rawLogo)) {
    return rawLogo;
  }

  /*
   * FANM's canonical team library stores browser-relative asset paths
   * such as /fanm-assets/pro-clubs/svg/ARS.svg.
   *
   * Android Coil needs a complete URL. In deployed FANM, use the
   * current HTTPS origin. During local HTTP development, use the
   * Firebase Hosting origin so Android receives an HTTPS asset URL.
   */
  const publicOrigin =
    typeof window !== "undefined" &&
    window.location?.protocol === "https:" &&
    !Capacitor.isNativePlatform() &&
    !["localhost","127.0.0.1","::1"].includes(window.location.hostname)
      ? window.location.origin
      : "https://five-asides-near-me.web.app";

  try {
    return new URL(rawLogo, publicOrigin).href;
  } catch {
    return "";
  }
}

function resolveCameraLaunchTeams({
  teams = [],
  currentMatch = null,
  currentConfirmedLineupSnapshot = null,
  confirmedLineupsByMatchNo = {},
  currentMatchNo = 1,
}) {
  const teamAId = currentMatch?.teamAId || null;
  const teamBId = currentMatch?.teamBId || null;

  const teamA = (teams || []).find((team) => team?.id === teamAId) || null;
  const teamB = (teams || []).find((team) => team?.id === teamBId) || null;

  const snapshotBundle =
    currentConfirmedLineupSnapshot ||
    confirmedLineupsByMatchNo?.[currentMatchNo] ||
    null;

  const snapshotA = teamAId ? snapshotBundle?.[teamAId] || null : null;
  const snapshotB = teamBId ? snapshotBundle?.[teamBId] || null : null;

  const teamAPlayers =
    buildCameraPlayersFromLineupSnapshot(snapshotA, teamAId).length > 0
      ? buildCameraPlayersFromLineupSnapshot(snapshotA, teamAId)
      : buildCameraPlayersFromTeam(teamA, teamAId);

  const teamBPlayers =
    buildCameraPlayersFromLineupSnapshot(snapshotB, teamBId).length > 0
      ? buildCameraPlayersFromLineupSnapshot(snapshotB, teamBId)
      : buildCameraPlayersFromTeam(teamB, teamBId);

  return {
    teamAId,
    teamBId,
    teamAName: teamA?.label || "Team A",
    teamAAbbrev: String(teamA?.abbrev || "").trim(),
    teamALogoUrl: resolveCameraTeamLogoUrl(teamA),
    teamBName: teamB?.label || "Team B",
    teamBAbbrev: String(teamB?.abbrev || "").trim(),
    teamBLogoUrl: resolveCameraTeamLogoUrl(teamB),
    teamAPlayers,
    teamBPlayers,
    hasVerifiedSnapshots: Boolean(snapshotA && snapshotB),
  };
}

function buildCameraLiveContext({
  activeSeasonId,
  matchType = MATCH_TYPE.LEAGUE,
  gameFormat,
  currentMatchNo,
  launchTeams,

  // Read-only scoreboard projection for the Android camera.
  goalsA = 0,
  goalsB = 0,
  matchSeconds = 0,
  secondsLeft = 0,
  running = false,
  timeUp = false,
}) {
  if (!launchTeams?.teamAId || !launchTeams?.teamBId) return null;
  if (!launchTeams.teamAPlayers?.length || !launchTeams.teamBPlayers?.length) {
    return null;
  }

  return {
    matchIsLive: true,
    seasonId: activeSeasonId || null,
    matchType: normalizeMatchMode(matchType || MATCH_TYPE.LEAGUE),
    gameFormat: normalizeGameFormat(gameFormat || GAME_FORMAT.FIVE_V_FIVE),
    matchId: `tk-${activeSeasonId || "season"}-${currentMatchNo || 1}`,
    matchNo: Number(currentMatchNo || 1),
    teamAId: launchTeams.teamAId,
    teamBId: launchTeams.teamBId,
    teamAName: launchTeams.teamAName || "Team A",
    teamBName: launchTeams.teamBName || "Team B",
    teamAPlayers: Array.isArray(launchTeams.teamAPlayers)
      ? launchTeams.teamAPlayers
      : [],
    teamBPlayers: Array.isArray(launchTeams.teamBPlayers)
      ? launchTeams.teamBPlayers
      : [],

    // FANM referee/live-match state is authoritative.
    // Android consumes these values but does not control them.
    goalsA: Math.max(0, Number(goalsA || 0)),
    goalsB: Math.max(0, Number(goalsB || 0)),
    matchSeconds: Math.max(0, Number(matchSeconds || 0)),
    secondsLeft: Math.max(0, Number(secondsLeft || 0)),
    running: Boolean(running),
    timeUp: Boolean(timeUp),

    updatedAtISO: new Date().toISOString(),
  };
}

async function writeCameraLiveContextToFirebase(cameraLiveContext, clubId = DEFAULT_CLUB_ID) {
  const safeClubId =
    String(clubId || DEFAULT_CLUB_ID).trim() || DEFAULT_CLUB_ID;

  const payload = {
    cameraLiveContext: cameraLiveContext || null,
    updatedAt: serverTimestamp(),
    updatedAtISO: new Date().toISOString(),
  };

  const dedicatedCameraRef = doc(
    db,
    "clubs",
    safeClubId,
    "camera",
    "live"
  );

  const legacyStateRef = doc(
    db,
    "clubs",
    safeClubId,
    "state",
    "main"
  );

  /*
   * Dedicated live telemetry keeps per-second camera traffic separate
   * from the club's permanent season/state document.
   *
   * Keep the legacy mirror temporarily so existing Camera installations
   * continue receiving League updates during migration.
   */
  await Promise.all([
    setDoc(dedicatedCameraRef, payload, { merge: true }),
    setDoc(legacyStateRef, payload, { merge: true }),
  ]);
}

/*
 * STAGE 7H4
 *
 * Defensive awards must interpret the verified lineup using the
 * formation family belonging to the match that was actually played.
 *
 * This keeps 5v5, 6v6 and 7v7 goalkeeper / defender attribution
 * aligned with their real formations.
 */
function getFormationMapForGameFormat(rawGameFormat) {
  const resolved = normalizeGameFormat(
    rawGameFormat,
    GAME_FORMAT.FIVE_V_FIVE
  );

  if (resolved === GAME_FORMAT.SIX_V_SIX) {
    return FORMATIONS_6;
  }

  if (resolved === GAME_FORMAT.ELEVEN_V_ELEVEN) return FORMATIONS_11;

  if (resolved === GAME_FORMAT.SEVEN_V_SEVEN) {
    return FORMATIONS_7;
  }

  return FORMATIONS_5;
}


function buildMatchMetadata({ matchType, gameFormat, matchMode } = {}) {
  const resolvedMatchType = normalizeMatchMode(
    matchType || gameFormat,
    MATCH_TYPE.FRIENDLY
  );
  const resolvedGameFormat = normalizeGameFormat(
    gameFormat || GAME_FORMAT.FIVE_V_FIVE,
    GAME_FORMAT.FIVE_V_FIVE
  );

  return {
    matchType: resolvedMatchType,
    gameFormat: resolvedGameFormat,
    matchMode:
      resolvedMatchType === MATCH_TYPE.LEAGUE
        ? matchMode === "scheduled_target"
          ? "scheduled_target"
          : "round_robin"
        : null,
  };
}

function isFriendlyRecord(record = {}) {
  const metaType = normalizeMatchMode(
    record?.matchType || record?.matchMode || record?.gameFormat || "",
    MATCH_TYPE.LEAGUE
  );

  return metaType === MATCH_TYPE.FRIENDLY;
}

function splitRecordsByMatchType(records = []) {
  const league = [];
  const friendly = [];

  (Array.isArray(records) ? records : []).forEach((record) => {
    if (isFriendlyRecord(record)) friendly.push(record);
    else league.push(record);
  });

  return { league, friendly };
}

function attachMatchMetadataToRecords(records = [], meta = {}) {
  return (Array.isArray(records) ? records : []).map((record) => ({
    ...record,
    ...meta,
  }));
}

function getRecordMatchType(record = {}) {
  return normalizeMatchMode(
    record?.matchType || record?.matchMode || record?.gameFormat || "",
    MATCH_TYPE.LEAGUE
  );
}

function getNextMatchNoForMatchType({
  matchType,
  currentResults = [],
}) {
  const wantedType = normalizeMatchMode(matchType, MATCH_TYPE.FRIENDLY);

  const liveResults = (Array.isArray(currentResults) ? currentResults : []).filter(
    (result) => getRecordMatchType(result) === wantedType
  );

  const maxNo = liveResults.reduce((max, result) => {
    const n = Number(result?.matchNo);
    return Number.isFinite(n) && n > max ? n : max;
  }, 0);

  return maxNo + 1;
}

function buildFriendlyMatchArchiveId({
  gameFormat,
  matchNo,
  createdAt = new Date(),
}) {
  const datePart = createdAt.toISOString().slice(0, 10);
  const safeFormat = normalizeGameFormat(
    gameFormat || GAME_FORMAT.FIVE_V_FIVE,
    GAME_FORMAT.FIVE_V_FIVE
  )
    .toLowerCase()
    .replace(/_/g, "");

  return `${safeFormat}__${datePart}__match-${Number(matchNo || 1)}`;
}

function getDefaultMatchSecondsForType(rawMatchType) {
  const safeMatchType = normalizeMatchMode(rawMatchType, MATCH_TYPE.FRIENDLY);
  return safeMatchType === MATCH_TYPE.LEAGUE
    ? DEFAULT_LEAGUE_MATCH_SECONDS
    : DEFAULT_FRIENDLY_MATCH_SECONDS;
}

function normalizeMatchSecondsValue(value, fallbackSeconds) {
  const safeSeconds = Number(value);
  const fallback = Number(fallbackSeconds);

  if (Number.isFinite(safeSeconds) && safeSeconds >= 60) {
    return Math.round(safeSeconds);
  }

  return Number.isFinite(fallback) && fallback >= 60
    ? Math.round(fallback)
    : DEFAULT_MATCH_SECONDS;
}

function normalizeMatchSecondsByType(value = {}) {
  const raw = value && typeof value === "object" ? value : {};

  return {
    [MATCH_TYPE.LEAGUE]: normalizeMatchSecondsValue(
      raw[MATCH_TYPE.LEAGUE] ?? raw.LEAGUE ?? raw.league,
      DEFAULT_LEAGUE_MATCH_SECONDS
    ),
    [MATCH_TYPE.FRIENDLY]: normalizeMatchSecondsValue(
      raw[MATCH_TYPE.FRIENDLY] ?? raw.FRIENDLY ?? raw.friendly,
      DEFAULT_FRIENDLY_MATCH_SECONDS
    ),
  };
}

function getMatchSecondsForType(matchSecondsByType, rawMatchType) {
  const safeMatchType = normalizeMatchMode(rawMatchType, MATCH_TYPE.FRIENDLY);
  const defaults = getDefaultMatchSecondsForType(safeMatchType);
  return normalizeMatchSecondsValue(matchSecondsByType?.[safeMatchType], defaults);
}

function secondsLeftFromExpectedEnd(expectedEndAtISO) {
  const endMs = new Date(expectedEndAtISO || "").getTime();
  if (!Number.isFinite(endMs)) return null;
  return Math.max(0, Math.ceil((endMs - Date.now()) / 1000));
}

function addSecondsToISO(startISO, seconds) {
  const startMs = new Date(startISO || Date.now()).getTime();
  const safeStart = Number.isFinite(startMs) ? startMs : Date.now();
  return new Date(safeStart + Math.max(0, Number(seconds || 0)) * 1000).toISOString();
}

function roundDateToNearestQuarterHour(value) {
  const date = new Date(value || Date.now());
  if (!Number.isFinite(date.getTime())) return null;

  const rounded = new Date(date);
  rounded.setSeconds(0, 0);
  rounded.setMinutes(Math.round(rounded.getMinutes() / 15) * 15);

  return rounded;
}

function buildClubOfficialScheduledFinishISO(playTime, startISO) {
  const start = new Date(startISO || Date.now());
  const match = String(playTime || "").match(
    /(?:^|\D)([01]?\d|2[0-3]):([0-5]\d)(?:\D|$)/
  );

  if (!match || !Number.isFinite(start.getTime())) return null;

  const scheduledStart = new Date(start);
  scheduledStart.setHours(Number(match[1]), Number(match[2]), 0, 0);

  const scheduledFinish = new Date(scheduledStart);
  scheduledFinish.setMinutes(scheduledFinish.getMinutes() + 60);

  return scheduledFinish.toISOString();
}

function buildClubScheduledFinishISO(playTime, startISO, fallbackSeconds) {
  const start = new Date(startISO || Date.now());

  if (!Number.isFinite(start.getTime())) {
    return addSecondsToISO(startISO, fallbackSeconds);
  }

  const officialFinishISO = buildClubOfficialScheduledFinishISO(
    playTime,
    startISO
  );

  if (!officialFinishISO) {
    const recommended = roundDateToNearestQuarterHour(
      new Date(start.getTime() + Math.max(0, Number(fallbackSeconds || 3600)) * 1000)
    );

    return recommended?.toISOString() || addSecondsToISO(startISO, fallbackSeconds);
  }

  const officialFinish = new Date(officialFinishISO);
  const scheduledStart = new Date(officialFinish);
  scheduledStart.setMinutes(scheduledStart.getMinutes() - 60);

  // Treat kickoff as part of the scheduled session when it begins
  // no more than 30 minutes before the scheduled start and no more
  // than 30 minutes after it.
  const earliestScheduledKickoff = scheduledStart.getTime() - 30 * 60 * 1000;
  const latestScheduledKickoff = scheduledStart.getTime() + 30 * 60 * 1000;
  const kickoffIsNearSchedule =
    start.getTime() >= earliestScheduledKickoff &&
    start.getTime() <= latestScheduledKickoff;

  if (kickoffIsNearSchedule && officialFinish.getTime() > start.getTime()) {
    return officialFinish.toISOString();
  }

  const recommended = roundDateToNearestQuarterHour(
    new Date(start.getTime() + 60 * 60 * 1000)
  );

  return recommended?.toISOString() || addSecondsToISO(startISO, fallbackSeconds);
}

function touchLiveMatchDraft(draft, patch = {}) {
  if (!draft || typeof draft !== "object") return draft || null;
  const secondsLeft = secondsLeftFromExpectedEnd(draft.expectedEndAtISO);
  return {
    ...draft,
    ...patch,
    lastKnownSecondsLeft:
      secondsLeft != null && Number.isFinite(Number(secondsLeft))
        ? Number(secondsLeft)
        : Number(draft.lastKnownSecondsLeft || draft.matchSeconds || 0),
    lastSavedAtISO: new Date().toISOString(),
  };
}

function buildPendingContextFromLiveDraft(draft) {
  if (!draft || typeof draft !== "object") return null;
  return {
    matchNo: Number(draft.matchNo || 1),
    createdAt: draft.startedAtISO || new Date().toISOString(),
    currentMatch: draft.currentMatch || null,
    teams: Array.isArray(draft.teams) ? draft.teams : [],
    fiveVFiveTeams: Array.isArray(draft.fiveVFiveTeams) ? draft.fiveVFiveTeams : [],
    identity: draft.startedBy || null,
    matchType: normalizeMatchMode(draft.matchType, MATCH_TYPE.FRIENDLY),
    gameFormat: normalizeGameFormat(draft.gameFormat, GAME_FORMAT.FIVE_V_FIVE),
    activeTeamIds: Array.isArray(draft.activeTeamIds) ? draft.activeTeamIds : [],
    matchMode: draft.matchMode || "round_robin",
    scheduledTarget: draft.scheduledTarget ?? null,
    recoveredFromDraft: true,
  };
}

function buildRecoveredSummaryFromLiveDraft(draft) {
  if (!draft || typeof draft !== "object") return null;
  const currentMatch = draft.currentMatch || {};
  const teamAId = currentMatch.teamAId || null;
  const teamBId = currentMatch.teamBId || null;
  if (!teamAId || !teamBId) return null;

  const teams = Array.isArray(draft.teams) && draft.teams.length
    ? draft.teams
    : Array.isArray(draft.fiveVFiveTeams)
      ? draft.fiveVFiveTeams
      : [];

  const teamA = teams.find((team) => team?.id === teamAId) || null;
  const teamB = teams.find((team) => team?.id === teamBId) || null;
  const events = Array.isArray(draft.currentEvents) ? draft.currentEvents : [];

  return {
    teamAId,
    teamBId,
    standbyId: currentMatch.standbyId || null,
    goalsA: events.filter((e) => e?.type === "goal" && e?.teamId === teamAId).length,
    goalsB: events.filter((e) => e?.type === "goal" && e?.teamId === teamBId).length,
    teamALabel: teamA?.label || teamAId || "Team A",
    teamBLabel: teamB?.label || teamBId || "Team B",
    teamASnapshot: teamA,
    teamBSnapshot: teamB,
  };
}


function parseClubWeeklyWindow(text) {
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
  const timeMatch = raw.match(/(\d{1,2})[:h](\d{2})(?:\s*[–-]\s*(\d{1,2})[:h](\d{2}))?/);

  if (!dayKey || !timeMatch) return null;

  const [, sh, sm, rawEh, rawEm] = timeMatch;
  const eh = rawEh || String(Number(sh) + 2);
  const em = rawEm || sm;
  return {
    day: dayMap[dayKey],
    startMinutes: Number(sh) * 60 + Number(sm),
    endMinutes: Number(eh) * 60 + Number(em),
  };
}

function nextClubKickoff(weeklyPlayTime, now = Date.now()) {
  const schedule = parseClubWeeklyWindow(weeklyPlayTime);
  if (!schedule) return Infinity;
  const sast = 2 * 60 * 60 * 1000;
  const today = Math.floor((now + sast) / 86400000) * 86400000;
  const days = (schedule.day - new Date(today).getUTCDay() + 7) % 7;
  const kickoff = today + days * 86400000 + schedule.startMinutes * 60000 - sast;
  const windowEnd = today + days * 86400000 + (schedule.endMinutes + 30) * 60000 - sast;
  return windowEnd < now ? kickoff + 7 * 86400000 : kickoff;
}

function isInsideClubWeeklyWindow(weeklyPlayTime, now = new Date()) {
  const windowInfo = parseClubWeeklyWindow(weeklyPlayTime);
  if (!windowInfo) return false;

  const currentDay = now.getDay();
  const currentMinutes = now.getHours() * 60 + now.getMinutes();

  // 30-minute grace before and after the official window.
  return (
    currentDay === windowInfo.day &&
    currentMinutes >= windowInfo.startMinutes - 30 &&
    currentMinutes <= windowInfo.endMinutes + 30
  );
}


const FANM_TESTING_DEPLOYMENT =
  import.meta.env.VITE_FANM_TESTING_SITE === "true";

const FANM_DEVELOPMENT_DEPLOYMENT =
  import.meta.env.VITE_FANM_DEVELOPMENT_SITE === "true";

const FANM_ENVIRONMENT_BADGE = FANM_DEVELOPMENT_DEPLOYMENT
  ? {
      className: "fanm-environment-badge fanm-environment-badge--development",
      ariaLabel: "Development version",
      icon: "🛠️",
      title: "DEV VERSION",
      subtitle: "fanm-development",
    }
  : FANM_TESTING_DEPLOYMENT
    ? {
        className: "fanm-environment-badge fanm-environment-badge--testing",
        ariaLabel: "Testing site",
        icon: "🧪",
        title: "TESTING SITE",
        subtitle: "fanm-testing",
      }
    : null;

export default function App() {
  useEffect(()=>{warmCachedCarouselLogos(activeFirebaseProjectId);},[]);
  return <FieldRecoveryGate><MainApp /></FieldRecoveryGate>;
}

function MainApp() {
  const [authorityReview,setAuthorityReview]=useState(null);
  const shopReleased=useClubShopRelease();
  const [nearbyClubRequest, setNearbyClubRequest] = useState(false);


  const [entryPageIntent, setEntryPageIntent] = useState(null);
  const [page, setPage] = useState(() =>
    Capacitor.isNativePlatform() || new URLSearchParams(window.location.search).has("yearEndRsvp") ? PAGE_ENTRY : PAGE_WELCOME
  );
  useEffect(() => {
    if (!FANM_ENVIRONMENT_BADGE || typeof document === "undefined" || page === PAGE_WELCOME) {
      return undefined;
    }

    const badge = document.createElement("div");
    badge.className = FANM_ENVIRONMENT_BADGE.className;
    badge.setAttribute("role", "status");
    badge.setAttribute("aria-label", FANM_ENVIRONMENT_BADGE.ariaLabel);
    badge.innerHTML = `
      <span class="fanm-environment-badge__icon" aria-hidden="true">${FANM_ENVIRONMENT_BADGE.icon}</span>
      <span class="fanm-environment-badge__copy">
        <strong>${FANM_ENVIRONMENT_BADGE.title}</strong>
        <small>${FANM_ENVIRONMENT_BADGE.subtitle}</small>
      </span>
    `;

    document.body.appendChild(badge);

    return () => {
      badge.remove();
    };
  }, [page]);

  const nativeStartupRoutedRef = useRef(false);
  const nativeLaunchResolvedRef = useRef(false);
  const [nativeLaunchChecked, setNativeLaunchChecked] = useState(() => !Capacitor.isNativePlatform());
  const [nativeLaunchHasNotification, setNativeLaunchHasNotification] = useState(false);
  useEffect(() => {
    let active=true;
    pendingNativeNotificationOpen().then(notification => {
      if(active){setNativeLaunchHasNotification(Boolean(notification)&&!nativeLaunchResolvedRef.current);setNativeLaunchChecked(true);}
    });
    return () => {active=false;};
  }, []);

  const nativeNotificationOpenedRef = useRef(false);
  const nativeNotificationEpochRef = useRef(0);
  const [nativeStartupReady, setNativeStartupReady] = useState(
    () => !Capacitor.isNativePlatform()
  );
  const [landingVisualReady, setLandingVisualReady] =
    useState(false);
  const [nativeChatOpenRequest, setNativeChatOpenRequest] =
    useState(null);
  const [nativePollOpenRequest, setNativePollOpenRequest] =
    useState(null);
  const [nativeTicketOpenRequest,setNativeTicketOpenRequest]=useState(null);

  const [selectedHomeClub, setSelectedHomeClub] = useState(null);
  const [selectedLeagueVenue, setSelectedLeagueVenue] = useState(null);
  const [portalOriginClubId, setPortalOriginClubId] = useState("");
  const [clubReturnSplash,setClubReturnSplash]=useState(false);
  const returnFromFieldToClub=()=>{
    setLandingVisualReady(false);
    setClubReturnSplash(true);
    setPage(PAGE_LANDING);
  };
  const [challengeInvitationOpen, setChallengeInvitationOpen] = useState(null);
  const [fieldNav, setFieldNav] = useState({ ready: false, page: "landing" });
  const fieldRefereeLockedRef=useRef(false);fieldRefereeLockedRef.current=fieldNav.refereeLocked===true;
  const [fieldNavTarget, setFieldNavTarget] = useState(null);
  const [squadsAdminPreviewOpen, setSquadsAdminPreviewOpen] = useState(false);

  const {
    authUser,
    loading: authLoading,
    signInWithGoogle,
  } = useAuth();
  useEffect(()=>{if(nativeStartupReady&&authUser?.uid&&page===PAGE_LANDING)try{localStorage.removeItem(`fanm-last-field:${activeFirebaseProjectId}:${authUser.uid}`);}catch{}},[nativeStartupReady,page,authUser?.uid]);


  const [clubBrowseChoice,setClubBrowseChoice]=useState(null);
  const [clubCompletedView,setClubCompletedView]=useState(null);
  const [sessionMode, setSessionMode] = useState("official");
  const [practiceRuntime, setPracticeRuntime] = useState(null);
  const [practiceBootstrapping, setPracticeBootstrapping] = useState(false);
  const [practiceReadyForEntry, setPracticeReadyForEntry] = useState(false);
  const [showPracticeCreditTransfer, setShowPracticeCreditTransfer] = useState(false);
  const [practiceCreditRecipientId, setPracticeCreditRecipientId] = useState("");
  const [practiceCreditTransferPending, setPracticeCreditTransferPending] = useState(false);
  const [practiceCreditTransferError, setPracticeCreditTransferError] = useState("");
  const [practiceCreditTransferSuccess, setPracticeCreditTransferSuccess] = useState("");

  const [practiceClockNowMs, setPracticeClockNowMs] = useState(() => Date.now());
  const [showSessionSelector, setShowSessionSelector] = useState(false);
  const [practiceRestrictionModal, setPracticeRestrictionModal] = useState(null);

  // Temporary visual cue on Choose Session:
  // after 4 seconds, alternate emphasis between Official and Practice
  // every 2 seconds for 10 seconds, then return both to normal size.

  // Practice ribbon presentation only.
  // "open" = full persistent warning.
  // "left"/"right" = compact edge-hugging warning.
  // It can never be completely hidden.
  const [practiceRibbonPosition, setPracticeRibbonPosition] = useState("open");

  // Practice expiry lifecycle guards.
  // The wrap-up warning appears once per Practice session.
  // The 00:00 authoritative expiry is also handled only once.
  const practiceExpiryWarningAcknowledgedRef = useRef(false);
  const practiceExpiryHandledRef = useRef(false);

  const [officialStartWarning, setOfficialStartWarning] = useState(null);
  const officialStartOverrideRef = useRef(false);

  const isPracticeMode = sessionMode === "practice";

  // Practice v2 developer diagnostics/tools.
  // Hidden normally; deliberately expose with ?practiceDebug=1 in DEV.
  const showPracticeDevTools =
    import.meta.env.DEV &&
    typeof window !== "undefined" &&
    new URLSearchParams(window.location.search).get("practiceDebug") === "1";



  useEffect(() => {
    if (!isPracticeMode || !practiceRuntime?.expiresAt) {
      return undefined;
    }

    // Display-only clock:
    // authoritative expiry remains the server-issued expiresAt.
    setPracticeClockNowMs(Date.now());

    const intervalId = window.setInterval(() => {
      setPracticeClockNowMs(Date.now());
    }, 1000);

    return () => {
      window.clearInterval(intervalId);
    };
  }, [isPracticeMode, practiceRuntime?.expiresAt]);

  const practiceRemainingSeconds = Math.max(
    0,
    Math.ceil(
      (
        Date.parse(practiceRuntime?.expiresAt || "") -
        practiceClockNowMs
      ) / 1000
    ) || 0
  );

  const practiceTimerLabel = `${String(
    Math.floor(practiceRemainingSeconds / 60)
  ).padStart(2, "0")}:${String(
    practiceRemainingSeconds % 60
  ).padStart(2, "0")}`;

  const showPracticeRestriction = (title, message, icon = "🔒") => {
    setPracticeRestrictionModal({ title, message, icon });
  };

  const closePracticeRestriction = () => {
    if (practiceRestrictionModal?.locked) return;
    setPracticeRestrictionModal(null);
  };

  const [identity, setIdentity] = useState(() => {
    if (typeof window === "undefined") return null;
    try {
      const scopedRaw = window.localStorage.getItem(getIdentityStorageKey(DEFAULT_CLUB_ID));
      const legacyRaw = window.localStorage.getItem("tk_identity_v1");
      const raw = scopedRaw || legacyRaw;
      const parsed = raw ? ensureIdentityShape(JSON.parse(raw)) : null;

      if (parsed?.clubId && parsed.clubId !== DEFAULT_CLUB_ID) return null;
      return parsed ? { ...parsed, clubId: parsed.clubId || DEFAULT_CLUB_ID } : null;
    } catch {
      return null;
    }
  });

  const activeClubIdentity = useMemo(() => {
    const identityClub = identity?.clubId
      ? {
          id: identity.clubId,
          name: identity.clubName,
          shortName: identity.clubShortName,
          logoUrl: identity.clubLogoUrl,
          heroImage: identity.clubHeroImage,
        }
      : null;

    return buildClubIdentity(selectedHomeClub || identityClub || { id: DEFAULT_CLUB_ID });
  }, [
    selectedHomeClub,
    identity?.clubId,
    identity?.clubName,
    identity?.clubShortName,
    identity?.clubLogoUrl,
    identity?.clubHeroImage,
  ]);

  const activeClubId = activeClubIdentity.id;
  const [signupInvitationFocus,setSignupInvitationFocus]=useState(null);
  const clubNavigationEpoch=useRef(0);
  const resolveClubDestination=async clubId=>{
    const generation=++clubNavigationEpoch.current;
    const entry=await loadClubEntry(clubId);
    if(generation!==clubNavigationEpoch.current)throw Error('Another Club was opened. Reopen this invitation.');
    const club=buildClubIdentity(entry.club),nextIdentity=ensureIdentityShape(entry.identity);
    window.localStorage.setItem(getIdentityStorageKey(club.id),JSON.stringify(nextIdentity));
    setSelectedHomeClub(club);setIdentity(nextIdentity);
    return entry;
  };
  const openExistingGuestHost=async destination=>{
    await resolveClubDestination(destination.clubId);
    setSessionMode('official');writeSessionModeIntent('official');setShowSessionSelector(false);
    setSignupInvitationFocus({clubId:destination.clubId,matchDayId:destination.matchDayId});
    setPage(PAGE_MATCH_SIGNUP);
  };
  const [highlightNightFocus,setHighlightNightFocus]=useState('');
  const [highlightNightMode,setHighlightNightMode]=useState('');
  useEffect(()=>{if(page!==PAGE_VIEW_HIGHLIGHTS){setHighlightNightFocus('');setHighlightNightMode('');}},[page]);

  // Returning native users resume Official football without another entry flow.
  useEffect(() => {
    if (authLoading || !authUser?.uid || !identity || !nativeStartupReady) return;
    saveReturningIdentity(window.localStorage, activeFirebaseProjectId, authUser, identity);
  }, [authLoading, authUser?.uid, authUser?.email, identity, nativeStartupReady]);

  useEffect(() => {
    if (
      !Capacitor.isNativePlatform() ||
      authLoading || !nativeLaunchChecked || (authUser?.uid && nativeLaunchHasNotification) ||
      nativeStartupRoutedRef.current
    ) {
      return;
    }

    const remembered = readReturningIdentity(window.localStorage, activeFirebaseProjectId, authUser);
    if (remembered && (identity?._sessionUid !== authUser.uid || identity?.clubId !== remembered.clubId)) {
      setIdentity(ensureIdentityShape(remembered));
      setSelectedHomeClub(buildClubIdentity({
        id: remembered.clubId, name: remembered.clubName,
        shortName: remembered.clubShortName, logoUrl: remembered.clubLogoUrl,
        heroImage: remembered.clubHeroImage,
      }));
      return;
    }

    nativeStartupRoutedRef.current = true;

    if (!authUser?.uid) {
      setNativeStartupReady(true);
      setEntryPageIntent(null);
      setPage(PAGE_ENTRY);
      return;
    }

    let lastField='';try{lastField=localStorage.getItem(`fanm-last-field:${activeFirebaseProjectId}:${authUser.uid}`)||'';}catch{}
    if(/^[A-Za-z0-9_-]{1,150}$/.test(lastField)&&authUser.emailVerified){
      import('firebase/firestore').then(async({getDoc,getDocFromCache,doc})=>{const ref=doc(db,'leagueVenues',lastField);let snapshot;try{snapshot=await getDocFromCache(ref);}catch{}if(!snapshot?.exists())snapshot=await Promise.race([getDoc(ref),new Promise((_,reject)=>setTimeout(()=>reject(Error('Field connection timed out.')),5000))]);if(auth.currentUser?.uid!==authUser.uid||nativeNotificationOpenedRef.current)return;if(snapshot.exists()&&!snapshot.data().deleted){setPortalOriginClubId('');setSelectedLeagueVenue({...snapshot.data(),id:snapshot.id});setPage(PAGE_VENUE_ENTRY);setNativeStartupReady(true);const night=await recentHighlightNight('field',lastField);if(auth.currentUser?.uid!==authUser.uid||nativeNotificationOpenedRef.current)return;if(night)setFieldNavTarget({page:'videos',highlightMatchId:night.matchId,id:Date.now()});setPage(PAGE_VENUE_ENTRY);}else setPage(PAGE_ENTRY);}).catch(()=>{if(!nativeNotificationOpenedRef.current)setPage(PAGE_ENTRY);}).finally(()=>setNativeStartupReady(true));
      return;
    }

    if (!identityBelongsToUser(identity, authUser)) {
      setNativeStartupReady(true);
      setEntryPageIntent(null);
      setPage(PAGE_ENTRY);
      return;
    }

    setSessionMode("official");
    writeSessionModeIntent("official");
    setShowSessionSelector(false);
    setEntryPageIntent(null);

    const startupUid=authUser.uid;
    recentHighlightNight('club',identity.clubId).then(night=>{
      if(auth.currentUser?.uid!==startupUid||nativeNotificationOpenedRef.current)return;
      if(night){setHighlightNightFocus(night.matchId);setHighlightNightMode(String(night.matchType).toUpperCase().includes('FRIENDLY')?MATCH_TYPE.FRIENDLY:MATCH_TYPE.LEAGUE);setPage(PAGE_VIEW_HIGHLIGHTS);}
      else setPage(PAGE_LANDING);
    }).finally(()=>setNativeStartupReady(true));

  }, [
    authLoading,
    authUser?.uid,
    authUser?.email,
    identity,
    nativeLaunchChecked,
    nativeLaunchHasNotification,
  ]);

  useEffect(() => {
    if (authLoading || !authUser?.uid) {
      return undefined;
    }

    let disposed = false;
    let removePushListeners = () => {};
    const notificationController = new AbortController();

    initialiseNativePushNotifications({
      signal: notificationController.signal,
      onNotificationIgnored: () => { if(!nativeNotificationOpenedRef.current){nativeLaunchResolvedRef.current=true;setNativeLaunchHasNotification(false);} },
      authUser,
      identity,
      activeClubId,
      onNotificationOpened: async notification => {
        const notificationEpoch=++nativeNotificationEpochRef.current;
        const notificationUid=auth.currentUser?.uid;
        try {
        const data = notification?.data || {};
        if (data.recipientUid && data.recipientUid !== auth.currentUser?.uid) return;
        nativeNotificationOpenedRef.current = true;

        if(data.type === "facebook_highlight_ready" && /^[a-f0-9]{64}$/.test(data.draftId||"")){
          if(data.recipientUid && data.recipientUid !== auth.currentUser?.uid)return;
          const url=new URL(window.location.href);url.searchParams.set("facebookReview",data.draftId);
          window.history.replaceState({},"",url);
          nativeStartupRoutedRef.current=true;setNativeStartupReady(true);
          setPage(PAGE_WELCOME);
          window.dispatchEvent(new Event("facebook-review-open"));
          return;
        }
        if(['guest_scout_invitation','guest_scout_refund'].includes(data.type)||(data.type==='payment_confirmation'&&/^guest_[a-f0-9]{64}$/.test(data.signupDocId||''))){
          nativeStartupRoutedRef.current=true;setNativeStartupReady(true);
          setSessionMode('official');writeSessionModeIntent('official');setShowSessionSelector(false);
          const request={homeClubId:data.homeClubId||'',campaignId:data.campaignId||'',clubId:data.clubId||'',guestGrantId:data.type==='payment_confirmation'?data.signupDocId.slice(6):'',manageClubId:data.type==='guest_scout_refund'?data.clubId:'',recipientUid:auth.currentUser?.uid};
          sessionStorage.setItem('fanm_guest_scout_open',JSON.stringify(request));
          if(data.type==='guest_scout_invitation'&&/^[A-Za-z0-9_-]{1,150}$/.test(data.homeClubId||'')&&data.homeClubId!==data.clubId){
            setPage(PAGE_LANDING);
            if(data.homeClubId!==activeClubId){await resolveClubDestination(data.homeClubId);return;}
          }
          window.dispatchEvent(new CustomEvent('guest-scout-open',{detail:request}));return;
        }
        const directDestination=notificationDestination(data);
        if(directDestination){
          if(data.recipientUid && data.recipientUid !== auth.currentUser?.uid)return;
          if(directDestination.kind === "exhibition") markExhibitionPushOpened(auth.currentUser?.uid, data);
          // A notification is an explicit Official destination, including on cold launch.
          nativeStartupRoutedRef.current=true;
          setNativeStartupReady(true);
          setNativeChatOpenRequest(null);
          setSessionMode("official");writeSessionModeIntent("official");setShowSessionSelector(false);
          await resolveClubDestination(directDestination.clubId);
          if(notificationEpoch!==nativeNotificationEpochRef.current||auth.currentUser?.uid!==notificationUid)return;
          if(directDestination.kind==="club-page"){
            setNativePollOpenRequest(null);setNativeTicketOpenRequest(null);
            if(directDestination.page==='signup')setSignupInvitationFocus({clubId:directDestination.clubId,matchDayId:directDestination.matchDayId});
            const pages={squads:PAGE_SQUADS,formations:PAGE_FORMATIONS,payments:PAGE_MATCH_SIGNUP,signup:PAGE_MATCH_SIGNUP,highlights:PAGE_VIEW_HIGHLIGHTS,league:PAGE_CLUB_LEAGUE_SEASON,shop:PAGE_SHOP};
            setPage(pages[directDestination.page] || PAGE_LANDING);
          }else if(directDestination.kind==="challenge-invitation"){

            setExhibitionDesk(null);
            setChallengeInvitationOpen({...directDestination,openedAt:Date.now()});
            setPage(PAGE_LANDING);
          }else if(directDestination.kind==="news"){
            setNativeTicketOpenRequest(null);
            setNativePollOpenRequest({...directDestination,openedAt:Date.now()});setPage(PAGE_NEWS);
          }else{
            setNativePollOpenRequest(null);
            setNativeTicketOpenRequest(directDestination.kind === "ticket" ? {...directDestination,openedAt:Date.now()} : null);setPage(PAGE_MATCH_SIGNUP);
          }
          return;
        }
        if (data.type === "pool_alert") {
          window.dispatchEvent(new CustomEvent("pool-native-open", {detail: data}));
          return;
        }

        if ([
          "field_season_squad_invitation",
          "field_squad_ready_reminder",
          "field_squad_fixtures_released",
        ].includes(data.type)) {
          const scope = {
            clubId: String(data.clubId || "").trim(),
            venueId: String(data.venueId || "").trim(),
            seasonId: String(data.seasonId || "").trim(),
          };
          const memberId = String(data.memberId || "").trim();
          if (!Object.values(scope).every(
            value => /^[A-Za-z0-9_-]{1,150}$/.test(value)
          ) || (data.type === "field_season_squad_invitation" &&
            !/^[A-Za-z0-9_-]{1,150}$/.test(memberId))) return;

          try {
            const {getSeasonSquadView} = await import(
              "./storage/fieldSeasonSquadRepository.js"
            );
            const view = await getSeasonSquadView(scope);
            if(notificationEpoch!==nativeNotificationEpochRef.current||auth.currentUser?.uid!==notificationUid)return;
            if ((data.type === "field_squad_ready_reminder" && !view.canManage) ||
                (!view.canManage && (
                  view.invitation?.memberId !== memberId ||
                  (data.type !== "field_season_squad_invitation" &&
                    view.invitation?.invitationStatus !== "accepted")
                ))) {
              window.alert("This league invitation is not available for your account.");
              return;
            }

            setNativeChatOpenRequest(null);
            setNativePollOpenRequest(null);
            setSessionMode("official");
            writeSessionModeIntent("official");
            setShowSessionSelector(false);
            if (scope.clubId !== activeClubId) {
              await resolveClubDestination(scope.clubId);
            }
            if (data.type !== "field_season_squad_invitation") {
              try {
                sessionStorage.setItem(`league-squad-focus:${scope.clubId}`, JSON.stringify({
                  seasonId: scope.seasonId,
                  matchDayId: String(data.matchDayId || ""),
                }));
              } catch {}
            }
            nativeStartupRoutedRef.current=true;setNativeStartupReady(true);
            setPage(PAGE_CLUB_LEAGUE_SEASON);
          } catch (error) {
            console.error("[League invitation navigation]", error);
            window.alert(
              "Could not open this invitation. It may belong to a previous season. " +
              "Please check your Club’s league page."
            );
          }
          return;
        }
        if(data.type==='highlight_comment'&&data.kind==='club'){
          const discussion=await highlightDiscussionRequest({action:'list',includeClip:true,kind:'club',ownerId:data.ownerId,matchId:data.matchId,clipId:data.clipId});
          if(notificationEpoch!==nativeNotificationEpochRef.current||auth.currentUser?.uid!==notificationUid)return;
          sessionStorage.setItem('fanm-highlight-comment-focus',JSON.stringify({kind:'club',ownerId:data.ownerId,matchId:data.matchId,clipId:data.clipId}));
          await resolveClubDestination(data.ownerId);
          if(notificationEpoch!==nativeNotificationEpochRef.current||auth.currentUser?.uid!==notificationUid)return;
          setHighlightNightFocus(data.matchId);setHighlightNightMode(String(discussion.clip?.matchType||discussion.clip?.matchContext?.matchType||data.matchId).toUpperCase().includes('FRIENDLY')?MATCH_TYPE.FRIENDLY:MATCH_TYPE.LEAGUE);
          setSessionMode('official');writeSessionModeIntent('official');setShowSessionSelector(false);
          nativeStartupRoutedRef.current=true;setNativeStartupReady(true);setPage(PAGE_VIEW_HIGHLIGHTS);return;
        }
        if(data.type==="field_club_verification"||data.type==="club_authority_review"){
          if(data.type==="club_authority_review"){nativeStartupRoutedRef.current=true;setNativeStartupReady(true);setShowSessionSelector(false);setAuthorityReview({platform:true});return;}
          const venueId=String(data.venueId||"").trim();
          if(!/^[A-Za-z0-9_-]{1,150}$/.test(venueId))return;
          nativeStartupRoutedRef.current=true;setNativeStartupReady(true);setShowSessionSelector(false);
          setAuthorityReview({venueId});return;
        }
        if(data.type==="club_authority_update"){setPage(PAGE_HOME);return;}
        if(data.type==="field_live_score"&&fieldRefereeLockedRef.current){setFieldNavTarget({page:"live",id:Date.now()});return;}
        if ((data.type === "highlight_comment"&&data.kind==='field') || data.type === "field_live_score" || data.type === "field_season_celebration" || data.type === "field_audit" || data.type === "field_team_accepted" || data.type === "field_chat" || data.type === "field_club_chat" || data.type === "field_match_day_review" || data.type === "field_match_day_squads" ||
            data.type === "field_manager_approval" || data.type === "field_story" || data.type === "field_poll" || data.type === "field_winners_story_request") {
          const venueId = String(data.venueId || "").trim();
          if (!/^[A-Za-z0-9_-]{1,150}$/.test(venueId)) return;
          try {
            const snapshot = await loadNotificationFieldDoc(
              notificationFieldDoc(notificationFieldDb, "leagueVenues", venueId)
            );
            if(notificationEpoch!==nativeNotificationEpochRef.current||auth.currentUser?.uid!==notificationUid)return;
            if (!snapshot.exists()) {
              window.alert("This Field is no longer available.");
              return;
            }
            if (data.type==="field_match_day_review" && data.seasonId && data.matchDayId) {
              try {
                sessionStorage.setItem(
                  `field-review-open:${venueId}:${data.seasonId}:${data.matchDayId}`,
                  "1"
                );
              } catch {}
            }
            setNativeChatOpenRequest(null);
            setNativePollOpenRequest(null);
            setSessionMode("official");
            writeSessionModeIntent("official");
            nativeStartupRoutedRef.current=true;
            setNativeStartupReady(true);
            setShowSessionSelector(false);
            setPortalOriginClubId("");
            if(data.type==='highlight_comment')sessionStorage.setItem('fanm-highlight-comment-focus',JSON.stringify({kind:'field',ownerId:data.ownerId,matchId:data.matchId,clipId:data.clipId}));
            setFieldNavTarget({
              highlightMatchId:data.type==='highlight_comment'?String(data.matchId||''):'',
              page: data.type==='highlight_comment' ? 'videos' : data.type==="field_live_score" ? "liveSpectator" : data.type==="field_audit" ? "actionLog" : data.type==="field_season_celebration" ? "stats" : data.type==="field_match_day_squads" ? "squads" : ["field_chat","field_club_chat"].includes(data.type) ? "chat" : ["field_story","field_poll","field_winners_story_request"].includes(data.type) ? "news" : data.approvalKind === "banking_activation" ? "signup" : "landing",
              privateChat:data.type==="field_club_chat"?{clubId:String(data.clubId||""),openedAt:Date.now()}:null,
              entryRequest:!["field_story","field_poll"].includes(data.type)?{
                kind:data.type==="field_live_score"?"live_score":"destination",fixtureId:String(data.fixtureId||""),seasonId:String(data.seasonId||""),
                venueId,privateClubId:data.type==="field_club_chat"?String(data.clubId||""):"",
                preferredClubId:activeClubId,preferredMemberId:identity?.memberId||"",openedAt:Date.now(),
              }:null,
              openBanking: data.approvalKind === "banking_activation",
              publication: {clubId:venueId,pollId:String(data.pollId||""),storyId:String(data.storyId||""),winners:data.type==="field_winners_story_request",seasonId:String(data.seasonId||""),openedAt:Date.now()},
              id: Date.now(),
            });
            setSelectedLeagueVenue({...snapshot.data(), id: snapshot.id});
            setPage(PAGE_VENUE_ENTRY);
          } catch (error) {
            console.error("[Field review navigation]", error);
            window.alert("Could not open this Field. Please try again.");
          }
          return;
        }

        const opensClubChat =
          data.type === "club_chat" || data.type === "club_team_chat" ||
          data.route === "club-chat";

        const opensClubPoll =
          data.type === "club_poll" ||
          data.route === "club-poll" || data.type === "club_story" || data.route === "club-story";

        const opensAdminEntry =
          data.type === "club_member_pending" || data.type === "field_season_invitation" ||
          data.type === "incoming_club_challenge" ||
          data.route === "admin-entry";

        const opensLanding =
          opensClubChat ||
          opensClubPoll ||
          opensAdminEntry ||
          data.route === "landing" ||
          data.type === "payment_confirmation" ||
          data.type === "payment_received_admin" ||
          data.type === "match_day_reminder" ||
          data.type === "match_day_cancelled";

        if (!opensLanding) return;

        const notificationClubId = String(
          data.clubId || ""
        ).trim();

        if (!/^[A-Za-z0-9_-]{1,150}$/.test(notificationClubId)) return;
        nativeStartupRoutedRef.current=true;setNativeStartupReady(true);
        setSessionMode("official");writeSessionModeIntent("official");setShowSessionSelector(false);


        await resolveClubDestination(notificationClubId);
        if(notificationEpoch!==nativeNotificationEpochRef.current||auth.currentUser?.uid!==notificationUid)return;

        if (opensAdminEntry) {
          if (data.type === "field_season_invitation" &&
              data.venueId && data.seasonId) {
            try {
              window.localStorage.removeItem(
                `field-season-invitation-seen:${notificationClubId}:${data.venueId}:${data.seasonId}`
              );
            } catch {}
            window.dispatchEvent(new CustomEvent("field-season-invitation-open", {
              detail: {
                clubId: notificationClubId,
                venueId: String(data.venueId),
                seasonId: String(data.seasonId),
              },
            }));
          }
          setNativeChatOpenRequest(null);
          setNativePollOpenRequest(null);
          setEntryPageIntent({
            type: String(data.type || ""),
            clubId: notificationClubId,
            memberId: String(data.memberId || ""),
            challengeId: String(data.challengeId || ""),
            venueId: String(data.venueId || ""),
            seasonId: String(data.seasonId || ""),
            openedAt: Date.now(),
          });
          setSessionMode("official");
          writeSessionModeIntent("official");
          setShowSessionSelector(false);
          setPage(PAGE_ENTRY);
          return;
        }

        if (opensClubPoll) {
          const pollId = String(data.pollId || "").trim();

          if (!pollId && !data.storyId) return;

          setNativeChatOpenRequest(null);
          setNativePollOpenRequest({
            clubId: notificationClubId,
            pollId,
            storyId: String(data.storyId || ""),
            openedAt: Date.now(),
          });
          setPage(PAGE_NEWS);
          return;
        }

        setNativePollOpenRequest(null);
        setPage(opensClubChat ? PAGE_CLUB_CHAT : data.type === "bib_pack_ready" ? PAGE_SHOP : PAGE_LANDING);

        if (opensClubChat) {
          setNativeChatOpenRequest({
            clubId: notificationClubId,
            messageId: String(data.messageId || ""),
            type: String(data.type||""),
            teamId: String(data.teamId||""),
            openedAt: Date.now(),
          });
        } else {
          setNativeChatOpenRequest(null);
        }
        } finally {
          if(notificationEpoch===nativeNotificationEpochRef.current){
            nativeLaunchResolvedRef.current=true;
            setNativeLaunchHasNotification(false);
            if(!nativeStartupRoutedRef.current) nativeNotificationOpenedRef.current=false;
          }
        }
      },
    })
      .then(cleanup => {
        if (disposed) {
          cleanup();
          return;
        }

        removePushListeners = cleanup;
      })
      .catch(error => {
        console.error(
          "[NativePush] Initialisation failed:",
          error
        );
      });

    return () => {
      disposed = true;
      notificationController.abort();
      removePushListeners();
    };
  }, [
    authLoading,
    authUser?.uid,
    authUser?.email,
    authUser?.memberId,
    authUser?.playerId,
    authUser?.role,
    identity?.memberId,
    identity?.playerId,
    identity?.email,
    identity?.fullName,
    identity?.shortName,
    identity?.role,
    identity?.actingRole,
    activeClubId,
  ]);

  useEffect(() => {
    practiceExpiryWarningAcknowledgedRef.current = false;
    practiceExpiryHandledRef.current = false;
  }, [practiceRuntime?.practiceSessionId]);

  useEffect(() => {
    if (!isPracticeMode || !practiceRuntime?.expiresAt) {
      return;
    }

    // One-time wrap-up warning.
    // expiresAt remains authoritative; dismissing this notice does not
    // extend the session or alter the server-issued deadline.
    if (
      practiceRemainingSeconds > 0 &&
      practiceRemainingSeconds <= 45 &&
      !practiceExpiryWarningAcknowledgedRef.current
    ) {
      practiceExpiryWarningAcknowledgedRef.current = true;

      setPracticeRestrictionModal({
        title: "45 seconds remaining",
        message:
          "Your Practice session is almost over. Finish what you're doing now — " +
          "Practice will close automatically at 00:00.",
        icon: "⏳",
        buttonLabel: "OK",
      });

      return;
    }

    if (
      practiceRemainingSeconds !== 0 ||
      practiceExpiryHandledRef.current
    ) {
      return;
    }

    practiceExpiryHandledRef.current = true;

    // Lock the UI immediately at 00:00.
    setPracticeRestrictionModal({
      title: "Practice session ended",
      message:
        "Your 15-minute Practice session has ended. Returning you to Choose Session…",
      icon: "⏱️",
      locked: true,
    });

    let cancelled = false;

    const expirePractice = async () => {
      try {
        await endPracticeSession({
          clubId: activeClubId,
          reason: "time-expired",
        });
      } catch (err) {
        // Security does not depend on this request succeeding:
        // expired Practice writes are already rejected by the
        // authoritative Practice security boundary.
        console.error("[PRACTICE V2 EXPIRY CLEANUP ERROR]", err);
      }

      if (cancelled) return;

      setPracticeRuntime(null);
      setSessionMode("official");
      setPracticeRibbonPosition("open");
      setPracticeRestrictionModal(null);
      setShowSessionSelector(true);
      setPage(PAGE_SESSION_SELECTOR);
    };

    void expirePractice();

    return () => {
      cancelled = true;
    };
  }, [
    isPracticeMode,
    practiceRuntime?.expiresAt,
    practiceRuntime?.practiceSessionId,
    practiceRemainingSeconds,
    activeClubId,
  ]);

  const handleChangeProfile = async () => {
    if (isPracticeMode) {
      try {
        await endPracticeSession({
          clubId: activeClubId,
        });
      } catch (err) {
        console.error("[PRACTICE V2 END ERROR]", err);

        showPracticeRestriction(
          "Could not leave Practice yet",
          "We could not safely close this Practice session. Please try Change Profile again.",
          "⚠️"
        );

        return;
      }

      setPracticeRuntime(null);
      setSessionMode("official");
      setPracticeRestrictionModal(null);
      setPracticeRibbonPosition("open");
      setShowSessionSelector(false);
    }

    setPage(PAGE_ENTRY);
  };


  // Practice v2 refresh recovery:
  // recover the same authoritative session without consuming another credit.
  useEffect(() => {
    if (authLoading || !authUser || !activeClubId) return undefined;

    /*
     * An active Practice session must NEVER hijack an explicit
     * Official-session choice.
     *
     * Practice recovery is allowed only when this browser tab was
     * actually using Practice before the refresh.
     */
    if (readSessionModeIntent() !== "practice") {
      return undefined;
    }

    let cancelled = false;

    async function recoverPracticeSession() {
      try {
        const authoritativeSession =
          await getActivePracticeSession({
            clubId: activeClubId,
          });

        if (cancelled || !authoritativeSession) return;

        const runtime = await restorePracticeRuntime({
          clubId: activeClubId,
          authoritativeSession,
        });

        if (cancelled) return;

        setPracticeRuntime(runtime);
        setSessionMode("practice");
      } catch (err) {
        if (!cancelled) {
          console.warn(
            "[PRACTICE V2 RECOVERY]",
            err?.message || err
          );
        }
      }
    }

    recoverPracticeSession();

    return () => {
      cancelled = true;
    };
  }, [authLoading, authUser, activeClubId]);

  // Practice v2 always preserves the real club identity.
  // Disposable football/session data is isolated exclusively by DataScope.
  const footballStateClubId = activeClubId;

  const footballDataScope =
    sessionMode === "practice"
      ? practiceRuntime?.dataScope || null
      : null;

  const activeClub = activeClubIdentity;
  const isCompanyClub=activeClubIdentity?.raw?.clubType==="company";
  const activeClubName = activeClubIdentity.name;

  useEffect(() => {
    if (typeof window === "undefined") return;

    try {
      const scopedRaw = window.localStorage.getItem(getIdentityStorageKey(activeClubId));
      const legacyRaw = activeClubId === DEFAULT_CLUB_ID
        ? window.localStorage.getItem("tk_identity_v1")
        : null;
      const raw = scopedRaw || legacyRaw;
      const parsed = raw ? ensureIdentityShape(JSON.parse(raw)) : null;

      if (parsed && (parsed.clubId || DEFAULT_CLUB_ID) === activeClubId) {
        setIdentity({ ...parsed, clubId: activeClubId });
      } else {
        setIdentity(null);
      }
    } catch {
      setIdentity(null);
    }
  }, [activeClubId]);

  const [shopPreference,setShopPreference]=useState("");
  const [shopPollDraft,setShopPollDraft]=useState(null);
  const permanentMembers = useMembers(activeClubId);
  const visitingPlayers = useGuestPlayers(activeClubId,isPracticeMode);
  const members = permanentMembers;
  const footballMembers = useMemo(()=>[...permanentMembers,...visitingPlayers.filter(p=>p.paid).map(p=>({...p,id:p.playerId,memberId:p.playerId,name:p.shortName,role:'guest',isGuest:true}))],[permanentMembers,visitingPlayers]);

  const [showAdminReclaimNudge, setShowAdminReclaimNudge] = useState(true);
  const [preloadedPlayerPhotosByName, setPreloadedPlayerPhotosByName] = useState({});

  const handleEntryComplete = (payload) => {
    const safePayload = ensureIdentityShape(payload);
    setIdentity(safePayload);

    if (safePayload?.clubId) {
      setSelectedHomeClub((prev) =>
        prev?.id === safePayload.clubId
          ? prev
          : buildClubIdentity({
              id: safePayload.clubId,
              name: safePayload.clubName,
              shortName: safePayload.clubShortName,
              logoUrl: safePayload.clubLogoUrl,
              heroImage: safePayload.clubHeroImage,
            })
      );
    }

    if (typeof window !== "undefined") {
      const payloadClubId = safePayload?.clubId || activeClubId || DEFAULT_CLUB_ID;
      if (safePayload) {
        window.localStorage.setItem(
          getIdentityStorageKey(payloadClubId),
          JSON.stringify({ ...safePayload, clubId: payloadClubId })
        );
      } else {
        window.localStorage.removeItem(getIdentityStorageKey(payloadClubId));
      }
    }

    const nextRole = String(
      safePayload?.actingRole || safePayload?.role || safePayload?.realRole || ""
    ).trim().toLowerCase();

    const shouldChooseSession =
      ["admin", "captain"].includes(nextRole);

    if (safePayload?.clubId === DEFAULT_CLUB_ID && new URLSearchParams(window.location.search).has("yearEndRsvp")) {
      setShowSessionSelector(false);
      setPage(PAGE_NEWS);
      return;
    }
    setShowSessionSelector(shouldChooseSession);

    setPage(
      shouldChooseSession
        ? PAGE_SESSION_SELECTOR
        : PAGE_LANDING
    );
  };

  const [state, setState] = useState(() =>
    USE_V2 ? emptyClubState(activeClubId) : loadState()
  );

  /*
   * Prevent the default Friendly state from appearing before the
   * authoritative club configuration arrives from Firestore.
   */
  const [footballStateReady, setFootballStateReady] =
    useState(false);
  const authoritativeFootballStateReceivedRef =
    useRef(false);

  /*
   * Protect optimistic local changes from an older Firestore
   * snapshot while the latest V2 write is still pending.
   */
  const pendingStateWriteUpdatedAtRef = useRef(null);
  const footballLoadedScopeRef=useRef(null);
  const [footballStateError,setFootballStateError]=useState("");
  const footballScopeKey=JSON.stringify([activeClubId,footballDataScope]);

  /*
   * A coded Practice squad save must remain authoritative while
   * navigating between pages. Firestore still provides durable
   * recovery after a refresh.
   */
  const [
    practiceSavedLeagueTeams,
    setPracticeSavedLeagueTeams,
  ] = useState(null);

  const [
    practiceSavedFiveVFiveTeams,
    setPracticeSavedFiveVFiveTeams,
  ] = useState(null);

  useEffect(() => {
    setPracticeSavedLeagueTeams(null);
    setPracticeSavedFiveVFiveTeams(null);
  }, [practiceRuntime?.practiceSessionId]);

  const activeSeasonIdForPeerRatings = USE_V2
    ? ensureV2StateShape(state)?.activeSeasonId || null
    : null;

  const peerRatingsFromHook = usePeerRatings(
    activeSeasonIdForPeerRatings,
    {
      activeClubId,
      isPracticeMode,
      dataScope: footballDataScope,
    }
  );
  const peerRatingsByPlayer = peerRatingsFromHook || {};

  const [statsReturnPage, setStatsReturnPage] = useState(PAGE_LANDING);
  const [paymentContext, setPaymentContext] = useState(null);
  const [guidePaidSession, setGuidePaidSession] = useState(null);
  const [guideSquadSession, setGuideSquadSession] = useState(null);
  const [guideEligibility, setGuideEligibility] = useState(null);
  const [smartOffset, setSmartOffset] = useState(() => {
    if (typeof window === "undefined") return 5;
    try {
      const scopedRaw = window.localStorage.getItem(getSmartOffsetStorageKey(DEFAULT_CLUB_ID));
      const legacyRaw = window.localStorage.getItem("tk_smart_offset_v1");
      const parsed = Number(scopedRaw || legacyRaw);
      return Number.isFinite(parsed) && parsed >= 0 ? parsed : 5;
    } catch {
      return 5;
    }
  });

  const [matchSecondsByType, setMatchSecondsByType] = useState(() => {
    if (typeof window === "undefined") {
      return normalizeMatchSecondsByType();
    }

    try {
      const raw = window.localStorage.getItem(getMatchSecondsStorageKey(DEFAULT_CLUB_ID));
      return normalizeMatchSecondsByType(raw ? JSON.parse(raw) : null);
    } catch {
      return normalizeMatchSecondsByType();
    }
  });

  useEffect(() => {
    setRefereeDeviceId(getOrCreateRefereeDeviceId(activeClubId));
  }, [activeClubId]);

  useEffect(() => {
    if (typeof window === "undefined") return;

    try {
      const rawSmartOffset = window.localStorage.getItem(getSmartOffsetStorageKey(activeClubId));
      const parsedSmartOffset = Number(rawSmartOffset);
      setSmartOffset(Number.isFinite(parsedSmartOffset) && parsedSmartOffset >= 0 ? parsedSmartOffset : 5);
    } catch {
      setSmartOffset(5);
    }

    try {
      const rawMatchSeconds = window.localStorage.getItem(getMatchSecondsStorageKey(activeClubId));
      setMatchSecondsByType(normalizeMatchSecondsByType(rawMatchSeconds ? JSON.parse(rawMatchSeconds) : null));
    } catch {
      setMatchSecondsByType(normalizeMatchSecondsByType());
    }
  }, [activeClubId]);

  const [secondsLeft, setSecondsLeft] = useState(DEFAULT_MATCH_SECONDS);
  const [running, setRunning] = useState(false);
  const [timeUp, setTimeUp] = useState(false);
  const [hasLiveMatch, setHasLiveMatch] = useState(false);
  const [refereeDeviceId, setRefereeDeviceId] = useState(() =>
    getOrCreateRefereeDeviceId(DEFAULT_CLUB_ID)
  );
  const [showLiveMatchRecoveryModal, setShowLiveMatchRecoveryModal] = useState(false);
  const [showTakeoverModal, setShowTakeoverModal] = useState(false);
  const [liveDraftRecoveryKey, setLiveDraftRecoveryKey] = useState("");

  const handleUpdateMatchSeconds = (nextSeconds, nextMatchType = matchType) => {
    if (running || hasLiveMatch) {
      window.alert("Finish or discard the live match before changing match length.");
      return;
    }

    const safeMatchType = normalizeMatchMode(nextMatchType, MATCH_TYPE.FRIENDLY);
    const fallbackSeconds = getDefaultMatchSecondsForType(safeMatchType);
    const safeSeconds = normalizeMatchSecondsValue(nextSeconds, fallbackSeconds);

    setMatchSecondsByType((prev) => ({
      ...normalizeMatchSecondsByType(prev),
      [safeMatchType]: safeSeconds,
    }));

    if (safeMatchType === normalizeMatchMode(matchType, MATCH_TYPE.FRIENDLY)) {
      setSecondsLeft(safeSeconds);
      setTimeUp(false);
    }
  };

  const handleUpdateLiveFinishTime = (nextFinishTime) => {
    const draftMatchType = normalizeMatchMode(
      liveMatchDraft?.matchType || matchType,
      MATCH_TYPE.FRIENDLY
    );

    if (draftMatchType !== MATCH_TYPE.FRIENDLY) {
      return;
    }

    if (!canControlCurrentLiveMatch || !liveMatchDraft) {
      window.alert("Only the current match referee can adjust the finish time.");
      return;
    }

    const match = String(nextFinishTime || "").trim().match(/^([01]\d|2[0-3]):([0-5]\d)$/);

    if (!match) {
      window.alert("Please choose a valid finish time.");
      return;
    }

    const currentEnd = new Date(liveMatchDraft.expectedEndAtISO || Date.now());
    const nextEnd = new Date(currentEnd);

    nextEnd.setHours(Number(match[1]), Number(match[2]), 0, 0);

    if (nextEnd.getTime() <= Date.now()) {
      window.alert("The finish time must be later than the current time.");
      return;
    }

    const nextExpectedEndAtISO = nextEnd.toISOString();
    const nextSecondsLeft =
      secondsLeftFromExpectedEnd(nextExpectedEndAtISO) ?? secondsLeft;

    if (USE_V2) {
      updateActiveSeason((prevSeason) => ({
        ...prevSeason,
        liveMatchDraft: touchLiveMatchDraft(prevSeason.liveMatchDraft, {
          expectedEndAtISO: nextExpectedEndAtISO,
          scheduledFinishSource: "referee_adjusted",
          finishTimeAdjustedAtISO: new Date().toISOString(),
          finishTimeAdjustedBy: buildCurrentRefereeController(),
        }),
      }));
    }

    setSecondsLeft(Math.max(0, nextSecondsLeft));
    setTimeUp(nextSecondsLeft <= 0);
    setRunning(nextSecondsLeft > 0);
  };

  const handleUpdateMatchTeamColorOverride = (
    teamId,
    nextColor
  ) => {
    if (
      !canControlCurrentLiveMatch ||
      !liveMatchDraft ||
      !teamId
    ) {
      window.alert(
        "Only the current match referee can change match colours."
      );
      return;
    }

    const safeColor = {
      teamColorName: String(
        nextColor?.teamColorName ||
        nextColor?.colorName ||
        ""
      ).trim(),
      colorName: String(
        nextColor?.colorName ||
        nextColor?.teamColorName ||
        ""
      ).trim(),
      teamColorHex: String(
        nextColor?.teamColorHex ||
        nextColor?.colorHex ||
        ""
      ).trim(),
      colorHex: String(
        nextColor?.colorHex ||
        nextColor?.teamColorHex ||
        ""
      ).trim(),
      updatedAtISO: new Date().toISOString(),
      updatedBy: buildCurrentRefereeController(),
    };

    if (USE_V2) {
      updateActiveSeason((prevSeason) => {
        const existingOverrides =
          prevSeason?.liveMatchDraft
            ?.matchTeamColorOverrides || {};

        return {
          ...prevSeason,
          liveMatchDraft: touchLiveMatchDraft(
            prevSeason.liveMatchDraft,
            {
              matchTeamColorOverrides: {
                ...existingOverrides,
                [teamId]: safeColor,
              },
            }
          ),
        };
      });
    }
  };

  const handleResetMatchTeamColorOverrides = () => {
    if (
      !canControlCurrentLiveMatch ||
      !liveMatchDraft
    ) {
      window.alert(
        "Only the current match referee can reset match colours."
      );
      return;
    }

    if (USE_V2) {
      updateActiveSeason((prevSeason) => ({
        ...prevSeason,
        liveMatchDraft: touchLiveMatchDraft(
          prevSeason.liveMatchDraft,
          {
            matchTeamColorOverrides: {},
            matchTeamColorsResetAtISO:
              new Date().toISOString(),
            matchTeamColorsResetBy:
              buildCurrentRefereeController(),
          }
        ),
      }));
    }
  };

  const handleUpdateRedCardRule = (nextRule) => {
    if (!canControlCurrentLiveMatch || !liveMatchDraft) {
      window.alert(
        "Only the current match referee can change discipline rules."
      );
      return;
    }

    const normalizedRule =
      String(nextRule || "").trim().toLowerCase() === "two_minute"
        ? "two_minute"
        : "permanent";

    if (USE_V2) {
      updateActiveSeason((prevSeason) => ({
        ...prevSeason,
        liveMatchDraft: touchLiveMatchDraft(
          prevSeason.liveMatchDraft,
          {
            redCardRule: normalizedRule,
            redCardRuleUpdatedAtISO: new Date().toISOString(),
            redCardRuleUpdatedBy:
              buildCurrentRefereeController(),
          }
        ),
      }));
    }
  };

  const handleUpdateRotationReminder = (nextMode) => {
    if (!canControlCurrentLiveMatch || !liveMatchDraft) {
      window.alert(
        "Only the current match referee can adjust rotation reminders."
      );
      return;
    }

    const normalizedMode = ["time", "goals"].includes(
      String(nextMode || "").trim().toLowerCase()
    )
      ? String(nextMode).trim().toLowerCase()
      : "off";

    if (USE_V2) {
      updateActiveSeason((prevSeason) => ({
        ...prevSeason,
        liveMatchDraft: touchLiveMatchDraft(prevSeason.liveMatchDraft, {
          rotationReminderMode: normalizedMode,
          rotationReminderUpdatedAtISO: new Date().toISOString(),
          rotationReminderUpdatedBy: buildCurrentRefereeController(),
        }),
      }));
    }
  };

  const [pendingMatchStartContext, setPendingMatchStartContext] = useState(
    null
  );
  const [currentConfirmedLineupSnapshot, setCurrentConfirmedLineupSnapshot] =
    useState(null);
  const [currentConfirmedLineupTimeline, setCurrentConfirmedLineupTimeline] =
    useState([]);
  const [confirmedLineupsByMatchNo, setConfirmedLineupsByMatchNo] = useState(
    {}
  );

  const rawAdminName =
    identity?.displayName ||
    identity?.name ||
    "";

  const endMatchDayAdminName =
    typeof rawAdminName === "string" && rawAdminName.trim()
      ? rawAdminName
          .trim()
          .split(" ")[0]
          .replace(/[^a-zA-Z]/g, "")
      : "";

  const [showBackupModal, setShowBackupModal] = useState(false);
  const [backupCode, setBackupCode] = useState("");
  const [backupError, setBackupError] = useState("");
  const [showClearOnlyConfirmModal, setShowClearOnlyConfirmModal] = useState(false);
  const [clearOnlyConfirmCode, setClearOnlyConfirmCode] = useState("");
  const [clearOnlyConfirmError, setClearOnlyConfirmError] = useState("");
  const [showSaveConfirmModal, setShowSaveConfirmModal] = useState(false);
  const [saveConfirmCode, setSaveConfirmCode] = useState("");
  const [saveConfirmError, setSaveConfirmError] = useState("");
  const [pendingParticipationEntries, setPendingParticipationEntries] = useState(
    []
  );
  const [showAttendanceAudit, setShowAttendanceAudit] = useState(false);
  const [showAttendanceInfo, setShowAttendanceInfo] = useState(false);
  const [isBackupModalMobile, setIsBackupModalMobile] = useState(() => {
    if (typeof window === "undefined") return false;
    return window.innerWidth <= 520;
  });

  const [showEndSeasonModal, setShowEndSeasonModal] = useState(false);
  const endingProfileSeason = useRef(false);
  const [finalizingProfileAwards, setFinalizingProfileAwards] = useState(false);
  const [endSeasonCode, setEndSeasonCode] = useState("");
  const [endSeasonError, setEndSeasonError] = useState("");
  const [showSeasonCompleteModal, setShowSeasonCompleteModal] = useState(false);
  const [seasonCompleteDismissedKey, setSeasonCompleteDismissedKey] = useState(null);

  const [currentMatchDayHighlights, setCurrentMatchDayHighlights] = useState([]);
  const [highlightVotesByUser, setHighlightVotesByUser] = useState({});
  const [highlightArchiveSelection, setHighlightArchiveSelection] = useState(null);
  const [cameraInstallPrompt, setCameraInstallPrompt] = useState(null);
  const [cameraLaunchPending, setCameraLaunchPending] = useState(false);


  const persistReturnedHighlightsToFirebase = async (items) => {
    // Practice v2 external-effect firewall:
    // returned camera clips belong only to Official Sessions.
    if (isPracticeMode) return;

    const safeItems = Array.isArray(items) ? items : [];
    if (!safeItems.length) return;

    await Promise.all(safeItems.map(async item => {
      const matchId = String(item.matchId || "");
      if (!activeClubId || !/^(friendly|league)__[\w.-]+$/.test(matchId) ||
          item.organisingClubId !== activeClubId || !item.clipId || !/^https:\/\//i.test(item.videoUrl || "")) return;
      await VideoHighlightsRepository.saveRawHighlightDoc({
        matchId,
        clubId: activeClubId,
        highlight: {...item, createdAt: serverTimestamp(), updatedAt: serverTimestamp()},
      });
    }));

  };


  const updateState = (updater) => {
    if(USE_V2&&footballLoadedScopeRef.current!==footballScopeKey){console.warn("Club setup is still loading. No football write was made.");return;}
    setState((prev) => {
      if(USE_V2&&(footballLoadedScopeRef.current!==footballScopeKey||prev.clubId!==activeClubId))return prev;
      const next = typeof updater === "function" ? updater(prev) : updater;
      if (USE_V2) {
        const safe = ensureV2StateShape(next);
        const writeVersion =
          String(safe?.updatedAt || "").trim();

        pendingStateWriteUpdatedAtRef.current =
          writeVersion || null;

        void saveStateV2(
          safe,
          footballStateClubId,
          footballDataScope
        ).catch((error) => {
          if(error?.latestClubState&&footballLoadedScopeRef.current===footballScopeKey){pendingStateWriteUpdatedAtRef.current=null;setState(ensureV2StateShape(error.latestClubState));}
          if (
            pendingStateWriteUpdatedAtRef.current ===
            writeVersion
          ) {
            pendingStateWriteUpdatedAtRef.current = null;
          }
        });

        return safe;
      }
      saveState(next);
      return next;
    });
  };

  const updateActiveSeason = (seasonUpdater) => {
    updateState((prev) => {
      const safePrev = ensureV2StateShape(prev);
      const seasons = safePrev.seasons.map((s) => {
        if (!s) return s;
        if (s.seasonId !== safePrev.activeSeasonId) return s;
        const updated =
          typeof seasonUpdater === "function" ? seasonUpdater(s) : seasonUpdater;

        const nextSeason = { ...s, ...updated, updatedAt: new Date().toISOString() };

        if (
          isPracticeMode &&
          s?.matchType !== nextSeason?.matchType
        ) {
          console.warn("[PRACTICE MATCHTYPE WRITER TRACE]", {
            page,
            from: s?.matchType,
            to: nextSeason?.matchType,
            seasonId: s?.seasonId,
            gameFormatBefore: s?.gameFormat,
            gameFormatAfter: nextSeason?.gameFormat,
            stack: new Error().stack,
          });
        }

        return nextSeason;
      });
      return { ...safePrev, seasons, updatedAt: new Date().toISOString() };
    });
  };

  useLayoutEffect(() => {
    let disposed=false;
    footballLoadedScopeRef.current=null;
    setFootballStateError("");
    pendingStateWriteUpdatedAtRef.current=null;
    if(USE_V2)setState(ensureV2StateShape(emptyClubState(activeClubId)));
    setPreloadedPlayerPhotosByName({});
    setPracticeSavedLeagueTeams(null);setPracticeSavedFiveVFiveTeams(null);
    // Disabled localStorage bootstrap for V2.
    authoritativeFootballStateReceivedRef.current = false;
    setFootballStateReady(false);
    setLandingVisualReady(false);

    const unsubscribe = USE_V2
      ? subscribeToStateV2(
          (cloudState,sourceInfo={}) => {
            if(disposed)return;
            if(sourceInfo.scopeMismatch || (isCompanyClub&&!isPracticeMode&&sourceInfo.unbound)){
              footballLoadedScopeRef.current=null;
              authoritativeFootballStateReceivedRef.current=true;
              setState(ensureV2StateShape(emptyClubState(activeClubId)));
              setFootballStateReady(true);
              setFootballStateError("This Club has older football data without a verified Club ownership marker. It is hidden and editing is blocked pending review; no records have been deleted.");
              return;
            }
            footballLoadedScopeRef.current=footballScopeKey;
            authoritativeFootballStateReceivedRef.current=true;
            if (!cloudState) {
              setState(ensureV2StateShape(emptyClubState(activeClubId)));
              setFootballStateReady(true);
              return;
            }

            const nextCloudState = ensureV2StateShape(cloudState);

            const cloudActiveSeason =
              nextCloudState?.seasons?.find((season) => season?.seasonId === nextCloudState?.activeSeasonId) ||
              nextCloudState?.seasons?.[0] ||
              null;

            console.warn("[CLOUD STATE DEBUG]", {
              activeClubId,
              dataScopeEnvironment: footballDataScope?.environment || "official",
              practiceSessionId: footballDataScope?.practiceSessionId || null,
              activeSeasonId: nextCloudState?.activeSeasonId,
              cloudMatchType: cloudActiveSeason?.matchType,
              cloudGameFormat: cloudActiveSeason?.gameFormat,
              cloudTeams: Array.isArray(cloudActiveSeason?.teams)
                ? cloudActiveSeason.teams.map((team) => ({
                    id: team?.id,
                    label: team?.label,
                    playersCount: Array.isArray(team?.players) ? team.players.length : 0,
                  }))
                : [],
            });
            authoritativeFootballStateReceivedRef.current = true;

            setState((prev) => {
              if(disposed)return prev;
              const pendingWriteVersion =
                pendingStateWriteUpdatedAtRef.current;

              const cloudWriteVersion =
                String(
                  nextCloudState?.updatedAt || ""
                ).trim();

              /*
               * The subscription can deliver the older Practice
               * document after a local squad save has already updated
               * React state. Keep the optimistic state until Firestore
               * echoes the exact write version we just submitted.
               */
              if (
                pendingWriteVersion &&
                cloudWriteVersion !== pendingWriteVersion
              ) {
                console.warn(
                  "[STATE V2] Ignored stale snapshot during pending write",
                  {
                    pendingWriteVersion,
                    cloudWriteVersion,
                    environment:
                      footballDataScope?.environment ||
                      "official",
                  }
                );

                return prev;
              }

              if (
                pendingWriteVersion &&
                cloudWriteVersion === pendingWriteVersion
              ) {
                pendingStateWriteUpdatedAtRef.current = null;
              }

              try {
                if (
                  JSON.stringify(prev) ===
                  JSON.stringify(nextCloudState)
                ) {
                  return prev;
                }
              } catch (_) {
                // fall through to update
              }

              return nextCloudState;
            });
          },
          footballStateClubId,
          footballDataScope
        )
      : subscribeToState((cloudState) => {
          if (!cloudState) return;
          setState(cloudState);
        });

    return () => {disposed=true;unsubscribe?.();};
  }, [
    footballStateClubId,
    footballDataScope,
    isCompanyClub,
  ]);

  /*
   * Release the native splash only after React has committed the
   * authoritative football state. A layout effect runs before paint,
   * preventing even one frame of the default Friendly configuration.
   */
  useLayoutEffect(() => {
    if (!authoritativeFootballStateReceivedRef.current) {
      return;
    }

    setFootballStateReady(true);
  }, [state]);

  useEffect(() => {
    let cancelled = false;

    async function preloadClubPlayerPhotos() {
      const safeClubId = String(activeClubId || DEFAULT_CLUB_ID).trim() || DEFAULT_CLUB_ID;

      try {
        const snap = await getDocs(getPlayerPhotosCollection(db, safeClubId));
        if (cancelled) return;

        const next = {};

        const addPhotoKey = (key, photoData) => {
          const raw = String(key || "").trim();
          if (!raw || !photoData) return;

          const pretty = toTitleCaseLoose(raw);
          const slug = slugFromLooseName(raw);
          const first = pretty.split(/\s+/)[0] || "";

          [raw, pretty, safeLower(raw), safeLower(pretty), slug, first, safeLower(first)]
            .map((x) => String(x || "").trim())
            .filter(Boolean)
            .forEach((candidate) => {
              if (!next[candidate]) next[candidate] = photoData;
            });
        };

        snap.forEach((docSnap) => {
          const data = docSnap.data() || {};

          const photoData =
            data.photoData ||
            data.photoUrl ||
            data.photo ||
            data.image ||
            data.imageUrl ||
            "";

          if (!photoData) return;

          [
            data.name,
            data.fullName,
            data.displayName,
            data.shortName,
            data.playerName,
            docSnap.id,
          ].forEach((key) => addPhotoKey(key, photoData));
        });

        setPreloadedPlayerPhotosByName(next);
      } catch (error) {
        console.error("[TK PHOTOS] Failed to preload club player photos:", error);
        if (!cancelled) setPreloadedPlayerPhotosByName({});
      }
    }

    preloadClubPlayerPhotos();

    return () => {
      cancelled = true;
    };
  }, [activeClubId]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(getSmartOffsetStorageKey(activeClubId), String(smartOffset));
    } catch {
      // ignore localStorage failures
    }
  }, [smartOffset, activeClubId]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(
        getMatchSecondsStorageKey(activeClubId),
        JSON.stringify(normalizeMatchSecondsByType(matchSecondsByType))
      );
    } catch {
      // ignore localStorage failures
    }
  }, [matchSecondsByType, activeClubId]);

  useEffect(() => {
    if (typeof window === "undefined") return undefined;

    const handleResize = () => {
      setIsBackupModalMobile(window.innerWidth <= 520);
    };

    handleResize();
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  let teams,
    currentMatchNo,
    currentMatch,
    currentEvents,
    results,
    allEvents,
    streaks,
    matchDayHistory,
    friendlyMatchDayHistory,
    playerPhotosByName,
    yearEndAttendance,
    liveMatchDraft;

  let safeV2ForStats = null;
  let activeSeasonNo = 1;
  let activeSeasonId = null;
  let matchType = MATCH_TYPE.FRIENDLY;
  let gameFormat = GAME_FORMAT.FIVE_V_FIVE;
  let regularFormatState = null;
  let activeTeamIds = [];
  let fiveVFiveTeams = buildDefaultFiveVFiveTeams();
  let matchMode = "round_robin";
  let scheduledTarget = null;
  let scheduledFixtures = [];
  liveMatchDraft = null;

  if (USE_V2) {
    const { safeV2, activeSeason } = getActiveSeasonFromV2State(state);
    safeV2ForStats = safeV2;

    const fallbackSeason =
      safeV2?.seasons?.[0] || createDefaultStateV2().seasons[0];
    activeSeasonId = safeV2?.activeSeasonId || fallbackSeason?.seasonId || null;
    const s = ensureSeasonSchedulingShape(activeSeason || fallbackSeason);
    console.log("[APP ACTIVE SEASON DEBUG]", {
      activeSeasonId,
      pickedSeasonId: s?.seasonId,
      pickedTeams: (s?.teams || []).map((t) => t?.label),
      currentMatch: s?.currentMatch,
      activeTeamIds: s?.activeTeamIds,
    });

    teams = s?.teams || [];
    currentMatchNo = s?.currentMatchNo || 1;
    currentMatch = s?.currentMatch || null;
    currentEvents = s?.currentEvents || [];
    results = s?.results || [];
    allEvents = s?.allEvents || [];
    streaks = s?.streaks || {};
    // Practice must start with its own disposable statistical history.
    // Never allow Official completed-session history to leak into Practice
    // Full Season stats. Practice-created history remains available because
    // Practice state itself is written into the isolated football DataScope.
    matchDayHistory =
      isPracticeMode && !s?.isPracticeSeason
        ? []
        : s?.matchDayHistory || [];
    friendlyMatchDayHistory =
      isPracticeMode && !s?.isPracticeSeason
        ? []
        : s?.friendlyMatchDayHistory || [];
    activeSeasonNo = Number(s?.seasonNo || 1);
    matchType = normalizeMatchMode(s?.matchType || s?.cameraGameFormat || GAME_FORMAT.FIVE_V_FIVE);
    regularFormatState = s;
    gameFormat = regularClubGameFormat(s, matchType);
    activeTeamIds = Array.isArray(s?.activeTeamIds) ? s.activeTeamIds : [];
    fiveVFiveTeams =
      isPracticeMode || s?.isPracticeSeason || String(s?.seasonId || "").startsWith("practice")
        ? normalizeFiveVFiveTeams(s?.fiveVFiveTeams)
        : ensureFiveVFiveTeamsShape(s?.fiveVFiveTeams);
    matchMode = s?.matchMode || "round_robin";
    scheduledTarget =
      Number.isInteger(Number(s?.scheduledTarget)) &&
      Number(s?.scheduledTarget) > 0
        ? Number(s.scheduledTarget)
        : null;
    scheduledFixtures = Array.isArray(s?.scheduledFixtures)
      ? s.scheduledFixtures
      : [];
    liveMatchDraft = s?.liveMatchDraft || null;

    playerPhotosByName = safeV2.playerPhotosByName || {};
    yearEndAttendance = safeV2.yearEndAttendance || [];
  } else {
    const legacy = state || createDefaultState();

    ({
      teams,
      currentMatchNo,
      currentMatch,
      currentEvents,
      results,
      allEvents,
      streaks,
      matchDayHistory = [],
      friendlyMatchDayHistory = [],
      playerPhotosByName = {},
      yearEndAttendance = [],
    } = legacy || createDefaultState());

    matchType = normalizeMatchMode(legacy?.matchType || legacy?.cameraGameFormat || GAME_FORMAT.FIVE_V_FIVE);
    regularFormatState = legacy;
    gameFormat = regularClubGameFormat(legacy, matchType);
    activeTeamIds = Array.isArray(legacy?.activeTeamIds)
      ? legacy.activeTeamIds
      : [];
    fiveVFiveTeams = ensureFiveVFiveTeamsShape(legacy?.fiveVFiveTeams);
    matchMode = legacy?.matchMode || "round_robin";
    scheduledTarget =
      Number.isInteger(Number(legacy?.scheduledTarget)) &&
      Number(legacy?.scheduledTarget) > 0
        ? Number(legacy.scheduledTarget)
        : null;
    scheduledFixtures = Array.isArray(legacy?.scheduledFixtures)
      ? legacy.scheduledFixtures
      : [];
  }

  const effectivePlayerPhotosByName = useMemo(
    () => ({
      ...(playerPhotosByName || {}),
      ...(preloadedPlayerPhotosByName || {}),
    }),
    [playerPhotosByName, preloadedPlayerPhotosByName]
  );

  if (
    isPracticeMode &&
    Array.isArray(practiceSavedLeagueTeams)
  ) {
    teams = practiceSavedLeagueTeams;
  }

  if (
    isPracticeMode &&
    Array.isArray(practiceSavedFiveVFiveTeams)
  ) {
    fiveVFiveTeams = practiceSavedFiveVFiveTeams;
  }

  /*
   * Practice isolation guard for downstream football surfaces.
   *
   * When switching from Official -> Practice there can be a brief render
   * before the Practice-scoped Firestore state arrives. During that window
   * the React state may still describe the previous Official season.
   *
   * Do not allow those Official squad assignments to reach Formations.
   */
  const activeSeasonForPracticeUi = useMemo(() => {
    if (!USE_V2) return null;

    return (
      safeV2ForStats?.seasons?.find(
        (season) =>
          String(season?.seasonId || "") ===
          String(safeV2ForStats?.activeSeasonId || "")
      ) ||
      safeV2ForStats?.seasons?.[0] ||
      null
    );
  }, [safeV2ForStats]);

  const practiceScopedSeasonReady =
    !isPracticeMode ||
    Boolean(
      activeSeasonForPracticeUi?.isPracticeSeason ||
      String(activeSeasonForPracticeUi?.seasonId || "").startsWith("practice")
    );

  /*
   * Practice Formations must remain fully usable even before
   * Practice squads have been created.
   *
   * During the short Official -> Practice transition, preserve
   * the team/formation shells but strip every Official player
   * assignment and captain. Once the authoritative Practice
   * season has loaded, use its real Practice squads normally.
   */
  const formationTeams =
    isPracticeMode && !practiceScopedSeasonReady
      ? (Array.isArray(teams)
          ? teams.map((team) => ({
              ...team,
              players: [],
              captainId: null,
              captain: "",
            }))
          : [])
      : teams;

  const formationFiveVFiveTeams =
    isPracticeMode && !practiceScopedSeasonReady
      ? ensureFiveVFiveTeamsShape([]).map((team) => ({
          ...team,
          players: [],
          captainId: null,
          captain: "",
        }))
      : getActiveFriendlyTeams(fiveVFiveTeams);

  const captainRoleTeams = useMemo(
    () =>
      matchType === MATCH_TYPE.FRIENDLY
        ? getActiveFriendlyTeams(fiveVFiveTeams)
        : teams || [],
    [matchType, fiveVFiveTeams, teams]
  );

  const activeRole = useMemo(
    () => deriveActiveRole(identity, captainRoleTeams || []),
    [identity, captainRoleTeams]
  );

  const [navPlayerPortrait, setNavPlayerPortrait] = useState(null);
  const navPortraitKey = JSON.stringify([activeClubId, authUser?.uid, identity?.memberId]);
  const canAccessPlayerFeatures=canUsePlayerFeatures({user:authUser,identity,clubId:activeClubId,activeRole});
  useEffect(()=>{
    let active = true;
    if(!authUser){
      cachedOwnPlayerProfile(activeClubId);
      setNavPlayerPortrait(null);
      return;
    }
    if(!canAccessPlayerFeatures){
      setNavPlayerPortrait(null);
      return;
    }
    const update = () => {
      if(!active)return;
      const profile = cachedOwnPlayerProfile(activeClubId,identity?.memberId);
      setNavPlayerPortrait({
        key:navPortraitKey,
        photo:profile?.displayPhoto || profile?.photoData ||
          profile?.photoUrl || ""
      });
    };
    update();
    if(!isPracticeMode)
      preloadOwnPlayerProfile(activeClubId,identity.memberId)
        .then(update).catch(()=>{});
    return()=>{active=false;};
  },[navPortraitKey,authUser,isPracticeMode,canAccessPlayerFeatures]);

  const realRole = useMemo(() => getRealStoredRole(identity), [identity]);
  const isAdminPreviewingAnotherRole = realRole === "admin" && activeRole !== "admin";

  const pageIdentity = useMemo(() => {
    if (!identity || typeof identity !== "object") return identity;

    return {
      ...identity,
      realRole,
      role: activeRole,
      actingRole: activeRole,
      isAdminPreviewingAnotherRole,
    };
  }, [identity, activeRole, realRole, isAdminPreviewingAnotherRole]);

  const isAdmin = activeRole === "admin";
  const isCaptain = activeRole === "captain";
  const canChooseSessionMode = isAdmin || isCaptain;
  const exhibition = useClubExhibition({
    enabled: clubChallengesEnabled && !isPracticeMode && !isCompanyClub && Boolean(auth.currentUser?.emailVerified),
    clubId: activeClubId, userId: authUser?.uid,
  });
  const clubSignupWeeks=useClubSignupCalendar({clubId:activeClubId,uid:authUser?.uid,practice:isPracticeMode,
    weeklyText:activeClubIdentity?.weeklyPlayTime||activeClubIdentity?.schedule?.weeklyPlayTime||activeClubIdentity?.schedule?.playTime||activeClubIdentity?.playTime||""});
  const signupWeeksWithCounts=clubSignupWeeks.map(week=>{
    if(!week.isChallenge)return week;
    const fixture=(exhibition.fixtures||[]).find(item=>item.fixtureId===(week.fixtureId||week.id));
    return fixture?{...week,signupCount:fixture.count,fixturePayload:{...week.fixturePayload,...fixture}}:week;
  });
  const nextSignupWeek=nextClubSignupWeek(signupWeeksWithCounts,matchType);
  const clubViewerKey=JSON.stringify([activeClubId,authUser?.uid||null,isPracticeMode,activeRole]);
  const clubViewerKeyRef=useRef(clubViewerKey);clubViewerKeyRef.current=clubViewerKey;
  const selectedClubView=clubCompletedView?.key===clubViewerKey?clubCompletedView:null;
  const publishedMatchType=matchType;
  const continuingMiniLeagueDay=publishedMatchType===MATCH_TYPE.LEAGUE&&hasOpenMiniLeagueDay(activeSeasonForPracticeUi||{results,matchType:publishedMatchType});
  const nextMatchReadiness=selectClubNextMatch({preferred:publishedMatchType,week:nextSignupWeek,
    liveMode:(isPracticeMode||isCompanyClub||continuingMiniLeagueDay)?publishedMatchType:hasLiveMatch?(liveMatchDraft?.matchType||publishedMatchType):null});
  const effectiveNextMode=nextMatchReadiness.mode||publishedMatchType;
  const browseMatchType=(page===PAGE_VIEW_HIGHLIGHTS&&highlightNightMode)||clubBrowseMode({published:publishedMatchType,choice:clubBrowseChoice,clubId:activeClubId,uid:authUser?.uid,canManage:isAdmin||isCaptain,fallback:effectiveNextMode});
  useEffect(() => {
    setClubBrowseChoice(choice => choice && (choice.clubId !== activeClubId ||
      choice.uid !== (authUser?.uid ?? null) || choice.published !== publishedMatchType) ? null : choice);
  }, [activeClubId, authUser?.uid, publishedMatchType]);
  matchType=browseMatchType;
  gameFormat=regularClubGameFormat(regularFormatState,browseMatchType);
  if(!isAdmin&&!isCaptain&&browseMatchType!==publishedMatchType&&browseMatchType===MATCH_TYPE.FRIENDLY){matchMode='round_robin';scheduledTarget=null;scheduledFixtures=[];}
  const browseClubMode=value=>{if(isAdmin||isCaptain||![MATCH_TYPE.LEAGUE,MATCH_TYPE.FRIENDLY].includes(value))return;setClubBrowseChoice({clubId:activeClubId,uid:authUser?.uid ?? null,published:publishedMatchType,value});};

  const practiceCreditRecipients = useMemo(() => {
    if (!canChooseSessionMode) return [];

    const currentIdentityCandidates = new Set(
      [
        identity?.uid,
        identity?.memberId,
        identity?.playerId,
        identity?.email,
      ]
        .map((value) => String(value || "").trim().toLowerCase())
        .filter(Boolean)
    );

    return (Array.isArray(members) ? members : [])
      .map((member) => {
        const recipientUserId = String(
          member?.uid ||
          member?.platformIdentityUid ||
          member?.authUid ||
          member?.id ||
          ""
        ).trim();

        const email = String(member?.email || "").trim();
        const role = String(member?.role || "").trim().toLowerCase();

        const name = String(
          member?.fullName ||
          member?.displayName ||
          member?.shortName ||
          member?.name ||
          email ||
          "Club member"
        ).trim();

        return {
          recipientUserId,
          email,
          role,
          name,
        };
      })
      .filter((member) => {
        if (!member.recipientUserId || !member.email) return false;

        const candidateValues = [
          member.recipientUserId,
          member.email,
        ]
          .map((value) => String(value || "").trim().toLowerCase())
          .filter(Boolean);

        return !candidateValues.some((value) =>
          currentIdentityCandidates.has(value)
        );
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [canChooseSessionMode, members, identity]);

  const handlePracticeCreditTransfer = async () => {
    if (practiceCreditTransferPending) return;

    const recipient = practiceCreditRecipients.find(
      (candidate) =>
        candidate.recipientUserId === practiceCreditRecipientId
    );

    if (!recipient) {
      setPracticeCreditTransferError(
        "Choose another club admin or captain."
      );
      return;
    }

    setPracticeCreditTransferPending(true);
    setPracticeCreditTransferError("");
    setPracticeCreditTransferSuccess("");

    try {
      const transferId =
        typeof crypto !== "undefined" && crypto.randomUUID
          ? crypto.randomUUID()
          : `practice-transfer-${Date.now()}-${Math.random()
              .toString(36)
              .slice(2, 10)}`;

      const result = await transferPracticeCredit({
        clubId: activeClubId,
        recipientUserId: recipient.recipientUserId,
        transferId,
      });

      setPracticeCreditTransferSuccess(
        `1 Practice credit transferred to ${recipient.name}. You have ${
          Number(result?.senderCreditsRemaining ?? 0)
        } remaining this week.`
      );
      setPracticeCreditRecipientId("");
    } catch (error) {
      console.error("[Practice] Credit transfer failed:", error);
      setPracticeCreditTransferError(
        error?.message || "Could not transfer the Practice credit."
      );
    } finally {
      setPracticeCreditTransferPending(false);
    }
  };

  const isPlayer = activeRole === "player";
  const isSpectator = activeRole === "spectator";

  const canStartMatch = isAdmin || isCaptain;

  const activeLiveController = liveMatchDraft?.controller || null;
  const liveMatchHasController = Boolean(activeLiveController?.deviceId);
  const isLiveMatchController =
    !liveMatchHasController ||
    String(activeLiveController?.deviceId || "") === String(refereeDeviceId || "");

  const canControlCurrentLiveMatch = Boolean(canStartMatch && isLiveMatchController);

  const canManageSquads = isAdmin || isCaptain;
  const canPreviewPreviousSeasonUI = IS_STAGING && isAdmin;
  const normalizedActiveTeamIds = useMemo(() => {
    const teamIds = (teams || []).map((team) => team?.id).filter(Boolean);
    const chosen = Array.from(
      new Set(
        (Array.isArray(activeTeamIds) ? activeTeamIds : []).filter((teamId) =>
          teamIds.includes(teamId)
        )
      )
    ).slice(0, 2);

    return chosen.length >= 2 ? chosen : teamIds.slice(0, 2);
  }, [teams, activeTeamIds]);

  const peerReviewTeams = useMemo(() => {
    const completedSessions = [
      ...(Array.isArray(matchDayHistory)
        ? matchDayHistory
        : []),
      ...(Array.isArray(friendlyMatchDayHistory)
        ? friendlyMatchDayHistory
        : []),
    ]
      .filter(
        (session) =>
          session &&
          typeof session === "object"
      )
      .sort(
        (left, right) =>
          getPeerReviewSessionTimestamp(right) -
          getPeerReviewSessionTimestamp(left)
      );

    for (const session of completedSessions) {
      const archivedTeams =
        buildPeerReviewTeamsFromCompletedSession(session);

      if (archivedTeams.length > 0) {
        return archivedTeams;
      }
    }

    /*
      No usable completed-session archive yet.

      Friendly:
      use the two squads currently selected in Manage Squads.

      League:
      retain every League team so a three-team match day shows
      all three teams, not only the current two-team fixture.
    */
    if (matchType === MATCH_TYPE.FRIENDLY) {
      return getActiveFriendlyTeams(fiveVFiveTeams);
    }

    return Array.isArray(teams) ? teams : [];
  }, [
    matchDayHistory,
    friendlyMatchDayHistory,
    matchType,
    fiveVFiveTeams,
    teams,
  ]);

  const effectiveLiveMatch = useMemo(() => {
    if (matchType === MATCH_TYPE.FRIENDLY) {
      const activeFriendlyTeams = getActiveFriendlyTeams(fiveVFiveTeams);
      return {
        ...(currentMatch || {}),
        matchType: MATCH_TYPE.FRIENDLY,
        matchMode: MATCH_TYPE.FRIENDLY,
        gameFormat,
        teamAId: activeFriendlyTeams[0]?.id || "dark",
        teamBId: activeFriendlyTeams[1]?.id || "light",
        standbyId: null,
      };
    }

    const repairedLeagueMatch = repairLeagueCurrentMatch(
      currentMatch,
      teams,
      normalizedActiveTeamIds
    );

    return {
      ...repairedLeagueMatch,
      matchType: MATCH_TYPE.LEAGUE,
      matchMode,
      gameFormat,
    };
  }, [
    matchType,
    gameFormat,
    fiveVFiveTeams,
    currentMatch,
    matchMode,
    teams,
    normalizedActiveTeamIds,
  ]);

  const leagueCurrentMatchNo = getNextMatchNoForMatchType({
    matchType: MATCH_TYPE.LEAGUE,
    currentResults: results,
  });

  const friendlyCurrentMatchNo = getNextMatchNoForMatchType({
    matchType: MATCH_TYPE.FRIENDLY,
    currentResults: results,
  });

  const activeMatchNo =
    matchType === MATCH_TYPE.LEAGUE ? leagueCurrentMatchNo : friendlyCurrentMatchNo;

  const defaultMatchSeconds = getDefaultMatchSecondsForType(matchType);
  const matchSeconds = getMatchSecondsForType(matchSecondsByType, matchType);

  const currentVideoHighlightsMatchId = useMemo(
    () =>
      buildVideoHighlightsMatchId({
        activeSeasonId,
        gameFormat,
        currentMatchNo: activeMatchNo,
        matchType,
        currentMatch: effectiveLiveMatch,
      }),
    [activeSeasonId, gameFormat, activeMatchNo, matchType, effectiveLiveMatch]
  );

  /*
   * Canonical identifier for the fixture being refereed right now.
   *
   * Camera launch and referee-only VAR must use the same live fixture
   * identity. pendingMatchStartContext is authoritative during a live
   * referee session and may be ahead of effectiveLiveMatch.
   */
  const liveVideoHighlightsMatchId = useMemo(() => {
    if ((liveMatchDraft?.status === "running" || liveMatchDraft?.awaitingKitVerification) && liveMatchDraft.videoHighlightsMatchId) {
      return liveMatchDraft.videoHighlightsMatchId;
    }
    const liveMatch =
      pendingMatchStartContext?.currentMatch ||
      effectiveLiveMatch;

    const liveMatchNo =
      pendingMatchStartContext?.matchNo ||
      activeMatchNo;

    const liveMatchType =
      pendingMatchStartContext?.matchType ||
      matchType;

    const liveGameFormat =
      pendingMatchStartContext?.gameFormat ||
      gameFormat;

    return buildVideoHighlightsMatchId({
      activeSeasonId,
      gameFormat: liveGameFormat,
      currentMatchNo: liveMatchNo,
      matchType: liveMatchType,
      currentMatch: liveMatch,
      kickoffAt: pendingMatchStartContext?.createdAt,
    });
  }, [
    activeSeasonId,
    gameFormat,
    activeMatchNo,
    matchType,
    effectiveLiveMatch,
    pendingMatchStartContext,
    liveMatchDraft,
  ]);

  useEffect(() => {
    if (running || hasLiveMatch) return;
    setSecondsLeft(matchSeconds);
    setTimeUp(false);
  }, [matchType, matchSeconds, running, hasLiveMatch]);

  const currentCameraLaunchTeams = useMemo(() => {
    return resolveCameraLaunchTeams({
      teams: matchType === MATCH_TYPE.FRIENDLY ? getActiveFriendlyTeams(fiveVFiveTeams) : teams,
      currentMatch: effectiveLiveMatch,
      currentConfirmedLineupSnapshot,
      confirmedLineupsByMatchNo,
      currentMatchNo: activeMatchNo,
    });
  }, [
    teams,
    fiveVFiveTeams,
    matchType,
    effectiveLiveMatch,
    currentConfirmedLineupSnapshot,
    confirmedLineupsByMatchNo,
    activeMatchNo,
  ]);

  const currentCameraScore = useMemo(() => {
    const events = Array.isArray(currentEvents) ? currentEvents : [];

    const goalEvents = events.filter((event) => {
      const type = safeLower(event?.type || event?.eventType || "");
      return type === "goal";
    });

    const countForTeam = (teamId) =>
      goalEvents.filter((event) => {
        const eventTeamId =
          event?.teamId ||
          event?.scoringTeamId ||
          event?.team?.id ||
          null;

        return String(eventTeamId || "") === String(teamId || "");
      }).length;

    return {
      goalsA: countForTeam(currentCameraLaunchTeams?.teamAId),
      goalsB: countForTeam(currentCameraLaunchTeams?.teamBId),
    };
  }, [
    currentEvents,
    currentCameraLaunchTeams?.teamAId,
    currentCameraLaunchTeams?.teamBId,
  ]);

  const cameraTelemetryPublishRef = useRef({
    fingerprint: "",
    lastPublishedAtMs: 0,
  });

  const currentCameraLiveContext = useMemo(() => {
    if (!(hasLiveMatch || running)) return null;

    return buildCameraLiveContext({
      activeSeasonId,
      matchType,
      gameFormat,
      currentMatchNo: activeMatchNo,
      launchTeams: currentCameraLaunchTeams,
      goalsA: currentCameraScore.goalsA,
      goalsB: currentCameraScore.goalsB,
      matchSeconds,
      secondsLeft,
      running,
      timeUp,
    });
  }, [
    hasLiveMatch,
    running,
    timeUp,
    matchType,
    gameFormat,
    activeSeasonId,
    activeMatchNo,
    currentCameraLaunchTeams,
    currentCameraScore.goalsA,
    currentCameraScore.goalsB,
    matchSeconds,
    secondsLeft,
  ]);

  useEffect(() => {
    if (!USE_V2) return undefined;
    if (isPracticeMode) return undefined;

    const now = Date.now();
    const context = currentCameraLiveContext;

    /*
     * Scores, fixture changes, start/pause and full-time publish
     * immediately. Clock-only changes use a ten-second heartbeat.
     * Android renders smoothly between these authoritative anchors.
     */
    const fingerprint = JSON.stringify(
      context
        ? {
            matchId: context.matchId,
            matchNo: context.matchNo,
            teamAId: context.teamAId,
            teamBId: context.teamBId,
            goalsA: context.goalsA,
            goalsB: context.goalsB,
            matchSeconds: context.matchSeconds,
            running: context.running,
            timeUp: context.timeUp,
          }
        : null
    );

    const previous =
      cameraTelemetryPublishRef.current;

    const meaningfulChange =
      fingerprint !== previous.fingerprint;

    const heartbeatDue =
      now - previous.lastPublishedAtMs >= 10_000;

    if (!meaningfulChange && !heartbeatDue) {
      return undefined;
    }

    cameraTelemetryPublishRef.current = {
      fingerprint,
      lastPublishedAtMs: now,
    };

    let cancelled = false;

    writeCameraLiveContextToFirebase(
      context,
      activeClubId
    ).catch((error) => {
      if (cancelled) return;

      /*
       * Permit the next render to retry promptly rather than waiting
       * for another full heartbeat interval.
       */
      cameraTelemetryPublishRef.current = {
        fingerprint: previous.fingerprint,
        lastPublishedAtMs:
          previous.lastPublishedAtMs,
      };

      console.error(
        "[TK CAMERA] Failed to write club-scoped cameraLiveContext:",
        error
      );
    });

    return () => {
      cancelled = true;
    };
  }, [currentCameraLiveContext, activeClubId, isPracticeMode]);

  useEffect(() => {
    if (typeof window === "undefined") return undefined;

    const applyReturnedHighlights = async (items) => {
      if (isPracticeMode || !activeClubId) return;
      const normalized = (Array.isArray(items) ? items : [])
        .map((item) =>
          normalizeReturnedHighlight(item)
        )
        .filter(Boolean);

      if (!normalized.length) return;

      try {
        await persistReturnedHighlightsToFirebase(normalized);
      } catch (error) {
        console.warn("Could not save the returned match highlights.", error);
      }

      setCurrentMatchDayHighlights((prev) => {
        const existing = Array.isArray(prev) ? prev : [];
        const seen = new Set(
          existing.map((item) => String(item.clipId || item.id || "").trim())
        );
        const next = [...existing];

        normalized.forEach((item) => {
          if (item.organisingClubId !== activeClubId || item.matchId !== currentVideoHighlightsMatchId) return;
          const key = String(item.clipId || item.id || "").trim();
          if (!key || seen.has(key)) return;
          seen.add(key);
          next.push(item);
        });

        return next;
      });

      setPage(PAGE_VIEW_HIGHLIGHTS);
    };

    const handleIncomingUrl = (urlLike) => {
      const incoming = String(urlLike || "");
      if (!incoming.toLowerCase().startsWith("turfkings://camera-return")) return;
      const returned = parseHighlightsReturnPayloadFromUrl(incoming);
      void applyReturnedHighlights(returned);
    };

    handleIncomingUrl(window.location.href);

    const onHashChange = () => handleIncomingUrl(window.location.href);
    window.addEventListener("hashchange", onHashChange);

    const onMessage = (event) => {
      if (event.origin !== window.location.origin) return;
      const data = event?.data;
      if (!data) return;

      if (typeof data === "string") {
        handleIncomingUrl(data);
        return;
      }

      if (data?.type === "TURFKINGS_CAMERA_RETURN") {
        void applyReturnedHighlights(
          Array.isArray(data.highlights)
            ? data.highlights
            : [data.highlight || data.clip || data]
        );
      }
    };

    window.addEventListener("message", onMessage);
    return () => {
      window.removeEventListener("hashchange", onHashChange);
      window.removeEventListener("message", onMessage);
    };
  }, [activeClubId, currentVideoHighlightsMatchId, isPracticeMode]);


  useEffect(() => {
    if (!isAdminPreviewingAnotherRole) return undefined;

    setShowAdminReclaimNudge(true);
    const timer = window.setTimeout(() => {
      setShowAdminReclaimNudge(false);
    }, 6500);

    return () => window.clearTimeout(timer);
  }, [isAdminPreviewingAnotherRole, activeRole]);

  const handleReclaimAdminRole = () => {
    if (!identity || typeof identity !== "object") return;

    const nextIdentity = {
      ...identity,
      role: "admin",
      realRole: "admin",
      actingRole: "admin",
      isAdminPreviewingAnotherRole: false,
    };

    setIdentity(nextIdentity);
    setShowAdminReclaimNudge(false);

    if (typeof window !== "undefined") {
      window.localStorage.setItem(
        getIdentityStorageKey(activeClubId),
        JSON.stringify({ ...nextIdentity, clubId: activeClubId })
      );
    }
  };

  const archivedResultsFromHistory = (matchDayHistory || []).flatMap(
    (day) => day?.results || []
  );
  const archivedEventsFromHistory = (matchDayHistory || []).flatMap(
    (day) => day?.allEvents || []
  );
  const archivedFriendlyResultsFromHistory = (friendlyMatchDayHistory || []).flatMap(
    (day) => day?.results || []
  );
  const archivedFriendlyEventsFromHistory = (friendlyMatchDayHistory || []).flatMap(
    (day) => day?.allEvents || []
  );
  const hasFirebaseHistory = (matchDayHistory || []).length > 0;

  const fullResults = [...archivedResultsFromHistory, ...(results || [])];
  const fullEvents = [...archivedEventsFromHistory, ...(allEvents || [])];

  const fullSeasonEventsForStats = [
    ...archivedEventsFromHistory,
    ...(allEvents || []),
  ];

  const teamPlayedCounts = useMemo(() => {
    const counts = Object.fromEntries((teams || []).map((team) => [team.id, 0]));

    (fullResults || []).forEach((result) => {
      if (result?.teamAId && counts[result.teamAId] != null) {
        counts[result.teamAId] += 1;
      }
      if (result?.teamBId && counts[result.teamBId] != null) {
        counts[result.teamBId] += 1;
      }
    });

    return counts;
  }, [teams, fullResults]);

  const currentMaxP = useMemo(() => {
    const values = Object.values(teamPlayedCounts || {});
    return values.length ? Math.max(...values) : 0;
  }, [teamPlayedCounts]);

  const normalizedSmartOffset = useMemo(() => {
    const n = Number(smartOffset);
    return Number.isFinite(n) && n >= 0 ? n : 5;
  }, [smartOffset]);

  const smartStartTarget = useMemo(() => {
    return currentMaxP + normalizedSmartOffset;
  }, [currentMaxP, normalizedSmartOffset]);

  const smartTargetResult = useMemo(() => {
    if (!Array.isArray(teams) || teams.length !== 3) {
      return { target: null, plan: null };
    }

    return findNearestValidTarget({
      teams,
      results: fullResults,
      minTarget: smartStartTarget,
      maxLookAhead: 40,
    });
  }, [teams, fullResults, smartStartTarget]);

  const smartTarget = smartTargetResult?.target ?? null;

  const hasPendingScheduledFixture = useMemo(() => {
    return (scheduledFixtures || []).some((fixture) => !fixture?.completed);
  }, [scheduledFixtures]);

  const hasRecordedMatchDayState = useMemo(() => {
    return (
      hasLiveMatch ||
      running ||
      (Array.isArray(currentEvents) && currentEvents.length > 0) ||
      (Array.isArray(results) && results.length > 0) ||
      (Array.isArray(allEvents) && allEvents.length > 0)
    );
  }, [hasLiveMatch, running, currentEvents, results, allEvents]);

  const isSeasonTargetReached = useMemo(() => {
    if (matchMode !== "scheduled_target") return false;

    const target = Number(scheduledTarget);
    if (!Number.isFinite(target) || target <= 0) return false;

    const values = Object.values(teamPlayedCounts || {});
    if (!values.length) return false;

    return values.every((value) => Number(value) >= target);
  }, [matchMode, scheduledTarget, teamPlayedCounts]);

  const seasonCompletionKey = useMemo(() => {
    return `${activeSeasonId || "legacy"}::${scheduledTarget || "none"}`;
  }, [activeSeasonId, scheduledTarget]);

  const shouldLockFurtherFixtures =
    isSeasonTargetReached && !hasPendingScheduledFixture;

  useEffect(() => {
    if (!shouldLockFurtherFixtures) return;
    if (hasLiveMatch || running) return;
    if (seasonCompleteDismissedKey === seasonCompletionKey) return;
    setShowSeasonCompleteModal(true);
  }, [
    shouldLockFurtherFixtures,
    hasLiveMatch,
    running,
    seasonCompleteDismissedKey,
    seasonCompletionKey,
  ]);

  useEffect(() => {
    if (!running) return undefined;

    const activeTimerMatchType = normalizeMatchMode(
      pendingMatchStartContext?.matchType ||
      liveMatchDraft?.matchType ||
      matchType,
      MATCH_TYPE.FRIENDLY
    );

    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        /*
          Preserve the proven Turf Kings / older FANM League timer:
          decrement the configured duration by one second per tick.
          It must never use the Friendly nearest-hour calculation.
        */
        if (activeTimerMatchType === MATCH_TYPE.LEAGUE) {
          if (prev <= 1) {
            window.clearInterval(id);
            setRunning(false);
            setTimeUp(true);
            return 0;
          }

          return prev - 1;
        }
        const draftMatchType = normalizeMatchMode(
          liveMatchDraft?.matchType || matchType,
          MATCH_TYPE.FRIENDLY
        );

        const draftSeconds =
          draftMatchType === MATCH_TYPE.FRIENDLY
            ? secondsLeftFromExpectedEnd(
                liveMatchDraft?.expectedEndAtISO
              )
            : null;

        const next =
          draftSeconds != null && Number.isFinite(Number(draftSeconds))
            ? Number(draftSeconds)
            : prev - 1;

        if (next <= 0) {
          window.clearInterval(id);
          setRunning(false);
          setTimeUp(true);
          return 0;
        }

        return next;
      });
    }, 1000);

    return () => window.clearInterval(id);
  }, [
    running,
    matchType,
    pendingMatchStartContext?.matchType,
    liveMatchDraft?.matchType,
    liveMatchDraft?.expectedEndAtISO,
  ]);

  const handleGoToStats = (fromPage) => {
    setStatsReturnPage(fromPage);
    setPage(PAGE_STATS);
  };

  const handleBackToLanding = () => setPage(PAGE_LANDING);
  const handleBackToLive = () => setPage(PAGE_LIVE);
  const handleGoToViewHighlights = () => {
    setPage(PAGE_VIEW_HIGHLIGHTS);
  };

  const applyRecoveredLiveDraftToControls = (draft) => {
    if (!draft) return;

    const draftMatchType = normalizeMatchMode(
      draft?.matchType || matchType,
      MATCH_TYPE.FRIENDLY
    );

    const recoveredSeconds =
      draftMatchType === MATCH_TYPE.FRIENDLY
        ? secondsLeftFromExpectedEnd(draft.expectedEndAtISO)
        : null;

    const safeSeconds =
      recoveredSeconds != null &&
      Number.isFinite(Number(recoveredSeconds))
        ? Number(recoveredSeconds)
        : Number(
            draft.lastKnownSecondsLeft ||
            draft.matchSeconds ||
            matchSeconds ||
            0
          );

    setPendingMatchStartContext(buildPendingContextFromLiveDraft(draft));
    setCurrentConfirmedLineupSnapshot(draft.confirmedLineupSnapshot || null);
    setCurrentConfirmedLineupTimeline(
      Array.isArray(draft.lineupTimeline)
        ? draft.lineupTimeline
        : []
    );
    setSecondsLeft(Math.max(0, safeSeconds));
    setTimeUp(safeSeconds <= 0);
    setRunning(safeSeconds > 0 && !draft.awaitingKitVerification);
    setHasLiveMatch(true);
    setPage(PAGE_LIVE);
  };


  const buildCurrentRefereeController = () => ({
    deviceId: refereeDeviceId,
    name:
      pageIdentity?.shortName ||
      pageIdentity?.displayName ||
      pageIdentity?.fullName ||
      "Unknown",
    role: pageIdentity?.actingRole || pageIdentity?.role || "unknown",
    email: pageIdentity?.email || null,
    acquiredAtISO: new Date().toISOString(),
  });

  const buildCurrentTakeoverRequest = () => ({
    id: `takeover-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    status: "pending",
    requestedAtISO: new Date().toISOString(),
    expiresAtISO: new Date(Date.now() + 15000).toISOString(),
    requester: buildCurrentRefereeController(),
    currentController: liveMatchDraft?.controller || null,
  });

  const handleTakeOverLiveMatch = () => {
    const nextController = buildCurrentRefereeController();

    if (USE_V2) {
      updateActiveSeason((prevSeason) => ({
        ...prevSeason,
        liveMatchDraft: touchLiveMatchDraft(prevSeason.liveMatchDraft, {
          controller: nextController,
          takeoverRequest: null,
          takeoverAtISO: new Date().toISOString(),
          takeoverBy: nextController,
        }),
      }));
    }

    setShowTakeoverModal(false);

    if (liveMatchDraft) {
      applyRecoveredLiveDraftToControls({
        ...liveMatchDraft,
        controller: nextController,
        takeoverRequest: null,
      });
    } else {
      setPage(PAGE_LIVE);
    }
  };

  const handleRequestTakeOverLiveMatch = () => {
    if (canControlCurrentLiveMatch) {
      setShowTakeoverModal(false);
      return;
    }

    const request = buildCurrentTakeoverRequest();

    if (USE_V2) {
      updateActiveSeason((prevSeason) => ({
        ...prevSeason,
        liveMatchDraft: touchLiveMatchDraft(prevSeason.liveMatchDraft, {
          takeoverRequest: request,
        }),
      }));
    }
  };

  const handleAcceptTakeoverRequest = () => {
    const request = liveMatchDraft?.takeoverRequest;
    const nextController = request?.requester;

    if (!nextController?.deviceId) return;

    if (USE_V2) {
      updateActiveSeason((prevSeason) => ({
        ...prevSeason,
        liveMatchDraft: touchLiveMatchDraft(prevSeason.liveMatchDraft, {
          controller: {
            ...nextController,
            acquiredAtISO: new Date().toISOString(),
          },
          takeoverRequest: null,
          takeoverAtISO: new Date().toISOString(),
          takeoverBy: nextController,
        }),
      }));
    }
  };

  const handleRejectTakeoverRequest = () => {
    const request = liveMatchDraft?.takeoverRequest;
    if (!request) return;

    if (USE_V2) {
      updateActiveSeason((prevSeason) => ({
        ...prevSeason,
        liveMatchDraft: touchLiveMatchDraft(prevSeason.liveMatchDraft, {
          takeoverRequest: {
            ...request,
            status: "rejected",
            rejectedAtISO: new Date().toISOString(),
            rejectedBy: buildCurrentRefereeController(),
          },
        }),
      }));
    }
  };

  useEffect(() => {
    const request = liveMatchDraft?.takeoverRequest;

    if (!request || request.status !== "pending") return undefined;
    if (canControlCurrentLiveMatch) return undefined;

    if (
      String(request?.requester?.deviceId || "") !==
      String(refereeDeviceId || "")
    ) {
      return undefined;
    }

    const interval = window.setInterval(() => {
      const expiresAt = new Date(request.expiresAtISO || "").getTime();

      if (!Number.isFinite(expiresAt)) return;

      if (Date.now() >= expiresAt) {
        window.clearInterval(interval);
        handleTakeOverLiveMatch();
      }
    }, 500);

    return () => window.clearInterval(interval);
  }, [
    liveMatchDraft?.takeoverRequest?.id,
    liveMatchDraft?.takeoverRequest?.status,
    canControlCurrentLiveMatch,
    refereeDeviceId,
  ]);

  const handleResumeRecoveredLiveMatch = () => {
    applyRecoveredLiveDraftToControls(liveMatchDraft);
    setShowLiveMatchRecoveryModal(false);
  };

  const handleDiscardRecoveredLiveMatch = () => {
    try {
      const draftKey = liveMatchDraft?.id || liveMatchDraft?.startedAtISO || "";
      if (draftKey) {
        window.localStorage.setItem(
          `tk_suppressed_live_recovery_${activeClubId}`,
          draftKey
        );
      }
    } catch (_) {
      // ignore localStorage failures
    }

    setShowLiveMatchRecoveryModal(false);
    setLiveDraftRecoveryKey("");
    setRunning(false);
    setTimeUp(false);
    setSecondsLeft(matchSeconds);
    setHasLiveMatch(false);
    setPendingMatchStartContext(null);
    setCurrentConfirmedLineupSnapshot(null);
    setCurrentConfirmedLineupTimeline([]);

    if (USE_V2) {
      updateActiveSeason((prevSeason) => ({
        ...prevSeason,
        currentEvents: [],
        liveMatchDraft: null,
      }));
    }
  };

  const handleConfirmRecoveredLiveMatch = async () => {
    const summary = buildRecoveredSummaryFromLiveDraft(liveMatchDraft);
    if (!summary) {
      window.alert("Could not build a result from this recovered match. Resume it first.");
      return;
    }

    setShowLiveMatchRecoveryModal(false);
    await handleConfirmEndMatch(summary);
  };

  useEffect(() => {
    if (!canStartMatch) return;
    if (!liveMatchDraft || liveMatchDraft.status !== "running") return;
    if (hasLiveMatch || running) return;

    const recoveryControllerDeviceId = String(
      liveMatchDraft?.controller?.deviceId || ""
    ).trim();

    const currentRefereeDeviceId = String(
      refereeDeviceId || ""
    ).trim();

    /*
     * Automatic recovery belongs exclusively to the browser/device
     * that controlled the match. Other captains and admins must not
     * be interrupted or silently placed inside the referee booth.
     *
     * A different device can still use the deliberate takeover flow
     * when control genuinely needs to move.
     */
    if (
      !recoveryControllerDeviceId ||
      !currentRefereeDeviceId ||
      recoveryControllerDeviceId !== currentRefereeDeviceId
    ) {
      return;
    }

    const draftKey = liveMatchDraft.id || liveMatchDraft.startedAtISO || "live-draft";

    try {
      const suppressedKey = window.localStorage.getItem(
        `tk_suppressed_live_recovery_${activeClubId}`
      );
      if (suppressedKey === draftKey) return;
    } catch (_) {
      // ignore localStorage failures
    }

    if (liveDraftRecoveryKey === draftKey) return;

    setLiveDraftRecoveryKey(draftKey);
    applyRecoveredLiveDraftToControls(liveMatchDraft);
    setShowLiveMatchRecoveryModal(true);
  }, [
    canStartMatch,
    liveMatchDraft,
    hasLiveMatch,
    running,
    liveDraftRecoveryKey,
    refereeDeviceId,
    activeClubId,
  ]);

  const canAccessMatchSignup = isAdmin || isCaptain || isPlayer;
  const [exhibitionDesk, setExhibitionDesk] = useState(null);
  const [assignedFanm,setAssignedFanm]=useState(null);
  useEffect(()=>{
    if(!authUser?.uid||!activeClubId||isPracticeMode||!clubChallengesEnabled)return;
    const controller=new AbortController();
    clubChallengeRequest("assignedFanm",{clubId:activeClubId},controller.signal).then(result=>{
      if(!controller.signal.aborted)setAssignedFanm({uid:authUser.uid,clubId:activeClubId,fixtures:result.fixtures});
    }).catch(()=>{});
    return ()=>controller.abort();
  },[authUser?.uid,activeClubId,isPracticeMode,page]);
  const showExhibitionDesk = exhibitionDesk?.clubId === activeClubId && exhibitionDesk?.userId === authUser?.uid;
  const [sharedExhibitionVideos, setSharedExhibitionVideos] = useState(null);
  const exhibitionVideoIds = (exhibition.mediaFixtures || []).map((fixture) => fixture.fixtureId || fixture.id).join(",");
  const exhibitionVideoScope = `${activeClubId}:${authUser?.uid || ""}:${exhibitionVideoIds}`;
  useEffect(() => {
    if (page !== PAGE_VIEW_HIGHLIGHTS || !exhibitionVideoIds || isPracticeMode) return;
    const controller = new AbortController();
    const read = async () => {
      const results = await Promise.allSettled(exhibitionVideoIds.split(",").map((fixtureId) =>
        clubChallengeRequest("clips", {clubId: activeClubId, fixtureId}, controller.signal)));
      if (!controller.signal.aborted) setSharedExhibitionVideos({scope: exhibitionVideoScope,
        clips: results.flatMap((result) => result.status === "fulfilled" ? result.value.clips : [])});
    };
    void read();
    const timer = window.setInterval(read, 30000);
    return () => {controller.abort(); window.clearInterval(timer);};
  }, [page, isPracticeMode, activeClubId, exhibitionVideoIds, exhibitionVideoScope]);

  const nextExhibition = nextMatchReadiness.ready && nextSignupWeek?.isChallenge && !hasLiveMatch && !running
    ? (exhibition.fixtures || []).find(fixture=>fixture.fixtureId===(nextSignupWeek.fixtureId||nextSignupWeek.id)) ||
      (exhibition.nextMatch?.fixtureId===(nextSignupWeek.fixtureId||nextSignupWeek.id)?exhibition.nextMatch:null)
    : null;
  useEffect(() => {
    if (!nextExhibition || isAdmin || isCaptain) return;
    setClubBrowseChoice(current => current || {
      clubId:activeClubId, uid:authUser?.uid ?? null, published:publishedMatchType, value:MATCH_TYPE.FRIENDLY,
    });
  }, [nextExhibition?.fixtureId, activeClubId, authUser?.uid, publishedMatchType, isAdmin, isCaptain]);
  const isBrowsingPublishedMode = browseMatchType === effectiveNextMode;
  const browsedExhibition = exhibitionInClubBrowse({exhibition:nextExhibition,published:publishedMatchType,browsing:browseMatchType});
  const exhibitionSignupHint = exhibition.fixtures.some((fixture) => fixture.canBook) ? "Book challenge" : "";
  const exhibitionPrep = exhibition.canManage && exhibition.fixtures
    .filter((fixture) => !fixture.squadPublished).sort((a, b) => b.count - a.count)[0];
  const exhibitionSquadsHint = exhibitionPrep
    ? exhibitionPrep.count >= exhibitionPrep.readyCount ? "Set squads" : `${exhibitionPrep.count}/${exhibitionPrep.capacity} signed` : "";


  const handleGoToMatchSignup = () => {
    // Practice deliberately uses the same Match Signup -> Payment UI.
    // Financial settlement is simulated inside the disposable Practice
    // DataScope; no external payment provider is contacted.
    if (!canAccessMatchSignup) {
      window.alert(
        isCompanyClub ? "Sign in as a Company Club player to book a week." : "Please sign in as a club player before using payments. This prevents untracked payments."
      );
      setPage(PAGE_ENTRY);
      return;
    }

    setPage(PAGE_MATCH_SIGNUP);
  };

  const handleUpdatePairing = (match) => {
    if (!canStartMatch) {
      window.alert("Only captains or admin can update the pairing.");
      return;
    }

    if (matchMode === "scheduled_target") {
      window.alert(
        "Manual pairing changes are locked while Fixtured mode is active."
      );
      return;
    }

    const safeMatch = repairLeagueCurrentMatch(
      match,
      teams,
      normalizedActiveTeamIds
    );

    if (!safeMatch.teamAId || !safeMatch.teamBId || safeMatch.teamAId === safeMatch.teamBId) {
      window.alert("Please choose two different teams before starting the match.");
      return;
    }

    if (USE_V2) {
      updateActiveSeason((prevSeason) => ({
        ...prevSeason,
        currentMatch: safeMatch,
      }));
      return;
    }

    updateState((prev) => ({ ...prev, currentMatch: safeMatch }));
  };

  const handleUpdateSmartOffset = (nextValue) => {
    const numeric = Number(nextValue);
    if (!Number.isFinite(numeric)) {
      setSmartOffset(5);
      return;
    }
    setSmartOffset(Math.max(0, Math.round(numeric)));
  };

  const applyMatchTypeChange = (nextMatchType) => {
    if(!isAdmin&&!isCaptain)return;
    const safeMatchType =
      normalizeMatchMode(nextMatchType, MATCH_TYPE.FRIENDLY) === MATCH_TYPE.LEAGUE
        ? MATCH_TYPE.LEAGUE
        : MATCH_TYPE.FRIENDLY;

    console.warn("[MATCH TYPE CHANGE DEBUG] requested", {
      isPracticeMode,
      nextMatchType,
      safeMatchType,
      activeSeasonId,
      currentMatchType: matchType,
      currentGameFormat: gameFormat,
      activeClubId,
      dataScopeEnvironment: footballDataScope?.environment || "official",
      practiceSessionId: footballDataScope?.practiceSessionId || null,
    });

    if (USE_V2) {
      updateActiveSeason((prevSeason) => {
        const nextSeason = {
          ...prevSeason,
          matchType: safeMatchType,
          gameFormat: regularClubGameFormat(prevSeason, safeMatchType),
          gameFormatsByMode: clubGameFormatsAfterModeSwitch(prevSeason, safeMatchType),
          activeTeamIds:
            Array.isArray(prevSeason?.activeTeamIds) &&
            prevSeason.activeTeamIds.length >= 2
              ? prevSeason.activeTeamIds
              : (prevSeason.teams || [])
                  .map((team) => team?.id)
                  .filter(Boolean)
                  .slice(0, 2),
          fiveVFiveTeams:
            prevSeason?.isPracticeSeason ||
            String(prevSeason?.seasonId || "").startsWith("practice")
              ? normalizeFiveVFiveTeams(prevSeason?.fiveVFiveTeams)
              : ensureFiveVFiveTeamsShape(prevSeason?.fiveVFiveTeams),
        };

        if (safeMatchType === MATCH_TYPE.FRIENDLY) {
          return {
            ...nextSeason,
            matchMode: "round_robin",
            scheduledTarget: null,
            scheduledFixtures: [],
          };
        }

        return nextSeason;
      });
      return;
    }

    updateState((prev) => {
      const nextState = {
        ...prev,
        matchType: safeMatchType,
        gameFormat: regularClubGameFormat(prev, safeMatchType),
        gameFormatsByMode: clubGameFormatsAfterModeSwitch(prev, safeMatchType),
        activeTeamIds:
          Array.isArray(prev?.activeTeamIds) && prev.activeTeamIds.length >= 2
            ? prev.activeTeamIds
            : (prev.teams || [])
                .map((team) => team?.id)
                .filter(Boolean)
                .slice(0, 2),
        fiveVFiveTeams: ensureFiveVFiveTeamsShape(prev?.fiveVFiveTeams),
      };

      if (safeMatchType === MATCH_TYPE.FRIENDLY) {
        return {
          ...nextState,
          matchMode: "round_robin",
          scheduledTarget: null,
          scheduledFixtures: [],
        };
      }

      return nextState;
    });
  };

  const applyGameFormatChange = (nextFormat) => {
    const safeFormat = normalizeGameFormat(nextFormat, GAME_FORMAT.FIVE_V_FIVE);

    if (USE_V2) {
      updateActiveSeason((prevSeason) => ({
        ...prevSeason,
        gameFormat: safeFormat,
        gameFormatsByMode: {...prevSeason?.gameFormatsByMode, [normalizeMatchMode(prevSeason?.matchType || matchType)]: safeFormat},
        matchType: normalizeMatchMode(prevSeason?.matchType || matchType),
        activeTeamIds:
          Array.isArray(prevSeason?.activeTeamIds) &&
          prevSeason.activeTeamIds.length >= 2
            ? prevSeason.activeTeamIds
            : (prevSeason.teams || [])
                .map((team) => team?.id)
                .filter(Boolean)
                .slice(0, 2),
        fiveVFiveTeams: ensureFiveVFiveTeamsShape(prevSeason?.fiveVFiveTeams),
      }));
      return;
    }

    updateState((prev) => ({
      ...prev,
      gameFormat: safeFormat,
      gameFormatsByMode: {...prev?.gameFormatsByMode, [normalizeMatchMode(prev?.matchType || matchType)]: safeFormat},
      matchType: normalizeMatchMode(prev?.matchType || matchType),
      activeTeamIds:
        Array.isArray(prev?.activeTeamIds) && prev.activeTeamIds.length >= 2
          ? prev.activeTeamIds
          : (prev.teams || [])
              .map((team) => team?.id)
              .filter(Boolean)
              .slice(0, 2),
      fiveVFiveTeams: ensureFiveVFiveTeamsShape(prev?.fiveVFiveTeams),
    }));
  };

  const handleSetMatchType = (nextMatchType) => {
    const safeMatchType =
      normalizeMatchMode(nextMatchType, MATCH_TYPE.FRIENDLY) === MATCH_TYPE.LEAGUE
        ? MATCH_TYPE.LEAGUE
        : MATCH_TYPE.FRIENDLY;

    if (hasRecordedMatchDayState) {
      window.alert(
        "Match type switching is locked once a match has started or match-day records exist. Use the override option if you really need to force the switch."
      );
      return;
    }

    applyMatchTypeChange(safeMatchType);
  };

  const handleForceSetMatchType = (nextMatchType) => {
    const safeMatchType =
      normalizeMatchMode(nextMatchType, MATCH_TYPE.FRIENDLY) === MATCH_TYPE.LEAGUE
        ? MATCH_TYPE.LEAGUE
        : MATCH_TYPE.FRIENDLY;

    applyMatchTypeChange(safeMatchType);
  };

  const gameFormatChangeBlocked = Boolean(hasLiveMatch || running || liveMatchDraft?.awaitingKitVerification);

  const handleSetGameFormat = (nextFormat) => {
    if (gameFormatChangeBlocked) {
      window.alert("Finish or discard the live match before changing the game format.");
      return;
    }
    applyGameFormatChange(normalizeGameFormat(nextFormat));
  };

  const handleSetMatchMode = (nextMode) => {
    if (!USE_V2) return;
    if (matchType !== MATCH_TYPE.LEAGUE) return;

    if (running || hasLiveMatch) {
      window.alert("Finish or discard the live match before changing mode.");
      return;
    }

    const safeMode =
      nextMode === "scheduled_target" ? "scheduled_target" : "round_robin";

    updateActiveSeason((prevSeason) => {
      if (safeMode === "round_robin") {
        return {
          ...prevSeason,
          matchMode: "round_robin",
          scheduledTarget: null,
          scheduledFixtures: [],
        };
      }

      /*
       * Enter Fixtured mode without silently choosing the season target.
       * LandingPage opens the setup immediately so the captain can accept
       * the suggested target or enter a different positive target.
       */
      return {
        ...prevSeason,
        matchMode: "scheduled_target",
        scheduledTarget: null,
        scheduledFixtures: [],
      };
    });
  };

  const handleGenerateScheduledPlan = (target) => {
    if (!USE_V2) return;

    if (running || hasLiveMatch) {
      window.alert("Finish or discard the live match before generating fixtures.");
      return;
    }

    const safeTarget = Number(target);

    if (!Number.isFinite(safeTarget) || safeTarget <= 0) {
      window.alert("Please enter a valid target.");
      return;
    }

    const plan = computeScheduledPlan({
      teams,
      results: fullResults,
      target: safeTarget,
    });

    if (!plan.ok) {
      window.alert(plan.reason || "Could not generate fixtured schedule.");
      return;
    }

    const firstFixture = getFirstPendingFixture(plan.fixtures);
    const nextCurrentMatch = buildCurrentMatchFromFixture(firstFixture, teams);

    updateActiveSeason((prevSeason) => ({
      ...prevSeason,
      matchMode: "scheduled_target",
      scheduledTarget: Number(safeTarget),
      scheduledFixtures: plan.fixtures,
      currentMatch: nextCurrentMatch || prevSeason.currentMatch,
    }));
  };

  const [clubBlockedStarts,setClubBlockedStarts]=useState(0);
  const [clubDayClock,setClubDayClock]=useState(Date.now());
  const [clubDayRecap,setClubDayRecap]=useState(null);
  useEffect(()=>{const timer=setInterval(()=>setClubDayClock(Date.now()),30000);return()=>clearInterval(timer);},[]);
  useEffect(()=>{setClubBlockedStarts(0);setClubDayRecap(null);},[activeClubId,isPracticeMode,authUser?.uid]);
  useEffect(()=>setClubBlockedStarts(0),[nextSignupWeek?.id,matchType]);
  const clubStartGate=clubStartAvailability({mode:matchType,count:nextSignupWeek?.signupCount||0,
    practice:isPracticeMode||isCompanyClub,exhibition:Boolean(browsedExhibition),
    exhibitionMinimum:nextMatchReadiness.reason==="exhibition"?nextMatchReadiness.minimum:5,
    live:hasLiveMatch||browsedExhibition?.status==="live"||
      (matchType===MATCH_TYPE.LEAGUE&&!browsedExhibition&&hasOpenMiniLeagueDay(activeSeasonForPracticeUi||{results,matchType}))});
  const openClubDayResults=clubOpenDayResults(activeSeasonForPracticeUi||{results});
  const openClubDayId=openClubDayResults.map(clubResultDay).filter(Boolean).sort().at(-1)||'';
  const openClubDayRows=clubDayScoreRows(openClubDayResults.filter(r=>clubResultDay(r)===openClubDayId),[...teams,...getActiveFriendlyTeams(fiveVFiveTeams)]);
  const clubDayFinish=clubScheduledDayEnd({day:openClubDayId,
    text:activeClubIdentity?.weeklyPlayTime||activeClubIdentity?.schedule?.weeklyPlayTime||activeClubIdentity?.schedule?.playTime||activeClubIdentity?.playTime||'',
    endTime:activeClubIdentity?.schedule?.playEndTime||activeClubIdentity?.playEndTime||''})||liveMatchDraft?.scheduledFinishAtISO;
  const clubEndDayAttention=clubDayNeedsAttention({results:openClubDayResults,finishAt:clubDayFinish,now:clubDayClock});
  useEffect(()=>{
    if(!canStartMatch||isPracticeMode)return;
    const recap=state?.lastAutoClosedMatchDay;if(!recap?.id)return;
    const key=`club-day-recap:${activeClubId}:${authUser?.uid}:${recap.id}`;
    try{if(localStorage.getItem(key))return;}catch{}
    setClubDayRecap({...recap,key});
  },[state?.lastAutoClosedMatchDay?.id,canStartMatch,isPracticeMode,activeClubId,authUser?.uid]);

  const handleStartMatch = () => {
    if (!canStartMatch) {
      window.alert("Only captains or admin can start a match.");
      return;
    }

    if(!clubStartGate.allowed){setClubBlockedStarts(n=>n+1);return;}

    if (
      matchType === MATCH_TYPE.LEAGUE &&
      matchMode === "scheduled_target" &&
      (
        !Number.isFinite(Number(scheduledTarget)) ||
        Number(scheduledTarget) <= 0 ||
        !(scheduledFixtures || []).some((fixture) => !fixture?.completed)
      )
    ) {
      window.alert(
        "Choose your season target and generate the fixture list before starting."
      );
      return;
    }

    const weeklyPlayTime =
      activeClubIdentity?.weeklyPlayTime ||
      activeClubIdentity?.schedule?.weeklyPlayTime ||
      activeClubIdentity?.schedule?.playTime ||
      activeClubIdentity?.playTime ||
      "Wednesdays, 17:30–19:00";

    if (
      !isPracticeMode &&
      !officialStartOverrideRef.current &&
      !isInsideClubWeeklyWindow(weeklyPlayTime)
    ) {
      setOfficialStartWarning({
        weeklyPlayTime,
      });
      return;
    }

    officialStartOverrideRef.current = false;

    if (shouldLockFurtherFixtures) {
      setShowSeasonCompleteModal(true);
      window.alert(
        "This fixtured season has reached its target. Please end the season before recording more matches."
      );
      return;
    }

    const safeStartMatch =
      matchType === MATCH_TYPE.LEAGUE
        ? repairLeagueCurrentMatch(effectiveLiveMatch, teams, normalizedActiveTeamIds)
        : effectiveLiveMatch;

    if (
      matchType === MATCH_TYPE.LEAGUE &&
      (!safeStartMatch?.teamAId ||
        !safeStartMatch?.teamBId ||
        safeStartMatch.teamAId === safeStartMatch.teamBId)
    ) {
      window.alert("Please choose two different League teams before starting the match.");
      return;
    }

    const startContext = {
      matchNo: activeMatchNo,
      createdAt: new Date().toISOString(),
      currentMatch: { ...safeStartMatch, gameFormat },
      teams: matchType === MATCH_TYPE.FRIENDLY ? getActiveFriendlyTeams(fiveVFiveTeams) : teams,
      fiveVFiveTeams: getActiveFriendlyTeams(fiveVFiveTeams),
      identity: pageIdentity,
      matchType,
      gameFormat,
      activeTeamIds: normalizedActiveTeamIds,
      matchMode,
      scheduledTarget,
    };

    const clubPlayTime =
      activeClubIdentity?.schedule?.playTime ||
      activeClubIdentity?.playTime ||
      activeClubIdentity?.schedule?.weeklyPlayTime ||
      activeClubIdentity?.weeklyPlayTime ||
      "";

    const usesScheduledFinish =
      matchType === MATCH_TYPE.FRIENDLY;

    const scheduledFinishAtISO = usesScheduledFinish
      ? buildClubOfficialScheduledFinishISO(
          clubPlayTime,
          startContext.createdAt
        )
      : null;

    /*
      Friendly may play until the club's smart scheduled finish.

      Three-Team League always uses its configured match duration.
      Its expected end remains kickoff + matchSeconds so recovery
      remains compatible with the proven older FANM implementation.
    */
    const expectedEndAtISO = usesScheduledFinish
      ? buildClubScheduledFinishISO(
          clubPlayTime,
          startContext.createdAt,
          matchSeconds
        )
      : addSecondsToISO(
          startContext.createdAt,
          matchSeconds
        );

    const initialSecondsLeft = usesScheduledFinish
      ? secondsLeftFromExpectedEnd(expectedEndAtISO) ?? matchSeconds
      : matchSeconds;

    const liveDraft = {
      id: `live-${activeSeasonId || "season"}-${activeMatchNo}-${Date.now()}`,
      status: "running",
      awaitingKitVerification: true,
      activeSeasonId,
      activeClubId,
      matchNo: activeMatchNo,
      currentMatch: startContext.currentMatch,
      teams: startContext.teams,
      fiveVFiveTeams: startContext.fiveVFiveTeams,
      identity: pageIdentity,
      matchType,
      gameFormat,
      activeTeamIds: normalizedActiveTeamIds,
      matchMode,
      scheduledTarget,
      startedAtISO: startContext.createdAt,
      videoHighlightsMatchId: buildVideoHighlightsMatchId({
        activeSeasonId, gameFormat, currentMatchNo: activeMatchNo, matchType, currentMatch: safeStartMatch,
        kickoffAt: startContext.createdAt,
      }),
      expectedEndAtISO,
      scheduledFinishAtISO,
      scheduledFinishSource: usesScheduledFinish
        ? clubPlayTime
          ? "smart_club_schedule"
          : "match_duration"
        : null,
      matchSeconds,
      currentEvents: [],
      confirmedLineupSnapshot: null,
      controller: buildCurrentRefereeController(),

      startedBy: {
        name: pageIdentity?.shortName || pageIdentity?.displayName || pageIdentity?.fullName || "Unknown",
        role: pageIdentity?.actingRole || pageIdentity?.role || "unknown",
        email: pageIdentity?.email || null,
      },
      lastKnownSecondsLeft: initialSecondsLeft,
      lastSavedAtISO: new Date().toISOString(),
    };

    if (USE_V2) {
      updateActiveSeason((prevSeason) => ({
        ...prevSeason,
        currentEvents: [],
        liveMatchDraft: liveDraft,
      }));
    }

    setPendingMatchStartContext(startContext);
    setSecondsLeft(initialSecondsLeft);
    setTimeUp(initialSecondsLeft <= 0);
    setRunning(false);
    setHasLiveMatch(true);
    setPage(PAGE_LIVE);
  };

  useEffect(()=>{
    if(!authUser?.uid||!authUser.emailVerified||activeClubId!=="turf-kings")return;
    const params=new URLSearchParams(window.location.search);
    if(params.has("yearEndPayment")){
      setPage(PAGE_NEWS);
      return;
    }
    if(!params.has("bibPayment"))return;
    setPage(PAGE_SHOP);params.delete("bibPayment");
    window.history.replaceState(null,"",window.location.pathname+(params.size?"?"+params.toString():"")+window.location.hash);
  },[authUser?.uid,authUser?.emailVerified,activeClubId]);
  useEffect(()=>{
    if(!authUser?.uid||!authUser.emailVerified)return;
    const params=new URLSearchParams(window.location.search);
    if(params.has("shopOrder"))setPage(PAGE_SHOP);
  },[authUser?.uid,authUser?.emailVerified,activeClubId]);
  const numberSaveScope=JSON.stringify([activeClubId,activeSeasonId,isPracticeMode]);
  const numberSaveScopeRef=useRef(numberSaveScope);numberSaveScopeRef.current=numberSaveScope;
  const saveConfirmedPlayerNumber=async(teamId,key,number,teamKind)=>{
    if(!canManageSquads)throw Error("Only the captain or admin can edit numbers.");
    const patch=season=>{const field=teamKind==="friendly"?"fiveVFiveTeams":"teams";return {...season,[field]:(season[field]||[]).map(team=>String(team.id)!==String(teamId)?team:{...team,kitNumbers:{...team.kitNumbers,[key]:{number,source:"captain"}}})};};
    if(isPracticeMode||footballDataScope?.environment==="practice"){updateActiveSeason(patch);return;}
    const scope=numberSaveScopeRef.current,result=await saveClubMatchNumber({clubId:activeClubId,seasonId:activeSeasonId,teamId,playerKey:key,number,teamKind});
    if(scope!==numberSaveScopeRef.current)return result;
    // Mirror the acknowledged delta locally, without sending a stale full-state save.
    setState(prev=>prev.seasons?{...prev,updatedAt:result.updatedAt,seasons:prev.seasons.map(season=>season.seasonId===prev.activeSeasonId?patch(season):season)}:{...patch(prev),updatedAt:result.updatedAt});
    return result;
  };

  const handleConfirmPreMatchLineups = (snapshot) => {
    const safeSnapshot = snapshot || null;
    if(!auth.currentUser?.uid || !auth.currentUser.emailVerified || !canControlCurrentLiveMatch)throw new Error("Sign in as the controlling referee before confirming lineups.");
    if(!safeSnapshot || Object.values(safeSnapshot).some(team=>!team.kitVerification))throw new Error("Verify every player's kit before confirming lineups.");
    if(pendingMatchStartContext || liveMatchDraft?.awaitingKitVerification)setRunning(true);
    setCurrentConfirmedLineupSnapshot(safeSnapshot);

    if (safeSnapshot) {
      setConfirmedLineupsByMatchNo((prev) => ({
        ...prev,
        [activeMatchNo]: safeSnapshot,
      }));

      setCurrentConfirmedLineupTimeline((previous) => {
        const safePrevious = Array.isArray(previous)
          ? previous
          : [];

        const elapsedSeconds =
          safePrevious.length === 0
            ? 0
            : Math.max(
                0,
                Number(matchSeconds || 0) -
                  Number(secondsLeft || 0)
              );

        const entry = {
          timeSeconds: elapsedSeconds,
          snapshots: safeSnapshot,
        };

        const withoutSameTimestamp = safePrevious.filter(
          (item) =>
            Number(item?.timeSeconds) !==
            Number(elapsedSeconds)
        );

        return [
          ...withoutSameTimestamp,
          entry,
        ].sort(
          (a, b) =>
            Number(a?.timeSeconds || 0) -
            Number(b?.timeSeconds || 0)
        );
      });
    }

    if (USE_V2 && safeSnapshot) {
      updateActiveSeason((prevSeason) => {
        const existingTimeline = Array.isArray(
          prevSeason?.liveMatchDraft?.lineupTimeline
        )
          ? prevSeason.liveMatchDraft.lineupTimeline
          : [];

        const elapsedSeconds =
          existingTimeline.length === 0
            ? 0
            : Math.max(
                0,
                Number(matchSeconds || 0) -
                  Number(secondsLeft || 0)
              );

        const nextTimeline = [
          ...existingTimeline.filter(
            (item) =>
              Number(item?.timeSeconds) !==
              Number(elapsedSeconds)
          ),
          {
            timeSeconds: elapsedSeconds,
            snapshots: safeSnapshot,
          },
        ].sort(
          (a, b) =>
            Number(a?.timeSeconds || 0) -
            Number(b?.timeSeconds || 0)
        );

        return {
          ...prevSeason,
          liveMatchDraft: touchLiveMatchDraft(
            prevSeason.liveMatchDraft,
            {
              confirmedLineupSnapshot: safeSnapshot,
              awaitingKitVerification: false,
              ...(prevSeason.liveMatchDraft?.awaitingKitVerification && matchType===MATCH_TYPE.LEAGUE
                ? {expectedEndAtISO:addSecondsToISO(new Date().toISOString(),matchSeconds),startedAtISO:new Date().toISOString()} : {}),
              lineupTimeline: nextTimeline,
            }
          ),
        };
      });
    }

    setPendingMatchStartContext(null);
  };

  const handleCancelPreMatchLineups = async () => {
    setPendingMatchStartContext(null);
    setRunning(false);
    setTimeUp(false);
    setSecondsLeft(matchSeconds);
    setHasLiveMatch(false);
    setCurrentConfirmedLineupSnapshot(null);

    if (USE_V2) {
      if (!isPracticeMode) {
        writeCameraLiveContextToFirebase(null, activeClubId).catch((error) => {
          console.error("[TK CAMERA] Failed to clear cameraLiveContext:", error);
        });
      }

      updateActiveSeason((prevSeason) => ({
        ...prevSeason,
        currentEvents: [],
        liveMatchDraft: null,
      }));
    }

    setShowLiveMatchRecoveryModal(false);
    setLiveDraftRecoveryKey("");
    setPage(PAGE_LANDING);
  };

  const handleGoToLiveAsSpectator = async (completedPreview = null) => {
    const requestKey=clubViewerKey;
    const stillHere=()=>clubViewerKeyRef.current===requestKey;
    setClubCompletedView(null);
    if (matchType === MATCH_TYPE.FRIENDLY && browsedExhibition && browsedExhibition.status === "live") {
      setExhibitionDesk({fixtureId:browsedExhibition.fixtureId,clubId:activeClubId,userId:authUser?.uid,viewerOnly:!canStartMatch});
      setPage(PAGE_LANDING);
      return;
    }
    if (!canStartMatch && matchType === MATCH_TYPE.FRIENDLY && clubChallengesEnabled && !isPracticeMode && !hasLiveMatch && !running) {
      try {
        const live = await clubChallengeRequest("watch",{clubId:activeClubId});
        if(!stillHere())return;
        if (live?.fixtureId) {
          setExhibitionDesk({fixtureId:live.fixtureId,clubId:activeClubId,userId:authUser?.uid,viewerOnly:true,publicViewer:true});
          setPage(PAGE_LANDING);
          return;
        }
      } catch {}
    }
    if(!stillHere())return;
    if(!canStartMatch){
      const match=clubCompletedMatchView(completedPreview,[
        ...(safeV2ForStats?.seasons||[]).flatMap(season=>[...(season.matchDayHistory||[]),...(season.friendlyMatchDayHistory||[]),{results:season.results,allEvents:season.allEvents}]),
        ...matchDayHistory,...friendlyMatchDayHistory,{results,allEvents}]);
      setClubCompletedView({key:requestKey,match,mode:matchType});
    }
    setPage(canStartMatch ? PAGE_LIVE : PAGE_SPECTATOR);
  };

  const handleGoToSquads = () => {
    setPage(PAGE_SQUADS);
  };

  const handleGoToFormations = () => setPage(PAGE_FORMATIONS);

  const handleAddEvent = (event) => {
    const resolveEventMember = value => {
      const key = String(value || "").trim().toLowerCase();
      if (!key) return null;
      const matches = members.filter(member => [member.fullName,member.shortName,...(member.profileNameAliases || [])]
        .some(name => String(name || "").trim().toLowerCase() === key));
      return matches.length === 1 ? matches[0] : null;
    };
    event = {...event,
      scorerMemberId: event.scorerMemberId || resolveEventMember(event.scorer)?.id || null,
      assistMemberId: event.assistMemberId || resolveEventMember(event.assist)?.id || null,
      playerMemberId: event.playerMemberId || resolveEventMember(event.playerName)?.id || null,
    };

    if (USE_V2) {
      updateActiveSeason((prevSeason) => {
        const eventMeta = buildMatchMetadata({
          matchType: prevSeason.liveMatchDraft?.matchType || matchType,
          gameFormat: prevSeason.liveMatchDraft?.gameFormat || gameFormat,
          matchMode: prevSeason.liveMatchDraft?.matchMode || matchMode,
        });

        const nextEvent = { ...event, ...eventMeta };
        const nextEvents = [...(prevSeason.currentEvents || []), nextEvent];

        return {
          ...prevSeason,
          currentEvents: nextEvents,
          liveMatchDraft: touchLiveMatchDraft(prevSeason.liveMatchDraft, {
            currentEvents: nextEvents,
          }),
        };
      });
      return;
    }

    const eventMeta = buildMatchMetadata({ matchType, gameFormat, matchMode });

    updateState((prev) => ({
      ...prev,
      currentEvents: [...prev.currentEvents, { ...event, ...eventMeta }],
    }));
  };

  const handleDeleteEvent = (index) => {
    if (USE_V2) {
      updateActiveSeason((prevSeason) => {
        const copy = [...(prevSeason.currentEvents || [])];
        copy.splice(index, 1);
        return {
          ...prevSeason,
          currentEvents: copy,
          liveMatchDraft: touchLiveMatchDraft(prevSeason.liveMatchDraft, {
            currentEvents: copy,
          }),
        };
      });
      return;
    }

    updateState((prev) => {
      const copy = [...prev.currentEvents];
      copy.splice(index, 1);
      return { ...prev, currentEvents: copy };
    });
  };

  const handleUndoLastEvent = () => {
    if (USE_V2) {
      updateActiveSeason((prevSeason) => {
        const ev = prevSeason.currentEvents || [];
        if (ev.length === 0) return prevSeason;
        const copy = [...ev];
        copy.pop();
        return {
          ...prevSeason,
          currentEvents: copy,
          liveMatchDraft: touchLiveMatchDraft(prevSeason.liveMatchDraft, {
            currentEvents: copy,
          }),
        };
      });
      return;
    }

    updateState((prev) => {
      if (prev.currentEvents.length === 0) return prev;
      const copy = [...prev.currentEvents];
      copy.pop();
      return { ...prev, currentEvents: copy };
    });
  };

  const handleConfirmEndMatch = async (summary) => {
    if (USE_V2) {
      updateActiveSeason((prevSeason) => {
        const {
        teamAId,
        teamBId,
        standbyId,
        goalsA,
        goalsB,
        teamALabel,
        teamBLabel,
        teamASnapshot,
        teamBSnapshot,
      } = summary;

        const matchMeta = buildMatchMetadata({
          matchType: prevSeason?.matchType || matchType,
          gameFormat: prevSeason?.gameFormat || gameFormat,
          matchMode: prevSeason?.matchMode || matchMode,
        });

        const matchNo = getNextMatchNoForMatchType({
          matchType: matchMeta.matchType,
          currentResults: prevSeason.results || [],
        });
        const isFixturedMode = prevSeason.matchMode === "scheduled_target";

        const verifiedLineups =
          currentConfirmedLineupSnapshot ||
          confirmedLineupsByMatchNo[matchNo] ||
          null;

        const authoritativeLineupTimeline =
          currentConfirmedLineupTimeline.length
            ? currentConfirmedLineupTimeline
            : Array.isArray(
                prevSeason?.liveMatchDraft?.lineupTimeline
              )
              ? prevSeason.liveMatchDraft.lineupTimeline
              : [];

        const committedEvents = (prevSeason.currentEvents || []).map((e) => ({
          ...e,
          ...matchMeta,
          matchNo,
        }));

        const defensiveAwardEvents =
          matchMeta.matchType === MATCH_TYPE.FRIENDLY
            ? buildFriendlyDefensiveBlockEvents({
                matchNo,
                matchKey:
                  prevSeason?.liveMatchDraft?.id ||
                  `${activeSeasonId || "season"}-${matchNo}-${Date.now()}`,
                teamAId,
                teamBId,
                events: committedEvents,
                elapsedMatchSeconds: Math.max(
                  0,
                  Number(matchSeconds || 0) -
                    Number(secondsLeft || 0)
                ),
                verifiedLineups,
                lineupTimeline: authoritativeLineupTimeline,
              }).map((event) => ({ ...event, ...matchMeta }))
            : buildCleanSheetEventsForMatch({
                matchNo,
                teamAId,
                teamBId,
                goalsA,
                goalsB,
                verifiedLineups,
              formationMap: getFormationMapForGameFormat(
                matchMeta.gameFormat
              ),
              }).map((event) => ({ ...event, ...matchMeta }));

        const allCommittedEvents = [
          ...committedEvents,
          ...defensiveAwardEvents,
        ];

        const isFriendlyResult = matchMeta.matchType === MATCH_TYPE.FRIENDLY;

        const rotationResult = isFriendlyResult
          ? {
              winnerId:
                Number(goalsA || 0) === Number(goalsB || 0)
                  ? null
                  : Number(goalsA || 0) > Number(goalsB || 0)
                    ? teamAId
                    : teamBId,
              isDraw: Number(goalsA || 0) === Number(goalsB || 0),
              nextTeamAId: teamAId,
              nextTeamBId: teamBId,
              nextStandbyId: standbyId || null,
              updatedStreaks: prevSeason.streaks || {},
            }
          : computeNextFromResult(prevSeason.streaks, {
              teamAId,
              teamBId,
              standbyId,
              goalsA,
              goalsB,
            });

        const newMatchNo = Math.max(Number(prevSeason.currentMatchNo || 1), matchNo + 1);

        const friendlyTeamsSnapshot = getActiveFriendlyTeams(prevSeason?.fiveVFiveTeams);
        const teamASnapshotSafe =
          teamASnapshot ||
          friendlyTeamsSnapshot.find((team) => team?.id === teamAId) ||
          null;
        const teamBSnapshotSafe =
          teamBSnapshot ||
          friendlyTeamsSnapshot.find((team) => team?.id === teamBId) ||
          null;
        const resolvedTeamALabel =
          teamALabel || teamASnapshotSafe?.label || teamAId || "Team A";
        const resolvedTeamBLabel =
          teamBLabel || teamBSnapshotSafe?.label || teamBId || "Team B";

        const newResult = {
          ...matchMeta,
          completedAtISO: new Date().toISOString(),
          kickoffAt: prevSeason.liveMatchDraft?.startedAtISO || null,
          videoHighlightsMatchId: liveVideoHighlightsMatchId || null,
          videoHighlightsMatchDate: prevSeason.liveMatchDraft?.startedAtISO || new Date().toISOString(),
          matchNo,
          teamAId,
          teamBId,
          standbyId: standbyId || null,
          teamALabel: resolvedTeamALabel,
          teamBLabel: resolvedTeamBLabel,
          teamASnapshot: teamASnapshotSafe,
          teamBSnapshot: teamBSnapshotSafe,
          teamALogoUrl: resolveCameraTeamLogoUrl(teamASnapshotSafe),
          teamBLogoUrl: resolveCameraTeamLogoUrl(teamBSnapshotSafe),
          goalsA,
          goalsB,
          winnerId: rotationResult.winnerId,
          isDraw: rotationResult.isDraw,
          confirmedLineupSnapshot: verifiedLineups,
          lineupTimeline: authoritativeLineupTimeline,
        };

        const completedAtISO = new Date().toISOString();

        /*
         * Display-only snapshot for Spectator View.
         *
         * It belongs to the completed liveMatchDraft, not to the season.
         * A new match replaces that draft and End Match Day clears it.
         * It must never participate in scheduling or completion logic.
         */
        const matchDaySpectatorSnapshot = {
          teamAId,
          teamBId,
          standbyId: standbyId || null,
          teamALabel: resolvedTeamALabel,
          teamBLabel: resolvedTeamBLabel,
          teamASnapshot:
            teamASnapshotSafe ||
            (prevSeason.teams || []).find((team) => team?.id === teamAId) ||
            null,
          teamBSnapshot:
            teamBSnapshotSafe ||
            (prevSeason.teams || []).find((team) => team?.id === teamBId) ||
            null,
          matchNumber: matchNo,
          events: committedEvents,
          finalSummary: {
            goalsA: Number(goalsA || 0),
            goalsB: Number(goalsB || 0),
          },
          isFinished: true,
          completedAtISO,
          startedAtISO: prevSeason.liveMatchDraft?.startedAtISO || null,
          matchType: matchMeta.matchType,
          videoHighlightsMatchId:
            String(liveVideoHighlightsMatchId || "").trim(),
        };

        let nextScheduledFixtures = Array.isArray(prevSeason.scheduledFixtures)
          ? prevSeason.scheduledFixtures
          : [];

        let nextCurrentMatch = isFriendlyResult
          ? prevSeason.currentMatch
          : {
              teamAId: rotationResult.nextTeamAId,
              teamBId: rotationResult.nextTeamBId,
              standbyId: rotationResult.nextStandbyId,
            };

        if (!isFriendlyResult && isFixturedMode) {
          nextScheduledFixtures = markScheduledFixtureCompleted({
            fixtures: nextScheduledFixtures,
            teamAId,
            teamBId,
            matchNo,
            goalsA,
            goalsB,
          });

          const nextFixture = getFirstPendingFixture(nextScheduledFixtures);
          nextCurrentMatch =
            buildCurrentMatchFromFixture(nextFixture, prevSeason.teams) ||
            nextCurrentMatch;
        }

        if (isFriendlyResult) {
          const friendlyEntry = {
            id: buildFriendlyMatchArchiveId({
              gameFormat: matchMeta.gameFormat,
              matchNo,
              createdAt: new Date(),
            }),
            createdAt: new Date().toISOString(),
            matchType: MATCH_TYPE.FRIENDLY,
            gameFormat: matchMeta.gameFormat,
            matchMode: null,
            results: [newResult],
            allEvents: allCommittedEvents,
            teams: friendlyTeamsSnapshot,
            playerAppearances: buildFriendlyActualParticipationEntries({
              teams: friendlyTeamsSnapshot,
              results: [newResult],
              members:footballMembers,
              verifiedLineups,
              lineupTimeline: authoritativeLineupTimeline,
            }),
          };

          return {
            ...prevSeason,
            currentMatchNo: 1,
            currentMatch: nextCurrentMatch,
            streaks: rotationResult.updatedStreaks,
            currentEvents: [],
            liveMatchDraft: prevSeason.liveMatchDraft
              ? {
                  ...prevSeason.liveMatchDraft,
                  status: "completed",
                  completedAtISO,
                  spectatorSnapshot: matchDaySpectatorSnapshot,
                }
              : null,
            allEvents: [],
            results: [],
            friendlyMatchDayHistory: [
              ...(prevSeason.friendlyMatchDayHistory || []),
              friendlyEntry,
            ],
            scheduledFixtures: nextScheduledFixtures,
          };
        }

        return {
          ...prevSeason,
          currentMatchNo: newMatchNo,
          currentMatch: nextCurrentMatch,
          streaks: rotationResult.updatedStreaks,
          currentEvents: [],
          liveMatchDraft: prevSeason.liveMatchDraft
            ? {
                ...prevSeason.liveMatchDraft,
                status: "completed",
                completedAtISO,
                spectatorSnapshot: matchDaySpectatorSnapshot,
              }
            : null,
          allEvents: [...(prevSeason.allEvents || []), ...allCommittedEvents],
          results: [...(prevSeason.results || []), newResult],
          scheduledFixtures: nextScheduledFixtures,
        };
      });

      setRunning(false);
      setTimeUp(false);
      setSecondsLeft(matchSeconds);
      setHasLiveMatch(false);
      setPendingMatchStartContext(null);
      setCurrentConfirmedLineupSnapshot(null);
      setCurrentConfirmedLineupTimeline([]);
      if (!isPracticeMode) {
        writeCameraLiveContextToFirebase(null, activeClubId).catch((error) => {
          console.error("[TK CAMERA] Failed to clear cameraLiveContext:", error);
        });
      }
      setPage(PAGE_LANDING);
      return;
    }

    updateState((prev) => {
      const {
        teamAId,
        teamBId,
        standbyId,
        goalsA,
        goalsB,
        teamALabel,
        teamBLabel,
        teamASnapshot,
        teamBSnapshot,
      } = summary;

      const matchMeta = buildMatchMetadata({
        matchType: prev?.matchType || matchType,
        gameFormat: prev?.gameFormat || gameFormat,
        matchMode: prev?.matchMode || matchMode,
      });

      const matchNo = getNextMatchNoForMatchType({
        matchType: matchMeta.matchType,
        currentResults: prev.results || [],
      });

      const verifiedLineups =
        currentConfirmedLineupSnapshot ||
        confirmedLineupsByMatchNo[matchNo] ||
        null;

      const committedEvents = prev.currentEvents.map((e) => ({
        ...e,
        ...matchMeta,
        matchNo,
      }));

      const defensiveAwardEvents =
        matchMeta.matchType === MATCH_TYPE.FRIENDLY
          ? buildFriendlyDefensiveBlockEvents({
              matchNo,
              matchKey:
                prev?.liveMatchDraft?.id ||
                `${activeSeasonId || "season"}-${matchNo}-${Date.now()}`,
              teamAId,
              teamBId,
              events: committedEvents,
              elapsedMatchSeconds: Math.max(
                0,
                Number(matchSeconds || 0) -
                  Number(secondsLeft || 0)
              ),
              verifiedLineups,
              lineupTimeline:
                currentConfirmedLineupTimeline.length
                  ? currentConfirmedLineupTimeline
                  : Array.isArray(
                      prev?.liveMatchDraft?.lineupTimeline
                    )
                    ? prev.liveMatchDraft.lineupTimeline
                    : [],
            }).map((event) => ({ ...event, ...matchMeta }))
          : buildCleanSheetEventsForMatch({
              matchNo,
              teamAId,
              teamBId,
              goalsA,
              goalsB,
              verifiedLineups,
              formationMap: getFormationMapForGameFormat(
                matchMeta.gameFormat
              ),
            }).map((event) => ({ ...event, ...matchMeta }));

      const allCommittedEvents = [
        ...committedEvents,
        ...defensiveAwardEvents,
      ];

      const rotationResult = computeNextFromResult(prev.streaks, {
        teamAId,
        teamBId,
        standbyId,
        goalsA,
        goalsB,
      });

      const newMatchNo = Math.max(Number(prev.currentMatchNo || 1), matchNo + 1);

      const friendlyTeamsSnapshot = getActiveFriendlyTeams(prev?.fiveVFiveTeams);
      const teamASnapshotSafe =
        teamASnapshot ||
        friendlyTeamsSnapshot.find((team) => team?.id === teamAId) ||
        null;
      const teamBSnapshotSafe =
        teamBSnapshot ||
        friendlyTeamsSnapshot.find((team) => team?.id === teamBId) ||
        null;
      const resolvedTeamALabel =
        teamALabel || teamASnapshotSafe?.label || teamAId || "Team A";
      const resolvedTeamBLabel =
        teamBLabel || teamBSnapshotSafe?.label || teamBId || "Team B";

      const newResult = {
        ...matchMeta,
        kickoffAt: prev.liveMatchDraft?.startedAtISO || null,
        matchNo,
        teamAId,
        teamBId,
        standbyId,
        teamALabel: resolvedTeamALabel,
        teamBLabel: resolvedTeamBLabel,
        teamASnapshot: teamASnapshotSafe,
        teamBSnapshot: teamBSnapshotSafe,
        goalsA,
        goalsB,
        winnerId: rotationResult.winnerId,
        isDraw: rotationResult.isDraw,
        confirmedLineupSnapshot: verifiedLineups,
      };

      if (matchMeta.matchType === MATCH_TYPE.FRIENDLY) {
        const friendlyEntry = {
          id: buildFriendlyMatchArchiveId({
            gameFormat: matchMeta.gameFormat,
            matchNo,
            createdAt: new Date(),
          }),
          createdAt: new Date().toISOString(),
          matchType: MATCH_TYPE.FRIENDLY,
          gameFormat: matchMeta.gameFormat,
          matchMode: null,
          results: [newResult],
          allEvents: allCommittedEvents,
          teams: friendlyTeamsSnapshot,
          playerAppearances: buildDefaultParticipationEntries({
            teams: friendlyTeamsSnapshot,
            results: [newResult],
            members:footballMembers,
          }),
        };

        return {
          ...prev,
          currentMatchNo: 1,
          currentMatch: prev.currentMatch,
          streaks: rotationResult.updatedStreaks,
          currentEvents: [],
          allEvents: [],
          results: [],
          friendlyMatchDayHistory: [
            ...(prev.friendlyMatchDayHistory || []),
            friendlyEntry,
          ],
        };
      }

      return {
        ...prev,
        currentMatchNo: newMatchNo,
        currentMatch: {
          teamAId: rotationResult.nextTeamAId,
          teamBId: rotationResult.nextTeamBId,
          standbyId: rotationResult.nextStandbyId,
        },
        streaks: rotationResult.updatedStreaks,
        currentEvents: [],
        allEvents: [...prev.allEvents, ...allCommittedEvents],
        results: [...prev.results, newResult],
      };
    });

    setRunning(false);
    setTimeUp(false);
    setSecondsLeft(matchSeconds);
    setHasLiveMatch(false);
    setPendingMatchStartContext(null);
    setCurrentConfirmedLineupSnapshot(null);
    try {
      if (!isPracticeMode) {
        await writeCameraLiveContextToFirebase(null, activeClubId);
      }
    } catch (error) {
      console.error("[TK CAMERA] Failed to clear cameraLiveContext:", error);
    }

    setPage(PAGE_LANDING);
  };

  const handleDiscardMatchAndBack = async () => {
    try {
      const draftKey = liveMatchDraft?.id || liveMatchDraft?.startedAtISO || "";

      if (draftKey) {
        window.localStorage.setItem(
          `tk_suppressed_live_recovery_${activeClubId}`,
          draftKey
        );
      }
    } catch (_) {
      // ignore localStorage failures
    }

    setShowLiveMatchRecoveryModal(false);
    setLiveDraftRecoveryKey("");
    setRunning(false);
    setTimeUp(false);
    setSecondsLeft(matchSeconds);
    setHasLiveMatch(false);
    setPendingMatchStartContext(null);
    if (!isPracticeMode) {
      writeCameraLiveContextToFirebase(null, activeClubId).catch((error) => {
        console.error("[TK CAMERA] Failed to clear cameraLiveContext:", error);
      });
    }
    setCurrentConfirmedLineupSnapshot(null);

    if (USE_V2) {
      updateActiveSeason((prevSeason) => ({
        ...prevSeason,
        currentEvents: [],
        liveMatchDraft: null,
      }));

      if (!isPracticeMode) {
        writeCameraLiveContextToFirebase(null, activeClubId).catch((error) => {
          console.error("[TK CAMERA] Failed to clear cameraLiveContext:", error);
        });
      }
    } else {
      updateState((prev) => ({ ...prev, currentEvents: [] }));
    }

    setPage(PAGE_LANDING);
  };

  const handleDeleteSavedMatch = (matchNoToDelete, deleteContext = {}) => {
    if (!USE_V2) return;

    const requestedMatchType = normalizeMatchMode(
      deleteContext?.matchType || matchType,
      MATCH_TYPE.LEAGUE
    );
    const requestedMatchDayId = String(deleteContext?.matchDayId || "").trim();

    updateActiveSeason((prevSeason) => {
      if (requestedMatchType === MATCH_TYPE.FRIENDLY) {
        const safeFriendlyHistory = Array.isArray(prevSeason?.friendlyMatchDayHistory)
          ? prevSeason.friendlyMatchDayHistory
          : [];

        const nextFriendlyHistory = safeFriendlyHistory
          .map((day) => {
            const dayId = String(day?.id || day?.matchDayId || day?.date || "").trim();

            // Preferred path: one Friendly record represents one Friendly day/match.
            // Remove the whole archived friendly entry when the IDs match.
            if (requestedMatchDayId && dayId && dayId === requestedMatchDayId) {
              return null;
            }

            const dayResults = Array.isArray(day?.results) ? day.results : [];
            const dayEvents = Array.isArray(day?.allEvents) ? day.allEvents : [];

            const nextResults = dayResults.filter(
              (r) => Number(r?.matchNo) !== Number(matchNoToDelete)
            );
            const nextEvents = dayEvents.filter(
              (e) => Number(e?.matchNo) !== Number(matchNoToDelete)
            );

            if (nextResults.length === 0 && nextEvents.length === 0) {
              return null;
            }

            return {
              ...day,
              results: nextResults,
              allEvents: nextEvents,
            };
          })
          .filter(Boolean);

        return {
          ...prevSeason,
          friendlyMatchDayHistory: nextFriendlyHistory,
        };
      }

      const safeResults = Array.isArray(prevSeason?.results)
        ? prevSeason.results
        : [];
      const safeAllEvents = Array.isArray(prevSeason?.allEvents)
        ? prevSeason.allEvents
        : [];

      return {
        ...prevSeason,
        results: safeResults.filter(
          (r) => Number(r?.matchNo) !== Number(matchNoToDelete)
        ),
        allEvents: safeAllEvents.filter(
          (e) => Number(e?.matchNo) !== Number(matchNoToDelete)
        ),
      };
    });
  };

  const handleUpdateSavedEvent = (eventId, updatedFields) => {
    if (!USE_V2) return;

    const safeEventId = String(eventId || "").trim();
    if (!safeEventId) return;

    updateActiveSeason((prevSeason) => {
      /*
       * League events still live directly on season.allEvents.
       */
      const safeAllEvents = Array.isArray(prevSeason?.allEvents)
        ? prevSeason.allEvents
        : [];

      const leagueTargetEvent = safeAllEvents.find(
        (e) => String(e?.id || "") === safeEventId
      );

      if (leagueTargetEvent) {
        const nextAllEvents = safeAllEvents.map((e) =>
          String(e?.id || "") === safeEventId
            ? {
                ...e,
                ...updatedFields,
              }
            : e
        );

        const safeResults = Array.isArray(prevSeason?.results)
          ? prevSeason.results
          : [];

        const nextResults = safeResults.map((r) =>
          Number(r?.matchNo) === Number(leagueTargetEvent?.matchNo)
            ? buildUpdatedResultFromEvents(r, nextAllEvents)
            : r
        );

        return {
          ...prevSeason,
          allEvents: nextAllEvents,
          results: nextResults,
        };
      }

      /*
       * Completed Friendly events live inside
       * friendlyMatchDayHistory[].allEvents.
       */
      const safeFriendlyHistory = Array.isArray(
        prevSeason?.friendlyMatchDayHistory
      )
        ? prevSeason.friendlyMatchDayHistory
        : [];

      let friendlyEventFound = false;

      const nextFriendlyHistory = safeFriendlyHistory.map((day) => {
        const dayEvents = Array.isArray(day?.allEvents)
          ? day.allEvents
          : [];

        const targetEvent = dayEvents.find(
          (e) => String(e?.id || "") === safeEventId
        );

        if (!targetEvent) return day;

        friendlyEventFound = true;

        const nextEvents = dayEvents.map((e) =>
          String(e?.id || "") === safeEventId
            ? {
                ...e,
                ...updatedFields,
              }
            : e
        );

        const dayResults = Array.isArray(day?.results)
          ? day.results
          : [];

        const nextResults = dayResults.map((r) =>
          Number(r?.matchNo) === Number(targetEvent?.matchNo)
            ? buildUpdatedResultFromEvents(r, nextEvents)
            : r
        );

        return {
          ...day,
          allEvents: nextEvents,
          results: nextResults,
        };
      });

      if (!friendlyEventFound) {
        console.warn(
          "[TK STATS EDIT] Saved event not found:",
          safeEventId
        );
        return prevSeason;
      }

      return {
        ...prevSeason,
        friendlyMatchDayHistory: nextFriendlyHistory,
      };
    });
  };


  const handleRedistributeFriendlyDefensiveBlocks = ({
    matchDayId = "",
    matchNo = 0,
    matchType: requestedMatchType = "FRIENDLY",
    transfers = [],
  } = {}) => {
    if (!USE_V2) return;

    if (
      normalizeMatchMode(
        requestedMatchType,
        MATCH_TYPE.FRIENDLY
      ) !== MATCH_TYPE.FRIENDLY
    ) {
      console.warn(
        "[DB TRANSFER] Blocked non-Friendly redistribution request."
      );
      return;
    }

    const safeTransfers = (
      Array.isArray(transfers) ? transfers : []
    )
      .map((transfer) => ({
        teamId: String(transfer?.teamId || "").trim(),
        from: String(transfer?.from || "").trim(),
        to: String(transfer?.to || "").trim(),
      }))
      .filter(
        (transfer) =>
          transfer.teamId &&
          transfer.from &&
          transfer.to &&
          transfer.from !== transfer.to
      );

    if (!safeTransfers.length) return;

    const requestedDayId = String(matchDayId || "").trim();
    const requestedMatchNo = Number(matchNo || 0);

    const applyTransfersToEvents = (events = []) => {
      let nextEvents = Array.isArray(events)
        ? events.map((event) => ({ ...event }))
        : [];

      let appliedCount = 0;

      safeTransfers.forEach((transfer) => {
        const candidates = nextEvents
          .map((event, index) => ({ event, index }))
          .filter(({ event }) => {
            const holder = String(
              event?.playerName ||
                event?.scorer ||
                ""
            ).trim();

            return (
              String(event?.type || "")
                .trim()
                .toLowerCase() === "defensive_block" &&
              Number(event?.matchNo) ===
                requestedMatchNo &&
              String(event?.teamId || "") ===
                transfer.teamId &&
              holder === transfer.from
            );
          })
          .sort((a, b) => {
            const blockA = Number(
              a.event?.blockIndex ??
                a.event?.blockNumber ??
                999999
            );
            const blockB = Number(
              b.event?.blockIndex ??
                b.event?.blockNumber ??
                999999
            );

            if (blockA !== blockB) return blockA - blockB;

            return (
              Number(a.event?.timeSeconds || 0) -
              Number(b.event?.timeSeconds || 0)
            );
          });

        const candidate = candidates[0];

        if (!candidate) {
          return;
        }

        const oldEvent = nextEvents[candidate.index];

        nextEvents[candidate.index] = {
          ...oldEvent,

          /*
           * Preserve the original role, block number,
           * time interval and team. Only ownership moves.
           */
          playerName: transfer.to,
          scorer: transfer.to,

          manualDbCorrection: true,
          manualDbCorrectionLatestFrom: transfer.from,
          manualDbCorrectionLatestTo: transfer.to,
          manualDbCorrectionAt:
            new Date().toISOString(),

          manualDbTransferHistory: [
            ...(
              Array.isArray(
                oldEvent?.manualDbTransferHistory
              )
                ? oldEvent.manualDbTransferHistory
                : []
            ),
            {
              from: transfer.from,
              to: transfer.to,
              at: new Date().toISOString(),
            },
          ],
        };

        appliedCount += 1;
      });

      return {
        events: nextEvents,
        appliedCount,
      };
    };

    updateActiveSeason((prevSeason) => {
      const safeFriendlyHistory = Array.isArray(
        prevSeason?.friendlyMatchDayHistory
      )
        ? prevSeason.friendlyMatchDayHistory
        : [];

      let historyAppliedCount = 0;

      const nextFriendlyHistory =
        safeFriendlyHistory.map((day) => {
          const dayId = String(
            day?.id ||
              day?.matchDayId ||
              day?.date ||
              ""
          ).trim();

          if (
            requestedDayId &&
            dayId &&
            dayId !== requestedDayId
          ) {
            return day;
          }

          const result = applyTransfersToEvents(
            day?.allEvents
          );

          if (!result.appliedCount) return day;

          historyAppliedCount += result.appliedCount;

          return {
            ...day,
            allEvents: result.events,
            updatedAt: new Date().toISOString(),
          };
        });

      /*
       * Archived Friendly history is the preferred target.
       * If no archived event matched, fall back to the active
       * allEvents collection for the current Friendly week.
       */
      if (historyAppliedCount > 0) {
        if (
          historyAppliedCount !== safeTransfers.length
        ) {
          console.warn(
            "[DB TRANSFER] Not every requested archived transfer could be applied.",
            {
              requested: safeTransfers.length,
              applied: historyAppliedCount,
              matchDayId: requestedDayId,
              matchNo: requestedMatchNo,
            }
          );
        }

        return {
          ...prevSeason,
          friendlyMatchDayHistory:
            nextFriendlyHistory,
        };
      }

      const currentResult = applyTransfersToEvents(
        prevSeason?.allEvents
      );

      if (
        currentResult.appliedCount !==
        safeTransfers.length
      ) {
        console.warn(
          "[DB TRANSFER] Not every requested current transfer could be applied.",
          {
            requested: safeTransfers.length,
            applied: currentResult.appliedCount,
            matchDayId: requestedDayId,
            matchNo: requestedMatchNo,
          }
        );
      }

      return {
        ...prevSeason,
        allEvents: currentResult.events,
      };
    });
  };

  const handleDeleteSavedEvent = (eventId) => {
    if (!USE_V2) return;

    const safeEventId = String(eventId || "").trim();
    if (!safeEventId) return;

    updateActiveSeason((prevSeason) => {
      /*
       * League event deletion.
       */
      const safeAllEvents = Array.isArray(prevSeason?.allEvents)
        ? prevSeason.allEvents
        : [];

      const leagueTargetEvent = safeAllEvents.find(
        (e) => String(e?.id || "") === safeEventId
      );

      if (leagueTargetEvent) {
        const nextAllEvents = safeAllEvents.filter(
          (e) => String(e?.id || "") !== safeEventId
        );

        const safeResults = Array.isArray(prevSeason?.results)
          ? prevSeason.results
          : [];

        const nextResults = safeResults.map((r) =>
          Number(r?.matchNo) === Number(leagueTargetEvent?.matchNo)
            ? buildUpdatedResultFromEvents(r, nextAllEvents)
            : r
        );

        return {
          ...prevSeason,
          allEvents: nextAllEvents,
          results: nextResults,
        };
      }

      /*
       * Completed Friendly event deletion.
       */
      const safeFriendlyHistory = Array.isArray(
        prevSeason?.friendlyMatchDayHistory
      )
        ? prevSeason.friendlyMatchDayHistory
        : [];

      let friendlyEventFound = false;

      const nextFriendlyHistory = safeFriendlyHistory.map((day) => {
        const dayEvents = Array.isArray(day?.allEvents)
          ? day.allEvents
          : [];

        const targetEvent = dayEvents.find(
          (e) => String(e?.id || "") === safeEventId
        );

        if (!targetEvent) return day;

        friendlyEventFound = true;

        const nextEvents = dayEvents.filter(
          (e) => String(e?.id || "") !== safeEventId
        );

        const dayResults = Array.isArray(day?.results)
          ? day.results
          : [];

        const nextResults = dayResults.map((r) =>
          Number(r?.matchNo) === Number(targetEvent?.matchNo)
            ? buildUpdatedResultFromEvents(r, nextEvents)
            : r
        );

        return {
          ...day,
          allEvents: nextEvents,
          results: nextResults,
        };
      });

      if (!friendlyEventFound) {
        console.warn(
          "[TK STATS DELETE] Saved event not found:",
          safeEventId
        );
        return prevSeason;
      }

      return {
        ...prevSeason,
        friendlyMatchDayHistory: nextFriendlyHistory,
      };
    });
  };

  const handleAddSavedEvent = (matchNo, eventData) => {
    if (!USE_V2) return;

    updateActiveSeason((prevSeason) => {
      const safeAllEvents = Array.isArray(prevSeason?.allEvents)
        ? prevSeason.allEvents
        : [];
      const safeResults = Array.isArray(prevSeason?.results)
        ? prevSeason.results
        : [];
      const targetResult = safeResults.find(
        (r) => Number(r?.matchNo) === Number(matchNo)
      );
      const matchMeta = buildMatchMetadata({
        matchType: targetResult?.matchType || prevSeason?.matchType || matchType,
        gameFormat: targetResult?.gameFormat || prevSeason?.gameFormat || gameFormat,
        matchMode: targetResult?.matchMode || prevSeason?.matchMode || matchMode,
      });

      const newEvent = {
        ...matchMeta,
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        matchNo: Number(matchNo),
        timeSeconds: Number(eventData?.timeSeconds ?? 0),
        scorer: eventData?.scorer ?? "",
        assist: eventData?.assist ?? null,
        type: eventData?.type ?? "goal",
        teamId: eventData?.teamId ?? null,
      };

      const nextAllEvents = [...safeAllEvents, newEvent];

      const nextResults = safeResults.map((r) =>
        Number(r?.matchNo) === Number(matchNo)
          ? { ...buildUpdatedResultFromEvents(r, nextAllEvents), ...matchMeta }
          : r
      );

      return {
        ...prevSeason,
        allEvents: nextAllEvents,
        results: nextResults,
      };
    });
  };

  const handleDeleteCurrentEmptySeason = () => {
    if (!USE_V2) return;

    updateState((prev) => {
      const safePrev = ensureV2StateShape(prev);
      const { activeSeason } = getActiveSeasonFromV2State(safePrev);

      if (!activeSeason) return safePrev;

      const safeCurrentEvents = Array.isArray(activeSeason?.currentEvents)
        ? activeSeason.currentEvents
        : [];
      const safeResults = Array.isArray(activeSeason?.results)
        ? activeSeason.results
        : [];
      const safeAllEvents = Array.isArray(activeSeason?.allEvents)
        ? activeSeason.allEvents
        : [];
      const safeHistory = Array.isArray(activeSeason?.matchDayHistory)
        ? activeSeason.matchDayHistory
        : [];

      const isEmptySeason =
        safeCurrentEvents.length === 0 &&
        safeResults.length === 0 &&
        safeAllEvents.length === 0 &&
        safeHistory.length === 0;

      if (!isEmptySeason) {
        window.alert(
          "Only an empty test season can be deleted. This active season already has data."
        );
        return safePrev;
      }

      if ((safePrev.seasons || []).length <= 1) {
        window.alert("You cannot delete the only remaining season.");
        return safePrev;
      }

      const remainingSeasons = safePrev.seasons.filter(
        (s) => s?.seasonId !== safePrev.activeSeasonId
      );

      if (!remainingSeasons.length) {
        window.alert("No other season is available to switch back to.");
        return safePrev;
      }

      const sorted = [...remainingSeasons].sort(
        (a, b) => Number(a?.seasonNo || 0) - Number(b?.seasonNo || 0)
      );
      const fallbackSeason = sorted[sorted.length - 1];

      return {
        ...safePrev,
        activeSeasonId: fallbackSeason?.seasonId || safePrev.activeSeasonId,
        seasons: remainingSeasons,
        updatedAt: new Date().toISOString(),
      };
    });
  };

  const handleUpdateTeams = (updatedTeams) => {
    if (!canManageSquads) {
      window.alert("Only admin can update squads.");
      return;
    }

    const safeUpdatedTeams = Array.isArray(updatedTeams) ? updatedTeams : [];

    if (isPracticeMode) {
      setPracticeSavedLeagueTeams(safeUpdatedTeams);
    }

    console.log("[APP TEAMS SAVE DEBUG]", {
      isPracticeMode,
      count: safeUpdatedTeams.length,
      teams: safeUpdatedTeams.map((team) => ({
        id: team?.id,
        label: team?.label,
        playersCount: Array.isArray(team?.players) ? team.players.length : 0,
        players: Array.isArray(team?.players) ? team.players : [],
      })),
    });
    const nextTeamIds = safeUpdatedTeams.map((team) => team?.id).filter(Boolean);
    const nextActiveTeamIds = Array.from(
      new Set(normalizedActiveTeamIds.filter((teamId) => nextTeamIds.includes(teamId)))
    ).slice(0, 2);

    const resolvedActiveTeamIds =
      nextActiveTeamIds.length >= 2 ? nextActiveTeamIds : nextTeamIds.slice(0, 2);

    if (USE_V2) {
      updateActiveSeason((prevSeason) => ({
        ...prevSeason,
        teams: safeUpdatedTeams,
        activeTeamIds: resolvedActiveTeamIds,
      }));
      return;
    }

    updateState((prev) => ({
      ...prev,
      teams: safeUpdatedTeams,
      activeTeamIds: resolvedActiveTeamIds,
    }));
  };

  const handleUpdateActiveTeamIds = (nextActiveTeamIds) => {
    const teamIds = (teams || []).map((team) => team?.id).filter(Boolean);
    const safeNext = Array.from(
      new Set(
        (Array.isArray(nextActiveTeamIds) ? nextActiveTeamIds : []).filter((teamId) =>
          teamIds.includes(teamId)
        )
      )
    ).slice(0, 2);

    const resolved = safeNext.length >= 2 ? safeNext : teamIds.slice(0, 2);

    if (USE_V2) {
      updateActiveSeason((prevSeason) => ({
        ...prevSeason,
        activeTeamIds: resolved,
      }));
      return;
    }

    updateState((prev) => ({
      ...prev,
      activeTeamIds: resolved,
    }));
  };

  const handleUpdateFiveVFiveTeams = (updatedTeams) => {
    if (!canManageSquads) {
      window.alert("Only admin can update 5 v 5 squads.");
      return;
    }

    console.log("[APP SAVE DEBUG] received fiveVFiveTeams", updatedTeams);

    const safeTeams = isPracticeMode
      ? (Array.isArray(updatedTeams) ? updatedTeams : [])
      : ensureFiveVFiveTeamsShape(updatedTeams);

    if (isPracticeMode) {
      setPracticeSavedFiveVFiveTeams(safeTeams);
    }

    console.log("[APP SAVE DEBUG] safe fiveVFiveTeams", safeTeams);

    if (USE_V2) {
      updateActiveSeason((prevSeason) => ({
        ...prevSeason,
        fiveVFiveTeams: safeTeams,
      }));
      return;
    }

    updateState((prev) => ({
      ...prev,
      fiveVFiveTeams: safeTeams,
    }));
  };

  const openBackupModal = () => {
    if (!canStartMatch) {
      window.alert("Only admin or captains can end the match day.");
      return;
    }

    if(hasLiveMatch){window.alert("Finish the current match before ending the match day.");return;}

    const participationTeams =
      matchType === MATCH_TYPE.FRIENDLY
        ? getActiveFriendlyTeams(fiveVFiveTeams)
        : teams;

    const defaults = results.length ? buildDefaultParticipationEntries({
      teams: participationTeams,
      results,
      members:footballMembers,
    }) : (friendlyMatchDayHistory||[]).filter(d=>(d.results||[]).some(r=>clubResultDay(r)===openClubDayId)).flatMap(d=>d.playerAppearances||[]);

    setPendingParticipationEntries(defaults);
    setBackupCode("");
    setBackupError("");
    setShowBackupModal(true);
  };

  const closeBackupModal = () => {
    setShowBackupModal(false);
    setShowSaveConfirmModal(false);
    setBackupCode("");
    setBackupError("");
    setShowClearOnlyConfirmModal(false);
    setClearOnlyConfirmCode("");
    setClearOnlyConfirmError("");
    setPendingParticipationEntries([]);
  };

  const requireAdminCode = () => {
    if (!isAdmin || backupCode.trim().toUpperCase() !== "ADMIN") {
      setBackupError("Type ADMIN to confirm.");
      return false;
    }
    return true;
  };

  const handleParticipationChange = (entryKey, rawValue) => {
    const numeric = Number(rawValue);

    setPendingParticipationEntries((prev) =>
      prev.map((entry) => {
        if (entry.key !== entryKey) return entry;

        const capped = Math.max(
          0,
          Math.min(
            Number(entry.teamMatches || 0),
            Number.isFinite(numeric) ? numeric : 0
          )
        );

        return {
          ...entry,
          matchesPlayed: capped,
        };
      })
    );
  };

  const handleParticipationStep = (entryKey, delta) => {
    setPendingParticipationEntries((prev) =>
      prev.map((entry) => {
        if (entry.key !== entryKey) return entry;
        const nextValue = Number(entry.matchesPlayed || 0) + Number(delta || 0);
        const capped = Math.max(
          0,
          Math.min(Number(entry.teamMatches || 0), nextValue)
        );
        return {
          ...entry,
          matchesPlayed: capped,
        };
      })
    );
  };

  const handleClearOnly = () => {
    setClearOnlyConfirmCode("");
    setClearOnlyConfirmError("");
    setShowClearOnlyConfirmModal(true);
  };

  const closeClearOnlyConfirmModal = () => {
    setShowClearOnlyConfirmModal(false);
    setClearOnlyConfirmCode("");
    setClearOnlyConfirmError("");
  };

  const handleConfirmClearOnly = () => {
    if (!isAdmin || clearOnlyConfirmCode.trim().toUpperCase() !== "DELETE") {
      setClearOnlyConfirmError("Type DELETE to confirm. Nothing has been cleared.");
      return;
    }

    if (USE_V2) {
      updateActiveSeason((prevSeason) => ({
        ...prevSeason,
        matchType: MATCH_TYPE.FRIENDLY,
        gameFormat: GAME_FORMAT.FIVE_V_FIVE,
        activeTeamIds: (prevSeason.teams || []).map((team) => team?.id).filter(Boolean).slice(0, 2),
        fiveVFiveTeams: ensureFiveVFiveTeamsShape(prevSeason?.fiveVFiveTeams),
        currentMatchNo: 1,
        currentMatch: {
          teamAId: prevSeason.teams?.[0]?.id ?? null,
          teamBId: prevSeason.teams?.[1]?.id ?? null,
          standbyId: prevSeason.teams?.[2]?.id ?? null,
        },
        streaks: prevSeason.streaks
          ? Object.fromEntries(
              Object.keys(prevSeason.streaks).map((tid) => [tid, 0])
            )
          : {},
        currentEvents: [],
        liveMatchDraft: null,
        allEvents: [],
        results: [],
        matchDayHistory: prevSeason.matchDayHistory || [],
        friendlyMatchDayHistory: prevSeason.friendlyMatchDayHistory || [],
        matchMode: "round_robin",
        scheduledTarget: null,
        scheduledFixtures: [],
      }));

      setCurrentMatchDayHighlights([]);
      setHighlightVotesByUser({});
      setHighlightArchiveSelection(null);
      closeBackupModal();
      return;
    }

    updateState((prev) => ({
      ...prev,
      matchType: MATCH_TYPE.FRIENDLY,
        gameFormat: GAME_FORMAT.FIVE_V_FIVE,
      activeTeamIds: (prev.teams || []).map((team) => team?.id).filter(Boolean).slice(0, 2),
      fiveVFiveTeams: ensureFiveVFiveTeamsShape(prev?.fiveVFiveTeams),
      currentMatchNo: 1,
      currentMatch: {
        teamAId: prev.teams?.[0]?.id ?? null,
        teamBId: prev.teams?.[1]?.id ?? null,
        standbyId: prev.teams?.[2]?.id ?? null,
      },
      streaks: prev.streaks
        ? Object.fromEntries(Object.keys(prev.streaks).map((tid) => [tid, 0]))
        : {},
      currentEvents: [],
      allEvents: [],
      results: [],
      matchDayHistory: prev.matchDayHistory || [],
      friendlyMatchDayHistory: prev.friendlyMatchDayHistory || [],
      matchMode: "round_robin",
      scheduledTarget: null,
      scheduledFixtures: [],
    }));

    setCurrentMatchDayHighlights([]);
    setHighlightVotesByUser({});
    setHighlightArchiveSelection(null);
    closeBackupModal();
  };

  const handleRequestSaveAndClearMatchDay = () => {
    setSaveConfirmCode("");
    setSaveConfirmError("");
    setShowSaveConfirmModal(true);
  };

  const closeSaveConfirmModal = () => {
    setShowSaveConfirmModal(false);
    setSaveConfirmCode("");
    setSaveConfirmError("");
  };

  const handleSaveAndClearMatchDay = async () => {
    if (!canStartMatch || saveConfirmCode.trim().toUpperCase() !== "ADMIN") {
      setSaveConfirmError("Type ADMIN to confirm. Nothing has been saved or cleared.");
      return;
    }

    const now = new Date();
    const id = openClubDayId||sastDay(now.getTime());
    const recapRows=openClubDayRows;

    try {
      const highlightsArchivePayload = buildHighlightsArchivePayload();
      console.log("[TK HIGHLIGHTS] archive winners on End Match Day:", highlightsArchivePayload);

      if (
        !isPracticeMode &&
        currentVideoHighlightsMatchId &&
        highlightArchiveSelection
      ) {
        const selectedHighlights = [
          ...(Array.isArray(highlightArchiveSelection?.topGoals)
            ? highlightArchiveSelection.topGoals
            : []),
          ...(highlightArchiveSelection?.bestSkill
            ? [highlightArchiveSelection.bestSkill]
            : []),
          ...(highlightArchiveSelection?.bestSave
            ? [highlightArchiveSelection.bestSave]
            : []),
        ].filter(Boolean);

        if (selectedHighlights.length > 0) {
          await VideoHighlightsRepository.archiveWinningHighlightsToFirebase({
            matchId: currentVideoHighlightsMatchId,
            highlights: selectedHighlights,
          });
        }
      }
      if (USE_V2) {
        const activeSeasonId = safeV2ForStats?.activeSeasonId || "";
        const safeParticipationEntries = Array.isArray(pendingParticipationEntries)
          ? pendingParticipationEntries
          : [];

        if (activeSeasonId) {
          await saveParticipationForMatchDay({
            seasonId: activeSeasonId,
            seasonNo: activeSeasonNo,
            matchDayId: id,
            createdAtISO: now.toISOString(),
            playerAppearances: safeParticipationEntries,
            dataScope: footballDataScope,
          });
        }

        updateActiveSeason((prevSeason) => {
          const savedMatchMeta = buildMatchMetadata({
            matchType: prevSeason?.matchType || matchType,
            gameFormat: prevSeason?.gameFormat || gameFormat,
            matchMode: prevSeason?.matchMode || matchMode,
          });

          const currentResultsWithMeta = attachMatchMetadataToRecords(
            prevSeason.results || [],
            savedMatchMeta
          );
          const currentEventsWithMeta = attachMatchMetadataToRecords(
            prevSeason.allEvents || [],
            savedMatchMeta
          );

          const splitResults = splitRecordsByMatchType(currentResultsWithMeta);
          const splitEvents = splitRecordsByMatchType(currentEventsWithMeta);

          const leagueEntry =
            splitResults.league.length > 0 || splitEvents.league.length > 0
              ? {
                  id,
                  createdAt: now.toISOString(),
                  ...savedMatchMeta,
                  matchType: MATCH_TYPE.LEAGUE,
                  results: splitResults.league,
                  allEvents: splitEvents.league,
                  teams: prevSeason.teams || [],
                  playerAppearances: safeParticipationEntries,
                }
              : null;

          const friendlyEntry =
            splitResults.friendly.length > 0 || splitEvents.friendly.length > 0
              ? {
                  id,
                  createdAt: now.toISOString(),
                  matchType: MATCH_TYPE.FRIENDLY,
                  gameFormat: savedMatchMeta.gameFormat,
                  matchMode: null,
                  results: splitResults.friendly,
                  allEvents: splitEvents.friendly,
                  teams: getActiveFriendlyTeams(prevSeason?.fiveVFiveTeams),
                  playerAppearances: safeParticipationEntries,
                }
              : null;

          const newLeagueHistory = leagueEntry
            ? [...(prevSeason.matchDayHistory || []), leagueEntry]
            : prevSeason.matchDayHistory || [];

          const newFriendlyHistory = friendlyEntry
            ? [...(prevSeason.friendlyMatchDayHistory || []), friendlyEntry]
            : prevSeason.friendlyMatchDayHistory || [];

          return {
            ...prevSeason,
            matchDayHistory: newLeagueHistory,
            friendlyMatchDayHistory: newFriendlyHistory.map(d=>!d.closedAt&&(d.results||[]).some(r=>clubResultDay(r)===id)?{...d,closedAt:now.toISOString()}:d),
            matchType: MATCH_TYPE.FRIENDLY,
            gameFormat: resolveGameFormat(prevSeason.gameFormat, prevSeason.cameraGameFormat),
            activeTeamIds: (prevSeason.teams || []).map((team) => team?.id).filter(Boolean).slice(0, 2),
            fiveVFiveTeams: ensureFiveVFiveTeamsShape(prevSeason?.fiveVFiveTeams),
            currentMatchNo: 1,
            currentMatch: {
              teamAId: prevSeason.teams?.[0]?.id ?? null,
              teamBId: prevSeason.teams?.[1]?.id ?? null,
              standbyId: prevSeason.teams?.[2]?.id ?? null,
            },
            streaks: prevSeason.streaks
              ? Object.fromEntries(
                  Object.keys(prevSeason.streaks).map((tid) => [tid, 0])
                )
              : {},
            currentEvents: [],
            liveMatchDraft: null,
            allEvents: [],
            results: [],
            matchMode: "round_robin",
            scheduledTarget: null,
            scheduledFixtures: [],
          };
        });

        setCurrentMatchDayHighlights([]);
        setHighlightVotesByUser({});
        setHighlightArchiveSelection(null);
        closeBackupModal();
        setClubDayRecap({day:id,rows:recapRows,automatic:false});
        return;
      }

      updateState((prev) => {
        const savedMatchMeta = buildMatchMetadata({
          matchType: prev?.matchType || matchType,
          gameFormat: prev?.gameFormat || gameFormat,
          matchMode: prev?.matchMode || matchMode,
        });

        const currentResultsWithMeta = attachMatchMetadataToRecords(
          prev.results || [],
          savedMatchMeta
        );
        const currentEventsWithMeta = attachMatchMetadataToRecords(
          prev.allEvents || [],
          savedMatchMeta
        );

        const splitResults = splitRecordsByMatchType(currentResultsWithMeta);
        const splitEvents = splitRecordsByMatchType(currentEventsWithMeta);

        const leagueEntry =
          splitResults.league.length > 0 || splitEvents.league.length > 0
            ? {
                id,
                createdAt: now.toISOString(),
                ...savedMatchMeta,
                matchType: MATCH_TYPE.LEAGUE,
                results: splitResults.league,
                allEvents: splitEvents.league,
                teams: prev.teams || [],
                playerAppearances: pendingParticipationEntries || [],
              }
            : null;

        const friendlyEntry =
          splitResults.friendly.length > 0 || splitEvents.friendly.length > 0
            ? {
                id,
                createdAt: now.toISOString(),
                matchType: MATCH_TYPE.FRIENDLY,
                gameFormat: savedMatchMeta.gameFormat,
                matchMode: null,
                results: splitResults.friendly,
                allEvents: splitEvents.friendly,
                teams: getActiveFriendlyTeams(prev?.fiveVFiveTeams),
                playerAppearances: pendingParticipationEntries || [],
              }
            : null;

        const newLeagueHistory = leagueEntry
          ? [...(prev.matchDayHistory || []), leagueEntry]
          : prev.matchDayHistory || [];

        const newFriendlyHistory = friendlyEntry
          ? [...(prev.friendlyMatchDayHistory || []), friendlyEntry]
          : prev.friendlyMatchDayHistory || [];

        return {
          ...prev,
          matchDayHistory: newLeagueHistory,
          friendlyMatchDayHistory: newFriendlyHistory.map(d=>!d.closedAt&&(d.results||[]).some(r=>clubResultDay(r)===id)?{...d,closedAt:now.toISOString()}:d),
          matchType: MATCH_TYPE.FRIENDLY,
          gameFormat: resolveGameFormat(prev.gameFormat, prev.cameraGameFormat),
          activeTeamIds: (prev.teams || []).map((team) => team?.id).filter(Boolean).slice(0, 2),
          fiveVFiveTeams: ensureFiveVFiveTeamsShape(prev?.fiveVFiveTeams),
          currentMatchNo: 1,
          currentMatch: {
            teamAId: prev.teams?.[0]?.id ?? null,
            teamBId: prev.teams?.[1]?.id ?? null,
            standbyId: prev.teams?.[2]?.id ?? null,
          },
          streaks: prev.streaks
            ? Object.fromEntries(
                Object.keys(prev.streaks).map((tid) => [tid, 0])
              )
            : {},
          currentEvents: [],
          allEvents: [],
          results: [],
          matchMode: "round_robin",
          scheduledTarget: null,
          scheduledFixtures: [],
        };
      });

      setCurrentMatchDayHighlights([]);
      setHighlightVotesByUser({});
      setHighlightArchiveSelection(null);
      closeBackupModal();
      setClubDayRecap({day:id,rows:recapRows,automatic:false});
    } catch (err) {
      console.error("[TK] Failed to save participation records:", err);
      setSaveConfirmError(
        "Failed to save participation records. Nothing was cleared."
      );
    }
  };

  const openEndSeasonModal = () => {
    if (!isAdmin) {
      window.alert("Only admin can end the season.");
      return;
    }

    setEndSeasonCode("");
    setEndSeasonError("");
    setShowEndSeasonModal(true);
  };

  const closeEndSeasonModal = () => {
    setShowEndSeasonModal(false);
    setEndSeasonCode("");
    setEndSeasonError("");
  };

  const closeSeasonCompleteModal = () => {
    setShowSeasonCompleteModal(false);
    setSeasonCompleteDismissedKey(seasonCompletionKey);
  };

  const handleOpenEndSeasonFromCongrats = () => {
    setShowSeasonCompleteModal(false);
    handleRequestEndSeason();
  };

  const handleRequestEndSeason = () => {
    if (!USE_V2) return;
    if (!isAdmin) {
      window.alert("Only admin can end the season.");
      return;
    }

    const hasUnendedMatchDay =
      (Array.isArray(results) && results.length > 0) ||
      (Array.isArray(allEvents) && allEvents.length > 0) ||
      (Array.isArray(currentEvents) && currentEvents.length > 0) ||
      hasLiveMatch ||
      running;

    if (hasUnendedMatchDay) {
      window.alert(
        "⚠️ You still have an active match day that has not been ended.\n\n" +
          "Please click “🏁 End Match Day” first (Save to server & clear), then come back to “🏆 End Season”."
      );
      return;
    }

    openEndSeasonModal();
  };

  const requireAdminCodeEndSeason = () => {
    if (!isAdmin || endSeasonCode.trim().toUpperCase() !== "ADMIN") {
      setEndSeasonError("Type ADMIN to confirm.");
      return false;
    }
    return true;
  };

  const handleEndSeasonAndCreateNew = async () => {
    if (!USE_V2 || endingProfileSeason.current) return;
    if (!requireAdminCodeEndSeason()) return;
    const endingSeasonId = safeV2ForStats?.activeSeasonId;
    let profileSeasonAwards = [];
    endingProfileSeason.current = true;
    setFinalizingProfileAwards(true);
    try {
      if (!isPracticeMode) profileSeasonAwards = await finalizePlayerProfileVideoAwards({clubId: activeClubId, seasonId: endingSeasonId, members});
    } catch (error) {
      endingProfileSeason.current = false;
      setFinalizingProfileAwards(false);
      setEndSeasonError(error.message || "Video awards could not be preserved. The season has not been ended.");
      return;
    }

    updateState((prev) => {
      const safePrev = ensureV2StateShape(prev);
      if (safePrev.activeSeasonId !== endingSeasonId) return safePrev;

      setRunning(false);
      setTimeUp(false);
      setSecondsLeft(matchSeconds);
      setHasLiveMatch(false);
      setPendingMatchStartContext(null);
      setCurrentConfirmedLineupSnapshot(null);

      const { seasonId, seasonNo } = nextSeasonIdFromExisting(safePrev.seasons);
      const { activeSeason } = getActiveSeasonFromV2State(safePrev);
      const baseTeams = activeSeason?.teams || [];
      const renderedPlayerCardSnapshot = readRenderedPlayerCardSnapshotFromLocalStorage(
        activeSeason?.seasonId,
        activeClubId
      );
      const finalPlayerCardSnapshot = buildFinalPlayerCardSnapshot({
        season: activeSeason,
        peerRatingsByPlayer,
        renderedPlayerCardSnapshot,
      });

      const archivedActiveSeason = {
        ...activeSeason,
        profileSeasonAwards,
        profileAwardsFinalizedAt: new Date().toISOString(),
        finalPlayerCardSnapshot,
        finalPlayerCardSnapshotCreatedAt:
          finalPlayerCardSnapshot?.createdAt || new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      const defaultLeagueNames = ["Team A", "Team B", "Team C"];
      const defaultLeagueColours = ["Blue", "White", "Black"];

      const newSeasonTeams = (baseTeams && baseTeams.length ? baseTeams : [
        {},
        {},
        {},
      ]).slice(0, 3).map((team, index) => ({
        ...team,
        id: `${seasonId}-team-${index + 1}`,
        label: defaultLeagueNames[index] || `Team ${index + 1}`,
        abbrev: ["TMA", "TMB", "TMC"][index] || `TM${index + 1}`,
        teamColorName: defaultLeagueColours[index] || "Blue",
        teamColorHex: "",
        players: [],
        captainId: null,
        captain: "",
      }));

      const newSeasonTeamIds = newSeasonTeams
        .map((team) => team?.id)
        .filter(Boolean);

      const newSeason = {
        seasonId,
        seasonNo,
        matchType: MATCH_TYPE.FRIENDLY,
        gameFormat: GAME_FORMAT.FIVE_V_FIVE,
        activeTeamIds: newSeasonTeamIds.slice(0, 2),
        teams: newSeasonTeams,
        fiveVFiveTeams: buildDefaultFiveVFiveTeams(),
        currentMatchNo: 1,
        currentMatch: {
          teamAId: newSeasonTeamIds?.[0] ?? null,
          teamBId: newSeasonTeamIds?.[1] ?? null,
          standbyId: newSeasonTeamIds?.[2] ?? null,
        },
        streaks: Object.fromEntries(newSeasonTeamIds.map((tid) => [tid, 0])),
        currentEvents: [],
        allEvents: [],
        results: [],
        matchDayHistory: [],
        friendlyMatchDayHistory: [],
        matchMode: "round_robin",
        scheduledTarget: null,
        scheduledFixtures: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      return {
        ...safePrev,
        activeSeasonId: seasonId,
        seasons: [
          ...safePrev.seasons.map((season) =>
            season?.seasonId === safePrev.activeSeasonId
              ? archivedActiveSeason
              : season
          ),
          newSeason,
        ],
        updatedAt: new Date().toISOString(),
      };
    });

    endingProfileSeason.current = false;
    setFinalizingProfileAwards(false);
    closeEndSeasonModal();
    setShowSeasonCompleteModal(false);
    setSeasonCompleteDismissedKey(null);
  };

  const handleProceedToPayment = (payload) => {
    if (isCompanyClub && !isPracticeMode) {setPage(PAGE_MATCH_SIGNUP);return;}
    const safePayload = payload || {};
    console.log("[TK PAYMENTS] proceed to payment payload:", safePayload);
    setPaymentContext(safePayload);
    setPage(PAGE_PAYMENT);
  };

  const handleBackFromPayment = () => setPage(PAGE_MATCH_SIGNUP);



  const buildHighlightsArchivePayload = () => {
    const selection = highlightArchiveSelection || {};
    const topGoals = Array.isArray(selection.topGoals) ? selection.topGoals : [];
    const bestSkill = selection.bestSkill || null;
    const bestSave = selection.bestSave || null;

    const goalsByScorer = topGoals.reduce((acc, item) => {
      const scorerName = toTitleCaseLoose(
        item?.goalScorerName || item?.scorer || item?.playerName || "Unknown"
      );
      if (!acc[scorerName]) acc[scorerName] = [];
      acc[scorerName].push(item);
      return acc;
    }, {});

    return {
      matchDayId: new Date().toISOString().slice(0, 10),
      matchNo: activeMatchNo || 1,
      seasonId: matchType === MATCH_TYPE.FRIENDLY ? null : activeSeasonId || null,
      matchType,
      gameFormat: normalizeGameFormat(gameFormat || GAME_FORMAT.FIVE_V_FIVE),
      topGoals,
      bestSkill,
      bestSave,
      goalsByScorer,
    };
  };

  const handleOpenHighlightsCamera = async () => {
    if (cameraLaunchPending) return;

    if (isPracticeMode) {
      setPage(PAGE_VIEW_HIGHLIGHTS);
      return;
    }

    if (typeof window === "undefined") return;

    const isAndroid =
      /Android/i.test(window.navigator.userAgent || "");

    if (!isAndroid) {
      window.alert(
        "Highlights Camera currently opens from Android devices with the 5 Asides Near Me Camera app installed."
      );
      return;
    }

    /*
     * Camera must attach to the EXACT fixture currently displayed on
     * LiveMatchPage. During a live/referee session,
     * pendingMatchStartContext is authoritative and may be ahead of
     * effectiveLiveMatch.
     */
    const cameraMatch =
      pendingMatchStartContext?.currentMatch ||
      effectiveLiveMatch;

    const cameraMatchNo =
      pendingMatchStartContext?.matchNo ||
      activeMatchNo;

    const cameraMatchType =
      pendingMatchStartContext?.matchType ||
      matchType;

    const cameraGameFormat =
      pendingMatchStartContext?.gameFormat ||
      gameFormat;

    const cameraTeams =
      Array.isArray(pendingMatchStartContext?.teams) &&
      pendingMatchStartContext.teams.length
        ? pendingMatchStartContext.teams
        : cameraMatchType === MATCH_TYPE.FRIENDLY
        ? getActiveFriendlyTeams(fiveVFiveTeams)
        : teams;

    const launchTeams = resolveCameraLaunchTeams({
      teams: cameraTeams,
      currentMatch: cameraMatch,
      currentConfirmedLineupSnapshot,
      confirmedLineupsByMatchNo,
      currentMatchNo: cameraMatchNo,
    });

    /*
     * Reuse FANM's already-preloaded canonical player photos.
     * The Android camera receives display metadata only; it does not
     * receive broad access to the player-photo collection.
     */
    const resolveCameraPlayerPhoto = (player) => {
      const rawName = String(
        player?.name ||
        player?.displayName ||
        player?.fullName ||
        ""
      ).trim();

      if (!rawName) return null;

      const pretty = toTitleCaseLoose(rawName);
      const slug = slugFromLooseName(rawName);
      const first = pretty.split(/\s+/)[0] || "";

      const candidates = [
        rawName,
        pretty,
        safeLower(rawName),
        safeLower(pretty),
        slug,
        first,
        safeLower(first),
      ]
        .map((value) => String(value || "").trim())
        .filter(Boolean);

      for (const key of candidates) {
        const photo =
          preloadedPlayerPhotosByName?.[key] ||
          playerPhotosByName?.[key];

        if (photo) return photo;
      }

      return (
        player?.photoUrl ||
        player?.photoURL ||
        player?.photo ||
        player?.avatarUrl ||
        null
      );
    };

    const cameraPlayerWithGuest = player => {
      const guest=visitingPlayers.find(g=>g.paid&&(g.playerId===player.id||safeLower(g.fullName)===safeLower(player.name)||slugFromLooseName(g.fullName)===player.id));
      return guest?{...player,id:guest.playerId,name:guest.fullName,photoUrl:guest.photoUrl||resolveCameraPlayerPhoto(player)}:{...player,photoUrl:resolveCameraPlayerPhoto(player)};
    };
    const cameraLaunchTeams = {
      ...launchTeams,
      teamAPlayers: (launchTeams.teamAPlayers || []).map(cameraPlayerWithGuest),
      teamBPlayers: (launchTeams.teamBPlayers || []).map(cameraPlayerWithGuest),
    };

    /*
     * Do not reuse currentVideoHighlightsMatchId here because that memo
     * may still describe the pre-live fixture. Build the camera ID from
     * the same authoritative fixture being refereed right now.
     */
    const recordingMatchId =
      ((hasLiveMatch || liveMatchDraft?.awaitingKitVerification) && liveMatchDraft?.videoHighlightsMatchId) ||
      buildVideoHighlightsMatchId({
        activeSeasonId,
        gameFormat: cameraGameFormat,
        currentMatchNo: cameraMatchNo,
        matchType: cameraMatchType,
        currentMatch: cameraMatch,
        kickoffAt: pendingMatchStartContext?.createdAt,
      });

    const organisingClubId =
      activeClubId || DEFAULT_CLUB_ID;

    if (
      !recordingMatchId ||
      !launchTeams.teamAId ||
      !launchTeams.teamBId
    ) {
      window.alert(
        "The camera cannot be attached because this fixture is incomplete."
      );
      return;
    }

    /*
     * Future-ready fixture contract.
     *
     * Today both teams belong to organisingClubId.
     * Later Club Challenges / Club League can give Team A and
     * Team B different clubIds without redesigning the camera.
     */
    const fixtureContext = {
      fixtureId: recordingMatchId,
      organisingClubId,
      competitionType: "within_club",

      matchType:
        cameraMatchType || MATCH_TYPE.FRIENDLY,

      gameFormat:
        normalizeGameFormat(
          cameraGameFormat || GAME_FORMAT.FIVE_V_FIVE
        ),

      matchNo: Number(cameraMatchNo || 1),

      seasonId:
        cameraMatchType === MATCH_TYPE.FRIENDLY
          ? null
          : activeSeasonId || null,

      // Operational referee state only.
      // It does NOT gate cameraman recording.
      refereeMatchStarted: Boolean(running),

      teamA: {
        teamId: launchTeams.teamAId,
        clubId: organisingClubId,
        teamName: launchTeams.teamAName,
        abbrev: launchTeams.teamAAbbrev || "",
        logoUrl: launchTeams.teamALogoUrl || "",
        players: (cameraLaunchTeams.teamAPlayers || []).map(
          (player) => ({
            ...player,
            teamId:
              player?.teamId || launchTeams.teamAId,
            clubId:
              player?.clubId || organisingClubId,
          })
        ),
      },

      teamB: {
        teamId: launchTeams.teamBId,
        clubId: organisingClubId,
        teamName: launchTeams.teamBName,
        abbrev: launchTeams.teamBAbbrev || "",
        logoUrl: launchTeams.teamBLogoUrl || "",
        players: (cameraLaunchTeams.teamBPlayers || []).map(
          (player) => ({
            ...player,
            teamId:
              player?.teamId || launchTeams.teamBId,
            clubId:
              player?.clubId || organisingClubId,
          })
        ),
      },
    };

    setCameraInstallPrompt(null);
    setCameraLaunchPending(true);

    try {
      const handoff =
        await createCameraHandoff({
          clubId: organisingClubId,
          matchId: recordingMatchId,
          fixtureContext,
          dataScope: "official",
        });

      const launchUrl =
        buildAuthorizedCameraDeepLink({
          handoffId: handoff.handoffId,
        });

      console.log(
        "[FANM CAMERA] Secure camera handoff created",
        {
          clubId: organisingClubId,
          matchId: recordingMatchId,
          teamA: fixtureContext.teamA.teamName,
          teamB: fixtureContext.teamB.teamName,
          players:
            fixtureContext.teamA.players.length +
            fixtureContext.teamB.players.length,
        }
      );

      let appProbablyOpened = false;

      const markOpened = () => {
        appProbablyOpened = true;
        setCameraLaunchPending(false);
      };

      const onVisibilityChange = () => {
        if (document.hidden) markOpened();
      };

      const cleanup = () => {
        window.removeEventListener("pagehide", markOpened);
        window.removeEventListener("blur", markOpened);
        document.removeEventListener(
          "visibilitychange",
          onVisibilityChange
        );
      };

      window.addEventListener(
        "pagehide",
        markOpened,
        { once: true }
      );

      window.addEventListener(
        "blur",
        markOpened,
        { once: true }
      );

      document.addEventListener(
        "visibilitychange",
        onVisibilityChange
      );

      window.location.href = launchUrl;

      window.setTimeout(() => {
        cleanup();
        setCameraLaunchPending(false);

        if (
          appProbablyOpened ||
          document.hidden
        ) {
          return;
        }

        setCameraInstallPrompt({
          payload: fixtureContext,
          launchUrl,
          installUrl: CAMERA_APP_INSTALL_URL,
          installGuideUrl:
            CAMERA_APP_INSTALL_GUIDE_URL,
          shownAtISO: new Date().toISOString(),
        });
      }, CAMERA_APP_OPEN_FALLBACK_MS);

    } catch (error) {
      setCameraLaunchPending(false);

      console.error(
        "[FANM CAMERA] Secure handoff failed",
        error
      );

      window.alert(
        error?.message ||
          "The camera could not be securely attached to this fixture."
      );
    }
  };

  const handleRetryOpenHighlightsCamera = () => {
    if (!cameraInstallPrompt?.launchUrl || typeof window === "undefined") return;
    window.location.href = cameraInstallPrompt.launchUrl;
  };

  const handleCloseCameraInstallPrompt = () => {
    setCameraInstallPrompt(null);
  };

  const handleUploadHighlight = async (payload) => {
    // Practice v2 external-effect firewall:
    // never upload video or create permanent highlight metadata.
    if (isPracticeMode) {
      throw new Error(
        "[Practice] Video highlight uploads are disabled."
      );
    }

    const matchId = String(payload?.matchId || "").trim();
    if (!matchId) throw new Error("Choose a match for this clip.");

    const clipId =
      String(payload?.clipId || payload?.id || "").trim() ||
      `clip-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

    const savedHighlight = await VideoHighlightsRepository.uploadAndSaveRawHighlight({
      matchId,
      clubId: payload?.clubId || payload?.activeClubId || "turf-kings",
      file: payload?.file,
      highlight: {
        ...(payload || {}),
        clipId,
        id: clipId,
        matchId,
        seasonId: payload.seasonId || null,
        matchType: payload.matchType || matchType,
        gameFormat: payload.gameFormat || gameFormat,
        matchNo: payload.matchNo || activeMatchNo,
        status: "pending",
        createdAt: payload?.createdAt || new Date().toISOString(),
        createdBy:
          identity?.memberId ||
          identity?.playerId ||
          identity?.email ||
          identity?.shortName ||
          "",
        createdByName:
          identity?.shortName ||
          identity?.fullName ||
          identity?.displayName ||
          identity?.email ||
          "Unknown",
      },
    });

    setCurrentMatchDayHighlights((prev) => {
      const existing = Array.isArray(prev) ? prev : [];
      const key = String(savedHighlight?.clipId || savedHighlight?.id || "").trim();

      if (!key) return existing;

      const alreadyExists = existing.some(
        (item) => String(item?.clipId || item?.id || "").trim() === key
      );

      if (alreadyExists) return existing;

      return [...existing, savedHighlight];
    });

    return savedHighlight;
  };



  useEffect(() => {
    if (page !== PAGE_SQUADS) {
      setSquadsAdminPreviewOpen(false);
    }
  }, [page]);

  const lastPracticeTeamSnapshotRef = useRef("");

  useEffect(() => {
    if (!isPracticeMode) return;

    const snapshot = JSON.stringify(
      (Array.isArray(teams) ? teams : []).map((team) => ({
        id: team?.id,
        label: team?.label,
        players: Array.isArray(team?.players) ? team.players : [],
      }))
    );

    if (snapshot !== lastPracticeTeamSnapshotRef.current) {
      console.warn("[PRACTICE TEAMS CHANGED]", {
        page,
        activeSeasonId,
        teams: (Array.isArray(teams) ? teams : []).map((team) => ({
          id: team?.id,
          label: team?.label,
          playersCount: Array.isArray(team?.players) ? team.players.length : 0,
          players: Array.isArray(team?.players) ? team.players : [],
        })),
      });
      lastPracticeTeamSnapshotRef.current = snapshot;
    }
  }, [isPracticeMode, page, activeSeasonId, teams]);

  useEffect(() => {
    if (!isPracticeMode) return;

    console.log("[PRACTICE PAGE STATE DEBUG]", {
      page,
      activeSeasonId,
      matchType,
      teamsCount: Array.isArray(teams) ? teams.length : 0,
      teams: Array.isArray(teams)
        ? teams.map((team) => ({
            id: team?.id,
            label: team?.label,
            playersCount: Array.isArray(team?.players) ? team.players.length : 0,
            players: Array.isArray(team?.players) ? team.players : [],
          }))
        : [],
      fiveVFiveTeamsCount: Array.isArray(fiveVFiveTeams) ? fiveVFiveTeams.length : 0,
      fiveVFiveTeams: Array.isArray(fiveVFiveTeams)
        ? fiveVFiveTeams.map((team) => ({
            id: team?.id,
            label: team?.label,
            playersCount: Array.isArray(team?.players) ? team.players.length : 0,
            players: Array.isArray(team?.players) ? team.players : [],
          }))
        : [],
    });
  }, [page, isPracticeMode, activeSeasonId, matchType, teams, fiveVFiveTeams]);

  const pagesWithBottomNav = new Set([
    PAGE_SHOP,
    PAGE_PLAYER_PROFILE,
    PAGE_LANDING,
    PAGE_MATCH_SIGNUP,
    PAGE_PAYMENT,
    PAGE_LIVE,
    PAGE_SPECTATOR,
    PAGE_STATS,
    PAGE_NEWS,
    PAGE_PLAYER_CARDS,
    PAGE_SQUADS,
    PAGE_FORMATIONS,
    PAGE_PLAYER_MENTALITIES,
    PAGE_PEER_REVIEW,
    PAGE_VIEW_HIGHLIGHTS,
  ]);

  const hideBottomNavForSquadAdmin =
    page === PAGE_SQUADS && Boolean(squadsAdminPreviewOpen);

  const isLiveMatchControlLocked = Boolean(hasLiveMatch || running);
  const isRefereeStatsView = Boolean(isLiveMatchControlLocked && page === PAGE_STATS);

  const [showRefereeLockModal, setShowRefereeLockModal] = useState(false);

  const openRefereeLockModal = () => {
    setShowRefereeLockModal((prev) => (prev ? prev : true));
  };

  useEffect(() => {
    if (!isRefereeStatsView) return undefined;

    const timer = window.setTimeout(() => {
      setPage(PAGE_LIVE);
    }, 20000);

    return () => window.clearTimeout(timer);
  }, [isRefereeStatsView]);

  const [clubChromeHidden, setClubChromeHidden] = useState(false);
  useLayoutEffect(() => {
    setClubChromeHidden(false);
  }, [page, activeClubId, showExhibitionDesk]);

  const showBottomNav =
    (pagesWithBottomNav.has(page) ||
      (page === PAGE_CLUB_LEAGUE_SEASON && !isPracticeMode)) &&
    !hideBottomNavForSquadAdmin &&
    page !== PAGE_LIVE;

  const handleBottomNavNavigate = (targetPage) => {
    if (!targetPage || targetPage === page) return;

    if (isLiveMatchControlLocked) {
      openRefereeLockModal();
      return;
    }


    if(targetPage===PAGE_PLAYER_PROFILE && !canAccessPlayerFeatures)return;
    if(targetPage===PAGE_SHOP){setShopPreference("");setPage(PAGE_SHOP);return;}
    if (targetPage === PAGE_STATS) {
      handleGoToStats(page);
      return;
    }

    if (targetPage === PAGE_LIVE) {
      handleGoToLiveAsSpectator();
      return;
    }

    if (targetPage === PAGE_LANDING) {
      handleBackToLanding();
      return;
    }

    if (targetPage === PAGE_MATCH_SIGNUP) {
      handleGoToMatchSignup();
      return;
    }

    if (targetPage === PAGE_PLAYER_CARDS) {
      setPage(PAGE_PLAYER_CARDS);
      return;
    }

    if (targetPage === PAGE_NEWS) {
      setPage(PAGE_NEWS);
      return;
    }

    if (targetPage === PAGE_VIEW_HIGHLIGHTS) {
      handleGoToViewHighlights();
      return;
    }

    if (targetPage === PAGE_SQUADS) {
      handleGoToSquads();
      return;
    }

    if (targetPage === PAGE_FORMATIONS) {
      handleGoToFormations();
      return;
    }

    if (targetPage === PAGE_PEER_REVIEW) {
      setPage(PAGE_PEER_REVIEW);
      return;
    }

    setPage(targetPage);

  };

  const clubGuideScope = `club:${activeClubId}:${authUser?.uid}`;
  const clubGuidePreference = `fanm:practice-guide:enabled:${clubGuideScope}`;
  const clubGuideSession = `${clubGuideScope}:${practiceRuntime?.practiceSessionId}`;
  const clubMatchGuideKey = `${clubGuideSession}:match:${matchType}`;
  const clubGuideCompletion = {
    "club-bookings": page === PAGE_MATCH_SIGNUP || page === PAGE_PAYMENT,
    "club-booking-select": page === PAGE_PAYMENT,
    "club-pay": guidePaidSession === clubMatchGuideKey,
    "club-squads-save": guideSquadSession === clubMatchGuideKey,
    "club-match-start": page === PAGE_LIVE || Boolean(results?.length),
    "match-verify": Boolean(currentConfirmedLineupSnapshot || results?.length),
    "match-goal": (currentEvents || []).some(event => event.type === "goal") || Boolean(results?.length),
    "match-close": page !== PAGE_LIVE && Boolean(results?.length),
    "club-day-end": Boolean(matchType === MATCH_TYPE.FRIENDLY ? friendlyMatchDayHistory?.length : matchDayHistory?.length),
  };

  return (
    <ClubNotificationBell clubId={activeClubId} enabled={page===PAGE_LANDING&&!isPracticeMode&&!showExhibitionDesk}><ClubRibbonProvider club={activeClubIdentity} mode={browseMatchType===MATCH_TYPE.LEAGUE?'Mini-league':'Friendly'} onHome={handleBackToLanding}><div
      className={`app-root ${showBottomNav && !clubChromeHidden ? "has-bottom-nav" : ""} ${clubChromeHidden ? "app-root--club-chrome-hidden" : ""} ${
        page === PAGE_LANDING ? (showExhibitionDesk ? "app-root--exhibition" : "app-root--landing") : ""
      } ${page === PAGE_VENUE_ENTRY ? "app-root--field" : ""}`}
    >
      <GuestScoutHub onExistingMemberSignup={openExistingGuestHost} clubId={activeClubId} canManage={Boolean(isAdmin||isCaptain)} enabled={page===PAGE_LANDING&&!isPracticeMode&&!showExhibitionDesk&&Boolean(authUser?.emailVerified)}/>
      {authorityReview&&<ClubAuthorityDialog {...authorityReview} onClose={()=>setAuthorityReview(null)}/>}
      {[PAGE_LANDING, PAGE_MATCH_SIGNUP, PAGE_SQUADS, PAGE_FORMATIONS].includes(page) &&
        !isPracticeMode && canAccessMatchSignup && authUser?.uid && !showExhibitionDesk &&
        <ExhibitionPlayerNotice clubId={activeClubId} userId={authUser.uid}
          notices={exhibition.playerNotices} onSignup={handleGoToMatchSignup} />}
      {Capacitor.isNativePlatform() &&
        (
          !nativeStartupReady ||
          (
            page === PAGE_LANDING &&
            (!footballStateReady || !landingVisualReady)
          )
        ) && (
        <div
          role="status"
          aria-live="polite"
          aria-label="Opening 5 Asides Near Me"
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 25000,
            display: "grid",
            placeItems: "center",
            padding: "1.5rem",
            background:
              "radial-gradient(circle at 50% 32%, rgba(14,165,233,0.22), transparent 32%), linear-gradient(180deg, #020617, #071426)",
            color: "#f8fafc",
          }}
        >
          <div style={{ textAlign: "center" }}>
            <img
              src="/favicon.png"
              alt=""
              aria-hidden="true"
              style={{
                width: "84px",
                height: "84px",
                borderRadius: "24px",
                objectFit: "cover",
                boxShadow: "0 18px 48px rgba(14,165,233,0.24)",
              }}
            loading="eager" decoding="sync" fetchPriority="high" />
            <div
              style={{
                marginTop: "1rem",
                fontSize: "1.05rem",
                fontWeight: 800,
                letterSpacing: "0.01em",
              }}
            >
              5 Asides Near Me
            </div>
            <div
              style={{
                marginTop: "0.4rem",
                color: "#94a3b8",
                fontSize: "0.82rem",
              }}
            >
              Opening your club…
            </div>
          </div>
        </div>
      )}

      {(practiceBootstrapping || practiceReadyForEntry) && (
        <div
          className="practice-startup-overlay"
          role="status"
          aria-live="polite"
          aria-label="Preparing Practice Session"
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 20000,
            display: "grid",
            placeItems: "center",
            padding: "1.25rem",
            background:
              "radial-gradient(circle at 50% 28%, rgba(126,34,206,0.24), transparent 34%), linear-gradient(180deg, rgba(2,6,23,0.985), rgba(8,10,28,0.995))",
            color: "#f8fafc",
          }}
        >
          <div
            className="practice-startup-card"
            style={{
              width: "min(430px, 100%)",
              padding: "2rem 1.5rem",
              borderRadius: "26px",
              border: "1px solid rgba(217,70,239,0.42)",
              background:
                "linear-gradient(180deg, rgba(30,12,48,0.94), rgba(8,15,35,0.97))",
              boxShadow:
                "0 0 0 1px rgba(250,204,255,0.08), 0 24px 70px rgba(0,0,0,0.48), 0 0 38px rgba(168,85,247,0.16)",
              textAlign: "center",
            }}
          >
            <div
              aria-hidden="true"
              style={{
                width: 64,
                height: 64,
                margin: "0 auto 1.15rem",
                display: "grid",
                placeItems: "center",
                borderRadius: "50%",
                border: "2px solid rgba(217,70,239,0.68)",
                background: "rgba(126,34,206,0.18)",
                fontSize: "1.75rem",
                boxShadow: "0 0 24px rgba(217,70,239,0.20)",
              }}
            >
              🎮
            </div>

            <div
              style={{
                color: "#e879f9",
                fontSize: "0.72rem",
                fontWeight: 900,
                letterSpacing: "0.12em",
                textTransform: "uppercase",
                marginBottom: "0.65rem",
              }}
            >
              Admin & Captain Training
            </div>

            <h1
              style={{
                margin: 0,
                fontSize: "clamp(1.65rem, 6vw, 2.15rem)",
                lineHeight: 1.05,
              }}
            >
              Practice Session
            </h1>

            <p
              style={{
                margin: "0.8rem 0 0",
                color: "#f5d0fe",
                fontSize: "1.05rem",
                fontWeight: 800,
              }}
            >
              Learn the app safely.
            </p>

            <p
              style={{
                margin: "0.85rem auto 0",
                maxWidth: 350,
                color: "rgba(226,232,240,0.86)",
                fontSize: "0.92rem",
                lineHeight: 1.6,
              }}
            >
              Practice lets admins and captains rehearse club management
              and matchday features without affecting your Official club data.
            </p>

            <div
              style={{
                marginTop: "1.4rem",
                height: 4,
                overflow: "hidden",
                borderRadius: 999,
                background: "rgba(255,255,255,0.08)",
              }}
            >
              <div
                style={{
                  width: "42%",
                  height: "100%",
                  borderRadius: 999,
                  background:
                    "linear-gradient(90deg, #7e22ce, #d946ef, #7e22ce)",
                  animation: "practiceBootPulse 1.25s ease-in-out infinite alternate",
                }}
              />
            </div>

            {practiceBootstrapping ? (
              <>
                <small
                  style={{
                    display: "block",
                    marginTop: "0.8rem",
                    color: "rgba(203,213,225,0.68)",
                    fontSize: "0.75rem",
                  }}
                >
                  Preparing your isolated Practice session…
                </small>

                <style>{`
                  @keyframes practiceBootPulse {
                    from {
                      transform: translateX(0);
                      opacity: 0.7;
                    }
                    to {
                      transform: translateX(138%);
                      opacity: 1;
                    }
                  }
                `}</style>
              </>
            ) : (
              <>
                <small
                  style={{
                    display: "block",
                    marginTop: "0.85rem",
                    color: "#86efac",
                    fontSize: "0.78rem",
                    fontWeight: 800,
                  }}
                >
                  Practice Session ready
                </small>

                <button
                  className="practice-startup-proceed"
                  type="button"
                  onClick={() => {
                    setPracticeReadyForEntry(false);
                    setPage(PAGE_LANDING);
                  }}
                  style={{
                    width: "100%",
                    marginTop: "1rem",
                    minHeight: 46,
                    border: "1px solid rgba(134,239,172,0.75)",
                    borderRadius: 14,
                    background:
                      "linear-gradient(135deg, #16a34a, #22c55e)",
                    color: "#ffffff",
                    fontWeight: 900,
                    fontSize: "0.92rem",
                    letterSpacing: "0.01em",
                    boxShadow:
                      "0 10px 30px rgba(34,197,94,0.24), 0 0 18px rgba(34,197,94,0.18)",
                    cursor: "pointer",
                  }}
                >
                  Proceed
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {showPracticeDevTools && (
        <div
          style={{
            position: "fixed",
            right: 10,
            top: 10,
            zIndex: 13000,
            padding: "0.65rem 0.8rem",
            borderRadius: 12,
            background: "rgba(2,6,23,0.94)",
            border: "1px solid rgba(34,211,238,0.55)",
            color: "#e2e8f0",
            fontSize: "0.72rem",
            lineHeight: 1.45,
            fontFamily: "monospace",
            boxShadow: "0 8px 24px rgba(0,0,0,0.35)",
            pointerEvents: "none",
          }}
        >
          <div><strong>Practice v2 diagnostic</strong></div>

          {canChooseSessionMode && !isPracticeMode && (
            <div
              style={{
                marginTop: "0.75rem",
                padding: "0.85rem",
                border: "1px solid rgba(255,255,255,0.14)",
                borderRadius: "12px",
              }}
            >
              {!showPracticeCreditTransfer ? (
                <button
                  type="button"
                  onClick={() => {
                    setPracticeCreditTransferError("");
                    setPracticeCreditTransferSuccess("");
                    setShowPracticeCreditTransfer(true);
                  }}
                >
                  Transfer a Practice Credit
                </button>
              ) : (
                <>
                  <div style={{ fontWeight: 700, marginBottom: "0.35rem" }}>
                    Transfer 1 Practice Credit
                  </div>

                  <div
                    style={{
                      fontSize: "0.9rem",
                      opacity: 0.8,
                      marginBottom: "0.65rem",
                    }}
                  >
                    Give one of your unused credits for this week to another
                    eligible admin or captain in this club.
                  </div>

                  <PremiumSelect
                    value={practiceCreditRecipientId}
                    disabled={practiceCreditTransferPending}
                    onChange={(event) => {
                      setPracticeCreditRecipientId(event.target.value);
                      setPracticeCreditTransferError("");
                      setPracticeCreditTransferSuccess("");
                    }}
                    style={{
                      width: "100%",
                      marginBottom: "0.65rem",
                    }}
                  >
                    <option value="">Choose recipient</option>
                    {practiceCreditRecipients.map((recipient) => (
                      <option
                        key={recipient.recipientUserId}
                        value={recipient.recipientUserId}
                      >
                        {recipient.name}
                        {recipient.role
                          ? ` — ${recipient.role}`
                          : ""}
                      </option>
                    ))}
                  </PremiumSelect>

                  {practiceCreditRecipients.length === 0 && (
                    <div
                      style={{
                        fontSize: "0.85rem",
                        opacity: 0.75,
                        marginBottom: "0.65rem",
                      }}
                    >
                      No other eligible club member is currently available
                      for a Practice credit transfer.
                    </div>
                  )}

                  {practiceCreditTransferError && (
                    <div
                      role="alert"
                      style={{
                        marginBottom: "0.65rem",
                        fontSize: "0.88rem",
                      }}
                    >
                      {practiceCreditTransferError}
                    </div>
                  )}

                  {practiceCreditTransferSuccess && (
                    <div
                      role="status"
                      style={{
                        marginBottom: "0.65rem",
                        fontSize: "0.88rem",
                      }}
                    >
                      {practiceCreditTransferSuccess}
                    </div>
                  )}

                  <div
                    style={{
                      display: "flex",
                      gap: "0.5rem",
                      flexWrap: "wrap",
                    }}
                  >
                    <button
                      type="button"
                      disabled={
                        practiceCreditTransferPending ||
                        !practiceCreditRecipientId
                      }
                      onClick={handlePracticeCreditTransfer}
                    >
                      {practiceCreditTransferPending
                        ? "Transferring…"
                        : "Transfer 1 Credit"}
                    </button>

                    <button
                      type="button"
                      disabled={practiceCreditTransferPending}
                      onClick={() => {
                        setShowPracticeCreditTransfer(false);
                        setPracticeCreditRecipientId("");
                        setPracticeCreditTransferError("");
                        setPracticeCreditTransferSuccess("");
                      }}
                    >
                      Cancel
                    </button>
                  </div>
                </>
              )}
            </div>
          )}

          <div>mode: {sessionMode}</div>
          <div>runtime: {practiceRuntime ? "YES" : "NO"}</div>
          <div>session: {practiceRuntime?.practiceSessionId || "NONE"}</div>
          <div>scope: {footballDataScope?.environment || "NONE"}</div>
          <div>roster: {practiceRuntime?.roster?.length ?? "NONE"}</div>
          <div>expires: {practiceRuntime?.expiresAt || "NONE"}</div>
        </div>
      )}

      {showPracticeDevTools && (
        <div
          style={{
            position: "fixed",
            right: 10,
            top: 10,
            zIndex: 13000,
            padding: "0.65rem 0.8rem",
            borderRadius: 12,
            background: "rgba(2,6,23,0.94)",
            border: "1px solid rgba(34,211,238,0.55)",
            color: "#e2e8f0",
            fontSize: "0.72rem",
            lineHeight: 1.45,
            fontFamily: "monospace",
            boxShadow: "0 8px 24px rgba(0,0,0,0.35)",
            pointerEvents: "none",
          }}
        >
          <div><strong>Practice v2 diagnostic</strong></div>
          <div>mode: {sessionMode}</div>
          <div>runtime: {practiceRuntime ? "YES" : "NO"}</div>
          <div>session: {practiceRuntime?.practiceSessionId || "NONE"}</div>
          <div>scope: {footballDataScope?.environment || "NONE"}</div>
          <div>roster: {practiceRuntime?.roster?.length ?? "NONE"}</div>
          <div>expires: {practiceRuntime?.expiresAt || "NONE"}</div>
        </div>
      )}

      {isPracticeMode && practiceRuntime?.expiresAt && <FieldPracticeTimer expiresAt={practiceRuntime.expiresAt} clubMode />}
      {isPracticeMode && practiceRuntime?.practiceSessionId && <>
        <PracticeHighlights key={practiceRuntime.practiceSessionId} active={page === PAGE_VIEW_HIGHLIGHTS}
          expiresAt={practiceRuntime.expiresAt} onBack={handleBackToLanding}/>
        {canManageSquads && <ClubPracticeLeague key={practiceRuntime.practiceSessionId}
          active={page === PAGE_CLUB_LEAGUE_SEASON} company={isCompanyClub}
          preferenceScope={clubGuidePreference} sessionKey={`${clubGuideSession}:field-league`}
          onBack={handleBackToLanding}/>}
        {canManageSquads && !showSessionSelector && page !== PAGE_CLUB_LEAGUE_SEASON && (
          <PracticeGuide sessionKey={clubMatchGuideKey} preferenceScope={clubGuidePreference}
            ready={page !== PAGE_VENUE_ENTRY && page !== PAGE_VIEW_HIGHLIGHTS}
            page={page}
            steps={clubGuideSteps({miniLeague:matchType === MATCH_TYPE.LEAGUE, company:isCompanyClub}).map(step => ({
              ...step, completed:clubGuideCompletion[step.target],
              nextDisabled:step.target === "club-paid-players" && !(guideEligibility?.date && guideEligibility?.count),
            }))}
            onNavigate={target => {
              if (target === PAGE_MATCH_SIGNUP || (target === PAGE_PAYMENT && !paymentContext)) handleGoToMatchSignup();
              else if (target === PAGE_FORMATIONS) handleGoToFormations();
              else if (target === PAGE_SQUADS) handleGoToSquads();
              else setPage(target);
            }}/>
        )}
      </>}

      {officialStartWarning && (
        <div className="tk-referee-lock-backdrop" onClick={() => setOfficialStartWarning(null)}>
          <div className="tk-referee-lock-modal" onClick={(e) => e.stopPropagation()}>
            <div className="tk-referee-lock-kicker">
              <span className="tk-live-dot" /> Official record protection
            </div>

            <h2>Outside official match time</h2>

            <p style={{ lineHeight: 1.55, marginBottom: "0.85rem" }}>
              This does not look like your club’s normal match window.
              Starting an Official Session now may affect real standings,
              player stats, attendance and match history.
            </p>

            {officialStartWarning.weeklyPlayTime && (
              <div
                style={{
                  padding: "0.8rem",
                  borderRadius: "1rem",
                  border: "1px solid rgba(148,163,184,0.28)",
                  background: "rgba(15,23,42,0.72)",
                  marginBottom: "1rem",
                }}
              >
                Normal club time: <strong>{officialStartWarning.weeklyPlayTime}</strong>
              </div>
            )}

            <div style={{ display: "grid", gap: "0.55rem" }}>
              <button
                type="button"
                className="primary-btn"
                onClick={() => {
                  setOfficialStartWarning(null);
                  if (canChooseSessionMode) setShowSessionSelector(true);
                }}
              >
                Go to Practice Session
              </button>

              <button
                type="button"
                className="secondary-btn"
                onClick={() => {
                  officialStartOverrideRef.current = true;
                  setOfficialStartWarning(null);
                  setTimeout(() => handleStartMatch(), 0);
                }}
              >
                Continue Officially for now
              </button>

              <button
                type="button"
                className="secondary-btn"
                onClick={() => setOfficialStartWarning(null)}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {isLiveMatchControlLocked && (
        <button
          type="button"
          className="tk-live-lock-badge"
          onClick={() => setPage(PAGE_LIVE)}
          title="Return to Game Controls"
        >
          <span className="tk-live-dot" /> Live
        </button>
      )}

      {showLiveMatchRecoveryModal && liveMatchDraft && (
        <div className="tk-referee-lock-backdrop" onClick={() => setShowLiveMatchRecoveryModal(false)}>
          <div className="tk-referee-lock-modal" onClick={(e) => e.stopPropagation()}>
            {(() => {
              const summary = buildRecoveredSummaryFromLiveDraft(liveMatchDraft);
              const startedAt = liveMatchDraft?.startedAtISO
                ? new Date(liveMatchDraft.startedAtISO)
                : null;
              const lastSavedAt = liveMatchDraft?.lastSavedAtISO
                ? new Date(liveMatchDraft.lastSavedAtISO)
                : null;
              const remaining = secondsLeftFromExpectedEnd(liveMatchDraft?.expectedEndAtISO);
              const mins = Math.floor((remaining || 0) / 60);
              const secs = Math.floor((remaining || 0) % 60);

              return (
                <>
                  <div className="tk-referee-lock-kicker">
                    <span className="tk-live-dot" /> Match recovery
                  </div>
                  <h2>Unfinished match found</h2>
                  <div style={{ display: "grid", gap: "0.45rem", marginBottom: "1rem", textAlign: "left" }}>
                    <div style={{ fontWeight: 900, fontSize: "1rem" }}>
                      {summary?.teamALabel || "Team A"} vs {summary?.teamBLabel || "Team B"}
                    </div>
                    <div style={{ opacity: 0.82 }}>
                      {String(liveMatchDraft?.matchType || "Friendly").replace("_", " ").toUpperCase()} • {String(liveMatchDraft?.gameFormat || "5v5").replaceAll("_", " ")}
                    </div>
                    <div>Saved score: <strong>{summary?.goalsA ?? 0}–{summary?.goalsB ?? 0}</strong></div>
                    {startedAt && (
                      <div>Started: <strong>{startedAt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</strong></div>
                    )}
                    {lastSavedAt && (
                      <div>Last saved: <strong>{lastSavedAt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</strong></div>
                    )}
                    <div>Time left: <strong>{mins}:{String(secs).padStart(2, "0")}</strong></div>
                    {liveMatchDraft?.startedBy?.name && (
                      <div>Started by: <strong>{liveMatchDraft.startedBy.name}</strong></div>
                    )}
                  </div>
                </>
              );
            })()}
            <div style={{ display: "grid", gap: "0.55rem" }}>
              <button type="button" className="primary-btn" onClick={handleResumeRecoveredLiveMatch}>
                Resume / edit match
              </button>
              <button type="button" className="secondary-btn" onClick={handleConfirmRecoveredLiveMatch}>
                Save current result
              </button>
              <button
                type="button"
                className="secondary-btn"
                style={{ borderColor: "rgba(248,113,113,0.55)", color: "#fecaca" }}
                onClick={() => {
                  try {
                    const draftKey = liveMatchDraft?.id || liveMatchDraft?.startedAtISO || "";

                    if (draftKey) {
                      window.localStorage.setItem(
                        `tk_suppressed_live_recovery_${activeClubId}`,
                        draftKey
                      );
                    }
                  } catch (_) {
                    // ignore localStorage failures
                  }

                  setShowLiveMatchRecoveryModal(false);
                  setLiveDraftRecoveryKey("");
                  setRunning(false);
                  setHasLiveMatch(false);
                  setPendingMatchStartContext(null);
                  setPage(PAGE_LANDING);
                }}
              >
                Ignore recovery
              </button>
            </div>
          </div>
        </div>
      )}

      {showRefereeLockModal && (
        <div className="tk-referee-lock-backdrop" onClick={() => setShowRefereeLockModal(false)}>
          <div className="tk-referee-lock-modal" onClick={(e) => e.stopPropagation()}>
            <div className="tk-referee-lock-kicker">
              <span className="tk-live-dot" /> Live match active
            </div>
            <h2>Referee mode is active</h2>
            <p>Return to Game Controls.</p>
            <button
              type="button"
              className="primary-btn"
              onClick={() => {
                setShowRefereeLockModal(false);
                setPage(PAGE_LIVE);
              }}
            >
              Return to Game Controls
            </button>
          </div>
        </div>
      )}

      <style>{`
        .tk-live-lock-badge {
          position: fixed;
          top: 14px;
          left: 14px;
          z-index: 10020;
          display: inline-flex;
          align-items: center;
          gap: 0.45rem;
          padding: 0.55rem 0.85rem;
          border-radius: 999px;
          border: 1px solid rgba(248,113,113,0.5);
          background: rgba(2, 6, 23, 0.92);
          color: #ffffff;
          font-size: 0.82rem;
          font-weight: 950;
          letter-spacing: 0.03em;
          box-shadow: 0 10px 26px rgba(0,0,0,0.3);
          cursor: pointer;
        }

        .tk-live-dot {
          width: 9px;
          height: 9px;
          border-radius: 999px;
          background: #ff2d2d;
          box-shadow: 0 0 0 4px rgba(255,45,45,0.18);
        }

        .tk-referee-lock-backdrop {
          position: fixed;
          inset: 0;
          z-index: 10040;
          display: grid;
          place-items: center;
          padding: 1rem 0.75rem;
          overflow-y: auto;
          background: rgba(2, 6, 23, 0.72);
          backdrop-filter: blur(10px);
        }

        .tk-referee-lock-modal {
          width: min(350px, calc(100vw - 36px));
          max-width: calc(100vw - 36px);
          box-sizing: border-box;
          border-radius: 20px;
          padding: 0.95rem;
          border: 1px solid rgba(248, 113, 113, 0.42);
          background:
            radial-gradient(circle at top left, rgba(248,113,113,0.18), transparent 42%),
            linear-gradient(180deg, rgba(15,23,42,0.98), rgba(2,6,23,0.98));
          box-shadow: 0 28px 70px rgba(0,0,0,0.55);
          color: #f8fafc;
        }

        .tk-referee-lock-kicker {
          display: inline-flex;
          align-items: center;
          gap: 0.45rem;
          padding: 0.35rem 0.65rem;
          border-radius: 999px;
          border: 1px solid rgba(248,113,113,0.35);
          color: #fecaca;
          font-size: 0.78rem;
          font-weight: 900;
          text-transform: uppercase;
          letter-spacing: 0.05em;
        }

        .tk-referee-lock-modal h2 {
          margin: 0.9rem 0 0.45rem;
          font-size: 1.15rem;
        }

        .tk-referee-lock-modal p {
          margin: 0 0 1rem;
          color: #cbd5e1;
          line-height: 1.35;
        }

        .tk-staging-badge {
          position: fixed;
          top: 14px;
          right: 14px;
          z-index: 9999;
          padding: 0.55rem 0.9rem;
          border-radius: 999px;
          background: rgba(220, 38, 38, 0.95);
          color: #ffffff;
          font-size: 0.82rem;
          font-weight: 900;
          letter-spacing: 0.04em;
          box-shadow: 0 8px 22px rgba(0, 0, 0, 0.28);
          border: 1px solid rgba(255, 255, 255, 0.18);
          pointer-events: none;
          user-select: none;
        }

        .tk-admin-reclaim-wrap {
          position: fixed;
          top: calc(78px + env(safe-area-inset-top, 0px));
          right: 10px;
          z-index: 12000;
          display: flex;
          justify-content: flex-end;
          pointer-events: none;
        }

        .tk-admin-reclaim-card,
        .tk-admin-reclaim-tab {
          pointer-events: auto;
          border: 1px solid rgba(250,204,21,0.38);
          color: #fef9c3;
          box-shadow: 0 18px 44px rgba(2,6,23,0.50), 0 0 26px rgba(250,204,21,0.13);
          touch-action: manipulation;
          -webkit-tap-highlight-color: transparent;
        }

        .tk-admin-reclaim-card {
          width: min(340px, calc(100vw - 24px));
          border-radius: 20px;
          padding: 0.78rem;
          background: radial-gradient(circle at 0% 0%, rgba(250,204,21,0.18), transparent 50%), radial-gradient(circle at 100% 100%, rgba(34,211,238,0.14), transparent 55%), linear-gradient(180deg, rgba(15,23,42,0.97), rgba(2,6,23,0.96));
          animation: tkReclaimIn 0.24s ease-out;
        }

        .tk-admin-reclaim-head {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 0.7rem;
        }

        .tk-admin-reclaim-left {
          display: flex;
          align-items: center;
          gap: 0.65rem;
          min-width: 0;
        }

        .tk-admin-reclaim-icon {
          width: 38px;
          height: 38px;
          border-radius: 999px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          flex: 0 0 auto;
          background: linear-gradient(135deg, rgba(250,204,21,0.95), rgba(59,130,246,0.95));
          box-shadow: 0 0 22px rgba(250,204,21,0.20);
        }

        .tk-admin-reclaim-title {
          display: block;
          font-size: 0.86rem;
          font-weight: 950;
          letter-spacing: 0.01em;
          line-height: 1.08;
          color: #fff7ed;
        }

        .tk-admin-reclaim-subtitle {
          display: block;
          margin-top: 0.18rem;
          font-size: 0.72rem;
          color: rgba(226,232,240,0.82);
          line-height: 1.22;
        }

        .tk-admin-reclaim-minimize {
          width: 34px;
          height: 34px;
          border-radius: 999px;
          border: 1px solid rgba(148,163,184,0.25);
          background: rgba(15,23,42,0.76);
          color: #e2e8f0;
          cursor: pointer;
          font-size: 1rem;
          font-weight: 900;
          line-height: 1;
          flex: 0 0 auto;
        }

        .tk-admin-reclaim-copy {
          margin: 0.72rem 0 0;
          color: rgba(226,232,240,0.86);
          font-size: 0.78rem;
          line-height: 1.38;
        }

        .tk-admin-reclaim-actions {
          margin-top: 0.72rem;
          display: flex;
          gap: 0.55rem;
          align-items: center;
          flex-wrap: wrap;
        }

        .tk-admin-reclaim-primary,
        .tk-admin-reclaim-secondary {
          border-radius: 999px;
          padding: 0.55rem 0.78rem;
          font-size: 0.76rem;
          font-weight: 900;
          cursor: pointer;
          border: 1px solid rgba(255,255,255,0.16);
          touch-action: manipulation;
        }

        .tk-admin-reclaim-primary {
          background: linear-gradient(90deg, #22d3ee, #6366f1);
          color: #020617;
          box-shadow: 0 10px 22px rgba(34,211,238,0.18);
        }

        .tk-admin-reclaim-secondary {
          background: rgba(15,23,42,0.72);
          color: #e2e8f0;
        }

        .tk-admin-reclaim-role {
          padding: 0.18rem 0.5rem;
          border-radius: 999px;
          background: rgba(250,204,21,0.12);
          border: 1px solid rgba(250,204,21,0.24);
          color: #fde68a;
          font-size: 0.66rem;
          font-weight: 950;
          text-transform: uppercase;
          white-space: nowrap;
        }

        .tk-admin-reclaim-tab {
          position: fixed;
          right: 0;
          top: calc(118px + env(safe-area-inset-top, 0px));
          z-index: 12000;
          min-width: 42px;
          min-height: 78px;
          border-radius: 18px 0 0 18px;
          border-right: none;
          background: radial-gradient(circle at 50% 0%, rgba(250,204,21,0.22), transparent 58%), linear-gradient(180deg, rgba(15,23,42,0.98), rgba(2,6,23,0.96));
          display: inline-flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 0.18rem;
          cursor: pointer;
          animation: tkReclaimPulse 2.1s ease-in-out infinite;
        }

        .tk-admin-reclaim-tab-role {
          writing-mode: vertical-rl;
          transform: rotate(180deg);
          font-size: 0.58rem;
          font-weight: 950;
          letter-spacing: 0.08em;
          color: #fde68a;
          text-transform: uppercase;
        }

        @media (max-width: 520px) {
          .tk-admin-reclaim-wrap {
            top: calc(108px + env(safe-area-inset-top, 0px));
            right: 8px;
          }

          .tk-admin-reclaim-card {
            width: min(318px, calc(100vw - 18px));
          }

          .tk-admin-reclaim-tab {
            top: calc(132px + env(safe-area-inset-top, 0px));
          }
        }

        @keyframes tkReclaimIn {
          from { opacity: 0; transform: translateX(10px) scale(0.98); }
          to { opacity: 1; transform: translateX(0) scale(1); }
        }

        @keyframes tkReclaimPulse {
          0%, 100% { transform: translateX(0); box-shadow: 0 18px 44px rgba(2,6,23,0.50), 0 0 18px rgba(250,204,21,0.12); }
          50% { transform: translateX(-3px); box-shadow: 0 18px 44px rgba(2,6,23,0.50), 0 0 28px rgba(250,204,21,0.22); }
        }

        .app-root.has-bottom-nav {
          padding-bottom: 96px;
        }

        .tk-bottom-nav {
          position: fixed;
          left: 12px;
          right: 12px;
          bottom: calc(10px + env(safe-area-inset-bottom, 0px));
          z-index: 9500;
          border-radius: 26px;
          padding: 8px;
          background:
            linear-gradient(180deg, rgba(15, 23, 42, 0.92), rgba(2, 6, 23, 0.96));
          border: 1px solid rgba(148, 163, 184, 0.28);
          box-shadow:
            0 18px 44px rgba(0, 0, 0, 0.42),
            inset 0 1px 0 rgba(255, 255, 255, 0.08);
          backdrop-filter: blur(18px);
          -webkit-backdrop-filter: blur(18px);
        }

        .tk-bottom-nav-scroll {
          display: flex;
          align-items: center;
          gap: 8px;
          overflow-x: auto;
          overscroll-behavior-x: contain;
          scrollbar-width: none;
          -webkit-overflow-scrolling: touch;
          scroll-snap-type: x proximity;
          padding: 2px;
        }

        .tk-bottom-nav-scroll::-webkit-scrollbar {
          display: none;
        }

        .tk-bottom-nav-item {
          appearance: none;
          border: 1px solid rgba(148, 163, 184, 0.18);
          background: rgba(15, 23, 42, 0.72);
          color: rgba(226, 232, 240, 0.92);
          min-width: 72px;
          height: 58px;
          border-radius: 19px;
          padding: 7px 10px 6px;
          display: inline-flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 4px;
          cursor: pointer;
          flex: 0 0 auto;
          scroll-snap-align: center;
          touch-action: manipulation;
          transition: transform 0.12s ease, border-color 0.12s ease, background 0.12s ease;
        }

        .tk-bottom-nav-item:active {
          transform: translateY(1px) scale(0.98);
        }

        .tk-bottom-nav-item:hover {
          border-color: rgba(34, 197, 94, 0.38);
          background: rgba(15, 23, 42, 0.92);
        }

        .tk-bottom-nav-item.is-primary {
          min-width: 82px;
          border-color: rgba(34, 197, 94, 0.42);
          background:
            radial-gradient(circle at top, rgba(34, 197, 94, 0.18), rgba(15, 23, 42, 0.88));
          box-shadow: 0 0 18px rgba(34, 197, 94, 0.12);
        }

        .tk-bottom-nav-icon-wrap {
          width: 24px;
          height: 24px;
          display: grid;
          place-items: center;
        }

        .tk-bottom-nav-icon {
          display: block;
        }

        .tk-bottom-nav-label {
          font-size: 0.72rem;
          line-height: 1;
          font-weight: 800;
          letter-spacing: 0.01em;
          white-space: nowrap;
        }

        @media (max-width: 420px) {
          .app-root.has-bottom-nav {
            padding-bottom: 92px;
          }

          .tk-bottom-nav {
            left: 8px;
            right: 8px;
            bottom: calc(8px + env(safe-area-inset-bottom, 0px));
            border-radius: 22px;
            padding: 7px;
          }

          .tk-bottom-nav-item {
            min-width: 64px;
            height: 54px;
            border-radius: 16px;
            padding-left: 8px;
            padding-right: 8px;
          }

          .tk-bottom-nav-item.is-primary {
            min-width: 74px;
          }

          .tk-bottom-nav-label {
            font-size: 0.68rem;
          }
        }
      `}</style>

      {clubReturnSplash && page===PAGE_LANDING && <FieldCurtainReveal
        ready={landingVisualReady && footballStateReady}
        destination={activeClubName || "your Club"}
        destinationKind="club"
        onComplete={()=>{
          setClubReturnSplash(false);
          setPortalOriginClubId("");
        }}
      />}
      {IS_STAGING && <div className="tk-staging-badge">Testing Version</div>}

      {isAdminPreviewingAnotherRole && showAdminReclaimNudge && (
        <div className="tk-admin-reclaim-wrap">
          <div className="tk-admin-reclaim-card" role="status" aria-live="polite">
            <div className="tk-admin-reclaim-head">
              <div className="tk-admin-reclaim-left">
                <span className="tk-admin-reclaim-icon" aria-hidden="true">🛡️</span>
                <span style={{ minWidth: 0, textAlign: "left" }}>
                  <span className="tk-admin-reclaim-title">
                    You are viewing as {activeRole}
                  </span>
                  <span className="tk-admin-reclaim-subtitle">
                    Admin powers are hidden in this preview mode.
                  </span>
                </span>
              </div>
              <button
                type="button"
                className="tk-admin-reclaim-minimize"
                onClick={() => setShowAdminReclaimNudge(false)}
                title="Minimize admin preview reminder"
                aria-label="Minimize admin preview reminder"
              >
                –
              </button>
            </div>

            <p className="tk-admin-reclaim-copy">
              Change profile back to <strong>Admin</strong> to reclaim your full admin powers.
            </p>

            <div className="tk-admin-reclaim-actions">
              <button
                type="button"
                className="tk-admin-reclaim-primary"
                onClick={handleReclaimAdminRole}
              >
                Reclaim admin role
              </button>
              <button
                type="button"
                className="tk-admin-reclaim-secondary"
                onClick={() => setShowAdminReclaimNudge(false)}
              >
                Keep previewing
              </button>
              <span className="tk-admin-reclaim-role">{activeRole} mode</span>
            </div>
          </div>
        </div>
      )}

      {isAdminPreviewingAnotherRole && !showAdminReclaimNudge && (
        <button
          type="button"
          className="tk-admin-reclaim-tab"
          onClick={() => setShowAdminReclaimNudge(true)}
          title={`Viewing as ${activeRole}. Tap to reclaim admin role.`}
          aria-label={`Viewing as ${activeRole}. Tap to reclaim admin role.`}
        >
          <span aria-hidden="true">🛡️</span>
          <span className="tk-admin-reclaim-tab-role">{activeRole}</span>
        </button>
      )}

      {footballStateError&&page!==PAGE_HOME&&page!==PAGE_WELCOME&&page!==PAGE_VENUE_ENTRY&&<aside role="alert" style={{margin:"12px",padding:"16px",background:"#321c28",color:"#ffe2e2",border:"1px solid #c76e7c",borderRadius:14}}>{footballStateError}</aside>}

      {page === PAGE_WELCOME && (
        <WelcomePage
          nearbyClubRequest={nearbyClubRequest}
          onNearbyClubRequestHandled={() => setNearbyClubRequest(false)}
          onExploreClubs={() => setPage(PAGE_HOME)}
          onExploreLeagues={() => setPage(PAGE_LEAGUE_VENUES)}
          onJoinNearbyClub={(club) => {
            setSelectedHomeClub(buildClubIdentity(club));
            setEntryPageIntent("join-club");
            setPage(PAGE_ENTRY);
          }}
        />
      )}

      {page === PAGE_LEAGUE_VENUES && (
        <LeagueVenuesHub
          onBack={() => setPage(PAGE_WELCOME)}
          onViewVenue={(venue) => {
            setPortalOriginClubId("");
            setSelectedLeagueVenue(venue);
            setPage(PAGE_VENUE_ENTRY);
          }}
        />
      )}

      {page === PAGE_VENUE_ENTRY && (selectedLeagueVenue?.deleted || selectedLeagueVenue?.status === "deleted") && (
        <main className="page"><section className="card">
          <h2>This Field has been archived</h2>
          <button type="button" className="secondary-btn" onClick={() => setPage(PAGE_LEAGUE_VENUES)}>Back to Fields</button>
        </section></main>
      )}
      {page === PAGE_VENUE_ENTRY && !selectedLeagueVenue?.deleted && selectedLeagueVenue?.status !== "deleted" && (
        <>
          <FieldPageFrame
            refereeMode={fieldNav.canAccessSettings===true}
            venue={selectedLeagueVenue}
            page={fieldNav.ready ? fieldNav.page : "entry"}
            onHome={() => {
              if (fieldNav.ready) {
                setFieldNavTarget({page: "landing", id: Date.now()});
              } else {
                setPage(PAGE_LEAGUE_VENUES);
              }
            }}
          >
            <FieldRouteBoundary key={selectedLeagueVenue?.id||"field"} onBack={()=>setPage(PAGE_LEAGUE_VENUES)}>
            <VenueEntryPage
            key={selectedLeagueVenue?.id || "field-entry"}
            venue={selectedLeagueVenue}
            onFieldNavState={setFieldNav}
            onVenueUpdated={updated=>setSelectedLeagueVenue(current=>current?.id===updated?.id?{...current,...updated}:current)}
            fieldNavTarget={fieldNavTarget}
            portalClubIdentity={portalOriginClubId && canAccessPlayerFeatures ? {
              clubId: portalOriginClubId,
              clubName: activeClubName,
              memberId: pageIdentity?.memberId || "",
            } : null}
            onBack={() => fieldNav.refereeLocked
              ? setFieldNavTarget({page:"live",id:Date.now()})
              : portalOriginClubId ? returnFromFieldToClub() : setPage(PAGE_LEAGUE_VENUES)}
          />
          </FieldRouteBoundary>
          </FieldPageFrame>
          {portalOriginClubId && <FieldCurtainReveal key={selectedLeagueVenue?.id} ready={fieldNav.ready} destination={selectedLeagueVenue?.name || "your Field"}/> }

        </>
      )}

      {page === PAGE_HOME && (<>
        <HomePage_HUB
          onOpenVerificationDesk={()=>setAuthorityReview({platform:true})}
          isPracticeMode={isPracticeMode}
          onBackToWelcome={() => setPage(PAGE_WELCOME)}
          identity={identity}
          onRegisterClub={() => {
            window.alert("Club registration wizard is coming next.");
          }}
          onFindClub={() => {
            setNearbyClubRequest(true);
            setPage(PAGE_WELCOME);
          }}
          onViewClub={(club) => {
            setSelectedHomeClub(buildClubIdentity(club || { id: DEFAULT_CLUB_ID }));
            setPage(PAGE_ENTRY);
          }}
          onEnterTurfKings={(club) => {
            setSelectedHomeClub(buildClubIdentity(club || { id: DEFAULT_CLUB_ID }));
            setEntryPageIntent(null);
            setPage(PAGE_ENTRY);
          }}
          onNavigateToEntryPage={(payload) => {
            const club = payload?.club || payload;
            setSelectedHomeClub(buildClubIdentity(club || { id: DEFAULT_CLUB_ID }));
            setEntryPageIntent(payload?.intent || null);
            setPage(PAGE_ENTRY);
          }}
        />
      </>)}

      {page === PAGE_CLUB_CHAT && (
        <ClubChatPage
          exhibitionRoom={exhibition.nextMatch}
          onBack={() => setPage(identity ? PAGE_LANDING : PAGE_ENTRY)}
          activeClubId={activeClubId}
          activeClubName={activeClub?.name || activeClubIdentity?.name || "Club"}
          currentUser={authUser?.firebaseUser || null}
          selectedMember={identity?.clubId === activeClubId && identity?.memberId ? {
            id: identity.memberId, fullName: identity.fullName || "",
            shortName: identity.shortName || "", email: identity.email || "",
            role: identity.role || identity.actingRole || "player",
          } : null}
          nativeOpenRequest={nativeChatOpenRequest}
          onNativeOpenRequestHandled={request => setNativeChatOpenRequest(pending => pending === request ? null : pending)}
          identity={identity}
          isAdminViewer={isAdmin}
        />
      )}

      {page === PAGE_ENTRY && (
        <EntryPage
          isPracticeMode={isPracticeMode}
          identity={identity}
          members={members}
          activeClub={activeClub}
          activeClubId={activeClubId}
          entryPageIntent={entryPageIntent}
          selectedClub={activeClubIdentity}
          onComplete={handleEntryComplete}
          onDevSkipToLanding={() => setPage(PAGE_LANDING)}
          onGoHome={() => setPage(PAGE_HOME)}
          onOpenClubChat={() => setPage(PAGE_CLUB_CHAT)}
          onClubUpdated={(updatedClub) => {
            if (!updatedClub?.id) return;

            setSelectedHomeClub((prev) => {
              const merged = {
                ...(prev || {}),
                ...updatedClub,
              };

              return buildClubIdentity(merged);
            });
          }}
        />
      )}
      {practiceRestrictionModal && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 10000,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "1rem",
            background: "rgba(2, 6, 23, 0.78)",

          }}
        >
          <div
            style={{
              width: "min(520px, 94vw)",
              borderRadius: "26px",
              border: "1px solid rgba(217,70,239,0.55)",
              background:
                "linear-gradient(145deg, rgba(15,23,42,0.98), rgba(30,16,58,0.96))",
              boxShadow:
                "0 0 45px rgba(217,70,239,0.25), 0 0 80px rgba(14,165,233,0.16)",
              color: "white",
              padding: "1.35rem",
              textAlign: "center",
            }}
          >
            <div style={{ fontSize: "3rem", marginBottom: "0.5rem" }}>
              {practiceRestrictionModal.icon}
            </div>

            <h2 style={{ margin: 0, fontSize: "1.65rem" }}>
              {practiceRestrictionModal.title}
            </h2>

            <p style={{ color: "#e5e7eb", lineHeight: 1.55, marginTop: "0.75rem" }}>
              {practiceRestrictionModal.message}
            </p>

            {!practiceRestrictionModal.locked && (
              <div style={{ display: "grid", gap: "0.7rem", marginTop: "1.1rem" }}>
                <button
                  type="button"
                  className="primary-btn"
                  onClick={closePracticeRestriction}
                >
                  {practiceRestrictionModal.buttonLabel || "Got it"}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {showSessionSelector && canChooseSessionMode && page === PAGE_SESSION_SELECTOR && (
        <SessionSelector
          onOfficial={() => {
                  writeSessionModeIntent("official");
                  setPracticeRuntime(null);
                  setSessionMode("official");
                  setShowSessionSelector(false);
                  setPage(PAGE_LANDING);
                }}
          onPractice={async () => {
                  const weeklyPlayTime =
                    activeClubIdentity?.weeklyPlayTime ||
                    activeClubIdentity?.schedule?.weeklyPlayTime ||
                    activeClubIdentity?.schedule?.playTime ||
                    activeClubIdentity?.playTime ||
                    "Wednesdays, 17:30–19:00";

                  if (isInsideClubWeeklyWindow(weeklyPlayTime)) {
                    setOfficialStartWarning({
                      weeklyPlayTime,
                      mode: "practice-during-official",
                    });
                    return;
                  }

                  setPracticeReadyForEntry(false);
                  setPracticeBootstrapping(true);

                  try {
                    // Practice v2 requires Firebase authentication because
                    // the server owns session authorization, credits and
                    // authoritative Practice identity.
                    //
                    // IMPORTANT:
                    // This authentication gate belongs ONLY to Practice.
                    // Official Session behaviour is deliberately untouched.
                    // Practice authentication:
                    // If Firebase Auth has no current user, complete the existing
                    // Google sign-in flow first. The Practice gateway remains the
                    // authoritative security boundary: it reads auth.currentUser,
                    // obtains a fresh Firebase ID token, and the server verifies it.
                    //
                    // Do not depend on React AuthContext propagation here because
                    // AuthContext enrichment may complete after Firebase Auth itself.
                    if (!authUser?.firebaseUser) {
                      await signInWithGoogle();
                    }

                    const runtime = await createPracticeRuntime({
                      clubId: activeClubId,
                    });

                    setCurrentConfirmedLineupSnapshot(null);
                    setConfirmedLineupsByMatchNo({});

                    // Practice v2:
                    // authoritative session + real Official roster +
                    // explicit disposable Practice DataScope.
                    writeSessionModeIntent("practice");
                    setPracticeRuntime(runtime);
                    setSessionMode("practice");
                    setShowSessionSelector(false);

                    /*
                     * Practice is now genuinely ready, but keep the
                     * startup splash visible until the admin/captain
                     * has finished reading it and presses OK.
                     */
                    setPracticeBootstrapping(false);
                    setPracticeReadyForEntry(true);
                  } catch (err) {
                    setPracticeBootstrapping(false);
                    console.error("[PRACTICE V2 START ERROR]", err);

                    showPracticeRestriction(
                      "Practice Session unavailable",
                      err?.message ||
                        "Practice Session could not be started right now. Your Official Session has not been affected.",
                      "⚠️"
                    );
                  }
                }}
        />
      )}

      {page === PAGE_LANDING && (<>
        {!isPracticeMode&&!showExhibitionDesk&&<ClubFieldSeasonInvitation clubId={activeClubId}/>}
        {clubChallengesEnabled && !isPracticeMode && !showExhibitionDesk && authUser?.uid && auth.currentUser?.emailVerified &&
          <ClubChallengeInbox key={`challenge:${activeClubId}:${authUser.uid}`} clubId={activeClubId}
            userId={authUser.uid} promptOnly invitationOpen={challengeInvitationOpen?.clubId === activeClubId ? challengeInvitationOpen : null} onChange={exhibition.refresh} />}
        {showExhibitionDesk &&
          <ExhibitionMatchRuntime key={exhibitionDesk.fixtureId} clubId={activeClubId} fixtureId={exhibitionDesk.fixtureId}
            identity={pageIdentity} viewerOnly={exhibitionDesk.viewerOnly} publicViewer={exhibitionDesk.publicViewer} onClose={() => setExhibitionDesk(null)}
            onGoToStats={() => {setExhibitionDesk(null); handleGoToStats(PAGE_LANDING);}} onChange={exhibition.refresh} />}
        {!isPracticeMode && !showExhibitionDesk && assignedFanm?.uid === authUser?.uid && assignedFanm?.clubId === activeClubId &&
          assignedFanm.fixtures.map(fixture=><button className="secondary-btn" key={fixture.fixtureId} onClick={()=>
            setExhibitionDesk({fixtureId:fixture.fixtureId,clubId:activeClubId,userId:authUser.uid,viewerOnly:fixture.role!=="referee"})}>
            {fixture.role==="referee"?"Referee booth":"Camera match view"} · {fixture.label}
          </button>)}
        {!showExhibitionDesk && footballStateReady && footballLoadedScopeRef.current === footballScopeKey && <LandingPage
          nextExhibition={browsedExhibition}
          onOpenExhibition={(fixtureId, viewerOnly = false) => setExhibitionDesk({fixtureId, clubId: activeClubId, userId: authUser?.uid, viewerOnly})}
          leagueSeasonEntry={isPracticeMode && canManageSquads && (
            <section className="card" aria-label="Practice paths">
              <h3>Choose a Practice path</h3>
              <p>{isCompanyClub ? "Company-funded Club · no personal payments" : "Community Club"}</p>
              <div className="actions-row">
                <button type="button" className="secondary-btn" aria-pressed={matchType === MATCH_TYPE.FRIENDLY}
                  onClick={() => handleSetMatchType(MATCH_TYPE.FRIENDLY)}>Friendly</button>
                <button type="button" className="secondary-btn" aria-pressed={matchType === MATCH_TYPE.LEAGUE}
                  onClick={() => handleSetMatchType(MATCH_TYPE.LEAGUE)}>Mini-League</button>
                <button type="button" className="secondary-btn" onClick={() => setPage(PAGE_CLUB_LEAGUE_SEASON)}>Enter a Field League</button>
              </div>
            </section>
          )}
          activeClub={activeClubIdentity}
          activeClubId={activeClubId}
          activeClubName={activeClubName}
          clubIdentity={activeClubIdentity}
          onEnterField={(field) => {
            if(!canAccessPlayerFeatures)return;
            setPortalOriginClubId(activeClubId);
            setSelectedLeagueVenue(field);
            setPage(PAGE_VENUE_ENTRY);
          }}
          onExploreFields={() => {
            setPortalOriginClubId("");
            setPage(PAGE_LEAGUE_VENUES);
          }}
          teams={browseMatchType === MATCH_TYPE.FRIENDLY ? getActiveFriendlyTeams(fiveVFiveTeams) : teams}
          currentMatchNo={activeMatchNo}
          currentMatch={effectiveLiveMatch}
          publishedMatchType={publishedMatchType}
          previewIsUpcoming={nextMatchReadiness.ready && browseMatchType === effectiveNextMode}
          previewHasBooking={nextMatchReadiness.ready}
          matchReadiness={isPracticeMode||isCompanyClub?null:nextMatchReadiness}
          configuredGameFormat={regularClubGameFormat(regularFormatState,publishedMatchType)}
          miniLeagueHasSetup={(teams || []).filter(team => (team.players || []).length > 0).length >= 3 || Boolean(latestClubMatch({mode:MATCH_TYPE.LEAGUE,seasons:safeV2ForStats?.seasons||[],results,leagueHistory:matchDayHistory}))}
          latestMatch={latestClubMatch({
            mode: browseMatchType,
            seasons: safeV2ForStats?.seasons || [],
            results, leagueHistory: matchDayHistory, friendlyHistory: friendlyMatchDayHistory,
            teams: browseMatchType === MATCH_TYPE.FRIENDLY ? getActiveFriendlyTeams(fiveVFiveTeams) : teams,
          })}
          upcomingDateLabel={matchDateLabel(
            (hasLiveMatch || continuingMiniLeagueDay) && liveMatchDraft?.startedAtISO
              ? liveMatchDraft.startedAtISO
              : nextSignupWeek?.kickoffMs
          )}
          results={fullResults}
          streaks={streaks}
          hasLiveMatch={hasLiveMatch}
          matchType={browseMatchType}
          onBrowseMatchType={browseClubMode}
          gameFormat={gameFormat}
          matchSeconds={matchSeconds}
          defaultMatchSeconds={defaultMatchSeconds}
          onUpdateMatchSeconds={handleUpdateMatchSeconds}
          durationSwitchLocked={hasLiveMatch || running}
          activeTeamIds={normalizedActiveTeamIds}
          matchMode={matchMode}
          scheduledTarget={scheduledTarget}
          scheduledFixtures={scheduledFixtures}
          smartOffset={smartOffset}
          smartTarget={smartTarget}
          onUpdatePairing={handleUpdatePairing}
          startGate={clubStartGate}
          blockedStartAttempts={clubBlockedStarts}
          onBlockedStart={()=>setClubBlockedStarts(n=>n+1)}
          endDayAttention={clubEndDayAttention}
          onStartMatch={handleStartMatch}
          onSetMatchType={handleSetMatchType}
          onForceSetMatchType={handleForceSetMatchType}
          onSetGameFormat={handleSetGameFormat}
          formatSwitchLocked={hasRecordedMatchDayState}
          gameFormatChangeBlocked={gameFormatChangeBlocked}
          onSetMatchMode={handleSetMatchMode}
          onGenerateScheduledPlan={handleGenerateScheduledPlan}
          onUpdateSmartOffset={handleUpdateSmartOffset}
          onGoToStats={() => handleGoToStats(PAGE_LANDING)}
          onOpenBackupModal={openBackupModal}
          onOpenEndSeasonModal={handleRequestEndSeason}
          onGoToLiveAsSpectator={handleGoToLiveAsSpectator}
          onGoToFormations={handleGoToFormations}
          onGoToNews={() => setPage(PAGE_NEWS)}
          onGoToHighlights={handleGoToViewHighlights}
          onOpenHighlightsCamera={handleOpenHighlightsCamera}
          onGoToEntryDev={handleChangeProfile}
          onGoToPayments={handleGoToMatchSignup}
          companyBookings={isCompanyClub}
          identity={pageIdentity}
          activeRole={activeRole}
          isAdmin={isAdmin}
          isCaptain={isCaptain}
          isPlayer={isPlayer}
          isSpectator={isSpectator}
          canStartMatch={canStartMatch}
          hasRecordedMatchDayState={hasRecordedMatchDayState}
          onReady={() => setLandingVisualReady(true)}
        />}
      </>)}

      {page === PAGE_CLUB_LEAGUE_SEASON && !isPracticeMode && (
        <ClubLeagueSeasonPage
          key={activeClubId}
          clubId={activeClubId}
          playerPhotosByName={effectivePlayerPhotosByName}
          activeRole={activeRole}
          identity={pageIdentity}
          onOpenField={(field) => {
            setPortalOriginClubId(activeClubId);
            setSelectedLeagueVenue(field);
            setPage(PAGE_VENUE_ENTRY);
          }}
          onBack={() => setPage(PAGE_MATCH_SIGNUP)}
        />
      )}

      {isCompanyClub && !isPracticeMode && canAccessMatchSignup && [PAGE_MATCH_SIGNUP,PAGE_PAYMENT].includes(page) &&
        <CompanyWeeklySignup leagueSeasonEntry={!isPracticeMode && <ClubLeagueSeasonEntry key={activeClubId} clubId={activeClubId} onOpen={() => setPage(PAGE_CLUB_LEAGUE_SEASON)}/>} key={activeClubId} clubId={activeClubId} isPracticeMode={isPracticeMode} onBack={handleBackToLanding}/>}
      {page===PAGE_MATCH_SIGNUP&&(!footballStateReady||footballLoadedScopeRef.current!==footballScopeKey)&&<p role="status">Opening this Club’s signup…</p>}
      {page === PAGE_MATCH_SIGNUP && footballStateReady && footballLoadedScopeRef.current===footballScopeKey && canAccessMatchSignup && (!isCompanyClub || isPracticeMode) && (
        <BookingPageBoundary key={activeClubId} onBack={() => setPage(PAGE_LANDING)}>
        <MatchSignupPage
          initialMatchDayId={signupInvitationFocus?.clubId===activeClubId?signupInvitationFocus.matchDayId:''}
          leagueSeasonEntry={!isPracticeMode && <ClubLeagueSeasonEntry key={activeClubId} clubId={activeClubId} onOpen={() => setPage(PAGE_CLUB_LEAGUE_SEASON)}/>}
          exhibition={exhibition}
          clubModeLabel={matchType===MATCH_TYPE.LEAGUE?"Mini-league":"Friendly"}
          gameFormat={gameFormat}
          identity={pageIdentity}
          activeRole={activeRole}
          currentUser={null}
          teams={teams}
          activeSeasonId={activeSeasonId}
          activeClub={activeClub}
          activeClubId={activeClubId}
          isPracticeMode={isPracticeMode}
          practiceSessionId={practiceRuntime?.practiceSessionId || null}
          dataScope={footballDataScope}
          playerPhotosByName={effectivePlayerPhotosByName}
          onBack={() => setPage(PAGE_LANDING)}
          onProceedToPayment={handleProceedToPayment}
          practiceCompanyFunding={isPracticeMode && isCompanyClub}
          initialTicketOpen={nativeTicketOpenRequest}
        />
        </BookingPageBoundary>
      )}

      {page === PAGE_MATCH_SIGNUP && !canAccessMatchSignup && (
        <EntryPage
          isPracticeMode={isPracticeMode}
          identity={identity}
          members={members}
          selectedClub={activeClubIdentity}
          onComplete={handleEntryComplete}
          onDevSkipToLanding={() => setPage(PAGE_LANDING)}
          onGoHome={() => setPage(PAGE_HOME)}
        />
      )}

      {page===PAGE_PAYMENT&&paymentContext?.purpose==="exhibition"&&!isPracticeMode&&<ExhibitionPaymentPage
        key={`${activeClubId}:${authUser?.uid}:${paymentContext.fixtureId}`} clubId={activeClubId} fixtureId={paymentContext.fixtureId}
        onBack={handleBackFromPayment} onDone={()=>{exhibition.refresh().catch(()=>{});setPage(PAGE_MATCH_SIGNUP);}}/>}
      {page === PAGE_PAYMENT && paymentContext?.purpose!=="exhibition" && (!isCompanyClub || isPracticeMode) && (
        <PaymentPage
          identity={pageIdentity}
          activeRole={activeRole}
          activeSeasonId={activeSeasonId}
          paymentContext={paymentContext}
          practiceCompanyFunding={isPracticeMode && isCompanyClub}
          activeClubId={activeClubId}
          isPracticeMode={isPracticeMode}
          practiceSessionId={practiceRuntime?.practiceSessionId || null}
          dataScope={footballDataScope}
          isAdmin={isAdmin}
          isCaptain={isCaptain}
          onBack={handleBackFromPayment}
          onDone={() => {
            if (isPracticeMode) setGuidePaidSession(clubMatchGuideKey);
            setPage(PAGE_MATCH_SIGNUP);
          }}
        />
      )}

      {page === PAGE_MIGRATION && (
        <MigrationPage onBack={() => setPage(PAGE_LANDING)} />
      )}

      {page === PAGE_LIVE && (
        <LiveMatchPage
          activeSeasonId={activeSeasonId}
          matchSeconds={matchSeconds}
          secondsLeft={secondsLeft}
          timeUp={timeUp}
          running={running}
          teams={pendingMatchStartContext?.teams || teams}
          fiveVFiveTeams={pendingMatchStartContext?.fiveVFiveTeams || getActiveFriendlyTeams(fiveVFiveTeams)}
          currentMatchNo={pendingMatchStartContext?.matchNo || activeMatchNo}
          currentMatch={pendingMatchStartContext?.currentMatch || effectiveLiveMatch}
          currentEvents={currentEvents}
          results={results}
          identity={pageIdentity}
          activeRole={activeRole}
          isAdmin={isAdmin}
          isCaptain={isCaptain}
          canControlMatch={canControlCurrentLiveMatch}
          refereeDeviceId={refereeDeviceId}
          liveMatchController={activeLiveController}
          liveMatchTakeoverRequest={liveMatchDraft?.takeoverRequest || null}
          canControlCurrentLiveMatch={canControlCurrentLiveMatch}
          onTakeOverLiveMatch={handleTakeOverLiveMatch}
          onRequestTakeOverLiveMatch={handleRequestTakeOverLiveMatch}
          onAcceptTakeoverRequest={handleAcceptTakeoverRequest}
          onRejectTakeoverRequest={handleRejectTakeoverRequest}
          pendingMatchStartContext={pendingMatchStartContext}
          matchType={pendingMatchStartContext?.matchType || matchType}
          gameFormat={resolveGameFormat(
            pendingMatchStartContext?.gameFormat,
            liveMatchDraft?.status === "running" ? liveMatchDraft.gameFormat : null,
            gameFormat
          )}
          onUpdateMatchSeconds={handleUpdateMatchSeconds}
          expectedEndAtISO={
            (pendingMatchStartContext?.matchType || matchType) ===
            MATCH_TYPE.FRIENDLY
              ? liveMatchDraft?.expectedEndAtISO || null
              : null
          }
          scheduledFinishAtISO={
            (pendingMatchStartContext?.matchType || matchType) ===
            MATCH_TYPE.FRIENDLY
              ? liveMatchDraft?.scheduledFinishAtISO || null
              : null
          }
          onUpdateExpectedEndTime={
            (pendingMatchStartContext?.matchType || matchType) ===
            MATCH_TYPE.FRIENDLY
              ? handleUpdateLiveFinishTime
              : null
          }
          rotationReminderMode={liveMatchDraft?.rotationReminderMode || "off"}
          rotationReminderConfigured={Boolean(
            liveMatchDraft?.rotationReminderUpdatedAtISO
          )}
          onUpdateRotationReminder={handleUpdateRotationReminder}
          redCardRule={liveMatchDraft?.redCardRule || "permanent"}
          onUpdateRedCardRule={handleUpdateRedCardRule}
          matchTeamColorOverrides={
            liveMatchDraft?.matchTeamColorOverrides || {}
          }
          onUpdateMatchTeamColorOverride={
            handleUpdateMatchTeamColorOverride
          }
          onResetMatchTeamColorOverrides={
            handleResetMatchTeamColorOverrides
          }
          confirmedLineupSnapshot={currentConfirmedLineupSnapshot}
          confirmedLineupsByMatchNo={confirmedLineupsByMatchNo}
          playerPhotosByName={effectivePlayerPhotosByName}
          activeClubId={footballStateClubId}
          dataScope={footballDataScope}
          activeClub={activeClub}
          onConfirmPreMatchLineups={handleConfirmPreMatchLineups}
          onCancelPreMatchLineups={handleCancelPreMatchLineups}
          onAddEvent={handleAddEvent}
          onDeleteEvent={handleDeleteEvent}
          onUndoLastEvent={handleUndoLastEvent}
          onConfirmEndMatch={handleConfirmEndMatch}
          onBackToLanding={handleDiscardMatchAndBack}
          onGoToStats={() => handleGoToStats(PAGE_LIVE)}
          onOpenHighlightsCamera={handleOpenHighlightsCamera}
          currentVideoHighlightsMatchId={liveVideoHighlightsMatchId}
          videoHighlightsClubId={activeClubId || DEFAULT_CLUB_ID}
        />
      )}

      {page === PAGE_SPECTATOR && (
        <SpectatorPage
          playerPhotosByName={effectivePlayerPhotosByName}
          completedMatchView={selectedClubView?.match||null}
          teams={matchType === MATCH_TYPE.FRIENDLY ? getActiveFriendlyTeams(fiveVFiveTeams) : teams}
          currentMatchNo={activeMatchNo}
          currentMatch={effectiveLiveMatch}
          currentEvents={currentEvents}
          results={results}
          matchType={selectedClubView?.mode||matchType}
          activeClubId={activeClubId}
          dataScope={footballDataScope}
          activeSeasonId={activeSeasonId}
          matchDaySpectatorSnapshot={
            liveMatchDraft?.status === "completed"
              ? liveMatchDraft?.spectatorSnapshot || null
              : null
          }
          nextMatchDaySchedule={
            activeClubIdentity?.weeklyPlayTime ||
            activeClubIdentity?.schedule?.weeklyPlayTime ||
            activeClubIdentity?.schedule?.playTime ||
            activeClubIdentity?.playTime ||
            ""
          }
          upcomingMatch={effectiveLiveMatch}
          isInsideMatchDayWindow={isInsideClubWeeklyWindow(
            activeClubIdentity?.weeklyPlayTime ||
            activeClubIdentity?.schedule?.weeklyPlayTime ||
            activeClubIdentity?.schedule?.playTime ||
            activeClubIdentity?.playTime ||
            ""
          )}
          hasUpcomingMatch={
            matchMode !== "scheduled_target" ||
            hasPendingScheduledFixture
          }
          videoHighlightsClubId={activeClubId || DEFAULT_CLUB_ID}
          onBackToLanding={handleBackToLanding}
        />
      )}

      {page === PAGE_STATS && (
        <StatsPage
          exhibitionResults={(exhibition.mediaFixtures || []).filter((fixture) => fixture.status === "completed")}
          teams={teams}
          friendlyTeams={
            isPracticeMode ? teams : getActiveFriendlyTeams(fiveVFiveTeams)
          }
          fiveVFiveTeams={getActiveFriendlyTeams(fiveVFiveTeams)}
          gameFormat={gameFormat}
          results={results}
          allEvents={allEvents}
          archivedResults={archivedResultsFromHistory}
          archivedEvents={archivedEventsFromHistory}
          cameFromLive={statsReturnPage === PAGE_LIVE}
          onBack={() =>
            statsReturnPage === PAGE_LIVE
              ? handleBackToLive()
              : handleBackToLanding()
          }
          onGoToPlayerCards={() => {
            if (isRefereeStatsView) {
              openRefereeLockModal();
              return;
            }
            setPage(PAGE_PLAYER_CARDS);
          }}
          onGoToPeerReview={() => {
            if (isRefereeStatsView) {
              openRefereeLockModal();
              return;
            }
            setPage(PAGE_PEER_REVIEW);
          }}
          members={footballMembers}
          activeSeasonId={USE_V2 ? safeV2ForStats?.activeSeasonId : null}
          seasons={USE_V2 ? safeV2ForStats?.seasons || [] : []}
          playerPhotosByName={effectivePlayerPhotosByName}
          matchDayHistory={matchDayHistory || []}
          friendlyMatchDayHistory={friendlyMatchDayHistory || []}
          onDeleteSavedMatch={handleDeleteSavedMatch}
          onUpdateSavedEvent={handleUpdateSavedEvent}
          onDeleteSavedEvent={handleDeleteSavedEvent}
          onAddSavedEvent={handleAddSavedEvent}
          onRedistributeFriendlyDefensiveBlocks={
            handleRedistributeFriendlyDefensiveBlocks
          }
          onDeleteCurrentEmptySeason={handleDeleteCurrentEmptySeason}
          canPreviewPreviousSeasonUI={canPreviewPreviousSeasonUI}
          isAdmin={isAdmin}
          identity={pageIdentity}
          matchType={browseMatchType}
          isPracticeMode={isPracticeMode}
          dataScope={footballDataScope}
        />
      )}

      {isCompanyClub&&page === PAGE_SHOP&&<main className="page"><section className="card"><h2>Company-funded football</h2><p>Your company covers approved games and merchandise. Players and captains do not pay personally.</p><p>Company merchandise ordering is not available yet. You can accept your Field season invitation and confirm availability now.</p><button className="secondary-btn" onClick={handleBackToLanding}>Back to Club</button></section></main>}
      {page === PAGE_SHOP && !isCompanyClub && <KitShopPage canManageShop={Boolean(authUser?.emailVerified&&["admin","captain"].includes(String(pageIdentity?.role||activeRole||"").toLowerCase()))} clubId={activeClubId} key={`shop:${activeClubId}:${authUser?.uid || "guest"}`} preferredColor={shopPreference} canCreatePoll={Boolean(authUser && !authUser.isAnonymous && pageIdentity && ["admin","captain"].includes(String(pageIdentity.role||"").toLowerCase()))} onCreatePoll={(merchandiseId)=>{setShopPollDraft({clubId:activeClubId,merchandiseId,requestId:Date.now()});setPage(PAGE_NEWS);window.scrollTo(0,0);}} club={{...activeClubIdentity?.raw,name:activeClubName,logoUrl:activeClubIdentity?.logoUrl}} isPracticeMode={isPracticeMode} onBack={handleBackToLanding}/>}
      {page === PAGE_PLAYER_PROFILE && !canAccessPlayerFeatures && <main className="page"><section className="card"><h1>Player Profile</h1><p>Enter your club as a verified player to open your profile. Spectator mode does not use player details.</p><button type="button" className="primary-btn" onClick={()=>setPage(PAGE_ENTRY)}>Go to club sign-in</button><button type="button" className="secondary-btn" onClick={handleBackToLanding}>Back to Home</button></section></main>}
      {page === PAGE_PLAYER_PROFILE && canAccessPlayerFeatures && (
        <PlayerProfilePage
          key={`${activeClubId}:${authUser?.uid || "guest"}`}
          clubId={activeClubId}
          clubName={activeClubName}
          clubLogo={activeClubIdentity?.logoUrl || activeClubIdentity?.logo || ""}
          identity={pageIdentity}
          currentTeams={matchType === MATCH_TYPE.FRIENDLY ? getActiveFriendlyTeams(fiveVFiveTeams) : teams}
          activeRole={activeRole}
          user={authUser}
          isPracticeMode={isPracticeMode}
          onBack={handleBackToLanding}
          onOpenShop={shopReleased&&authUser?.emailVerified&&["admin","captain"].includes(String(pageIdentity?.role||activeRole||"").toLowerCase())?color=>{setShopPreference(color||"");setPage(PAGE_SHOP);}:undefined}
          onProfileUpdated={patch => {
            if(patch.photoUrl)setNavPlayerPortrait({key:navPortraitKey,photo:patch.photoUrl});
            setIdentity(previous =>
              previous?.memberId === patch.memberId
                ? {...previous, ...patch}
                : previous
            );
          }}
        />
      )}

      {page === PAGE_VIEW_HIGHLIGHTS && !isPracticeMode && (
        <VideoHighlightsPage
          initialMatchFilter={highlightNightFocus}
          fixtureResults={[...clubHighlightResults(safeV2ForStats?.seasons || []), ...(exhibition.mediaFixtures || [])]}
          sharedExhibitionClips={sharedExhibitionVideos?.scope === exhibitionVideoScope ? sharedExhibitionVideos.clips : []}
          matchId={liveMatchDraft?.videoHighlightsMatchId || currentVideoHighlightsMatchId}
          activeClubId={activeClubId}
          identity={pageIdentity}
          activeRole={activeRole}
          isAdmin={isAdmin}
          isCaptain={isCaptain}
          isPlayer={isPlayer}
          members={footballMembers}
          teams={browseMatchType === MATCH_TYPE.FRIENDLY ? getActiveFriendlyTeams(fiveVFiveTeams) : teams}
          friendlyTeams={
            isPracticeMode ? teams : getActiveFriendlyTeams(fiveVFiveTeams)
          }
          currentMatch={effectiveLiveMatch}
          matchType={browseMatchType}
          gameFormat={gameFormat}
          activeSeasonId={activeSeasonId}
          currentMatchNo={activeMatchNo}
          currentMatchDayHighlights={currentMatchDayHighlights}
          votesByUser={highlightVotesByUser}
          onUploadHighlight={handleUploadHighlight}
          onVotesChange={async (nextVotes) => {
            setHighlightVotesByUser(nextVotes);

            const userId =
              String(
                pageIdentity?.memberId ||
                  pageIdentity?.playerId ||
                  pageIdentity?.email ||
                  pageIdentity?.shortName ||
                  pageIdentity?.fullName ||
                  pageIdentity?.displayName ||
                  ""
              )
                .trim()
                .toLowerCase();

            if (
              !isPracticeMode &&
              userId &&
              currentVideoHighlightsMatchId
            ) {
              try {
                await VideoHighlightsRepository.saveHighlightVotesToFirebase({
                  matchId: currentVideoHighlightsMatchId,
                  userId,
                  votes: nextVotes?.[userId] || {},
                });
              } catch (error) {
                console.error("[TK HIGHLIGHTS] Failed to save highlight votes:", error);
              }
            }
          }}
          onHighlightsSelectionChange={setHighlightArchiveSelection}
          onBack={handleBackToLanding}
          onAttachHighlightToClubChat={(highlight) => {
            window.dispatchEvent(new CustomEvent("fanm_attach_highlight_to_chat", {
              detail: {
                id: highlight.id || highlight.clipId || highlight.highlightId || "",
                title: highlight.title || "Club highlight",
                label: highlight.label || highlight.title || "Goal clip",
                playerName: highlight.playerName || highlight.goalScorer || highlight.scorer || "",
                scorerName: highlight.scorerName || highlight.playerName || highlight.goalScorer || highlight.scorer || "",
                teamName: highlight.teamName || "",
                matchDayId: highlight.matchDayId || highlight.matchdayId || "",
                mediaUrl: highlight.mediaUrl || highlight.videoUrl || highlight.downloadUrl || highlight.fileUrl || "",
                type: highlight.normalizedType || highlight.type || highlight.tag || "highlight",
              },
            }));
          }}
        />
      )}


      {page === PAGE_NEWS && (
        <NewsPage
          matchType={matchType}
          teams={teams}
          results={fullResults}
          allEvents={fullEvents}
          currentResults={results}
          currentEvents={currentEvents}
          matchDayHistory={matchDayHistory}
          playerPhotosByName={effectivePlayerPhotosByName}
          identity={pageIdentity}
          yearEndAttendance={yearEndAttendance}
          onUpdateYearEndAttendance={(nextList) =>
            updateState((prev) => {
              if (USE_V2) {
                const safePrev = ensureV2StateShape(prev);
                return { ...safePrev, yearEndAttendance: nextList };
              }
              return { ...prev, yearEndAttendance: nextList };
            })
          }
          onGoToSignIn={() => setPage(PAGE_ENTRY)}
          onBack={handleBackToLanding}
          members={members}
          activeClub={activeClub}
          activeClubId={activeClubId}
          isPracticeMode={isPracticeMode}
          practiceSessionId={practiceRuntime?.practiceSessionId || null}
          dataScope={footballDataScope}
          initialPollOpen={nativePollOpenRequest}
          initialMerchandisePoll={shopPollDraft}
          onMerchandisePollConsumed={()=>setShopPollDraft(null)}
        />
      )}

      {page === PAGE_PLAYER_CARDS && (
        <PlayerCardPage
          teams={matchType === MATCH_TYPE.FRIENDLY ? getActiveFriendlyTeams(fiveVFiveTeams) : teams}
          matchHistory={
            matchType === MATCH_TYPE.FRIENDLY
              ? friendlyMatchDayHistory
              : matchDayHistory
          }
          allEvents={
            matchType === MATCH_TYPE.FRIENDLY
              ? archivedFriendlyEventsFromHistory
              : fullSeasonEventsForStats
          }
          archivedEvents={
            matchType === MATCH_TYPE.FRIENDLY
              ? currentEvents
              : []
          }
          peerRatingsByPlayer={peerRatingsByPlayer}
          playerPhotosByName={effectivePlayerPhotosByName}
          activeSeasonId={USE_V2 ? safeV2ForStats?.activeSeasonId : null}
          activeMatchType={matchType}
          matchType={matchType}
          gameFormat={gameFormat}
          activeSeasonNo={USE_V2 ? activeSeasonNo : null}
          activeClub={activeClub}
          activeClubId={activeClubId}
          isPracticeMode={isPracticeMode}
          dataScope={footballDataScope}
          finalPlayerCardSnapshot={
            USE_V2
              ? (() => {
                  const seasons = Array.isArray(safeV2ForStats?.seasons)
                    ? safeV2ForStats.seasons
                    : [];
                  const activeIndex = seasons.findIndex(
                    (season) =>
                      String(season?.seasonId || "") ===
                      String(safeV2ForStats?.activeSeasonId || "")
                  );

                  return activeIndex > 0
                    ? seasons[activeIndex - 1]?.finalPlayerCardSnapshot || null
                    : null;
                })()
              : null
          }
          onBack={() => setPage(PAGE_STATS)}
        />
      )}

      {page === PAGE_PEER_REVIEW &&
        activeRole !== "spectator" && (
        <PeerReviewPage
          teams={peerReviewTeams}
          appearanceHistory={[...(matchDayHistory||[]),...(friendlyMatchDayHistory||[])]}
          playerPhotosByName={effectivePlayerPhotosByName}
          identity={pageIdentity}
          activeSeasonId={USE_V2 ? safeV2ForStats?.activeSeasonId : null}
          activeClub={activeClub}
          activeClubId={activeClubId}
          isPracticeMode={isPracticeMode}
          dataScope={footballDataScope}
          onBack={() => setPage(PAGE_STATS)}
        />
      )}

      {page === PAGE_SQUADS && (
        <SquadsPage
          exhibition={exhibition}
          exhibitionCandidate={browsedExhibition}
          exhibitionUserId={authUser?.uid}
          key={`squads-${activeSeasonId || "no-season"}-${
            practiceScopedSeasonReady ? "ready" : "loading"
          }`}
          teams={formationTeams}
          fiveVFiveTeams={formationFiveVFiveTeams}
          onUpdateTeams={handleUpdateTeams}
          onMatchNumberChange={saveConfirmedPlayerNumber}
          onUpdateFiveVFiveTeams={handleUpdateFiveVFiveTeams}
          onBack={() => setPage(PAGE_FORMATIONS)}
          identity={pageIdentity}
          isAdmin={isAdmin}
          activeRole={activeRole}
          matchType={matchType}
          gameFormat={gameFormat}
          activeClub={activeClub}
          activeClubId={activeClubId}
          isPracticeMode={isPracticeMode}
          dataScope={footballDataScope}
          activeTeamIds={normalizedActiveTeamIds}
          onUpdateActiveTeamIds={handleUpdateActiveTeamIds}
          activeSeasonId={USE_V2 ? safeV2ForStats?.activeSeasonId : null}
          seasonNo={USE_V2 ? activeSeasonNo : null}
          matchDayHistory={matchDayHistory || []}
          onSquadPreviewEditingChange={setSquadsAdminPreviewOpen}
          onPracticeEligibility={setGuideEligibility}
          onPracticeSquadsSaved={() => setGuideSquadSession(clubMatchGuideKey)}
        />
      )}

      {page === PAGE_PLAYER_MENTALITIES && (
        <PlayerMentalitiesPage
          activeClubId={activeClubId}
          activeClub={activeClub}
          identity={pageIdentity}
          isPracticeMode={isPracticeMode}
          playerPhotosByName={effectivePlayerPhotosByName}
          teams={
            matchType === MATCH_TYPE.FRIENDLY
              ? formationFiveVFiveTeams
              : formationTeams
          }
          matchType={matchType}
          onBack={handleBackToLanding}
        />
      )}

      {page === PAGE_FORMATIONS && (
        <FormationsPage
          exhibitionCandidate={browsedExhibition}
          exhibitionCalendarLoading={!canManageSquads && exhibition.loading}
          canManageExhibition={canManageSquads}
          canEditNumbers={canManageSquads}
          onNumberChange={saveConfirmedPlayerNumber}
          teams={formationTeams}
          fiveVFiveTeams={formationFiveVFiveTeams}
          currentMatch={effectiveLiveMatch}
          currentEvents={currentEvents}
          allEvents={allEvents}
          results={results}
          friendlyMatchDayHistory={friendlyMatchDayHistory || []}
          playerPhotosByName={effectivePlayerPhotosByName}
          identity={pageIdentity}
          activeClub={activeClub}
          activeClubId={activeClubId}
          isPracticeMode={isPracticeMode}
          practiceSessionId={practiceRuntime?.practiceSessionId || null}
          onBack={handleBackToLanding}
          matchType={browseMatchType}
          gameFormat={gameFormat}
          activeTeamIds={normalizedActiveTeamIds}
        />
      )}

      {cameraLaunchPending && (
        <div
          className="fanm-camera-launch-splash"
          role="status"
          aria-live="assertive"
          aria-label="Launching Highlights Camera"
        >
          <div className="fanm-camera-launch-orb fanm-camera-launch-orb-one" />
          <div className="fanm-camera-launch-orb fanm-camera-launch-orb-two" />

          <div className="fanm-camera-launch-content">
            <div className="fanm-camera-launch-kicker">
              FANM Highlights Camera
            </div>

            <div className="fanm-camera-lens" aria-hidden="true">
              <div className="fanm-camera-lens-inner">
                <span />
              </div>
              <i />
            </div>

            <h2>Preparing your camera</h2>

            <p>
              Securing the live fixture and opening the Highlights Camera.
            </p>

            <div className="fanm-camera-launch-loader" aria-hidden="true">
              <span />
            </div>

            <small>Connecting to the match…</small>
          </div>
        </div>
      )}

      {cameraInstallPrompt && (
        <div className="modal-backdrop" style={{ zIndex: 10080 }}>
          <div
            className="modal"
            style={{
              maxWidth: "520px",
              width: "92vw",
              padding: isBackupModalMobile ? "1.05rem" : "1.25rem",
              border: "1px solid rgba(56,189,248,0.38)",
              background:
                "radial-gradient(circle at top, rgba(56,189,248,0.18), rgba(2,6,23,0.98) 58%)",
              boxShadow: "0 22px 60px rgba(0,0,0,0.55), 0 0 34px rgba(56,189,248,0.12)",
            }}
          >
            <div style={{ textAlign: "center", marginBottom: "0.85rem" }}>
              <div
                style={{
                  width: "76px",
                  height: "76px",
                  borderRadius: "999px",
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: "2.65rem",
                  background: "rgba(56,189,248,0.14)",
                  border: "1px solid rgba(125,211,252,0.34)",
                  boxShadow: "0 0 24px rgba(56,189,248,0.18)",
                }}
              >
                📹
              </div>
              <h3 style={{ margin: "0.65rem 0 0.25rem", color: "#bae6fd" }}>
                Install Camera App
              </h3>
              <p style={{ margin: 0, fontWeight: 800 }}>
                Record this live match as a 5-Asides Near Me recording device.
              </p>
            </div>

            <div
              style={{
                padding: "0.9rem",
                borderRadius: "1rem",
                border: "1px solid rgba(56,189,248,0.24)",
                background: "rgba(15,23,42,0.58)",
                marginBottom: "1rem",
                lineHeight: 1.5,
              }}
            >
              <p style={{ marginTop: 0, fontWeight: 900 }}>
                The camera app did not open automatically.
              </p>
              <p style={{ margin: "0.45rem 0" }}>
                Install it once, then tap the lens button again. The app will open directly into this match and ask you to confirm that your phone is recording.
              </p>
              <p style={{ margin: "0.65rem 0 0", color: "#bae6fd" }}>
                Match link prepared: <strong>{cameraInstallPrompt.payload?.currentVideoHighlightsMatchId || "current match"}</strong>
              </p>
            </div>

            <div
              className="actions-row"
              style={{
                display: "grid",
                gridTemplateColumns: "auto 1fr",
                gap: "0.75rem",
                alignItems: "center",
                marginTop: "1rem",
              }}
            >
              <button className="secondary-btn" type="button" onClick={handleCloseCameraInstallPrompt}>
                Not now
              </button>
              <button className="secondary-btn" type="button" onClick={handleRetryOpenHighlightsCamera}>
                Try open again
              </button>
              <a
                className="primary-btn"
                href={cameraInstallPrompt.installUrl}
                download
                style={{
                  gridColumn: isBackupModalMobile ? "auto" : "1 / -1",
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  textDecoration: "none",
                  background:
                    "linear-gradient(135deg, rgba(14,165,233,0.98), rgba(56,189,248,0.92))",
                  border: "1px solid rgba(125,211,252,0.42)",
                  color: "#020617",
                  fontWeight: 950,
                }}
              >
                Download Camera App APK
              </a>
            </div>
          </div>
        </div>
      )}

      {clubDayRecap&&canStartMatch&&page!==PAGE_VENUE_ENTRY&&<div className="modal-backdrop"><div className="modal" role="dialog" aria-modal="true" aria-label="Match day complete">
        <h3>{clubDayRecap.automatic?'Match day closed automatically':'Match day complete'}</h3>
        <ClubMatchDaySummary day={clubDayRecap.day} rows={clubDayRecap.rows}/>
        <button type="button" className="primary-btn" onClick={()=>{if(clubDayRecap.key)try{localStorage.setItem(clubDayRecap.key,'seen');}catch{}setClubDayRecap(null);}}>Got it</button>
      </div></div>}
      {showBackupModal && (
        <div className="modal-backdrop">
          <div
            className="modal"
            style={{
              maxWidth: "780px",
              width: isBackupModalMobile ? "94vw" : "95vw",
              maxHeight: "92vh",
              padding: 0,
              boxSizing: "border-box",
              overflow: "hidden",
              display: "flex",
              flexDirection: "column",
            }}
          >
            <div
              style={{
                padding: isBackupModalMobile ? "1rem 1rem 0.75rem" : "1.25rem 1.35rem 0.85rem",
                flexShrink: 0,
              }}
            >
              <h3 style={{ marginBottom: "0.45rem" }}>End Match Day</h3>
              <ClubMatchDaySummary day={openClubDayId} rows={openClubDayRows}/>
              <p
                style={{
                  marginTop: 0,
                  marginBottom: 0,
                  maxWidth: "560px",
                  lineHeight: 1.45,
                }}
              >
                Save the match day to the server and clear the live board. Attendance is auto-filled; review it only when needed.
              </p>

              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "0.55rem",
                  marginTop: "0.75rem",
                }}
              >
                <button
                  type="button"
                  className="secondary-btn"
                  onClick={() => {
                    setShowAttendanceAudit((prev) => !prev);
                    setShowAttendanceInfo(false);
                  }}
                  style={{
                    width: "fit-content",
                    padding: "0.45rem 0.85rem",
                    borderRadius: "999px",
                    borderColor: "rgba(56,189,248,0.42)",
                    color: "#bae6fd",
                    fontWeight: 850,
                  }}
                >
                  {showAttendanceAudit ? "Hide attendance" : "Attendance"}
                </button>

                {showAttendanceAudit && (
                  <button
                    type="button"
                    onClick={() => setShowAttendanceInfo((prev) => !prev)}
                    aria-label="Explain attendance"
                    style={{
                      width: "34px",
                      height: "34px",
                      borderRadius: "999px",
                      border: "1px solid rgba(56,189,248,0.62)",
                      background: "rgba(14,165,233,0.12)",
                      color: "#7dd3fc",
                      fontWeight: 950,
                      cursor: "pointer",
                    }}
                  >
                    i
                  </button>
                )}
              </div>

              {showAttendanceAudit && showAttendanceInfo && (
                <div
                  style={{
                    position: "absolute",
                    zIndex: 30,
                    marginTop: "0.65rem",
                    width: isBackupModalMobile ? "min(78vw, 330px)" : "390px",
                    padding: "1rem",
                    borderRadius: "18px",
                    border: "1px solid rgba(148,163,184,0.36)",
                    background:
                      "linear-gradient(180deg, rgba(15,23,42,0.985), rgba(2,6,23,0.99))",
                    boxShadow: "0 22px 50px rgba(0,0,0,0.55)",
                    color: "rgba(255,255,255,0.92)",
                    lineHeight: 1.5,
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: "1rem",
                    }}
                  >
                    <strong style={{ fontSize: "1.02rem" }}>
                      About attendance
                    </strong>

                    <button
                      type="button"
                      onClick={() => setShowAttendanceInfo(false)}
                      style={{
                        border: 0,
                        background: "transparent",
                        color: "rgba(226,232,240,0.78)",
                        fontSize: "1.35rem",
                        cursor: "pointer",
                        lineHeight: 1,
                      }}
                    >
                      ×
                    </button>
                  </div>

                  <div
                    style={{
                      display: "grid",
                      gap: "0.9rem",
                      marginTop: "1rem",
                    }}
                  >
                    <div
                      style={{
                        display: "grid",
                        gridTemplateColumns: "34px 1fr",
                        gap: "0.75rem",
                        alignItems: "start",
                      }}
                    >
                      <span
                        style={{
                          color: "#22c55e",
                          fontWeight: 950,
                          fontSize: "1.15rem",
                        }}
                      >
                        ✓
                      </span>

                      <div>
                        <strong>Games played are estimated automatically from today’s match activity.</strong>
                      </div>
                    </div>

                    <div
                      style={{
                        display: "grid",
                        gridTemplateColumns: "34px 1fr",
                        gap: "0.75rem",
                        alignItems: "start",
                      }}
                    >
                      <span
                        style={{
                          color: "#facc15",
                          fontWeight: 950,
                          fontSize: "1.15rem",
                        }}
                      >
                        ⟳
                      </span>

                      <div>
                        When teams have substitutes, the system assumes players shared game time fairly across the 5-minute matches.
                      </div>
                    </div>

                    <div
                      style={{
                        display: "grid",
                        gridTemplateColumns: "34px 1fr",
                        gap: "0.75rem",
                        alignItems: "start",
                      }}
                    >
                      <span
                        style={{
                          color: "#38bdf8",
                          fontWeight: 950,
                          fontSize: "1.15rem",
                        }}
                      >
                        ±
                      </span>

                      <div>
                        Use + or − to adjust a player’s games played if they missed matches, arrived late, or were injured early.
                      </div>
                    </div>
                  </div>

                  <p
                    style={{
                      margin: "1rem 0 0",
                      paddingTop: "0.85rem",
                      borderTop: "1px solid rgba(148,163,184,0.18)",
                      color: "rgba(226,232,240,0.78)",
                    }}
                  >
                    These records are saved to the club’s statistics history.
                  </p>
                </div>
              )}
            </div>

            <div
              style={{
                display: showAttendanceAudit ? "flex" : "none",
                flexDirection: "column",
                gap: isBackupModalMobile ? "0.7rem" : "0.85rem",
                flex: "1 1 auto",
                minHeight: 0,
                overflowY: "auto",
                padding: isBackupModalMobile ? "0 1rem 0.75rem" : "0 1.35rem 0.85rem",
              }}
            >
              {teams.map((team, teamIndex) => {
                const rows = pendingParticipationEntries.filter(
                  (entry) => entry.teamId === team.id
                );

                if (!rows.length) return null;

                const teamMatches = rows[0]?.teamMatches ?? 0;
                const squadSize = rows[0]?.squadSize ?? 0;
                const expectedFullMatches = rows[0]?.expectedFullMatches ?? 0;
                const theme = getParticipationTeamTheme(team, teamIndex);
                const isBlackTeamTheme = Boolean(theme.isBlack);

                return (
                  <div
                    key={team.id}
                    style={{
                      border: `1px solid ${theme.border}`,
                      borderLeft: `4px solid ${theme.accent}`,
                      borderRadius: "14px",
                      padding: isBackupModalMobile ? "0.8rem" : "0.9rem",
                      background: theme.background,
                      boxSizing: "border-box",
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: isBackupModalMobile ? "flex-start" : "center",
                        gap: "0.75rem",
                        flexWrap: "wrap",
                        marginBottom: "0.75rem",
                      }}
                    >
                      <h4
                        style={{
                          margin: 0,
                          color: isBlackTeamTheme ? "#000000" : theme.accent,
                          padding: isBlackTeamTheme ? "0.22rem 0.65rem" : 0,
                          background: isBlackTeamTheme
                            ? "rgba(255,255,255,0.95)"
                            : "transparent",
                          borderRadius: isBlackTeamTheme ? "9px" : 0,
                          display: "inline-block",
                        }}
                      >
                        {team.label}
                      </h4>
                      <div
                        style={{
                          display: "flex",
                          flexWrap: "wrap",
                          gap: "0.45rem",
                          fontSize: "0.8rem",
                        }}
                      >
                        {[
                          `Matches ${teamMatches}`,
                          `Squad ${squadSize}`,
                          `Expected ${expectedFullMatches}`,
                        ].map((label, idx) => (
                          <span
                            key={label}
                            style={{
                              padding: "0.26rem 0.6rem",
                              borderRadius: "999px",
                              background:
                                idx === 2
                                  ? isBlackTeamTheme
                                    ? "rgba(255,255,255,0.95)"
                                    : theme.soft
                                  : "rgba(255,255,255,0.06)",
                              border: `1px solid ${
                                idx === 2
                                  ? isBlackTeamTheme
                                    ? "rgba(148,163,184,0.34)"
                                    : theme.border
                                  : "rgba(255,255,255,0.1)"
                              }`,
                              color:
                                idx === 2
                                  ? isBlackTeamTheme
                                    ? "#000000"
                                    : theme.accent
                                  : "#e5e7eb",
                              opacity:
                                idx === 2 && isBlackTeamTheme ? 1 : undefined,
                              fontWeight:
                                idx === 2 && isBlackTeamTheme ? 700 : undefined,
                            }}
                          >
                            {label}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div
                      style={{
                        display: "grid",
                        gap: isBackupModalMobile ? "0.6rem" : "0.55rem",
                      }}
                    >
                      {rows.map((entry) => {
                        const expectedLabel = Number(entry.expectedFullMatches || 0);
                        const playedValue = Number(entry.matchesPlayed || 0);
                        const maxValue = Number(entry.teamMatches || 0);

                        return (
                          <div
                            key={entry.key}
                            style={{
                              display: "grid",
                              gridTemplateColumns: isBackupModalMobile
                                ? "1fr"
                                : "minmax(0,1fr) auto",
                              gap: isBackupModalMobile ? "0.55rem" : "0.7rem",
                              alignItems: "center",
                              padding: isBackupModalMobile ? "0.65rem 0.7rem" : "0.6rem 0.7rem",
                              borderRadius: "12px",
                              background: "rgba(255,255,255,0.03)",
                              border: "1px solid rgba(255,255,255,0.08)",
                              boxSizing: "border-box",
                            }}
                          >
                            <div style={{ minWidth: 0, paddingRight: isBackupModalMobile ? 0 : "0.25rem" }}>
                              <div
                                style={{
                                  fontWeight: 700,
                                  lineHeight: 1.25,
                                  wordBreak: "break-word",
                                  overflowWrap: "anywhere",
                                }}
                              >
                                {entry.playerName}
                              </div>
                              <div
                                className="muted small"
                                style={{
                                  padding: isBlackTeamTheme ? "0.16rem 0.46rem" : 0,
                                  background: isBlackTeamTheme
                                    ? "rgba(148,163,184,0.14)"
                                    : "transparent",
                                  borderRadius: isBlackTeamTheme ? "7px" : 0,
                                  display: "inline-block",
                                  width: "fit-content",
                                  marginTop: "0.16rem",
                                }}
                              >
                                Expected: {expectedLabel}
                              </div>
                            </div>

                            <div
                              style={{
                                display: "flex",
                                alignItems: "center",
                                gap: isBackupModalMobile ? "0.38rem" : "0.45rem",
                                justifySelf: isBackupModalMobile ? "stretch" : "end",
                                width: isBackupModalMobile ? "100%" : "auto",
                                justifyContent: isBackupModalMobile ? "space-between" : "flex-end",
                              }}
                            >
                              <button
                                type="button"
                                className="secondary-btn"
                                style={{
                                  minWidth: isBackupModalMobile ? "34px" : "38px",
                                  width: isBackupModalMobile ? "34px" : "38px",
                                  height: isBackupModalMobile ? "34px" : "38px",
                                  padding: 0,
                                  borderColor: theme.border,
                                }}
                                onClick={() => handleParticipationStep(entry.key, -1)}
                              >
                                −
                              </button>

                              <input
                                type="number"
                                min={0}
                                max={maxValue}
                                className="text-input"
                                style={{
                                  width: isBackupModalMobile ? "64px" : "68px",
                                  minWidth: 0,
                                  textAlign: "center",
                                  paddingLeft: "0.35rem",
                                  paddingRight: "0.35rem",
                                  boxSizing: "border-box",
                                  borderColor: theme.border,
                                  flexShrink: 0,
                                }}
                                value={playedValue}
                                onChange={(e) =>
                                  handleParticipationChange(entry.key, e.target.value)
                                }
                              />

                              <button
                                type="button"
                                className="secondary-btn"
                                style={{
                                  minWidth: isBackupModalMobile ? "34px" : "38px",
                                  width: isBackupModalMobile ? "34px" : "38px",
                                  height: isBackupModalMobile ? "34px" : "38px",
                                  padding: 0,
                                  borderColor: theme.border,
                                }}
                                onClick={() => handleParticipationStep(entry.key, 1)}
                              >
                                +
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>

            <div
              className="actions-row"
              style={{
                display: "grid",
                gridTemplateColumns: isBackupModalMobile
                  ? "1fr"
                  : "repeat(auto-fit, minmax(180px, 1fr))",
                gap: "0.65rem",
                alignItems: "stretch",
                padding: isBackupModalMobile ? "0.85rem 1rem 1rem" : "0.9rem 1.35rem 1.2rem",
                background: "rgba(2,6,23,0.94)",
                borderTop: "1px solid rgba(148,163,184,0.16)",
                boxShadow: "0 -14px 30px rgba(0,0,0,0.22)",
                flexShrink: 0,
              }}
            >
              <button
                className="secondary-btn"
                onClick={handleClearOnly}
                style={{
                  borderColor: "rgba(248,113,113,0.62)",
                  background: "linear-gradient(135deg, rgba(127,29,29,0.96), rgba(220,38,38,0.9))",
                  color: "#ffffff",
                  fontWeight: 950,
                }}
              >
                Delete day's games
              </button>

              <div style={{ textAlign: "center", color: "rgba(226,232,240,0.55)", fontWeight: 900 }}>
                OR
              </div>

              <button className="secondary-btn" onClick={closeBackupModal}>
                Cancel
              </button>

              <div style={{ textAlign: "center", color: "rgba(226,232,240,0.55)", fontWeight: 900 }}>
                OR
              </div>
              <button
                className="primary-btn"
                type="button"
                onClick={handleRequestSaveAndClearMatchDay}
                style={{
                  background:
                    "linear-gradient(135deg, rgba(22,163,74,0.98), rgba(34,197,94,0.92))",
                  border: "1px solid rgba(134,239,172,0.42)",
                  boxShadow: "0 0 22px rgba(34,197,94,0.22)",
                  color: "#ffffff",
                  fontWeight: 900,
                }}
              >
                Save to server &amp; clear
              </button>
            </div>
          </div>
        </div>
      )}


      {showSaveConfirmModal && (
        <div
          className="modal-backdrop"
          style={{
            zIndex: 10050,
            paddingLeft: "1rem",
            paddingRight: "1rem",
            boxSizing: "border-box",
          }}
        >
          <div
            className="modal"
            style={{
              maxWidth: "540px",
              width: "92vw",
              padding: isBackupModalMobile ? "1.05rem" : "1.35rem",
              border: "1px solid rgba(34,197,94,0.44)",
              background:
                "radial-gradient(circle at top, rgba(34,197,94,0.18), rgba(2,6,23,0.98) 58%)",
              boxShadow: "0 22px 60px rgba(0,0,0,0.55), 0 0 34px rgba(34,197,94,0.16)",
            }}
          >
            <div style={{ textAlign: "center", marginBottom: "0.9rem" }}>
              <div
                style={{
                  width: "82px",
                  height: "82px",
                  borderRadius: "999px",
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: "3rem",
                  background: "rgba(34,197,94,0.16)",
                  border: "1px solid rgba(134,239,172,0.35)",
                  boxShadow: "0 0 24px rgba(34,197,94,0.22)",
                }}
              >
                😄
              </div>
              <h3 style={{ margin: "0.65rem 0 0.25rem", color: "#86efac" }}>
                Well done!
              </h3>
              <p style={{ margin: 0, fontWeight: 800 }}>Great official match day.</p>
            </div>

            <div
              style={{
                padding: "0.9rem",
                borderRadius: "1rem",
                border: "1px solid rgba(34,197,94,0.28)",
                background: "rgba(15,23,42,0.58)",
                marginBottom: "1rem",
                lineHeight: 1.5,
              }}
            >
              <p style={{ marginTop: 0, fontWeight: 900 }}>
                You are about to save an official match day.
              </p>
              <p style={{ margin: "0.45rem 0" }}>
                ✅ Save all participation and stats to the server.
              </p>
              <p style={{ margin: "0.45rem 0" }}>
                ✅ Clear the live board for the next match day.
              </p>
              <p style={{ margin: "0.65rem 0 0", color: "#bbf7d0" }}>
                If this was a practice run or dummy data, cancel and use <strong>Delete day's games</strong> instead.
              </p>
            </div>

            <div className="field-row">
              <label>
  Type ADMIN to confirm {endMatchDayAdminName ? `(${endMatchDayAdminName})` : ""}
</label>
              <input
                type="text"
                className="text-input"
                style={{
                  width: "100%",
                  maxWidth: "100%",
                  boxSizing: "border-box",
                }}
                value={saveConfirmCode}
                onChange={(e) => {
                  setSaveConfirmCode(e.target.value);
                  setSaveConfirmError("");
                }}
                autoFocus
              />
              {saveConfirmError && <p className="error-text">{saveConfirmError}</p>}
            </div>

            <div
              className="actions-row"
              style={{
                display: "grid",
                gridTemplateColumns: "auto 1fr",
                gap: "0.75rem",
                alignItems: "center",
                marginTop: "1rem",
              }}
            >
              <button
                type="button"
                onClick={closeSaveConfirmModal}
                aria-label="Go back"
                style={{
                  width: "44px",
                  height: "44px",
                  borderRadius: "999px",
                  border: "1px solid rgba(148,163,184,0.24)",
                  background: "rgba(15,23,42,0.72)",
                  color: "#e2e8f0",
                  fontSize: "1.15rem",
                  fontWeight: 900,
                  cursor: "pointer",
                }}
              >
                ←
              </button>
              <button
                className="primary-btn"
                type="button"
                data-practice-guide="club-day-confirm"
                onClick={handleSaveAndClearMatchDay}
                style={{
                  background:
                    "linear-gradient(135deg, rgba(22,163,74,0.98), rgba(34,197,94,0.92))",
                  border: "1px solid rgba(134,239,172,0.42)",
                  color: "#ffffff",
                  fontWeight: 900,
                }}
              >
                Confirm &amp; Save to server
              </button>
            </div>
          </div>
        </div>
      )}

      {showClearOnlyConfirmModal && (
        <div
          className="modal-backdrop"
          style={{
            zIndex: 10050,
            paddingLeft: "1rem",
            paddingRight: "1rem",
            boxSizing: "border-box",
          }}
        >
          <div
            className="modal"
            style={{
              maxWidth: "520px",
              width: "92vw",
              padding: isBackupModalMobile ? "1.05rem" : "1.25rem",
              border: "1px solid rgba(248,113,113,0.36)",
              background:
                "radial-gradient(circle at top, rgba(239,68,68,0.18), rgba(2,6,23,0.98) 58%)",
              boxShadow: "0 22px 60px rgba(0,0,0,0.55)",
            }}
          >
            <h3 style={{ marginTop: 0, color: "#fecaca" }}>⚠️ Delete day’s games</h3>
            <p style={{ lineHeight: 1.5, marginBottom: "0.75rem" }}>
              <strong>Delete day’s games will remove this match-day data without saving it to the server.</strong>
            </p>
            <p style={{ lineHeight: 1.5, marginTop: 0, color: "rgba(255,255,255,0.86)" }}>
              Only continue if this was a practice run or dummy data. If this was a real match day,
              go back and use <strong>Save to server &amp; clear</strong> instead.
            </p>
            <p style={{ lineHeight: 1.5, color: "#fde68a", fontWeight: 800 }}>
              Type DELETE only if you intend to discard this match-day data.
            </p>

            <div className="field-row">
              <label>
  Type DELETE {endMatchDayAdminName ? `(${endMatchDayAdminName})` : ""} to confirm discard
</label>
              <input
                type="text"
                className="text-input"
                style={{
                  width: "100%",
                  maxWidth: "100%",
                  boxSizing: "border-box",
                }}
                value={clearOnlyConfirmCode}
                onChange={(e) => {
                  setClearOnlyConfirmCode(e.target.value);
                  setClearOnlyConfirmError("");
                }}
              />
              {clearOnlyConfirmError && (
                <p className="error-text">{clearOnlyConfirmError}</p>
              )}
            </div>

            <div
              className="actions-row"
              style={{
                display: "grid",
                gridTemplateColumns: isBackupModalMobile ? "1fr" : "1fr 1fr",
                gap: "0.65rem",
                marginTop: "1rem",
              }}
            >
              <button
                type="button"
                onClick={closeClearOnlyConfirmModal}
                aria-label="Go back"
                style={{
                  width: "44px",
                  height: "44px",
                  borderRadius: "999px",
                  border: "1px solid rgba(248,113,113,0.22)",
                  background: "rgba(15,23,42,0.72)",
                  color: "#fecaca",
                  fontSize: "1.15rem",
                  fontWeight: 900,
                  cursor: "pointer",
                }}
              >
                ←
              </button>
              <button
                className="secondary-btn"
                type="button"
                onClick={handleConfirmClearOnly}
                style={{ borderColor: "rgba(248,113,113,0.5)", color: "#fecaca" }}
              >
                Delete day’s games
              </button>
            </div>
          </div>
        </div>
      )}

{USE_V2 && showSeasonCompleteModal && (

        <div className="modal-backdrop">
          <div
            className="modal"
            style={{
              maxWidth: "760px",
              width: "94%",
              textAlign: "center",
              padding: "2rem 1.5rem",
              background:
                "radial-gradient(circle at top, rgba(250,204,21,0.18), rgba(10,18,36,0.96) 58%)",
              border: "1px solid rgba(250, 204, 21, 0.32)",
              boxShadow: "0 20px 60px rgba(0, 0, 0, 0.45)",
            }}
          >
            <div style={{ fontSize: "3.2rem", marginBottom: "0.4rem" }}>🏆</div>
            <h2
              style={{
                margin: 0,
                fontSize: "1.9rem",
                lineHeight: 1.15,
                color: "#facc15",
              }}
            >
              Congratulations! Season target reached
            </h2>
            <p
              style={{
                margin: "0.9rem auto 0.35rem",
                maxWidth: "560px",
                fontSize: "1.05rem",
              }}
            >
              All teams have now reached the fixtured season limit of{" "}
              <strong>{scheduledTarget ?? "-"}</strong> games played.
            </p>
            <p
              style={{
                margin: "0 auto 1rem",
                maxWidth: "620px",
                color: "rgba(255,255,255,0.82)",
              }}
            >
              No more matches should be recorded for this fixtured season. You can now end the season and create a fresh one.
            </p>

            <div
              style={{
                display: "flex",
                justifyContent: "center",
                gap: "0.75rem",
                flexWrap: "wrap",
                marginTop: "1.1rem",
              }}
            >
              <button
                className="secondary-btn"
                type="button"
                onClick={closeSeasonCompleteModal}
              >
                Close
              </button>
              <button
                className="primary-btn"
                type="button"
                onClick={handleOpenEndSeasonFromCongrats}
              >
                🏆 End Season
              </button>
            </div>
          </div>
        </div>
      )}

      {USE_V2 && showEndSeasonModal && (
        <div
          className="modal-backdrop"
          style={{
            paddingLeft: "1rem",
            paddingRight: "1rem",
            boxSizing: "border-box",
          }}
        >
          <div
            className="modal"
            style={{
              width: "100%",
              maxWidth: "390px",
              borderRadius: "24px",
              padding: "1.15rem",
            }}
          >
            <h3>End Season</h3>
            <p>
              This will create a <strong>new season</strong> and make it active.
              The current season’s history remains saved on the server. (End
              Match Day is separate.)
            </p>
            <div className="field-row">
              <label>Type ADMIN to confirm {endMatchDayAdminName ? `(${endMatchDayAdminName})` : ""}</label>
              <input
                type="text"
                className="text-input"
                style={{
                  width: "100%",
                  maxWidth: "100%",
                  boxSizing: "border-box",
                }}
                value={endSeasonCode}
                onChange={(e) => {
                  setEndSeasonCode(e.target.value);
                  setEndSeasonError("");
                }}
              />
              {endSeasonError && <p className="error-text">{endSeasonError}</p>}
            </div>
            <div className="actions-row">
              <button
                type="button"
                onClick={closeEndSeasonModal}
                aria-label="Go back"
                style={{
                  width: "44px",
                  height: "44px",
                  borderRadius: "999px",
                  border: "1px solid rgba(148,163,184,0.24)",
                  background: "rgba(15,23,42,0.72)",
                  color: "#e2e8f0",
                  fontSize: "1.15rem",
                  fontWeight: 900,
                  cursor: "pointer",
                }}
              >
                ←
              </button>
              <button
                className="primary-btn"
                onClick={handleEndSeasonAndCreateNew}
                disabled={finalizingProfileAwards}
              >
                {finalizingProfileAwards ? "Preserving season awards…" : "Create new season"}
              </button>
            </div>
          </div>
        </div>
      )}

      {[
        PAGE_LANDING,
        PAGE_MATCH_SIGNUP,
        PAGE_PAYMENT,
        PAGE_SPECTATOR,
        PAGE_STATS,
        PAGE_VIEW_HIGHLIGHTS,
        PAGE_NEWS,
        PAGE_PLAYER_CARDS,
        PAGE_PEER_REVIEW,
        PAGE_PLAYER_MENTALITIES,
        PAGE_SQUADS,
        PAGE_FORMATIONS,
      ].includes(page) ? (
        <ClubChatWidget
          exhibitionRoom={exhibition.nextMatch}
          activeClubId={activeClubId}
          activeClubName={activeClubName}
          currentUser={{
            uid: identity?.uid || identity?.email || "",
            email: identity?.email || "",
            displayName: identity?.fullName || identity?.shortName || "",
          }}
          selectedMember={identity?.memberId ? {
            id: identity.memberId,
            fullName: identity.fullName || "",
            shortName: identity.shortName || "",
            email: identity.email || "",
            role: identity.role || identity.actingRole || "player",
          } : null}
          identity={identity}
          isAdminViewer={isAdmin}
          activeSeasonId={activeSeasonId}
          currentMatchNo={currentMatchNo}
          matchType={browseMatchType}
          gameFormat={gameFormat}
          members={members}
          nativeOpenRequest={nativeChatOpenRequest}
          onNativeOpenRequestHandled={(request) => {
            setNativeChatOpenRequest((pending) => pending === request ? null : pending);
          }}
          onOpenHighlight={handleGoToViewHighlights}
          navigationHidden={clubChromeHidden}
          onToggleNavigation={[PAGE_NEWS, PAGE_PLAYER_CARDS].includes(page) ? () => setClubChromeHidden(hidden => !hidden) : undefined}
          variant="launcher"
        />
      ) : null}


      {page === PAGE_VENUE_ENTRY &&
        fieldNav.ready &&
        !["live","liveSpectator"].includes(fieldNav.page) &&
        fieldNav.page !== "chat" && (
          <>
            <FieldBottomNav
              locked={fieldNav.refereeLocked===true} canAccessSettings={fieldNav.canAccessSettings === true} canViewBibStock={fieldNav.canViewBibStock === true}
              currentPage={fieldNav.page}
              onNavigate={(target) =>
                setFieldNavTarget({ page: target, id: Date.now() })
              }
            />
            {fieldNav.page !== "chat" && !fieldNav.refereeLocked && (
              <FieldChatLauncher onOpen={() =>
                setFieldNavTarget({ page: "chat", id: Date.now() })
              } />
            )}
          </>
        )}

      {canAccessPlayerFeatures&&!isPracticeMode&&<TeamChatWarmup uid={authUser?.uid} clubId={activeClubId}/>}
      {page===PAGE_VENUE_ENTRY&&portalOriginClubId&&!isPracticeMode&&<TeamChatWarmup uid={authUser?.uid} clubId={portalOriginClubId} venueId={selectedLeagueVenue?.id}/>}<PoolNotificationBridge key="pool-notification-bridge"/>{authUser?.uid&&!authUser.isAnonymous&&<PremiumNotificationToast key={`notification:${authUser.uid}`}/>}
      {canAccessPlayerFeatures&&page!==PAGE_PLAYER_PROFILE&&page!==PAGE_VENUE_ENTRY&&<NumberOfferNotification clubId={activeClubId} enabled={!isPracticeMode} onOpen={()=>setPage(PAGE_PLAYER_PROFILE)}/>}

      {showBottomNav && !showBackupModal && !showSessionSelector ? (
        <BottomNav
          key={navPortraitKey}
          playerPhotoUrl={canAccessPlayerFeatures
            ? (navPlayerPortrait?.key === navPortraitKey
              ? navPlayerPortrait.photo : authUser?.photoURL || "")
            : ""}
          exhibitionSignupHint={exhibitionSignupHint}
          exhibitionSquadsHint={exhibitionSquadsHint}
          ticketClubId={activeClubId}
          ticketMemberId={identity?.memberId||""}
          ticketEnabled={canAccessPlayerFeatures&&!isPracticeMode&&!isCompanyClub}
          baselineReminder={{
            enabled: Boolean(canAccessPlayerFeatures && canManageSquads && !isPracticeMode && authUser?.uid && !authUser.isAnonymous),
            matchDayHistory, friendlyMatchDayHistory, teams: peerReviewTeams,
          }}
          persistent={activeRole==="spectator"}
          currentPage={page}
          activeClub={activeClubIdentity}
          activeClubName={activeClubName}
          onNavigate={handleBottomNavNavigate}
          hasLiveMatch={hasLiveMatch || running}
          canAccessLive={Boolean(canStartMatch || hasLiveMatch || running)}
          canManageSquads={canManageSquads}
          canAccessProfile={canAccessPlayerFeatures}
          canAccessShop={Boolean(shopReleased&&authUser?.emailVerified&&["admin","captain"].includes(String(pageIdentity?.role||activeRole||"").toLowerCase()))}
          canAccessPayments={canAccessMatchSignup}
          companyBookings={isCompanyClub}
          canAccessPeerReview={activeRole !== "spectator"}
          locked={isRefereeStatsView}
          lockedMessage="You Are A Referee, have you forgotten? Return to the Game Controls"
        />
      ) : null}

    </div></ClubRibbonProvider></ClubNotificationBell>
  );
}
