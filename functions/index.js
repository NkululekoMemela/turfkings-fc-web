/* eslint-env node */
// FILE: functions/index.js
// PURPOSE:
// - Yoco checkout session creation
// - Yoco webhook verification + payment settlement
// - WhatsApp admin notifications (optional)
// - Existing Twilio WhatsApp reminder collection
// - Existing WhatsApp number verification lifecycle
//
// TYPE: FULL SCRIPT (replace your entire existing functions/index.js)

const {
  onDocumentCreated,
  onDocumentUpdated,
  onDocumentWritten,
} = require("firebase-functions/v2/firestore");
const {onRequest} = require("firebase-functions/v2/https");
const {onSchedule} = require("firebase-functions/v2/scheduler");
const functions = require("firebase-functions");
const admin = require("firebase-admin");
const {getFirestore, FieldValue} = require("firebase-admin/firestore");
const twilio = require("twilio");
const crypto = require("crypto");
const {Buffer} = require("node:buffer");
const fetch = require("node-fetch");

const {
  transferPracticeCredit: transferPracticeCreditService,
  startPracticeSession: startPracticeSessionService,
  getActivePracticeSession: getActivePracticeSessionService,
  endPracticeSession: endPracticeSessionService,
} = require("./practiceSessionService");

const {
  createCameraHandoff: createCameraHandoffService,
  redeemCameraHandoff: redeemCameraHandoffService,
} = require("./cameraHandoffService");

admin.initializeApp();
const db = getFirestore();

// -----------------------------------------------------------------------------
// Base config
// -----------------------------------------------------------------------------
const REGION = "us-central1";
const PROJECT_ID =
  process.env.GCLOUD_PROJECT ||
  process.env.PROJECT_ID ||
  admin.app().options.projectId ||
  "";

// -----------------------------------------------------------------------------
// Legacy config bridges
// -----------------------------------------------------------------------------
let legacyTwilioConfig = {};
let legacyYocoConfig = {};
try {
  legacyTwilioConfig = functions.config().twilio || {};
} catch {
  legacyTwilioConfig = {};
}
try {
  legacyYocoConfig = functions.config().yoco || {};
} catch {
  legacyYocoConfig = {};
}

// -----------------------------------------------------------------------------
// Twilio config
// -----------------------------------------------------------------------------
const TWILIO_ACCOUNT_SID =
  process.env.TWILIO_ACCOUNT_SID ||
  process.env.TWILIO_SID ||
  legacyTwilioConfig.sid ||
  "";

const TWILIO_AUTH_TOKEN =
  process.env.TWILIO_AUTH_TOKEN ||
  process.env.TWILIO_TOKEN ||
  legacyTwilioConfig.token ||
  "";

const TWILIO_WHATSAPP_FROM =
  process.env.TWILIO_WHATSAPP_FROM ||
  legacyTwilioConfig.whatsapp_from ||
  "whatsapp:+14155238886";

const TWILIO_STATUS_CALLBACK_URL =
  process.env.TWILIO_STATUS_CALLBACK_URL ||
  `https://${REGION}-${PROJECT_ID}.cloudfunctions.net/twilioStatusCallback`;

const ADMIN_CONTACT_NAME =
  process.env.ADMIN_CONTACT_NAME ||
  "Nkululeko";

const ADMIN_WHATSAPP_TO = process.env.ADMIN_WHATSAPP_TO || "";

const hasTwilioConfig =
  Boolean(TWILIO_ACCOUNT_SID) &&
  Boolean(TWILIO_AUTH_TOKEN) &&
  Boolean(TWILIO_WHATSAPP_FROM);

const twilioClient = hasTwilioConfig ?
  twilio(TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN) :
  null;

// -----------------------------------------------------------------------------
// Yoco config
// -----------------------------------------------------------------------------
const YOCO_SECRET_KEY =
  process.env.YOCO_SECRET_KEY ||
  process.env.YOCO_SECRET ||
  legacyYocoConfig.secret_key ||
  legacyYocoConfig.secret ||
  "";

const YOCO_WEBHOOK_SECRET =
  process.env.YOCO_WEBHOOK_SECRET ||
  legacyYocoConfig.webhook_secret ||
  "";

const YOCO_BASE_URL =
  process.env.YOCO_BASE_URL ||
  legacyYocoConfig.base_url ||
  "https://payments.yoco.com";

const YOCO_CURRENCY =
  process.env.YOCO_CURRENCY ||
  legacyYocoConfig.currency ||
  "ZAR";

// IMPORTANT:
// Set YOCO_AMOUNT_MULTIPLIER=100 if your checkout endpoint expects cents.
// Set YOCO_AMOUNT_MULTIPLIER=1 if your account expects whole-rand amount values.
// This script defaults to 100 for safety with hosted checkout integrations.
const YOCO_AMOUNT_MULTIPLIER =
  Number(process.env.YOCO_AMOUNT_MULTIPLIER || legacyYocoConfig.amount_multiplier || 100);

const APP_BASE_URL =
  process.env.APP_BASE_URL ||
  legacyYocoConfig.app_base_url ||
  "";

const hasYocoConfig =
  Boolean(YOCO_SECRET_KEY) &&
  Boolean(YOCO_BASE_URL);

// -----------------------------------------------------------------------------
// Paystack config
// -----------------------------------------------------------------------------
const PAYSTACK_SECRET_KEY =
  process.env.PAYSTACK_SECRET_KEY ||
  "";



const PAYSTACK_BASE_URL =
  process.env.PAYSTACK_BASE_URL ||
  "https://api.paystack.co";

const PAYSTACK_CURRENCY =
  process.env.PAYSTACK_CURRENCY ||
  "ZAR";

const PAYSTACK_AMOUNT_MULTIPLIER =
  Number(process.env.PAYSTACK_AMOUNT_MULTIPLIER || 100);

const hasPaystackConfig =
  Boolean(PAYSTACK_SECRET_KEY) &&
  Boolean(PAYSTACK_BASE_URL);

// -----------------------------------------------------------------------------
// helpers
// -----------------------------------------------------------------------------
function setCors(res) {
  res.set("Access-Control-Allow-Origin", "*");
  res.set("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.set("Access-Control-Allow-Headers", "Content-Type, Authorization");
}

function handleOptions(req, res) {
  if (req.method === "OPTIONS") {
    setCors(res);
    res.status(204).send("");
    return true;
  }
  return false;
}

async function requireFirebaseUser(req) {
  const authorization = safeString(
    req.get("Authorization") || ""
  );

  const match = authorization.match(/^Bearer\s+(.+)$/i);

  if (!match) {
    const error = new Error(
      "Firebase authentication is required."
    );
    error.code = "practice/auth-required";
    throw error;
  }

  try {
    return await admin.auth().verifyIdToken(match[1]);
  } catch (cause) {
    console.error(
      "Practice Firebase token verification failed:",
      cause?.message || cause
    );

    const error = new Error(
      "Firebase authentication is invalid or expired."
    );
    error.code = "practice/auth-invalid";
    throw error;
  }
}

function safeString(value = "") {
  return String(value || "").trim();
}

function ensureArray(value) {
  return Array.isArray(value) ? value.filter(Boolean) : [];
}

function uniqueArray(value) {
  return Array.from(new Set(ensureArray(value).map((item) => safeString(item)).filter(Boolean)));
}

function formatCurrency(value) {
  const amount = Number(value || 0);
  return `R${amount.toFixed(0)}`;
}

function firstNameOf(value) {
  return (
    String(value || "")
      .trim()
      .split(/\s+/)
      .filter(Boolean)[0] || "Player"
  );
}

function slugFromLooseName(value) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "_")
    .replace(/[^a-z0-9_]/g, "");
}

function buildReferenceLabel(name) {
  return `5s-${firstNameOf(name)}`;
}

function getTodayKey() {
  return new Date().toISOString().slice(0, 10);
}

function parseRequestValue(req, key) {
  if (req.body && typeof req.body === "object" && req.body[key] !== undefined) {
    return req.body[key];
  }

  if (req.query && req.query[key] !== undefined) {
    return req.query[key];
  }

  if (req.rawBody) {
    try {
      const raw = req.rawBody.toString("utf8");
      const params = new URLSearchParams(raw);
      if (params.has(key)) return params.get(key);
    } catch (error) {
      console.log("Failed rawBody parse for key:", key, error.message);
    }
  }

  return undefined;
}

function normalizeReminderPreference(value = "") {
  const v = String(value || "").trim().toLowerCase();

  if (v === "12" || v === "12:00" || v === "12h00" || v === "noon") {
    return "12:00";
  }

  if (v === "17" || v === "17:00" || v === "5pm" || v === "17h00") {
    return "17:00";
  }

  return "17:00";
}

function normalizeWhatsappNumber(value = "") {
  let v = String(value || "").trim();

  if (!v) return "";

  v = v.replace(/\s+/g, "");
  v = v.replace(/-/g, "");

  if (v.startsWith("whatsapp:")) {
    v = v.replace("whatsapp:", "");
  }

  if (v.startsWith("00")) {
    v = `+${v.slice(2)}`;
  }

  if (v.startsWith("0")) {
    v = `+27${v.slice(1)}`;
  }

  return v;
}

function toWhatsAppAddress(value = "") {
  const trimmed = String(value || "").trim();
  if (!trimmed) return "";
  return trimmed.startsWith("whatsapp:") ? trimmed : `whatsapp:${trimmed}`;
}

function isLocalUrl(value = "") {
  const raw = safeString(value);
  if (!raw) return false;

  try {
    const parsed = new URL(raw);
    const host = String(parsed.hostname || "").toLowerCase();
    return (
      host === "localhost" ||
      host === "127.0.0.1" ||
      host === "0.0.0.0"
    );
  } catch {
    return false;
  }
}

function buildReturnUrl(baseUrl, status, paymentRecordId = "") {
  const base = safeString(baseUrl || APP_BASE_URL);
  if (!base) return "";
  const joiner = base.includes("?") ? "&" : "?";
  const suffix = paymentRecordId ?
    `${joiner}paymentStatus=${encodeURIComponent(status)}&paymentRecordId=${encodeURIComponent(paymentRecordId)}` :
    `${joiner}paymentStatus=${encodeURIComponent(status)}`;
  return `${base}${suffix}`;
}

function resolveCheckoutUrlSet(body = {}, paymentRecordId = "") {
  const requestedReturnUrl = safeString(body.returnUrl || "");
  const requestedSuccessUrl = safeString(body.successUrl || "");
  const requestedCancelUrl = safeString(body.cancelUrl || "");
  const requestedFailureUrl = safeString(body.failureUrl || "");

  const isLiveKey = safeString(YOCO_SECRET_KEY).startsWith("sk_live_");
  let baseForReturn = requestedReturnUrl || APP_BASE_URL || "";

  if (isLiveKey && isLocalUrl(baseForReturn)) {
    baseForReturn = safeString(APP_BASE_URL || "");
  }

  let successUrl = requestedSuccessUrl || buildReturnUrl(baseForReturn, "success", paymentRecordId);
  let cancelUrl = requestedCancelUrl || buildReturnUrl(baseForReturn, "cancel", paymentRecordId);
  let failureUrl = requestedFailureUrl || buildReturnUrl(baseForReturn, "failure", paymentRecordId);

  if (isLiveKey) {
    if (isLocalUrl(successUrl)) successUrl = "";
    if (isLocalUrl(cancelUrl)) cancelUrl = "";
    if (isLocalUrl(failureUrl)) failureUrl = "";
  }

  return {
    successUrl: safeString(successUrl),
    cancelUrl: safeString(cancelUrl),
    failureUrl: safeString(failureUrl),
  };
}

function deepFindFirst(obj, keys = [], maxDepth = 6) {
  const targetKeys = new Set(keys);
  const queue = [{value: obj, depth: 0}];
  const seen = new Set();

  while (queue.length > 0) {
    const current = queue.shift();
    const value = current.value;
    const depth = current.depth;

    if (!value || typeof value !== "object") continue;
    if (seen.has(value)) continue;
    seen.add(value);

    for (const [k, v] of Object.entries(value)) {
      if (targetKeys.has(k) && v !== undefined && v !== null && `${v}` !== "") {
        return v;
      }

      if (depth < maxDepth && v && typeof v === "object") {
        queue.push({value: v, depth: depth + 1});
      }
    }
  }

  return undefined;
}

function parseWebhookSignatureHeader(headerValue = "") {
  const raw = safeString(headerValue);
  if (!raw) return [];

  return raw
    .split(/\s+/)
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const [version, signature] = part.split(",");
      return {
        version: safeString(version),
        signature: safeString(signature),
      };
    })
    .filter((item) => item.signature);
}

function computeYocoExpectedSignature({
  secret,
  webhookId,
  webhookTimestamp,
  rawBody,
}) {
  const usableSecret = safeString(secret);
  if (!usableSecret.startsWith("whsec_")) {
    throw new Error("Invalid Yoco webhook secret format.");
  }

  const secretBytes = Buffer.from(usableSecret.split("_")[1], "base64");
  const signedContent = `${webhookId}.${webhookTimestamp}.${rawBody}`;

  return crypto
    .createHmac("sha256", secretBytes)
    .update(signedContent)
    .digest("base64");
}

function verifyYocoWebhookSignature(req) {
  const webhookId = safeString(req.headers["webhook-id"]);
  const webhookTimestamp = safeString(req.headers["webhook-timestamp"]);
  const webhookSignatureHeader = safeString(req.headers["webhook-signature"]);
  const rawBody = req.rawBody ? req.rawBody.toString("utf8") : "";

  if (!webhookId || !webhookTimestamp || !webhookSignatureHeader || !rawBody) {
    return {
      ok: false,
      reason: "Missing webhook headers or raw body.",
    };
  }

  const nowSeconds = Math.floor(Date.now() / 1000);
  const sentAt = Number(webhookTimestamp || 0);
  const ageSeconds = Math.abs(nowSeconds - sentAt);

  if (!Number.isFinite(sentAt) || ageSeconds > 180) {
    return {
      ok: false,
      reason: "Webhook timestamp outside allowed window.",
    };
  }

  let expectedSignature = "";
  try {
    expectedSignature = computeYocoExpectedSignature({
      secret: YOCO_WEBHOOK_SECRET,
      webhookId,
      webhookTimestamp,
      rawBody,
    });
  } catch (error) {
    return {
      ok: false,
      reason: error.message || "Could not compute expected signature.",
    };
  }

  const signatures = parseWebhookSignatureHeader(webhookSignatureHeader);
  const matches = signatures.some((item) => {
    const actual = Buffer.from(item.signature);
    const expected = Buffer.from(expectedSignature);

    if (actual.length !== expected.length) return false;
    return crypto.timingSafeEqual(actual, expected);
  });

  return {
    ok: matches,
    reason: matches ? "" : "Webhook signature mismatch.",
  };
}

function deriveYocoEventStatus(payload = {}) {
  const eventType = safeString(
    payload.type ||
    payload.eventType ||
    deepFindFirst(payload, ["type", "eventType"])
  ).toLowerCase();

  const explicitStatus = safeString(
    payload.status ||
    payload.checkoutStatus ||
    payload.paymentStatus ||
    deepFindFirst(payload, ["status", "checkoutStatus", "paymentStatus"])
  ).toLowerCase();

  const successWords = ["success", "succeeded", "successful", "completed", "paid"];
  const failureWords = ["failed", "cancelled", "canceled", "expired", "declined"];

  const eventText = `${eventType} ${explicitStatus}`.trim();

  if (successWords.some((word) => eventText.includes(word))) return "paid";
  if (failureWords.some((word) => eventText.includes(word))) return "failed";
  if (eventText.includes("pending")) return "pending";

  return "unknown";
}

function deriveOutstandingWeeks({
  selectedWeeks = [],
  paidWeeks = [],
}) {
  const selected = uniqueArray(selectedWeeks);
  const paid = uniqueArray(paidWeeks);
  return selected.filter((week) => !paid.includes(week));
}

function computeSignupPaymentState({
  signup = {},
  requestBody = {},
}) {
  const costPerGame = Number(
    signup.costPerGame ||
    requestBody.costPerGame ||
    65
  );

  const primarySelectedWeeks = uniqueArray(
    signup.selectedWeeks || requestBody.selectedWeeks
  );

  const secondSelectedWeeks = uniqueArray(
    signup.secondSelectedWeeks ||
    requestBody.secondSelectedWeeks ||
    requestBody.additionalSelectedWeeks ||
    requestBody.beneficiarySelectedWeeks
  );

  const primaryPaidWeeks = uniqueArray(
    signup.primaryPaidWeeks ||
    signup.paidWeeks ||
    requestBody.primaryPaidWeeks ||
    requestBody.paidWeeks ||
    requestBody.alreadyPaidWeeks
  );

  const secondPaidWeeks = uniqueArray(
    signup.secondPaidWeeks ||
    requestBody.secondPaidWeeks ||
    requestBody.additionalPaidWeeks ||
    requestBody.beneficiaryPaidWeeks
  );

  const unpaidPrimaryWeeks = deriveOutstandingWeeks({
    selectedWeeks: primarySelectedWeeks,
    paidWeeks: primaryPaidWeeks,
  });

  const unpaidSecondWeeks = deriveOutstandingWeeks({
    selectedWeeks: secondSelectedWeeks,
    paidWeeks: secondPaidWeeks,
  });

  const totalGamesSelected =
    primarySelectedWeeks.length + secondSelectedWeeks.length;

  const unpaidTotalGames =
    unpaidPrimaryWeeks.length + unpaidSecondWeeks.length;

  const serviceFeePerGame = Number(
    requestBody.serviceFeePerGame ??
    requestBody.fanmBookingFeePerGame ??
    requestBody.platformFeePerGame ??
    7.5
  );

  const pricePerGame = costPerGame + serviceFeePerGame;

  const fullAmount = totalGamesSelected * pricePerGame;
  const outstandingAmount = unpaidTotalGames * pricePerGame;

  const amountPaidFromWeeks =
    (primaryPaidWeeks.length + secondPaidWeeks.length) * pricePerGame;

  return {
    costPerGame,
    serviceFeePerGame,
    pricePerGame,
    primarySelectedWeeks,
    secondSelectedWeeks,
    primaryPaidWeeks,
    secondPaidWeeks,
    unpaidPrimaryWeeks,
    unpaidSecondWeeks,
    totalGamesSelected,
    unpaidTotalGames,
    fullAmount,
    outstandingAmount,
    amountPaidFromWeeks,
  };
}

function deriveSignupDocIdFromBody(body = {}) {
  const provided = safeString(body.signupDocId);
  if (provided) return provided;

  const season = safeString(body.activeSeasonId || "season");
  const player = slugFromLooseName(body.displayName || "player");
  const mode = safeString(body.paymentForMode || body.mode || "self");
  const secondPlayer = slugFromLooseName(body.secondDisplayName || "none");
  const weeksKey = uniqueArray(body.selectedWeeks).slice().sort().join("_") || "none";
  const secondWeeksKey = uniqueArray(body.secondSelectedWeeks).slice().sort().join("_") || "none";

  return `${season}__${player}__${mode}__${secondPlayer}__${weeksKey}__${secondWeeksKey}`;
}

async function sendWhatsAppMessage({to, body, statusCallback = null}) {
  if (!hasTwilioConfig || !twilioClient) {
    console.log("Twilio config missing. Dry-run only.", {
      to,
      from: TWILIO_WHATSAPP_FROM,
      body,
      statusCallback,
    });
    return {
      ok: false,
      dryRun: true,
      reason: "Missing Twilio configuration",
    };
  }

  const payload = {
    from: TWILIO_WHATSAPP_FROM,
    to: toWhatsAppAddress(to),
    body,
  };

  if (statusCallback) {
    payload.statusCallback = statusCallback;
  }

  const message = await twilioClient.messages.create(payload);

  return {
    ok: true,
    sid: message.sid,
    status: message.status || "queued",
  };
}

async function notifyAdminOnWhatsApp(message) {
  const to = normalizeWhatsappNumber(ADMIN_WHATSAPP_TO);
  if (!to) return {ok: false, skipped: true, reason: "ADMIN_WHATSAPP_TO not set"};
  return sendWhatsAppMessage({
    to,
    body: message,
  });
}

async function findMemberDocByUserId(userId = "") {
  if (!userId) return null;

  const membersRef = db.collection("members").doc(userId);
  const membersSnap = await membersRef.get();
  if (membersSnap.exists) return membersRef;

  const humanRef = db.collection("humanMembers").doc(userId);
  const humanSnap = await humanRef.get();
  if (humanSnap.exists) return humanRef;

  return membersRef;
}

async function updateVerificationFailure(memberRef, currentData = {}) {
  const prevCount = Number(currentData.whatsappVerificationAttemptCount || 0);
  const nextCount = prevCount + 1;
  const status = nextCount >= 2 ? "failed_twice" : "failed_once";

  await memberRef.set({
    whatsappVerificationStatus: status,
    whatsappVerificationAttemptCount: nextCount,
    whatsappVerificationLastFailedAt: FieldValue.serverTimestamp(),
    whatsappVerificationAdminContactName: ADMIN_CONTACT_NAME,
    updatedAt: FieldValue.serverTimestamp(),
  }, {merge: true});
}

