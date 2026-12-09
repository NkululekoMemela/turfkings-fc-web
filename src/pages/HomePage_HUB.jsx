import {warmCarouselLogos,clubCarouselLogo} from "../core/carouselLogoWarmup.mjs";
import {fieldLogoStudioRequest} from "../storage/fieldLogoStudioGateway.js";
import {challengeDistanceKm, FANM_CHALLENGE_ORGANISERS} from "../../functions/clubChallengeLocation.mjs";
import {clubChallengeRequest, clubChallengesEnabled} from "../storage/clubChallengeGateway.js";
import PremiumSelect from "../components/PremiumSelect.jsx";
import FanmOperations from "../components/FanmOperations.jsx";
import OrganizationArchiveControls, {canManageOrganizationArchive, confirmOrganizationArchive} from "../components/OrganizationArchiveControls.jsx";
import { clubFounderName } from "../core/clubFounderCredit.mjs";
import HubMarketingAdvert from "../components/HubMarketingAdvert.jsx";
import CompanyClubWorkspace from "../components/CompanyClubWorkspace.jsx";
import {clubsInCategory} from "../core/clubCategory.mjs";
import "../styles/FieldIdentityHub.css";
import {ownMembershipSnapshots} from "../storage/playerPrivacyGateway.js";
import FirebaseEnvironmentControl from "../components/FirebaseEnvironmentControl.jsx";
import { LEGAL } from "../legal/policies.js";
import LegalSignature from "../components/LegalSignature.jsx";
const CLUB_POLICY = LEGAL.club;
import { ABOUT_RELEASE } from "../content/aboutRelease.js";
// src/pages/HomePage_HUB.jsx

import React, { useEffect, useMemo, useState } from "react";
import {
  collection,
  doc,
  getDoc,
  getDocs,
} from "firebase/firestore";
import { onAuthStateChanged } from "firebase/auth";
import { auth, db, isStagingFirebase } from "../firebaseConfig";
import "../styles/HomePage_HUB.css";
import HomePage_HUB_ClubCard from "../components/HomePage_HUB/HomePage_HUB_ClubCard.jsx";
import { getClubFeaturedHighlight } from "../storage/VideoHighlightsRepository.js";
import HomePage_HUB_SignupModal from "../components/HomePage_HUB/HomePage_HUB_SignupModal.jsx";
import HomePage_HUB_ClubProfileEditorModal from "../components/HomePage_HUB/HomePage_HUB_ClubProfileEditorModal.jsx";
import HomePage_HUB_ClubGoogleMap from "../components/HomePage_HUB/HomePage_HUB_ClubGoogleMap.jsx";
import HomePage_HUB_StartupSplash from "../components/HomePage_HUB/HomePage_HUB_StartupSplash.jsx";
import HOME_FOOTER_LOGO_LIGHT from "../assets/branding/logo-main-light.jpeg";
import HOME_FOOTER_LOGO_DAY from "../assets/branding/logo-main-day.jpeg";
import HOME_FOOTER_LOGO_DARK from "../assets/branding/logo-main-dark.jpeg";
import { buildClubIdentity } from "../core/clubIdentity.js";

const HOME_TOP_LOGO = "/HomePage_Hub/5_AsidesNearMe_light_logo.png";
const HOME_FALLBACK_LOGO = "/HomePage/Logo_icon.jpeg";
const SUPER_ADMIN_EMAILS = ["nkululekolerato@gmail.com"];
const CLUB_CACHE_KEY = "fanm_homepage_hub_clubs_v1";
const GOOGLE_MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || "";
const HAS_GOOGLE_MAPS_API_KEY =
  GOOGLE_MAPS_API_KEY &&
  GOOGLE_MAPS_API_KEY !== "PASTE_YOUR_GOOGLE_MAPS_API_KEY_HERE";

const CAPE_TOWN_PLACEHOLDER_COORDS = {
  cbd: { latitude: -33.9249, longitude: 18.4241 },
  "cape town": { latitude: -33.9249, longitude: 18.4241 },
  claremont: { latitude: -33.9806, longitude: 18.4655 },
  wynberg: { latitude: -34.0046, longitude: 18.4680 },
  observatory: { latitude: -33.9408, longitude: 18.4666 },
  "sea point": { latitude: -33.9155, longitude: 18.3872 },
  bellville: { latitude: -33.9045, longitude: 18.6290 },
  "mitchells plain": { latitude: -34.0486, longitude: 18.6187 },
  khayelitsha: { latitude: -34.0390, longitude: 18.6770 },
  durbanville: { latitude: -33.8320, longitude: 18.6470 },
  rondebosch: { latitude: -33.9636, longitude: 18.4760 },
};

function getPlaceholderCoordsForClub(club = {}) {
  const text = [
    club?.mapLabel,
    club?.location,
    club?.area,
    club?.locationDetails?.displayLocation,
    club?.locationDetails?.fullAddress,
  ]
    .join(" ")
    .toLowerCase();

  const match = Object.entries(CAPE_TOWN_PLACEHOLDER_COORDS).find(([key]) =>
    text.includes(key)
  );

  if (match) return match[1];

  const fallbackKeys = Object.keys(CAPE_TOWN_PLACEHOLDER_COORDS);

  const randomKey =
    fallbackKeys[
      Math.floor(Math.random() * fallbackKeys.length)
    ];

  return CAPE_TOWN_PLACEHOLDER_COORDS[randomKey];
}

const FALLBACK_CLUBS = [
  {
    id: "turf-kings",
    name: "Turf Kings",
    location: "Cape Town",
    weeklyPlayTime: "Wednesdays · 19:00",
    activity: "Founding club",
    accent: "#16a34a",
    logoText: "TK",
    description: "Weekly football, stats, payments and highlights.",
    highlightText: "Latest Turf Kings clips",
    mapLabel: "Cape Town",
  },
];

function safeText(value) {
  return String(value || "").trim();
}

function normalizeEmail(value) {
  return safeText(value).toLowerCase();
}

function makeHomepagePhotoCandidateIds(member = {}) {
  const slugFromName = (value) =>
    String(value || "")
      .trim()
      .toLowerCase()
      .replace(/\s+/g, "_")
      .replace(/[^a-z0-9_]/g, "");

  return Array.from(
    new Set(
      [
        member?.playerId,
        slugFromName(member?.fullName),
        slugFromName(member?.shortName),
        slugFromName(member?.name),
      ]
        .map((value) => String(value || "").trim())
        .filter(Boolean)
    )
  );
}

function normalizeClub(docSnap) {
  const data = docSnap.data() || {};

  const uploadedLogo =
    data?.logoUrl ||
    data?.branding?.uploadedLogoUrl ||
    data?.media?.logoOriginalUrl ||
    data?.media?.logoTransparentUrl ||
    data?.image ||
    "";

  const gallery = Array.isArray(data?.media?.gallery)
    ? data.media.gallery.map((item) => item?.url || item).filter(Boolean)
    : [];

  const coverPhoto =
    data?.media?.coverImageUrl ||
    gallery[0] ||
    data?.heroImage ||
    data?.teamPhoto ||
    data?.image ||
    "";

  const hasLogo = Boolean(uploadedLogo);

  const hasPhotos =
    gallery.length > 0 ||
    Boolean(data?.media?.coverImageUrl) ||
    Boolean(data?.heroImage) ||
    Boolean(data?.teamPhoto);

  const hasBanking =
    Boolean(data?.banking?.accountNumber) ||
    Boolean(data?.banking?.accountName) ||
    Boolean(data?.banking?.accountHolder);

  const hasLocation =
    Boolean(data?.locationDetails?.displayLocation) ||
    Boolean(data?.locationDetails?.fullAddress) ||
    Boolean(data?.location) ||
    Boolean(data?.area);

  const hasSchedule =
    Boolean(data?.weeklyPlayTime) ||
    Boolean(data?.schedule?.weeklyPlayTime) ||
    Boolean(data?.schedule?.playDay) ||
    Boolean(data?.schedule?.playTime);

  const identity = buildClubIdentity({
    id: docSnap.id,
    ...data,
  });

  return {
    id: docSnap.id,
    ...data,

    name: identity.name,

    logoUrl: identity.logoUrl,
    image: identity.logoUrl,

    heroImage: coverPhoto,
    heroImages: gallery,

    location:
      data?.locationDetails?.displayLocation ||
      data.location ||
      data.area ||
      "Location to be confirmed",

    weeklyPlayTime:
      data?.schedule?.weeklyPlayTime ||
      data.weeklyPlayTime ||
      data.playTime ||
      "Play time to be confirmed",

    accent: data.accent || "#16a34a",

    description:
      data.description ||
      data.summary ||
      "Club page, match nights and football highlights.",

    highlightText:
      data.highlightText ||
      data.latestHighlight ||
      data.latestVideoTitle ||
      "Highlights coming soon",

    mapLabel:
      data.mapLabel ||
      data.area ||
      data.location ||
      "Club location",

    completion: {
      hasLogo,
      hasPhotos,
      hasBanking,
      hasLocation,
      hasSchedule,
    },
  };
}

