import {fieldHoursError} from "../../core/fieldOperatingHours.mjs";
/*
 * VENUE LEAGUE UI CLONE
 *
 * Visual structure copied from the proven Club component.
 * All data access must remain beneath Venue League paths.
 */
// src/components/HomePage_HUB/HomePage_HUB_VenueProfileEditorModal.jsx

import React, { useEffect, useMemo, useState } from "react";
import HomePage_HUB_ClubRegisterForm from "./HomePage_HUB_ClubRegisterForm";
import FieldLogoDesigner from "../FieldLogoDesigner.jsx";
import FieldScheduleInputs from "../FieldScheduleInputs.jsx";
import {fieldLogoStudioRequest} from "../../storage/fieldLogoStudioGateway.js";
import HomePage_HUB_CaptainVerification from "./HomePage_HUB_CaptainVerification";


function parseWeeklyPlayTime(value = "") {
  const text = String(value || "").trim();
  if (!text) return { playDay: "", playTime: "" };

  const dayMatch = text.match(/\b(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)s?\b/i);
  const timeMatch = text.match(/\b([01]?\d|2[0-3]):[0-5]\d\b/);

  return {
    playDay: dayMatch
      ? dayMatch[1].charAt(0).toUpperCase() + dayMatch[1].slice(1).toLowerCase()
      : "",
    playTime: timeMatch ? timeMatch[0] : "",
  };
}

function getDraftFromClub(club = {}, adminIdentity = {}) {
  const raw = {...(club?.raw || {}), ...(club || {})};
  const source = {...raw, locationDetails: raw.location && typeof raw.location === "object" ? raw.location : raw.locationDetails || {}};
  const admin = adminIdentity || {};
  const weeklyPlayTime =
    source?.weeklyPlayTime ||
    source?.schedule?.weeklyPlayTime ||
    club.weeklyPlayTime ||
    "";

  const parsedWeekly = parseWeeklyPlayTime(weeklyPlayTime);

  const captainName =
    source?.captain?.name ||
    source.captainName ||
    admin.fullName ||
    admin.displayName ||
    "";
  const captainParts = String(captainName || "").trim().split(/\s+/).filter(Boolean);
  const city = source?.location?.city || source?.locationDetails?.city || source.city || "";
  const province =
    source?.location?.province || source?.locationDetails?.province ||
    source.province ||
    (String(city).trim().toLowerCase() === "cape town" ? "Western Cape" : "");

  return {
    clubName: source.name || source.clubName || club.name || "",
    clubId: source.id || source.clubId || club.id || "",
    venueName: source?.location?.venueName || source?.locationDetails?.venueName || source.venueName || "",
    address: source?.location?.address || source?.locationDetails?.address || source.address || "",
    suburb: source?.location?.suburb || source?.locationDetails?.suburb || source.area || source.suburb || club.area || "",
    city,
    province,
    country: source?.location?.country || source?.locationDetails?.country || source.country || "South Africa",
    latitude: source?.location?.latitude ?? source?.locationDetails?.latitude ?? source.latitude ?? source?.geo?.lat ?? null,
    longitude: source?.location?.longitude ?? source?.locationDetails?.longitude ?? source.longitude ?? source?.geo?.lng ?? null,
    googlePlaceId: source?.location?.googlePlaceId || source?.locationDetails?.googlePlaceId || source?.locationDetails?.placeId || source.googlePlaceId || "",
    venueVerificationStatus: source?.locationDetails?.verificationStatus || "",
    operatingHours: source.operatingHours || source.schedule?.operatingHours || {},
    timezone: source.timezone || source.schedule?.timezone || "Africa/Johannesburg",
    websiteUrl: source.websiteUrl || source.website || "",
    managementPhone: source.managementPhone || source.managerContact?.phoneNumber || source.managerContact?.whatsappNumber || "",
    playDay: source?.schedule?.playDay || source.playDay || parsedWeekly.playDay,
    playTime: source?.schedule?.playTime || source.playTime || parsedWeekly.playTime,
    playEndTime: source?.schedule?.playEndTime || source.playEndTime || "",
    weeklyPlayTime,
    timezone: source?.schedule?.timezone || source.timezone || "Africa/Johannesburg",
    captainName,
    founderFirstName: source.founderFirstName || admin.firstName || admin.shortName || captainParts[0] || "",
    founderSurname: source.founderSurname || admin.surname || admin.lastName || captainParts.slice(1).join(" ") || "",
    captainEmail: source?.captain?.email || source.captainEmail || admin.email || "",
    captainWhatsApp:
      source?.captain?.whatsappNumber ||
      source?.captain?.phoneNumber ||
      source.captainWhatsApp ||
      admin.whatsappNumber ||
      admin.phoneNumber ||
      "",
    accent: source.accent || club.accent || "#16a34a",
    logoText: source.logoText || club.logoText || "FC",
  };
}


