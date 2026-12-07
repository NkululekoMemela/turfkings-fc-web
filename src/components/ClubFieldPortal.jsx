import {fieldEntryHeroImage} from "../core/fieldEntryHeroImage.mjs";
import FieldChoiceCards from "./FieldChoiceCards.jsx";
import FieldPortalTile, { FieldPortalDialog } from "./FieldPortalTile.jsx";
import React, { useEffect, useState } from "react";
import "./ClubFieldPortal.css";
import { onAuthStateChanged } from "firebase/auth";
import { doc, onSnapshot } from "firebase/firestore";
import { auth, db } from "../firebaseConfig.js";
import { watchLeagueVenues } from "../storage/leagueVenueRepository.js";
import {
  canManageClubField, watchClubFieldMembership, joinClubToField,
} from "../storage/clubFieldMembershipRepository.js";

export default function ClubFieldPortal({
  clubId, onEnterField, tileStyle, playerAccess=false, adminAccess=false,
}) {
  const [portalOpen, setPortalOpen] = useState(false);
  const [user, setUser] = useState(auth.currentUser);
  const [club, setClub] = useState(null);
  const [membership, setMembership] = useState(null);
  const [field, setField] = useState(null);
  const [fields, setFields] = useState([]);
  const [selectedId, setSelectedId] = useState("");
  const [changing, setChanging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => onAuthStateChanged(auth, setUser), []);
  useEffect(() => {
    if (!clubId || !playerAccess || !user?.uid || !user.emailVerified) return undefined;
    setLoading(true);
    setClub(null);
    setMembership(null);
    setChanging(false);
    setError("");
    const fail = cause => {
      setError(cause.message || "Could not load Field membership.");
      setLoading(false);
    };
    const stopClub = onSnapshot(doc(db, "clubs", clubId),
      snapshot => setClub(snapshot.data() || null), fail);
    const stopMembership = watchClubFieldMembership(clubId, value => {
      setMembership(value);
      setLoading(false);
    }, fail);
    const stopFields = watchLeagueVenues(setFields, fail);
    // Club visitors travel only after their Club joins a Field.


  return () => {
      stopClub();
      stopMembership();
      stopFields();
    };
  }, [clubId,playerAccess,user?.uid,user?.emailVerified]);

  useEffect(() => {
    setField(null);
    if (!playerAccess || !user?.emailVerified || !membership?.venueId) return undefined;
    return onSnapshot(doc(db, "leagueVenues", membership.venueId),
      snapshot => setField(snapshot.exists()
        ? { ...snapshot.data(), id: snapshot.id } : null),
      cause => setError(cause.message || "Could not load your Field."));
  }, [membership?.venueId,playerAccess,user?.uid,user?.emailVerified]);

  if (!clubId || !playerAccess || !user?.uid || !user.emailVerified) return null;
  const canManage = adminAccess === true && canManageClubField(club, user);
  const hasMembership = membership?.status === "active";
  const chooseField = !hasMembership || changing;

  async function saveMembership() {
    if (!canManage || busy || !selectedId) return;
    const target = fields.find(item => item.id === selectedId);
    if (hasMembership && selectedId !== membership.venueId &&
        !window.confirm(`Move this Club to ${target?.name || "this Field"}? Previous season records will remain available.`)) {
      return;
    }
    setBusy(true);
    setError("");
    try {
      await joinClubToField({ clubId, venueId: selectedId });
      setChanging(false);
      setSelectedId("");
    } catch (cause) {
      setError(cause.message || "Could not join the Field.");
    } finally {
      setBusy(false);
    }
  }

  if (!hasMembership && !canManage) return null;

  return (
    <>
      <div className="field-travel-tile-slot" style={{ position: "relative", minWidth: 0, gridColumn: "span 2" }}>
        <FieldPortalTile wide
          backgroundImage={fieldEntryHeroImage(field) || "/HomePage/fieldManager1.jpeg"}
          style={{
            ...tileStyle, width: "100%",
            ...(canManage ? { paddingBottom: "40px" } : {}),
          }}
          label={hasMembership ? `Go to ${field?.name || "your Field"}` : "Your Club's Field"}
          subtitle={hasMembership ? "" : "Choose where your Club plays"}
          disabled={loading || busy || (hasMembership && !field)}
          destination={hasMembership && field ? field.name : undefined}
          onClick={hasMembership && field
            ? () => onEnterField?.(field)
            : () => setPortalOpen(true)}
        />
        {canManage && (
          <button type="button" className="secondary-btn"
            disabled={busy || loading} onClick={() => { if (canManage) setPortalOpen(true); }}
            style={{
              position: "absolute", bottom: "8px", left: "50%",
              transform: "translateX(-50%)", zIndex: 1,
              padding: "4px 10px", minHeight: "26px",
              fontSize: ".75rem", whiteSpace: "nowrap",
            }}>
            Manage Field
          </button>
        )}
      </div>
      {portalOpen && canManage && (
        <FieldPortalDialog label="Manage your Club's Field" onClose={() => { if (!busy) setPortalOpen(false); }}>
    <section className="club-field-management" aria-label="Club Field membership">
      <header><span className="club-field-management__eyebrow">Club administration</span>
      <h2>Manage your Field</h2>
      <p>Your Club's home for league football.</p></header>
      {loading ? <p role="status">Loading your Club's Field…</p> : (
        <>
          {hasMembership && !chooseField ? (
            <>
              <div className="club-field-management__identity">
                <span aria-hidden="true">🏟️</span><strong>{field?.name || "Your Club's Field"}</strong>
                <small>Connected to your Club</small>
              </div>
              <div className="club-field-management__actions">
              <button type="button" className="primary-btn"
                disabled={!field || busy}
                onClick={() => onEnterField?.(field)}>
                <span aria-hidden="true">🏟️</span>Enter Field ↗
              </button>
              {canManage && !changing && (
                <button type="button" className="secondary-btn"
                  onClick={() => setChanging(true)}>
                  <span aria-hidden="true">⇄</span>Change Field
                </button>
              )}
              </div>
            </>
          ) : (
            <p style={{ margin: 0 }}>
              {canManage
                ? "Choose the Field your Club belongs to. You only need to join once."
                : "Your Club admin can choose the Field your Club belongs to."}
            </p>
          )}
          {canManage && chooseField && (
            <>
              <FieldChoiceCards
                fields={fields}
                selectedId={selectedId}
                onSelect={setSelectedId}
                disabled={busy}
              />
              <button type="button" className="primary-btn"
                disabled={busy || !selectedId}
                onClick={saveMembership}>
                {busy ? "Saving…" : hasMembership ? "Confirm Field Change" : "Join Field"}
              </button>
              {changing && (
                <button type="button" className="secondary-btn"
                  disabled={busy} onClick={() => setChanging(false)}>
                  Cancel
                </button>
              )}
            </>
          )}
        </>
      )}
      {error && <p role="alert" className="error-text">{error}</p>}
    </section>
        </FieldPortalDialog>
      )}
    </>
  );
}