function getDistanceKm(pointA, pointB) {
  if (!pointA || !pointB) return null;

  const toRad = (value) => (value * Math.PI) / 180;
  const earthRadiusKm = 6371;

  const dLat = toRad(pointB.latitude - pointA.latitude);
  const dLng = toRad(pointB.longitude - pointA.longitude);

  const lat1 = toRad(pointA.latitude);
  const lat2 = toRad(pointB.latitude);

  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;

  return earthRadiusKm * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function formatDistanceKm(distanceKm) {
  if (!Number.isFinite(distanceKm)) return "";
  if (distanceKm < 1) return `${Math.round(distanceKm * 1000)} m away`;
  return `${distanceKm.toFixed(distanceKm < 10 ? 1 : 0)} km away`;
}

function getClubLatLng(club = {}) {
  const lat =
    club?.locationDetails?.latitude ??
    club?.locationDetails?.lat ??
    club?.coordinates?.latitude ??
    club?.coordinates?.lat ??
    club?.latitude ??
    club?.lat;

  const lng =
    club?.locationDetails?.longitude ??
    club?.locationDetails?.lng ??
    club?.locationDetails?.lon ??
    club?.coordinates?.longitude ??
    club?.coordinates?.lng ??
    club?.coordinates?.lon ??
    club?.longitude ??
    club?.lng ??
    club?.lon;

  const latitude = Number(lat);
  const longitude = Number(lng);

  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
    return getPlaceholderCoordsForClub(club);
  }

  return { latitude, longitude };
}

function getMapPinStyle(club, index, clubs = []) {
  const point = getClubLatLng(club);
  const geoClubs = clubs
    .map(getClubLatLng)
    .filter(Boolean);

  if (point && geoClubs.length >= 2) {
    const lats = geoClubs.map((item) => item.latitude);
    const lngs = geoClubs.map((item) => item.longitude);

    const minLat = Math.min(...lats);
    const maxLat = Math.max(...lats);
    const minLng = Math.min(...lngs);
    const maxLng = Math.max(...lngs);

    const latRange = maxLat - minLat || 0.01;
    const lngRange = maxLng - minLng || 0.01;

    const x = 12 + ((point.longitude - minLng) / lngRange) * 76;
    const y = 82 - ((point.latitude - minLat) / latRange) * 64;

    return {
      left: `${Math.max(10, Math.min(90, x))}%`,
      top: `${Math.max(14, Math.min(84, y))}%`,
    };
  }

  const presets = [
    { left: "24%", top: "38%" },
    { left: "54%", top: "46%" },
    { left: "72%", top: "32%" },
    { left: "38%", top: "62%" },
    { left: "82%", top: "66%" },
    { left: "15%", top: "67%" },
  ];

  return presets[index] || { left: "50%", top: "50%" };
}

function getMissingClubRequirements(club = {}) {
  const missing = [];

  if (!club?.completion?.hasLogo) missing.push("Upload a club logo");
  if (!club?.completion?.hasPhotos) missing.push("Add up to 3 club/team photos");
  if (club.clubType!=="company" && !club?.completion?.hasBanking) missing.push("Add banking details");
  if (!club?.completion?.hasLocation) missing.push("Complete club location");
  if (club.clubType!=="company" && !club?.completion?.hasSchedule) missing.push("Add weekly play day/time");

  return missing;
}

function getClubAdminUids(club = {}) {
  return [
    club?.createdByUid,
    club?.ownerUid,
    ...(Array.isArray(club?.adminUids) ? club.adminUids : []),
  ]
    .map((value) => String(value || "").trim())
    .filter(Boolean);
}

function getClubAdminEmails(club = {}) {
  return [
    club?.createdBy,
    club?.createdByEmail,
    club?.ownerEmail,
    club?.adminEmail,
    club?.captainEmail,
    club?.captain?.email,
    ...(Array.isArray(club?.adminEmails) ? club.adminEmails : []),
    ...(Array.isArray(club?.captainEmails) ? club.captainEmails : []),
  ]
    .map(normalizeEmail)
    .filter(Boolean);
}

function isSuperAdmin(currentUser) {
  const email = normalizeEmail(currentUser?.email);
  return SUPER_ADMIN_EMAILS.includes(email);
}

function canCurrentUserManageClub(currentUser, club = {}) {
  const email = normalizeEmail(currentUser?.email);
  if (!email) return false;
  return isSuperAdmin(currentUser) || getClubAdminEmails(club).includes(email);
}



const HUB_INFO_CONTENT = {
  joinClub: {
    title: "How do I join a club?",
    body: [
      "Browse clubs using the rotating club cards or the interactive map.",
      "Select a club, open its club page, then choose Join Club.",
      "Complete the sign-up form with your name, surname, Google account email and contact number.",
      "Once registered, you can sign up for upcoming match days inside that club.",
    ],
  },
  payments: {
    title: "How do payments work?",
    body: [
      "Payments are made to your club captain after you sign up as a player.",
      "Depending on the club setup, you may pay with Apple Pay, Google Pay or card payment to book your spot.",
      "Player contributions help the captain book the field and manage club running costs.",
      "Only pay through the official payment options shown inside the club.",
    ],
  },
  challengeClub: {
    title: "How do I challenge another club?",
    body: [
      "Club challenges are started by captains.",
      "Captains can use the Challenge option on another club's card or profile.",
      "If your team wants a challenge match, ask your captain to submit the challenge request on behalf of your club.",
      "The receiving captain can review, accept or decline the challenge.",
    ],
  },
  about: {
    title: "About 5 Asides Near Me",
    body: ABOUT_RELEASE,
  },
  terms: {
    title: CLUB_POLICY.title,
    body: CLUB_POLICY.sections.map(([heading, detail]) => `${heading}: ${detail}`),
  },
};

function buildMailUrl({ subject = "5 Asides Near Me Support", body = "" } = {}) {
  const to = "support@5asidesnearme.com";
  const params = new URLSearchParams({
    to,
    su: subject,
    body,
  });
  return `https://mail.google.com/mail/?view=cm&fs=1&${params.toString()}`;
}


function uniqueSafeStrings(values = []) {
  return Array.from(
    new Set(
      values
        .map((value) => String(value || "").trim())
        .filter(Boolean)
    )
  );
}

function getHostedWeeksCount(club = {}) {
  const seasons = Array.isArray(club?.state?.seasons) ? club.state.seasons : [];

  return seasons.reduce((total, season) => {
    const history = Array.isArray(season?.matchDayHistory)
      ? season.matchDayHistory
      : [];

    return total + history.length;
  }, 0);
}

function hydrateClubHubStats(club) {
  if (!club?.id) return club;

  const hostedWeeksCount = getHostedWeeksCount(club);

  return {
    ...club,
    playerCount: Number.isFinite(Number(club.playerCount)) ? Number(club.playerCount) : 0,
    activityCount: Number.isFinite(Number(club.activityCount)) ? Number(club.activityCount) : 0,
    hostedWeeksCount,
  };
}


