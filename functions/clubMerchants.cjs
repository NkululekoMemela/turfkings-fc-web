const { createHash } = require("node:crypto");
const COLLECTION = "clubMerchantConnections", AUDIT = "clubMerchantAudit";
function fail(message, status = 400) {
  const error = Error(message);
  error.status = status;
  throw error;
}
function text(value, max, label) {
  if (typeof value !== "string" || !value.trim() || value.trim().length > max || (/[<>]/.test(value) || Array.from(value).some(character => character.charCodeAt(0) < 32))) fail(`Enter a valid ${label}.`);
  return value.trim();
}
function validateDraft(input = {}) {
  if (!input || typeof input !== "object" || Array.isArray(input)) fail("Check the payment setup form.");
  const allowed = ["representativeName", "payfastEmail", "merchantId", "authorityConfirmed"];
  if (Object.keys(input).some((key) => !allowed.includes(key))) fail("Only the requested Payfast registration details may be submitted.");
  const representativeName = text(input.representativeName, 120, "account holder name");
  const payfastEmail = text(input.payfastEmail, 254, "Payfast email").toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payfastEmail)) fail("Enter a valid Payfast email.");
  const merchantId = text(input.merchantId, 8, "live Payfast Merchant ID");
  if (!/^\d{8}$/.test(merchantId) || merchantId === "00000000" || merchantId === "10000100") fail("Enter your eight-digit live Payfast Merchant ID, not the shared sandbox ID.");
  if (input.authorityConfirmed !== true) fail("Confirm your authority to receive payments for this Club.");
  return { representativeName, payfastEmail, merchantId, authorityConfirmed: true };
}
function summary(row) {
  return row ? { provider: "payfast", status: row.status, merchantIdLast4: row.merchantId.slice(-4), representativeName: row.representativeName, payfastEmail: row.payfastEmail, revision: row.revision, paymentsEnabled: false, submittedAtMs: row.submittedAtMs } : { provider: "payfast", status: "not_connected", revision: 0, paymentsEnabled: false };
}
async function operate({ db, user, body, now = Date.now() }) {
  if (!user?.uid || user.email_verified !== true || user.cameraSession === true) fail("Sign in with your verified account.", 401);
  if (!body || !["view", "submit"].includes(body.action)) fail("Choose a valid merchant operation.");
  const clubId = text(body.clubId, 120, "Club");
  if (!/^[a-zA-Z0-9][a-zA-Z0-9_-]*$/.test(clubId)) fail("Choose a valid Club.");
  if (Object.keys(body).some((key) => !["action", "clubId", "draft", "expectedRevision"].includes(key))) fail("Check the merchant request.");
  const draft = body.action === "submit" ? validateDraft(body.draft) : null;
  const hash = draft ? createHash("sha256").update(JSON.stringify(draft)).digest("hex") : "";
  const revision = body.expectedRevision ?? 0;
  if (!Number.isSafeInteger(revision) || revision < 0) fail("Refresh the payment setup form.");
  return db.runTransaction(async (tx) => {
    const clubRef = db.doc(`clubs/${clubId}`), ref = db.doc(`${COLLECTION}/${clubId}`);
    const club = (await tx.get(clubRef)).data();
    if (!club || club.ownerUid !== user.uid || club.deleted === true || club.status === "deleted") fail("Only the Club owner can set up its receiving account.", 403);
    if ((club.clubType || "community") !== "community") fail("Company Club funding uses its separate registration process.", 403);
    const existing = (await tx.get(ref)).data();
    if (existing && existing.ownerUid !== user.uid) fail("This merchant connection needs a FANM review.", 409);
    if (body.action === "view") return { connection: summary(existing) };
    const grant=(await tx.get(db.doc(`clubAuthorityGrants/${user.uid}__${clubId}`))).data();
    if(!(grant?.status==="approved"||(grant?.status==="pending"&&grant.setupAllowed))||grant.ownerUid!==user.uid||grant.clubName!==club.name)fail("Confirm your Club authority before submitting payment registration.",403);
    if(grant.status==="approved"&&grant.method==="field"){
      const trust=(await tx.get(db.doc(`clubAuthorityVerifiers/${grant.venueId}`))).data(),venue=(await tx.get(db.doc(`leagueVenues/${grant.venueId}`))).data();
      if(trust?.status!=="approved"||!venue||venue.deleted||venue.status==="deleted"||venue.ownerUid!==trust.ownerUid||venue.managementPhone!==trust.managementPhone||venue.ownerUid===user.uid)fail("Your Field verifier needs a fresh independent review.",403);
    }

    if (existing?.requestHash === hash) return { connection: summary(existing) };
    if (existing && existing.status !== "pending_review") fail("This payment connection needs a verified change process.", 409);
    if ((existing?.revision || 0) !== revision) fail("The payment setup changed. Reopen it before submitting again.", 409);
    const row = { authorityStatus:grant.status,version: 1, provider: "payfast", clubId, ownerUid: user.uid, ...draft, status: "pending_review", paymentsEnabled: false, revision: revision + 1, requestHash: hash, submittedAtMs: now, createdAtMs: existing?.createdAtMs || now };
    tx.set(ref, row);
    tx.set(db.collection(AUDIT).doc(), { clubId, actorUid: user.uid, action: "registration_submitted", revision: row.revision, atMs: now });
    return { connection: summary(row) };
  });
}
module.exports = { operate, validateDraft, COLLECTION, AUDIT };
