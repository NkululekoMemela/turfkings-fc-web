// src/components/HomePage_HUB/HomePage_HUB_SignupModal.jsx

import React, { useMemo, useState, useEffect, useRef } from "react";
import HomePage_HUB_MerchantRegistration from "./HomePage_HUB_MerchantRegistration.jsx";
import {merchantDraftError,merchantSubmission} from "../../core/clubMerchantRegistration.mjs";
import {submitClubMerchant} from "../../storage/clubMerchantsGateway.js";
import HomePage_HUB_ClubRegisterForm from "./HomePage_HUB_ClubRegisterForm";
import HomePage_HUB_LogoGenerator from "./HomePage_HUB_LogoGenerator";
import ClubAuthorityPanel from "../ClubAuthorityPanel.jsx";
import { slugifyClubName } from "../../core/homePageHubLogoUtils";
import { auth } from "../../firebaseConfig";
import {
  createHomePageHubClub,
  updateHomePageHubClub,
} from "../../storage/homePageHubClubRepository";

const INITIAL_CLUB_DRAFT = {
  clubName: "",
  clubId: "",
  venueName: "",
  address: "",
  suburb: "",
  city: "",
  province: "",
  country: "South Africa",
  playDay: "",
  playTime: "",
  weeklyPlayTime: "",
  timezone: "Africa/Johannesburg",
  founderFirstName: "",
  founderSurname: "",
  captainName: "",
  captainEmail: "",
  captainWhatsApp: "",
  accent: "#16a34a",
  logoText: "FC",
};

function isValidEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || "").trim());
}