export default function HomePage_HUB({

  identity = null,
  onEnterTurfKings,
  onViewClub,
  onRegisterClub,
  onFindClub,
  onJoinClub,
  isPracticeMode = false,
  onNavigateToEntryPage,
  onBackToWelcome,
  onOpenVerificationDesk,
}) {
  const [showTour, setShowTour] = React.useState(false);
  const [clubFeaturedVideos, setClubFeaturedVideos] = useState({});
  const [clubs, setClubs] = useState(() => {
    try {
      const cached = window.localStorage.getItem(CLUB_CACHE_KEY);
      const parsed = cached ? JSON.parse(cached) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });
  const [loadingClubs, setLoadingClubs] = useState(() => clubs.length === 0);

  /*
   * Premium homepage startup experience.
   *
   * Only a true cold homepage load needs the full launch screen.
   * When cached clubs already exist we can render immediately and
   * refresh Firestore silently in the background.
   */
  const [authReady, setAuthReady] = useState(false);
  const [startupVisible, setStartupVisible] = useState(() => clubs.length === 0);
  const [startupExiting, setStartupExiting] = useState(false);
  const [startupProgress, setStartupProgress] = useState(() =>
    clubs.length > 0 ? 100 : 12
  );
  const [startupMessage, setStartupMessage] = useState(
    "Connecting to your football world..."
  );
  const [startupStartedAt] = useState(() => Date.now());

  const [signupOpen, setSignupOpen] = useState(false);
  const [activeClub, setActiveClub] = useState(null);
  const [completionPromptClub, setCompletionPromptClub] = useState(null);
  const [profileEditorClub, setProfileEditorClub] = useState(null);
  const [currentUser, setCurrentUser] = useState(null);
  const [homepagePlayerPortrait, setHomepagePlayerPortrait] = useState("");
  const [homepagePlayerName, setHomepagePlayerName] = useState("");
  const [activeMapClub, setActiveMapClub] = useState(null);
  const [userMapLocation, setUserMapLocation] = useState(null);
  const [locationStatus, setLocationStatus] = useState("idle");
  const [clubSearchQuery, setClubSearchQuery] = useState("");
  const [clubFilter, setClubFilter] = useState("all");
  const [clubCategoryView,setClubCategoryView]=useState(()=>{try{return sessionStorage.getItem("fanm:club-category")==="company"?"company":"community";}catch{return "community";}});
  useEffect(()=>{try{sessionStorage.setItem("fanm:club-category",clubCategoryView);}catch{}},[clubCategoryView]);
  const [companyWorkspaceOpen,setCompanyWorkspaceOpen]=useState(false);
  const [operationsManagerUid,setOperationsManagerUid]=useState("");
  useEffect(()=>{
    if (!currentUser?.uid || !currentUser.emailVerified || isPracticeMode || canManageOrganizationArchive(currentUser)) return;
    const controller=new AbortController();
    fieldLogoStudioRequest({action:"organizationAccess",kind:"field"},controller.signal).then(result=>{
      if (!controller.signal.aborted && result.canManage) setOperationsManagerUid(currentUser.uid);
    }).catch(()=>{});
    return ()=>controller.abort();
  },[currentUser?.uid,currentUser?.emailVerified,isPracticeMode]);
  const [operationsOpen, setOperationsOpen] = useState(false);
  const [challengeClub, setChallengeClub] = useState(null);
  const [challengeCaptainScope, setChallengeCaptainScope] = useState("");
  const [challengeVenue, setChallengeVenue] = useState("");
  const [challengeTotal, setChallengeTotal] = useState("");
  const [environmentToolsOpen, setEnvironmentToolsOpen] = useState(false);
  const [homeColour, setHomeColour] = useState("#1d4ed8");
  const [distanceAcknowledged, setDistanceAcknowledged] = useState(false);
  const [serverDistanceWarning, setServerDistanceWarning] = useState("");
  const [instigateHome, setInstigateHome] = useState("");
  const [instigateAway, setInstigateAway] = useState("");
  const [instigateClubs, setInstigateClubs] = useState([]);
  const [instigateLoading, setInstigateLoading] = useState(false);
  const [instigateLoadError, setInstigateLoadError] = useState("");
  const isPlatformAdmin = isSuperAdmin(currentUser);
  const isChallengeOrganiser = FANM_CHALLENGE_ORGANISERS.includes(normalizeEmail(currentUser?.email));
  const canInstigate = clubChallengesEnabled && !isPracticeMode && currentUser?.emailVerified && isChallengeOrganiser;
  const challengeDistance = challengeClub?.instigate
    ? challengeDistanceKm(instigateClubs.find(club => club.id === instigateHome), instigateClubs.find(club => club.id === instigateAway))
    : challengeDistanceKm(clubs.find(club => club.id === identity?.clubId), challengeClub);
  const distanceWarning = challengeDistance > 20
    ? `These Clubs are about ${Math.round(challengeDistance)} km apart (straight line). Check that you’ve selected the right Clubs and city.`
    : serverDistanceWarning;
  const instigationBlock = !currentUser?.emailVerified ? "Verify your FANM Google account to continue."
    : isPracticeMode ? "Switch to Official to create a FANM Challenge."
    : !clubChallengesEnabled ? (isStagingFirebase ? "Club challenges are disabled in this build." : "Open a Staging build to organise a FANM exhibition.") : "";
  const challengeScope = `${currentUser?.uid || ""}:${identity?.clubId || ""}`;
  useEffect(() => {
    if (!clubChallengesEnabled || isPracticeMode || !currentUser?.emailVerified || !identity?.clubId) return;
    const controller = new AbortController();
    clubChallengeRequest("list", {clubId: identity.clubId, accessOnly: true}, controller.signal)
      .then(({allowed}) => { if (allowed && !controller.signal.aborted) setChallengeCaptainScope(challengeScope); })
      .catch(() => {});
    return () => controller.abort();
  }, [challengeScope, currentUser?.emailVerified, identity?.clubId, isPracticeMode]);
  const [challengeFormat, setChallengeFormat] = useState("5v5");
  const [challengeDate, setChallengeDate] = useState("");
  const [challengeKickoff, setChallengeKickoff] = useState("19:00");
  const [challengeMessage, setChallengeMessage] = useState("");
  const [challengeStatus, setChallengeStatus] = useState("");
  const [challengeError, setChallengeError] = useState("");
  const [isSubmittingChallenge, setIsSubmittingChallenge] = useState(false);
  const [deletingClubId, setDeletingClubId] = useState("");
  const [hubInfoModal, setHubInfoModal] = useState(null);
  const [hubContactModal, setHubContactModal] = useState(null);
  const [hubContactSubject, setHubContactSubject] = useState("");
  const [hubContactMessage, setHubContactMessage] = useState("");

  function openHubInfoModal(key) {
    setHubInfoModal(HUB_INFO_CONTENT[key] || null);
  }

  function openHubContactModal(type) {
    const isFeedback = type === "feedback";
    setHubContactModal(isFeedback ? "feedback" : "support");
    setHubContactSubject(isFeedback ? "5 Asides Near Me Feedback" : "5 Asides Near Me Support");
    setHubContactMessage("");
  }

  function sendHubContactMessage() {
    const subject = hubContactSubject || "5 Asides Near Me Support";
    const body = hubContactMessage || "";
    window.open(buildMailUrl({ subject, body }), "_blank", "noopener,noreferrer");
  }


  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setCurrentUser(user || null);
      setAuthReady(true);
    });

    return () => unsubscribe();
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function loadHomepagePlayerPortrait() {
      setHomepagePlayerPortrait("");
      setHomepagePlayerName("");

      const signedInEmail = normalizeEmail(currentUser?.email);
      const signedInUid = safeText(currentUser?.uid);

      if ((!signedInEmail && !signedInUid) || !clubs.length) {
        return;
      }

      for (const club of clubs) {
        const clubId = safeText(
          club?.id ||
          club?.clubId ||
          club?.slug
        );

        if (!clubId) continue;

        try {
          const membersSnap = await ownMembershipSnapshots(clubId);

          const matchedMemberDoc = membersSnap.docs.find((memberDoc) => {
            const member = memberDoc.data() || {};

            const memberEmails = [
              member?.email,
              member?.gmail,
              member?.contactEmail,
            ]
              .map(normalizeEmail)
              .filter(Boolean);

            const memberUids = [
              member?.uid,
              member?.platformIdentityUid,
              member?.authUid,
            ]
              .map(safeText)
              .filter(Boolean);

            return (
              (signedInUid && memberUids.includes(signedInUid)) ||
              (signedInEmail && memberEmails.includes(signedInEmail))
            );
          });

          if (!matchedMemberDoc) continue;

          const member = {
            id: matchedMemberDoc.id,
            ...(matchedMemberDoc.data() || {}),
          };

          const memberName = safeText(
            member?.fullName ||
            member?.displayName ||
            member?.name ||
            member?.shortName
          );

          const directPhoto = safeText(
            member?.photoData ||
            member?.photoUrl ||
            member?.profilePhotoUrl
          );

          if (directPhoto) {
            if (!cancelled) {
              setHomepagePlayerPortrait(directPhoto);
              setHomepagePlayerName(memberName);
            }
            return;
          }

          const candidateIds = makeHomepagePhotoCandidateIds(member);

          for (const photoId of candidateIds) {
            const photoSnap = await getDoc(
              doc(db, "clubs", clubId, "playerPhotos", photoId)
            );

            if (!photoSnap.exists()) continue;

            const photoData = photoSnap.data() || {};
            const savedPhoto = safeText(
              photoData?.photoData ||
              photoData?.photoUrl ||
              photoData?.profilePhotoUrl
            );

            if (!savedPhoto) continue;

            if (!cancelled) {
              setHomepagePlayerPortrait(savedPhoto);
              setHomepagePlayerName(
                memberName ||
                safeText(photoData?.name || photoData?.shortName)
              );
            }

            return;
          }
        } catch (error) {
          console.warn(
            "[HomePage_HUB] Could not resolve signed-in player portrait:",
            clubId,
            error
          );
        }
      }
    }

    loadHomepagePlayerPortrait();

    return () => {
      cancelled = true;
    };
  }, [
    currentUser?.uid,
    currentUser?.email,
    clubs,
  ]);

  const [archiveRefresh, setArchiveRefresh] = useState(0);
  useEffect(() => {
    let cancelled = false;

    async function loadClubs() {
      try {
        /*
         * With cached clubs already on screen this is a background refresh,
         * not a blocking startup operation.
         */
        if (!clubs.length) {
          setLoadingClubs(true);
        }

        const snap = await getDocs(collection(db, "clubs"));
        const firebaseClubsRaw = snap.docs
          .map(normalizeClub)
          .filter((club) => {
            const status = String(club?.status || "").trim().toLowerCase();
            return status !== "deleted" && club?.deleted !== true;
          });
        // Display cards while member counts refresh.
        if(cancelled)return;
        const initialClubs=firebaseClubsRaw.length?firebaseClubsRaw:FALLBACK_CLUBS;
        warmCarouselLogos(initialClubs.map(clubCarouselLogo));
        setClubs(initialClubs.map(hydrateClubHubStats));
        setLoadingClubs(false);
        const firebaseClubs = await Promise.all(
          firebaseClubsRaw.map(async (club) => {
            const hydratedClub = hydrateClubHubStats(club);
            const clubId = String(hydratedClub?.id || hydratedClub?.clubId || "").trim();

            if (!clubId) return hydratedClub;

            try {
              const membersSnap = await getDocs(
                collection(db, "clubs", clubId, "publicMembers")
              );

              const activeAdministrators = membersSnap.docs
                .map(memberDoc => ({ id: memberDoc.id, ...(memberDoc.data() || {}) }))
                .filter(member => String(member.role || "").toLowerCase() === "admin" &&
                  !["deleted", "withdrawn", "terminated", "removed"].includes(
                    String(member.status || "active").toLowerCase()));
              const displayLeaderName = clubFounderName(hydratedClub, activeAdministrators);

              return {
                ...hydratedClub,
                playerCount: membersSnap.size,
                displayLeaderName,
              };
            } catch (error) {
              console.warn(
                "[HomePage_HUB] Could not load club members:",
                clubId,
                error
              );

              return hydratedClub;
            }
          })
        );

        if (!cancelled) {
          const nextClubs = firebaseClubs.length ? firebaseClubs : FALLBACK_CLUBS;
          setClubs(nextClubs);

          try {
            window.localStorage.setItem(CLUB_CACHE_KEY, JSON.stringify(nextClubs));
          } catch {
            // Ignore cache failures.
          }
        }
      } catch (error) {
        console.error("[HomePage_HUB] Failed to load clubs:", error);
        if (!cancelled) setClubs(FALLBACK_CLUBS);
      } finally {
        if (!cancelled) setLoadingClubs(false);
      }
    }

    loadClubs();

    return () => {
      cancelled = true;
    };
  }, [archiveRefresh]);

  /*
   * Launch-screen progress is deliberately capped below 100% until
   * the two blocking startup signals are genuinely ready:
   *
   *   1. Firebase auth has resolved.
   *   2. The initial clubs request has completed.
   *
   * The homepage is still mounted underneath the splash, allowing
   * Google Maps and the rest of the UI to warm up before reveal.
   */
  useEffect(() => {
    if (!startupVisible) return undefined;

    if (authReady && !loadingClubs) {
      const minimumSplashMs = 1100;
      const elapsedMs = Date.now() - startupStartedAt;
      const waitForMinimumMs = Math.max(0, minimumSplashMs - elapsedMs);

      const readyTimer = window.setTimeout(() => {
        setStartupProgress(100);
        setStartupMessage("Your football world is ready.");

        const fadeTimer = window.setTimeout(() => {
          setStartupExiting(true);

          const removeTimer = window.setTimeout(() => {
            setStartupVisible(false);
          }, 520);

          return () => window.clearTimeout(removeTimer);
        }, 260);

        return () => window.clearTimeout(fadeTimer);
      }, waitForMinimumMs);

      return () => window.clearTimeout(readyTimer);
    }

    const progressTimer = window.setInterval(() => {
      setStartupProgress((current) => {
        const next = Math.min(88, current + Math.max(1, (88 - current) * 0.08));

        if (next >= 68) {
          setStartupMessage("Preparing nearby football...");
        } else if (next >= 42) {
          setStartupMessage("Loading clubs and venues...");
        } else if (authReady) {
          setStartupMessage("Connecting clubs to your account...");
        } else {
          setStartupMessage("Connecting to your football world...");
        }

        return next;
      });
    }, 180);

    return () => window.clearInterval(progressTimer);
  }, [
    startupVisible,
    authReady,
    loadingClubs,
    startupStartedAt,
  ]);

  const visibleClubs = useMemo(() => {
    const safeClubs = clubs.length ? clubs : FALLBACK_CLUBS;

    return safeClubs
      .map((club) => {
        const clubPoint = getClubLatLng(club);
        const distanceKm = userMapLocation
          ? getDistanceKm(userMapLocation, clubPoint)
          : null;

        return {
          ...club,
          distanceKm,
          distanceLabel: formatDistanceKm(distanceKm),
        };
      })
      .sort((a, b) => {
        const aHasDistance = Number.isFinite(a.distanceKm);
        const bHasDistance = Number.isFinite(b.distanceKm);

        const aIsOwnClub = isUsersOwnClub(a);
        const bIsOwnClub = isUsersOwnClub(b);

        if (aIsOwnClub && !bIsOwnClub) return -1;
        if (bIsOwnClub && !aIsOwnClub) return 1;

        if (aHasDistance && bHasDistance) {
          return a.distanceKm - b.distanceKm;
        }

        if (aHasDistance) return -1;
        if (bHasDistance) return 1;

        if (a.id === "turf-kings") return -1;
        if (b.id === "turf-kings") return 1;
        return String(a.name || "").localeCompare(String(b.name || ""));
      });
  }, [clubs, userMapLocation]);

  const filteredVisibleClubs = useMemo(() => {
    const query = String(clubSearchQuery || "").trim().toLowerCase();

    let nextClubs = clubsInCategory(visibleClubs,clubCategoryView);

    if (clubFilter === "mine") {
      nextClubs = nextClubs.filter((club) => isUsersOwnClub(club));
    }

    if (clubFilter === "nearby") {
      const isAdminViewer = isSuperAdmin(currentUser);

      nextClubs = nextClubs.filter((club) => {
        const distanceKm = Number(club.distanceKm);

        if (!Number.isFinite(distanceKm)) return false;

        return isAdminViewer || distanceKm <= 20;
      });
    }

    if (clubFilter === "admin") {
      nextClubs = clubsInCategory(visibleClubs,clubCategoryView);
    }

    if (clubFilter === "new") {
      nextClubs = nextClubs.filter((club) => {
        const activity = Number(
          club?.hostedWeeksCount ??
            club?.gamesPlayed ??
            club?.matchesPlayed ??
            club?.completedMatchesCount ??
            club?.matchCount ??
            0
        );

        return activity <= 0;
      });
    }

    if (!query) return nextClubs;

    return nextClubs.filter((club) => {
      const haystack = [
        club?.name,
        club?.shortName,
        club?.clubName,
        club?.location,
        club?.area,
        club?.suburb,
        club?.city,
        club?.venueName,
        club?.locationDetails?.venueName,
        club?.locationDetails?.displayLocation,
        club?.locationDetails?.fullAddress,
        club?.locationDetails?.suburb,
        club?.weeklyPlayTime,
        club?.schedule?.weeklyPlayTime,
        club?.captainName,
        club?.captainFirstName,
        club?.captainSurname,
        club?.contactName,
        club?.contactEmail,
        club?.captainEmail,
        club?.adminEmail,
        club?.description,
      ].join(" ").toLowerCase();

      return haystack.includes(query);
    });
  }, [visibleClubs, clubSearchQuery, clubFilter, identity, clubCategoryView]);

  function normalizeNewClubForHome(club) {
    const fakeDocSnap = {
      id: club.id,
      data: () => club,
    };

    return normalizeClub(fakeDocSnap);
  }

  function isUsersOwnClub(club) {
    const userClubId =
      identity?.clubId ||
      identity?.homeClubId ||
      identity?.activeClubId ||
      "";

    return (
      String(club?.id || club?.clubId || "").trim().toLowerCase() ===
      String(userClubId || "").trim().toLowerCase()
    );
  }

  function openClubActions(club) {
    const missing = getMissingClubRequirements(club);
    const userCanManage = canCurrentUserManageClub(currentUser, club);

    if (missing.length && userCanManage && !isSuperAdmin(currentUser)) {
      setCompletionPromptClub(club);
      return;
    }

    if (isUsersOwnClub(club)) {
      handleViewClub(club);
      return;
    }

    setActiveClub(club);
  }

  function handleViewClub(club) {
    setActiveClub(null);
    setCompletionPromptClub(null);

    if (club?.id === "turf-kings") {
      onEnterTurfKings?.(club);
      return;
    }

    onViewClub?.(club);
  }


  function canCurrentUserSendChallenge() {
    return clubChallengesEnabled && !isPracticeMode && challengeCaptainScope === challengeScope;
  }

  async function loadInstigateClubs() {
    setInstigateLoading(true);setInstigateLoadError("");setInstigateClubs([]);
    try {
      const {clubs}=await clubChallengeRequest("instigateClubs",{});
      setInstigateClubs(clubs||[]);
    } catch (error) {
      setInstigateLoadError(error.message || "Could not load Clubs.");
    } finally {setInstigateLoading(false);}
  }

  function openInstigateMatch() {
    if (!canInstigate) return;
    setInstigateHome("");
    setInstigateAway("");
    setChallengeClub({instigate: true});
    void loadInstigateClubs();
    setHomeColour("#1d4ed8");
    setDistanceAcknowledged(false);
    setServerDistanceWarning("");
    setChallengeFormat("11v11");
    setChallengeDate("");
    setChallengeKickoff("19:00");
    setChallengeVenue("");
    setChallengeTotal("2200");
    setChallengeMessage("");
    setChallengeError("");
    setChallengeStatus("");
  }

  function openChallengeRequest(club) {
    if (!canCurrentUserSendChallenge() || isUsersOwnClub(club)) return;
    setChallengeVenue("");
    setChallengeTotal("0");
    const homeKit = clubs.find(item => item.id === identity?.clubId)?.homeColor;
    setHomeColour(/^#[0-9a-f]{6}$/i.test(homeKit || "") ? homeKit : "#1d4ed8");
    setDistanceAcknowledged(false);
    setServerDistanceWarning("");
    setActiveClub(null);
    setActiveMapClub(null);
    setChallengeClub(club);
    setChallengeFormat("5v5");
    setChallengeDate("");
    setChallengeKickoff("19:00");
    setChallengeMessage("");
    setChallengeStatus("");
    setChallengeError("");
  }

  async function handleDeleteClub(club) {
    const clubId = String(club?.id || club?.clubId || "").trim();

    if (!canManageOrganizationArchive(currentUser) || !clubId || deletingClubId) return;
    try {
      setDeletingClubId(clubId);
      if (!await confirmOrganizationArchive({kind: "club", id: clubId, name: club.name})) return;

      setClubs((current) => {
        const next = current.filter((item) => String(item?.id || item?.clubId || "") !== clubId);

        try {
          window.localStorage.setItem(CLUB_CACHE_KEY, JSON.stringify(next));
        } catch {
          // Ignore cache failures.
        }

        return next;
      });

      setActiveClub(null);
      setActiveMapClub(null);
    } catch (error) {
      console.error("[HomePage_HUB] Could not delete club:", error);
      window.alert(error.message || "Could not archive this club. Please try again.");
    } finally {
      setDeletingClubId("");
    }
  }

  async function submitChallengeRequest() {
    setChallengeError("");
    setChallengeStatus("");

    const instigated = Boolean(challengeClub?.instigate);
    if (instigated ? !canInstigate : !canCurrentUserSendChallenge()) {
      setChallengeError(instigated ? "Use your verified FANM superuser account in an Official build with challenges enabled." : "Only a verified Club captain can send a challenge.");
      return;
    }

    if (!instigated && !identity?.clubId) {
      setChallengeError("Open your own club first before sending challenges.");
      return;
    }

    if (instigated ? (!instigateHome || !instigateAway || instigateHome === instigateAway) : !challengeClub?.id) {
      setChallengeError(instigated ? "Select two different Clubs." : "Select a Club to challenge.");
      return;
    }

    if (!challengeDate) {
      setChallengeError("Please suggest a match date.");
      return;
    }

    const total = challengeTotal.trim().replace(",", ".");
    if (!/^\d{1,7}(?:\.\d{1,2})?$/.test(total)) {
      setChallengeError("Enter the total each Club must collect. Use 0 for a free match.");
      return;
    }
    const [rand, cents = ""] = total.split(".");
    const clubTotalCents = Number(rand) * 100 + Number(cents.padEnd(2, "0"));

    try {
      setIsSubmittingChallenge(true);

      await clubChallengeRequest(instigated ? "instigate" : "send", {
        homeClubId: instigated ? instigateHome : identity.clubId,
        awayClubId: instigated ? instigateAway : challengeClub.id,
        format: challengeFormat,
        proposedDate: challengeDate,
        proposedKickoff: challengeKickoff,
        venue: challengeVenue,
        clubTotalCents, ...(instigated ? {} : {homeColour}), distanceAcknowledged,
        message: challengeMessage,
      });
      setChallengeStatus(instigated
        ? "Invitations sent. Both captains must accept before signups open."
        : "Challenge sent. The other captain can review it in their Club inbox.");
      setChallengeMessage("");
    } catch (error) {
      console.error("[HomePage_HUB] Challenge request failed:", error);
      if (/km apart/i.test(error.message || "")) setServerDistanceWarning(error.message);
      else setChallengeError(error.message || "Could not send the challenge.");
    } finally {
      setIsSubmittingChallenge(false);
    }
  }


  function handleJoinExistingClub(club = null) {
    setSignupOpen(false);
    setActiveClub(null);
    setCompletionPromptClub(null);

    if (!club) {
      onFindClub?.();
      return;
    }
    if (club) {
      onJoinClub?.(club);
    }

    if (typeof onNavigateToEntryPage === "function") {
      onNavigateToEntryPage({ club, intent: "join-club" });
      return;
    }

    if (club?.id === "turf-kings") {
      onEnterTurfKings?.(club);
      return;
    }

    onFindClub?.();
  }

  function handleClubCreated(club) {
    onRegisterClub?.(club);

    setClubs((current) => {
      const withoutDuplicate = current.filter((item) => item.id !== club.id);
      return [...withoutDuplicate, normalizeNewClubForHome(club)];
    });
  }

  function handleClubUpdated(updatedClub) {
    setClubs((current) =>
      current.map((club) =>
        club.id === updatedClub.id
          ? normalizeNewClubForHome({ ...club, ...updatedClub })
          : club
      )
    );

    setActiveClub((current) =>
      current?.id === updatedClub.id
        ? normalizeNewClubForHome({ ...current, ...updatedClub })
        : current
    );
  }

  const completionMissingItems = completionPromptClub
    ? getMissingClubRequirements(completionPromptClub)
    : [];

  const selectedMapClub = activeMapClub || null;


  useEffect(() => {
    let cancelled = false;

    async function loadClubFeaturedVideos() {
      if (!visibleClubs?.length) return;

      const entries = await Promise.all(
        visibleClubs.map(async (club) => {
          const clubId = club?.id || club?.clubId || club?.slug;

          if (!clubId) return ["", null];

          try {
            const highlight = await getClubFeaturedHighlight(clubId);
            const url =
              highlight?.downloadUrl ||
              highlight?.videoUrl ||
              highlight?.mediaUrl ||
              highlight?.fileUrl ||
              highlight?.publicUrl ||
              highlight?.previewUrl ||
              highlight?.url ||
              highlight?.uri ||
              "";

            return [clubId, url || null];
          } catch (error) {
            console.warn("[TK HOME HUB] Could not load featured video:", clubId, error);
            return [clubId, null];
          }
        })
      );

      if (!cancelled) {
        setClubFeaturedVideos(Object.fromEntries(entries.filter(([clubId]) => clubId)));
      }
    }

    loadClubFeaturedVideos();

    return () => {
      cancelled = true;
    };
  }, [visibleClubs]);

  useEffect(() => {
    if (!navigator?.geolocation) {
      setLocationStatus("unsupported");
      return;
    }

    setLocationStatus("loading");

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setUserMapLocation({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        });
        setLocationStatus("granted");
      },
      () => {
        setLocationStatus("denied");
      },
      {
        enableHighAccuracy: false,
        timeout: 8000,
        maximumAge: 1000 * 60 * 10,
      }
    );
  }, []);

  const footerLogoRotation = useMemo(() => {
    const logos = [
      { src: HOME_FOOTER_LOGO_LIGHT, label: "light" },
      { src: HOME_FOOTER_LOGO_DAY, label: "day" },
      { src: HOME_FOOTER_LOGO_DARK, label: "night" },
    ];

    return [...logos].sort(() => Math.random() - 0.5);
  }, []);

  if (operationsOpen && !isPracticeMode && (canManageOrganizationArchive(currentUser) ||
      (currentUser?.uid && operationsManagerUid===currentUser.uid))) {
    return <FanmOperations director={canManageOrganizationArchive(currentUser)} user={currentUser}
      onClose={()=>setOperationsOpen(false)}
      onChallenge={canInstigate?()=>{setOperationsOpen(false);openInstigateMatch();}:null}
      onOrganizationsChanged={()=>setArchiveRefresh(count=>count+1)}/>;
  }

  return (
    <main className="homepage-hub-shell homepage-hub-shell--clubs-first">
      {startupVisible ? (
        <HomePage_HUB_StartupSplash
          progress={startupProgress}
          message={startupMessage}
          authReady={authReady}
          clubsReady={!loadingClubs}
          exiting={startupExiting}
        />
      ) : null}

      <header className="hub-topbar">
        <button
          type="button"
          className="hub-brand"
          onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
        >
          <span>
            <img
              src={HOME_TOP_LOGO}
              alt=""
              onError={(event) => {
                event.currentTarget.src = HOME_FALLBACK_LOGO;
              }}
            />
          </span>
          <strong>5 Asides Near Me</strong>
        </button>

        <nav className="hub-nav">
          {currentUser ? (
            <>
              <span
                className="hub-user-avatar"
                title={
                  homepagePlayerName ||
                  currentUser?.displayName ||
                  currentUser?.email ||
                  "Signed in"
                }
                aria-label={
                  homepagePlayerName ||
                  currentUser?.displayName ||
                  currentUser?.email ||
                  "Signed in"
                }
              >
                {homepagePlayerPortrait || currentUser?.photoURL ? (
                  <img
                    src={
                      homepagePlayerPortrait ||
                      currentUser.photoURL
                    }
                    alt=""
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <strong>
                    {String(
                      homepagePlayerName ||
                      currentUser?.displayName ||
                      currentUser?.email ||
                      "U"
                    )
                      .trim()
                      .charAt(0)
                      .toUpperCase()}
                  </strong>
                )}
              </span>


            </>
          ) : (
            <button
              type="button"
              className="hub-nav__primary"
              onClick={() => clubCategoryView==="company"?setCompanyWorkspaceOpen(true):setSignupOpen(true)}
            >
              Sign up free
            </button>
          )}
        </nav>
      </header>



      <section className="hub-clubs-section hub-clubs-section--hero" id="hub-clubs">
        <div className="hub-section-head hub-section-head--clubs-first">
          <div>
            <span className="hub-kicker">Discover clubs near you</span>
            <div style={{
              display: "flex", alignItems: "center", gap: "10px",
            }}>
            {isSuperAdmin(currentUser) ? (
              <button
                type="button"
                className={`hub-platform-view-button ${clubFilter === "admin" ? "hub-platform-view-button--active" : ""}`}
                onClick={() => {
                  setClubFilter((current) => current === "admin" ? "all" : "admin");
                  setClubSearchQuery("");
                }}
              >
                Admin
              </button>
            ) : null}
              <button
                type="button"
                onClick={() => onBackToWelcome?.()}
                aria-label="Back to welcome"
                title="Back to welcome"
                style={{
                  width: "44px", height: "44px", flexShrink: 0,
                  display: "grid", placeItems: "center",
                  borderRadius: "50%",
                  border: "1px solid rgba(148,163,184,.3)",
                  background: "rgba(15,23,42,.6)",
                  color: "#a7f3d0", fontSize: "30px",
                  lineHeight: 1, cursor: "pointer",
                }}
              >
                <span aria-hidden="true">↶</span>
              </button>
            </div>
          </div>
        </div>



        <p className="club-category-heading" aria-live="polite"><strong>{clubCategoryView==="company"?"Company clubs":"Community clubs"}</strong><span>{clubCategoryView==="company"?"Company-funded football":"Community-organised football"}</span></p>
        <div className="hub-club-filter-ribbon">
          <div className="hub-club-filter-ribbon__scroll">
            <button
              type="button"
              className={`hub-club-filter-ribbon__pill ${clubFilter === "all" ? "hub-club-filter-ribbon__pill--active" : ""}`}
              onClick={() => setClubFilter("all")}
            >
              All
            </button>

            <button
              type="button"
              className={`hub-club-filter-ribbon__pill ${clubFilter === "mine" ? "hub-club-filter-ribbon__pill--active" : ""}`}
              onClick={() => setClubFilter("mine")}
            >
              My clubs
            </button>

            <button
              type="button"
              className={`hub-club-filter-ribbon__pill ${clubFilter === "nearby" ? "hub-club-filter-ribbon__pill--active" : ""}`}
              onClick={() => setClubFilter("nearby")}
            >
              Nearby
            </button>

            <button
              type="button"
              className={`hub-club-filter-ribbon__pill ${clubFilter === "new" ? "hub-club-filter-ribbon__pill--active" : ""}`}
              onClick={() => setClubFilter("new")}
            >
              New
            </button>
          </div>

          <label className="hub-club-filter-ribbon__search">
            <input
              type="search"
              value={clubSearchQuery}
              onChange={(event) => setClubSearchQuery(event.target.value)}
              placeholder="Search club, venue or captain"
              aria-label="Search clubs"
            />
            <span>🔎</span>
          </label>
        </div>

        {loadingClubs && !clubs.length ? (
          <div className="hub-loading-card">Loading clubs...</div>
        ) : null}

        <div key={clubCategoryView} className="hub-club-carousel" aria-label={clubCategoryView==="company"?"Company Club carousel":"Community Club carousel"}>
          <button
            type="button"
            className={`hub-register-card${clubCategoryView==="company"?" company-request-card":""}`}
            onClick={() => clubCategoryView==="company"?setCompanyWorkspaceOpen(true):setSignupOpen(true)}
          >
            <span>+</span>
            <strong>{clubCategoryView==="company"?"Create a Company Club":"Register your club"}</strong>
            <small>{clubCategoryView==="company"?"Free setup for creating a company team":"Free setup for captains"}</small>
          </button>

          {filteredVisibleClubs.map((club) => {
            const clubId = club?.id || club?.clubId || club?.slug;
            const featuredVideoUrl = clubFeaturedVideos[clubId] || "";

            return (
              <HomePage_HUB_ClubCard
                key={club.id}
                club={{
                  ...club,
                  featuredVideoUrl,
                }}
                onViewClub={handleViewClub}
                onJoinClub={handleJoinExistingClub}
                onChallengeClub={openChallengeRequest}
                onDeleteClub={handleDeleteClub}
                canJoin={!isUsersOwnClub(club)}
                canChallenge={clubCategoryView==="community" && canCurrentUserSendChallenge() && !isUsersOwnClub(club)}
                canDelete={canManageOrganizationArchive(currentUser)}
              />
            );
          })}
        </div>
        <div className="club-category-switch" role="group" aria-label="Choose Club category">{[["community","Community"],["company","Company"]].map(([key,label])=><button key={key} type="button" data-category={key} aria-pressed={clubCategoryView===key} onClick={()=>{setClubCategoryView(key);setActiveMapClub(null);}}>{key==="company"&&<span className="club-category-crown" aria-hidden="true">♛</span>}{label} clubs</button>)}</div>


      </section>

      <section className="hub-map-section" aria-label="Club map preview">
        <div className="hub-map-copy">
          <span className="hub-kicker">Find football around you</span>
          <h2>Locate clubs on the map</h2>
          <p>
            As more clubs join, players can quickly spot nearby match nights and
            choose where to play.
          </p>
        </div>

        <div className="hub-map-card">
          <div className="hub-map-surface hub-map-surface--google">
            <HomePage_HUB_ClubGoogleMap
              apiKey={HAS_GOOGLE_MAPS_API_KEY ? GOOGLE_MAPS_API_KEY : ""}
              clubs={filteredVisibleClubs}
              onSelectClub={setActiveMapClub}
            />
          </div>
          {selectedMapClub ? (
            <aside className="hub-map-selected-card hub-map-selected-card--floating" onClick={(event) => event.stopPropagation()}>
              <button
                type="button"
                className="hub-map-selected-card__close"
                onClick={(event) => { event.stopPropagation(); setActiveMapClub(null); }}
                aria-label="Close selected club"
              >
                ×
              </button>

              <span className="hub-map-selected-card__kicker">Selected club</span>
              <strong>{selectedMapClub.name}</strong>
              <small>📍 {selectedMapClub.location}</small>
              <small>🕒 {selectedMapClub.weeklyPlayTime}</small>
              <p>{selectedMapClub.description}</p>

              <div className="hub-map-selected-card__actions">
                <button type="button" onClick={() => handleViewClub(selectedMapClub)}>
                  Open club
                </button>
                <button type="button" onClick={() => handleJoinExistingClub(selectedMapClub)}>
                  Join
                </button>
                <button type="button" onClick={() => openChallengeRequest(selectedMapClub)}>
                  Challenge
                </button>
              </div>
            </aside>
          ) : null}
        </div>
      </section>



      <HubMarketingAdvert audience="club"/>
      {isChallengeOrganiser && !canManageOrganizationArchive(currentUser) && <section className="hub-fanm-challenge-shortcut" aria-label="FANM exhibition organiser">
        <div><strong>FANM Club vs Club Exhibition</strong><p>Invite two Clubs to a FANM-hosted match.</p></div>
        <button type="button" className="hub-fanm-create-button" disabled={!canInstigate} onClick={openInstigateMatch}><span aria-hidden="true">⚔</span> Create FANM Challenge</button>
        {instigationBlock && <p role="status">{instigationBlock}</p>}
      </section>}
      {(canManageOrganizationArchive(currentUser) || (currentUser?.uid && operationsManagerUid === currentUser.uid)) && !isPracticeMode && <>
        <button type="button" className="fanm-operations-entry" onClick={() => setOperationsOpen(true)}>
          <span aria-hidden="true">◈</span><span><strong>FANM Operations</strong><small>Management desk</small></span><span aria-hidden="true">›</span>
        </button>

      </>}
      <footer className="hub-footer-brand hub-footer-brand--flush-photo club-marketing-footer fanm-marketing-split">
        <div className="hub-footer-logo-stage">
          {footerLogoRotation.map((logo, index) => (
            <img
              key={logo.label}
              src={logo.src}
              alt="5 Asides Near Me"
              className={`hub-footer-logo-static hub-footer-logo-static--${["one", "two", "three"][index]}`}
              onError={(event) => {
                event.currentTarget.src = HOME_TOP_LOGO;
              }}
            />
          ))}
        </div>

        <section>
          <span className="hub-kicker">Club-first football</span>
          <h2>Find football. Play today.</h2>
          <p>
            Community clubs organise their own football. Company clubs join through FANM for company-funded football. Play, connect and share your best moments.
          </p>
          <div className="hub-footer-actions">
            <button
              type="button"
              className="hub-footer-tour-button"
              onClick={() => setShowTour(true)}
            >
              Take the tour
            </button>
            <button type="button" className="hub-footer-help-button"
              aria-haspopup="dialog"
              onClick={() => setHubInfoModal({
                title: "How can we help?", body: [], isHelp: true,
              })}>
              Help? <span aria-hidden="true">🎧</span>
            </button>
          </div>

        </section>

      </footer>


      {hubInfoModal ? (
        <div className="hub-action-sheet-backdrop field-support-backdrop" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setHubInfoModal(null);
        }}>
          <section
            className={`hub-info-modal field-support-modal ${
              hubInfoModal.isHelp ? "field-support-modal--help" : ""
            }`}
            role="dialog" aria-modal="true"
            aria-label={hubInfoModal.title}>
            <button type="button" className="hub-action-sheet__close" onClick={() => setHubInfoModal(null)}>
              ×
            </button>
            <span className="hub-kicker">5 Asides Near Me</span>
            <h2>{hubInfoModal.title}</h2>
            {hubInfoModal.isHelp && (
              <p className="field-support-intro">
                Support, answers and everything you need to get started.
              </p>
            )}
            <div className="hub-info-modal__body">
              {hubInfoModal.isHelp ? (
                <ClubHubSupport openHubInfoModal={openHubInfoModal} />
              ) : hubInfoModal.body === ABOUT_RELEASE ? (
                <ul>
                  {ABOUT_RELEASE.map((item, index) => (
                    <li key={index}>{item}</li>
                  ))}
                </ul>
              ) : hubInfoModal.body.map((item, index) => (
                <p key={index}>{item}</p>
              ))}
            </div>
            {hubInfoModal.isHelp && (
              <OrganizationArchiveControls kind="club" user={currentUser} compact
                onRestored={() => setArchiveRefresh(count => count + 1)} />
            )}
            {hubInfoModal === HUB_INFO_CONTENT.terms &&
              <><a href="/terms.html">Open public Terms and Conditions</a><LegalSignature scope="club" /></>}
          </section>
        </div>
      ) : null}

      {hubContactModal ? (
        <div className="hub-action-sheet-backdrop" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setHubContactModal(null);
        }}>
          <section className="hub-info-modal" aria-label="Contact 5 Asides Near Me">
            <button type="button" className="hub-action-sheet__close" onClick={() => setHubContactModal(null)}>
              ×
            </button>
            <span className="hub-kicker">{hubContactModal === "feedback" ? "Feedback" : "Support"}</span>
            <h2>{hubContactModal === "feedback" ? "Send feedback" : "Email us"}</h2>

            <label className="hub-contact-field">
              <span>Subject</span>
              <input value={hubContactSubject} onChange={(event) => setHubContactSubject(event.target.value)} />
            </label>

            <label className="hub-contact-field">
              <span>Message</span>
              <textarea value={hubContactMessage} onChange={(event) => setHubContactMessage(event.target.value)} rows={6} placeholder="Write your message here..." />
            </label>

            <button type="button" className="hub-primary-button" onClick={sendHubContactMessage}>
              Open Gmail to send
            </button>
          </section>
        </div>
      ) : null}

      {completionPromptClub ? (
        <div
          className="hub-action-sheet-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setCompletionPromptClub(null);
          }}
        >
          <section
            className="hub-action-sheet"
            aria-label={`${completionPromptClub.name} setup reminder`}
          >
            <button
              type="button"
              className="hub-action-sheet__close"
              onClick={() => setCompletionPromptClub(null)}
            >
              ×
            </button>

            <span className="hub-kicker">Club setup reminder</span>
            <h2>{completionPromptClub.name} is not fully ready yet</h2>

            <p
              style={{
                color: "#64748b",
                fontWeight: 750,
                lineHeight: 1.5,
                marginTop: "14px",
              }}
            >
              Complete the items below so players can identify the club quickly
              and the platform can map and route payments properly.
            </p>

            <ul
              style={{
                display: "grid",
                gap: "10px",
                padding: 0,
                margin: "18px 0 0",
                listStyle: "none",
              }}
            >
              {completionMissingItems.map((item) => (
                <li
                  key={item}
                  style={{
                    padding: "12px 14px",
                    borderRadius: "16px",
                    background: "#f8fafc",
                    border: "1px solid rgba(15, 23, 42, 0.10)",
                    color: "#06152b",
                    fontWeight: 900,
                  }}
                >
                  {item}
                </li>
              ))}
            </ul>

            <div className="hub-action-sheet__buttons">
              <button
                type="button"
                onClick={() => {
                  setProfileEditorClub(completionPromptClub);
                  setCompletionPromptClub(null);
                }}
              >
                Update info
              </button>

              <button
                type="button"
                onClick={() => {
                  setActiveClub(completionPromptClub);
                  setCompletionPromptClub(null);
                }}
              >
                Continue
              </button>

              <button
                type="button"
                onClick={() => {
                  const club = completionPromptClub;
                  setCompletionPromptClub(null);
                  handleViewClub(club);
                }}
              >
                Open club
              </button>
            </div>
          </section>
        </div>
      ) : null}

      {activeClub ? (
        <div
          className="hub-action-sheet-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setActiveClub(null);
          }}
        >
          <section
            className="hub-action-sheet"
            aria-label={`${activeClub.name} actions`}
          >
            <button
              type="button"
              className="hub-action-sheet__close"
              onClick={() => setActiveClub(null)}
            >
              ×
            </button>

            <span className="hub-kicker hub-action-sheet__club-badge">{activeClub.name}</span>
            <h2>What would you like to do?</h2>

            <div className="hub-action-sheet__buttons">
              <button type="button" onClick={() => handleViewClub(activeClub)}>
                View Club
              </button>

              <button
                type="button"
                onClick={() => handleJoinExistingClub(activeClub)}
              >
                Join
              </button>

              <button
                type="button"
                onClick={() => {
                  openChallengeRequest(activeClub);
                }}
              >
                Challenge
              </button>

              {canManageOrganizationArchive(currentUser) ? (
                <button
                  type="button"
                  className="hub-danger-button"
                  disabled={deletingClubId === String(activeClub?.id || activeClub?.clubId || "")}
                  onClick={() => handleDeleteClub(activeClub)}
                >
                  {deletingClubId === String(activeClub?.id || activeClub?.clubId || "") ? "Archiving…" : "Archive Club"}
                </button>
              ) : null}

              {canCurrentUserManageClub(currentUser, activeClub) ? (
                <button
                  type="button"
                  onClick={() => {
                    setProfileEditorClub(activeClub);
                    setActiveClub(null);
                  }}
                >
                  Edit Club
                </button>
              ) : null}
            </div>
          </section>
        </div>
      ) : null}


      {challengeClub ? (
        <div
          className="hub-challenge-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setChallengeClub(null);
          }}
        >
          <section className="hub-challenge-modal" role="dialog" aria-modal="true" aria-label={challengeClub.instigate ? "Create FANM Challenge" : `Challenge ${challengeClub.name}`}>
            <button
              type="button"
              className="hub-challenge-modal__close"
              onClick={() => setChallengeClub(null)}
            >
              ×
            </button>

            <span className="hub-challenge-modal__kicker">{challengeClub.instigate ? "FANM exhibition" : "Club challenge"}</span>
            <h2>{challengeClub.instigate ? "Create FANM Challenge" : `Challenge ${challengeClub.name}`}</h2>
            <p className="hub-challenge-modal__intro">
              {challengeClub.instigate ? "Invite two Clubs. Both captains must accept." : "Propose a Club match. The other captain can accept or decline."}
            </p>

            <div className="hub-challenge-format-grid">
              {[
                ["5v5", "5-a-side"],
                ["6v6", "6-a-side"],
                ["7v7", "7-a-side"],
                ["11v11", "11-a-side"],
              ].map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  className={challengeFormat === value ? "is-selected" : ""}
                  onClick={() => setChallengeFormat(value)}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="hub-challenge-form-grid">
              {challengeClub.instigate && (instigateLoading || instigateLoadError || instigateClubs.length < 2) &&
                <div className="hub-challenge-form-grid__wide" role="status">
                  {instigateLoading ? "Loading Clubs from this database…" : instigateLoadError || "At least two active community Clubs are needed."}
                  {instigateLoadError && <button type="button" onClick={loadInstigateClubs}>Retry</button>}
                </div>}
              {challengeClub.instigate && [["Home Club", instigateHome, setInstigateHome, instigateAway],
                ["Away Club", instigateAway, setInstigateAway, instigateHome]].map(([label, value, setValue, otherId]) => (
                <label key={label}><span>{label}</span>
                  <PremiumSelect aria-label={label} optionImages={Object.fromEntries(instigateClubs.map(club => [club.id, club.logoUrl]))} value={value} disabled={instigateLoading || instigateClubs.length < 2} onChange={(event) => {setValue(event.target.value); setDistanceAcknowledged(false); setServerDistanceWarning("");}}>
                    <option value="">Select Club</option>
                    {instigateClubs.map((club) => <option key={club.id} value={club.id} disabled={club.id === otherId}>{club.name}</option>)}
                  </PremiumSelect>
                </label>
              ))}
              <label>
                <span>Suggested date</span>
                <input
                  type="date"
                  value={challengeDate}
                  onChange={(event) => setChallengeDate(event.target.value)}
                />
              </label>

              <label>
                <span>Kickoff</span>
                <input
                  type="time"
                  value={challengeKickoff}
                  onChange={(event) => setChallengeKickoff(event.target.value)}
                />
              </label>

              <label className="hub-challenge-form-grid__wide">
                <span>Venue</span>
                <input value={challengeVenue} maxLength={140}
                  onChange={(event) => setChallengeVenue(event.target.value)} placeholder="Where will you play?" />
              </label>
              <label className="hub-challenge-form-grid__wide">
                <span>{challengeClub.instigate ? "FANM total per Club (R)" : "Club contribution per side (R)"}</span>
                <input value={challengeTotal} inputMode="decimal" maxLength={10}
                  onChange={(event) => setChallengeTotal(event.target.value)} placeholder={challengeClub.instigate ? "Enter the agreed quote per Club" : "0 for a free match"} />
                <small>{challengeClub.instigate ? "Each captain collects from their players and settles with FANM." : "Optional cost share. Leave at 0 if there’s no charge."}</small>
                {challengeClub.instigate && challengeFormat === "11v11" && <small className="hub-fanm-package">
                  15 players per Club · field booking, referee, camera operator, numbered bibs and 24 × 500 mL waters per Club.
                </small>}
                {challengeClub.instigate && challengeFormat !== "11v11" && <small className="hub-fanm-package">
                  Quote the Club’s share of field hire and the agreed FANM service charge before sending. Explain what the quote includes in the message.
                </small>}
              </label>
              {!challengeClub.instigate && <label><span>Your home kit colour</span><input type="color" value={homeColour} onChange={(event) => setHomeColour(event.target.value)} />
                <small>The other captain declares their own kit.</small></label>}
              {distanceWarning && <label className="hub-challenge-distance" role="group" aria-label="Club distance warning">
                <strong>{distanceWarning}</strong>
                <span><input type="checkbox" checked={distanceAcknowledged} onChange={event => setDistanceAcknowledged(event.target.checked)} /> I’ve checked both Clubs</span>
              </label>}
              <label className="hub-challenge-form-grid__wide">
                <span>Message (optional)</span>
                <textarea
                  rows="4"
                  maxLength={600}
                  value={challengeMessage}
                  onChange={(event) => setChallengeMessage(event.target.value)}
                  placeholder="Example: We are available next Friday evening. Let us know if this works."
                />
              </label>
            </div>

            {challengeError ? <p className="hub-challenge-error">{challengeError}</p> : null}
            {challengeStatus ? <p className="hub-challenge-success">{challengeStatus}</p> : null}

            <div className="hub-challenge-actions">
              <button type="button" onClick={() => setChallengeClub(null)}>
                Cancel
              </button>
              <button
                type="button"
                onClick={submitChallengeRequest}
                disabled={isSubmittingChallenge || Boolean(challengeStatus) || !challengeVenue.trim() || !challengeTotal.trim() ||
                  (Boolean(distanceWarning) && !distanceAcknowledged) ||
                  (challengeClub.instigate && (instigateLoading || !instigateHome || !instigateAway || instigateHome === instigateAway))}
              >
                {isSubmittingChallenge ? "Sending…" : challengeClub.instigate ? "Invite both Clubs" : "Send challenge"}
              </button>
            </div>
          </section>
        </div>
      ) : null}

      {companyWorkspaceOpen&&<CompanyClubWorkspace onClubCreated={async id=>{const snap=await getDoc(doc(db,"clubs",id));if(snap.exists()){const company=normalizeClub(snap);setClubs(current=>[...current.filter(c=>c.id!==id),company]);}}} onClose={()=>setCompanyWorkspaceOpen(false)}/>}
      <HomePage_HUB_SignupModal
        isOpen={signupOpen}
        onClose={() => setSignupOpen(false)}
        onRequestCompanyClub={() => {setClubCategoryView("company");setCompanyWorkspaceOpen(true);}}
        onClubCreated={handleClubCreated}
      />

      <HomePage_HUB_ClubProfileEditorModal
        isOpen={Boolean(profileEditorClub)}
        club={profileEditorClub}
        onClose={() => setProfileEditorClub(null)}
        onSaved={handleClubUpdated}
      />

      {showTour ? (
        <div className="hub-tour-modal-backdrop" onClick={() => setShowTour(false)}>
          <section className="hub-tour-modal" role="dialog" aria-modal="true" aria-label="Take the tour" onClick={(event) => event.stopPropagation()}>
            <button
              type="button"
              className="hub-tour-modal-close"
              onClick={() => setShowTour(false)}
              aria-label="Close tour"
            >
              ×
            </button>

            <p className="hub-tour-modal-kicker">Choose your guide</p>
            <h2>Start with the right tour</h2>
            {isPlatformAdmin && <section className="hub-superuser-tools hub-tour-fanm" aria-label="FANM superuser tools">
              <p className="hub-tour-modal-kicker">FANM · Superuser</p>
              {onOpenVerificationDesk&&<button type="button" className="hub-platform-view-button"
                onClick={()=>{setShowTour(false);onOpenVerificationDesk();}}>Club verification</button>}
              <button type="button" className="hub-platform-view-button" aria-expanded={environmentToolsOpen}
                onClick={() => setEnvironmentToolsOpen((value) => !value)}>Database environment</button>
              {environmentToolsOpen && <FirebaseEnvironmentControl user={currentUser} />}
            </section>}

            <div className="hub-tour-video-grid">
              <button
                type="button"
                className="hub-tour-video-card"
                onClick={() => window.open("/club-leader-tour", "_self")}
              >
                <span>Club leader guide</span>
                <small>Set up clubs, payments, players and match flow.</small>
              </button>

              <button
                type="button"
                className="hub-tour-video-card"
                onClick={() => window.open("/player-tour", "_self")}
              >
                <span>Player guide</span>
                <small>Find clubs, sign up, play and follow highlights.</small>
              </button>
            </div>
          </section>
        </div>
      ) : null}


      <div
        aria-label="Public booking policies"
        style={{
          padding: "18px 16px",
          textAlign: "center",
          background: "transparent",
          color: "#c8d9e5",
          fontSize: 13,
          lineHeight: 1.7,
        }}
      >
        <a href="/terms.html" style={{ color: "#8ce5c1" }}>
          Terms and Conditions · Refunds · Cancellation · Delivery
        </a>
        <br />
        <a href="mailto:support@5asidesnearme.com"
          style={{ color: "#c8d9e5" }}>
          Contact 5 Asides Near Me support
        </a>
      </div>
    </main>
  );
}


