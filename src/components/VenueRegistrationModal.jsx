import {normaliseManagementPhone} from '../../functions/fieldManagementPhone.mjs';
import PremiumSelect from "./PremiumSelect.jsx";
import {fieldHoursError} from "../core/fieldOperatingHours.mjs";
import React, {
  useMemo,
  useState,
} from "react";
import { auth } from "../firebaseConfig.js";
import HomePage_HUB_GoogleVenueInput from "./HomePage_HUB/HomePage_HUB_GoogleVenueInput.jsx";
import FieldScheduleInputs from "./FieldScheduleInputs.jsx";
import FieldLogoDesigner from "./FieldLogoDesigner.jsx";
import {fieldLogoStudioRequest} from "../storage/fieldLogoStudioGateway.js";


const INITIAL_DRAFT = {
  name: "",
  operatingHours: {}, timezone: "Africa/Johannesburg",
  city: "",
  suburb: "",
  address: "",
  province: "",
  country: "South Africa",
  latitude: null,
  longitude: null,
  googlePlaceId: "",
  websiteUrl: "",
  managementPhone: "",
  creatorRole: "",
  staffFirstName: "",
  staffSurname: "",
  staffEmail: "",
  staffWhatsApp: "",
  accent: "#16a34a",
  logoText: "FV",
};

function initials(value) {
  return String(value || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase())
    .join("") || "FV";
}

function slug(value) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function validEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(
    String(value || "").trim()
  );
}