function getBankingDraftFromClub(club = {}) {
  const source = {...(club?.raw || {}), ...(club || {})};
  return {
    bankName: source?.banking?.bankName || "",
    accountHolder: source?.banking?.accountHolder || "",
    accountNumber: source?.banking?.accountNumber || "",
    branchCode: source?.banking?.branchCode || "",
    paymentReference: source?.banking?.paymentReference || "",
    normalMatchFee: source?.banking?.normalMatchFee || source?.payments?.normalMatchFee || "",
  };
}

function getLogoDraftFromClub(club = {}) {
  const source = {...(club?.raw || {}), ...(club || {})};

  return {
    localDesignSpec: source?.branding?.spec,
    logoChanged: false,
    logoFile: null,
    uploadedLogoUrl:
      source.logoUrl ||
      source.image ||
      source?.branding?.uploadedLogoUrl ||
      source?.media?.logoOriginalUrl ||
      club.logoUrl ||
      club.image ||
      "",
    selectedGeneratedLogo: club?.branding?.selectedGeneratedLogo || "",
    generatedLogoPrompt: club?.branding?.generatedLogoPrompt || "",
    generatedLogoSvg: club?.branding?.generatedLogoSvg || "",
    generatedLogoDataUrl: club?.branding?.generatedLogoDataUrl || "",
    galleryFiles: [],
  };
}