function ClubHubSupport({ openHubInfoModal }) {
  return (
<div className="hub-premium-footer-panels" aria-label="5 Asides Near Me support, FAQs and quick links">
          <section className="hub-premium-footer-card">
            <h3>Need help? <span>🎧</span></h3>

            <a className="hub-premium-footer-row" href="mailto:support@5asidesnearme.com">
              <span className="hub-premium-footer-icon">✉️</span>
              <span>
                <strong>Email us</strong>
                <small>support@5asidesnearme.com</small>
              </span>
              <em>›</em>
            </a>

            <a className="hub-premium-footer-row" href="https://wa.me/27762849740" target="_blank" rel="noreferrer">
              <span className="hub-premium-footer-icon">💬</span>
              <span>
                <strong>Chat on WhatsApp</strong>
                <small>We’re here to help</small>
              </span>
              <em>›</em>
            </a>

            <div className="hub-premium-footer-row hub-premium-footer-row--static">
              <span className="hub-premium-footer-icon">🕒</span>
              <span>
                <strong>Support hours</strong>
                <small>Mon–Fri: 08:00–18:00 SAST</small>
              </span>
            </div>
          </section>

          <section className="hub-premium-footer-card">
            <h3>FAQs <span>❔</span></h3>
            <button type="button" className="hub-premium-footer-row" onClick={() => openHubInfoModal("joinClub")}>
              <span><strong>How do I join a club?</strong></span>
              <em>›</em>
            </button>
            <button type="button" className="hub-premium-footer-row" onClick={() => openHubInfoModal("payments")}>
              <span><strong>How do payments work?</strong></span>
              <em>›</em>
            </button>
            <button type="button" className="hub-premium-footer-row" onClick={() => openHubInfoModal("challengeClub")}>
              <span><strong>How do I challenge another club?</strong></span>
              <em>›</em>
            </button>
            <button type="button" className="hub-premium-footer-view-all" onClick={() => openHubInfoModal("joinClub")}>
              View FAQs <span>›</span>
            </button>
          </section>

          <section className="hub-premium-footer-card">
            <h3>Quick links <span>🔗</span></h3>
            <button
              type="button"
              className="hub-premium-footer-row"
              onClick={() => openHubInfoModal("about")}
            >
              <span className="hub-premium-footer-icon">👥</span>
              <span><strong>About 5 Asides Near Me</strong></span>
              <em>›</em>
            </button>
            <button type="button" className="hub-premium-footer-row" onClick={() => openHubInfoModal("terms")}>
              <span className="hub-premium-footer-icon">📄</span>
              <span><strong>Terms & Privacy</strong></span>
              <em>›</em>
            </button>

          </section>
        </div>
  );
}
