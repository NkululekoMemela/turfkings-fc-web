const { onRequest } = require("firebase-functions/v2/https");
exports.clubMerchants = onRequest({ region: "us-central1", cors: true, invoker: "public", maxInstances: 5 }, async (req, res) => {
  res.set("Cache-Control", "no-store");
  if (req.method !== "POST") return res.status(405).json({ error: "Use POST." });
  try {
    const bearer = String(req.headers.authorization || "").match(/^Bearer (.+)$/);
    if (!bearer) return res.status(401).json({ error: "Sign in first." });
    if (Buffer.byteLength(JSON.stringify(req.body || {}), "utf8") > 4096) return res.status(413).json({ error: "The payment setup request is too large." });
    const { getApps, initializeApp } = require("firebase-admin/app");
    const app = getApps()[0] || initializeApp();
    const user = await require("firebase-admin/auth").getAuth(app).verifyIdToken(bearer[1], true);
    const db = require("firebase-admin/firestore").getFirestore(app);
    return res.json(await require("./clubMerchants.cjs").operate({ db, user, body: req.body || {} }));
  } catch (error) {
    const status = Number.isInteger(error.status) ? error.status : 500;
    return res.status(status).json({ error: status === 500 ? "Payment setup could not be saved. Your Club is safe. Please try again." : error.message });
  }
});