export default function VenueRegistrationModal({
  isOpen,
  onClose,
  onVenueCreated,
}) {
  const [step, setStep] = useState(1);
  const [draft, setDraft] = useState(() => ({
    ...INITIAL_DRAFT,
    staffEmail: auth.currentUser?.email || "",
  }));
  const [logoDraft, setLogoDraft] = useState({});
  const [registrationRequestId, setRegistrationRequestId] = useState(() => crypto.randomUUID());
  const [createdVenueId, setCreatedVenueId] =
    useState("");
  const [submitting, setSubmitting] =
    useState(false);
  const [errorText, setErrorText] = useState("");

  const venueIdentity = useMemo(
    () => ({
      clubName: draft.name,
      clubId: slug(draft.name),
      accent: draft.accent,
      logoText: draft.logoText,
    }),
    [
      draft.name,
      draft.accent,
      draft.logoText,
    ]
  );

  if (!isOpen) return null;

  function updateField(field, value) {
    setDraft((current) => {
      const next = {
        ...current,
        [field]: value,
      };

      if (field === "name") {
        next.logoText = initials(value);
      }

      return next;
    });
  }

  function selectGoogleVenue(place) {
    setDraft((current) => ({
      ...current,
      name:
        current.name ||
        place?.venueName ||
        "",
      googleSearchText:place?.address||place?.venueName||"",
      address: place?.address || "",
      suburb: place?.suburb || "",
      city: place?.city || "",
      province:
        place?.province ||
        current.province ||
        "",
      country:
        place?.country ||
        current.country ||
        "South Africa",
      latitude: place?.latitude ?? null,
      longitude: place?.longitude ?? null,
      googlePlaceId: place?.placeId || "",
    }));
  }

  function validateStep(stepNumber) {
    if (stepNumber === 1) {
      const hoursError=fieldHoursError(draft.operatingHours);
      if(hoursError)return hoursError;
      if (!draft.name.trim()) {
        return "Field/Venue name is required.";
      }

      if(!draft.googlePlaceId||draft.latitude==null||draft.longitude==null||!draft.address.trim())return "Choose your Field’s exact address from Google suggestions.";
      if (!draft.city.trim()) {
        return "City is required.";
      }

      if (!draft.country.trim()) {
        return "Country is required.";
      }

      if (!normaliseManagementPhone(draft.managementPhone)) return "Enter the Field management phone number, including its country code.";

      const website = draft.websiteUrl.trim();

      if (
        website &&
        !/^https?:\/\/[^ ]+\.[^ ]+/i.test(
          website
        )
      ) {
        return "Enter a complete website address beginning with https://";
      }
    }

    if (stepNumber === 2) {
      if (!draft.creatorRole) {
        return "Select your role at this Field.";
      }

      if (!draft.staffFirstName.trim()) {
        return "First name is required.";
      }

      if (!draft.staffSurname.trim()) {
        return "Surname is required.";
      }

      if (!validEmail(draft.staffEmail)) {
        return "Enter a valid authorised staff email.";
      }

      if (!draft.staffWhatsApp.trim()) {
        return "WhatsApp number is required.";
      }
    }

    return "";
  }

  function goToStep(nextStep) {
    if (nextStep <= step) {
      setErrorText("");
      setStep(nextStep);
      return;
    }

    for (
      let current = step;
      current < nextStep;
      current += 1
    ) {
      const error = validateStep(current);

      if (error) {
        setErrorText(error);
        setStep(current);
        return;
      }
    }

    setErrorText("");
    setStep(nextStep);
  }

  function resetAndClose() {
    if (submitting) return;

    setStep(1);
    setDraft({
      ...INITIAL_DRAFT,
      staffEmail:
        auth.currentUser?.email || "",
    });
    setLogoDraft({});
    setCreatedVenueId("");
    setRegistrationRequestId(crypto.randomUUID());
    setErrorText("");
    onClose?.();
  }

  async function createField() {
    if (submitting || logoDraft.isPreparingUpload) return;
    const validationError = validateStep(1) || validateStep(2);
    if (validationError) {setErrorText(validationError); return;}
    setSubmitting(true);
    setErrorText("");
    try {
      const result = await fieldLogoStudioRequest({
        action: "register", requestId: registrationRequestId, draft,
        logo: {
          spec: logoDraft.localDesignSpec,
          stockId: logoDraft.stockDesignId || "",
          carouselLogo: logoDraft.carouselLogo || "", uploadDataUrl: logoDraft.preparedUploadDataUrl || "",
        },
      });
      onVenueCreated?.(result.venue);
      setSubmitting(false);
      setStep(1);
      setDraft({...INITIAL_DRAFT, staffEmail: auth.currentUser?.email || ""});
      setLogoDraft({});
      setCreatedVenueId("");
      setRegistrationRequestId(crypto.randomUUID());
      onClose?.();
    } catch (error) {
      console.error("[VenueRegistration]", error);
      setErrorText(error.message || "Field registration failed. Please try again.");
      setSubmitting(false);
    }
  }

  return (
    <div
      className="hub-modal-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (
          event.target === event.currentTarget
        ) {
          resetAndClose();
        }
      }}
    >
      <section
        className="hub-modal venue-register-modal"
        role="dialog"
        aria-modal="true"
        aria-label="Register a new 5 Asides Field or Venue"
      >
        <header className="hub-modal__header">
          <div>
            <span>Field setup</span>
            <h2>
              Register a new 5 Asides Field/Venue
            </h2>
          </div>

          <button
            type="button"
            aria-label="Close Field registration"
            onClick={resetAndClose}
            disabled={submitting || Boolean(logoDraft.isPreparingUpload)}
          >
            ×
          </button>
        </header>

        <div
          className="hub-stepper"
          aria-label="Field registration steps"
        >
          {[1, 2, 3].map((item) => (
            <button
              key={item}
              type="button"
              className={
                step === item ? "is-active" : ""
              }
              onClick={() => goToStep(item)}
              disabled={submitting || Boolean(logoDraft.isPreparingUpload)}
            >
              {item}
            </button>
          ))}
        </div>

        {step === 1 ? (
          <div className="hub-form-panel">
            <div className="hub-form-panel__head">
              <span>Step 1</span>
              <h3>Field/Venue details</h3>
              <p>
                Add the official Field identity and
                exact location.
              </p>
            </div>

            <FieldScheduleInputs draft={draft} onChange={setDraft}/>

            <div className="hub-form-grid">
              <label className="hub-field hub-field--wide">
                <span>Field/Venue name</span>
                <input
                  value={draft.name}
                  maxLength={80}
                  placeholder="Wynberg MM"
                  onChange={(event) =>
                    updateField(
                      "name",
                      event.target.value
                    )
                  }
                />
              </label>

              <label className="hub-field hub-field--wide">
                <span>Find the Field on Google</span>
                <small className="hub-field-hint">
                  Select the exact venue to capture its
                  address and map coordinates.
                </small>

                <HomePage_HUB_GoogleVenueInput
                  value={draft.googleSearchText ?? draft.address ?? ""}
                  onTextChange={value=>setDraft(current=>({...current,googleSearchText:value,googlePlaceId:"",latitude:null,longitude:null}))}
                  onPlaceSelected={selectGoogleVenue}
                />

                {draft.latitude &&
                draft.longitude ? (
                  <small className="hub-venue-verification-note hub-venue-verification-note--good">
                    Exact Field location captured.
                  </small>
                ) : (
                  <small className="hub-venue-verification-note">
                    Choose the closest Google result or
                    complete the location manually.
                  </small>
                )}
              </label>

              <label className="hub-field hub-field--wide">
                <span>Street address</span>
                <input
                  value={draft.address}
                  placeholder="Full venue address"
                  onChange={(event) =>
                    updateField(
                      "address",
                      event.target.value
                    )
                  }
                />
              </label>

              <label className="hub-field">
                <span>Suburb</span>
                <input
                  value={draft.suburb}
                  placeholder="Wynberg"
                  onChange={(event) =>
                    updateField(
                      "suburb",
                      event.target.value
                    )
                  }
                />
              </label>

              <label className="hub-field">
                <span>City</span>
                <input
                  value={draft.city}
                  placeholder="Cape Town"
                  onChange={(event) =>
                    updateField(
                      "city",
                      event.target.value
                    )
                  }
                />
              </label>

              <label className="hub-field">
                <span>Province</span>
                <input
                  value={draft.province}
                  placeholder="Western Cape"
                  onChange={(event) =>
                    updateField(
                      "province",
                      event.target.value
                    )
                  }
                />
              </label>

              <label className="hub-field">
                <span>Country</span>
                <input
                  value={draft.country}
                  onChange={(event) =>
                    updateField(
                      "country",
                      event.target.value
                    )
                  }
                />
              </label>

              <label className="hub-field hub-field--wide">
                <span>Field management phone</span>
                <input type="tel" value={draft.managementPhone} maxLength={24}
                  placeholder="+27 21 123 4567" onChange={event=>updateField('managementPhone',event.target.value)}/>
                <small>A reachable Field office or management number. Club confirmation normally arrives in the app; calls are a fallback.</small>
              </label>
              <label className="hub-field hub-field--wide">
                <span>Existing website</span>
                <input
                  type="url"
                  value={draft.websiteUrl}
                  placeholder="https://example.com (optional)"
                  onChange={(event) =>
                    updateField(
                      "websiteUrl",
                      event.target.value
                    )
                  }
                />
              </label>
            </div>
          </div>
        ) : null}

        {step === 2 ? (
          <div className="hub-form-panel">
            <div className="hub-form-panel__head">
              <span>Step 2</span>
              <h3>Authorised Field representative</h3>
              <p>
                Confirm who is responsible for managing
                this Field on 5 Asides Near Me.
              </p>
            </div>

            <div className="hub-form-grid">
              <label className="hub-field hub-field--wide">
                <span>Your role at this Field</span>
                <PremiumSelect
                  className="hub-select"
                  value={draft.creatorRole}
                  onChange={(event) =>
                    updateField(
                      "creatorRole",
                      event.target.value
                    )
                  }
                >
                  <option value="">
                    Select your role
                  </option>
                  <option value="field_manager">
                    Field Manager
                  </option>
                  <option value="assistant_manager">
                    Assistant Manager
                  </option>
                  <option value="field_assistant">
                    Field Assistant
                  </option>
                  <option value="other_staff">
                    Other authorised staff
                  </option>
                </PremiumSelect>
              </label>

              <label className="hub-field">
                <span>First name</span>
                <input
                  value={draft.staffFirstName}
                  maxLength={20}
                  onChange={(event) =>
                    updateField(
                      "staffFirstName",
                      event.target.value
                    )
                  }
                />
              </label>

              <label className="hub-field">
                <span>Surname</span>
                <input
                  value={draft.staffSurname}
                  maxLength={24}
                  onChange={(event) =>
                    updateField(
                      "staffSurname",
                      event.target.value
                    )
                  }
                />
              </label>

              <label className="hub-field">
                <span>Google account email</span>
                <input
                  type="email"
                  value={draft.staffEmail}
                  maxLength={64}
                  onChange={(event) =>
                    updateField(
                      "staffEmail",
                      event.target.value
                    )
                  }
                />
              </label>

              <label className="hub-field">
                <span>WhatsApp number</span>
                <input
                  type="tel"
                  value={draft.staffWhatsApp}
                  maxLength={20}
                  placeholder="+27821234567"
                  onChange={(event) =>
                    updateField(
                      "staffWhatsApp",
                      event.target.value
                    )
                  }
                />
              </label>

              <label className="hub-field hub-field--wide">
                <span>Brand colour</span>
                <input
                  type="color"
                  value={draft.accent}
                  onChange={(event) =>
                    updateField(
                      "accent",
                      event.target.value
                    )
                  }
                />
              </label>
            </div>

            <div className="hub-club-id-preview">
              <span>Field identity</span>
              <strong>
                {draft.logoText} ·{" "}
                {draft.name || "Your Field"}
              </strong>
            </div>
          </div>
        ) : null}

        {step === 3 ? (
          <FieldLogoDesigner
            clubDraft={venueIdentity}
            logoDraft={logoDraft}
            onChange={setLogoDraft}
          />
        ) : null}

        {errorText ? (
          <div className="hub-error-box">
            {errorText}
          </div>
        ) : null}

        <footer className="hub-modal__footer">
          <button
            type="button"
            className="hub-secondary-button"
            disabled={
              submitting ||
              Boolean(createdVenueId)
            }
            onClick={() =>
              step === 1
                ? resetAndClose()
                : setStep((current) =>
                    Math.max(1, current - 1)
                  )
            }
          >
            Back
          </button>

          {step < 3 ? (
            <button
              type="button"
              className="hub-primary-button"
              disabled={submitting || Boolean(logoDraft.isPreparingUpload)}
              onClick={() =>
                goToStep(
                  Math.min(3, step + 1)
                )
              }
            >
              Continue
            </button>
          ) : (
            <button
              type="button"
              className="hub-primary-button"
              disabled={submitting || Boolean(logoDraft.isPreparingUpload)}
              onClick={createField}
            >
              {submitting
                ? "Creating Field..."
                : createdVenueId
                  ? "Finish Field setup"
                  : "Create Field/Venue"}
            </button>
          )}
        </footer>
      </section>
    </div>
  );
}
