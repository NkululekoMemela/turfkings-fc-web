import PremiumSelect from "../PremiumSelect.jsx";
import {ClubKitColours} from "../ClubKitColours.jsx";
// src/components/HomePage_HUB/HomePage_HUB_ClubRegisterForm.jsx

import React, { useMemo, useState } from "react";
import HomePage_HUB_GoogleVenueInput from "./HomePage_HUB_GoogleVenueInput";
import {
  getClubInitials,
  slugifyClubName,
} from "../../core/homePageHubLogoUtils";

const PLAY_DAYS = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];

export default function HomePage_HUB_ClubRegisterForm({
  clubDraft,
  onChange,
  onQuickFill,
  showPlaySchedule = true,
  entityType = "club",
}) {
  const isField=entityType==="field";
  const [locationDetailsOpen,setLocationDetailsOpen]=useState(!clubDraft?.city);
  const nameLimit=isField||entityType==="company"?100:16;
  const clubId = useMemo(
    () => slugifyClubName(clubDraft?.clubName),
    [clubDraft?.clubName]
  );

  const initials = useMemo(
    () => getClubInitials(clubDraft?.clubName),
    [clubDraft?.clubName]
  );

  function handleVenueSelected(place) {
    const nextDraft = {
      ...(clubDraft || {}),
      venueName: place?.venueName || clubDraft?.venueName || "",
      address: place?.address || "",
      suburb: place?.suburb || "",
      city: place?.city || "",
      province: place?.province || clubDraft?.province || "",
      country: place?.country || "South Africa",
      latitude: place?.latitude ?? null,
      longitude: place?.longitude ?? null,
      googlePlaceId: place?.placeId || "",
      locationDetails: {
        venueName: place?.venueName || clubDraft?.venueName || "",
        address: place?.address || "",
        fullAddress: place?.address || "",
        displayLocation:
          [place?.suburb, place?.city].filter(Boolean).join(", ") ||
          place?.address ||
          place?.venueName ||
          "",
        suburb: place?.suburb || "",
        city: place?.city || "",
        province: place?.province || clubDraft?.province || "",
        country: place?.country || "South Africa",
        latitude: place?.latitude ?? null,
        longitude: place?.longitude ?? null,
        placeId: place?.placeId || "",
      },
    };

    onChange?.(nextDraft);
  }

  function updateField(field, value) {
    const cleanValue =
      field === "clubName"
        ? String(value || "").slice(0, nameLimit)
        : String(value || "");

    const nextDraft = {
      ...(clubDraft || {}),
      [field]: cleanValue,
    };

    if(["venueName","address"].includes(field)){
      nextDraft.googlePlaceId="";nextDraft.latitude=null;nextDraft.longitude=null;nextDraft.locationDetails={...(nextDraft.locationDetails||{}),latitude:null,longitude:null,placeId:""};
    }
    const city = String(nextDraft.city || "").trim().toLowerCase();
    const province = String(nextDraft.province || "").trim().toLowerCase();

    if (field === "clubName") {
      nextDraft.clubId = slugifyClubName(cleanValue);
      nextDraft.logoText = getClubInitials(cleanValue);
    }

    if (city === "cape town") {
      nextDraft.province = nextDraft.province || "Western Cape";
      nextDraft.country = nextDraft.country || "South Africa";
    }

    if (province === "western cape") {
      nextDraft.country = nextDraft.country || "South Africa";
    }

    if (
      nextDraft.playDay &&
      nextDraft.playTime
    ) {
      nextDraft.weeklyPlayTime =
        `${nextDraft.playDay}s · ${nextDraft.playTime}`;
    }

    onChange?.(nextDraft);
  }

  return (
    <div className="hub-form-panel">
      <div className="hub-form-panel__head">
        <span>Step 1</span>

        <h3>{isField?"Field details":"Club details"}</h3>

        <p>
          {isField?"Add your Field name and location. Set operating hours below.":"Add the venue location and playing time."}
        </p>

        {typeof window !== "undefined" &&
        ["localhost", "127.0.0.1"].includes(window.location.hostname) ? (
          <button
            type="button"
            className="hub-secondary-button hub-signup-autofill-button"
            onClick={onQuickFill}
            style={{
              marginTop: "0.75rem",
              width: "100%",
              justifyContent: "center",
            }}
          >
            ⚡ Autofill test details
          </button>
        ) : null}
      </div>

      <div className="hub-form-grid">
        <label className="hub-field hub-field--wide">
          <span>{isField?"Field name":"Club name"}</span>

          <input
            value={clubDraft?.clubName || ""}
            maxLength={nameLimit}
            onChange={(event) =>
              updateField(
                "clubName",
                event.target.value.slice(0, nameLimit)
              )
            }
            placeholder={isField?"Wynberg MM":"Farmers FC"}
          />
        </label>

        <label className="hub-field hub-field--wide">
          <span>{isField?"Field address":"Where your Club plays"}</span>

          <HomePage_HUB_GoogleVenueInput
            value={clubDraft?.address || clubDraft?.venueName || ""}
            onTextChange={(value) => onChange?.({...clubDraft,address:value,venueName:value,googlePlaceId:"",latitude:null,longitude:null,venueVerificationStatus:"self_reported",locationDetails:{...(clubDraft.locationDetails||{}),address:value,fullAddress:value,latitude:null,longitude:null,placeId:""}})}
            onPlaceSelected={handleVenueSelected}
          />

          {clubDraft.googlePlaceId&&clubDraft.latitude!=null&&clubDraft.longitude!=null&&<small className="hub-venue-verification-note hub-venue-verification-note--good">✓ {clubDraft.address}</small>}
        </label>
<details className="hub-field hub-field--wide" open={locationDetailsOpen} onToggle={event=>setLocationDetailsOpen(event.currentTarget.open)}><summary>Area and city</summary><div className="hub-form-grid"><label className="hub-field">
          <span>Suburb</span>

          <input
            value={clubDraft?.suburb || ""}
            onChange={(event) =>
              updateField(
                "suburb",
                event.target.value
              )
            }
            placeholder="Wynberg"
          />
        </label>

        <label className="hub-field">
          <span>City</span>

          <input
            value={clubDraft?.city || ""}
            onChange={(event) =>
              updateField(
                "city",
                event.target.value
              )
            }
            placeholder="Cape Town"
          />
        </label>

        <label className="hub-field">
          <span>Country</span>

          <input
            value={clubDraft?.country || ""}
            onChange={(event) =>
              updateField(
                "country",
                event.target.value
              )
            }
            placeholder="South Africa"
          />
        </label>

</div></details>
        {showPlaySchedule && <>
        <label className="hub-field">
          <span>Playing day</span>

          <PremiumSelect
            className="hub-select"
            value={clubDraft?.playDay || ""}
            onChange={(event) =>
              updateField(
                "playDay",
                event.target.value
              )
            }
          >
            <option value="">
              Select day
            </option>

            {PLAY_DAYS.map((day) => (
              <option key={day} value={day}>
                {day}
              </option>
            ))}
          </PremiumSelect>
        </label>

        <label className="hub-field">
          <span>Playing time</span>

          <input
            type="time"
            value={clubDraft?.playTime || ""}
            onChange={(event) =>
              updateField(
                "playTime",
                event.target.value
              )
            }
          />
        </label>

        </>}

        {!isField&&<ClubKitColours draft={clubDraft||{}} onChange={onChange}/>}

        <label className="hub-field">
          <span>First name</span>

          <input
            value={clubDraft?.founderFirstName || ""}
            maxLength={20}
            onChange={(event) =>
              updateField(
                "founderFirstName",
                event.target.value
              )
            }
            placeholder="Nkululeko"
          />
        </label>

        <label className="hub-field">
          <span>Surname</span>

          <input
            value={clubDraft?.founderSurname || ""}
            maxLength={24}
            onChange={(event) =>
              updateField(
                "founderSurname",
                event.target.value
              )
            }
            placeholder="Memela"
          />
        </label>

        <label className="hub-field">
          <span>Google account email</span>

          <input
            type="email"
            value={clubDraft?.captainEmail || ""}
            maxLength={64}
            onChange={(event) =>
              updateField(
                "captainEmail",
                event.target.value
              )
            }
            placeholder="captain@example.com"
          />
        </label>

        {isField&&<label className="hub-field"><span>Field management phone</span>
          <input type="tel" value={clubDraft?.managementPhone || ''} maxLength={24}
            placeholder="+27 21 123 4567" onChange={event=>updateField('managementPhone',event.target.value)}/>
          <small>For Field management contact. Club confirmations are normally handled through app notifications.</small>
        </label>}
        <label className="hub-field">
          <span>WhatsApp number</span>

          <input
            type="tel"
            value={clubDraft?.captainWhatsApp || ""}
            maxLength={20}
            onChange={(event) =>
              updateField(
                "captainWhatsApp",
                event.target.value
              )
            }
            placeholder="+27821234567"
          />
        </label>
      </div>

      <div className="hub-club-id-preview">
        <span>{isField?"Field ID":"Club ID"}</span>

        <strong>
          {clubId || initials}
        </strong>
      </div>
    </div>
  );
}