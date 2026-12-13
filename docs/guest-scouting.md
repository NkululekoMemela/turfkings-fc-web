# Guest scouting DEV pilot

A registered Guest player is a verified player from another Club who accepts an invitation for one match date. A Walk-in player is the existing casual lineup addition, with no account, booking or payment access. The Walk-in storage format is unchanged; only its visible labels change.

Captains and administrators see a popup during the final 48 hours before a regular Community Club match if fewer than 10 people have signed up. Scouting is an explicit choice, never automatic. It invites eligible active players of other Clubs. Each player can turn these invitations off. The invitation closes at kickoff and live capacity is checked again when someone accepts. This feature fills to 10 as requested; it does not change Mini-league's normal requirement of 15 or its End Match Day logic.

Acceptance creates a server-owned visit in the root guest-players collection and ordinary, scoped pendingSignups/matchSignups records for the invited date. It reserves an unpaid signup immediately. No permanent hosting members, players or publicPlayers documents are created. Account sign-in identity and selected home Club are preserved. The guest opens the host's signup and existing payment pages through a temporary portal instead of selecting a host member's name.

Only paid guests enter squad eligibility. Temporary records are adapted into the existing player/member snapshot interfaces for squads, formations, live event selection, attendance, statistics, peer-review targets, camera metadata and highlight attribution. Each hosting Club/account pair gets a stable guest player ID. A distinct host display name prevents a same-name local player's statistics being merged with a guest's. Permanent sign-in and account-management directories are not extended.

The Player Cards page has Club players and Guest players options. Guest cards use the existing PlayerCardPage renderer, the selected home Club's current season/history/peer ratings/baselines/photos, and the guest's home player profile. Host statistics never enter the home-card calculation. The same guest card view is available from Squads for balancing. Where a player has several legitimate Club memberships, their currently browsed Club is preferred as the source if eligible. No ratings are invented if the home Club has not assessed the player.

Guests inherit the host's currently available payment method. This does not activate PayFast or a new gateway. The existing online UI currently supports enabled Turf Kings Yoco checkout. Other Clubs still use their existing external collection and administrator confirmation workflow. A guest cannot confirm their own payment, change the invited date, edit another player's details or use this visit to book other dates. Captains/admins can manage the booking through the ordinary signup administration. A guest who needs to withdraw should contact the captain; confirmed payments can be submitted for refund review from the guest booking portal.

Guest provider settlement updates only the hosting booking and its public projections, plus that payment receipt. It avoids the legacy global pendingSignups shortcut. Signed provider amounts are checked, payment writes are idempotent and guest checkout records are protected from client edits. Financial and match records are not removed when a visit expires.

Guest access expires seven full days after the match date ends in South African time. Server checks deny access at expiry even if the deletion job is delayed. The five-minute job removes expired guest profiles before attempting notification delivery. Submitted refund requests, payments, archived events and attendance remain available for review and history. Refund decisions record a review; they do not automatically transfer money.

## Test on DEV

1. Use a Community Club regular match within the next 48 hours with eight signups. The real signup calendar is used, including date overrides and blocked dates.
2. Use a captain/admin account for that host and a separate verified account with an active linked player profile in another Club. An existing host member cannot accept as a guest of the same Club.
3. Open the host as captain. Choose Scout from other clubs. On the other phone check the native notification and Guest players inbox. Push permission and an enabled registered device are required.
4. Accept the invitation. Verify the host signup matrix shows the Guest label and only the invited date, then use the host's enabled payment method or admin confirmation.
5. Check the paid guest in Squads, the home Club card under Guest players, formations, referee number checks, Start Match, goal/assist selection, recorded stats and the camera's player list.
6. Confirm a third acceptance cannot take the last two places when two others have already accepted. Check that the player's home membership and card remain unchanged.
7. Submit a refund review where appropriate. Check the host's Guest players/refund review panel. Do not record Refunded until the refund has actually been paid through the existing provider/bank process.

The release script runs automated tests, updates DEV services and a narrow patch of the live DEV rules, publishes DEV web, and builds/installs the FANM DEV APK. It does not commit, merge, deploy production services or rebuild the separate camera app. Production guest scouting stays disabled unless VITE_GUEST_SCOUTING=1 is explicitly built after the production services and rules have been promoted.