export default function HomePage_HUB_VenueProfileEditorModal({
  club,
  isOpen,
  onClose,
  onSaved,
  adminIdentity = {},
}) {
  const [step, setStep] = useState(1);
  const [clubDraft, setClubDraft] = useState(() =>
    getDraftFromClub(club || {}, adminIdentity)
  );

  const [logoDraft, setLogoDraft] = useState(() =>
    getLogoDraftFromClub(club || {})
  );

  const [captainVerificationConfirmed, setCaptainVerificationConfirmed] = useState(false);

  const [bankingDraft, setBankingDraft] = useState(() =>
    getBankingDraftFromClub(club || {})
  );

  const [saving, setSaving] = useState(false);
  const [errorText, setErrorText] = useState("");

  const clubId = useMemo(() => club?.id || clubDraft.clubId, [club?.id, clubDraft.clubId]);

  useEffect(() => {
    if (!isOpen || !club?.id) return;

    setClubDraft(getDraftFromClub(club, adminIdentity));
    setLogoDraft(getLogoDraftFromClub(club));
    setBankingDraft(getBankingDraftFromClub(club));
    setStep(1);
    setErrorText("");
  }, [isOpen, club?.id, adminIdentity?.email, adminIdentity?.fullName, adminIdentity?.whatsappNumber]);

  if (!isOpen || !club?.id) return null;

  async function saveClubProfile() {
    setErrorText("");

    try {
      const hoursError=fieldHoursError(clubDraft.operatingHours);
      if(hoursError){setStep(1);throw new Error(hoursError);}
      setSaving(true);

      if (logoDraft.isPreparingUpload) throw new Error("Wait for the logo image to finish preparing.");
      const result = await fieldLogoStudioRequest({
        action:"update", venueId:clubId, draft:clubDraft, bankingDraft,
        logo:{unchanged:!logoDraft.logoChanged, spec:logoDraft.localDesignSpec,
          stockId:logoDraft.stockDesignId || "", carouselLogo: logoDraft.carouselLogo || "", uploadDataUrl:logoDraft.preparedUploadDataUrl || ""},
      });
      const updatedClub = result.venue;

      onSaved?.({
        ...club,
        ...updatedClub,
      });

      onClose?.();
    } catch (error) {
      console.error("[HomePage_HUB] Failed to update Field profile:", error);
      setErrorText(error?.message || "Failed to update Field profile.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="hub-modal-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !saving) onClose?.();
      }}
    >
      <section
        className="hub-modal"
        role="dialog"
        aria-modal="true"
        aria-label={`Edit ${club.name || "Field"} profile`}
      >
        <header className="hub-modal__header">
          <div>
            <span>Field profile</span>
            <h2>Edit {club.name || "Field"}</h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Field profile editor"
            disabled={saving || Boolean(logoDraft.isPreparingUpload)}
          >
            ×
          </button>
        </header>

        <div className="hub-stepper" aria-label="Field profile editor steps">
          {[1, 2, 3, 4].map((item) => (
            <button
              key={item}
              type="button"
              className={step === item ? "is-active" : ""}
              onClick={() => setStep(item)}
              disabled={saving || Boolean(logoDraft.isPreparingUpload)}
            >
              {item}
            </button>
          ))}
        </div>

        {step === 1 ? (
          <>
            <HomePage_HUB_ClubRegisterForm clubDraft={clubDraft} onChange={setClubDraft} showPlaySchedule={false} entityType="field"/>
            <label className="hub-field"><span>Field website (optional)</span><input value={clubDraft.websiteUrl || ""} onChange={event => setClubDraft({...clubDraft,websiteUrl:event.target.value})} placeholder="https://yourfield.co.za"/></label>
            <FieldScheduleInputs draft={clubDraft} onChange={setClubDraft}/>
          </>
        ) : null}

        {step === 2 ? (
          <HomePage_HUB_CaptainVerification
            entityType="field"
            clubDraft={clubDraft}
            onClubDraftChange={setClubDraft}
            verificationConfirmed={captainVerificationConfirmed}
            onVerificationConfirmed={setCaptainVerificationConfirmed}
          />
        ) : null}

        {step === 3 ? (
          <FieldLogoDesigner
            clubDraft={{ ...clubDraft, clubId }}
            logoDraft={logoDraft}
            onChange={setLogoDraft}
          />
        ) : null}

        {step === 4 ? (
          <div className="hub-form-section">
            <h3>Review and save</h3>
            <p className="hub-muted">
              Check your Field details, contact confirmation and logo before saving.
            </p>

            <div className="hub-review-list">
              <div>
                <strong>Field</strong>
                <span>{clubDraft.clubName || "Not set"}</span>
              </div>
              <div>
                <strong>Venue</strong>
                <span>{clubDraft.venueName || clubDraft.city || "Not set"}</span>
              </div>
              <div>
                <strong>Field contact</strong>
                <span>{clubDraft.founderFirstName} {clubDraft.founderSurname}</span>
              </div>
              <div>
                <strong>WhatsApp</strong>
                <span>{clubDraft.captainWhatsApp || "Not set"}</span>
              </div>
            </div>
          </div>
        ) : null}

        {errorText ? <div className="hub-error-box">{errorText}</div> : null}

        <footer className="hub-modal__footer">
          <button
            type="button"
            className="hub-secondary-button"
            disabled={saving || Boolean(logoDraft.isPreparingUpload)}
            onClick={() => (step === 1 ? onClose?.() : setStep((current) => Math.max(1, current - 1)))}
          >
            {step === 1 ? "Cancel" : "Back"}
          </button>

          {step < 4 ? (
            <button
              type="button"
              className="hub-primary-button"
              disabled={saving || Boolean(logoDraft.isPreparingUpload)}
              onClick={() => setStep((current) => Math.min(4, current + 1))}
            >
              Continue
            </button>
          ) : (
            <button
              type="button"
              className="hub-primary-button"
              disabled={saving || Boolean(logoDraft.isPreparingUpload)}
              onClick={saveClubProfile}
            >
              {saving ? "Saving..." : "Save Field"}
            </button>
          )}
        </footer>
      </section>
    </div>
  );
}
