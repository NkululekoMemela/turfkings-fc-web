# Club payment registration with Payfast

Implementation brief, 7 December 2026. This document does not enable payments or claim provider approval.

## Confirmed provider behaviour

- Payfast Individual accounts support sole proprietors. That does not automatically establish that every community Club or captain is a sole proprietor; use the actual account holder and approved account type.
- Payfast verifies identity, address and bank evidence through its own account verification process.
- A payment can be split between one primary merchant and one secondary merchant. A Club plus FANM fits that two-party shape in principle. Three-way Club/Field/FANM settlement needs a separately agreed solution.
- Split Payments must be enabled on the primary merchant account.

Sources:
https://payfast.io/account-types/
https://support.payfast.help/portal/en/kb/articles/verify-your-account-20-9-2022
https://support.payfast.help/portal/en/kb/articles/how-do-i-enable-split-payments-20-9-2022
https://support.payfast.help/portal/en/kb/articles/can-i-split-a-payment-20-9-2022
https://developers.payfast.co.za/docs

## Final Community Club creation step

Title: Set up Club payments

1. Identify the authorised representative using the existing signed-in account and Club authority. Confirm the representative is authorised to receive Club funds. Do not infer ownership merely from the captain role.
2. Provide a secure route to Payfast account registration or connect an existing Payfast account through a supported mechanism confirmed by Payfast.
3. Let Payfast collect and verify identity, address and bank documents. FANM must not duplicate these documents in public Club data, chat, local storage or analytics.
4. Show separate registration and verification statuses. A Club may exist while its payment setup is pending; online collection remains unavailable.
5. Only trusted server code may mark a merchant connection ready and permit checkout, using authoritative verification evidence and a verified link between the Club representative and the receiving merchant.

Suggested states: not_connected, pending_verification, ready, action_required, suspended.
A client-supplied merchant ID, screenshot, checkbox, captain WhatsApp approval or successful sandbox payment never transitions a merchant to ready.

## Server and privacy requirements

- Keep merchant connection records private, outside public Club documents. Store only the necessary provider identifiers, masked receiving details and verification evidence references.
- Any secret integration credentials stay in managed server secrets, never frontend bundles or public Firestore documents. Do not ask users for banking passwords, PINs or OTPs.
- Check current Club authority and authenticated UID for every connection change; require recent reauthentication for a receiving-account change.
- Receiving-account changes return the connection to pending verification and block new checkout until approved.
- Checkout must read authoritative server status on every request. UI disabling alone is insufficient.
- Separate payment collection from existing free founder access, manual attendance and manual payment records; do not enable payment automatically when creating a Club.
- Verify payment callbacks server-side and make updates idempotent. A return URL does not prove payment or account verification.
- Sandbox and live connections stay separate.

## Items to confirm directly with Payfast before implementing the connection

Ask Payfast:

“FANM is a South African football platform. Independent Community Clubs collect match fees through an authorised representative, often an individual/sole trader, and FANM receives an agreed platform share. Each Club should remain the primary merchant, with FANM as the secondary split recipient. Does Payfast approve this arrangement? What supported onboarding mechanism lets us connect each Club merchant and authoritatively check account ownership, FICA verification, bank verification, and subsequent suspension or bank changes? Is there a partner API or notification for those statuses? What credentials and agreements are required?”

Do not invent a merchant-registration API or claim automated verification from the public checkout documentation. If no authoritative status interface is available, agree a controlled manual review process with Payfast before enabling live collections.

## Acceptance checks for the implementation

- Unverified and suspended merchants cannot initiate checkout, including direct API requests.
- One Club cannot link, change or inspect another Club's receiving account.
- A changed bank/merchant connection disables new collection pending re-verification.
- Club creation resumes after an interrupted provider setup without creating duplicate Clubs.
- Approved existing Club payment arrangements, including the separate Turf Kings arrangement, are not migrated implicitly.