async function updateVerificationSuccess(memberRef) {
  await memberRef.set({
    whatsappVerificationStatus: "verified",
    whatsappVerificationVerifiedAt: FieldValue.serverTimestamp(),
    whatsappVerificationLastDeliveredAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  }, {merge: true});
}

// -----------------------------------------------------------------------------
// UPDATED: fetchJson with timeout support
// -----------------------------------------------------------------------------
async function fetchJson(url, options = {}, timeoutMs = 15000) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, {
      ...options,
      signal: controller.signal,
    });

    const text = await response.text();
    let data = {};
    try {
      data = text ? JSON.parse(text) : {};
    } catch {
      data = {raw: text};
    }

    return {
      ok: response.ok,
      status: response.status,
      data,
      text,
    };
  } finally {
    clearTimeout(timeout);
  }
}

function buildYocoCheckoutPayload({
  paymentRecordId,
  amountInBaseUnits,
  referenceLabel,
  successUrl,
  cancelUrl,
  failureUrl,
  metadata = {},
}) {
  const payload = {
    amount: amountInBaseUnits,
    currency: YOCO_CURRENCY,
    externalId: paymentRecordId,
    clientReferenceId: referenceLabel,
    metadata,
  };

  if (successUrl) payload.successUrl = successUrl;
  if (cancelUrl) payload.cancelUrl = cancelUrl;
  if (failureUrl) payload.failureUrl = failureUrl;

  return payload;
}

function buildPaystackCheckoutPayload({
  paymentRecordId,
  amountInBaseUnits,
  referenceLabel,
  email,
  callbackUrl,
  metadata = {},
}) {
  const payload = {
    amount: amountInBaseUnits,
    currency: PAYSTACK_CURRENCY,
    reference: paymentRecordId,
    email: email || "admin@5asidenearme.com",
    metadata: {
      ...metadata,
      paymentRecordId,
      referenceLabel,
    },
  };

  if (callbackUrl) payload.callback_url = callbackUrl;

  return payload;
}

function verifyPaystackWebhookSignature(req) {
  const signature = safeString(req.headers["x-paystack-signature"]);
  const rawBody = req.rawBody;

  if (!PAYSTACK_SECRET_KEY || !signature || !rawBody) {
    return false;
  }

  const expected = crypto
    .createHmac("sha512", PAYSTACK_SECRET_KEY)
    .update(rawBody)
    .digest("hex");

  try {
    return crypto.timingSafeEqual(
      Buffer.from(expected),
      Buffer.from(signature)
    );
  } catch {
    return false;
  }
}

function derivePaystackEventStatus(payload = {}) {
  const event = safeString(payload.event || "").toLowerCase();
  const status = safeString(
    payload.data?.status ||
    payload.status ||
    ""
  ).toLowerCase();

  if (
    event.includes("charge.success") ||
    status === "success" ||
    status === "successful"
  ) {
    return "paid";
  }

  if (
    status === "failed" ||
    status === "abandoned" ||
    status === "cancelled" ||
    status === "canceled"
  ) {
    return "failed";
  }

  return "pending";
}

async function settleVerifiedPayment({
  paymentRef,
  paymentData,
  yocoPayload = {},
}) {
  if (paymentData.purpose === "field_season") {
    const received = Number(
      deepFindFirst(yocoPayload, ["amount", "totalAmount", "amountPaid"])
    );
    return require("./fieldSeasonCheckout").settle({
      db, paymentRef, receivedCents: received, FieldValue,
    });
  }
  const signupDocId = safeString(paymentData.signupDocId);
  if (!signupDocId) {
    throw new Error("Payment record missing signupDocId.");
  }

  const activeClubId = safeString(paymentData.activeClubId || paymentData.clubId || "turf-kings");
  const signupRef = db.collection("clubs").doc(activeClubId).collection("matchSignups").doc(signupDocId);
  const signupSnap = await signupRef.get();
  const signupData = signupSnap.exists ? (signupSnap.data() || {}) : {};
  if(signupData.guestGrantId)return require("./guestScouting.cjs").settleGuestPayment({db,paymentRef,paymentData,signupData,payload:yocoPayload});


  const costPerGame = Number(
    signupData.costPerGame ||
    paymentData.costPerGame ||
    65
  );

  const currentPrimarySelectedWeeks = uniqueArray(
    signupData.selectedWeeks || paymentData.selectedWeeks
  );
  const currentSecondSelectedWeeks = uniqueArray(
    signupData.secondSelectedWeeks || paymentData.secondSelectedWeeks
  );

  const currentPrimaryPaidWeeks = uniqueArray(
    signupData.primaryPaidWeeks || signupData.paidWeeks || paymentData.primaryPaidWeeks
  );
  const currentSecondPaidWeeks = uniqueArray(
    signupData.secondPaidWeeks || paymentData.secondPaidWeeks
  );

  const newlyPaidPrimaryWeeks = uniqueArray(
    paymentData.unpaidPrimaryWeeks || paymentData.primaryWeeksToCharge || []
  );
  const newlyPaidSecondWeeks = uniqueArray(
    paymentData.unpaidSecondWeeks || paymentData.secondWeeksToCharge || []
  );

  const mergedPrimaryPaidWeeks = uniqueArray([
    ...currentPrimaryPaidWeeks,
    ...newlyPaidPrimaryWeeks,
  ]);

  const mergedSecondPaidWeeks = uniqueArray([
    ...currentSecondPaidWeeks,
    ...newlyPaidSecondWeeks,
  ]);

  const remainingPrimaryWeeks = deriveOutstandingWeeks({
    selectedWeeks: currentPrimarySelectedWeeks,
    paidWeeks: mergedPrimaryPaidWeeks,
  });

  const remainingSecondWeeks = deriveOutstandingWeeks({
    selectedWeeks: currentSecondSelectedWeeks,
    paidWeeks: mergedSecondPaidWeeks,
  });

  const totalGamesSelected =
    currentPrimarySelectedWeeks.length + currentSecondSelectedWeeks.length;

  const amountDue = totalGamesSelected * costPerGame;
  const paidGames =
    mergedPrimaryPaidWeeks.length + mergedSecondPaidWeeks.length;
  const amountPaidFromWeeks = paidGames * costPerGame;
  const amountReceived = Number(
    paymentData.amountReceived ||
    paymentData.amountRequested ||
    0
  );
  const finalAmountPaid = Math.max(
    Number(signupData.amountPaid || 0),
    amountPaidFromWeeks,
    amountReceived
  );

  const outstandingGames =
    remainingPrimaryWeeks.length + remainingSecondWeeks.length;
  const paymentStatus = outstandingGames === 0 ?
    "paid" :
    finalAmountPaid > 0 ? "part_paid" : "unpaid";

  const batch = db.batch();

  const moneyBackedWeeks = uniqueArray([
    ...(signupData.moneyBackedWeeks || []),
    ...newlyPaidPrimaryWeeks,
  ]);
  const accessOverrideWeeks = uniqueArray(
    signupData.accessOverrideWeeks || []
  ).filter((weekId) => !moneyBackedWeeks.includes(weekId));

  batch.set(signupRef, {
    primaryPaidWeeks: mergedPrimaryPaidWeeks,
    paidWeeks: mergedPrimaryPaidWeeks,
    secondPaidWeeks: mergedSecondPaidWeeks,
    moneyBackedWeeks,
    accessOverrideWeeks,
    paymentActuallyReceived: true,
    paymentSimulation: false,
    paymentProviderContacted: true,
    paymentMethod:
      safeString(paymentData.provider || "yoco").toLowerCase(),
    unpaidPrimaryWeeks: remainingPrimaryWeeks,
    unpaidSecondWeeks: remainingSecondWeeks,
    amountDue,
    amountPaid: finalAmountPaid,
    paymentStatus,
    paymentVerifiedAt: FieldValue.serverTimestamp(),
    verifiedAt: FieldValue.serverTimestamp(),
    verifiedBy: "yoco_webhook",
    yocoCheckoutId:
      safeString(paymentData.yocoCheckoutId) ||
      safeString(yocoPayload.checkoutId) ||
      safeString(yocoPayload.id) ||
      "",
    updatedAt: FieldValue.serverTimestamp(),
  }, {merge: true});

  batch.set(paymentRef, {
    status: "paid",
    amountReceived: amountReceived || Number(paymentData.amountRequested || 0),
    verifiedAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
    webhookEvent: {
      type: safeString(yocoPayload.type || yocoPayload.eventType || ""),
      status: safeString(yocoPayload.status || ""),
      receivedAt: new Date().toISOString(),
    },
  }, {merge: true});

  await batch.commit();

  const userId = safeString(paymentData.userId || paymentData.payerUserId || "");
  if (userId) {
    const pendingSnap = await db
      .collection("pendingSignups")
      .where("userId", "==", userId)
      .where("paymentStatus", "in", ["pending", "payment_deferred", "submitted_awaiting_confirmation"])
      .get();

    if (!pendingSnap.empty) {
      const pendingBatch = db.batch();
      pendingSnap.forEach((docSnap) => {
        const pendingData = docSnap.data() || {};

        const selectedWeeks = Array.isArray(pendingData.selectedWeeks)
          ? pendingData.selectedWeeks
          : [];

        pendingBatch.update(docSnap.ref, {
          paidWeeks: selectedWeeks,
          primaryPaidWeeks: selectedWeeks,
          unpaidWeeks: [],
          weeksToPayNow: [],
          paymentStatus: "paid",
          isUnpaid: false,
          amountPaidTotal:
            Number(paymentData.totalAmount || paymentData.amountDueNow || 0),

          paymentVerifiedAt: FieldValue.serverTimestamp(),
          verifiedAt: FieldValue.serverTimestamp(),
          verifiedBy: "yoco_webhook",

          paymentMethod: "Yoco",
          remindersPaused: true,
          remindersEnabled: false,
          updatedAt: FieldValue.serverTimestamp(),
        });
      });
      await pendingBatch.commit();
    }
  }

  const adminMessage =
    "✅ TurfKings payment verified.\n" +
    `${safeString(paymentData.displayName || "Player")}` +
    (safeString(paymentData.secondDisplayName) ?
      ` + ${safeString(paymentData.secondDisplayName)}` :
      "") +
    `\nAmount: ${formatCurrency(amountReceived || Number(paymentData.amountRequested || 0))}` +
    `\nSignup: ${signupDocId}`;

  await notifyAdminOnWhatsApp(adminMessage);
}

async function markPaymentFailed({
  paymentRef,
  paymentData,
  yocoPayload = {},
  nextStatus = "failed",
}) {
  await paymentRef.set({
    status: nextStatus,
    updatedAt: FieldValue.serverTimestamp(),
    webhookEvent: {
      type: safeString(yocoPayload.type || yocoPayload.eventType || ""),
      status: safeString(yocoPayload.status || ""),
      receivedAt: new Date().toISOString(),
    },
  }, {merge: true});

  const adminMessage =
    "⚠️ TurfKings payment not completed.\n" +
    `${safeString(paymentData.displayName || "Player")}` +
    (safeString(paymentData.secondDisplayName) ?
      ` + ${safeString(paymentData.secondDisplayName)}` :
      "") +
    `\nStatus: ${nextStatus}` +
    `\nSignup: ${safeString(paymentData.signupDocId || "")}`;

  await notifyAdminOnWhatsApp(adminMessage);
}

