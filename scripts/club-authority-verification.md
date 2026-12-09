# Club authority verification: DEV pilot

This release verifies an established Club's relationship and authorised organiser. It does not verify banking ownership, activate Payfast or claim Payfast endorsement.

## First setup

1. Sign in with the existing FANM operator account and open Find football / Home. Expand **FANM verification desk**.
2. Before approving a Field as a verifier, independently establish its current management/owner relationship using known records, an existing relationship or independently sourced official contact details. A newly self-registered Field is not automatically trusted.
3. The Field must save a reachable management phone in its profile. Select it in the desk, record the independent check and approve it. Phone or owner changes invalidate that verifier until reviewed again.
4. Support remains support@5asidesnearme.com. No FANM support telephone or legal-service address is fabricated. The operator still needs to supply the applicable legal entity/service-address disclosures for final public-policy completeness.

## Normal automated route

- Club signup step 2 asks for an already recognised Field, the booker's name, usual slot, two real playing dates at least seven days apart, an optional reference and optional recognition notes.
- The applicant agrees to share the request. Their verified email identifies the account; the provided phone is not presented as verified identity evidence.
- The owner and active Field managers receive a push when registered for notifications. Tapping it opens the official Field page and durable Club confirmations inbox. Notifications never approve anything by themselves.
- The manager checks the booking recognition card and confirms the known account/person, regular Club and organiser relationship. A booking name alone is not identity proof. If unsure, check with the organiser using a contact already held in office records.
- Confirm, Cannot confirm, Need more details and Remind me at are available. Factual notes stay in the verification record; decision reasons may be shown to the applicant. They are not public player-profile remarks.
- Need more details notifies the applicant and permits a revised application. Office postponement leaves it pending, records the note and schedules a reminder for the chosen South African time, within seven days and before the request expires.
- The reminder service runs every minute. Push delivery depends on device permission, valid tokens and connectivity; without tokens the pending request remains due in the app. Ended/expired requests or removed managers are not reminded. Concurrent workers and retries use claims and notification receipts.
- Existing clubs remain accessible. New Community Club registration is denied by Firestore without a server-issued matching grant. Existing Club owners can request confirmation from their profile before new Payfast registration.

## Alternatives

- **Free community grounds:** provide an independently checkable league, sports association or municipal sports contact. FANM's private desk checks the contact and records an evidence-based decision. Paid venue access is not required; teammate votes do not auto-approve a Club.
- **Phone fallback:** a pending Field applicant can expand Need another way and request a FANM callback. It appears in the operator desk. FANM calls the approved Field management number, records who answered and the factual response, then approves or declines. The in-app Field response remains the default.

## Operations

Requests expire after 14 days. Three submissions per verified account per South African calendar day are allowed; immediate unchanged retries are idempotent. Private grants, requests, reviewer notes, reminders and audit records are not client-readable/writable. Field decisions are tied to request revision and current staff/owner/trust state. New merchant registration needs authority approval and still remains pending financial review with payments disabled.

All changes are initially deployed to five-asides-near-me-staging plus the development Hosting target. Do not deploy the full development Firestore rules to production as part of this pilot. Production has a separately reviewed rules baseline.

## Checks

Run the focused node tests in the deployment command. The emulator suites use only demo project IDs and skip outside a Firestore emulator. For an actual end-to-end device check, use two independent accounts: applicant and recognised Field manager. Test notification entry, requesting more information, a near-future reminder, a completed request not being reminded, community review, and an attempted self-approval.

## Applicant photo

A captain/owner must upload a clear recent profile portrait before requesting authority confirmation. Other players keep optional photos. The backend verifies an applicant-owned immutable Storage upload and saves its URL in the request shown to the Field manager. A photo helps recognition; it is not biometric or identity-document verification. The signup also uses it as the captain player photo. Existing Club owners are prompted when requesting authority approval, rather than being locked out of their existing Club. Deploy the DEV Storage rules with the DEV backend.