export default function HomePage_HUB_SignupModal({
  isOpen,
  onClose,
  onRequestCompanyClub,
  onClubCreated,
}) {
  const [mode, setMode] = useState("choice");
  const [step, setStep] = useState(1);
  const [merchantDraft,setMerchantDraft] = useState({mode:"later"});
  const [createdClubPending,setCreatedClubPending] = useState(null);
  const [clubDraft, setClubDraft] = useState(INITIAL_CLUB_DRAFT);
  const [logoDraft, setLogoDraft] = useState({});
  const [authorityReady, setAuthorityReady] = useState(false);
  const [bankingDraft, setBankingDraft] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [errorText, setErrorText] = useState("");
  const [pendingCreatedClubId, setPendingCreatedClubId] = useState("");
  const [mediaSetupPending, setMediaSetupPending] = useState(false);
  const contentRef=useRef(null);
  useEffect(()=>{contentRef.current?.scrollTo?.({top:0,behavior:"instant"});},[step,mode]);
  useEffect(()=>{if(errorText)contentRef.current?.querySelector(".hub-error-box")?.scrollIntoView?.({block:"nearest"});},[errorText]);

  const clubId = useMemo(
    () => slugifyClubName(clubDraft.clubId || clubDraft.clubName),
    [clubDraft.clubId, clubDraft.clubName]
  );

  const showLocalQuickFill =
    typeof window !== "undefined" &&
    ["localhost", "127.0.0.1"].includes(window.location.hostname);

  function quickFillTestData() {
    const testNumber = String(Date.now()).slice(-5);
    const testClubName = `Test FC ${testNumber}`;

    setClubDraft({
      ...INITIAL_CLUB_DRAFT,
      clubName: testClubName,
      clubId: slugifyClubName(testClubName),
      venueName: "Wynberg Sports Club",
      address: "Wynberg, Cape Town",
      suburb: "Wynberg",
      city: "Cape Town",
      province: "Western Cape",
      country: "South Africa",
      latitude: -34.0048,
      longitude: 18.4681,
      playDay: "Wednesday",
      playTime: "19:00",
      weeklyPlayTime: "Wednesdays · 19:00",
      timezone: "Africa/Johannesburg",
      founderFirstName: "Nkululeko",
      founderSurname: "Memela",
      captainName: "Nkululeko Memela",
      captainEmail: auth.currentUser?.email || "nkululeko.memela+test@gmail.com",
      captainWhatsApp: "+27 76 284 9740",
      accent: "#16a34a",
      logoText: "TF",
    });

    setAuthorityReady(false);
    setErrorText("");
  }

  if (!isOpen) return null;

  function resetAndClose() {
    setMode("choice");
    setStep(1);
    setErrorText("");
    setSubmitting(false);
    setAuthorityReady(false);
    setPendingCreatedClubId("");
    setMediaSetupPending(false);
    setMerchantDraft({mode:"later"});
    setCreatedClubPending(null);
    onClose?.();
  }

  function validateStep(stepNumber) {
    if (stepNumber === 1) {
      if (!clubDraft.clubName.trim()) return "Club name is required.";
      if (clubDraft.clubName.trim().length > 16) return "Club name must be 16 characters or less.";
      if (!clubId) return "Club ID could not be created from the club name.";

      if (!clubDraft.googlePlaceId || clubDraft.latitude==null || clubDraft.longitude==null) return "Choose your exact address from Google suggestions so we can find nearby Fields.";
      if (!clubDraft.venueName?.trim()) return "Venue name is required.";
      if (!clubDraft.city?.trim()) return "City is required.";
      if (!clubDraft.country?.trim()) return "Country is required.";
      if (!clubDraft.playDay?.trim()) return "Playing day is required.";
      if (!clubDraft.playTime?.trim()) return "Playing time is required.";

      if (!clubDraft.founderFirstName?.trim()) return "First name is required.";
      if (clubDraft.founderFirstName.trim().length > 20) return "First name must be 20 characters or less.";

      if (!clubDraft.founderSurname?.trim()) return "Surname is required.";
      if (clubDraft.founderSurname.trim().length > 24) return "Surname must be 24 characters or less.";

      if (!clubDraft.captainEmail.trim()) return "Email is required.";
      if (!isValidEmail(clubDraft.captainEmail)) return "Email is not valid.";

      if (!clubDraft.captainWhatsApp?.trim()) return "WhatsApp number is required.";
      if (clubDraft.captainWhatsApp.trim().length > 20) return "WhatsApp number must be 20 characters or less.";
    }

    if (stepNumber === 2 && !authorityReady) return "Choose your Field and send the identity-check request in step 2. You can finish setup while it is reviewed.";

    if (stepNumber === 3) {
      if (
        !logoDraft?.logoFile &&
        !logoDraft?.selectedGeneratedLogoId &&
        !logoDraft?.generatedLogoDataUrl
      ) {
        return "Please upload a badge or choose a starter badge before continuing.";
      }
    }

    if (stepNumber === 4) return merchantDraftError(merchantDraft);
    return "";
  }

  function validateBeforeSubmit() {
    return validateStep(1) || validateStep(2) || validateStep(3) || validateStep(4);
  }

  function goToStep(nextStep) {
    if (nextStep <= step) {
      setErrorText("");
      setStep(nextStep);
      return;
    }

    for (let item = step; item < nextStep; item += 1) {
      const stepError = validateStep(item);
      if (stepError) {
        setErrorText(stepError);
        setStep(item);
        return;
      }
    }

    setErrorText("");
    setStep(nextStep);
  }

  async function createClub() {
    setErrorText("");

    const validationError = validateBeforeSubmit();

    if (validationError) {
      setErrorText(validationError);
      setStep(!authorityReady ? 2 : merchantDraftError(merchantDraft) ? 4 : 1);
      return;
    }

    let savedClub = createdClubPending;
    try {
      setSubmitting(true);

      const founderName = `${clubDraft.founderFirstName || ""} ${clubDraft.founderSurname || ""}`
        .replace(/\s+/g, " ")
        .trim();

      const preparedClubDraft = {
        ...clubDraft,
        captainName: founderName,
        captainVerificationStatus: authorityReady
          ? "authority_request_sent"
          : "not_started",
        captainVerificationMethod: "independent_review_requested",
        captainVerificationRequestedAtClient: authorityReady
          ? new Date().toISOString()
          : "",
      };

      const preparedBankingDraft = {
        ...bankingDraft,
        founderProgrammeActive: true,
        paymentCollectionMode: "founder_programme_free",
      };

      let createdClub = savedClub;
      if (!createdClub) {
        createdClub = mediaSetupPending && pendingCreatedClubId
          ? await updateHomePageHubClub({clubId:pendingCreatedClubId,clubDraft:preparedClubDraft,logoDraft,bankingDraft:preparedBankingDraft})
          : await createHomePageHubClub({clubId,clubDraft:preparedClubDraft,logoDraft,bankingDraft:preparedBankingDraft});
      }

      if (createdClub?.mediaSetupPending) {
        setPendingCreatedClubId(createdClub.id || clubId);
        setMediaSetupPending(true);
        setStep(3);
        setErrorText(
          "Your club was created successfully, but we could not finish saving the badge. Select Finish club setup to try again."
        );
        return;
      }

      savedClub = createdClub;
      setCreatedClubPending(createdClub);
      setMediaSetupPending(false);
      if (merchantDraft.mode === "connect") {
        await submitClubMerchant(createdClub.id || pendingCreatedClubId || clubId, merchantSubmission(merchantDraft));
      }
      onClubCreated?.(createdClub);
      resetAndClose();
    } catch (error) {
      console.error(
        mediaSetupPending
          ? "[HomePage_HUB] Failed to finish club setup:"
          : "[HomePage_HUB] Failed to create club:",
        error
      );

      setErrorText(
        savedClub
          ? "Your Club was created. Its Payfast registration could not be saved: " + (error?.message || "Please retry, or choose Set it up later.")
          : mediaSetupPending
          ? "Your club is safe, but the badge still could not be saved. Please try again."
          : error?.message ||
              "Failed to create club. Check Firebase permissions and try again."
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="hub-modal-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !submitting) resetAndClose();
      }}
    >
      <section
        className="hub-modal hub-modal--club-signup"
        role="dialog"
        aria-modal="true"
        aria-label="Sign up free"
      >
        <header className="hub-modal__header">
          <div>
            <span>Free signup</span>
            <h2>{mode === "register" ? "Create a Community Club" : "Start a club"}</h2>
          </div>

          <button
            type="button"
            onClick={resetAndClose}
            aria-label="Close signup modal"
            disabled={submitting}
          >
            ×
          </button>
        </header>

        {mode === "choice" ? (
          <div className="hub-choice-grid">
            <button type="button" className="hub-company-choice" onClick={() => {resetAndClose();onRequestCompanyClub?.();}}>
              <span>⚽</span>
              <strong>Create a Company Club</strong>
              <small>
                Company-funded football. Send a join request and FANM will help set up your club.
              </small>
            </button>

            <button type="button" onClick={() => setMode("register")}>
              <span>🏟️</span>
              <strong>Create a Community Club</strong>
              <small>
                Run your community club, customise its badge and invite your players.
              </small>
            </button>
          </div>
        ) : null}

        {mode === "register" ? (
          <>
            <div className="hub-stepper" aria-label="Club registration steps">
              {[1, 2, 3, 4].map((item) => (
                <button
                  key={item}
                  type="button"
                  className={step === item ? "is-active" : ""}
                  onClick={() => goToStep(item)}
                  disabled={submitting || Boolean(createdClubPending)}
                >
                  {item}
                </button>
              ))}
            </div>

            <div className="hub-signup-content" ref={contentRef}>
            {step === 1 ? (
              <HomePage_HUB_ClubRegisterForm
                clubDraft={clubDraft}
                onChange={setClubDraft}
                onQuickFill={quickFillTestData}
              />
            ) : null}

            {step === 2 ? (
              <ClubAuthorityPanel clubId={clubId} clubName={clubDraft.clubName}
                contactPhone={clubDraft.captainWhatsApp || ""} representativeName={`${clubDraft.founderFirstName || ''} ${clubDraft.founderSurname || ''}`.trim()}
                onPhoto={url=>setClubDraft(old=>({...old,captainPhotoUrl:url}))} location={clubDraft.locationDetails||clubDraft} usualSlot={`${clubDraft.playDay||""} ${clubDraft.playTime||""}`.trim()} onSubmitted={()=>setStep(3)} onApproved={setAuthorityReady}/>
            ) : null}

            {step === 3 ? (
              <HomePage_HUB_LogoGenerator
                clubDraft={{ ...clubDraft, clubId }}
                logoDraft={logoDraft}
                onChange={setLogoDraft}
              />
            ) : null}

            {step === 4 ? <HomePage_HUB_MerchantRegistration
              draft={{representativeName:`${clubDraft.founderFirstName||""} ${clubDraft.founderSurname||""}`.trim(),payfastEmail:clubDraft.captainEmail||"",...merchantDraft}} onChange={setMerchantDraft} disabled={submitting}
            /> : null}

            {errorText ? <div className="hub-error-box">{errorText}</div> : null}

            </div>
            <footer className="hub-modal__footer">
              <button
                type="button"
                className="hub-secondary-button"
                disabled={submitting || mediaSetupPending || Boolean(createdClubPending)}
                onClick={() =>
                  step === 1
                    ? setMode("choice")
                    : setStep((current) => Math.max(1, current - 1))
                }
              >
                Back
              </button>

              {step < 4 ? (
                <button
                  type="button"
                  className="hub-primary-button"
                  disabled={submitting || (step === 2 && !authorityReady)}
                  onClick={() => goToStep(Math.min(4, step + 1))}
                >
                  {step === 2 && !authorityReady ? "Send request first" : "Continue"}
                </button>
              ) : (
                <button
                  type="button"
                  className="hub-primary-button"
                  onClick={createClub}
                  disabled={submitting}
                >
                  {submitting ? (createdClubPending ? "Saving payment setup..." : "Creating club...") : createdClubPending ? "Finish Club setup" : merchantDraft.mode === "connect" ? "Create Club and submit payment setup" : "Create Club"}
                </button>
              )}
            </footer>
          </>
        ) : null}
      </section>
    </div>
  );
}