// -----------------------------------------------------------------------------
// UPDATED: create checkout session with Yoco (faster response path)
// -----------------------------------------------------------------------------
exports.createYocoCheckout = onRequest(
  {
    region: REGION,
    invoker: "public",
  },
  async (req, res) => {
    if (handleOptions(req, res)) return;
    setCors(res);

    if (req.method !== "POST") {
      return res.status(405).json({
        ok: false,
        error: "Method not allowed. Use POST.",
      });
    }

    if (req.body?.purpose !== "year_end" && !hasYocoConfig) {
      return res.status(500).json({
        ok: false,
        error: "Yoco configuration is missing on the server.",
      });
    }

    const t0 = Date.now();

    try {
      const body = req.body && typeof req.body === "object" ? req.body : {};
      if (body.purpose === "year_end") {
        const bearer=String(req.headers.authorization||"").match(/^Bearer (.+)$/);
        if(!bearer)throw Error("Sign in to pay for your RSVP.");
        const user=await admin.auth().verifyIdToken(bearer[1],true);
        return res.status(200).json(await require("./yearEndEvent.cjs").checkout({db,user,body,secret:YOCO_SECRET_KEY}));
      }
      if (body.purpose === "kit_shop") {
        const bearer=String(req.headers.authorization||"").match(/^Bearer (.+)$/);
        if(!bearer)throw Error("Sign in to pay for your order.");
        const user=await admin.auth().verifyIdToken(bearer[1],true);
        const result=await require("./kitShopPayments.cjs").checkout({db,user,body,secret:YOCO_SECRET_KEY});
        return res.status(200).json(result);
      }
      if (body.purpose === "club_bib") {
        const bearer=String(req.headers.authorization||"").match(/^Bearer (.+)$/);
        if(!bearer)throw Error("Sign in to pay your captain.");
        const user=await admin.auth().verifyIdToken(bearer[1],true);
        const result=await require("./kitBibPayments.cjs").checkout({db,user,body,secret:YOCO_SECRET_KEY});
        return res.status(200).json(result);
      }
      if (body.purpose === "field_season") {
        const result = await require("./fieldSeasonCheckout").checkout({
          db, admin, req, body, FieldValue,
          secret: YOCO_SECRET_KEY, baseUrl: YOCO_BASE_URL,
          fetchJson, buildYocoCheckoutPayload, resolveCheckoutUrlSet,
        });
        return res.status(200).json(result);
      }
      const signupDocId = deriveSignupDocIdFromBody(body);

      if (!signupDocId) {
        return res.status(400).json({
          ok: false,
          error: "Missing signupDocId.",
        });
      }

      const activeClubId = safeString(body.activeClubId || body.clubId);

      if (activeClubId !== "turf-kings") {
        return res.status(403).json({
          ok: false,
          error: "Yoco payments are available only for Turf Kings FC.",
        });
      }

      const signupRef = db.collection("clubs").doc(activeClubId).collection("matchSignups").doc(signupDocId);

      const tSignupRead0 = Date.now();
      const signupSnap = await signupRef.get();
      const signupData = signupSnap.exists ? (signupSnap.data() || {}) : {};
      await require("./guestScouting.cjs").checkoutGuard(db,signupData,req,Date.now(),"yoco");
      console.log("[createYocoCheckout] signup read ms:", Date.now() - tSignupRead0);

      const clubSnap = await db.collection("clubs").doc(activeClubId).get();
      const clubData = clubSnap.data() || {};
      const policy = clubData.bookingSettings?.lateBookingFee || {};
      if (policy.enabled === true && !signupSnap.exists) {
        return res.status(400).json({
          ok: false, error: "Return to signup before creating a payment.",
        });
      }
      const paymentState = computeSignupPaymentState({
        signup: signupData,
        requestBody: policy.enabled === true ? {
          serviceFeePerGame:
            clubData.paymentSettings?.pricingModel?.serviceFeePerPlayer ?? 7.5,
        } : body,
      });
      const {calculateLateBookingFee} = await import("./lateBookingPolicy.mjs");
      const lateBookingFee = calculateLateBookingFee({
        policy,
        games: [
          ...paymentState.unpaidPrimaryWeeks.map((id) => ({
            id: `primary:${id}`, monthKey: String(id).slice(0, 7),
          })),
          ...paymentState.unpaidSecondWeeks.map((id) => ({
            id: `second:${id}`, monthKey: String(id).slice(0, 7),
          })),
        ],
      });
      if (policy.enabled === true &&
          Number(body.quotedLateBookingFee) !== lateBookingFee.amount) {
        return res.status(409).json({
          ok: false,
          error: "Booking fees changed. Refresh the payment page and review the total.",
        });
      }
      paymentState.outstandingAmount += lateBookingFee.amount;

      if (paymentState.outstandingAmount <= 0) {
        return res.status(200).json({
          ok: true,
          alreadyPaid: true,
          redirectUrl: "",
          amount: 0,
          signupDocId,
          outstandingGames: 0,
        });
      }

      const displayName = safeString(
        signupData.displayName ||
        body.displayName ||
        "Player"
      );

      const secondDisplayName = safeString(
        signupData.secondDisplayName ||
        body.secondDisplayName ||
        ""
      );

      const activeSeasonId = safeString(
        signupData.activeSeasonId ||
        body.activeSeasonId ||
        ""
      );

      const paymentForMode = safeString(
        signupData.paymentForMode ||
        body.paymentForMode ||
        body.mode ||
        (paymentState.secondSelectedWeeks.length > 0 ? "both" : "self")
      );

      const referenceLabel = safeString(
        signupData.paymentReference ||
        body.paymentReference ||
        buildReferenceLabel(displayName)
      );

      const paymentsRef = db.collection("payments").doc();
      const resolvedUrls = resolveCheckoutUrlSet(body, paymentsRef.id);

      const amountInBaseUnits = Math.round(
        paymentState.outstandingAmount * YOCO_AMOUNT_MULTIPLIER
      );

      const metadata = {
        paymentRecordId: paymentsRef.id,
        signupDocId,
        activeSeasonId,
        displayName,
        secondDisplayName,
        paymentForMode,
        outstandingGames: paymentState.unpaidTotalGames,
        referenceLabel,
      };

      const yocoPayload = buildYocoCheckoutPayload({
        paymentRecordId: paymentsRef.id,
        amountInBaseUnits,
        referenceLabel,
        successUrl: resolvedUrls.successUrl,
        cancelUrl: resolvedUrls.cancelUrl,
        failureUrl: resolvedUrls.failureUrl,
        metadata,
      });

      const tYoco0 = Date.now();
      const yocoResponse = await fetchJson(
        `${YOCO_BASE_URL.replace(/\/$/, "")}/api/checkouts`,
        {
          method: "POST",
          headers: {
            "Authorization": `Bearer ${YOCO_SECRET_KEY}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify(yocoPayload),
        },
        15000
      );
      console.log("[createYocoCheckout] yoco call ms:", Date.now() - tYoco0);

      if (!yocoResponse.ok) {
        console.error("[YOCO] checkout create failed status:", yocoResponse.status);
        console.error("[YOCO] checkout create failed data:", JSON.stringify(yocoResponse.data || {}));

        await paymentsRef.set({
          provider: "yoco",
          status: "create_failed",
          signupDocId,
          activeSeasonId,
          displayName,
          secondDisplayName,
          playerId: safeString(signupData.playerId || body.playerId || ""),
          secondPlayerId: safeString(signupData.secondPlayerId || body.secondPlayerId || ""),
          secondEmail: safeString(signupData.secondEmail || body.secondEmail || ""),
          userId: safeString(body.userId || body.identityUserId || signupData.userId || ""),
          paymentForMode,
          selectedWeeks: paymentState.primarySelectedWeeks,
          secondSelectedWeeks: paymentState.secondSelectedWeeks,
          primaryPaidWeeks: paymentState.primaryPaidWeeks,
          secondPaidWeeks: paymentState.secondPaidWeeks,
          unpaidPrimaryWeeks: paymentState.unpaidPrimaryWeeks,
          unpaidSecondWeeks: paymentState.unpaidSecondWeeks,
          totalGamesSelected: paymentState.totalGamesSelected,
          outstandingGames: paymentState.unpaidTotalGames,
          costPerGame: paymentState.costPerGame,
          amountRequested: paymentState.outstandingAmount,
          amountRequestedBaseUnits: amountInBaseUnits,
          currency: YOCO_CURRENCY,
          paymentReference: referenceLabel,
          source: "turfkings_checkout_api",
          requestedSuccessUrl: resolvedUrls.successUrl,
          requestedCancelUrl: resolvedUrls.cancelUrl,
          requestedFailureUrl: resolvedUrls.failureUrl,
          yocoError: yocoResponse.data,
          yocoErrorText: yocoResponse.text || "",
          yocoStatusCode: yocoResponse.status,
          createdAt: FieldValue.serverTimestamp(),
          updatedAt: FieldValue.serverTimestamp(),
        }, {merge: true});

        return res.status(502).json({
          ok: false,
          error: "Yoco checkout creation failed.",
          details: yocoResponse.data || yocoResponse.text || "Unknown Yoco error",
          statusCode: yocoResponse.status,
        });
      }

      const yocoData = yocoResponse.data || {};
      const redirectUrl = safeString(
        yocoData.redirectUrl ||
        yocoData.redirectURL ||
        yocoData.url
      );

      const yocoCheckoutId = safeString(
        yocoData.id ||
        yocoData.checkoutId ||
        ""
      );

      const yocoOrderId = safeString(
        yocoData.metadata?.orderId ||
        yocoData.orderId ||
        ""
      );

      if (!redirectUrl) {
        return res.status(502).json({
          ok: false,
          error: "Yoco checkout did not return a redirect URL.",
        });
      }

      const paymentRecord = {
        lateBookingFee: lateBookingFee.amount,
        lateBookingGameCount: lateBookingFee.lateGameCount,
        lateBookingGames: lateBookingFee.lateGames,
        serviceFeePerGame: paymentState.serviceFeePerGame,
        provider: "yoco",
        status: "checkout_created",
        signupDocId,
        activeSeasonId,
        displayName,
        secondDisplayName,
        playerId: safeString(signupData.playerId || body.playerId || ""),
        secondPlayerId: safeString(signupData.secondPlayerId || body.secondPlayerId || ""),
        secondEmail: safeString(signupData.secondEmail || body.secondEmail || ""),
        userId: safeString(body.userId || body.identityUserId || signupData.userId || ""),
        paymentForMode,
        selectedWeeks: paymentState.primarySelectedWeeks,
        secondSelectedWeeks: paymentState.secondSelectedWeeks,
        primaryPaidWeeks: paymentState.primaryPaidWeeks,
        secondPaidWeeks: paymentState.secondPaidWeeks,
        unpaidPrimaryWeeks: paymentState.unpaidPrimaryWeeks,
        unpaidSecondWeeks: paymentState.unpaidSecondWeeks,
        totalGamesSelected: paymentState.totalGamesSelected,
        outstandingGames: paymentState.unpaidTotalGames,
        costPerGame: paymentState.costPerGame,
        amountRequested: paymentState.outstandingAmount,
        amountRequestedBaseUnits: amountInBaseUnits,
        currency: YOCO_CURRENCY,
        paymentReference: referenceLabel,
        source: "turfkings_checkout_api",
        requestedSuccessUrl: resolvedUrls.successUrl,
        requestedCancelUrl: resolvedUrls.cancelUrl,
        requestedFailureUrl: resolvedUrls.failureUrl,
        yocoCheckoutId,
        yocoOrderId,
        yocoResponse: yocoData,
        redirectUrl,
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      };

      const tWrites0 = Date.now();
      await Promise.all([
        paymentsRef.set(paymentRecord, {merge: true}),
        signupRef.set({
          paymentRecordId: paymentsRef.id,
          paymentLinkUrl: redirectUrl,
          paymentStatus: "pending",
          paymentSubmittedAt: FieldValue.serverTimestamp(),
          unpaidPrimaryWeeks: paymentState.unpaidPrimaryWeeks,
          unpaidSecondWeeks: paymentState.unpaidSecondWeeks,
          updatedAt: FieldValue.serverTimestamp(),
        }, {merge: true}),
      ]);
      console.log("[createYocoCheckout] final writes ms:", Date.now() - tWrites0);

      console.log("[createYocoCheckout] total ms before response:", Date.now() - t0);

      res.status(200).json({
        ok: true,
        paymentRecordId: paymentsRef.id,
        signupDocId,
        amount: paymentState.outstandingAmount,
        outstandingGames: paymentState.unpaidTotalGames,
        redirectUrl,
        yocoCheckoutId,
        processingMode: safeString(yocoData.processingMode || ""),
      });

      Promise.resolve().then(async () => {
        try {
          await notifyAdminOnWhatsApp(
            "🧾 TurfKings payment started.\n" +
            `${displayName}` +
            (secondDisplayName ? ` + ${secondDisplayName}` : "") +
            `\nAmount: ${formatCurrency(paymentState.outstandingAmount)}` +
            `\nSignup: ${signupDocId}`
          );
        } catch (notifyError) {
          console.error("Admin WhatsApp notify failed:", notifyError);
        }
      });
    } catch (error) {
      const isAbort =
        error &&
        (error.name === "AbortError" ||
          String(error.message || "").toLowerCase().includes("aborted"));

      console.error("createYocoCheckout failed:", error);

      return res.status(isAbort ? 504 : 500).json({
        ok: false,
        error: isAbort ?
          "Yoco request timed out. Please try again." :
          (error.message || "Unknown server error"),
      });
    }
  }
);


// -----------------------------------------------------------------------------
// create checkout session with Paystack
// -----------------------------------------------------------------------------
exports.createPaystackCheckout = onRequest(
  {
    region: REGION,
    invoker: "public",
    secrets: ["PAYSTACK_SECRET_KEY"],
  },
  async (req, res) => {
    if (handleOptions(req, res)) return;
    setCors(res);

    if (req.method !== "POST") {
      return res.status(405).json({
        ok: false,
        error: "Method not allowed. Use POST.",
      });
    }

    if (!hasPaystackConfig) {
      return res.status(500).json({
        ok: false,
        error: "Paystack configuration is missing on the server.",
      });
    }

    const t0 = Date.now();

    try {
      const body = req.body && typeof req.body === "object" ? req.body : {};
      const signupDocId = deriveSignupDocIdFromBody(body);

      if (!signupDocId) {
        return res.status(400).json({
          ok: false,
          error: "Missing signupDocId.",
        });
      }

      const activeClubId = safeString(body.activeClubId || body.clubId || "turf-kings");
      const signupRef = db.collection("clubs").doc(activeClubId).collection("matchSignups").doc(signupDocId);

      const signupSnap = await signupRef.get();
      const signupData = signupSnap.exists ? (signupSnap.data() || {}) : {};
      await require("./guestScouting.cjs").checkoutGuard(db,signupData,req,Date.now(),"paystack");

      const paymentState = computeSignupPaymentState({
        signup: signupData,
        requestBody: body,
      });

      if (paymentState.outstandingAmount <= 0) {
        return res.status(200).json({
          ok: true,
          alreadyPaid: true,
          redirectUrl: "",
          amount: 0,
          signupDocId,
          outstandingGames: 0,
        });
      }

      const displayName = safeString(
        signupData.displayName ||
        body.displayName ||
        "Player"
      );

      const secondDisplayName = safeString(
        signupData.secondDisplayName ||
        body.secondDisplayName ||
        ""
      );

      const activeSeasonId = safeString(
        signupData.activeSeasonId ||
        body.activeSeasonId ||
        ""
      );

      const paymentForMode = safeString(
        signupData.paymentForMode ||
        body.paymentForMode ||
        body.mode ||
        (paymentState.secondSelectedWeeks.length > 0 ? "both" : "self")
      );

      const referenceLabel = safeString(
        signupData.paymentReference ||
        body.paymentReference ||
        buildReferenceLabel(displayName)
      );

      const paymentsRef = db.collection("payments").doc();
      const resolvedUrls = resolveCheckoutUrlSet(body, paymentsRef.id);

      const amountInBaseUnits = Math.round(
        paymentState.outstandingAmount * PAYSTACK_AMOUNT_MULTIPLIER
      );

      const payerEmail = safeString(
        signupData.email ||
        body.email ||
        signupData.secondEmail ||
        body.secondEmail ||
        "admin@5asidenearme.com"
      );

      const metadata = {
        paymentRecordId: paymentsRef.id,
        signupDocId,
        activeSeasonId,
        activeClubId,
        displayName,
        secondDisplayName,
        paymentForMode,
        outstandingGames: paymentState.unpaidTotalGames,
        referenceLabel,
      };

      const paystackPayload = buildPaystackCheckoutPayload({
        paymentRecordId: paymentsRef.id,
        amountInBaseUnits,
        referenceLabel,
        email: payerEmail,
        callbackUrl: resolvedUrls.successUrl,
        metadata,
      });

      const paystackResponse = await fetchJson(
        `${PAYSTACK_BASE_URL.replace(/\/$/, "")}/transaction/initialize`,
        {
          method: "POST",
          headers: {
            "Authorization": `Bearer ${PAYSTACK_SECRET_KEY}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify(paystackPayload),
        },
        15000
      );

      if (!paystackResponse.ok || paystackResponse.data?.status === false) {
        console.error("[PAYSTACK] checkout create failed status:", paystackResponse.status);
        console.error("[PAYSTACK] checkout create failed data:", JSON.stringify(paystackResponse.data || {}));

        await paymentsRef.set({
          provider: "paystack",
          status: "create_failed",
          signupDocId,
          activeSeasonId,
          activeClubId,
          displayName,
          secondDisplayName,
          playerId: safeString(signupData.playerId || body.playerId || ""),
          secondPlayerId: safeString(signupData.secondPlayerId || body.secondPlayerId || ""),
          secondEmail: safeString(signupData.secondEmail || body.secondEmail || ""),
          userId: safeString(body.userId || body.identityUserId || signupData.userId || ""),
          paymentForMode,
          selectedWeeks: paymentState.primarySelectedWeeks,
          secondSelectedWeeks: paymentState.secondSelectedWeeks,
          primaryPaidWeeks: paymentState.primaryPaidWeeks,
          secondPaidWeeks: paymentState.secondPaidWeeks,
          unpaidPrimaryWeeks: paymentState.unpaidPrimaryWeeks,
          unpaidSecondWeeks: paymentState.unpaidSecondWeeks,
          totalGamesSelected: paymentState.totalGamesSelected,
          outstandingGames: paymentState.unpaidTotalGames,
          costPerGame: paymentState.costPerGame,
          amountRequested: paymentState.outstandingAmount,
          amountRequestedBaseUnits: amountInBaseUnits,
          currency: PAYSTACK_CURRENCY,
          paymentReference: referenceLabel,
          source: "fanm_paystack_checkout_api",
          requestedSuccessUrl: resolvedUrls.successUrl,
          requestedCancelUrl: resolvedUrls.cancelUrl,
          requestedFailureUrl: resolvedUrls.failureUrl,
          paystackError: paystackResponse.data,
          paystackErrorText: paystackResponse.text || "",
          paystackStatusCode: paystackResponse.status,
          createdAt: FieldValue.serverTimestamp(),
          updatedAt: FieldValue.serverTimestamp(),
        }, {merge: true});

        return res.status(502).json({
          ok: false,
          error: "Paystack checkout creation failed.",
          details: paystackResponse.data || paystackResponse.text || "Unknown Paystack error",
          statusCode: paystackResponse.status,
        });
      }

      const paystackData = paystackResponse.data?.data || {};
      const redirectUrl = safeString(paystackData.authorization_url || paystackData.authorizationUrl || "");
      const paystackAccessCode = safeString(paystackData.access_code || "");
      const paystackReference = safeString(paystackData.reference || paymentsRef.id);

      if (!redirectUrl) {
        return res.status(502).json({
          ok: false,
          error: "Paystack checkout did not return a redirect URL.",
        });
      }

      const paymentRecord = {
        provider: "paystack",
        status: "checkout_created",
        signupDocId,
        activeSeasonId,
        activeClubId,
        displayName,
        secondDisplayName,
        playerId: safeString(signupData.playerId || body.playerId || ""),
        secondPlayerId: safeString(signupData.secondPlayerId || body.secondPlayerId || ""),
        secondEmail: safeString(signupData.secondEmail || body.secondEmail || ""),
        userId: safeString(body.userId || body.identityUserId || signupData.userId || ""),
        paymentForMode,
        selectedWeeks: paymentState.primarySelectedWeeks,
        secondSelectedWeeks: paymentState.secondSelectedWeeks,
        primaryPaidWeeks: paymentState.primaryPaidWeeks,
        secondPaidWeeks: paymentState.secondPaidWeeks,
        unpaidPrimaryWeeks: paymentState.unpaidPrimaryWeeks,
        unpaidSecondWeeks: paymentState.unpaidSecondWeeks,
        totalGamesSelected: paymentState.totalGamesSelected,
        outstandingGames: paymentState.unpaidTotalGames,
        costPerGame: paymentState.costPerGame,
        amountRequested: paymentState.outstandingAmount,
        amountRequestedBaseUnits: amountInBaseUnits,
        currency: PAYSTACK_CURRENCY,
        paymentReference: referenceLabel,
        source: "fanm_paystack_checkout_api",
        requestedSuccessUrl: resolvedUrls.successUrl,
        requestedCancelUrl: resolvedUrls.cancelUrl,
        requestedFailureUrl: resolvedUrls.failureUrl,
        paystackReference,
        paystackAccessCode,
        paystackResponse: paystackData,
        redirectUrl,
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      };

      await Promise.all([
        paymentsRef.set(paymentRecord, {merge: true}),
        signupRef.set({
          paymentRecordId: paymentsRef.id,
          paymentLinkUrl: redirectUrl,
          paymentStatus: "pending",
          paymentSubmittedAt: FieldValue.serverTimestamp(),
          unpaidPrimaryWeeks: paymentState.unpaidPrimaryWeeks,
          unpaidSecondWeeks: paymentState.unpaidSecondWeeks,
          updatedAt: FieldValue.serverTimestamp(),
        }, {merge: true}),
      ]);

      res.status(200).json({
        ok: true,
        paymentRecordId: paymentsRef.id,
        signupDocId,
        amount: paymentState.outstandingAmount,
        outstandingGames: paymentState.unpaidTotalGames,
        redirectUrl,
        paystackReference,
      });

      Promise.resolve().then(async () => {
        try {
          await notifyAdminOnWhatsApp(
            "🧾 5 Asides Near Me payment started.\n" +
            `${displayName}` +
            (secondDisplayName ? ` + ${secondDisplayName}` : "") +
            `\nAmount: ${formatCurrency(paymentState.outstandingAmount)}` +
            `\nSignup: ${signupDocId}`
          );
        } catch (notifyError) {
          console.error("Admin WhatsApp notify failed:", notifyError);
        }
      });

      console.log("[createPaystackCheckout] total ms before response:", Date.now() - t0);
    } catch (error) {
      const isAbort =
        error &&
        (error.name === "AbortError" ||
          String(error.message || "").toLowerCase().includes("aborted"));

      console.error("createPaystackCheckout failed:", error);

      return res.status(isAbort ? 504 : 500).json({
        ok: false,
        error: isAbort ?
          "Paystack request timed out. Please try again." :
          (error.message || "Unknown server error"),
      });
    }
  }
);

// -----------------------------------------------------------------------------
// handle Yoco webhook
// -----------------------------------------------------------------------------
exports.handleYocoWebhook = onRequest(
  {
    region: REGION,
    invoker: "public",
    secrets: ["YOCO_WEBHOOK_SECRET"],
  },
  async (req, res) => {
    if (req.method !== "POST") {
      return res.status(405).send("Method not allowed");
    }

    if (!YOCO_WEBHOOK_SECRET) {
      console.error("YOCO_WEBHOOK_SECRET is missing.");
      return res.status(500).send("Webhook secret not configured");
    }

    const verification = verifyYocoWebhookSignature(req);
    if (!verification.ok) {
      console.error("Yoco webhook verification failed:", verification.reason);
      return res.status(403).send("Invalid signature");
    }

    let payload = {};
    try {
      payload = req.body && typeof req.body === "object" ?
        req.body :
        JSON.parse(req.rawBody.toString("utf8"));
    } catch (error) {
      console.error("Could not parse webhook body:", error);
      return res.status(400).send("Invalid body");
    }

    try {
      if(payload.payload?.metadata?.purpose === "year_end") {
        await require("./yearEndEvent.cjs").settle(db,payload);
        return res.status(200).send("Event payment received");
      }
      if(payload.payload?.metadata?.purpose === "kit_shop") {
        await require("./kitShopPayments.cjs").settle(db,payload);
        return res.status(200).send("Shop payment received");
      }
      if(payload.payload?.metadata?.purpose === "club_bib") {
        await require("./kitBibPayments.cjs").settle(db,payload);
        return res.status(200).send("Bib contribution received");
      }
      console.log(
        "YOCO WEBHOOK PAYLOAD",
        JSON.stringify(payload, null, 2)
      );

      const externalId = safeString(
        deepFindFirst(payload, [
          "externalId",
          "external_id",
          "paymentRecordId",
          "data.externalId",
          "data.external_id",
          "metadata.paymentRecordId",
        ])
      );

      const clientReferenceId = safeString(
        deepFindFirst(payload, [
          "clientReferenceId",
          "client_reference_id",
          "data.clientReferenceId",
          "data.client_reference_id",
        ])
      );

      const checkoutId = safeString(
        deepFindFirst(payload, [
          "checkoutId",
          "checkout_id",
          "data.checkoutId",
          "data.checkout_id",
          "data.id",
          "id",
        ]) || ""
      );

      const orderId = safeString(
        deepFindFirst(payload, [
          "order_id",
          "orderId",
        ]) || ""
      );

      let paymentRef = null;
      let paymentData = {};

      if (externalId) {
        paymentRef = db.collection("payments").doc(externalId);
        const snap = await paymentRef.get();
        if (snap.exists) {
          paymentData = snap.data() || {};
        } else {
          paymentRef = null;
        }
      }

      if (!paymentRef && checkoutId) {
        const checkoutSnap = await db
          .collection("payments")
          .where("yocoCheckoutId", "==", checkoutId)
          .limit(1)
          .get();

        if (!checkoutSnap.empty) {
          paymentRef = checkoutSnap.docs[0].ref;
          paymentData = checkoutSnap.docs[0].data() || {};
        }
      }

      if (!paymentRef && clientReferenceId) {
        const referenceSnap = await db
          .collection("payments")
          .where("paymentReference", "==", clientReferenceId)
          .limit(1)
          .get();

        if (!referenceSnap.empty) {
          paymentRef = referenceSnap.docs[0].ref;
          paymentData = referenceSnap.docs[0].data() || {};
        }
      }

      if (!paymentRef && orderId) {
        const orderSnap = await db
          .collection("payments")
          .where("yocoOrderId", "==", orderId)
          .limit(1)
          .get();

        if (!orderSnap.empty) {
          paymentRef = orderSnap.docs[0].ref;
          paymentData = orderSnap.docs[0].data() || {};
        }
      }

      if (!paymentRef) {
        console.error("Could not match webhook to payment record.", {
          externalId,
          clientReferenceId,
          checkoutId,
          orderId,
        });
        return res.status(200).send("No matching payment record");
      }

      const eventStatus = deriveYocoEventStatus(payload);

      const receivedAmountBaseUnits = Number(
        deepFindFirst(payload, ["amount", "totalAmount", "amountPaid"]) || 0
      );
      const amountReceived = receivedAmountBaseUnits > 0 ?
        receivedAmountBaseUnits / YOCO_AMOUNT_MULTIPLIER :
        Number(paymentData.amountRequested || 0);

      await paymentRef.set({
        yocoCheckoutId: safeString(paymentData.yocoCheckoutId || checkoutId || ""),
        amountReceived,
        webhookPayload: payload,
        updatedAt: FieldValue.serverTimestamp(),
      }, {merge: true});

      if (eventStatus === "paid") {
        await settleVerifiedPayment({
          paymentRef,
          paymentData: {
            ...paymentData,
            yocoCheckoutId: safeString(paymentData.yocoCheckoutId || checkoutId || ""),
            amountReceived,
          },
          yocoPayload: payload,
        });
      } else if (eventStatus === "failed") {
        await markPaymentFailed({
          paymentRef,
          paymentData,
          yocoPayload: payload,
          nextStatus: "failed",
        });
      } else {
        await paymentRef.set({
          status: "pending",
          updatedAt: FieldValue.serverTimestamp(),
          webhookPayload: payload,
        }, {merge: true});
      }

      return res.status(200).send("OK");
    } catch (error) {
      console.error("handleYocoWebhook failed:", error);
      return res.status(500).send("ERROR");
    }
  }
);


// -----------------------------------------------------------------------------
// handle Paystack webhook
// -----------------------------------------------------------------------------
exports.handlePaystackWebhook = onRequest(
  {
    region: REGION,
    invoker: "public",
    secrets: ["PAYSTACK_SECRET_KEY"],
  },
  async (req, res) => {
    if (req.method !== "POST") {
      return res.status(405).send("Method not allowed");
    }

    if (!verifyPaystackWebhookSignature(req)) {
      console.error("Paystack webhook verification failed.");
      return res.status(403).send("Invalid signature");
    }

    let payload = {};
    try {
      payload = req.body && typeof req.body === "object" ?
        req.body :
        JSON.parse(req.rawBody.toString("utf8"));
    } catch (error) {
      console.error("Could not parse Paystack webhook body:", error);
      return res.status(400).send("Invalid body");
    }

    try {
      const reference = safeString(
        payload.data?.reference ||
        payload.reference ||
        payload.metadata?.paymentRecordId ||
        ""
      );

      if (!reference) {
        console.error("Paystack webhook missing reference.", payload);
        return res.status(200).send("No reference");
      }

      const paymentRef = db.collection("payments").doc(reference);
      const paymentSnap = await paymentRef.get();

      if (!paymentSnap.exists) {
        console.error("Could not match Paystack webhook to payment record.", {
          reference,
        });
        return res.status(200).send("No matching payment record");
      }

      const paymentData = paymentSnap.data() || {};
      const eventStatus = derivePaystackEventStatus(payload);

      const receivedAmountBaseUnits = Number(payload.data?.amount || 0);
      const amountReceived = receivedAmountBaseUnits > 0 ?
        receivedAmountBaseUnits / PAYSTACK_AMOUNT_MULTIPLIER :
        Number(paymentData.amountRequested || 0);

      await paymentRef.set({
        paystackReference: reference,
        amountReceived,
        webhookPayload: payload,
        updatedAt: FieldValue.serverTimestamp(),
      }, {merge: true});

      if (eventStatus === "paid") {
        await settleVerifiedPayment({
          paymentRef,
          paymentData: {
            ...paymentData,
            paystackReference: reference,
            amountReceived,
          },
          yocoPayload: payload,
        });
      } else if (eventStatus === "failed") {
        await markPaymentFailed({
          paymentRef,
          paymentData,
          yocoPayload: payload,
          nextStatus: "failed",
        });
      } else {
        await paymentRef.set({
          status: "pending",
          updatedAt: FieldValue.serverTimestamp(),
          webhookPayload: payload,
        }, {merge: true});
      }

      return res.status(200).send("OK");
    } catch (error) {
      console.error("handlePaystackWebhook failed:", error);
      return res.status(500).send("ERROR");
    }
  }
);

// -----------------------------------------------------------------------------
// Native payment confirmation notifications
// -----------------------------------------------------------------------------

function normalizeNotificationIdentity(value) {
  return safeString(value).toLowerCase();
}

function collectPaymentIdentityKeys(payment = {}, signup = {}) {
  return new Set([
    payment.userId,
    payment.payerUserId,
    payment.playerId,
    payment.email,
    payment.payerEmail,
    payment.customerEmail,
    signup.userId,
    signup.playerId,
    signup.email,
    signup.payerEmail,
  ].map(normalizeNotificationIdentity).filter(Boolean));
}

function deviceMatchesIdentityKeys(device = {}, identityKeys = new Set()) {
  return [
    device.firebaseUid,
    device.memberId,
    device.playerId,
    device.email,
  ].map(normalizeNotificationIdentity)
    .some((value) => value && identityKeys.has(value));
}

function buildClubAdminIdentityKeys(club = {}) {
  return new Set([
    club.createdByUid,
    club.ownerUid,
    club.adminUid,
    club.createdByEmail,
    club.ownerEmail,
    club.adminEmail,
    club.captainEmail,
    club.captain?.email,
    ...(Array.isArray(club.adminUids) ? club.adminUids : []),
    ...(Array.isArray(club.adminEmails) ? club.adminEmails : []),
    ...(Array.isArray(club.captainEmails) ?
      club.captainEmails :
      []),
  ].map(normalizeNotificationIdentity).filter(Boolean));
}

async function claimPaymentNotificationDelivery({
  paymentId,
  eventId,
}) {
  const deliveryRef = db
    .collection("notificationDeliveries")
    .doc(`payment_confirmation_${paymentId}`);

  const claimed = await db.runTransaction(async (transaction) => {
    const snapshot = await transaction.get(deliveryRef);
    const existing = snapshot.exists ? snapshot.data() || {} : {};

    if (
      existing.status === "completed" ||
      existing.status === "processing"
    ) {
      return false;
    }

    transaction.set(deliveryRef, {
      type: "payment_confirmation",
      paymentId,
      eventId: safeString(eventId),
      status: "processing",
      startedAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    }, {merge: true});

    return true;
  });

  return {
    claimed,
    deliveryRef,
  };
}

async function sendPaymentNotificationBatch({
  tokenRecords,
  title,
  body,
  data,
  imageUrl = "",
}) {
  try {
    const scopeId=data?.venueId||data?.clubId;
    if(require("./notificationRuntime.cjs").valid(scopeId)){
      const group=(await db.doc(`${data?.venueId?"leagueVenues":"clubs"}/${scopeId}`).get()).data();
      const groupLogoUrl=await require("./notificationRuntime.cjs").groupImage(group);
      data={sourceName:String(group?.name||group?.clubName||"FANM"),groupLogoUrl,...data};
      if(!imageUrl)imageUrl=groupLogoUrl;
    }
  } catch { console.warn("[FANM notification] Source image unavailable."); }
  let successCount = 0;
  let failureCount = 0;
  const invalidRefs = [];

  for (
    let start = 0;
    start < tokenRecords.length;
    start += 500
  ) {
    const batch = tokenRecords.slice(start, start + 500);

    const response = await require("./notificationRuntime.cjs").sendMulticast(db,admin.messaging(),{
      tokens: batch.map((record) => record.token),
      notification: {
        title,
        body,
        ...(/^https:\/\//i.test(imageUrl) ? {imageUrl} : {}),
      },
      data: {...data,...(/^https:\/\//i.test(imageUrl)?{imageUrl}: {})},
      android: {
        priority: "high",
        notification: {channelId: "field_invitations"},
      },
    },batch);

    successCount += response.successCount;
    failureCount += response.failureCount;

    response.responses.forEach((result, index) => {
      if (
        !result.success &&
        isInvalidMessagingTokenError(result.error?.code)
      ) {
        invalidRefs.push(batch[index].ref);
      }
    });
  }

  if (invalidRefs.length) {
    const cleanupBatch = db.batch();

    invalidRefs.forEach((ref) => {
      cleanupBatch.delete(ref);
    });

    await cleanupBatch.commit();
  }

  return {
    successCount,
    failureCount,
    invalidTokensRemoved: invalidRefs.length,
  };
}

exports.onPaymentConfirmed = onDocumentUpdated(
  {
    document: "payments/{paymentId}",
    region: REGION,
  },
  async (event) => {
    const before = event.data?.before?.data() || {};
    const payment = event.data?.after?.data() || {};

    if (
      safeString(before.status).toLowerCase() === "paid" ||
      safeString(payment.status).toLowerCase() !== "paid"
    ) {
      return;
    }

    const paymentId = safeString(event.params.paymentId);
    const clubId = safeString(
      payment.activeClubId ||
      payment.clubId ||
      "turf-kings"
    );

    const delivery = await claimPaymentNotificationDelivery({
      paymentId,
      eventId: event.id,
    });

    if (!delivery.claimed) {
      console.log(
        `[PaymentPush] Delivery already claimed for ${paymentId}.`
      );
      return;
    }

    try {
      const signupDocId = safeString(payment.signupDocId);

      const [clubSnapshot, devicesSnapshot, signupSnapshot] =
        await Promise.all([
          db.collection("clubs").doc(clubId).get(),
          db
            .collection("clubs")
            .doc(clubId)
            .collection("notificationDevices")
            .get(),
          signupDocId ?
            db
              .collection("clubs")
              .doc(clubId)
              .collection("matchSignups")
              .doc(signupDocId)
              .get() :
            Promise.resolve(null),
        ]);

      const club = clubSnapshot.exists ?
        clubSnapshot.data() || {} :
        {};
      const signup = signupSnapshot?.exists ?
        signupSnapshot.data() || {} :
        {};

      const payerKeys = collectPaymentIdentityKeys(
        payment,
        signup
      );
      const adminKeys = buildClubAdminIdentityKeys(club);

      const payerTokens = [];
      const adminTokens = [];
      const seenPayerTokens = new Set();
      const seenAdminTokens = new Set();

      devicesSnapshot.docs.forEach((deviceSnapshot) => {
        const device = deviceSnapshot.data() || {};
        const token = safeString(device.token);

        if (!device.enabled || !token) return;

        if (
          deviceMatchesIdentityKeys(device, payerKeys) &&
          !seenPayerTokens.has(token)
        ) {
          seenPayerTokens.add(token);
          payerTokens.push({
            token,
            ref: deviceSnapshot.ref,
          });
        }

        const deviceRole = normalizeNotificationIdentity(
          device.role
        );
        const isAdmin =
          deviceRole === "admin" ||
          deviceMatchesIdentityKeys(device, adminKeys);

        if (isAdmin && !seenAdminTokens.has(token)) {
          seenAdminTokens.add(token);
          adminTokens.push({
            token,
            ref: deviceSnapshot.ref,
          });
        }
      });

      const playerName = safeString(
        payment.displayName ||
        signup.displayName ||
        "Player"
      );
      const amount = Number(
        payment.amountReceived ||
        payment.amountRequested ||
        0
      );
      const amountLabel = formatCurrency(amount);
      const clubName = safeString(
        payment.clubName ||
        signup.clubName ||
        club.name ||
        club.clubName ||
        "Your club"
      );

      const commonData = {
        route: "landing",
        clubId,
        clubName,
        paymentId,
        signupDocId,
      };

      const results = await Promise.all([
        payerTokens.length ?
          sendPaymentNotificationBatch({
            tokenRecords: payerTokens,
            title: `✅ ${clubName} payment confirmed`,
            body:
              `Your ${amountLabel} payment was received. ` +
              "Your booking is confirmed.",
            data: {
              ...commonData,
              type: "payment_confirmation",
            },
          }) :
          Promise.resolve({
            successCount: 0,
            failureCount: 0,
            invalidTokensRemoved: 0,
          }),
        adminTokens.length ?
          sendPaymentNotificationBatch({
            tokenRecords: adminTokens,
            title: "💰 Player payment received",
            body: `${playerName} has paid ${amountLabel}.`,
            data: {
              ...commonData,
              type: "payment_received_admin",
            },
          }) :
          Promise.resolve({
            successCount: 0,
            failureCount: 0,
            invalidTokensRemoved: 0,
          }),
      ]);

      await delivery.deliveryRef.set({
        status: "completed",
        payerRecipients: payerTokens.length,
        adminRecipients: adminTokens.length,
        payerSuccessCount: results[0].successCount,
        payerFailureCount: results[0].failureCount,
        adminSuccessCount: results[1].successCount,
        adminFailureCount: results[1].failureCount,
        completedAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      }, {merge: true});

      console.log("[PaymentPush] Delivery completed.", {
        paymentId,
        clubId,
        payerRecipients: payerTokens.length,
        adminRecipients: adminTokens.length,
      });
    } catch (error) {
      await delivery.deliveryRef.set({
        status: "failed",
        error: safeString(error?.message || error),
        failedAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      }, {merge: true});

      console.error("[PaymentPush] Delivery failed:", error);
      throw error;
    }
  }
);

// -----------------------------------------------------------------------------
// Genuine manually verified payment notifications
// -----------------------------------------------------------------------------

exports.onManualPaymentConfirmed = onDocumentWritten(
  {
    document:
      "clubs/{clubId}/matchSignups/{signupDocId}",
    region: REGION,
  },
  async (event) => {
    const before = event.data?.before?.data() || {};
    const signup = event.data?.after?.data() || {};

    const beforeStatus =
      safeString(before.paymentStatus).toLowerCase();
    const nextStatus =
      safeString(signup.paymentStatus).toLowerCase();
    const paymentMethod =
      safeString(signup.paymentMethod).toLowerCase();

    const beforeVerificationEventId = safeString(
      before.paymentVerificationEventId
    );
    const verificationEventId = safeString(
      signup.paymentVerificationEventId
    );
    const hasNewVerificationEvent =
      Boolean(verificationEventId) &&
      verificationEventId !== beforeVerificationEventId;
    const becameFullyPaid =
      beforeStatus !== "paid" &&
      nextStatus === "paid";

    const confirmedAmount = Number(
      signup.paymentConfirmedAmount || 0
    );

    const isGenuineManualPayment =
      paymentMethod === "manual_admin_verify" &&
      signup.paymentActuallyReceived === true &&
      signup.paymentSimulation !== true &&
      (
        (
          hasNewVerificationEvent &&
          confirmedAmount > 0
        ) ||
        becameFullyPaid
      );

    if (!isGenuineManualPayment) {
      return;
    }

    const clubId = safeString(event.params.clubId);
    const signupDocId = safeString(
      event.params.signupDocId
    );
    const amount = Number(
      signup.paymentConfirmedAmount ||
      signup.amountPaid ||
      signup.amountPaidTotal ||
      0
    );

    if (!(amount > 0)) {
      console.log(
        "[ManualPaymentPush] Ignoring zero-value confirmation.",
        {
          clubId,
          signupDocId,
        }
      );
      return;
    }

    const deliveryKey =
      verificationEventId ||
      `fully_paid_${clubId}_${signupDocId}`;

    const delivery = await claimPaymentNotificationDelivery({
      paymentId:
        `manual_${clubId}_${signupDocId}_${deliveryKey}`,
      eventId: event.id,
    });

    if (!delivery.claimed) {
      console.log(
        "[ManualPaymentPush] Delivery already claimed.",
        {
          clubId,
          signupDocId,
        }
      );
      return;
    }

    try {
      const [clubSnapshot, devicesSnapshot] =
        await Promise.all([
          db.collection("clubs").doc(clubId).get(),
          db
            .collection("clubs")
            .doc(clubId)
            .collection("notificationDevices")
            .get(),
        ]);

      const club = clubSnapshot.exists ?
        clubSnapshot.data() || {} :
        {};

      const payerKeys = collectPaymentIdentityKeys(
        signup,
        signup
      );
      const adminKeys = buildClubAdminIdentityKeys(club);

      const payerTokens = [];
      const adminTokens = [];
      const seenPayerTokens = new Set();
      const seenAdminTokens = new Set();

      devicesSnapshot.docs.forEach((deviceSnapshot) => {
        const device = deviceSnapshot.data() || {};
        const token = safeString(device.token);

        if (!device.enabled || !token) return;

        if (
          deviceMatchesIdentityKeys(device, payerKeys) &&
          !seenPayerTokens.has(token)
        ) {
          seenPayerTokens.add(token);
          payerTokens.push({
            token,
            ref: deviceSnapshot.ref,
          });
        }

        const deviceRole = normalizeNotificationIdentity(
          device.role
        );
        const isAdmin =
          deviceRole === "admin" ||
          deviceMatchesIdentityKeys(device, adminKeys);

        if (isAdmin && !seenAdminTokens.has(token)) {
          seenAdminTokens.add(token);
          adminTokens.push({
            token,
            ref: deviceSnapshot.ref,
          });
        }
      });

      const playerName = safeString(
        signup.displayName ||
        signup.playerName ||
        signup.beneficiaryName ||
        "Player"
      );
      const amountLabel = formatCurrency(amount);
      const clubName = safeString(
        signup.clubName ||
        club.name ||
        club.clubName ||
        "Your club"
      );

      const commonData = {
        route: "landing",
        clubId,
        clubName,
        signupDocId,
        paymentId: "",
      };

      const results = await Promise.all([
        payerTokens.length ?
          sendPaymentNotificationBatch({
            tokenRecords: payerTokens,
            title: `✅ ${clubName} payment confirmed`,
            body:
              `Your ${amountLabel} payment was confirmed. ` +
              "Your booking is ready.",
            data: {
              ...commonData,
              type: "payment_confirmation",
            },
          }) :
          Promise.resolve({
            successCount: 0,
            failureCount: 0,
            invalidTokensRemoved: 0,
          }),
        adminTokens.length ?
          sendPaymentNotificationBatch({
            tokenRecords: adminTokens,
            title: `💰 ${clubName} player payment`,
            body: `${playerName} has paid ${amountLabel}.`,
            data: {
              ...commonData,
              type: "payment_received_admin",
            },
          }) :
          Promise.resolve({
            successCount: 0,
            failureCount: 0,
            invalidTokensRemoved: 0,
          }),
      ]);

      await delivery.deliveryRef.set({
        status: "completed",
        source: "genuine_manual_confirmation",
        payerRecipients: payerTokens.length,
        adminRecipients: adminTokens.length,
        payerSuccessCount: results[0].successCount,
        payerFailureCount: results[0].failureCount,
        adminSuccessCount: results[1].successCount,
        adminFailureCount: results[1].failureCount,
        completedAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      }, {merge: true});

      console.log(
        "[ManualPaymentPush] Delivery completed.",
        {
          clubId,
          signupDocId,
          payerRecipients: payerTokens.length,
          adminRecipients: adminTokens.length,
        }
      );
    } catch (error) {
      await delivery.deliveryRef.set({
        status: "failed",
        error: safeString(error?.message || error),
        failedAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      }, {merge: true});

      console.error(
        "[ManualPaymentPush] Delivery failed:",
        error
      );
      throw error;
    }
  }
);

// -----------------------------------------------------------------------------
// Reminder candidate collection
// -----------------------------------------------------------------------------
async function collectReminderCandidates({
  enforceHour = false,
  forcedHour = null,
  forceAll = false,
} = {}) {
  const now = new Date();
  const currentHour = forcedHour !== null ? Number(forcedHour) : now.getHours();

  console.log("Collecting reminders at:", now.toISOString(), {
    enforceHour,
    currentHour,
    forceAll,
  });

  const snap = await db.collection("pendingSignups").get();

  if (snap.empty) {
    console.log("No pendingSignups found.");
    return [];
  }

  const reminders = [];
  const todayKey = getTodayKey();

  snap.forEach((docSnap) => {
    const data = docSnap.data() || {};

    const paymentStatus = String(data.paymentStatus || "").trim();
    const remindersEnabled = Boolean(data.remindersEnabled);
    const remindersPaused = Boolean(data.remindersPaused);
    const reminderPreference = normalizeReminderPreference(
      data.reminderPreference || "17:00"
    );

    const selectedWeeks = Array.isArray(data.selectedWeeks) ?
      data.selectedWeeks :
      [];

    const playerName = data.playerName || data.shortName || "Player";
    const whatsappNumber = normalizeWhatsappNumber(
      data.whatsappNumber || data.phoneNumber || ""
    );
    const monthLabel = data.monthLabel || "";
    const signupType = data.signupType || "general";
    const lastReminderDay = String(data.lastReminderDay || "").trim();

    const shouldConsider =
      paymentStatus === "payment_deferred" &&
      remindersEnabled === true &&
      !remindersPaused &&
      selectedWeeks.length > 0 &&
      Boolean(whatsappNumber);

    if (!shouldConsider) return;

    if (!forceAll && lastReminderDay === todayKey) {
      return;
    }

    let shouldSendNow = false;

    if (forceAll) {
      shouldSendNow = true;
    } else if (enforceHour) {
      shouldSendNow =
        (reminderPreference === "12:00" && currentHour === 12) ||
        (reminderPreference === "17:00" && currentHour === 17);
    } else {
      shouldSendNow =
        reminderPreference === "12:00" || reminderPreference === "17:00";
    }

    if (!shouldSendNow) return;

    const reminder = {
      docId: docSnap.id,
      userId: data.userId || "",
      playerName,
      whatsappNumber,
      reminderPreference,
      selectedWeeks,
      monthLabel,
      signupType,
      todayKey,
      message:
        `Reminder: You still have ${selectedWeeks.length} selected ` +
        "TurfKings week(s) awaiting payment. Please open the app to " +
        "complete payment. To stop reminders, open the app and uncheck " +
        "your selected weeks.",
    };

    reminders.push(reminder);
    console.log("PAYMENT REMINDER CANDIDATE:", reminder);
  });

  return reminders;
}

// -----------------------------------------------------------------------------
// Manual browser / curl test endpoint
// -----------------------------------------------------------------------------
exports.schedulePaymentReminders = onRequest(
  {
    region: REGION,
    invoker: "public",
  },
  async (req, res) => {
    try {
      const shouldSend = String(req.query.send || "false") === "true";
      const forceAll = String(req.query.force || "false") === "true";
      const forcedHourRaw = req.query.hour;
      const forcedHour = forcedHourRaw ? Number(forcedHourRaw) : null;

      const reminders = await collectReminderCandidates({
        enforceHour: !forceAll,
        forcedHour,
        forceAll,
      });

      const results = [];

      for (const reminder of reminders) {
        if (!shouldSend) {
          results.push({
            ...reminder,
            sendResult: {
              ok: false,
              dryRun: true,
              reason: "Dry run. Add ?send=true to actually send.",
            },
          });
          continue;
        }

        const sendResult = await sendWhatsAppMessage({
          to: reminder.whatsappNumber,
          body: reminder.message,
        });

        results.push({
          ...reminder,
          sendResult,
        });

        if (sendResult.ok) {
          await db.collection("pendingSignups").doc(reminder.docId).update({
            lastReminderSentAt: FieldValue.serverTimestamp(),
            lastReminderDay: reminder.todayKey,
            updatedAt: FieldValue.serverTimestamp(),
          });
        }
      }

      res.status(200).json({
        ok: true,
        count: results.length,
        sendMode: shouldSend ? "live" : "dry-run",
        forceAll,
        forcedHour,
        hasTwilioConfig,
        results,
      });
    } catch (error) {
      console.error("schedulePaymentReminders failed:", error);
      res.status(500).json({
        ok: false,
        error: error.message || String(error),
      });
    }
  }
);

// -----------------------------------------------------------------------------
// Scheduled reminder runners
// -----------------------------------------------------------------------------
exports.schedulePaymentRemindersDaily = onSchedule(
  {
    schedule: "every day 12:00",
    timeZone: "Africa/Johannesburg",
    region: REGION,
  },
  async () => {
    try {
      const reminders = await collectReminderCandidates({
        enforceHour: true,
        forcedHour: 12,
        forceAll: false,
      });

      for (const reminder of reminders) {
        const sendResult = await sendWhatsAppMessage({
          to: reminder.whatsappNumber,
          body: reminder.message,
        });

        console.log(
          `SENDING 12:00 REMINDER → ${reminder.playerName} ` +
          `(${reminder.whatsappNumber})`,
          sendResult
        );

        if (sendResult.ok) {
          await db.collection("pendingSignups").doc(reminder.docId).update({
            lastReminderSentAt: FieldValue.serverTimestamp(),
            lastReminderDay: reminder.todayKey,
            updatedAt: FieldValue.serverTimestamp(),
          });
        }
      }
    } catch (error) {
      console.error("Scheduled 12:00 reminders failed:", error);
    }
  }
);

exports.schedulePaymentRemindersEvening = onSchedule(
  {
    schedule: "every day 17:00",
    timeZone: "Africa/Johannesburg",
    region: REGION,
  },
  async () => {
    try {
      const reminders = await collectReminderCandidates({
        enforceHour: true,
        forcedHour: 17,
        forceAll: false,
      });

      for (const reminder of reminders) {
        const sendResult = await sendWhatsAppMessage({
          to: reminder.whatsappNumber,
          body: reminder.message,
        });

        console.log(
          `SENDING 17:00 REMINDER → ${reminder.playerName} ` +
          `(${reminder.whatsappNumber})`,
          sendResult
        );

        if (sendResult.ok) {
          await db.collection("pendingSignups").doc(reminder.docId).update({
            lastReminderSentAt: FieldValue.serverTimestamp(),
            lastReminderDay: reminder.todayKey,
            updatedAt: FieldValue.serverTimestamp(),
          });
        }
      }
    } catch (error) {
      console.error("Scheduled 17:00 reminders failed:", error);
    }
  }
);

// -----------------------------------------------------------------------------
// WhatsApp verification send endpoint
// -----------------------------------------------------------------------------
exports.verifyWhatsAppNumber = onRequest(
  {
    region: REGION,
    invoker: "public",
  },
  async (req, res) => {
    try {
      const userId = String(parseRequestValue(req, "userId") || "").trim();
      const rawWhatsappNumber = String(
        parseRequestValue(req, "whatsappNumber") || ""
      ).trim();

      const whatsappNumber = normalizeWhatsappNumber(rawWhatsappNumber);

      if (!userId) {
        return res.status(400).json({
          ok: false,
          error: "Missing userId.",
        });
      }

      if (!whatsappNumber) {
        return res.status(400).json({
          ok: false,
          error: "Missing whatsappNumber.",
        });
      }

      const memberRef = await findMemberDocByUserId(userId);
      const memberSnap = await memberRef.get();
      const memberData = memberSnap.exists ? (memberSnap.data() || {}) : {};

      const verificationStatus = String(
        memberData.whatsappVerificationStatus || ""
      ).trim();

      const attemptCount = Number(
        memberData.whatsappVerificationAttemptCount || 0
      );

      if (
        verificationStatus === "manual_admin_verified" ||
        verificationStatus === "verified"
      ) {
        await memberRef.set({
          whatsappNumber,
          whatsappVerificationStatus: verificationStatus || "verified",
          updatedAt: FieldValue.serverTimestamp(),
        }, {merge: true});

        return res.status(200).json({
          ok: true,
          alreadyVerified: true,
          whatsappVerificationStatus: verificationStatus || "verified",
        });
      }

      if (attemptCount >= 2) {
        return res.status(403).json({
          ok: false,
          blocked: true,
          whatsappVerificationStatus: "failed_twice",
          adminContactName: ADMIN_CONTACT_NAME,
          message:
            "This number could not be verified twice. " +
            `Please contact admin ${ADMIN_CONTACT_NAME}.`,
        });
      }

      const verificationBody =
        "TurfKings: This number has been added for football reminders " +
        "like payment confirmations, weather reschedules, and match updates.";

      const sendResult = await sendWhatsAppMessage({
        to: whatsappNumber,
        body: verificationBody,
        statusCallback: TWILIO_STATUS_CALLBACK_URL,
      });

      if (!sendResult.ok) {
        return res.status(500).json({
          ok: false,
          error: sendResult.reason || "Verification send failed.",
          hasTwilioConfig,
        });
      }

      await memberRef.set({
        whatsappNumber,
        whatsappVerificationStatus: "pending",
        whatsappVerificationAdminContactName: ADMIN_CONTACT_NAME,
        whatsappVerificationLastRequestedAt: FieldValue.serverTimestamp(),
        lastVerificationSid: sendResult.sid,
        updatedAt: FieldValue.serverTimestamp(),
      }, {merge: true});

      return res.status(200).json({
        ok: true,
        sid: sendResult.sid,
        status: sendResult.status,
        whatsappVerificationStatus: "pending",
      });
    } catch (error) {
      console.error("verifyWhatsAppNumber failed:", error);
      return res.status(500).json({
        ok: false,
        error: error.message || String(error),
      });
    }
  }
);

// -----------------------------------------------------------------------------
// Twilio delivery status callback for verification messages
// -----------------------------------------------------------------------------
exports.twilioStatusCallback = onRequest(
  {
    region: REGION,
    invoker: "public",
  },
  async (req, res) => {
    try {
      const messageSid = String(parseRequestValue(req, "MessageSid") || "")
        .trim();
      const messageStatus = String(parseRequestValue(req, "MessageStatus") || "")
        .trim()
        .toLowerCase();

      console.log("Twilio status callback:", {
        messageSid,
        messageStatus,
      });

      if (!messageSid) {
        return res.status(200).send("Missing MessageSid");
      }

      const membersSnap = await db
        .collection("members")
        .where("lastVerificationSid", "==", messageSid)
        .limit(1)
        .get();

      let targetRef = null;
      let targetData = {};

      if (!membersSnap.empty) {
        targetRef = membersSnap.docs[0].ref;
        targetData = membersSnap.docs[0].data() || {};
      } else {
        const humanSnap = await db
          .collection("humanMembers")
          .where("lastVerificationSid", "==", messageSid)
          .limit(1)
          .get();

        if (!humanSnap.empty) {
          targetRef = humanSnap.docs[0].ref;
          targetData = humanSnap.docs[0].data() || {};
        }
      }

      if (!targetRef) {
        console.log("No member found for verification SID:", messageSid);
        return res.status(200).send("No matching member");
      }

      if (messageStatus === "delivered" || messageStatus === "read") {
        await updateVerificationSuccess(targetRef);
      } else if (
        messageStatus === "failed" ||
        messageStatus === "undelivered"
      ) {
        await updateVerificationFailure(targetRef, targetData);
      } else {
        await targetRef.set({
          whatsappVerificationLastStatus: messageStatus,
          whatsappVerificationLastStatusAt: FieldValue.serverTimestamp(),
          updatedAt: FieldValue.serverTimestamp(),
        }, {merge: true});
      }

      return res.status(200).send("OK");
    } catch (error) {
      console.error("twilioStatusCallback failed:", error);
      return res.status(500).send("ERROR");
    }
  }
);


// -----------------------------------------------------------------------------
// Camera — authenticated Official-session handoff creation
// -----------------------------------------------------------------------------
//
// SECURITY:
// - Firebase ID token establishes caller identity.
// - Browser-supplied role/UID/email is never trusted.
// - Club admin/captain authority is independently verified in Firestore.
// - Practice is explicitly rejected.
// - The handoff is short-lived and intended for one-time Android redemption.
//

// -----------------------------------------------------------------------------
// Camera — one-time Android handoff redemption
// -----------------------------------------------------------------------------
exports.redeemCameraHandoff = onRequest(
  {
    region: REGION,
  },
  async (req, res) => {
    setCors(res);

    if (handleOptions(req, res)) return;

    if (req.method !== "POST") {
      res.status(405).json({
        ok: false,
        code: "camera/method-not-allowed",
        error: "POST is required.",
      });
      return;
    }

    try {
      const handoffId = safeString(
        parseRequestValue(req, "handoffId")
      );

      const deviceId = safeString(
        parseRequestValue(req, "deviceId")
      );

      const session = await redeemCameraHandoffService({
        db,
        admin,
        handoffId,
        deviceId,
        now: new Date(),
      });

      res.status(200).json({
        ok: true,
        session,
      });
    } catch (error) {
      const code = safeString(error?.code);

      const status =
        code === "camera/practice-forbidden"
          ? 403
          : code === "camera/handoff-not-found"
            ? 404
            : code === "camera/handoff-required" ||
                code === "camera/handoff-invalid"
              ? 400
              : code === "camera/handoff-used" ||
                  code === "camera/handoff-expired"
                ? 409
                : 500;

      console.error(
        "redeemCameraHandoff failed:",
        code || "unknown",
        error?.message || error
      );

      res.status(status).json({
        ok: false,
        code: code || "camera/redemption-failed",
        error:
          status === 500
            ? "Could not redeem camera handoff."
            : safeString(error?.message) ||
              "Could not redeem camera handoff.",
      });
    }
  }
);

exports.createCameraHandoff = onRequest(
  {
    region: REGION,
  },
  async (req, res) => {
    setCors(res);

    if (handleOptions(req, res)) return;

    if (req.method !== "POST") {
      res.status(405).json({
        ok: false,
        code: "camera/method-not-allowed",
        error: "POST is required.",
      });
      return;
    }

    try {
      const authenticatedUser =
        await requireFirebaseUser(req);

      const clubId = safeString(
        parseRequestValue(req, "clubId")
      );

      const venueId = safeString(
        parseRequestValue(req, "venueId")
      );

      const matchId = safeString(
        parseRequestValue(req, "matchId")
      );

      const dataScope = safeString(
        parseRequestValue(req, "dataScope") || "official"
      ).toLowerCase();

      const fixtureContext =
        parseRequestValue(req, "fixtureContext") || {};

      const handoff = await createCameraHandoffService({
        db,
        authenticatedUser,
        clubId,
        venueId,
        matchId,
        fixtureContext,
        dataScope,
        now: new Date(),
      });

      res.status(200).json({
        ok: true,
        handoff,
      });
    } catch (error) {
      const code = safeString(error?.code);

      const status =
        code === "practice/auth-required" ||
        code === "practice/auth-invalid"
          ? 401
          : code === "camera/not-authorized" ||
              code === "camera/practice-forbidden"
            ? 403
            : code === "camera/club-not-found"
              ? 404
              : code === "camera/club-required" ||
                  code === "camera/match-required"
                ? 400
                : 500;

      console.error(
        "createCameraHandoff failed:",
        code || "unknown",
        error?.message || error
      );

      res.status(status).json({
        ok: false,
        code: code || "camera/handoff-failed",
        error:
          status === 500
            ? "Could not create camera handoff."
            : safeString(error?.message) ||
              "Could not create camera handoff.",
      });
    }
  }
);

// -----------------------------------------------------------------------------
// Practice v2 — active-session recovery
// -----------------------------------------------------------------------------
//
// SECURITY:
// - Firebase authentication establishes caller identity.
// - Recovery is read-only and never consumes another Practice credit.
// - The service validates club/user ownership and authoritative expiry.
//
exports.getActivePracticeSession = onRequest(
  {
    region: REGION,
  },
  async (req, res) => {
    setCors(res);

    if (handleOptions(req, res)) return;

    if (req.method !== "POST") {
      res.status(405).json({
        ok: false,
        error: "Method not allowed.",
      });
      return;
    }

    try {
      const authenticatedUser =
        await requireFirebaseUser(req);

      const clubId = safeString(
        parseRequestValue(req, "clubId")
      );

      if (!clubId) {
        res.status(400).json({
          ok: false,
          error: "clubId is required.",
          code: "practice/club-required",
        });
        return;
      }

      const session = await getActivePracticeSessionService({
        db,
        authenticatedUser,
        clubId,
      });

      res.status(200).json({
        ok: true,
        session: session
          ? {
              sessionId: session.sessionId,
              clubId: session.clubId,
              role: session.role,
              weekKey: session.weekKey,
              status: session.status,
              durationSeconds: session.durationSeconds,
              startedAt: session.startedAt.toDate().toISOString(),
              expiresAt: session.expiresAt.toDate().toISOString(),
              creditsRemaining: session.creditsRemaining,
            }
          : null,
      });
    } catch (error) {
      const code = safeString(error?.code);

      const status =
        code === "practice/auth-required" ||
        code === "practice/auth-invalid"
          ? 401
          : 500;

      console.error(
        "getActivePracticeSession failed:",
        code || "unknown",
        error?.message || error
      );

      res.status(status).json({
        ok: false,
        code: code || "practice/recovery-failed",
        error:
          status === 500
            ? "Could not recover Practice session."
            : safeString(error?.message) ||
              "Could not recover Practice session.",
      });
    }
  }
);

// -----------------------------------------------------------------------------
// Practice v2 — authoritative session start
// -----------------------------------------------------------------------------
//
// SECURITY:
// - The caller's Firebase ID token establishes identity.
// - UID/email/role/credits/week/timestamps are NOT trusted from request body.
// - Club role is independently verified by practiceSessionService.
// - Credit consumption + session creation happen in one Firestore transaction.
//

exports.endPracticeSession = onRequest(
  {
    region: "us-central1",
    cors: true,
  },
  async (req, res) => {
    if (req.method !== "POST") {
      res.status(405).json({
        ok: false,
        code: "practice/method-not-allowed",
        error: "POST is required.",
      });
      return;
    }

    try {
      const authenticatedUser =
        await requireFirebaseUser(req);

      const clubId = String(req.body?.clubId || "").trim();

      const reason =
        String(req.body?.reason || "").trim() === "time-expired"
          ? "time-expired"
          : "change-profile";

      const session = await endPracticeSessionService({
        db,
        authenticatedUser,
        clubId,
        reason,
      });

      res.status(200).json({
        ok: true,
        session,
      });
    } catch (error) {
      console.error(
        "endPracticeSession failed:",
        error?.code || "",
        error?.message || error
      );

      const status =
        error?.code === "practice/auth-required" ? 401 : 400;

      res.status(status).json({
        ok: false,
        code: error?.code || "practice/end-failed",
        error:
          error?.message ||
          "Practice session could not be ended.",
      });
    }
  }
);


exports.transferPracticeCredit = onRequest(
  {
    region: REGION,
    cors: true,
  },
  async (req, res) => {
    setCors(res);

    if (handleOptions(req, res)) return;

    if (req.method !== "POST") {
      res.status(405).json({
        ok: false,
        error: "Method not allowed.",
      });
      return;
    }

    try {
      const authenticatedUser = await requireFirebaseUser(req);

      const clubId = safeString(
        parseRequestValue(req, "clubId") || ""
      );

      const recipientUserId = safeString(
        parseRequestValue(req, "recipientUserId") || ""
      );

      const transferId = safeString(
        parseRequestValue(req, "transferId") || ""
      );

      const result = await transferPracticeCreditService({
        db,
        authenticatedUser,
        clubId,
        recipientUserId,
        transferId,
        now: new Date(),
      });

      res.status(200).json({
        ok: true,
        transfer: result,
      });
    } catch (error) {
      console.error(
        "Practice credit transfer failed:",
        error?.code || "",
        error?.message || error
      );

      const status =
        error?.code === "practice/auth-required" ||
        error?.code === "practice/auth-invalid"
          ? 401
          : error?.code === "practice/not-authorized" ||
              error?.code === "practice/recipient-not-authorized"
            ? 403
            : error?.code === "practice/club-not-found" ||
                error?.code === "practice/recipient-not-found"
              ? 404
              : error?.code === "practice/transfer-exists"
                ? 409
                : 400;

      res.status(status).json({
        ok: false,
        code: error?.code || "practice/transfer-failed",
        error:
          error?.message ||
          "Practice credit transfer failed.",
      });
    }
  }
);

exports.startPracticeSession = onRequest(
  {
    region: REGION,
  },
  async (req, res) => {
    setCors(res);

    if (handleOptions(req, res)) return;

    if (req.method !== "POST") {
      res.status(405).json({
        ok: false,
        error: "Method not allowed.",
      });
      return;
    }

    try {
      const authenticatedUser =
        await requireFirebaseUser(req);

      const clubId = safeString(
        parseRequestValue(req, "clubId")
      );

      if (!clubId) {
        res.status(400).json({
          ok: false,
          error: "clubId is required.",
          code: "practice/club-required",
        });
        return;
      }

      const session = await startPracticeSessionService({
        db,
        authenticatedUser,
        clubId,
      });

      res.status(200).json({
        ok: true,
        session: {
          sessionId: session.sessionId,
          clubId: session.clubId,
          role: session.role,
          weekKey: session.weekKey,
          status: session.status,
          durationSeconds: session.durationSeconds,
          startedAt: session.startedAt.toDate().toISOString(),
          expiresAt: session.expiresAt.toDate().toISOString(),
          creditsRemaining: session.creditsRemaining,
          testerOverrideUsed: session.testerOverrideUsed === true,
        },
      });
    } catch (error) {
      const code = safeString(error?.code);

      const status =
        code === "practice/auth-required" ||
        code === "practice/auth-invalid"
          ? 401
          : code === "practice/not-authorized"
            ? 403
            : code === "practice/club-not-found"
              ? 404
              : code === "practice/no-credits"
                ? 409
                : 500;

      console.error(
        "startPracticeSession failed:",
        code || "unknown",
        error?.message || error
      );

      res.status(status).json({
        ok: false,
        code: code || "practice/start-failed",
        error:
          status === 500
            ? "Could not start Practice session."
            : safeString(error?.message) ||
              "Could not start Practice session.",
      });
    }
  }
);

// -----------------------------------------------------------------------------
// Native Club Chat notifications
// -----------------------------------------------------------------------------
//
// TEMPORARY TESTING:
// The sender is intentionally included so one physical device can verify
// delivery end-to-end. Set this to false before production release.
const INCLUDE_CHAT_SENDER_DURING_NATIVE_TESTING = true;

function buildClubChatNotificationBody(message) {
  const text = String(message.text || "").trim();

  if (text) {
    return text.length > 140
      ? `${text.slice(0, 137)}...`
      : text;
  }

  if (message.attachmentType === "highlight") {
    return "Shared a club highlight";
  }

  return "Sent a new club message";
}

function isInvalidMessagingTokenError(code) {
  return [
    "messaging/invalid-registration-token",
    "messaging/registration-token-not-registered",
  ].includes(String(code || ""));
}

exports.onClubChatMessageCreated = onDocumentCreated(
  {
    document:
      "clubs/{clubId}/chatMessages/{messageId}",
    region: REGION,
  },
  async (event) => {
    const snap = event.data;

    if (!snap) {
      console.log(
        "[ClubChatPush] Missing message snapshot."
      );
      return;
    }

    const message = snap.data() || {};
    const clubId = String(event.params.clubId || "");
    const messageId = String(event.params.messageId || "");
    const senderUid = String(message.senderUid || "");
    const senderName = await require("./notificationSender.cjs").displayName(db,{
      uid:senderUid,clubId,fallback:message.senderName||"Player",
    });
    const clubName = String(
      message.clubName || "Club Chat"
    );

    const senderPhotoUrl = await require("./notificationMedia.cjs").senderPortrait(db,clubId,senderUid);
    const notificationClub=(await db.doc(`clubs/${clubId}`).get()).data();
    const groupLogoUrl=await require("./notificationRuntime.cjs").groupImage(notificationClub);

    const devicesSnapshot = await db
      .collection("clubs")
      .doc(clubId)
      .collection("notificationDevices")
      .get();

    let tokenRecords = [];
    const seenTokens = new Set();

    devicesSnapshot.docs.forEach((deviceDoc) => {
      const device = deviceDoc.data() || {};
      const token = String(device.token || "").trim();

      if (!device.enabled || !token) return;
      if (seenTokens.has(token)) return;

      if (
        !INCLUDE_CHAT_SENDER_DURING_NATIVE_TESTING &&
        senderUid &&
        String(device.firebaseUid || "") === senderUid
      ) {
        return;
      }

      seenTokens.add(token);
      tokenRecords.push({
        uid: String(device.firebaseUid || ""),
        deviceId: String(device.deviceId || ""),
        token,
        ref: deviceDoc.ref,
      });
    });

    tokenRecords = await require("./chatNotificationPolicy.cjs").filterChatRecipients(db,tokenRecords,"club",clubId);

    if (!tokenRecords.length) {
      console.log(
        `[ClubChatPush] No recipients for club ${clubId}.`
      );
      return;
    }

    const invalidRefs = [];
    let successCount = 0;
    let failureCount = 0;

    for (
      let start = 0;
      start < tokenRecords.length;
      start += 500
    ) {
      const batch = tokenRecords.slice(start, start + 500);

      const response =
        await require("./notificationRuntime.cjs").sendMulticast(db,admin.messaging(),{
          tokens: batch.map((record) => record.token),
          notification: {
            title: `💬 ${senderName} • ${clubName}`,
            body: buildClubChatNotificationBody(message),
            ...(senderPhotoUrl?{imageUrl:senderPhotoUrl}:{}),
          },
          data: {
            type: "club_chat",
            route: "club-chat",
            clubId,
            messageId,
            senderUid,
            senderName,
            senderPhotoUrl,
            sourceName: clubName,
            groupLogoUrl,
          },
          android: {
            priority: "high",
            notification: {channelId: "field_invitations"},
          },
        },batch);

      successCount += response.successCount;
      failureCount += response.failureCount;

      response.responses.forEach((result, index) => {
        if (
          !result.success &&
          isInvalidMessagingTokenError(
            result.error?.code
          )
        ) {
          invalidRefs.push(batch[index].ref);
        }
      });
    }

    if (invalidRefs.length) {
      const cleanupBatch = db.batch();

      invalidRefs.forEach((ref) => {
        cleanupBatch.delete(ref);
      });

      await cleanupBatch.commit();
    }

    console.log("[ClubChatPush] Delivery complete.", {
      clubId,
      messageId,
      recipients: tokenRecords.length,
      successCount,
      failureCount,
      invalidTokensRemoved: invalidRefs.length,
      senderIncludedForTesting:
        INCLUDE_CHAT_SENDER_DURING_NATIVE_TESTING,
    });
  }
);

// -----------------------------------------------------------------------------
// Secure club invitations
// -----------------------------------------------------------------------------

const CLUB_INVITATION_LIFETIME_MS =
  7 * 24 * 60 * 60 * 1000;

function normalizeInvitationClubId(value) {
  return safeString(value)
    .toLowerCase()
    .replace(/\s+/g, "-")
    .replace(/[^a-z0-9_-]/g, "");
}

function normalizeInvitationEmail(value) {
  return safeString(value).toLowerCase();
}

function hashClubInvitationToken(token) {
  return crypto
    .createHash("sha256")
    .update(safeString(token), "utf8")
    .digest("hex");
}

function invitationRoleAllowsCreation(role) {
  return ["admin", "captain"].includes(
    safeString(role).toLowerCase()
  );
}

async function callerCanCreateClubInvitation({
  decodedUser,
  clubId,
}) {
  const uid = safeString(decodedUser?.uid);
  const email = normalizeInvitationEmail(
    decodedUser?.email
  );

  if (!uid && !email) return false;

  const clubRef = db.collection("clubs").doc(clubId);
  const clubSnap = await clubRef.get();

  if (!clubSnap.exists) return false;

  const club = clubSnap.data() || {};

  const privilegedUids = uniqueArray([
    club.createdByUid,
    club.ownerUid,
    ...(Array.isArray(club.adminUids)
      ? club.adminUids
      : []),
    ...(Array.isArray(club.captainUids)
      ? club.captainUids
      : []),
  ]);

  if (uid && privilegedUids.includes(uid)) {
    return true;
  }

  const privilegedEmails = uniqueArray([
    club.adminEmail,
    club.ownerEmail,
    club.captainEmail,
    club.createdByEmail,
    club.createdBy,
    club.captain?.email,
    ...(Array.isArray(club.adminEmails)
      ? club.adminEmails
      : []),
    ...(Array.isArray(club.captainEmails)
      ? club.captainEmails
      : []),
  ]).map(normalizeInvitationEmail);

  if (email && privilegedEmails.includes(email)) {
    return true;
  }

  const membersRef = clubRef.collection("members");
  const candidateDocs = new Map();

  if (uid) {
    for (const field of [
      "uid",
      "platformIdentityUid",
    ]) {
      const snapshot = await membersRef
        .where(field, "==", uid)
        .limit(5)
        .get();

      snapshot.docs.forEach((memberDoc) => {
        candidateDocs.set(memberDoc.id, memberDoc);
      });
    }
  }

  if (email) {
    const snapshot = await membersRef
      .where("email", "==", email)
      .limit(5)
      .get();

    snapshot.docs.forEach((memberDoc) => {
      candidateDocs.set(memberDoc.id, memberDoc);
    });
  }

  return Array.from(candidateDocs.values()).some(
    (memberDoc) => {
      const member = memberDoc.data() || {};
      const status = safeString(
        member.status || "active"
      ).toLowerCase();

      return (
        invitationRoleAllowsCreation(member.role) &&
        !["withdrawn", "rejected", "suspended"].includes(
          status
        )
      );
    }
  );
}

exports.createClubInvitation = onRequest(
  {
    region: REGION,
    invoker: "public",
  },
  async (req, res) => {
    if (handleOptions(req, res)) return;
    setCors(res);

    if (req.method !== "POST") {
      return res.status(405).json({
        ok: false,
        error: "Method not allowed. Use POST.",
      });
    }

    try {
      const decodedUser =
        await requireFirebaseUser(req);

      const clubId = normalizeInvitationClubId(
        req.body?.clubId
      );

      if (!clubId) {
        return res.status(400).json({
          ok: false,
          error: "A valid club ID is required.",
        });
      }

      const allowed =
        await callerCanCreateClubInvitation({
          decodedUser,
          clubId,
        });

      if (!allowed) {
        return res.status(403).json({
          ok: false,
          error:
            "Only this club's admin or captain may create invitations.",
        });
      }

      const clubRef = db.collection("clubs").doc(clubId);
      const clubSnap = await clubRef.get();

      if (!clubSnap.exists) {
        return res.status(404).json({
          ok: false,
          error: "Club not found.",
        });
      }

      const token = crypto
        .randomBytes(32)
        .toString("base64url");

      const tokenHash =
        hashClubInvitationToken(token);

      const nowMs = Date.now();
      const expiresAtMs =
        nowMs + CLUB_INVITATION_LIFETIME_MS;

      await clubRef
        .collection("invitations")
        .doc(tokenHash)
        .set({
          clubId,
          status: "active",
          tokenHash,
          createdByUid:
            safeString(decodedUser.uid),
          createdByEmail:
            normalizeInvitationEmail(
              decodedUser.email
            ),
          createdAt:
            FieldValue.serverTimestamp(),
          createdAtMs: nowMs,
          expiresAt:
            admin.firestore.Timestamp.fromMillis(
              expiresAtMs
            ),
          expiresAtMs,
          useCount: 0,
          lastUsedAt: null,
        });

      const invitationUrl =
        "https://five-asides-near-me.web.app/" +
        `?club=${encodeURIComponent(clubId)}` +
        `&invite=${encodeURIComponent(token)}`;

      return res.status(200).json({
        ok: true,
        clubId,
        invitationUrl,
        expiresAtMs,
      });
    } catch (error) {
      console.error(
        "[ClubInvitation] Creation failed:",
        error
      );

      const authFailure = String(
        error?.code || ""
      ).startsWith("practice/auth-");

      return res
        .status(authFailure ? 401 : 500)
        .json({
          ok: false,
          error:
            authFailure
              ? "Please sign in before creating an invitation."
              : "Could not create the club invitation.",
        });
    }
  }
);

exports.validateClubInvitation = onRequest(
  {
    region: REGION,
    invoker: "public",
  },
  async (req, res) => {
    if (handleOptions(req, res)) return;
    setCors(res);

    if (req.method !== "POST") {
      return res.status(405).json({
        ok: false,
        error: "Method not allowed. Use POST.",
      });
    }

    try {
      const clubId = normalizeInvitationClubId(
        req.body?.clubId
      );
      const token = safeString(req.body?.token);

      if (!clubId || !token) {
        return res.status(400).json({
          ok: false,
          valid: false,
          error: "Invitation details are incomplete.",
        });
      }

      const tokenHash =
        hashClubInvitationToken(token);

      const clubRef = db.collection("clubs").doc(clubId);

      const [clubSnap, invitationSnap] =
        await Promise.all([
          clubRef.get(),
          clubRef
            .collection("invitations")
            .doc(tokenHash)
            .get(),
        ]);

      if (!clubSnap.exists || !invitationSnap.exists) {
        return res.status(404).json({
          ok: false,
          valid: false,
          error: "This invitation is not valid.",
        });
      }

      const invitation =
        invitationSnap.data() || {};

      const expiresAtMs = Number(
        invitation.expiresAtMs ||
        invitation.expiresAt?.toMillis?.() ||
        0
      );

      const isActive =
        invitation.status === "active" &&
        expiresAtMs > Date.now();

      if (!isActive) {
        return res.status(410).json({
          ok: false,
          valid: false,
          error:
            "This invitation has expired or was cancelled.",
        });
      }

      const club = clubSnap.data() || {};

      return res.status(200).json({
        ok: true,
        valid: true,
        club: {
          id: clubId,
          name:
            safeString(
              club.name ||
              club.clubName ||
              club.displayName
            ) || "Football Club",
          shortName:
            safeString(
              club.shortName ||
              club.clubShortName
            ),
          logoUrl:
            safeString(
              club.logoUrl ||
              club.logo ||
              club.badgeUrl
            ),
          heroImage:
            safeString(
              club.heroImage ||
              club.teamPhoto ||
              club.image
            ),
          weeklyPlayTime:
            safeString(
              club.weeklyPlayTime ||
              club.playTime ||
              club.schedule?.weeklyPlayTime ||
              club.schedule?.playTime
            ),
        },
        expiresAtMs,
      });
    } catch (error) {
      console.error(
        "[ClubInvitation] Validation failed:",
        error
      );

      return res.status(500).json({
        ok: false,
        valid: false,
        error:
          "Could not validate this invitation right now.",
      });
    }
  }
);

// -----------------------------------------------------------------------------
// Native Match Day reminders
// -----------------------------------------------------------------------------

const MATCH_DAY_TIME_ZONE = "Africa/Johannesburg";

function getSouthAfricanDateKey(date = new Date()) {
  const parts = new globalThis.Intl.DateTimeFormat(
    "en-CA",
    {
      timeZone: MATCH_DAY_TIME_ZONE,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }
  ).formatToParts(date);

  const values = Object.fromEntries(
    parts.map((part) => [part.type, part.value])
  );

  return `${values.year}-${values.month}-${values.day}`;
}

function shiftDateKey(dateKey, days) {
  const match = String(dateKey || "").match(
    /^(\d{4})-(\d{2})-(\d{2})$/
  );

  if (!match) return "";

  const date = new Date(Date.UTC(
    Number(match[1]),
    Number(match[2]) - 1,
    Number(match[3]),
    12,
    0,
    0
  ));

  date.setUTCDate(date.getUTCDate() + Number(days || 0));

  return [
    date.getUTCFullYear(),
    String(date.getUTCMonth() + 1).padStart(2, "0"),
    String(date.getUTCDate()).padStart(2, "0"),
  ].join("-");
}

function formatMatchDayLabel(dateKey) {
  const match = String(dateKey || "").match(
    /^(\d{4})-(\d{2})-(\d{2})$/
  );

  if (!match) return "the upcoming Match Day";

  const date = new Date(Date.UTC(
    Number(match[1]),
    Number(match[2]) - 1,
    Number(match[3]),
    12,
    0,
    0
  ));

  return new globalThis.Intl.DateTimeFormat(
    "en-ZA",
    {
      timeZone: "UTC",
      weekday: "long",
      day: "numeric",
      month: "long",
    }
  ).format(date);
}

function collectSignupIdentityKeys(signup = {}) {
  return new Set([
    signup.beneficiaryPlayerId,
    signup.userId,
    signup.playerId,
    signup.firebaseUid,
    signup.email,
    signup.payerEmail,
    signup.beneficiaryName,
    signup.playerName,
    signup.fullName,
    signup.shortName,
    signup.beneficiaryShortName,
  ].map(normalizeNotificationIdentity).filter(Boolean));
}

function collectTeamPlayerKeys(player) {
  if (typeof player === "string") {
    return new Set([
      normalizeNotificationIdentity(player),
    ].filter(Boolean));
  }

  const value = player || {};

  return new Set([
    value.id,
    value.uid,
    value.userId,
    value.playerId,
    value.memberId,
    value.email,
    value.name,
    value.displayName,
    value.fullName,
    value.shortName,
  ].map(normalizeNotificationIdentity).filter(Boolean));
}

function setsIntersect(left = new Set(), right = new Set()) {
  for (const value of left) {
    if (right.has(value)) return true;
  }

  return false;
}

function getOfficialTeamsFromState(stateDocument = {}) {
  const state = stateDocument.state || {};
  const seasons = Array.isArray(state.seasons) ?
    state.seasons :
    [];

  const activeSeason =
    seasons.find(
      (season) =>
        String(season?.seasonId || "") ===
        String(state.activeSeasonId || "")
    ) ||
    seasons[0] ||
    {};

  const leagueTeams = Array.isArray(activeSeason.teams) ?
    activeSeason.teams :
    [];

  const friendlyTeams = Array.isArray(
    activeSeason.fiveVFiveTeams
  ) ?
    activeSeason.fiveVFiveTeams :
    [];

  const matchType = safeString(
    activeSeason.matchType ||
    activeSeason.gameFormat
  ).toLowerCase();

  if (matchType.includes("league")) {
    return leagueTeams;
  }

  return friendlyTeams.length ?
    friendlyTeams :
    leagueTeams;
}

function findSignupTeam(signup, teams = []) {
  const signupKeys = collectSignupIdentityKeys(signup);

  for (const team of teams) {
    const players = Array.isArray(team?.players) ?
      team.players :
      [];

    const matched = players.some((player) =>
      setsIntersect(
        signupKeys,
        collectTeamPlayerKeys(player)
      )
    );

    if (matched) {
      return {
        id: safeString(team.id),
        name: safeString(
          team.label ||
          team.name ||
          team.abbrev ||
          "Team"
        ),
        colour: safeString(
          team.teamColorName ||
          team.colorName ||
          team.teamColor ||
          "club colours"
        ),
      };
    }
  }

  return null;
}

async function claimMatchDayNotification({
  clubId,
  matchDayId,
  notificationType,
  recipientKey = "club",
}) {
  const safeKey = [
    "match_day",
    clubId,
    matchDayId,
    notificationType,
    recipientKey,
  ].map((part) =>
    safeString(part)
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, "_")
  ).join("__");

  const deliveryRef = db
    .collection("notificationDeliveries")
    .doc(safeKey);

  const claimed = await db.runTransaction(
    async (transaction) => {
      const snapshot = await transaction.get(deliveryRef);
      const data = snapshot.exists ?
        snapshot.data() || {} :
        {};

      const successCount = Number(data.successCount || 0);
      const startedAtMs =
        typeof data.startedAt?.toMillis === "function"
          ? data.startedAt.toMillis()
          : 0;
      const processingIsFresh =
        data.status === "processing" &&
        startedAtMs > 0 &&
        Date.now() - startedAtMs < 15 * 60 * 1000;

      if (data.status === "completed" && successCount > 0) {
        return {
          claimed: false,
          reason: "already_completed",
          previousSuccessCount: successCount,
        };
      }

      if (processingIsFresh) {
        return {
          claimed: false,
          reason: "already_processing",
          previousSuccessCount: successCount,
        };
      }

      transaction.set(
        deliveryRef,
        {
          type: notificationType,
          clubId,
          matchDayId,
          recipientKey,
          status: "processing",
          startedAt: FieldValue.serverTimestamp(),
          updatedAt: FieldValue.serverTimestamp(),
        },
        {merge: true}
      );

      return {
        claimed: true,
        reason:
          data.status === "processing"
            ? "stale_processing_reclaimed"
            : data.status === "completed"
              ? "failed_completion_retried"
              : data.status === "failed"
                ? "failed_delivery_retried"
                : "new_claim",
        previousSuccessCount: successCount,
      };
    }
  );

  return {
    ...claimed,
    deliveryRef,
  };
}

async function completeMatchDayDelivery(
  delivery,
  result,
  recipients
) {
  await delivery.deliveryRef.set(
    {
      status:
        result.successCount > 0
          ? "completed"
          : "failed",
      recipients,
      successCount: result.successCount,
      failureCount: result.failureCount,
      invalidTokensRemoved:
        result.invalidTokensRemoved,
      completedAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    },
    {merge: true}
  );
}

function collectAdminTokenRecords({
  club,
  deviceDocuments,
}) {
  const adminKeys = buildClubAdminIdentityKeys(club);
  const records = [];
  const seen = new Set();

  deviceDocuments.forEach((snapshot) => {
    const device = snapshot.data() || {};
    const token = safeString(device.token);
    const role = normalizeNotificationIdentity(device.role);

    const isAdmin =
      role === "admin" ||
      deviceMatchesIdentityKeys(device, adminKeys);

    if (
      !device.enabled ||
      !token ||
      !isAdmin ||
      seen.has(token)
    ) {
      return;
    }

    seen.add(token);
    records.push({
      token,
      ref: snapshot.ref,
    });
  });

  return records;
}

function collectPlayerTokenRecords({
  signup,
  deviceDocuments,
}) {
  const keys = collectSignupIdentityKeys(signup);
  const records = [];
  const seen = new Set();

  deviceDocuments.forEach((snapshot) => {
    const device = snapshot.data() || {};
    const token = safeString(device.token);

    if (
      !device.enabled ||
      !token ||
      seen.has(token) ||
      !deviceMatchesIdentityKeys(device, keys)
    ) {
      return;
    }

    seen.add(token);
    records.push({
      token,
      ref: snapshot.ref,
    });
  });

  return records;
}

async function sendAdminMatchDayReminder({
  clubId,
  clubName,
  matchDayId,
  notificationType,
  title,
  body,
  tokenRecords,
}) {
  if (!tokenRecords.length) {
    console.log("[MatchDayReminder] Admin reminder skipped.", {
      clubId,
      matchDayId,
      notificationType,
      reason: "no_admin_devices",
    });
    return;
  }

  const delivery = await claimMatchDayNotification({
    clubId,
    matchDayId,
    notificationType,
    recipientKey: "admins",
  });

  if (!delivery.claimed) {
    console.log("[MatchDayReminder] Admin reminder skipped.", {
      clubId,
      matchDayId,
      notificationType,
      reason: delivery.reason,
      previousSuccessCount:
        delivery.previousSuccessCount || 0,
    });
    return;
  }

  try {
    const result = await sendPaymentNotificationBatch({
      tokenRecords,
      title,
      body,
      data: {
        type: notificationType,
        route: "landing",
        clubId,
        clubName,
        matchDayId,
      },
    });

    await completeMatchDayDelivery(
      delivery,
      result,
      tokenRecords.length
    );

    console.log("[MatchDayReminder] Admin delivery completed.", {
      clubId,
      matchDayId,
      notificationType,
      claimReason: delivery.reason,
      recipients: tokenRecords.length,
      successCount: result.successCount,
      failureCount: result.failureCount,
      invalidTokensRemoved:
        result.invalidTokensRemoved,
    });
  } catch (error) {
    await delivery.deliveryRef.set(
      {
        status: "failed",
        error: safeString(error?.message || error),
        failedAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      },
      {merge: true}
    );

    console.error("[MatchDayReminder] Admin delivery failed.", {
      clubId,
      matchDayId,
      notificationType,
      error: safeString(error?.message || error),
    });

    throw error;
  }
}

async function processClubMatchDayReminders({
  clubId,
  matchDayId,
  signups,
  reminderDays,
}) {
  const clubRef = db.collection("clubs").doc(clubId);

  const [
    clubSnapshot,
    stateSnapshot,
    devicesSnapshot,
    operationSnapshot,
  ] = await Promise.all([
    clubRef.get(),
    clubRef.collection("state").doc("main").get(),
    clubRef.collection("notificationDevices").get(),
    clubRef
      .collection("matchDayOperations")
      .doc(matchDayId)
      .get(),
  ]);

  const operation = operationSnapshot.exists ?
    operationSnapshot.data() || {} :
    {};

  if (
    safeString(operation.status).toLowerCase() ===
    "cancelled"
  ) {
    console.log(
      "[MatchDayReminder] Cancelled Match Day skipped.",
      {
        clubId,
        matchDayId,
      }
    );
    return;
  }

  const club = clubSnapshot.exists ?
    clubSnapshot.data() || {} :
    {};
  const clubName = safeString(
    club.name ||
    club.clubName ||
    clubId
  );
  const teams = stateSnapshot.exists ?
    getOfficialTeamsFromState(
      stateSnapshot.data() || {}
    ) :
    [];
  const devices = devicesSnapshot.docs;
  const adminTokens = collectAdminTokenRecords({
    club,
    deviceDocuments: devices,
  });

  const uniqueSignups = [];
  const seenPlayers = new Set();

  signups.forEach((signup) => {
    const keys = collectSignupIdentityKeys(signup);
    const identityKey = [...keys][0];

    if (!identityKey || seenPlayers.has(identityKey)) return;

    seenPlayers.add(identityKey);
    uniqueSignups.push(signup);
  });

  const assignments = uniqueSignups.map((signup) => ({
    signup,
    team: findSignupTeam(signup, teams),
  }));
  const unassigned = assignments.filter(
    (entry) => !entry.team
  );

  const matchLabel = formatMatchDayLabel(matchDayId);

  console.log("[MatchDayReminder] Candidate inspected.", {
    clubId,
    matchDayId,
    reminderDays,
    registeredPlayers: uniqueSignups.length,
    assignedPlayers:
      assignments.length - unassigned.length,
    unassignedPlayers: unassigned.length,
    adminDevices: adminTokens.length,
    totalDevices: devices.length,
  });

  if (reminderDays === 3 && unassigned.length) {
    await sendAdminMatchDayReminder({
      clubId,
      clubName,
      matchDayId,
      notificationType: "match_day_squads_required",
      title: `🧩 ${clubName} squads required`,
      body:
        `${unassigned.length} registered player` +
        `${unassigned.length === 1 ? "" : "s"} still need ` +
        `a team for ${matchLabel}.`,
      tokenRecords: adminTokens,
    });

    return;
  }

  if (reminderDays !== 1) return;

  if (unassigned.length) {
    await sendAdminMatchDayReminder({
      clubId,
      clubName,
      matchDayId,
      notificationType: "match_day_squads_urgent",
      title: `🧩 ${clubName} squads incomplete`,
      body:
        `${unassigned.length} player` +
        `${unassigned.length === 1 ? "" : "s"} still need ` +
        `a team before ${matchLabel}.`,
      tokenRecords: adminTokens,
    });
  }

  for (const assignment of assignments) {
    if (!assignment.team) continue;

    const signup = assignment.signup;
    const team = assignment.team;
    const recipientKey = safeString(
      signup.beneficiaryPlayerId ||
      signup.userId ||
      signup.playerId ||
      signup.email ||
      signup.playerName ||
      signup.fullName
    );

    if (!recipientKey) continue;

    const tokenRecords = collectPlayerTokenRecords({
      signup,
      deviceDocuments: devices,
    });

    if (!tokenRecords.length) continue;

    const delivery = await claimMatchDayNotification({
      clubId,
      matchDayId,
      notificationType: "match_day_player_reminder",
      recipientKey,
    });

    if (!delivery.claimed) continue;

    const result = await sendPaymentNotificationBatch({
      tokenRecords,
      title: `⚽ ${clubName} Match Day`,
      body:
        `${matchLabel}: You are in ${team.name}. ` +
        `Wear ${team.colour}.`,
      data: {
        type: "match_day_player_reminder",
        route: "landing",
        clubId,
        clubName,
        matchDayId,
        teamId: team.id,
        teamName: team.name,
        teamColour: team.colour,
      },
    });

    await completeMatchDayDelivery(
      delivery,
      result,
      tokenRecords.length
    );
  }
}

exports.scheduleNativeMatchDayReminders = onSchedule(
  {
    schedule: "every 60 minutes",
    timeZone: MATCH_DAY_TIME_ZONE,
    region: REGION,
  },
  async () => {
    const todayKey = getSouthAfricanDateKey();
    const targets = new Map();

    [
      {days: 3, dateKey: shiftDateKey(todayKey, 3)},
      {days: 1, dateKey: shiftDateKey(todayKey, 1)},
    ].forEach((target) => {
      targets.set(target.dateKey, target.days);
    });

    const snapshot = await db
      .collectionGroup("pendingSignups")
      .get();
    const grouped = new Map();

    snapshot.docs.forEach((document) => {
      const signup = document.data() || {};
      const pathParts = document.ref.path.split("/");

      /*
       * Official signups have exactly:
       * clubs/{clubId}/pendingSignups/{signupId}
       *
       * Practice signups are deeper sandbox paths and are excluded.
       */
      if (
        pathParts.length !== 4 ||
        pathParts[0] !== "clubs" ||
        pathParts[2] !== "pendingSignups"
      ) {
        return;
      }

      const clubId = safeString(pathParts[1]);
      const selectedWeeks = Array.isArray(
        signup.selectedWeeks
      ) ?
        signup.selectedWeeks.map(safeString) :
        [];

      if (!clubId) return;

      selectedWeeks.forEach((matchDayId) => {
        if (!targets.has(matchDayId)) return;

        const key = `${clubId}__${matchDayId}`;

        if (!grouped.has(key)) {
          grouped.set(key, {
            clubId,
            matchDayId,
            reminderDays: targets.get(matchDayId),
            signups: [],
          });
        }

        grouped.get(key).signups.push(signup);
      });
    });

    for (const candidate of grouped.values()) {
      try {
        await processClubMatchDayReminders(candidate);
      } catch (error) {
        console.error(
          "[MatchDayReminder] Candidate failed.",
          {
            clubId: candidate.clubId,
            matchDayId: candidate.matchDayId,
            error: safeString(error?.message || error),
          }
        );
      }
    }

    console.log("[MatchDayReminder] Run completed.", {
      todayKey,
      candidateCount: grouped.size,
    });
  }
);

// -----------------------------------------------------------------------------
// Whole-Match-Day cancellation notifications
// -----------------------------------------------------------------------------


// -----------------------------------------------------------------------------
// Native Match Ticket availability notifications
// -----------------------------------------------------------------------------



async function sendClubAdminEventNotification({
  clubId,
  eventId,
  notificationType,
  title,
  body,
  data = {},
}) {
  const delivery = await claimMatchDayNotification({
    clubId,
    matchDayId: eventId,
    notificationType,
    recipientKey: "admins",
  });

  if (!delivery.claimed) return;

  try {
    const clubRef = db.collection("clubs").doc(clubId);
    const [clubSnapshot, devicesSnapshot] =
      await Promise.all([
        clubRef.get(),
        clubRef.collection("notificationDevices").get(),
      ]);

    const club = clubSnapshot.exists
      ? clubSnapshot.data() || {}
      : {};

    const tokenRecords = collectAdminTokenRecords({
      club,
      deviceDocuments: devicesSnapshot.docs,
    });

    if (!tokenRecords.length) {
      await delivery.deliveryRef.set(
        {
          status: "completed",
          recipients: 0,
          successCount: 0,
          failureCount: 0,
          completedAt: FieldValue.serverTimestamp(),
          updatedAt: FieldValue.serverTimestamp(),
        },
        {merge: true}
      );

      console.log("[AdminEventPush] No admin devices.", {
        clubId,
        eventId,
        notificationType,
      });
      return;
    }

    const result = await sendPaymentNotificationBatch({
      tokenRecords,
      title,
      body,
      data: {
        type: notificationType,
        route: "admin-entry",
        clubId,
        eventId,
        ...data,
      },
    });

    await completeMatchDayDelivery(
      delivery,
      result,
      tokenRecords.length
    );

    console.log("[AdminEventPush] Delivery completed.", {
      clubId,
      eventId,
      notificationType,
      recipients: tokenRecords.length,
      successCount: result.successCount,
      failureCount: result.failureCount,
    });
  } catch (error) {
    await delivery.deliveryRef.set(
      {
        status: "failed",
        error: safeString(error?.message || error),
        failedAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      },
      {merge: true}
    );

    console.error("[AdminEventPush] Delivery failed.", {
      clubId,
      eventId,
      notificationType,
      error: safeString(error?.message || error),
    });

    throw error;
  }
}

exports.onClubMemberPending = onDocumentWritten(
  {
    document: "clubs/{clubId}/members/{memberId}",
    region: REGION,
  },
  async (event) => {
    const before = event.data?.before?.data() || {};
    const member = event.data?.after?.data() || {};

    const wasPending =
      safeString(before.status).toLowerCase() === "pending";
    const isPending =
      safeString(member.status).toLowerCase() === "pending";

    if (wasPending || !isPending) return;

    const clubId = safeString(event.params.clubId);
    const memberId = safeString(event.params.memberId);
    const playerName = safeString(
      member.fullName ||
      member.displayName ||
      member.name ||
      member.shortName ||
      "A new player"
    );

    await sendClubAdminEventNotification({
      clubId,
      eventId: memberId,
      notificationType: "club_member_pending",
      title: "👤 New club membership request",
      body: `${playerName} is waiting for your approval.`,
      data: {
        memberId,
        playerName,
      },
    });
  }
);

exports.onIncomingClubChallengeCreated = onDocumentCreated(
  {
    document:
      "clubs/{clubId}/incomingChallenges/{challengeId}",
    region: REGION,
  },
  async (event) => {
    const challenge = event.data?.data() || {};
    const clubId = safeString(event.params.clubId);
    const challengeId = safeString(
      event.params.challengeId
    );
    const challengerClubName = safeString(
      challenge.challengerClubName ||
      challenge.homeClubName ||
      "Another club"
    );
    const proposedDate = safeString(
      challenge.proposedDateLabel ||
      challenge.matchDateLabel ||
      challenge.dateLabel
    );

    await sendClubAdminEventNotification({
      clubId,
      eventId: challengeId,
      notificationType: "incoming_club_challenge",
      title: "⚔️ New club challenge",
      body:
        `${challengerClubName} challenged your club` +
        `${proposedDate ? ` · ${proposedDate}` : ""}.`,
      data: {
        challengeId,
        challengerClubId: safeString(
          challenge.challengerClubId
        ),
        challengerClubName,
      },
    });
  }
);

exports.onClubPollCreated = onDocumentCreated(
  {
    document: "newsPolls/{pollId}",
    region: REGION,
  },
  async (event) => {
    const poll = event.data?.data() || {};
    const pollId = safeString(event.params.pollId);
    const clubId = safeString(poll.clubId);
    const question = safeString(poll.question);

    if (!clubId || !question || poll.archived === true) {
      console.log("[ClubPollPush] New poll skipped.", {
        pollId,
        clubId,
        hasQuestion: Boolean(question),
        archived: poll.archived === true,
      });
      return;
    }

    const delivery = await claimMatchDayNotification({
      clubId,
      matchDayId: pollId,
      notificationType: "club_poll_created",
      recipientKey: "club_devices",
    });

    if (!delivery.claimed) {
      console.log("[ClubPollPush] Duplicate skipped.", {
        clubId,
        pollId,
      });
      return;
    }

    try {
      const clubRef = db.collection("clubs").doc(clubId);
      const [clubSnapshot, devicesSnapshot] =
        await Promise.all([
          clubRef.get(),
          clubRef.collection("notificationDevices").get(),
        ]);

      const club = clubSnapshot.exists
        ? clubSnapshot.data() || {}
        : {};

      const clubName = safeString(
        club.name ||
        club.clubName ||
        poll.clubName ||
        clubId
      );

      const tokenRecords = [];
      const seen = new Set();

      devicesSnapshot.docs.forEach((deviceSnapshot) => {
        const device = deviceSnapshot.data() || {};
        const token = safeString(device.token);

        if (!device.enabled || !token || seen.has(token)) {
          return;
        }

        seen.add(token);
        tokenRecords.push({
          token,
          ref: deviceSnapshot.ref,
        });
      });

      if (!tokenRecords.length) {
        await delivery.deliveryRef.set(
          {
            status: "completed",
            recipients: 0,
            successCount: 0,
            failureCount: 0,
            completedAt: FieldValue.serverTimestamp(),
            updatedAt: FieldValue.serverTimestamp(),
          },
          {merge: true}
        );

        console.log("[ClubPollPush] No registered devices.", {
          clubId,
          pollId,
        });
        return;
      }

      const result = await sendPaymentNotificationBatch({
        tokenRecords,
        title:
          `${safeString(poll.icon || "🗳️")} ` +
          `${clubName} posted a new poll`,
        body:
          question.length > 140
            ? `${question.slice(0, 137).trimEnd()}...`
            : question,
        data: {
          type: "club_poll",
          route: "club-poll",
          clubId,
          clubName,
          pollId,
        },
      });

      await completeMatchDayDelivery(
        delivery,
        result,
        tokenRecords.length
      );

      console.log("[ClubPollPush] Delivery completed.", {
        clubId,
        pollId,
        recipients: tokenRecords.length,
        successCount: result.successCount,
        failureCount: result.failureCount,
      });
    } catch (error) {
      await delivery.deliveryRef.set(
        {
          status: "failed",
          error: safeString(error?.message || error),
          failedAt: FieldValue.serverTimestamp(),
          updatedAt: FieldValue.serverTimestamp(),
        },
        {merge: true}
      );

      console.error("[ClubPollPush] Delivery failed.", {
        clubId,
        pollId,
        error: safeString(error?.message || error),
      });

      throw error;
    }
  }
);

exports.onMatchTicketAvailable = onDocumentWritten(
  {
    document:
      "clubs/{clubId}/matchCredits/{creditId}",
    region: REGION,
  },
  async (event) => {
    const before = event.data?.before?.data() || {};
    const credit = event.data?.after?.data() || {};

    const beforeStatus = safeString(
      before.status
    ).toLowerCase();
    const afterStatus = safeString(
      credit.status
    ).toLowerCase();

    if (
      afterStatus !== "available" ||
      beforeStatus === "available"
    ) {
      return;
    }

    const clubId = safeString(event.params.clubId);
    const creditId = safeString(event.params.creditId);
    const sourceType = safeString(credit.sourceType);
    const playerId = safeString(credit.playerId);
    const playerName = safeString(
      credit.playerName || "Player"
    );
    const matchDayId = safeString(
      credit.sourceWeekId
    );

    const allowedSources = new Set([
      "player_early_cancellation",
      "match_cancelled",
      "admin_exception",
    ]);

    if (!allowedSources.has(sourceType)) {
      console.log("[MatchTicketPush] Source skipped.", {
        clubId,
        creditId,
        sourceType,
      });
      return;
    }

    const deliveryKey = [
      "match_ticket_available",
      clubId,
      creditId,
      safeString(event.id),
    ].map((part) =>
      part
        .toLowerCase()
        .replace(/[^a-z0-9_-]+/g, "_")
    ).join("__");

    const deliveryRef = db
      .collection("notificationDeliveries")
      .doc(deliveryKey);

    const claimed = await db.runTransaction(
      async (transaction) => {
        const snapshot = await transaction.get(deliveryRef);

        if (snapshot.exists) return false;

        transaction.set(deliveryRef, {
          type: "match_ticket_available",
          clubId,
          creditId,
          matchDayId,
          playerId,
          sourceType,
          status: "processing",
          startedAt: FieldValue.serverTimestamp(),
          updatedAt: FieldValue.serverTimestamp(),
        });

        return true;
      }
    );

    if (!claimed) return;

    try {
      const clubRef = db.collection("clubs").doc(clubId);

      const [
        clubSnapshot,
        devicesSnapshot,
      ] = await Promise.all([
        clubRef.get(),
        clubRef.collection("notificationDevices").get(),
      ]);

      const club = clubSnapshot.exists ?
        clubSnapshot.data() || {} :
        {};

      const clubName = safeString(
        credit.clubName ||
        club.name ||
        club.clubName ||
        clubId
      );

      const recipientKeys = [
        playerId,
        credit.firebaseUid,
        credit.authUid,
        credit.uid,
        credit.playerEmail,
        credit.email,
        playerName,
      ].map(normalizeNotificationIdentity)
        .filter(Boolean);

      const tokenRecords = [];
      const seenTokens = new Set();

      devicesSnapshot.docs.forEach((snapshot) => {
        const device = snapshot.data() || {};
        const token = safeString(device.token);

        if (!device.enabled || !token) return;

        if (
          !deviceMatchesIdentityKeys(
            device,
            recipientKeys
          )
        ) {
          return;
        }

        if (seenTokens.has(token)) return;

        seenTokens.add(token);
        tokenRecords.push({
          token,
          ref: snapshot.ref,
        });
      });

      if (!tokenRecords.length) {
        await deliveryRef.set(
          {
            status: "completed",
            recipients: 0,
            successCount: 0,
            failureCount: 0,
            reason: "no_registered_player_device",
            completedAt: FieldValue.serverTimestamp(),
            updatedAt: FieldValue.serverTimestamp(),
          },
          {merge: true}
        );

        console.log(
          "[MatchTicketPush] No registered player device.",
          {
            clubId,
            creditId,
            playerId,
          }
        );
        return;
      }

      const body =
        sourceType === "match_cancelled"
          ? "A Match Ticket was added after the Match Day cancellation."
          : beforeStatus === "redeemed"
            ? "Your cancelled booking returned a Match Ticket to your wallet."
            : "Your cancellation was eligible. 1 Match Ticket was added to your wallet.";

      const result = await sendPaymentNotificationBatch({
        tokenRecords,
        title: `🎟️ ${clubName} Match Ticket issued`,
        body,
        data: {
          type: "match_ticket_available",
          route: "landing",
          clubId,
          clubName,
          creditId,
          matchDayId,
          sourceType,
        },
      });

      await deliveryRef.set(
        {
          status:
            result.successCount > 0
              ? "completed"
              : "failed",
          recipients: tokenRecords.length,
          successCount: result.successCount,
          failureCount: result.failureCount,
          invalidTokensRemoved:
            result.invalidTokensRemoved,
          completedAt: FieldValue.serverTimestamp(),
          updatedAt: FieldValue.serverTimestamp(),
        },
        {merge: true}
      );

      console.log("[MatchTicketPush] Delivery completed.", {
        clubId,
        creditId,
        playerId,
        sourceType,
        recipients: tokenRecords.length,
        successCount: result.successCount,
        failureCount: result.failureCount,
      });
    } catch (error) {
      await deliveryRef.set(
        {
          status: "failed",
          error: safeString(error?.message || error),
          failedAt: FieldValue.serverTimestamp(),
          updatedAt: FieldValue.serverTimestamp(),
        },
        {merge: true}
      );

      console.error("[MatchTicketPush] Delivery failed.", {
        clubId,
        creditId,
        playerId,
        error: safeString(error?.message || error),
      });

      throw error;
    }
  }
);

exports.onMatchDayCancelled = onDocumentWritten(
  {
    document:
      "clubs/{clubId}/matchDayOperations/{matchDayId}",
    region: REGION,
  },
  async (event) => {
    const before = event.data?.before?.data() || {};
    const cancellation = event.data?.after?.data() || {};

    const wasCancelled =
      safeString(before.status).toLowerCase() ===
      "cancelled";
    const isCancelled =
      safeString(cancellation.status).toLowerCase() ===
      "cancelled";

    if (wasCancelled || !isCancelled) return;

    const clubId = safeString(event.params.clubId);
    const matchDayId = safeString(event.params.matchDayId);
    const clubRef = db.collection("clubs").doc(clubId);

    const delivery = await claimMatchDayNotification({
      clubId,
      matchDayId,
      notificationType: "match_day_cancelled",
      recipientKey: "registered_players",
    });

    if (!delivery.claimed) return;

    try {
      const [
        clubSnapshot,
        devicesSnapshot,
        signupsSnapshot,
      ] = await Promise.all([
        clubRef.get(),
        clubRef.collection("notificationDevices").get(),
        clubRef.collection("pendingSignups").get(),
      ]);

      const club = clubSnapshot.exists ?
        clubSnapshot.data() || {} :
        {};
      const clubName = safeString(
        cancellation.clubName ||
        club.name ||
        club.clubName ||
        clubId
      );
      const reason = safeString(
        cancellation.reasonLabel ||
        "bad weather"
      );
      const matchLabel = safeString(
        cancellation.matchDayLabel ||
        formatMatchDayLabel(matchDayId)
      );

      const recordedRecipients = Array.isArray(
        cancellation.affectedRecipients
      ) ?
        cancellation.affectedRecipients :
        [];

      const remainingSignups = signupsSnapshot.docs
        .map((snapshot) => snapshot.data() || {})
        .filter((signup) => {
          const selectedWeeks = Array.isArray(
            signup.selectedWeeks
          ) ?
            signup.selectedWeeks.map(safeString) :
            [];

          return selectedWeeks.includes(matchDayId);
        });

      const affectedSignups = [
        ...recordedRecipients,
        ...remainingSignups,
      ];

      const tokenRecords = [];
      const seenTokens = new Set();

      affectedSignups.forEach((signup) => {
        const records = collectPlayerTokenRecords({
          signup,
          deviceDocuments: devicesSnapshot.docs,
        });

        records.forEach((record) => {
          if (seenTokens.has(record.token)) return;

          seenTokens.add(record.token);
          tokenRecords.push(record);
        });
      });

      if (!tokenRecords.length) {
        await delivery.deliveryRef.set(
          {
            status: "completed",
            recipients: 0,
            successCount: 0,
            failureCount: 0,
            completedAt: FieldValue.serverTimestamp(),
            updatedAt: FieldValue.serverTimestamp(),
          },
          {merge: true}
        );

        console.log(
          "[MatchDayCancellation] No registered devices.",
          {
            clubId,
            matchDayId,
          }
        );
        return;
      }

      const result = await sendPaymentNotificationBatch({
        tokenRecords,
        title:
          `${
            safeString(cancellation.reasonCode) ===
            "bad_weather"
              ? "🌧️"
              : [
                  "insufficient_players",
                  "low_signups",
                ].includes(
                  safeString(cancellation.reasonCode)
                )
              ? "👥"
              : "🚫"
          } ${clubName} Match Day cancelled`,
        body:
          `${matchLabel} is cancelled due to ${reason}. ` +
          "Match Tickets issued where eligible.",
        data: {
          type: "match_day_cancelled",
          route: "landing",
          clubId,
          clubName,
          matchDayId,
          reason,
        },
      });

      await completeMatchDayDelivery(
        delivery,
        result,
        tokenRecords.length
      );

      console.log(
        "[MatchDayCancellation] Delivery completed.",
        {
          clubId,
          matchDayId,
          recipients: tokenRecords.length,
          successCount: result.successCount,
          failureCount: result.failureCount,
        }
      );
    } catch (error) {
      await delivery.deliveryRef.set(
        {
          status: "failed",
          error: safeString(error?.message || error),
          failedAt: FieldValue.serverTimestamp(),
          updatedAt: FieldValue.serverTimestamp(),
        },
        {merge: true}
      );

      console.error(
        "[MatchDayCancellation] Delivery failed.",
        error
      );
      throw error;
    }
  }
);

// Field season notifications reuse delivery transport without modifying Club handlers.
Object.assign(exports, require("./fieldSeasonInvitationHandlers").buildHandlers({
  db,
  region: REGION,
  sendBatch: sendPaymentNotificationBatch,
}));

exports.approveFieldMatchStart =
  require("./fieldMatchStartApproval").approveFieldMatchStart;
exports.getFieldFixtureRoster =
  require("./fieldMatchStartApproval").getFieldFixtureRoster;

Object.assign(exports, require("./fieldMatchDayHandlers").buildHandlers({
  db, region: REGION, sendBatch: sendPaymentNotificationBatch,
}));

exports.deleteFieldTestSeason =
  require("./fieldTestSeasonDeletion").deleteFieldTestSeason;
exports.fieldTestSeasonDeletionCreated =
  require("./fieldTestSeasonDeletion").fieldTestSeasonDeletionCreated;

exports.submitFieldDecision =
  require("./fieldDecisionService").submitFieldDecision;
exports.reviewFieldDecision =
  require("./fieldDecisionService").reviewFieldDecision;

Object.assign(exports, require("./fieldDecisionNotifications").buildHandlers({
  db, region: REGION, sendBatch: sendPaymentNotificationBatch,
}));

exports.createFieldSeasonSquad =
  require("./fieldSeasonSquadService").createFieldSeasonSquad;
exports.respondFieldSeasonSquad =
  require("./fieldSeasonSquadService").respondFieldSeasonSquad;
exports.confirmFieldSeasonSquadPayment =
  require("./fieldSeasonSquadService").confirmFieldSeasonSquadPayment;
exports.getFieldSeasonSquad =
  require("./fieldSeasonSquadService").getFieldSeasonSquad;

Object.assign(exports, require("./fieldSeasonSquadNotifications").buildHandlers({
  db, region: REGION, sendBatch: sendPaymentNotificationBatch,
}));

exports.setFieldSeasonMatchDayAvailability =
  require("./fieldSeasonSquadService").setFieldSeasonMatchDayAvailability;

exports.inviteFieldMatchDayReplacement =
  require("./fieldSeasonSquadService").inviteFieldMatchDayReplacement;

exports.respondFieldMatchDayReplacement =
  require("./fieldSeasonSquadService").respondFieldMatchDayReplacement;

exports.cancelFieldMatchDayReplacement =
  require("./fieldSeasonSquadService").cancelFieldMatchDayReplacement;


// Confirmed six-player Field matchday squads
exports.getClubFieldMatchDaySquad = require("./fieldSeasonSquadService")
  .squadEndpoint(require("./fieldMatchDaySquad").getClubDay);
exports.submitClubFieldMatchDaySquad = require("./fieldSeasonSquadService")
  .squadEndpoint(require("./fieldMatchDaySquad").submit);
exports.getFieldMatchDaySquads = require("./fieldSeasonSquadService")
  .squadEndpoint(require("./fieldMatchDaySquad").getFieldDay);
Object.assign(exports, require("./fieldSquadReadyNotifications").buildHandlers({
  db, region: REGION, sendBatch: sendPaymentNotificationBatch,
}));

// Private Field lost-property service.
exports.fieldLostFound = require("./fieldSeasonSquadService")
  .squadEndpoint(require("./fieldLostFoundService").operate);

// Authenticated Field banking setup and manager approval.
exports.fieldTeamPayments = require("./fieldSeasonSquadService")
  .squadEndpoint(require("./fieldTeamPaymentService").operate);

exports.fieldBankingActivationSubmitted = onDocumentWritten({
  document: "leagueVenues/{venueId}/bankingRequests/{requestId}",
  region: REGION,
  retry: true,
}, event => {
  const after = event.data?.after.data();
  const before = event.data?.before.data();
  if (!after || after.status !== "pending" || (
    before?.status === "pending" &&
    before.submittedAtMs === after.submittedAtMs
  )) return null;
  return require("./fieldTeamPaymentNotifications").notifyManager({
    db, sendBatch: sendPaymentNotificationBatch,
    venueId: event.params.venueId,
    requestId: event.params.requestId,
  });
});

// Save a captain's own confirmed Field match-day formation.
exports.saveFieldMatchDayFormation = require("./fieldSeasonSquadService")
  .squadEndpoint(require("./fieldMatchDayFormation").save);

// Field Practice: authorized session and isolated squad snapshot.
exports.startFieldPracticeSession = onRequest(
  {region: REGION},
  async (req, res) => {
    setCors(res);
    if (handleOptions(req, res)) return;
    if (req.method !== "POST") {
      return res.status(405).json({error: "POST is required."});
    }
    const bearer = String(req.headers.authorization || "")
      .match(/^Bearer (.+)$/);
    if (!bearer) return res.status(401).json({error: "Sign in first."});
    let user;
    try {
      user = await admin.auth().verifyIdToken(bearer[1], true);
    } catch {
      return res.status(401).json({error: "Sign in again."});
    }
    try {
      const session = await require("./fieldPracticeSessionService").start({
        db, user, venueId: req.body?.venueId,
      });
      return res.status(200).json({ok: true, session});
    } catch (error) {
      console.error("[Field Practice start]", error);
      return res.status(400).json({
        ok: false, error: error.message || "Practice could not start.",
      });
    }
  }
);

exports.cleanupFieldPracticeSessions =
  require("firebase-functions/v2/scheduler").onSchedule(
    {schedule: "every 10 minutes", region: REGION, timeoutSeconds: 540},
    async () => {
      const result = await require("./fieldPracticeCleanup").cleanExpired({db});
      console.info("[Field Practice cleanup]", result);
    }
  );

exports.announceFieldPracticeSeason = require("./fieldPracticeAnnouncementHttp.cjs").announceFieldPracticeSeason;

// Field logo stock and atomic registration.
const {installFieldLogoStudio} = require("./fieldLogoStudio.cjs");
installFieldLogoStudio(exports, {
  admin,
  db,
  onRequest,
  region: REGION,
});

// Confirm both Google accounts; preserve the Firebase UID and football records.
exports.changePlayerGoogleAccount = onRequest({region: REGION, cors: true, timeoutSeconds: 60}, async (req, res) => {
  if (req.method !== "POST") {res.status(405).json({error:"Use POST."});return;}
  try {
    const bearer=String(req.headers.authorization || "").match(/^Bearer (.+)$/);
    if (!bearer) {res.status(401).json({error:"Sign in again."});return;}
    const firebase=await admin.auth().verifyIdToken(bearer[1],true);
    const {OAuth2Client}=require("google-auth-library");
    const verifier=new OAuth2Client();
    const verifyGoogle=async idToken => {
      if (typeof idToken !== "string" || idToken.length>20000) throw new Error("Invalid Google confirmation.");
      const ticket=await verifier.verifyIdToken({idToken});
      return ticket.getPayload();
    };
    const result=await require("./playerGoogleAccountService.js").changePlayerGoogleAccount({admin,db,firebase,body:req.body || {},verifyGoogle});
    res.json(result);
  } catch(error) {
    console.error("[Player Google account change]",error.code || error.message);
    res.status(error.status || (error.code?.startsWith("auth/") ? 403 : 400)).json({error:error.message || "Your account change could not be completed."});
  }
});

// Retry only server-recorded, already-confirmed account changes after an interrupted sync.
exports.syncPlayerProfileAccountChanges = onSchedule({region: REGION, schedule: "every 15 minutes", retryCount: 3}, async () => {
  const jobs=await db.collection("profileAccountChanges").where("status","in",["changing","profile_sync_pending"]).limit(30).get();
  for (const job of jobs.docs) {
    const proof=job.data();
    if (proof.status==="changing" && Date.now()-Number(proof.startedAtMs)<120000) continue;
    const user=await admin.auth().getUser(job.id);
    const provider=user.providerData.find(item=>item.providerId==="google.com");
    if (user.uid!==proof.uid || provider?.uid!==proof.newSubject || user.email!==proof.newEmail) {
      if (Date.now()-Number(proof.startedAtMs)>600000) await job.ref.set({status:"failed",failureCode:"provider-not-changed"},{merge:true});
      continue;
    }
    await require("./playerGoogleAccountService.js").synchronizePlayerAccountDetails({admin,db,proof,membershipPaths:proof.members,clubPaths:proof.clubs});
  }
});

// Private player records never pass through public roster reads.
exports.playerPrivacy = onRequest({region: REGION, cors: true, timeoutSeconds: 120}, async (req, res) => {
  if (req.method !== "POST") {res.status(405).json({error:"Use POST."});return;}
  try {
    const bearer = String(req.headers.authorization || "").match(/^Bearer (.+)$/);
    if (!bearer) {res.status(401).json({error:"Sign in with your own Google account."});return;}
    const user = await admin.auth().verifyIdToken(bearer[1], true);
    if (!user.email_verified || user.cameraSession === true) throw new Error("Sign in with your verified Google account.");
    res.json(await require("./playerPrivacy.cjs").handle({db,user,body:req.body || {}}));
  } catch (error) {res.status(403).json({error:error.message || "Profile access denied."});}
});
for (const [kind, name] of Object.entries({members:"publishPlayerRoster",players:"publishFootballPlayers",playerPhotos:"publishFootballPortraits",pendingSignups:"publishPendingFootballBookings",matchSignups:"publishFootballBookings"})) {
  exports[name] = onDocumentWritten({document:`clubs/{clubId}/${kind}/{id}`,region:REGION}, async event => {
    await require("./playerPrivacy.cjs").projectDocument(db,kind,db.doc(`clubs/${event.params.clubId}/${kind}/${event.params.id}`));
  });
}
exports.preparePlayerPrivacy = onSchedule({region:REGION,schedule:"every 5 minutes",timeoutSeconds:540}, async () => {
  const privacy = require("./playerPrivacy.cjs");
  // One-time backfill of existing clubs. Triggers maintain projections afterwards.
  const clubs = await db.collection("clubs").get();
  for (const club of clubs.docs) {
    const done = await db.doc(`playerPrivacyMigrations/${club.id}`).get();
    if (done.data()?.version === 1) continue;
    await privacy.prepareClub(db,club.id);
  }
});
exports.verifyMatchPlayerNumbers = onRequest({region:REGION,cors:true}, async (req,res) => {
  if (req.method !== "POST") {res.status(405).json({error:"Use POST."});return;}
  try {
    const bearer = String(req.headers.authorization || "").match(/^Bearer (.+)$/);
    if (!bearer) {res.status(401).json({error:"Sign in as the referee."});return;}
    const user = await admin.auth().verifyIdToken(bearer[1],true);
    res.json(await require("./matchPlayerNumbers.cjs").save({db,user,body:req.body || {}}));
  } catch (error) {res.status(403).json({error:error.message || "Kit verification failed."});}
});

exports.clubPlayerNumbers = onRequest({region:REGION,cors:true}, async (req,res)=>{
 if(req.method!=="POST"){res.status(405).json({error:"Use POST."});return;}
 try{const bearer=String(req.headers.authorization||"").match(/^Bearer (.+)$/);if(!bearer)throw new Error("Sign in first.");const user=await admin.auth().verifyIdToken(bearer[1],true);res.json(await require("./clubNumbers.cjs").handle({db,user,body:req.body||{}}));}catch(error){res.status(403).json({error:error.message||"Number operation failed."});}
});

// Public readiness signal contains no membership or contact data.
exports.playerPrivacyStatus = onRequest({region:REGION,cors:true},async(req,res)=>{
 if(req.method!=="GET"){res.status(405).json({ready:false});return;}
 try{const clubs=await db.collection("clubs").get();let ready=true;for(const club of clubs.docs){if((await db.doc(`playerPrivacyMigrations/${club.id}`).get()).data()?.version!==1){ready=false;break;}}res.set("Cache-Control","no-store");res.json({ready});}catch{res.status(503).json({ready:false});}
});

exports.kitShop = require("./kitShopHttp.cjs").kitShop;

exports.onBibPackReady=require("./kitBulkNotifications.cjs").buildHandler({db,region:REGION,sendBatch:options=>require("./notificationRuntime.cjs").reliableBatch({db,messaging:admin.messaging(),...options})});

Object.assign(exports, require("./fieldPremiumNotifications.cjs").buildHandlers({db,region:REGION,includeSenderForTesting:process.env.GCLOUD_PROJECT==="five-asides-near-me-staging",sendBatch:options=>require("./notificationRuntime.cjs").reliableBatch({db,messaging:admin.messaging(),...options})}));
Object.assign(exports, require("./notificationRuntime.cjs").publicationHandlers({db,region:REGION,auth:admin.auth(),messaging:admin.messaging()}));

exports.poolNight = require("./poolNightHttp.cjs").poolNight;

exports.onPoolAlertCreated = require("./poolPush.cjs").buildHandler();

exports.poolCheckout = require("./poolCheckout.cjs").poolCheckout;
exports.closeIdlePoolNights = require("./poolLifecycle.cjs").closeIdlePoolNights;

exports.cleanupOldPoolNights = require("./poolRetention.cjs").cleanupOldPoolNights;

exports.clubTeamChat = require("./memberWorkspaceHttp.cjs").clubTeamChat;
exports.manageFieldStaff = require("./memberWorkspaceHttp.cjs").manageFieldStaff;
exports.onClubTeamChatMessageCreated = onDocumentCreated({document:"privateTeamChats/{roomId}/messages/{messageId}",region:REGION,retry:true,timeoutSeconds:180},event=>require("./clubTeamChat.cjs").notify({db,messaging:admin.messaging(),auth:admin.auth(),event,includeSenderForTesting:process.env.GCLOUD_PROJECT==="five-asides-near-me-staging"&&INCLUDE_CHAT_SENDER_DURING_NATIVE_TESTING}));

exports.fieldClubChat=require("./memberWorkspaceHttp.cjs").fieldClubChat;
exports.onFieldClubChatMessageCreated=onDocumentCreated({document:"privateFieldClubChats/{roomId}/messages/{messageId}",region:REGION,retry:true,timeoutSeconds:180},event=>require("./fieldClubChat.cjs").notify({db,messaging:admin.messaging(),auth:admin.auth(),event,includeSenderForTesting:process.env.GCLOUD_PROJECT==="five-asides-near-me-staging"&&INCLUDE_CHAT_SENDER_DURING_NATIVE_TESTING}));
exports.closeFriendlyTeamChats=onDocumentWritten({document:"clubs/{clubId}/state/main",region:REGION,retry:true},event=>require("./clubTeamChat.cjs").closeFriendly({db,event}));

exports.fieldChatPreferences = require("./memberWorkspaceHttp.cjs").fieldChatPreferences;
exports.companyClubs = require("./companyClubsHttp.cjs").companyClubs;

exports.facebookReview = require("./facebookReviewHttp.cjs").facebookReview;
Object.assign(exports, require("./facebookReviewTriggers.cjs"));

exports.chooseFieldMatchPairing = require("./fieldPairingOverride.cjs").chooseFieldMatchPairing;

Object.assign(exports, require("./fieldSeasonPaymentDeadlines.cjs").buildHandlers({
  db, region: REGION, sendBatch: sendPaymentNotificationBatch,
}));

// Field integrity and video retention, scoped to official group records.
exports.reverseFieldRecordedMatch=require("./fieldResultReversal.cjs").reverseFieldRecordedMatch;
exports.permanentlyDeleteHighlight=require("./highlightPermanentDeletion.cjs").permanentlyDeleteHighlight;
exports.processHighlightRetention=require("./highlightPermanentDeletion.cjs").processHighlightRetention;
exports.onFieldAuditAction=require("./fieldAuditNotifications.cjs").buildHandler({db,region:REGION,sendBatch:options=>require("./notificationRuntime.cjs").reliableBatch({db,messaging:admin.messaging(),...options})});

exports.closeHighlightWeek=require("./highlightPermanentDeletion.cjs").closeHighlightWeek;

exports.fieldRefereeBooth=require("./fieldBooth.cjs").fieldRefereeBooth;

exports.onFieldLiveScore=require("./fieldLiveScore.cjs").buildHandler({db,messaging:admin.messaging(),auth:admin.auth(),region:REGION});

// Server-owned debut projection survives season changes without touching baselines.
exports.onClubPlayerDebut = onDocumentWritten({document:"clubs/{clubId}/state/main",region:REGION,retry:true},event=>event.data?.after.exists ? require("./playerDebutProjection.cjs").syncClub(db,event.params.clubId,event.data.before.data()||{},event.data.after.data()) : null);
exports.onFieldPlayerDebut = onDocumentWritten({document:"leagueVenues/{venueId}",region:REGION,retry:true},event=>event.data?.after.exists ? require("./playerDebutProjection.cjs").syncField(db,event.data.before.data()||{},event.data.after.data()) : null);
exports.onArchivedFieldPlayerDebut = onDocumentWritten({document:"leagueVenues/{venueId}/seasons/{seasonId}",region:REGION,retry:true},event=>event.data?.after.exists ? require("./playerDebutProjection.cjs").syncField(db,event.data.before.data()||{},event.data.after.data()) : null);
exports.preparePlayerDebuts = onSchedule({region:REGION,schedule:"every 5 minutes",timeoutSeconds:540},()=>require("./playerDebutProjection.cjs").backfill(db));

exports.clubChallengeMatch = require("./clubChallengeHttp.cjs").clubChallengeMatch;

const clubChallengeLifecycle = require("./clubChallengeLifecycle.cjs");
exports.expireClubChallengeCancellations = clubChallengeLifecycle.expireClubChallengeCancellations;
exports.notifyClubChallengeLifecycle = clubChallengeLifecycle.notifyClubChallengeLifecycle;

exports.notifyClubChallengeInvitation = clubChallengeLifecycle.notifyClubChallengeInvitation;

// Share the archived tournament finale with Field staff and participating Clubs.
exports.onFieldSeasonCelebration = require("./fieldSeasonCelebration.cjs").buildHandler({
  db, region: REGION, auth: admin.auth(), messaging: admin.messaging(),
});

exports.yearEndShare = onRequest({region: REGION, invoker: "public"}, async (req, res) => {
  await require("./yearEndShare.cjs").respond(req, res, db);
});

exports.clubMerchants = require("./clubMerchantsHttp.cjs").clubMerchants;

// Daily closing is also retried after midnight for completed late finishes.
exports.closeClubMatchDays = onSchedule({region:REGION,schedule:"*/5 * * * *",timeZone:"Africa/Johannesburg",retryCount:3,timeoutSeconds:540},()=>require("./clubMatchDayClose.cjs").closeClubMatchDays(db));

exports.clubAuthority=require("./clubAuthorityHttp.cjs").clubAuthority;
exports.onClubAuthorityRequest=require("./clubAuthorityNotifications.cjs").buildHandler({db,region:REGION,sendBatch:options=>require("./notificationRuntime.cjs").reliableBatch({db,messaging:admin.messaging(),...options})});

exports.remindClubAuthorityChecks=onSchedule({region:REGION,schedule:"* * * * *",timeZone:"Africa/Johannesburg",retryCount:3,timeoutSeconds:120},()=>require("./clubAuthorityReminders.cjs").deliverDue({db,sendBatch:options=>require("./notificationRuntime.cjs").reliableBatch({db,messaging:admin.messaging(),...options})}));

exports.highlightDiscussion=require("./highlightDiscussion.cjs").highlightDiscussion;
exports.onHighlightComment=require("./highlightDiscussion.cjs").onHighlightComment;
exports.optimizeClubHighlight=require("./highlightMedia.cjs").optimizeClubHighlight;
exports.optimizeFieldHighlight=require("./highlightMedia.cjs").optimizeFieldHighlight;
exports.backfillHighlightMedia=require("./highlightMedia.cjs").backfillHighlightMedia;

// Guest scouting uses isolated, expiring visits, never permanent Club membership writes.
exports.guestScouting=require("./guestScoutingHttp.cjs").guestScouting;
exports.deliverGuestScouts=onSchedule({region:REGION,schedule:"every 5 minutes",timeoutSeconds:540,retryCount:3},()=>require("./guestScoutingDelivery.cjs").deliver({db,auth:admin.auth(),messaging:admin.messaging()}));
exports.onGuestRefundRequested=onDocumentCreated({region:REGION,document:"clubs/{clubId}/guestRefundRequests/{requestId}",retry:true},event=>require("./guestScoutingDelivery.cjs").notifyRefund({db,auth:admin.auth(),messaging:admin.messaging(),event}));

exports.onGuestScoutLaunched=onDocumentCreated({region:REGION,document:"guestScoutCampaigns/{campaignId}",timeoutSeconds:540,retry:true},event=>require("./guestScoutingDelivery.cjs").deliver({db,auth:admin.auth(),messaging:admin.messaging(),campaignId:event.params.campaignId}));

exports.onGuestPendingCapacityChanged=require("./guestAvailability.cjs").onGuestPendingCapacityChanged;
exports.onGuestConfirmedCapacityChanged=require("./guestAvailability.cjs").onGuestConfirmedCapacityChanged;

exports.onGuestScoutReopened=require("./guestAvailability.cjs").onGuestScoutReopened;

exports.notificationDevice=require("./notificationDevice.cjs").notificationDevice;

// Preserve the legacy HTTP endpoint; deploy review notifications under a new trigger name.
exports.onFacebookHighlightQueueCreated=require("./facebookHighlightNotifications.cjs").buildHandler();

// Separate Firestore trigger names preserve existing production HTTP endpoints.
exports.onFieldLiveScoreUpdated=Object.assign((...args)=>exports.onFieldLiveScore(...args),exports.onFieldLiveScore,{__endpoint:{...exports.onFieldLiveScore.__endpoint}});
exports.onClubPlayerDebutUpdated=Object.assign((...args)=>exports.onClubPlayerDebut(...args),exports.onClubPlayerDebut,{__endpoint:{...exports.onClubPlayerDebut.__endpoint}});
exports.onFieldPlayerDebutUpdated=Object.assign((...args)=>exports.onFieldPlayerDebut(...args),exports.onFieldPlayerDebut,{__endpoint:{...exports.onFieldPlayerDebut.__endpoint}});
exports.notifyClubChallengeLifecycleUpdated=Object.assign((...args)=>exports.notifyClubChallengeLifecycle(...args),exports.notifyClubChallengeLifecycle,{__endpoint:{...exports.notifyClubChallengeLifecycle.__endpoint}});
exports.onGuestPendingCapacityUpdated=Object.assign((...args)=>exports.onGuestPendingCapacityChanged(...args),exports.onGuestPendingCapacityChanged,{__endpoint:{...exports.onGuestPendingCapacityChanged.__endpoint}});
exports.onGuestScoutCampaignReopened=Object.assign((...args)=>exports.onGuestScoutReopened(...args),exports.onGuestScoutReopened,{__endpoint:{...exports.onGuestScoutReopened.__endpoint}});
