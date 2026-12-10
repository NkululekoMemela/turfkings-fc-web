#!/usr/bin/env python3
"""Guarded FANM development patch: smooth provisional Club signup, Google locations, stable match modes and spectator/video polish."""
from pathlib import Path
import argparse
import hashlib
import json
import subprocess
from datetime import datetime

parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('--apply',action='store_true',help='Apply verified changes; otherwise check only')
args=parser.parse_args()
root=Path.cwd()
branch=subprocess.check_output(['git','branch','--show-current'],text=True).strip()
if branch!='fanm-development':
    raise SystemExit('STOP: Run from turfkings-app on fanm-development.')
if subprocess.check_output(['git','diff','--name-only','--diff-filter=U'],text=True).strip():
    raise SystemExit('STOP: Resolve Git conflicts first.')
CHANGES=json.loads(r'''[
  {
    "file": "firestore.rules",
    "before": "309309da9ce16911b2ac1a5ba36aa7e3d77f09dce61cb90b466d2aa3fd309ad7",
    "after": "8af6a72bd9318d97d2f91e44fb4b40512709f1f35e6d94bea64004c59ba3ead4",
    "edits": [
      [
        2774,
        2875,
        "      return request.auth.token.email_verified == true && exists(path) && (grant.status == \"approved\" || (grant.status == \"pending\" && grant.get(\"setupAllowed\",false) == true))\n"
      ],
      [
        3003,
        3071,
        "        && (grant.status == \"pending\" || grant.method == \"community\" || (grant.method == \"field\"\n"
      ]
    ]
  },
  {
    "file": "functions/clubAuthority.cjs",
    "before": "7a51d9187f18d81afaf281d2ed9478e23660539307b5f52bdcd8347c665855d1",
    "after": "0ed63036be96abd47a04bce3c5508e5f520a3f0b1651be87e33b561390e6778f",
    "edits": [
      [
        3032,
        3202,
        "   const location=venue.location||venue.locationDetails||{};\n   const latitude=location.latitude??venue.latitude??venue.geo?.lat,longitude=location.longitude??venue.longitude??venue.geo?.lng;\n   fields.push({id:item.id,name:venue.name||venue.venueName||item.id,logoUrl:venue.branding?.logoUrl||venue.logoUrl||\"\",address:location.address||venue.address||\"\",city:location.city||venue.city||\"\",suburb:location.suburb||venue.suburb||\"\",latitude:latitude==null?null:Number(latitude),longitude:longitude==null?null:Number(longitude),managerName:venue.managerContact?.name||\"\",available,self,reason:self?\"You cannot verify your own Club\":\"Field management awaiting FANM approval\"});\n"
      ],
      [
        3375,
        3456,
        "  const grantRef=db.doc(`clubAuthorityGrants/${key(user.uid,clubId)}`);\n  let grant=await read(grantRef);\n  if(!grant&&request?.status===\"pending\"&&request.ownerUid===user.uid&&request.clubName===text(body.clubName,100)&&request.representativePhotoUrl){\n   grant=await db.runTransaction(async tx=>{\n    const current=(await tx.get(requestRef(clubId))).data(),existing=(await tx.get(grantRef)).data();if(existing)return existing;\n    if(current?.status!==\"pending\"||current.ownerUid!==user.uid||current.clubName!==text(body.clubName,100)||!current.representativePhotoUrl)return null;\n    const setup={status:\"pending\",setupAllowed:true,ownerUid:user.uid,clubId,clubName:current.clubName,method:current.method,venueId:current.venueId||\"\",requestId:key(user.uid,clubId),revision:current.revision};tx.set(grantRef,setup);return setup;\n   });\n  }\n"
      ],
      [
        3909,
        4454,
        "  return {approved,setupAllowed:approved||Boolean(grant?.setupAllowed&&grant.ownerUid===user.uid&&grant.clubName===text(body.clubName,100)),canDevTest,devTest:grant?.devTest===true,request:request?{representativePhotoUrl:request.representativePhotoUrl||\"\",representativePhotoPath:request.representativePhotoPath||\"\",status:request.status,method:request.method,venueName:request.venueName,clubName:request.clubName,decisionNote:request.decisionNote||\"\",expiresAtMs:request.expiresAtMs,callbackRequestedAtMs:request.callbackRequestedAtMs||null,bookingName:request.bookingName||\"\",usualSlot:request.usualSlot||\"\",bookingReference:request.bookingReference||\"\",contactPhone:request.contactPhone||\"\",alternativeRequestedAtMs:request.alternativeRequestedAtMs||null,firstPlayed:request.firstPlayed,lastPlayed:request.lastPlayed,notes:request.notes}:null};\n"
      ],
      [
        6398,
        6445,
        "  if(body.firstPlayed||body.lastPlayed)dates(body.firstPlayed,body.lastPlayed,now);\n"
      ],
      [
        6801,
        6990,
        "\n"
      ],
      [
        7161,
        7748,
        "\n  const notes=text(body.notes,600);\n  const details={clubId,clubName,representativeName,representativePhotoUrl,representativePhotoPath:body.representativePhotoPath,method,venueId,contact,bookingName,usualSlot,bookingReference,contactPhone,firstPlayed:body.firstPlayed||\"\",lastPlayed:body.lastPlayed||\"\",notes};\n"
      ],
      [
        8965,
        9002,
        "   let venueName=\"Community ground\",needsPlatformReview=method===\"community\";\n"
      ],
      [
        9174,
        9465,
        "    if(!alive(venue)||!venue.ownerUid)fail(\"Choose a registered Field.\",403);\n    needsPlatformReview=venue.ownerUid===user.uid||trust?.status!==\"approved\"||trust.ownerUid!==venue.ownerUid||trust.managementPhone!==venue.managementPhone;\n"
      ],
      [
        9532,
        9714,
        "   const row={...details,ownerUid:user.uid,ownerEmail:user.email,venueName,needsPlatformReview,requestHash,status:\"pending\",createdAtMs:now,expiresAtMs:now+14*86400000,revision:(prior?.revision||0)+1};\n   tx.set(db.doc(`clubAuthorityGrants/${key(user.uid,clubId)}`),{status:\"pending\",setupAllowed:true,ownerUid:user.uid,clubId,clubName,method,venueId,requestId:ref.id,revision:row.revision});\n"
      ],
      [
        10098,
        10098,
        "   if(needsPlatformReview)tx.set(db.doc(`clubAuthorityCommunityInbox/${ref.id}`),row);\n"
      ],
      [
        10270,
        10270,
        "  });\n }\n if(action===\"alternative\"){\n  const ref=requestRef(id(body.clubId)),evidence=text(body.evidence,1200);\n  if(evidence.length<15)fail(\"Add a contact, reference or explanation we can independently check.\");\n  return db.runTransaction(async tx=>{\n   const row=(await tx.get(ref)).data();if(!row||row.ownerUid!==user.uid)fail(\"Send your Club request first.\");\n   if(row.status===\"approved\")fail(\"This identity is already confirmed.\");\n   const update={status:\"pending\",revision:row.revision+1,expiresAtMs:now+14*86400000,alternativeEvidence:evidence,alternativeRequestedAtMs:now};\n   tx.update(ref,update);tx.set(db.doc(`clubAuthorityCommunityInbox/${ref.id}`),{...row,...update});if(row.method===\"field\")tx.set(db.doc(`clubAuthorityInbox/${row.venueId}/requests/${ref.id}`),{...row,...update});\n   tx.create(db.collection(\"clubAuthorityAudit\").doc(),{action:\"alternative_requested\",requestId:ref.id,actorUid:user.uid,atMs:now});return {requested:true};\n"
      ],
      [
        10941,
        11533,
        "  const ref=requestRef(id(body.clubId));return db.runTransaction(async tx=>{const row=(await tx.get(ref)).data();if(!row||row.status!==\"pending\")fail(\"There is no pending request to cancel.\");tx.update(ref,{status:\"cancelled\",decidedAtMs:now});tx.delete(db.doc(`clubAuthorityGrants/${key(user.uid,row.clubId)}`));tx.delete(row.method===\"field\"?db.doc(`clubAuthorityInbox/${row.venueId}/requests/${ref.id}`):db.doc(`clubAuthorityCommunityInbox/${ref.id}`));tx.delete(db.doc(`clubAuthorityCommunityInbox/${ref.id}`));tx.create(db.collection(\"clubAuthorityAudit\").doc(),{action:\"cancelled\",requestId:ref.id,actorUid:user.uid,atMs:now});return {cancelled:true};});\n"
      ],
      [
        15064,
        15093,
        "   const alternativeReview=admin(user)&&Boolean(row.alternativeEvidence);\n   if(row.method===\"field\"&&!alternativeReview){\n"
      ],
      [
        17575,
        17884,
        "   if(decision===\"approved\"&&(row.method===\"community\"||alternativeReview)&&(body.independentCheck!==true||note.length<30))fail(\"Record an independent contact check for this community club.\");\n   const decisionMethod=row.method===\"community\"||alternativeReview?\"community_review\":admin(user)&&body.phoneCheck===true?\"phone_callback\":\"field_in_app\";\n"
      ],
      [
        18134,
        18423,
        "   if(decision===\"approved\")tx.set(db.doc(`clubAuthorityGrants/${key(row.ownerUid,row.clubId)}`),{status:\"approved\",ownerUid:row.ownerUid,clubId:row.clubId,clubName:row.clubName,method:alternativeReview?\"community\":row.method,venueId:alternativeReview?\"\":row.venueId,reviewerUid:user.uid,approvedAtMs:now,requestId,revision:row.revision});\n"
      ]
    ]
  },
  {
    "file": "functions/clubAuthorityNotifications.cjs",
    "before": "a1c249b1faf0058eb09f070180a4084762cd448f6c97c77113c6d0c54f3b96ff",
    "after": "225845afdb59602335a5e0d5d576480b7e0fb73147ba5ca6024e792b40e2d96c",
    "edits": [
      [
        70,
        131,
        "async function operatorUid(){\n try{return (await require(\"firebase-admin/auth\").getAuth().getUserByEmail(\"nkululekolerato@gmail.com\")).uid;}catch(error){if(error.code===\"auth/user-not-found\")return null;throw error;}\n}\nfunction buildHandler({db,region,sendBatch,testOnly=false,resolveOperatorUid=operatorUid}){\n"
      ],
      [
        430,
        467,
        "  const deliver=async(uids,title,body,data)=>{\n   const tokenRecords=await runtime.registeredTokens(db,[...new Set(uids.filter(Boolean))]);if(!tokenRecords.length)return;\n   const result=await sendBatch({tokenRecords,title,body,data:{...data,eventId:`${event.params.requestId}:${row.revision}:${row.status}:${data.type}`}});\n   if(!result.successCount)throw Error(\"Club verification push delivery failed.\");\n  };\n"
      ],
      [
        560,
        1454,
        "   if(row.method===\"field\"){\n    const venue=(await db.doc(`leagueVenues/${row.venueId}`).get()).data();\n    if(venue&&!venue.deleted&&venue.status!==\"deleted\"){\n     const staff=await db.collection(`leagueVenues/${row.venueId}/staff`).get();\n     const recipients=[venue.ownerUid,...staff.docs.filter(doc=>doc.data().status===\"active\"&&doc.data().role===\"field_manager\").map(doc=>doc.id)].filter(uid=>uid&&uid!==row.ownerUid);\n     await deliver(recipients,\"Club confirmation requested\",`${row.representativeName} \u00b7 ${row.clubName}. Please review their playing relationship.`,{type:\"field_club_verification\",route:\"field\",venueId:row.venueId,requestId:event.params.requestId});\n    }\n   }\n   if(row.method===\"community\"||row.needsPlatformReview||row.alternativeEvidence){\n    const uid=await resolveOperatorUid();if(uid&&uid!==row.ownerUid)await deliver([uid],\"Club identity review\",`${row.clubName} needs an independent review.`,{type:\"club_authority_review\",route:\"home\",requestId:event.params.requestId});\n   }\n"
      ],
      [
        1554,
        2372,
        "   const title=row.status===\"approved\"?\"Club identity confirmed\":row.status===\"needs_info\"?\"More Club details requested\":\"Club confirmation update\";\n   await deliver([row.ownerUid],title,`${row.clubName}: open your Club profile to review the response.`,{type:\"club_authority_update\",route:\"home\",requestId:event.params.requestId});\n  }\n"
      ]
    ]
  },
  {
    "file": "functions/clubMerchants.cjs",
    "before": "8f6ab22e5a6ec694f34d294e3eed254eb5b9ae4a7cdafa1d8231f489ab409a21",
    "after": "1c1a4448cc899f6438b056d76d220fe52f767ddaa4b2928e50dcd2e6d7157bb8",
    "edits": [
      [
        3656,
        3858,
        "    if(!(grant?.status===\"approved\"||(grant?.status===\"pending\"&&grant.setupAllowed))||grant.ownerUid!==user.uid||grant.clubName!==club.name)fail(\"Confirm your Club authority before submitting payment registration.\",403);\n    if(grant.status===\"approved\"&&grant.method===\"field\"){\n"
      ],
      [
        4620,
        4867,
        "    const row = { authorityStatus:grant.status,version: 1, provider: \"payfast\", clubId, ownerUid: user.uid, ...draft, status: \"pending_review\", paymentsEnabled: false, revision: revision + 1, requestHash: hash, submittedAtMs: now, createdAtMs: existing?.createdAtMs || now };\n"
      ]
    ]
  },
  {
    "file": "functions/fieldLogoStudio.cjs",
    "before": "8704f1bfed2675a002089553cb617bc423615070f910aacdd0eb205284d223f1",
    "after": "6c61fc5fbf235e181ea5375714fc650f97316afee04d3832b5efae840495a297",
    "edits": [
      [
        4702,
        4702,
        "      if(!input(draft.googlePlaceId,200)||!input(draft.address,300)||draft.latitude==null||draft.longitude==null||!Number.isFinite(Number(draft.latitude))||!Number.isFinite(Number(draft.longitude)))fail(\"Choose the Field\u2019s exact address from Google suggestions.\");\n"
      ]
    ]
  },
  {
    "file": "functions/fieldProfileUpdate.cjs",
    "before": "0518a391c0be8373bfa07fe096a9ecc4cd2daf692254b150930939e700d5bceb",
    "after": "021839e1f1f596898f9098319992651d95df536ee175e356e1891d1f0e9cee76",
    "edits": [
      [
        6147,
        6147,
        "      const hasPoint=draft.latitude!=null&&draft.longitude!=null&&Number.isFinite(Number(draft.latitude))&&Number.isFinite(Number(draft.longitude))&&Math.abs(Number(draft.latitude))<=90&&Math.abs(Number(draft.longitude))<=180&&Boolean(clean(draft.googlePlaceId,200));\n      if(clean(draft.address,300)!==clean(existing.location?.address,300)&&!hasPoint)fail(\"Choose the changed address from Google suggestions.\");\n      const point=hasPoint?{latitude:Number(draft.latitude),longitude:Number(draft.longitude),googlePlaceId:clean(draft.googlePlaceId,200)}:{};\n"
      ],
      [
        6232,
        6422,
        "        location:{...(existing.location || {}),...point,city,suburb:clean(draft.suburb),address:clean(draft.address,300),province:clean(draft.province),country:clean(draft.country)||\"South Africa\"},\n"
      ]
    ]
  },
  {
    "file": "scripts/club-authority-verification.md",
    "before": "0beb8c81717008e8749e04735715853f14a527197df3290954c58c9f979f704d",
    "after": "344849560acf990d2937e42e69d2587c645cd91e6f9a5d1cdc8e68227f0bb489",
    "edits": [
      [
        0,
        41,
        "# Club identity checks and smooth registration\n"
      ],
      [
        42,
        210,
        "The captain supplies a profile photo, chooses a registered Field tile or community-ground route and consents to identity contact. Booking details and dates are optional supporting information. The request issues a server-owned pending setup grant bound to that account, Club ID and name. The captain can finish the badge and Payfast setup steps while the identity check is pending. Existing pending requests with a saved applicant photo can receive the same limited setup permission. Cancellation removes that setup grant.\n"
      ],
      [
        211,
        226,
        "Pending setup is not identity approval. A Field cannot approve its own owner\u0027s Club, and a reviewer cannot approve a Club they represent. Independent approval remains separate. A Field may confirm, decline, ask for details or choose an office reminder. Alternative evidence goes to FANM\u0027s private review queue. Payfast registration can be submitted once during setup but stays pending review with online payments disabled. Entering a merchant ID does not prove identity or activate collection.\n"
      ],
      [
        227,
        1057,
        "Field and FANM requests use native phone notifications. Opening a notification shows a review dialog without adding panels to the app layout. Manual review remains in the existing admin tools and Field settings. MOU creation/signing is not implemented by this release. The verified FANM operator retains an explicitly marked DEV-only test route; it is rejected on production.\n"
      ],
      [
        1058,
        1084,
        "Club location search saves the selected Google place ID, address and coordinates. New Field registration requires the same. Typing a changed address clears stale coordinates. Field profile edits now preserve newly selected coordinates. Existing Fields with unknown points remain visible; their managers must confirm their actual address in the profile editor before distance ranking can be accurate. No coordinates are guessed from Field names. Nearest tiles use the Club\u0027s selected address, not an assumed device location. Google search depends on the configured key, enabled Places services, billing/restrictions and connectivity; failures offer a retry.\n"
      ],
      [
        1085,
        2908,
        "Mini-league selection stays Mini-league at 10\u201314 signups; the start gate still needs 15. Friendly needs 10. Scorer photos and attached goal clips use the shared spectator view on both sides. Selected video folders show the teams and score, followed by numbered clips. Watched clips keep their dimensions and get a Viewed label. Existing compressed playback URLs are preferred; this release does not transcode stored originals. Thumbnail/adjacent-video preloading is reduced.\n"
      ],
      [
        2909,
        5257,
        "Deploy the production-compatible rules only through scripts/prepareSmoothSignupProduction.py and deploy/production-smooth-signup/firebase.json. Never replace production\u0027s reviewed Field rules with the full DEV rules. The preparer verifies the live baseline and saves a rollback configuration before deployment. The older authority release script intentionally refuses the new rules baseline; use the new release flow.\n"
      ]
    ]
  },
  {
    "file": "scripts/prepareSmoothSignupProduction.py",
    "before": null,
    "after": "0460305aba2c099f0c2ce3cf63a043c0018ce0a5b13cdaf634e834a7f9fc72b5",
    "edits": [
      [
        0,
        0,
        "#!/usr/bin/env python3\n\"\"\"Prepare production-compatible rules for provisional Club setup, preserving Field access.\"\"\"\nfrom pathlib import Path\nfrom datetime import datetime\nimport argparse,hashlib,json,subprocess,urllib.request,urllib.error\nparser=argparse.ArgumentParser(description=__doc__);parser.add_argument(\u0027--verify\u0027,action=\u0027store_true\u0027);args=parser.parse_args()\nassert subprocess.check_output([\u0027git\u0027,\u0027branch\u0027,\u0027--show-current\u0027],text=True).strip()==\u0027fanm-development\u0027,\u0027Use fanm-development\u0027\nFILES=json.loads(r\u0027\u0027\u0027{\"firestore.rules\": \"rules_version = \u00272\u0027;\\n\\nservice cloud.firestore {\\n  match /databases/{database}/documents {\\n\\n    function isSignedIn() {\\n      return request.auth != null;\\n    }\\n\\n    function isCurrentUser(userId) {\\n      return isSignedIn() && request.auth.uid == userId;\\n    }\\n\\n    // ---------------------------------------------------------\\n    // OFFICIAL CAMERA SESSION\\n    //\\n    // A redeemed FANM camera credential is bound to exactly one\\n    // Official club + match by server-issued custom-token claims.\\n    // ---------------------------------------------------------\\n    function isCameraSession() {\\n      return isSignedIn()\\n             && request.auth.token.get(\\\"cameraSession\\\", false) == true\\n             && request.auth.token.get(\\\"dataScope\\\", \\\"\\\") == \\\"official\\\";\\n    }\\n\\n    function cameraCanAccessMatch(clubId, matchId) {\\n      return isCameraSession()\\n             && request.auth.token.get(\\\"clubId\\\", \\\"\\\") == clubId\\n             && request.auth.token.get(\\\"matchId\\\", \\\"\\\") == matchId;\\n    }\\n\\n    // ---------------------------------------------------------\\n    // OFFICIAL CLUB DATA\\n    //\\n    // Preserve existing temporary bootstrap behaviour for normal\\n    // FANM users. Camera identities are deliberately excluded here\\n    // so they cannot inherit unrestricted Official-club writes.\\n    // ---------------------------------------------------------\\n    // Only the server can issue an independent Club-authority grant.\\n    function confirmedClubCreator(clubId) {\\n      let path = /databases/$(database)/documents/clubAuthorityGrants/$(request.auth.uid + \\\"__\\\" + clubId);\\n      let grant = get(path).data;\\n      return request.auth.token.email_verified == true && exists(path) && (grant.status == \\\"approved\\\" || (grant.status == \\\"pending\\\" && grant.get(\\\"setupAllowed\\\",false) == true))\\n        && grant.ownerUid == request.auth.uid && grant.clubId == clubId\\n        && grant.clubName == request.resource.data.name\\n        && (grant.status == \\\"pending\\\" || grant.method == \\\"community\\\" || (grant.method == \\\"field\\\"\\n          && get(/databases/$(database)/documents/clubAuthorityVerifiers/$(grant.venueId)).data.status == \\\"approved\\\"\\n          && get(/databases/$(database)/documents/clubAuthorityVerifiers/$(grant.venueId)).data.ownerUid\\n            == get(/databases/$(database)/documents/leagueVenues/$(grant.venueId)).data.ownerUid\\n          && get(/databases/$(database)/documents/clubAuthorityVerifiers/$(grant.venueId)).data.managementPhone\\n            == get(/databases/$(database)/documents/leagueVenues/$(grant.venueId)).data.managementPhone\\n          && get(/databases/$(database)/documents/leagueVenues/$(grant.venueId)).data.ownerUid != request.auth.uid\\n          && get(/databases/$(database)/documents/leagueVenues/$(grant.venueId)).data.get(\\\"deleted\\\",false) != true\\n          && get(/databases/$(database)/documents/leagueVenues/$(grant.venueId)).data.get(\\\"status\\\",\\\"\\\") != \\\"deleted\\\"));\\n    }\\n\\n    match /clubs/{clubId} {\\n      allow read: if true;\\n      allow create: if isSignedIn() && !isCameraSession()\\n        && request.resource.data.get(\\\"clubType\\\",\\\"community\\\") != \\\"company\\\"\\n        && request.resource.data.ownerUid == request.auth.uid\\n        && confirmedClubCreator(clubId);\\n      allow update, delete: if isSignedIn() && !isCameraSession();\\n      match /{collection}/{document=**} {\\n        allow read: if true;\\n        allow write: if isSignedIn() && !isCameraSession();\\n      }\\n    }\\n\\n    // ---------------------------------------------------------\\n    // LEAGUE VENUES\\n    // Separate from club identities and club permissions.\\n    // ---------------------------------------------------------\\n    function clubRootPath(clubId) {\\n      return /databases/$(database)/documents/clubs/$(clubId);\\n    }\\n\\n    function cameraCanAccessVenueMatch(venueId, matchId) {\\n      return isCameraSession()\\n             && request.auth.token.get(\\\"venueId\\\", \\\"\\\") == venueId\\n             && request.auth.token.get(\\\"matchId\\\", \\\"\\\") == matchId;\\n    }\\n\\n    function clubAdministrator(clubId) {\\n      let clubPath = clubRootPath(clubId);\\n      return isSignedIn()\\n        && !isCameraSession()\\n        && exists(clubPath)\\n        && (\\n          get(clubPath).data.get(\\\"ownerUid\\\", \\\"\\\") == request.auth.uid\\n          || get(clubPath).data.get(\\\"createdByUid\\\", \\\"\\\") == request.auth.uid\\n          || request.auth.uid in get(clubPath).data.get(\\\"adminUids\\\", [])\\n          || (\\n            request.auth.token.get(\\\"email_verified\\\", false) == true\\n            && request.auth.token.get(\\\"email\\\", \\\"\\\") != \\\"\\\"\\n            && request.auth.token.email in\\n              get(clubPath).data.get(\\\"adminEmails\\\", [])\\n          )\\n        );\\n    }\\n\\n    match /leagueVenues/{venueId} {\\n\\n      // Public teamsheet projection; only the server can submit or replace it.\\n      match /seasons/{seasonId}/fieldMatchDayManifests/{matchDayId}/clubs/{clubId} {\\n        allow read: if true;\\n        allow write: if false;\\n      }\\n\\n      // Banking and team payments are accessed through the authenticated service.\\n      match /paymentConfig/{document=**} {\\n        allow read, write: if false;\\n      }\\n      match /bankingRequests/{document=**} {\\n        allow read, write: if false;\\n      }\\n      match /paymentAudit/{document=**} {\\n        allow read, write: if false;\\n      }\\n      match /paymentLocks/{document=**} {\\n        allow read, write: if false;\\n      }\\n      match /teamPayments/{document=**} {\\n        allow read, write: if false;\\n      }\\n\\n\\n      // Club consent applies only to this Club\u0027s pending season invitation.\\n      function clubSeasonMembershipIsActive(clubId) {\\n        let membership = get(\\n          /databases/$(database)/documents/clubFieldMemberships/$(clubId)\\n        ).data;\\n        return membership.status == \\\"active\\\"\\n          && membership.venueId == venueId;\\n      }\\n\\n      function clubSeasonResponse() {\\n        let before = resource.data.league.activeSeason;\\n        let after = request.resource.data.league.activeSeason;\\n        let clubId = after.get(\\\"lastRespondingClubId\\\", \\\"\\\");\\n\\n        return isSignedIn() && !isCameraSession()\\n          && clubId is string\\n          && clubId.size() > 0\\n          && request.resource.data.diff(resource.data)\\n            .affectedKeys().hasOnly([\\\"league\\\", \\\"updatedAt\\\"])\\n          && request.resource.data.league.diff(resource.data.league)\\n            .affectedKeys().hasOnly([\\\"activeSeason\\\"])\\n          && after.diff(before).affectedKeys().hasOnly([\\n            \\\"invitations\\\", \\\"clubIds\\\", \\\"lastRespondingClubId\\\"\\n          ])\\n          && before.get(\\\"registrationOpen\\\", false) == true\\n          && before.get(\\\"firstPlayAtMs\\\", 0) == 0\\n          && before.get(\\\"results\\\", []).size() == 0\\n          && before.get(\\\"matchDayHistory\\\", []).size() == 0\\n          && (\\n            !(\\\"signupDeadlineAtMs\\\" in before)\\n            || (\\n              before.signupDeadlineAtMs is int\\n              && request.time <= timestamp.value(before.signupDeadlineAtMs)\\n            )\\n          )\\n          && (\\n            !exists(\\n              /databases/$(database)/documents/leagueVenues/$(venueId)/seasons/$(before.id)/matches/current\\n            )\\n            || get(\\n              /databases/$(database)/documents/leagueVenues/$(venueId)/seasons/$(before.id)/matches/current\\n            ).data.get(\\\"confirmedLineupSnapshot\\\", null) == null\\n          )\\n          && clubId in before.get(\\\"invitations\\\", {})\\n          && clubId in after.get(\\\"invitations\\\", {})\\n          && before.invitations[clubId].status == \\\"pending\\\"\\n          && after.invitations[clubId].status in [\\\"accepted\\\", \\\"declined\\\"]\\n          && after.invitations[clubId].confirmedByUid == request.auth.uid\\n          && after.invitations[clubId].confirmedAt == request.time\\n          && after.invitations[clubId]\\n            .diff(before.invitations[clubId]).affectedKeys().hasOnly([\\n              \\\"status\\\", \\\"confirmedByUid\\\", \\\"confirmedAt\\\"\\n            ])\\n          && after.invitations.diff(before.invitations)\\n            .affectedKeys().hasOnly([clubId])\\n          && (\\n            (after.invitations[clubId].status == \\\"accepted\\\"\\n              && !(clubId in before.clubIds)\\n              && after.clubIds == before.clubIds.concat([clubId]))\\n            || (after.invitations[clubId].status == \\\"declined\\\"\\n              && after.clubIds == before.clubIds)\\n          )\\n          && request.resource.data.updatedAt == request.time\\n          && clubSeasonMembershipIsActive(clubId)\\n          && clubAdministrator(clubId);\\n      }\\n\\n      function venueAfterCreation() {\\n        return getAfter(\\n          /databases/$(database)/documents/leagueVenues/$(venueId)\\n        );\\n      }\\n\\n      function fieldStaffHasPower(power) {\\n        let venuePath =\\n          /databases/$(database)/documents/leagueVenues/$(venueId);\\n        let staffPath =\\n          /databases/$(database)/documents/leagueVenues/$(venueId)/staff/$(request.auth.uid);\\n        let permissionPath =\\n          /databases/$(database)/documents/leagueVenues/$(venueId)/staffPermissions/$(request.auth.uid);\\n        return isSignedIn() && !isCameraSession() && (\\n          get(venuePath).data.ownerUid == request.auth.uid\\n          || (\\n            exists(staffPath)\\n            && get(staffPath).data.status == \\\"active\\\"\\n            && exists(permissionPath)\\n            && get(permissionPath).data.get(power, false) == true\\n          )\\n        );\\n      }\\n\\n      // Guarded official results are committed by the referee endpoint only.\\n      // This prevents a previous phone\u0027s queued Firestore write overwriting recovery.\\n      function guardedBoothResults() {\\n        let old = resource.data.get(\\\"league\\\", {}).get(\\\"activeSeason\\\", {});\\n        let next = request.resource.data.get(\\\"league\\\", {}).get(\\\"activeSeason\\\", {});\\n        let path = /databases/$(database)/documents/leagueVenues/$(venueId)/seasons/$(old.get(\\\"id\\\", \\\"none\\\"))/matches/current;\\n        let priorResults = old.get(\\\"results\\\", []);\\n        let nextResults = next.get(\\\"results\\\", []);\\n        return priorResults == nextResults || (\\n          (!exists(path) || get(path).data.get(\\\"boothVersion\\\", 0) != 1\\n            || get(path).data.status != \\\"live\\\")\\n          && (nextResults.size() <= priorResults.size()\\n            || old.get(\\\"liveMatches\\\", {}).get(\\n              nextResults[priorResults.size()].get(\\\"fixtureId\\\", \\\"\\\"), {}\\n            ).get(\\\"liveDocumentId\\\", \\\"current\\\") == \\\"current\\\")\\n        );\\n      }\\n\\n      function fieldClosurePowersRespected() {\\n        let old = resource.data.get(\\\"league\\\", {}).get(\\\"activeSeason\\\", {});\\n        let next = request.resource.data.get(\\\"league\\\", {}).get(\\\"activeSeason\\\", {});\\n        return resource.data.ownerUid == request.auth.uid || (\\n          (\\n            old.get(\\\"id\\\", \\\"\\\") == next.get(\\\"id\\\", \\\"\\\")\\n            || fieldStaffHasPower(\\\"endSeason\\\")\\n          )\\n          && (\\n            old.get(\\\"matchDayHistory\\\", []) == next.get(\\\"matchDayHistory\\\", [])\\n            || (\\n              old.get(\\\"id\\\", \\\"\\\") == next.get(\\\"id\\\", \\\"\\\")\\n                ? fieldStaffHasPower(\\\"endMatchDay\\\")\\n                : fieldStaffHasPower(\\\"endSeason\\\")\\n            )\\n          )\\n        );\\n      }\\n\\n      function delegatedFieldClosure() {\\n        let old = resource.data.league.activeSeason;\\n        let next = request.resource.data.league.activeSeason;\\n        let archivePath =\\n          /databases/$(database)/documents/leagueVenues/$(venueId)/seasons/$(old.id);\\n        return request.resource.data.diff(resource.data)\\n            .affectedKeys().hasOnly([\\\"league\\\", \\\"updatedAt\\\"])\\n          && request.resource.data.league.diff(resource.data.league)\\n            .affectedKeys().hasOnly([\\\"activeSeason\\\"])\\n          && (\\n            (\\n              fieldStaffHasPower(\\\"endMatchDay\\\")\\n              && next.diff(old).affectedKeys()\\n                .hasOnly([\\\"matchDayHistory\\\", \\\"updatedAtMs\\\"])\\n              && next.matchDayHistory.size() == old.get(\\\"matchDayHistory\\\", []).size() + 1\\n              && next.matchDayHistory[old.get(\\\"matchDayHistory\\\", []).size()]\\n                .endedByUid == request.auth.uid\\n            )\\n            || (\\n              fieldStaffHasPower(\\\"endSeason\\\")\\n              && next.id != old.id\\n              && next.previousSeasonId == old.id\\n              && next.status == \\\"active\\\"\\n              && existsAfter(archivePath)\\n              && getAfter(archivePath).data.endedByUid == request.auth.uid\\n              && getAfter(archivePath).data.status in [\\\"completed\\\", \\\"cancelled\\\"]\\n              && next.results.size() == 0\\n              && next.matchDayHistory.size() == 0\\n              && next.fixtures.size() == 0\\n              && next.clubIds.size() == 0\\n            )\\n          );\\n      }\\n\\n      function activeFieldAdministrator() {\\n        return isSignedIn()\\n          && (\\n            resource.data.ownerUid == request.auth.uid\\n            || (\\n              exists(\\n                /databases/$(database)/documents/leagueVenues/$(venueId)/staff/$(request.auth.uid)\\n              )\\n              && get(\\n                /databases/$(database)/documents/leagueVenues/$(venueId)/staff/$(request.auth.uid)\\n              ).data.status == \\\"active\\\"\\n              && get(\\n                /databases/$(database)/documents/leagueVenues/$(venueId)/staff/$(request.auth.uid)\\n              ).data.isAdministrator == true\\n            )\\n          );\\n      }\\n\\n      function activeFieldMatchOperator() {\\n        let staffPath =\\n          /databases/$(database)/documents/leagueVenues/$(venueId)/staff/$(request.auth.uid);\\n        return isSignedIn()\\n          && (\\n            resource.data.ownerUid == request.auth.uid\\n            || (\\n              exists(staffPath)\\n              && get(staffPath).data.status == \\\"active\\\"\\n              && (\\n                get(staffPath).data.get(\\\"role\\\", \\\"\\\") in [\\\"field_manager\\\", \\\"assistant_manager\\\", \\\"field_assistant\\\", \\\"other_staff\\\", \\\"referee\\\"]\\n              )\\n            )\\n          );\\n      }\\n\\n      function onlySelectsDatedFixture() {\\n        let old = resource.data.league.activeSeason;\\n        let next = request.resource.data.league.activeSeason;\\n        let fi = next.get(\\\"selectedFixtureIndex\\\", -1);\\n        let di = next.get(\\\"selectedMatchDayIndex\\\", -1);\\n        let livePath =\\n          /databases/$(database)/documents/leagueVenues/$(venueId)/seasons/$(old.id)/matches/current;\\n        return request.resource.data.diff(resource.data)\\n            .affectedKeys().hasOnly([\\\"league\\\", \\\"updatedAt\\\"])\\n          && request.resource.data.league.diff(resource.data.league)\\n            .affectedKeys().hasOnly([\\\"activeSeason\\\"])\\n          && next.diff(old).affectedKeys().hasOnly([\\n            \\\"selectedFixtureId\\\", \\\"selectedFixtureIndex\\\", \\\"selectedMatchDayIndex\\\"\\n          ])\\n          && old.get(\\\"scheduleVersion\\\", 0) == 1\\n          && fi is int && di is int && fi >= 0 && di >= 0\\n          && fi < old.fixtures.size() && di < old.matchDays.size()\\n          && di == old.get(\\\"matchDayHistory\\\", []).size()\\n          && old.fixtures[fi].id == next.selectedFixtureId\\n          && old.fixtures[fi].status == \\\"scheduled\\\"\\n          && old.fixtures[fi].matchDayId == old.matchDays[di].id\\n          && next.selectedFixtureId in old.matchDays[di].fixtureIds\\n          && !(next.selectedFixtureId in old.get(\\\"liveMatches\\\", {}))\\n          && (!exists(livePath) || get(livePath).data.status != \\\"live\\\");\\n      }\\n\\n      function onlyUpdatesLiveMatches() {\\n        return request.resource.data\\n          .diff(resource.data)\\n          .affectedKeys()\\n          .hasOnly([\\\"league\\\", \\\"updatedAt\\\"])\\n          && request.resource.data.league\\n            .diff(resource.data.league)\\n            .affectedKeys()\\n            .hasOnly([\\\"activeSeason\\\"])\\n          && request.resource.data.league.activeSeason\\n            .diff(resource.data.league.activeSeason)\\n            .affectedKeys()\\n            .hasOnly([\\\"liveMatches\\\"]);\\n      }\\n\\n      function onlyCompletesCurrentFieldMatch() {\\n        let old = resource.data.league.activeSeason;\\n        let next = request.resource.data.league.activeSeason;\\n        let prior = old.get(\\\"results\\\", []);\\n        let result = next.results[prior.size()];\\n        let fixtureId = result.fixtureId;\\n        let removed = old.fixtures.removeAll(next.fixtures);\\n        let added = next.fixtures.removeAll(old.fixtures);\\n\\n        return request.resource.data.diff(resource.data)\\n          .affectedKeys().hasOnly([\\\"league\\\", \\\"updatedAt\\\"])\\n          && request.resource.data.league.diff(resource.data.league)\\n            .affectedKeys().hasOnly([\\\"activeSeason\\\"])\\n          && next.diff(old).affectedKeys().hasOnly([\\n            \\\"status\\\", \\\"fixtures\\\", \\\"liveMatches\\\", \\\"results\\\",\\n            \\\"allEvents\\\", \\\"currentMatchNo\\\", \\\"currentMatch\\\",\\n            \\\"streaks\\\", \\\"updatedAtMs\\\"\\n          ])\\n          && next.id == old.id\\n          && next.status == \\\"active\\\"\\n          && next.results.size() == prior.size() + 1\\n          && next.results.hasAll(prior)\\n          && result.id == fixtureId\\n          && result.completedByUid == request.auth.uid\\n          && result.matchNo == old.get(\\\"currentMatchNo\\\", prior.size() + 1)\\n          && next.currentMatchNo == result.matchNo + 1\\n          && old.liveMatches[fixtureId].status == \\\"live\\\"\\n          && old.liveMatches[fixtureId].get(\\\"liveDocumentId\\\", \\\"current\\\") == \\\"current\\\"\\n          && result.teamAId == old.liveMatches[fixtureId].clubAId\\n          && result.teamBId == old.liveMatches[fixtureId].clubBId\\n          && result.standbyId == old.liveMatches[fixtureId].standbyId\\n          && result.standbyId in next.clubIds\\n          && next.streaks.diff(old.get(\\\"streaks\\\", {}))\\n            .affectedKeys().hasOnly([\\n              result.teamAId, result.teamBId, result.standbyId\\n            ])\\n          && next.currentMatch.teamAId in next.clubIds\\n          && next.currentMatch.teamBId in next.clubIds\\n          && next.currentMatch.standbyId in next.clubIds\\n          && next.currentMatch.teamAId != next.currentMatch.teamBId\\n          && next.currentMatch.teamAId != next.currentMatch.standbyId\\n          && next.currentMatch.teamBId != next.currentMatch.standbyId\\n          && next.liveMatches.diff(old.liveMatches)\\n            .affectedKeys().hasOnly([fixtureId])\\n          && next.liveMatches[fixtureId].status == \\\"completed\\\"\\n          && next.liveMatches[fixtureId].completedByUid == request.auth.uid\\n          && next.liveMatches[fixtureId].scoreA == result.goalsA\\n          && next.liveMatches[fixtureId].scoreB == result.goalsB\\n          && next.fixtures.size() == old.fixtures.size()\\n          && removed.size() == 1\\n          && added.size() == 1\\n          && removed[0].id == fixtureId\\n          && removed[0].status == \\\"scheduled\\\"\\n          && added[0].id == fixtureId\\n          && added[0].status == \\\"completed\\\"\\n          && added[0].clubAId == removed[0].clubAId\\n          && added[0].clubBId == removed[0].clubBId\\n          && added[0].goalsA == result.goalsA\\n          && added[0].goalsB == result.goalsB\\n          && next.allEvents.hasAll(old.get(\\\"allEvents\\\", []));\\n      }\\n\\n      allow read: if true;\\n\\n      allow create: if isSignedIn()\\n                    && !isCameraSession()\\n                    && request.resource.data.id == venueId\\n                    && !exists(/databases/$(database)/documents/deletedFieldIds/$(venueId))\\n                    && !request.resource.data.keys().hasAny([\\\"organizationArchive\\\", \\\"deleted\\\", \\\"deletedAt\\\", \\\"deletedByUid\\\", \\\"deletedByEmail\\\"])\\n        && request.resource.data.get(\\\"status\\\", \\\"\\\") != \\\"deleted\\\"\\n        && request.resource.data.get(\\\"clubType\\\", \\\"community\\\") == \\\"community\\\"\\n        && !request.resource.data.keys().hasAny([\\\"companyId\\\", \\\"billingModel\\\", \\\"companyStatus\\\", \\\"ownerType\\\", \\\"ownerCompanyId\\\"])\\n        && request.resource.data.ownerUid == request.auth.uid\\n                    && request.auth.uid in request.resource.data.adminUids;\\n\\n      allow update: if !isCameraSession()\\n                    && request.resource.data.ownerUid\\n                       == resource.data.ownerUid\\n                    && request.resource.data.id == venueId\\n                    && isSignedIn()\\n        && !request.resource.data.diff(resource.data).affectedKeys().hasAny([\\\"deleted\\\", \\\"deletedAt\\\", \\\"deletedByUid\\\", \\\"deletedByEmail\\\", \\\"organizationArchive\\\"])\\n        && request.resource.data.get(\\\"status\\\", \\\"\\\") != \\\"deleted\\\"\\n        && resource.data.get(\\\"status\\\", \\\"\\\") != \\\"deleted\\\"\\n        && resource.data.get(\\\"deleted\\\", false) != true\\n                    && guardedBoothResults()\\n                    && fieldClosurePowersRespected()\\n                    && fieldTestingSettingProtected()\\n                    && (\\n                      activeFieldAdministrator()\\n                        ? true\\n                        : (\\n                          activeFieldMatchOperator()\\n                            ? (\\n                              (\\n                                 request.resource.data.league.activeSeason\\n                                   .diff(resource.data.league.activeSeason)\\n                                   .affectedKeys().hasAny([\\\"results\\\"])\\n                                 && onlyCompletesCurrentFieldMatch()\\n                               )\\n                               || onlyUpdatesLiveMatches()\\n                               || onlySelectsDatedFixture()\\n                               || delegatedFieldClosure()\\n                            )\\n                            : (delegatedFieldClosure() || clubSeasonResponse())\\n                        )\\n                    );\\n\\n      allow delete: if false;\\n\\n      function fieldTestingSettingProtected() {\\n        let oldValue = resource.data.get(\\\"league\\\", {}).get(\\\"activeSeason\\\", {});\\n        let newValue = request.resource.data.get(\\\"league\\\", {}).get(\\\"activeSeason\\\", {});\\n        let old = oldValue is map ? oldValue : {};\\n        let next = newValue is map ? newValue : {};\\n        return resource.data.ownerUid == request.auth.uid\\n          || (\\n            next.get(\\\"allowEarlyStarts\\\", false) == old.get(\\\"allowEarlyStarts\\\", false)\\n            && next.get(\\\"testingChangedByUid\\\", null) == old.get(\\\"testingChangedByUid\\\", null)\\n            && next.get(\\\"testingChangedAt\\\", null) == old.get(\\\"testingChangedAt\\\", null)\\n          );\\n      }\\n\\n      function fieldRosterRevisionCurrent(approval, seasonId, clubId) {\\n        let squadPath =\\n          /databases/$(database)/documents/leagueSeasonSquads/$(venueId + \\\"~\\\" + seasonId + \\\"~\\\" + clubId);\\n        let squadVersions = approval.get(\\\"squadVersions\\\", {});\\n        return clubId in squadVersions\\n          ? (\\n            get(squadPath).data.status == \\\"active\\\"\\n            && get(squadPath).data.updatedAt == squadVersions[clubId]\\n          )\\n          : (\\n            !exists(squadPath)\\n            && get(\\n              /databases/$(database)/documents/leagueClubBookings/$(venueId + \\\"~\\\" + seasonId + \\\"~\\\" + approval.matchDayId + \\\"~\\\" + clubId)\\n            ).data.updatedAt == approval.bookingVersions[clubId]\\n          );\\n      }\\n\\n      function paidFieldStartApproved(seasonId) {\\n        let data = request.resource.data;\\n        let approvalPath =\\n          /databases/$(database)/documents/leagueVenues/$(venueId)/seasons/$(seasonId)/startApprovals/$(data.get(\\\"startApprovalId\\\", \\\"\\\"));\\n        let approval = get(approvalPath).data;\\n        let season = get(\\n          /databases/$(database)/documents/leagueVenues/$(venueId)\\n        ).data.league.activeSeason;\\n        let fixture = season.fixtures[data.fixtureIndex];\\n        return approval.actorUid == request.auth.uid\\n          && (\\n            approval.get(\\\"stockRevision\\\", 0) > 0\\n            && exists(/databases/$(database)/documents/leagueVenues/$(venueId)/bibHireConfig/stock)\\n            && approval.stockRevision == get(/databases/$(database)/documents/leagueVenues/$(venueId)/bibHireConfig/stock).data.revision\\n          )\\n          && approval.venueId == venueId && approval.seasonId == seasonId\\n          && approval.fixtureId == data.fixtureId\\n          && data.get(\\\"paidSquads\\\", {}) == approval.get(\\\"squads\\\", {})\\n          && data.get(\\\"confirmedLineupSnapshot\\\", {}) == approval.get(\\\"startingLineups\\\", {})\\n          && approval.get(\\\"startingLineups\\\", {}).size() == 2\\n          && approval.matchDayId == fixture.matchDayId\\n          && approval.clubAId == fixture.clubAId\\n          && approval.clubBId == fixture.clubBId\\n          && approval.gameFormat == season.gameFormat\\n          && data.get(\\\"gameFormat\\\", season.gameFormat) == approval.gameFormat\\n          && approval.matchDayHistory == season.get(\\\"matchDayHistory\\\", [])\\n          && approval.matchDays == season.get(\\\"matchDays\\\", [])\\n          && approval.get(\\\"liveMatchesAtApproval\\\", season.get(\\\"liveMatches\\\", {}))\\n            == season.get(\\\"liveMatches\\\", {})\\n          && approval.expiresAt > request.time\\n          && approval.used == false\\n          && getAfter(approvalPath).data.used == true\\n          && fieldRosterRevisionCurrent(approval, seasonId, approval.clubAId)\\n          && fieldRosterRevisionCurrent(approval, seasonId, approval.clubBId);\\n      }\\n\\n      match /seasons/{seasonId}/matchDayReviews/{matchDayId} {\\n        allow read: if isSignedIn() && !isCameraSession();\\n        allow write: if false;\\n      }\\n\\n      match /decisionRequests/{requestId} {\\n        allow read: if isSignedIn() && !isCameraSession()\\n          && (\\n            get(/databases/$(database)/documents/leagueVenues/$(venueId))\\n              .data.ownerUid == request.auth.uid\\n            || resource.data.requestedByUid == request.auth.uid\\n          );\\n        allow write: if false;\\n      }\\n\\n      match /seasonDeletionJobs/{seasonId} {\\n        allow read: if isSignedIn() && !isCameraSession()\\n          && get(/databases/$(database)/documents/leagueVenues/$(venueId))\\n            .data.ownerUid == request.auth.uid;\\n        allow write: if false;\\n      }\\n\\n      match /seasons/{seasonId}/startApprovals/{approvalId} {\\n        allow read: if isSignedIn()\\n          && resource.data.actorUid == request.auth.uid;\\n        allow create, delete: if false;\\n        allow update: if activeFieldOperatorForSeason(seasonId)\\n          && resource.data.actorUid == request.auth.uid\\n          && resource.data.used == false\\n          && request.resource.data.used == true\\n          && request.resource.data.diff(resource.data)\\n            .affectedKeys().hasOnly([\\\"used\\\"])\\n          && startApprovalHasMatch(seasonId, resource.data.fixtureId, approvalId);\\n      }\\n\\n      function startApprovalHasMatch(seasonId, fixtureId, approvalId) {\\n        let venuePath = /databases/$(database)/documents/leagueVenues/$(venueId);\\n        let matchId = getAfter(venuePath).data.league.activeSeason.liveMatches[fixtureId]\\n          .get(\\\"liveDocumentId\\\", \\\"current\\\");\\n        let matchPath = /databases/$(database)/documents/leagueVenues/$(venueId)/seasons/$(seasonId)/matches/$(matchId);\\n        return (matchId == \\\"current\\\" || matchId == fixtureId)\\n          && getAfter(matchPath).data.fixtureId == fixtureId\\n          && getAfter(matchPath).data.startApprovalId == approvalId;\\n      }\\n\\n      function newFieldFixtureDocument(seasonId, matchId) {\\n        let venuePath = /databases/$(database)/documents/leagueVenues/$(venueId);\\n        let before = get(venuePath).data.league.activeSeason.get(\\\"liveMatches\\\", {});\\n        let after = getAfter(venuePath).data.league.activeSeason.liveMatches;\\n        let data = request.resource.data;\\n        return matchId == data.fixtureId\\n          && !(matchId in before)\\n          && after.diff(before).affectedKeys().hasOnly([matchId])\\n          && after[matchId].liveDocumentId == matchId\\n          && after[matchId].fixtureId == matchId\\n          && after[matchId].status == \\\"live\\\"\\n          && after[matchId].clubAId == data.teamAId\\n          && after[matchId].clubBId == data.teamBId\\n          && after[matchId].matchNo == data.currentMatchNo\\n          && after[matchId].startedByUid == request.auth.uid\\n          && data.startedByUid == request.auth.uid\\n          && data.liveMatchController.uid == request.auth.uid\\n          && data.teamAId == get(venuePath).data.league.activeSeason.fixtures[data.fixtureIndex].clubAId\\n          && data.teamBId == get(venuePath).data.league.activeSeason.fixtures[data.fixtureIndex].clubBId\\n          && get(/databases/$(database)/documents/leagueVenues/$(venueId)/seasons/$(seasonId)/startApprovals/$(data.startApprovalId))\\n            .data.get(\\\"liveMatchesAtApproval\\\", null) == before;\\n      }\\n\\n      function datedFieldMatchCanStart(seasonId) {\\n        let season = get(\\n          /databases/$(database)/documents/leagueVenues/$(venueId)\\n        ).data.league.activeSeason;\\n        let data = request.resource.data;\\n        let fi = data.get(\\\"fixtureIndex\\\", -1);\\n        let di = data.get(\\\"matchDayIndex\\\", -1);\\n        return season.id == seasonId && (\\n          season.get(\\\"scheduleVersion\\\", 0) != 1\\n          || (\\n            fi is int && di is int && fi >= 0 && di >= 0\\n            && fi < season.get(\\\"fixtures\\\", []).size()\\n            && di < season.get(\\\"matchDays\\\", []).size()\\n            && season.fixtures[fi].id == data.fixtureId\\n            && season.fixtures[fi].status == \\\"scheduled\\\"\\n            && season.fixtures[fi].matchDayId == season.matchDays[di].id\\n            && data.fixtureId in season.matchDays[di].fixtureIds\\n            && season.matchDays[di].status == \\\"scheduled\\\"\\n            && season.matchDays[di].opensAtMs is int\\n            && (\\n              request.time.toMillis() >= season.matchDays[di].opensAtMs\\n              || get(/databases/$(database)/documents/leagueVenues/$(venueId)/seasons/$(seasonId)/startApprovals/$(data.get(\\\"startApprovalId\\\", \\\"\\\"))).data.get(\\\"earlyStartConfirmed\\\", false) == true\\n            )\\n          )\\n        );\\n      }\\n\\n      function activeFieldOperatorForSeason(seasonId) {\\n        let venue = get(\\n          /databases/$(database)/documents/leagueVenues/$(venueId)\\n        ).data;\\n        let staffPath =\\n          /databases/$(database)/documents/leagueVenues/$(venueId)/staff/$(request.auth.uid);\\n\\n        return isSignedIn()\\n          && !isCameraSession()\\n          && venue.league.activeSeason.id == seasonId\\n          && (\\n            venue.ownerUid == request.auth.uid\\n            || (\\n              exists(staffPath)\\n              && get(staffPath).data.status == \\\"active\\\"\\n              && (\\n                get(staffPath).data.get(\\\"role\\\", \\\"\\\") in [\\\"field_manager\\\", \\\"assistant_manager\\\", \\\"field_assistant\\\", \\\"other_staff\\\", \\\"referee\\\"]\\n              )\\n            )\\n          );\\n      }\\n\\n      match /matchReversals/{reversalId} {\\n        allow read: if isSignedIn() && !isCameraSession() && get(/databases/$(database)/documents/leagueVenues/$(venueId)).data.ownerUid == request.auth.uid;\\n        allow write: if false;\\n      }\\n      match /actionLog/{entryId} {\\n        function venueDoc() {\\n          return get(\\n            /databases/$(database)/documents/leagueVenues/$(venueId)\\n          ).data;\\n        }\\n\\n        function activeStaff() {\\n          let staffPath =\\n            /databases/$(database)/documents/leagueVenues/$(venueId)/staff/$(request.auth.uid);\\n          return isSignedIn()\\n            && !isCameraSession()\\n            && (\\n              venueDoc().ownerUid == request.auth.uid\\n              || (\\n                exists(staffPath)\\n                && get(staffPath).data.status == \\\"active\\\"\\n              )\\n            );\\n        }\\n\\n        allow read: if activeStaff();\\n\\n        allow create: if activeStaff()\\n          && request.resource.data.keys().hasOnly([\\n            \\\"venueId\\\", \\\"seasonId\\\", \\\"fixtureId\\\", \\\"action\\\", \\\"label\\\",\\n            \\\"details\\\", \\\"actorUid\\\", \\\"actorEmail\\\", \\\"actorName\\\", \\\"at\\\"\\n          ])\\n          && request.resource.data.keys().hasAll([\\n            \\\"venueId\\\", \\\"seasonId\\\", \\\"fixtureId\\\", \\\"action\\\", \\\"label\\\",\\n            \\\"details\\\", \\\"actorUid\\\", \\\"actorEmail\\\", \\\"actorName\\\", \\\"at\\\"\\n          ])\\n          && request.resource.data.venueId == venueId\\n          && request.resource.data.actorUid == request.auth.uid\\n          && request.resource.data.actorEmail ==\\n            request.auth.token.get(\\\"email\\\", \\\"\\\")\\n          && request.resource.data.at == request.time\\n          && request.resource.data.seasonId is string\\n          && request.resource.data.fixtureId is string\\n          && request.resource.data.action in [\\n            \\\"season_created\\\", \\\"season_started\\\", \\\"match_started\\\", \\\"match_completed\\\",\\n            \\\"match_day_saved\\\", \\\"match_day_discarded\\\", \\\"season_ended\\\", \\\"season_cancelled\\\",\\n            \\\"empty_season_deleted\\\", \\\"fixture_pairing_selected\\\", \\\"match_reversed\\\", \\\"match_corrected\\\", \\\"staff_permissions_changed\\\"\\n          ]\\n          && request.resource.data.label is string\\n          && request.resource.data.label.size() <= 100\\n          && request.resource.data.details is string\\n          && request.resource.data.details.size() <= 500\\n          && request.resource.data.actorName is string\\n          && request.resource.data.actorName.size() <= 100;\\n\\n        allow update, delete: if false;\\n      }\\n\\n      match /seasons/{seasonId} {\\n        function validUnplayedSeasonCancellation() {\\n          let venuePath =\\n            /databases/$(database)/documents/leagueVenues/$(venueId);\\n          let season = get(venuePath).data.league.activeSeason;\\n          let archive = request.resource.data;\\n          return archive.status == \\\"cancelled\\\"\\n            && season.id == seasonId\\n            && season.status == \\\"active\\\"\\n            && season.get(\\\"results\\\", []).size() == 0\\n            && season.get(\\\"matchDayHistory\\\", []).size() == 0\\n            && season.get(\\\"allEvents\\\", []).size() == 0\\n            && season.get(\\\"currentEvents\\\", []).size() == 0\\n            && season.get(\\\"liveMatches\\\", {}).keys().size() == 0\\n            && !exists(\\n              /databases/$(database)/documents/leagueVenues/$(venueId)/seasons/$(seasonId)/matches/current\\n            )\\n            && archive.diff(season).affectedKeys().hasOnly([\\n              \\\"status\\\", \\\"registrationOpen\\\", \\\"cancellationReason\\\",\\n              \\\"endedAtMs\\\", \\\"endedByUid\\\"\\n            ])\\n            && archive.registrationOpen == false\\n            && archive.cancellationReason is string\\n            && archive.cancellationReason.size() >= 10\\n            && archive.cancellationReason.size() <= 500\\n            && archive.endedAtMs is int\\n            && getAfter(venuePath).data.league.activeSeason.id != seasonId\\n            && getAfter(venuePath).data.league.activeSeason.previousSeasonId == seasonId;\\n        }\\n        allow read: if true;\\n        allow create: if isSignedIn()\\n          && !isCameraSession()\\n          && fieldStaffHasPower(\\\"endSeason\\\")\\n          && request.resource.data.id == seasonId\\n          && (\\n            request.resource.data.status == \\\"completed\\\"\\n            || validUnplayedSeasonCancellation()\\n          )\\n          && request.resource.data.endedByUid == request.auth.uid;\\n        allow update: if false;\\n        allow delete: if isSignedIn()\\n          && !isCameraSession()\\n          && get(\\n            /databases/$(database)/documents/leagueVenues/$(venueId)\\n          ).data.ownerUid == request.auth.uid\\n          && get(\\n            /databases/$(database)/documents/leagueVenues/$(venueId)\\n          ).data.league.activeSeason.previousSeasonId == seasonId\\n          && get(\\n            /databases/$(database)/documents/leagueVenues/$(venueId)\\n          ).data.league.activeSeason.get(\\\"clubIds\\\", []).size() == 0\\n          && get(\\n            /databases/$(database)/documents/leagueVenues/$(venueId)\\n          ).data.league.activeSeason.get(\\\"fixtures\\\", []).size() == 0\\n          && get(\\n            /databases/$(database)/documents/leagueVenues/$(venueId)\\n          ).data.league.activeSeason.get(\\\"results\\\", []).size() == 0\\n          && get(\\n            /databases/$(database)/documents/leagueVenues/$(venueId)\\n          ).data.league.activeSeason.get(\\\"allEvents\\\", []).size() == 0\\n          && get(\\n            /databases/$(database)/documents/leagueVenues/$(venueId)\\n          ).data.league.activeSeason.get(\\\"matchDayHistory\\\", []).size() == 0\\n          && get(\\n            /databases/$(database)/documents/leagueVenues/$(venueId)\\n          ).data.league.activeSeason.get(\\\"currentEvents\\\", []).size() == 0\\n          && get(\\n            /databases/$(database)/documents/leagueVenues/$(venueId)\\n          ).data.league.activeSeason.get(\\\"invitations\\\", {}).keys().size() == 0\\n          && get(\\n            /databases/$(database)/documents/leagueVenues/$(venueId)\\n          ).data.league.activeSeason.get(\\\"liveMatches\\\", {}).keys().size() == 0\\n          && !exists(\\n            /databases/$(database)/documents/leagueVenues/$(venueId)/seasons/$(get(\\n              /databases/$(database)/documents/leagueVenues/$(venueId)\\n            ).data.league.activeSeason.id)/matches/current\\n          )\\n          && getAfter(\\n            /databases/$(database)/documents/leagueVenues/$(venueId)\\n          ).data.league.activeSeason.id == seasonId\\n          && getAfter(\\n            /databases/$(database)/documents/leagueVenues/$(venueId)\\n          ).data.league.activeSeason.status == \\\"active\\\";\\n      }\\n\\n      match /seasons/{seasonId}/matches/{matchId} {\\n        allow read: if true;\\n\\n        allow create: if activeFieldOperatorForSeason(seasonId)\\n          && request.resource.data.venueId == venueId\\n          && request.resource.data.seasonId == seasonId\\n          && request.resource.data.status == \\\"live\\\"\\n          && datedFieldMatchCanStart(seasonId)\\n          && paidFieldStartApproved(seasonId)\\n          && (matchId == \\\"current\\\" || newFieldFixtureDocument(seasonId, matchId));\\n\\n        allow update: if matchId == \\\"current\\\"\\n          && activeFieldOperatorForSeason(seasonId)\\n          && (resource.data.get(\\\"boothVersion\\\", 0) != 1\\n            || (resource.data.status == \\\"completed\\\" && request.resource.data.status == \\\"live\\\"))\\n          && resource.data.venueId == venueId\\n          && resource.data.seasonId == seasonId\\n          && request.resource.data.venueId == venueId\\n          && request.resource.data.seasonId == seasonId\\n          && (\\n            (request.resource.data.fixtureId == resource.data.fixtureId\\n              && !(resource.data.status == \\\"completed\\\"\\n                && request.resource.data.status == \\\"live\\\")\\n              && request.resource.data.get(\\\"startApprovalId\\\", \\\"\\\")\\n                == resource.data.get(\\\"startApprovalId\\\", \\\"\\\")\\n              && request.resource.data.get(\\\"paidSquads\\\", {})\\n                == resource.data.get(\\\"paidSquads\\\", {})\\n              && request.resource.data.get(\\\"fixtureIndex\\\", -1)\\n                == resource.data.get(\\\"fixtureIndex\\\", -1)\\n              && request.resource.data.get(\\\"matchDayIndex\\\", -1)\\n                == resource.data.get(\\\"matchDayIndex\\\", -1))\\n            || (\\n              resource.data.status == \\\"completed\\\"\\n              && request.resource.data.status == \\\"live\\\"\\n              && request.resource.data.startedByUid == request.auth.uid\\n              && datedFieldMatchCanStart(seasonId)\\n              && paidFieldStartApproved(seasonId)\\n            )\\n          );\\n\\n        allow delete: if matchId == \\\"current\\\"\\n          && activeFieldOperatorForSeason(seasonId)\\n          && !(resource.data.get(\\\"boothVersion\\\", 0) == 1 && resource.data.status == \\\"live\\\");\\n      }\\n\\n      match /seasons/{seasonId}/cameraRequests/{requestId} {\\n        function currentLiveMatch() {\\n          let fixtureId = request.method == \\\"create\\\" ? request.resource.data.fixtureId : resource.data.fixtureId;\\n          let season = get(/databases/$(database)/documents/leagueVenues/$(venueId)).data.league.activeSeason;\\n          let matchId = season.get(\\\"liveMatches\\\", {}).get(fixtureId, {}).get(\\\"liveDocumentId\\\", \\\"current\\\");\\n          return get(\\n            /databases/$(database)/documents/leagueVenues/$(venueId)/seasons/$(seasonId)/matches/$(matchId)\\n          ).data;\\n        }\\n\\n        allow read: if isSignedIn()\\n          && !isCameraSession()\\n          && (\\n            activeFieldOperatorForSeason(seasonId)\\n            || resource.data.requestedByUid == request.auth.uid\\n          );\\n\\n        allow create: if isSignedIn()\\n          && !isCameraSession()\\n          && requestId ==\\n            request.resource.data.fixtureId + \\\"__\\\" + request.auth.uid\\n          && request.resource.data.keys().hasOnly([\\n            \\\"venueId\\\", \\\"seasonId\\\", \\\"fixtureId\\\",\\n            \\\"requestedByUid\\\", \\\"requesterName\\\", \\\"status\\\", \\\"requestedAtMs\\\"\\n          ])\\n          && request.resource.data.venueId == venueId\\n          && request.resource.data.seasonId == seasonId\\n          && request.resource.data.requestedByUid == request.auth.uid\\n          && request.resource.data.requesterName is string\\n          && request.resource.data.requesterName.size() <= 80\\n          && request.resource.data.status == \\\"pending\\\"\\n          && currentLiveMatch().status == \\\"live\\\"\\n          && currentLiveMatch().fixtureId ==\\n            request.resource.data.fixtureId;\\n\\n        allow update: if (\\n          isSignedIn()\\n          && !isCameraSession()\\n          && resource.data.requestedByUid == request.auth.uid\\n          && resource.data.status != \\\"pending\\\"\\n          && currentLiveMatch().status == \\\"live\\\"\\n          && currentLiveMatch().fixtureId == resource.data.fixtureId\\n          && request.resource.data.keys().hasOnly([\\n            \\\"venueId\\\", \\\"seasonId\\\", \\\"fixtureId\\\",\\n            \\\"requestedByUid\\\", \\\"requesterName\\\", \\\"status\\\", \\\"requestedAtMs\\\"\\n          ])\\n          && request.resource.data.venueId == resource.data.venueId\\n          && request.resource.data.seasonId == resource.data.seasonId\\n          && request.resource.data.fixtureId == resource.data.fixtureId\\n          && request.resource.data.requestedByUid == request.auth.uid\\n          && request.resource.data.requesterName is string\\n          && request.resource.data.requesterName.size() <= 80\\n          && request.resource.data.status == \\\"pending\\\"\\n          && request.resource.data.requestedAtMs > resource.data.requestedAtMs\\n        ) || (\\n          activeFieldOperatorForSeason(seasonId)\\n          && currentLiveMatch().status == \\\"live\\\"\\n          && currentLiveMatch().fixtureId == resource.data.fixtureId\\n          && currentLiveMatch().liveMatchController.uid == request.auth.uid\\n          && resource.data.status == \\\"pending\\\"\\n          && request.resource.data.diff(resource.data)\\n            .affectedKeys().hasOnly([\\n              \\\"status\\\", \\\"approvedByUid\\\", \\\"decidedAtMs\\\"\\n            ])\\n          && request.resource.data.status in [\\\"approved\\\", \\\"denied\\\"]\\n          && request.resource.data.approvedByUid == request.auth.uid\\n        );\\n\\n        allow delete: if false;\\n      }\\n\\n      match /seasons/{seasonId}/goalkeeperRestrictions/{clubId} {\\n        allow read: if isSignedIn();\\n\\n        allow create, update: if activeFieldOperatorForSeason(seasonId)\\n          && request.resource.data.clubId == clubId;\\n\\n        allow delete: if false;\\n      }\\n\\n      match /video_highlights/{matchId} {\\n        function fieldVideoWriter() {\\n          let seasonId = get(\\n            /databases/$(database)/documents/leagueVenues/$(venueId)\\n          ).data.league.activeSeason.id;\\n          return matchId.matches(\u0027^venue__\u0027 + venueId + \u0027__.*\u0027)\\n            && activeFieldOperatorForSeason(seasonId);\\n        }\\n\\n        allow read: if true;\\n        allow create, update, delete:\\n          if cameraCanAccessVenueMatch(venueId, matchId)\\n          || fieldVideoWriter();\\n\\n        match /{document=**} {\\n          allow read: if true;\\n          allow create, update, delete:\\n            if cameraCanAccessVenueMatch(venueId, matchId)\\n            || fieldVideoWriter();\\n        }\\n      }\\n\\n      match /newsStories/{storyId} {\\n        allow read: if true;\\n        allow create, update, delete: if activeFieldAdministrator();\\n      }\\n\\n      match /newsPolls/{pollId} {\\n        allow read: if true;\\n        allow create, update, delete: if activeFieldAdministrator();\\n      }\\n\\n      match /newsPollVotes/{voteId} {\\n        allow read: if true;\\n        allow create, update: if isSignedIn()\\n          && !isCameraSession()\\n          && request.resource.data.voterId == request.auth.uid\\n          && voteId == request.resource.data.pollId + \\\"__\\\" + request.auth.uid;\\n        allow delete: if isSignedIn() && !isCameraSession()\\n          && resource.data.voterId == request.auth.uid\\n          && voteId == resource.data.pollId + \\\"__\\\" + request.auth.uid;\\n      }\\n\\n      // Field chat participation points to an existing Club member record.\\n      // The pointer itself confers no access unless that record and the\\n      // Field\u0027s current season still qualify on every request.\\n      function chatVenue() {\\n        return get(\\n          /databases/$(database)/documents/leagueVenues/$(venueId)\\n        ).data;\\n      }\\n\\n      function chatStaffPath(uid) {\\n        return /databases/$(database)/documents/leagueVenues/$(venueId)/staff/$(uid);\\n      }\\n\\n      function chatParticipantPath(uid) {\\n        return /databases/$(database)/documents/leagueVenues/$(venueId)/chatParticipants/$(uid);\\n      }\\n\\n      function chatRestrictionPath(uid) {\\n        return /databases/$(database)/documents/leagueVenues/$(venueId)/chatRestrictions/$(uid);\\n      }\\n\\n      function chatClubPath(clubId) {\\n        return /databases/$(database)/documents/clubs/$(clubId);\\n      }\\n\\n      function chatMemberPath(clubId, memberId) {\\n        return /databases/$(database)/documents/clubs/$(clubId)/members/$(memberId);\\n      }\\n\\n      function chatActiveClubMember(clubId, memberId) {\\n        let memberPath = chatMemberPath(clubId, memberId);\\n        return isSignedIn()\\n          && !isCameraSession()\\n          && clubId is string\\n          && memberId is string\\n          && clubId.size() > 0\\n          && memberId.size() > 0\\n          && exists(\\n            /databases/$(database)/documents/clubFieldMemberships/$(clubId)\\n          )\\n          && get(\\n            /databases/$(database)/documents/clubFieldMemberships/$(clubId)\\n          ).data.status == \\\"active\\\"\\n          && get(\\n            /databases/$(database)/documents/clubFieldMemberships/$(clubId)\\n          ).data.venueId == venueId\\n          && request.auth.token.get(\\\"email_verified\\\", false) == true\\n          && exists(memberPath)\\n          && get(memberPath).data.get(\\\"status\\\", \\\"\\\") == \\\"active\\\"\\n          && get(memberPath).data.get(\\\"email\\\", \\\"\\\") ==\\n            request.auth.token.get(\\\"email\\\", \\\"\\\")\\n          && request.auth.token.get(\\\"email\\\", \\\"\\\") != \\\"\\\"\\n          && get(memberPath).data.get(\\\"uid\\\", request.auth.uid) ==\\n            request.auth.uid;\\n      }\\n\\n      function chatClubParticipant() {\\n        let participantPath = chatParticipantPath(request.auth.uid);\\n        return isSignedIn()\\n          && !isCameraSession()\\n          && exists(participantPath)\\n          && chatActiveClubMember(\\n            get(participantPath).data.clubId,\\n            get(participantPath).data.memberId\\n          );\\n      }\\n\\n      function chatActiveStaff() {\\n        let staffPath = chatStaffPath(request.auth.uid);\\n        return isSignedIn()\\n          && !isCameraSession()\\n          && (\\n            chatVenue().ownerUid == request.auth.uid\\n            || (\\n              exists(staffPath)\\n              && get(staffPath).data.status == \\\"active\\\"\\n            )\\n          );\\n      }\\n\\n      function chatAdministrator() {\\n        let staffPath = chatStaffPath(request.auth.uid);\\n        return isSignedIn()\\n          && !isCameraSession()\\n          && (\\n            chatVenue().ownerUid == request.auth.uid\\n            || (\\n              exists(staffPath)\\n              && get(staffPath).data.status == \\\"active\\\"\\n              && get(staffPath).data.isAdministrator == true\\n            )\\n          );\\n      }\\n\\n      function chatCanRead() {\\n        return chatActiveStaff() || chatClubParticipant();\\n      }\\n\\n      function chatCanPost() {\\n        return chatCanRead()\\n          && (\\n            !exists(chatRestrictionPath(request.auth.uid))\\n            || get(chatRestrictionPath(request.auth.uid)).data.muted != true\\n          );\\n      }\\n\\n      function chatUsesClubIdentity() {\\n        return request.resource.data.get(\\\"senderRole\\\", \\\"\\\") == \\\"club_member\\\";\\n      }\\n\\n      function chatSelectedIdentityIsValid() {\\n        return chatUsesClubIdentity()\\n          ? chatClubParticipant()\\n          : chatActiveStaff();\\n      }\\n\\n      function chatActorName() {\\n        let staffPath = chatStaffPath(request.auth.uid);\\n        let participantPath = chatParticipantPath(request.auth.uid);\\n        return !chatUsesClubIdentity()\\n          ? (\\n              exists(staffPath)\\n                ? get(staffPath).data.get(\\\"fullName\\\", \\\"\\\")\\n                : request.auth.token.get(\\\"email\\\", \\\"\\\")\\n            )\\n          : get(chatMemberPath(\\n              get(participantPath).data.clubId,\\n              get(participantPath).data.memberId\\n            )).data.get(\\\"fullName\\\", \\\"\\\");\\n      }\\n\\n      function chatActorRole() {\\n        let staffPath = chatStaffPath(request.auth.uid);\\n        return !chatUsesClubIdentity()\\n          ? (\\n              exists(staffPath)\\n                ? get(staffPath).data.get(\\\"role\\\", \\\"field_manager\\\")\\n                : \\\"field_manager\\\"\\n            )\\n          : \\\"club_member\\\";\\n      }\\n\\n      function chatActorClubId() {\\n        return !chatUsesClubIdentity()\\n          ? \\\"\\\"\\n          : get(chatParticipantPath(request.auth.uid)).data.clubId;\\n      }\\n\\n      function chatActorClubName() {\\n        let clubId = chatActorClubId();\\n        return clubId == \\\"\\\"\\n          ? \\\"\\\"\\n          : get(chatClubPath(clubId)).data.get(\\\"name\\\", clubId);\\n      }\\n\\n      match /chatParticipants/{participantUid} {\\n        allow get: if isSignedIn()\\n          && !isCameraSession()\\n          && (\\n            participantUid == request.auth.uid\\n            || chatAdministrator()\\n          );\\n        allow list: if chatAdministrator();\\n\\n        allow create, update: if isSignedIn()\\n          && !isCameraSession()\\n          && participantUid == request.auth.uid\\n          && request.resource.data.keys().hasOnly([\\\"clubId\\\", \\\"memberId\\\"])\\n          && request.resource.data.keys().hasAll([\\\"clubId\\\", \\\"memberId\\\"])\\n          && chatActiveClubMember(\\n            request.resource.data.clubId,\\n            request.resource.data.memberId\\n          );\\n        allow delete: if participantUid == request.auth.uid\\n          || chatAdministrator();\\n      }\\n\\n      match /chatRestrictions/{targetUid} {\\n        allow get: if chatCanRead()\\n          && (\\n            targetUid == request.auth.uid\\n            || chatAdministrator()\\n          );\\n        allow list: if chatAdministrator();\\n        allow create, update: if chatAdministrator()\\n          && request.resource.data.keys().hasOnly([\\n            \\\"uid\\\", \\\"muted\\\", \\\"reason\\\", \\\"updatedAt\\\"\\n          ])\\n          && request.resource.data.keys().hasAll([\\n            \\\"uid\\\", \\\"muted\\\", \\\"reason\\\", \\\"updatedAt\\\"\\n          ])\\n          && request.resource.data.uid == targetUid\\n          && request.resource.data.muted is bool\\n          && request.resource.data.reason is string\\n          && request.resource.data.reason.size() <= 300\\n          && request.resource.data.updatedAt == request.time;\\n        allow delete: if chatAdministrator();\\n      }\\n\\n      match /chatMessages/{messageId} {\\n        allow read: if chatCanRead();\\n\\n        allow create: if isSignedIn()\\n          && !isCameraSession()\\n          && chatSelectedIdentityIsValid()\\n          && (\\n            !exists(chatRestrictionPath(request.auth.uid))\\n            || get(chatRestrictionPath(request.auth.uid)).data.muted != true\\n          )\\n          && request.resource.data.keys().hasOnly([\\n            \\\"text\\\", \\\"senderUid\\\", \\\"senderName\\\", \\\"senderRole\\\",\\n            \\\"clubId\\\", \\\"clubName\\\", \\\"createdAt\\\", \\\"createdAtMs\\\",\\n            \\\"replyToId\\\", \\\"replyToSenderName\\\", \\\"replyToText\\\",\\n            \\\"reactionsByUser\\\", \\\"attachment\\\"\\n          ])\\n          && request.resource.data.keys().hasAll([\\n            \\\"text\\\", \\\"senderUid\\\", \\\"senderName\\\", \\\"senderRole\\\",\\n            \\\"clubId\\\", \\\"clubName\\\", \\\"createdAt\\\", \\\"createdAtMs\\\",\\n            \\\"reactionsByUser\\\"\\n          ])\\n          && request.resource.data.senderUid == request.auth.uid\\n          && request.resource.data.senderName == chatActorName()\\n          && request.resource.data.senderName is string\\n          && request.resource.data.senderName.size() > 0\\n          && request.resource.data.senderName.size() <= 100\\n          && request.resource.data.senderRole == chatActorRole()\\n          && request.resource.data.clubId == chatActorClubId()\\n          && request.resource.data.clubName == chatActorClubName()\\n          && request.resource.data.text is string\\n          && request.resource.data.text.size() > 0\\n          && request.resource.data.text.size() <= 2000\\n          && request.resource.data.createdAt == request.time\\n          && request.resource.data.createdAtMs is int\\n          && request.resource.data.reactionsByUser == {}\\n          && request.resource.data.get(\\\"replyToId\\\", \\\"\\\") is string\\n          && request.resource.data.get(\\\"replyToId\\\", \\\"\\\").size() <= 120\\n          && request.resource.data.get(\\\"replyToSenderName\\\", \\\"\\\") is string\\n          && request.resource.data.get(\\\"replyToSenderName\\\", \\\"\\\").size() <= 100\\n          && request.resource.data.get(\\\"replyToText\\\", \\\"\\\") is string\\n          && request.resource.data.get(\\\"replyToText\\\", \\\"\\\").size() <= 300\\n          && (\\n            !(\\\"attachment\\\" in request.resource.data)\\n            || (\\n              request.resource.data.attachment is map\\n              && request.resource.data.attachment\\n                .keys().hasOnly([\\n                  \\\"venueId\\\",\\n                  \\\"clipId\\\",\\n                  \\\"matchId\\\",\\n                  \\\"title\\\",\\n                  \\\"mediaUrl\\\", \\\"kind\\\"\\n                ])\\n              && request.resource.data.attachment\\n                .keys().hasAll([\\n                  \\\"venueId\\\",\\n                  \\\"clipId\\\",\\n                  \\\"matchId\\\",\\n                  \\\"title\\\",\\n                  \\\"mediaUrl\\\"\\n                ])\\n              && request.resource.data.attachment\\n                .venueId == venueId\\n              && request.resource.data.attachment\\n                .clipId is string\\n              && request.resource.data.attachment\\n                .clipId.size() > 0\\n              && request.resource.data.attachment\\n                .clipId.size() <= 200\\n              && request.resource.data.attachment\\n                .matchId is string\\n              && request.resource.data.attachment\\n                .matchId.size() <= 300\\n              && request.resource.data.attachment\\n                .title is string\\n              && request.resource.data.attachment\\n                .title.size() <= 160\\n              && request.resource.data.attachment\\n                .mediaUrl is string\\n              && request.resource.data.attachment\\n                .mediaUrl.size() <= 8000\\n              && request.resource.data.attachment\\n                .mediaUrl.matches(\\\"https://.*\\\")\\n              && request.resource.data.attachment.get(\\\"kind\\\", \\\"highlight\\\") in [\\\"highlight\\\", \\\"formation\\\"]\\n              && (request.resource.data.attachment.get(\\\"kind\\\", \\\"highlight\\\") != \\\"formation\\\"\\n                || request.resource.data.attachment.mediaUrl.matches(\\\"https://firebasestorage.googleapis.com/v0/b/[^/]+/o/leagueVenues%2F\\\" + venueId + \\\"%2FchatImages%2F\\\" + request.auth.uid + \\\"%2F.*\\\"))\\n            )\\n          );\\n\\n        allow update: if chatCanPost()\\n          && request.resource.data.diff(resource.data)\\n            .affectedKeys().hasOnly([\\\"reactionsByUser\\\"])\\n          && request.resource.data.reactionsByUser is map\\n          && request.resource.data.reactionsByUser\\n            .diff(resource.data.get(\\\"reactionsByUser\\\", {}))\\n            .affectedKeys().hasOnly([request.auth.uid])\\n          && request.resource.data.reactionsByUser\\n            .get(request.auth.uid, \\\"\\\") in [\\n              \\\"\\\", \\\"\\u26bd\\\", \\\"\\ud83d\\udd25\\\", \\\"\\ud83e\\udde4\\\", \\\"\\ud83d\\udc4f\\\", \\\"\\ud83d\\ude02\\\",\\n              \\\"\\u2764\\ufe0f\\\", \\\"\\ud83d\\udc4d\\\", \\\"\\ud83d\\udc4e\\\", \\\"\\ud83d\\ude29\\\", \\\"\\ud83e\\udd2f\\\"\\n            ];\\n\\n        allow delete: if chatAdministrator();\\n      }\\n\\n      match /staffPermissions/{staffUid} {\\n        function creator() {\\n          return isSignedIn() && !isCameraSession()\\n            && get(\\n              /databases/$(database)/documents/leagueVenues/$(venueId)\\n            ).data.ownerUid == request.auth.uid;\\n        }\\n        allow read: if isSignedIn() && !isCameraSession()\\n          && (staffUid == request.auth.uid || creator());\\n        allow create, update: if creator()\\n          && request.resource.data.keys().hasOnly([\\n            \\\"uid\\\", \\\"endMatchDay\\\", \\\"endSeason\\\", \\\"updatedByUid\\\", \\\"updatedAt\\\"\\n          ])\\n          && request.resource.data.uid == staffUid\\n          && request.resource.data.endMatchDay is bool\\n          && request.resource.data.endSeason is bool\\n          && request.resource.data.updatedByUid == request.auth.uid\\n          && request.resource.data.updatedAt == request.time\\n          && exists(\\n            /databases/$(database)/documents/leagueVenues/$(venueId)/staff/$(staffUid)\\n          )\\n          && get(\\n            /databases/$(database)/documents/leagueVenues/$(venueId)/staff/$(staffUid)\\n          ).data.status == \\\"active\\\"\\n          && get(\\n            /databases/$(database)/documents/leagueVenues/$(venueId)/staff/$(staffUid)\\n          ).data.uid == staffUid;\\n        allow delete: if creator();\\n      }\\n\\n      match /staff/{staffUid} {\\n        function validStaffRole() {\\n          return request.resource.data.role in [\\n            \\\"field_manager\\\",\\n            \\\"assistant_manager\\\",\\n            \\\"field_assistant\\\",\\n            \\\"referee\\\",\\n            \\\"other_staff\\\"\\n          ];\\n        }\\n\\n        function validPermanentStaffRole() {\\n          return request.resource.data.role in [\\n            \\\"field_manager\\\",\\n            \\\"assistant_manager\\\",\\n            \\\"field_assistant\\\",\\n            \\\"other_staff\\\"\\n          ];\\n        }\\n\\n        function registeredLegacyCreator() {\\n          let venue =\\n            getAfter(\\n              /databases/$(database)/documents/leagueVenues/$(venueId)\\n            ).data;\\n\\n          return isSignedIn()\\n            && (\\n              venue.get(\\\"ownerUid\\\", \\\"\\\") == request.auth.uid\\n              || venue.get(\\\"createdByUid\\\", \\\"\\\") == request.auth.uid\\n              || (\\n                request.auth.token.email != null\\n                && (\\n                  venue.get(\\\"createdByEmail\\\", \\\"\\\")\\n                    == request.auth.token.email\\n                  || venue.get(\\\"ownerEmail\\\", \\\"\\\")\\n                    == request.auth.token.email\\n                  || request.auth.token.email\\n                    in venue.get(\\\"adminEmails\\\", [])\\n                )\\n              )\\n            );\\n        }\\n\\n        function validApprovedStaffClaim() {\\n          let requestId =\\n            request.resource.data.claimedFromRequestId;\\n          let requestPath =\\n            /databases/$(database)/documents/leagueVenues/$(venueId)/staff/$(requestId);\\n\\n          return exists(requestPath)\\n            && get(requestPath).data.status == \\\"active\\\"\\n            && get(requestPath).data.email\\n               == request.auth.token.email\\n            && get(requestPath).data.role\\n               == request.resource.data.role\\n            && get(requestPath).data.isAdministrator\\n               == request.resource.data.isAdministrator;\\n        }\\n\\n        allow read: if isSignedIn();\\n\\n        allow create: if isSignedIn()\\n                      && getAfter(/databases/$(database)/documents/leagueVenues/$(venueId)).data.get(\\\"deleted\\\", false) != true\\n                      && getAfter(/databases/$(database)/documents/leagueVenues/$(venueId)).data.get(\\\"status\\\", \\\"\\\") != \\\"deleted\\\"\\n                      && !isCameraSession()\\n                      && validStaffRole()\\n                      && (\\n                        (\\n                          request.resource.data.uid == staffUid\\n                          && request.resource.data.requestId == staffUid\\n                          && request.resource.data.requestedByUid\\n                             == request.auth.uid\\n                          && request.auth.token.email != null\\n                          && request.resource.data.email\\n                             == request.auth.token.email\\n                          && request.resource.data.status == \\\"pending\\\"\\n                          && request.resource.data.isAdministrator == false\\n                          && request.resource.data.isCreator == false\\n                        )\\n                        || (\\n                          staffUid == request.auth.uid\\n                          && request.resource.data.uid\\n                             == request.auth.uid\\n                          && request.resource.data.status == \\\"active\\\"\\n                          && request.resource.data.isCreator == false\\n                          && validApprovedStaffClaim()\\n                        )\\n                        || (\\n                          staffUid == request.auth.uid\\n                          && request.resource.data.uid\\n                             == request.auth.uid\\n                          && registeredLegacyCreator()\\n                          && validPermanentStaffRole()\\n                          && request.resource.data.status\\n                             == \\\"active\\\"\\n                          && request.resource.data.isAdministrator\\n                             == true\\n                          && request.resource.data.isCreator\\n                             == true\\n                        )\\n                      );\\n\\n        allow update: if isSignedIn()\\n                      && !isCameraSession()\\n                      && (\\n                        (\\n                          staffUid == request.auth.uid\\n                          && registeredLegacyCreator()\\n                          && validPermanentStaffRole()\\n                          && request.resource.data.uid\\n                             == request.auth.uid\\n                          && request.resource.data.status\\n                             == \\\"active\\\"\\n                          && request.resource.data.isAdministrator\\n                             == true\\n                          && request.resource.data.isCreator\\n                             == true\\n                        )\\n                        || (\\n                          resource.data.status == \\\"pending\\\"\\n                          && resource.data.isCreator == false\\n                          && request.resource.data.uid\\n                             == resource.data.uid\\n                          && request.resource.data.isCreator == false\\n                          && validStaffRole()\\n                          && request.resource.data.status in [\\n                            \\\"active\\\",\\n                            \\\"rejected\\\"\\n                          ]\\n                          && request.resource.data.isAdministrator\\n                             == (\\n                               request.resource.data.status == \\\"active\\\"\\n                               && request.resource.data.role != \\\"referee\\\"\\n                             )\\n                          && activeFieldAdministrator()\\n                        )\\n                        || (\\n                          resource.data.status == \\\"active\\\"\\n                          && resource.data.isCreator == false\\n                          && resource.data.email\\n                             == request.auth.token.email\\n                          && request.resource.data.status == \\\"claimed\\\"\\n                          && request.resource.data.role\\n                             == resource.data.role\\n                          && request.resource.data.email\\n                             == resource.data.email\\n                          && request.resource.data.isAdministrator\\n                             == resource.data.isAdministrator\\n                          && request.resource.data.claimedByUid\\n                             == request.auth.uid\\n                        )\\n                      );\\n\\n        allow delete: if false;\\n      }\\n    }\\n\\n    // ---------------------------------------------------------\\n    // OFFICIAL CAMERA VIDEO-HIGHLIGHT DATA\\n    //\\n    // Camera may touch only the exact club + match encoded into\\n    // its Firebase custom token.\\n    // ---------------------------------------------------------\\n    match /clubs/{clubId}/video_highlights/{matchId}/{document=**} {\\n      allow read, write:\\n        if cameraCanAccessMatch(clubId, matchId);\\n    }\\n\\n    // ---------------------------------------------------------\\n    // PRACTICE CONTROL PLANE\\n    //\\n    // Persistent entitlement/accounting records.\\n    // Browser clients may read only their own entitlement.\\n    // All writes are server-owned.\\n    // ---------------------------------------------------------\\n    match /practiceControl/{clubId}/weeks/{weekKey}/entitlements/{userId} {\\n      allow read: if isCurrentUser(userId);\\n      allow write: if false;\\n    }\\n\\n    // Transfer ledger is server-owned.\\n    match /practiceControl/{clubId}/weeks/{weekKey}/transfers/{transferId} {\\n      allow read, write: if false;\\n    }\\n\\n    // Deny any other direct client access beneath practiceControl.\\n    match /practiceControl/{document=**} {\\n      allow read, write: if false;\\n    }\\n\\n    // ---------------------------------------------------------\\n    // PRACTICE SESSION CONTROL RECORDS\\n    //\\n    // A user may inspect only their own authoritative session.\\n    // Creation/update/deletion is server-owned.\\n    // ---------------------------------------------------------\\n    match /practiceSessions/{sessionId} {\\n      allow read: if isSignedIn()\\n                  && resource.data.userId == request.auth.uid;\\n      allow write: if false;\\n    }\\n\\n    // ---------------------------------------------------------\\n    // DISPOSABLE PRACTICE FOOTBALL DATA\\n    //\\n    // A Practice sandbox is usable only by the Firebase user who\\n    // owns the authoritative, active, unexpired Practice session.\\n    //\\n    // All football records here are disposable. Deletes are hard\\n    // deletes; no soft-delete lifecycle is required.\\n    // ---------------------------------------------------------\\n\\n    function hasActivePracticeSession(clubId, sessionId) {\\n      let sessionPath =\\n        /databases/$(database)/documents/practiceSessions/$(sessionId);\\n\\n      return isSignedIn()\\n             && exists(sessionPath)\\n             && get(sessionPath).data.userId == request.auth.uid\\n             && get(sessionPath).data.clubId == clubId\\n             && get(sessionPath).data.status == \\\"active\\\"\\n             && request.time < get(sessionPath).data.expiresAt;\\n    }\\n\\n    match /sandboxes/practice/clubs/{clubId}/sessions/{sessionId}/{document=**} {\\n      allow read, write:\\n        if hasActivePracticeSession(clubId, sessionId);\\n    }\\n\\n    // Everything else under sandboxes remains closed.\\n    match /sandboxes/{document=**} {\\n      allow read, write: if false;\\n    }\\n\\n    // ---------------------------------------------------------\\n    // TEMPORARY LEGACY BOOTSTRAP\\n    //\\n    // Preserve existing signed-in access for all non-Practice\\n    // top-level namespaces while FANM continues its migration.\\n    //\\n    // IMPORTANT:\\n    // Recursive wildcard matches are ORed with other matches.\\n    // Therefore protected Practice roots are excluded here.\\n    // ---------------------------------------------------------\\n    match /{topLevel}/{document=**} {\\n      allow read, write: if isSignedIn()\\n                         && !isCameraSession()\\n                         && topLevel != \\\"practiceControl\\\"\\n                         && topLevel != \\\"practiceSessions\\\"\\n                         && topLevel != \\\"sandboxes\\\"\\n                         && topLevel != \\\"clubs\\\"\\n                         && !(topLevel in [\\\"clubAuthorityRequests\\\", \\\"clubAuthorityGrants\\\", \\\"clubAuthorityVerifiers\\\", \\\"clubAuthorityInbox\\\", \\\"clubAuthorityCommunityInbox\\\", \\\"clubAuthorityAudit\\\", \\\"clubAuthorityLimits\\\", \\\"clubAuthorityReminders\\\", \\\"clubMerchantConnections\\\", \\\"clubMerchantAudit\\\"])\\n                         && topLevel != \\\"leagueVenues\\\";\\n    }\\n  }\\n}\\n\", \"storage.rules\": \"rules_version = \u00272\u0027;\\n\\nservice firebase.storage {\\n  match /b/{bucket}/o {\\n    function signedIn() {\\n      return request.auth != null;\\n    }\\n\\n    function isVideo() {\\n      return request.resource.contentType.matches(\u0027video/.*\u0027);\\n    }\\n\\n    function isReasonableSize() {\\n      return request.resource.size < 60 * 1024 * 1024;\\n    }\\n\\n    // ---------------------------------------------------------\\n    // OFFICIAL CAMERA SESSION\\n    //\\n    // Camera credentials are issued by the FANM server and bound\\n    // to exactly one Official match.\\n    // ---------------------------------------------------------\\n    function isCameraSession() {\\n      return signedIn()\\n             && request.auth.token.get(\\\"cameraSession\\\", false) == true\\n             && request.auth.token.get(\\\"dataScope\\\", \\\"\\\") == \\\"official\\\";\\n    }\\n\\n    function cameraCanAccessMatch(clubId, matchId) {\\n      return isCameraSession()\\n             && request.auth.token.clubId == clubId\\n             && request.auth.token.matchId == matchId;\\n    }\\n\\n    // ---------------------------------------------------------\\n    // LEGACY FANM VIDEO STORAGE\\n    //\\n    // Keep current browser/manual-upload compatibility temporarily.\\n    // Camera identities are explicitly excluded so they cannot avoid\\n    // the new club + match security boundary.\\n    // ---------------------------------------------------------\\n    match /video_highlights/{matchId}/raw/{source}/{fileName} {\\n      allow read: if signedIn();\\n\\n      allow write:\\n        if signedIn()\\n           && !isCameraSession()\\n           && isVideo()\\n           && isReasonableSize();\\n    }\\n\\n    match /video_highlights/{matchId}/{allPaths=**} {\\n      allow read: if signedIn();\\n    }\\n\\n    // ---------------------------------------------------------\\n    // CLUB-SCOPED OFFICIAL CAMERA STORAGE\\n    //\\n    // The server-issued camera credential and Storage path must\\n    // agree on BOTH clubId and matchId.\\n    // ---------------------------------------------------------\\n    match /clubs/{clubId}/video_highlights/{matchId}/raw/{source}/{fileName} {\\n      allow read: if signedIn();\\n\\n      // Camera identities remain locked to their server-authorized club + match.\\n      // Normal signed-in FANM users may upload manual highlights to club-scoped storage.\\n      allow create, update:\\n        if signedIn()\\n           && isVideo()\\n           && isReasonableSize()\\n           && (\\n             !isCameraSession()\\n             || cameraCanAccessMatch(clubId, matchId)\\n           );\\n\\n      // Normal authenticated FANM users may remove disposable camera footage.\\n      // Camera-session identities remain constrained to their own club + match.\\n      allow delete:\\n        if signedIn()\\n           && (\\n             !isCameraSession()\\n             || cameraCanAccessMatch(clubId, matchId)\\n           );\\n    }\\n\\n    match /clubs/{clubId}/video_highlights/{matchId}/{allPaths=**} {\\n      allow read: if signedIn();\\n    }\\n    function cameraCanAccessVenueMatch(venueId, matchId) {\\n      return isCameraSession()\\n             && request.auth.token.venueId == venueId\\n             && request.auth.token.matchId == matchId;\\n    }\\n\\n    match /leagueVenues/{venueId}/chatImages/{uid}/{imageName} {\\n      function canPostFormation() {\\n        let venue = firestore.get(/databases/(default)/documents/leagueVenues/$(venueId)).data;\\n        let staffPath = /databases/(default)/documents/leagueVenues/$(venueId)/staff/$(uid);\\n        let participantPath = /databases/(default)/documents/leagueVenues/$(venueId)/chatParticipants/$(uid);\\n        return venue.ownerUid == uid\\n          || (firestore.exists(staffPath) && firestore.get(staffPath).data.status == \\\"active\\\")\\n          || (firestore.exists(participantPath) && activeFormationClubMember(firestore.get(participantPath).data));\\n      }\\n      function activeFormationClubMember(participant) {\\n        let membership = firestore.get(/databases/(default)/documents/clubFieldMemberships/$(participant.clubId)).data;\\n        let member = firestore.get(/databases/(default)/documents/clubs/$(participant.clubId)/members/$(participant.memberId)).data;\\n        return membership.status == \\\"active\\\" && membership.venueId == venueId\\n          && member.status == \\\"active\\\"\\n          && (member.get(\\\"uid\\\", \\\"\\\") == uid || (member.get(\\\"email\\\", \\\"\\\") != \\\"\\\" && member.get(\\\"email\\\", \\\"\\\") == request.auth.token.get(\\\"email\\\", \\\"\\\")));\\n      }\\n      allow read: if signedIn();\\n      allow create: if signedIn() && request.auth.uid == uid\\n        && request.auth.token.get(\\\"email_verified\\\", false) == true\\n        && request.auth.token.get(\\\"cameraSession\\\", false) == false\\n        && imageName.matches(\\\"[A-Za-z0-9_-]+[.]png\\\")\\n        && request.resource.contentType == \\\"image/png\\\"\\n        && request.resource.size <= 1024 * 1024 && canPostFormation();\\n      allow update: if false;\\n      allow delete: if signedIn() && request.auth.uid == uid\\n        && request.auth.token.get(\\\"cameraSession\\\", false) == false;\\n    }\\n\\n    match /leagueVenues/{venueId}/video_highlights/{matchId}/raw/{source}/{fileName} {\\n      function fieldVideoWriter() {\\n        let venue = firestore.get(\\n          /databases/(default)/documents/leagueVenues/$(venueId)\\n        ).data;\\n        let staffPath =\\n          /databases/(default)/documents/leagueVenues/$(venueId)/staff/$(request.auth.uid);\\n        return signedIn()\\n          && !isCameraSession()\\n          && matchId.matches(\u0027^venue__\u0027 + venueId + \u0027__.*\u0027)\\n          && (\\n            venue.ownerUid == request.auth.uid\\n            || (\\n              firestore.exists(staffPath)\\n              && firestore.get(staffPath).data.status == \\\"active\\\"\\n              && (\\n                firestore.get(staffPath).data.isAdministrator == true\\n                || firestore.get(staffPath).data.role == \\\"referee\\\"\\n              )\\n            )\\n          );\\n      }\\n\\n      allow read: if signedIn();\\n      allow create, update: if isVideo()\\n        && isReasonableSize()\\n        && (\\n          cameraCanAccessVenueMatch(venueId, matchId)\\n          || fieldVideoWriter()\\n        );\\n      allow delete: if cameraCanAccessVenueMatch(venueId, matchId)\\n        || fieldVideoWriter();\\n    }\\n\\n    match /leagueVenues/{venueId}/branding/{fileName} {\\n      allow read: if true;\\n\\n      allow create, update:\\n        if signedIn()\\n           && !isCameraSession()\\n           && request.resource.contentType.matches(\u0027image/.*\u0027)\\n           && request.resource.size < 5 * 1024 * 1024\\n           && (\\n             firestore.get(\\n               /databases/(default)/documents/leagueVenues/$(venueId)\\n             ).data.ownerUid == request.auth.uid\\n             ||\\n             firestore.get(\\n               /databases/(default)/documents/leagueVenues/$(venueId)\\n             ).data.createdByUid == request.auth.uid\\n           );\\n    }\\n    // Applicant portraits before a Club record exists. Only the applicant may write.\\n    match /clubAuthorityPhotos/{uid}/{fileName} {\\n      allow read: if signedIn() && !isCameraSession() && request.auth.uid == uid;\\n      allow create: if resource == null && signedIn() && !isCameraSession() && request.auth.uid == uid\\n        && request.auth.token.email_verified == true\\n        && request.resource.metadata.ownerUid == uid\\n        && request.resource.contentType in [\\\"image/jpeg\\\",\\\"image/png\\\",\\\"image/webp\\\"]\\n        && request.resource.size < 5 * 1024 * 1024;\\n      allow update, delete: if false;\\n    }\\n\\n\\n  }\\n}\\n\", \"firebase.json\": \"{\\n  \\\"firestore\\\": {\\n    \\\"rules\\\": \\\"firestore.rules\\\"\\n  },\\n  \\\"storage\\\": {\\n    \\\"rules\\\": \\\"storage.rules\\\"\\n  },\\n  \\\"emulators\\\": {\\n    \\\"firestore\\\": {\\n      \\\"port\\\": 8187\\n    },\\n    \\\"storage\\\": {\\n      \\\"port\\\": 9297\\n    },\\n    \\\"ui\\\": {\\n      \\\"enabled\\\": false\\n    }\\n  }\\n}\\n\", \"signupRules.test.cjs\": \"const test=require(\u0027node:test\u0027),fs=require(\u0027node:fs\u0027),path=require(\u0027node:path\u0027);\\nconst enabled=!!process.env.FIRESTORE_EMULATOR_HOST;\\ntest(\u0027Setup grants cannot be forged; pending setup never enables merchant payments\u0027,{skip:!enabled},async()=>{\\n const {initializeTestEnvironment,assertFails,assertSucceeds}=require(\u0027@firebase/rules-unit-testing\u0027);\\n const {doc,setDoc,getDoc}=require(\u0027firebase/firestore\u0027);\\n const env=await initializeTestEnvironment({projectId:\u0027demo-club-authority-rules\u0027,firestore:{rules:fs.readFileSync(path.resolve(__dirname,\u0027./firestore.rules\u0027),\u0027utf8\u0027)}});\\n try{\\n  const client=env.authenticatedContext(\u0027applicant\u0027,{email_verified:true,email:\u0027applicant@example.test\u0027}).firestore();\\n  const club={name:\u0027Established FC\u0027,ownerUid:\u0027applicant\u0027,createdByUid:\u0027applicant\u0027,adminUids:[\u0027applicant\u0027],clubType:\u0027community\u0027};\\n  await assertFails(setDoc(doc(client,\u0027clubs\u0027,\u0027new-club\u0027),club));\\n  await assertFails(setDoc(doc(client,\u0027clubAuthorityGrants\u0027,\u0027applicant__new-club\u0027),{status:\u0027approved\u0027}));\\n  await assertFails(setDoc(doc(client,\u0027clubAuthorityVerifiers\u0027,\u0027field\u0027),{status:\u0027approved\u0027}));\\n  await assertFails(getDoc(doc(client,\u0027clubAuthorityRequests\u0027,\u0027someone-else__club\u0027)));\\n  await env.withSecurityRulesDisabled(async context=>{\\n   const db=context.firestore();\\n   await setDoc(doc(db,\u0027clubAuthorityGrants\u0027,\u0027applicant__new-club\u0027),{status:\u0027approved\u0027,ownerUid:\u0027applicant\u0027,clubId:\u0027new-club\u0027,clubName:\u0027Established FC\u0027,method:\u0027field\u0027,venueId:\u0027field\u0027});\\n   await setDoc(doc(db,\u0027clubAuthorityVerifiers\u0027,\u0027field\u0027),{status:\u0027approved\u0027,ownerUid:\u0027manager\u0027,managementPhone:\u0027+27211234567\u0027});\\n   await setDoc(doc(db,\u0027leagueVenues\u0027,\u0027field\u0027),{ownerUid:\u0027manager\u0027,managementPhone:\u0027+27211234567\u0027});\\n  });\\n  await assertSucceeds(setDoc(doc(client,\u0027clubs\u0027,\u0027new-club\u0027),club));\\n  await assertFails(setDoc(doc(client,\u0027clubs\u0027,\u0027another-club\u0027),club));\\n  await env.withSecurityRulesDisabled(async context=>{\\n   const db=context.firestore();await setDoc(doc(db,\u0027clubAuthorityGrants\u0027,\u0027applicant__revoked-club\u0027),{status:\u0027approved\u0027,ownerUid:\u0027applicant\u0027,clubId:\u0027revoked-club\u0027,clubName:\u0027Established FC\u0027,method:\u0027field\u0027,venueId:\u0027field\u0027});\\n   await setDoc(doc(db,\u0027clubAuthorityVerifiers\u0027,\u0027field\u0027),{status:\u0027revoked\u0027,ownerUid:\u0027manager\u0027});\\n  });\\n  await assertFails(setDoc(doc(client,\u0027clubs\u0027,\u0027revoked-club\u0027),club));\\n  await env.withSecurityRulesDisabled(async context=>{await setDoc(doc(context.firestore(),\u0027clubAuthorityGrants\u0027,\u0027applicant__community-club\u0027),{status:\u0027approved\u0027,ownerUid:\u0027applicant\u0027,clubId:\u0027community-club\u0027,clubName:\u0027Established FC\u0027,method:\u0027community\u0027});});\\n  await assertSucceeds(setDoc(doc(client,\u0027clubs\u0027,\u0027community-club\u0027),club));\\n  await env.withSecurityRulesDisabled(async context=>{await setDoc(doc(context.firestore(),\u0027clubAuthorityGrants\u0027,\u0027applicant__pending-club\u0027),{status:\u0027pending\u0027,setupAllowed:true,ownerUid:\u0027applicant\u0027,clubId:\u0027pending-club\u0027,clubName:\u0027Established FC\u0027,method:\u0027field\u0027,venueId:\u0027unapproved\u0027});});\\n  await assertSucceeds(setDoc(doc(client,\u0027clubs\u0027,\u0027pending-club\u0027),club));\\n  await assertFails(setDoc(doc(client,\u0027clubMerchantConnections\u0027,\u0027pending-club\u0027),{status:\u0027active\u0027,paymentsEnabled:true}));\\n }finally{await env.cleanup();}\\n});\\n\"}\u0027\u0027\u0027)\nBEFORE={\u0027firestore\u0027: \u002714560b7a87a5af5831af2ff2e96b7b80bf147f7cf8d2c4d295d6167f72d00410\u0027, \u0027storage\u0027: \u002794a4674440f0c64ef61c2cf96188f3866a0f96a2d0e9624cfddb06b4141e26d8\u0027}\nPROJECT=\u0027five-asides-near-me\u0027\nsha=lambda value:hashlib.sha256(value.encode()).hexdigest()\ntoken=subprocess.check_output([\u0027gcloud\u0027,\u0027auth\u0027,\u0027print-access-token\u0027],text=True).strip()\ndef get(resource):\n request=urllib.request.Request(\u0027https://firebaserules.googleapis.com/v1/\u0027+resource,headers={\u0027Authorization\u0027:\u0027Bearer \u0027+token,\u0027X-Goog-User-Project\u0027:PROJECT})\n try:\n  with urllib.request.urlopen(request,timeout=30) as response:return json.load(response)\n except urllib.error.HTTPError as error:raise SystemExit(f\u0027STOP: Rules API HTTP {error.code}. No deployment performed.\u0027)\nlive={}\nfor kind,release in {\u0027firestore\u0027:\u0027cloud.firestore\u0027,\u0027storage\u0027:\u0027firebase.storage/\u0027+PROJECT+\u0027.firebasestorage.app\u0027}.items():\n meta=get(f\u0027projects/{PROJECT}/releases/{release}\u0027);sources=get(meta[\u0027rulesetName\u0027]).get(\u0027source\u0027,{}).get(\u0027files\u0027,[])\n assert len(sources)==1,\u0027Unexpected rules source count\u0027\n text=sources[0][\u0027content\u0027];expected=sha(FILES[kind+\u0027.rules\u0027])\n assert sha(text) in ([expected] if args.verify else [BEFORE[kind],expected]),f\u0027STOP: Production {kind} rules differ from the reviewed baseline. Nothing written. Share this message.\u0027\n live[kind]=(meta,text);print(kind,\u0027verified\u0027 if args.verify else \u0027baseline accepted\u0027)\nif args.verify:raise SystemExit\nroot=Path(\u0027deploy/production-smooth-signup\u0027)\nfor name,value in FILES.items():\n p=root/name;assert not p.is_symlink(),\u0027Unsafe rules destination\u0027\n assert not p.exists() or p.read_text()==value,\u0027STOP: Existing smooth-signup release differs.\u0027\nbackup=Path.home()/\u0027Downloads/fanm-backups\u0027/(\u0027smooth-signup-\u0027+datetime.now().strftime(\u0027%Y%m%d-%H%M%S-%f\u0027));backup.mkdir(parents=True)\nfor kind,(meta,text) in live.items():\n (backup/(kind+\u0027.rules\u0027)).write_text(text);(backup/(kind+\u0027-release.json\u0027)).write_text(json.dumps(meta,indent=2))\n(backup/\u0027firebase.json\u0027).write_text(json.dumps({\u0027firestore\u0027:{\u0027rules\u0027:\u0027firestore.rules\u0027},\u0027storage\u0027:{\u0027rules\u0027:\u0027storage.rules\u0027}},indent=2))\nroot.mkdir(parents=True,exist_ok=True)\nfor name,value in FILES.items():(root/name).write_text(value)\nprint(\u0027Prepared production smooth-signup rules; no rules deployed.\u0027)\nprint(\u0027Rollback configuration:\u0027,backup/\u0027firebase.json\u0027)\n"
      ]
    ]
  },
  {
    "file": "src/App.jsx",
    "before": "d4bc9936d5e3628b499595075ec5278abc2a3cbb4a3b79a7e9f97603c9f256ac",
    "after": "7d1e8f516d78b347a59b4de01c26bd0cabd0648ab2f38795975af8d456ff0fb8",
    "edits": [
      [
        93106,
        93157,
        "        if(data.type===\"field_club_verification\"||data.type===\"club_authority_review\"){\n          if(data.type===\"club_authority_review\"){nativeStartupRoutedRef.current=true;setNativeStartupReady(true);setShowSessionSelector(false);setAuthorityReview({platform:true});return;}\n"
      ],
      [
        344615,
        344615,
        "          playerPhotosByName={effectivePlayerPhotosByName}\n"
      ]
    ]
  },
  {
    "file": "src/components/ClubAuthorityPanel.css",
    "before": "ce1cebe1fd62841ad8872db59eca85550eec37d72c86c2feac9be17db80bfe91",
    "after": "e6ee7bc8630e2962a9803b8093375728c8525ecd7fc03417fc261dd3d44666a6",
    "edits": [
      [
        4412,
        4412,
        "\n.authority-fields{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin:12px 0;}.club-authority-panel .authority-field-tile{display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;margin:0;padding:12px 8px;min-width:0;min-height:142px;border:1px solid #b2c6d0!important;border-radius:15px;background:#fff!important;color:#163549!important;gap:5px;}.authority-field-tile img,.authority-field-placeholder{width:48px;height:48px;object-fit:contain;border-radius:50%;}.club-authority-panel .authority-field-tile[aria-pressed=true]{border:2px solid #0c806d!important;box-shadow:0 0 0 2px #30bb9b22;background:#e4f8f0!important;}.authority-field-tile strong{font-size:14px;line-height:1.2;}.authority-field-tile small{font-size:11px;line-height:1.25;}.authority-photo-choice{align-items:center;padding:12px;border:1px dashed #8bacb9;border-radius:14px;}.authority-photo-choice .authority-profile-photo{margin:0;}.authority-simple>p{font-size:14px!important;font-weight:450!important;}.authority-simple details{margin:12px 0;}.authority-simple .authority-community{background:transparent!important;color:#15576a!important;}.authority-simple>button:last-child{font-size:12px;}.authority-simple .authority-fields small{color:#4a6677!important;}\n\n.hub-google-address{display:grid;gap:7px;min-width:0;}.hub-google-address [hidden]{display:none!important;}.hub-google-address gmp-place-autocomplete{width:100%;color-scheme:light;}.pac-container{z-index:2147483500!important;color:#132c40!important;}.pac-item{color:#132c40!important;min-height:42px;line-height:42px;}.pac-item-query{color:#07152b!important;}\n"
      ]
    ]
  },
  {
    "file": "src/components/ClubAuthorityPanel.jsx",
    "before": "5efeee1b79557e570e1d7b5e3d636de0b54c9bd6f55226bbb5a06302711d46b3",
    "after": "72e73f5fb31912acccd7e086394f351615fce7a8e5f483d36bb0befe44b19099",
    "edits": [
      [
        0,
        48,
        "import React,{useEffect,useMemo,useState} from \u0027react\u0027;\n"
      ],
      [
        248,
        248,
        "import {nearbyFields} from \u0027../core/fieldDiscovery.mjs\u0027;\n"
      ],
      [
        283,
        2194,
        "export default function ClubAuthorityPanel({clubId,clubName,representativeName,contactPhone=\u0027\u0027,location={},usualSlot=\u0027\u0027,onApproved,onPhoto,onSubmitted}){\n const [status,setStatus]=useState(null),[fields,setFields]=useState([]),[venueId,setVenueId]=useState(\u0027\u0027),[community,setCommunity]=useState(false),[consent,setConsent]=useState(false),[notes,setNotes]=useState(\u0027\u0027),[photo,setPhoto]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState(\u0027\u0027),[retry,setRetry]=useState(0),[limit,setLimit]=useState(6),[evidence,setEvidence]=useState(\u0027\u0027);\n useEffect(()=>{let active=true;onApproved?.(false);\n  Promise.all([request({action:\u0027status\u0027,clubId,clubName}),request({action:\u0027fields\u0027})]).then(([value,choices])=>{if(!active)return;setStatus(value);setFields(choices.fields||[]);onApproved?.(value.approved||value.setupAllowed);if(value.request?.representativePhotoUrl){setPhoto({url:value.request.representativePhotoUrl,path:value.request.representativePhotoPath});onPhoto?.(value.request.representativePhotoUrl);}}).catch(e=>active&&setError(e.message));return()=>{active=false;};\n },[clubId,clubName,retry]);\n const ordered=useMemo(()=>nearbyFields(fields,location),[fields,location]),selected=fields.find(field=>field.id===venueId);\n async function upload(file){if(!file)return;setBusy(true);setError(\u0027\u0027);try{if(![\u0027image/jpeg\u0027,\u0027image/png\u0027,\u0027image/webp\u0027].includes(file.type)||file.size>=5*1024*1024)throw Error(\u0027Choose a clear JPG, PNG or WebP photo under 5 MB.\u0027);const uid=auth.currentUser?.uid;if(!uid)throw Error(\u0027Sign in first.\u0027);const ext=file.type===\u0027image/jpeg\u0027?\u0027jpg\u0027:file.type===\u0027image/png\u0027?\u0027png\u0027:\u0027webp\u0027,path=`clubAuthorityPhotos/${uid}/${crypto.randomUUID()}.${ext}`,target=ref(storage,path);await uploadBytes(target,file,{contentType:file.type,customMetadata:{ownerUid:uid}});const url=await getDownloadURL(target);setPhoto({path,url});onPhoto?.(url);}catch(e){setError(e.message);}finally{setBusy(false);}}\n async function send(action=\u0027request\u0027){setBusy(true);setError(\u0027\u0027);try{\n  await request(action===\u0027alternative\u0027?{action,clubId,evidence}:{action,clubId,clubName,representativeName,representativePhotoPath:photo?.path,method:community?\u0027community\u0027:\u0027field\u0027,venueId,contactPhone,bookingName:representativeName,usualSlot,notes,declaration:consent});\n  const value=await request({action:\u0027status\u0027,clubId,clubName});setStatus(value);onApproved?.(value.setupAllowed||value.approved);if(action===\u0027request\u0027||action===\u0027devTest\u0027)onSubmitted?.();\n"
      ],
      [
        2252,
        4451,
        " const sent=status?.setupAllowed||status?.approved;\n return <section className=\"club-authority-panel authority-simple\"><h3>{status?.approved?\u0027Your Club identity\u0027:\u0027Who knows your Club?\u0027}</h3>\n  {sent?<><p role=\"status\" className=\"authority-good\">{status.approved?(status.devTest?\u0027DEV test saved.\u0027:\u0027Identity confirmed.\u0027):\u0027Request sent. Finish your Club setup while we check.\u0027}</p>{status.request?.venueName&&<p>{status.request.venueName}</p>}{status.request?.decisionNote&&<p>{status.request.decisionNote}</p>}\n   {!status.approved&&<details><summary>Need another way to verify?</summary><p>Send a league contact, booking reference or evidence link for FANM to check. Payfast setup remains in the payments step.</p><textarea rows={3} maxLength={1200} value={evidence} onChange={e=>setEvidence(e.target.value)} aria-label=\"Alternative verification details\"/><button type=\"button\" disabled={busy||evidence.trim().length<15} onClick={()=>send(\u0027alternative\u0027)}>Send to FANM</button>{status.request?.alternativeRequestedAtMs&&<p role=\"status\">Alternative details received.</p>}</details>}\n"
      ],
      [
        4460,
        8231,
        "   <p>Choose where {clubName||\u0027your Club\u0027} plays. We\u2019ll ask the Field to confirm you lead it.</p>\n   <label className=\"authority-photo-choice\">{photo&&<img className=\"authority-profile-photo\" src={photo.url} alt=\"Your profile\"/>}<span>{photo?\u0027Change your photo\u0027:\u0027Add your photo\u0027}</span><input type=\"file\" accept=\"image/jpeg,image/png,image/webp\" disabled={busy} onChange={e=>upload(e.target.files?.[0])}/></label>\n   <div className=\"authority-fields\" role=\"group\" aria-label=\"Fields near your Club\">{ordered.slice(0,limit).map(field=><button type=\"button\" key={field.id} className=\"authority-field-tile\" aria-pressed={!community&&venueId===field.id} onClick={()=>{setCommunity(false);setVenueId(field.id);setConsent(false);}}>{field.logoUrl?<img src={field.logoUrl} alt=\"\" loading=\"lazy\"/>:<span className=\"authority-field-placeholder\" aria-hidden=\"true\">\u26bd</span>}<strong>{field.name}</strong><small>{[field.suburb,field.city].filter(Boolean).join(\u0027, \u0027)||\u0027Registered Field\u0027}</small>{field.distanceKm!=null&&<small>{field.distanceKm<1?\u0027Less than 1\u0027:Math.round(field.distanceKm)} km from your Club</small>}{field.managerName&&<small>{field.managerName}</small>}{field.self&&<small>Independent FANM review</small>}</button>)}</div>\n   {!fields.length&&status&&<p>No Fields found yet. You can use the community-ground option.</p>}\n   {ordered.length>limit&&<button type=\"button\" onClick={()=>setLimit(value=>value+6)}>Show more Fields</button>}\n   <button type=\"button\" className=\"authority-community\" aria-pressed={community} onClick={()=>{setCommunity(value=>!value);setVenueId(\u0027\u0027);setConsent(false);}}>We use a free community ground</button>\n   {(selected||community)&&<><label className=\"authority-check\"><input type=\"checkbox\" checked={consent} onChange={e=>setConsent(e.target.checked)}/>{community?\u0027I agree that FANM may contact me to confirm my Club and role.\u0027:`I agree that ${selected.name} management may be contacted to confirm I lead ${clubName}.`}</label><details><summary>Add a booking name or note (optional)</summary><textarea rows={2} maxLength={600} value={notes} onChange={e=>setNotes(e.target.value)} aria-label=\"Booking note\"/></details></>}\n   <button type=\"button\" disabled={busy||!photo||!consent||(!venueId&&!community)} onClick={()=>send()}>{busy?\u0027Sending\u2026\u0027:\u0027Send check & continue\u0027}</button>\n   {status?.canDevTest&&<details className=\"authority-dev-test\"><summary>DEV testing</summary><button type=\"button\" disabled={busy||!photo} onClick={()=>send(\u0027devTest\u0027)}>Finish a DEV test without contacting a Field</button></details>}\n"
      ],
      [
        8238,
        8805,
        "  {error&&<p role=\"alert\">{error}</p>}{!sent&&<button type=\"button\" disabled={busy} onClick={()=>setRetry(value=>value+1)}>Refresh Fields</button>}\n"
      ]
    ]
  },
  {
    "file": "src/components/ClubAuthorityReview.jsx",
    "before": "0f0961233595c9b617c46db356b30e45aaeb800f2a53791ba5c14b7cf12035be",
    "after": "142a8364ca8ff06338666b42bb3b47244492ddb97137337b214d740263cf47f1",
    "edits": [
      [
        1771,
        2058,
        "  <p>{row.notes}</p>{row.alternativeEvidence&&<p><strong>Alternative evidence:</strong> {row.alternativeEvidence}</p>}{row.officeCheckRequestedAtMs&&<p role=\"status\">{row.remindAtMs<=Date.now()?\u0027Office-check reminder due.\u0027:\u0027Office check postponed.\u0027} {row.remindAtMs?new Date(row.remindAtMs).toLocaleString(\u0027en-ZA\u0027,{timeZone:\u0027Africa/Johannesburg\u0027}):\u0027\u0027} \u00b7 {row.officeCheckNote||\u0027\u0027}</p>}\n"
      ]
    ]
  },
  {
    "file": "src/components/HighlightMatchFolders.jsx",
    "before": "905d6cee6cc7fe26d7cf35701e3bab7eb8275c0a73858d5316066ebcaac8a371",
    "after": "5f7f19e2ceeb30c1f3a246d15da3a09dce905323cd22489fe8e85e9c8b6f1dd9",
    "edits": [
      [
        1387,
        1476,
        "  const match=available.find(f=>f.matchId===value);\n"
      ],
      [
        1528,
        2466,
        "   <button type=\"button\" className=\"highlight-match-back\" onClick={()=>onChange(\u0027\u0027)}>\u2039 Matches</button>\n   {match&&<div className=\"highlight-open-identity\"><FixtureScore fixture={match}/></div>}\n"
      ]
    ]
  },
  {
    "file": "src/components/HighlightPlayback.css",
    "before": "5ab90ecd2c3b7c31e5c51683cfebdf741fb5f7440723daad8b2cb47f47a4ae96",
    "after": "ac2adbc96fae623cb89ee7b1e8f9cbce36c88eaf3978dc41e7b8d67a34ece33a",
    "edits": [
      [
        13257,
        13257,
        "\n.fanm-clip-number{position:absolute;left:8px;top:8px;z-index:2;border-radius:8px;padding:5px 8px;font-size:11px;font-weight:750;background:#071420d9;color:#fff;pointer-events:none;}.fanm-clip-viewed{position:absolute;right:8px;top:8px;z-index:2;border-radius:8px;padding:5px 8px;font-size:11px;background:#123c30e8;color:#b3ffdd;pointer-events:none;}.fanm-clip-surface>.fanm-clip-type{top:40px;}.video-highlights-page .tkh-card.is-watched{align-self:stretch;}.club-video-match-tiles{margin-bottom:10px!important;}.highlight-match-open{scroll-margin-top:110px;}.highlight-match-back{background:transparent!important;border:0!important;padding:4px 0 8px!important;color:inherit;cursor:pointer;font:inherit;font-size:12px;}.highlight-match-open .highlight-open-identity{padding:8px 0!important;}.highlight-match-open{padding:10px 12px!important;}.highlight-match-open .highlight-folder-match{min-height:70px;}\n"
      ]
    ]
  },
  {
    "file": "src/components/HighlightPlayback.jsx",
    "before": "ab57c6e4a937481c5393ddd5397d9544e38220d5a419ba86e5968c664df3bb71",
    "after": "d2f29247635066b6a49c04fed19fe0f1879659aacbf246ffdd71bc283c1ba919",
    "edits": [
      [
        6996,
        7097,
        "     preload={clip?(slot===active?\u0027auto\u0027:\u0027metadata\u0027):\u0027none\u0027} controls={slot===active} playsInline tabIndex={slot===active?0:-1}\n"
      ],
      [
        11760,
        12514,
        "  <video ref={preview} className=\"fanm-clip-preview\" src={near?highlight.mediaUrl:undefined} onLoadedMetadata={e=>{if(!highlight.thumbnailUrl&&!highlight.posterUrl&&!highlight.previewImageUrl&&Number.isFinite(e.currentTarget.duration)&&e.currentTarget.duration>.1)e.currentTarget.currentTime=.1;}} poster={poster||undefined} muted onVolumeChange={e=>{const element=e.currentTarget;if(!element.muted)element.muted=true;if(element.volume!==0)element.volume=0;}} playsInline preload={poster?\"none\":\"metadata\"} loop tabIndex={-1}/><span className=\"fanm-clip-overlay\"><strong>{highlight.playerName||\"Player\"}</strong><span>{previewError||(previewing?\"Muted preview\":playback?.selectedUrl===highlight.mediaUrl?\"Now selected\":\"\u25b6 Tap to watch \u00b7 Hold to preview\")}</span></span>\n"
      ]
    ]
  },
  {
    "file": "src/components/HomePage_HUB/HomePage_HUB_ClubProfileEditorModal.jsx",
    "before": "7a27daca361ef893dd38a22ded276331a8b70d6b71103287644d23d7af0c0c2c",
    "after": "6624a7a29cea1112380c800f29d97a06ab71399fa19105ab9ca68c9caade2977",
    "edits": [
      [
        9630,
        9857,
        "            location={clubDraft.locationDetails||clubDraft} onPhoto={url=>setClubDraft(old=>({...old,captainPhotoUrl:url}))} contactPhone={clubDraft.captainWhatsApp || \"\"} representativeName={`${clubDraft.founderFirstName || \u0027\u0027} ${clubDraft.founderSurname || \u0027\u0027}`.trim()}/>}\n"
      ]
    ]
  },
  {
    "file": "src/components/HomePage_HUB/HomePage_HUB_ClubRegisterForm.jsx",
    "before": "65ba32239f14e3ecd7f5b2f941e7bdb0d72ad3a56ff54b01c9932a82f1539128",
    "after": "cca7d4dede44ef636f545cebe3c83d85b49812cad6a697ebd262084634ee2425",
    "edits": [
      [
        1325,
        1409,
        "      latitude: place?.latitude ?? null,\n      longitude: place?.longitude ?? null,\n"
      ],
      [
        1977,
        2065,
        "        latitude: place?.latitude ?? null,\n        longitude: place?.longitude ?? null,\n"
      ],
      [
        2411,
        2411,
        "    if([\"venueName\",\"address\"].includes(field)){\n      nextDraft.googlePlaceId=\"\";nextDraft.latitude=null;nextDraft.longitude=null;nextDraft.locationDetails={...(nextDraft.locationDetails||{}),latitude:null,longitude:null,placeId:\"\"};\n    }\n"
      ],
      [
        4585,
        4737,
        "          <span>{isField?\"Field address\":\"Where your Club is based\"}</span>\n"
      ],
      [
        4960,
        5540,
        "          {clubDraft.latitude!=null&&clubDraft.longitude!=null&&<small className=\"hub-venue-verification-note hub-venue-verification-note--good\">\u2713 {clubDraft.address}</small>}\n"
      ],
      [
        5557,
        5587,
        "<details className=\"hub-field hub-field--wide\"><summary>Address details</summary><div className=\"hub-form-grid\"><label className=\"hub-field\">\n"
      ],
      [
        6591,
        6591,
        "</div></details>\n"
      ]
    ]
  },
  {
    "file": "src/components/HomePage_HUB/HomePage_HUB_GoogleVenueInput.jsx",
    "before": "f5c89701bd1baa3db8d74499fd407e84b632b61489a16a2845e24253c14927a0",
    "after": "69cd8d9633960cfb171db29f6cbb4ca2cbf5e1a1edb42ca7575fdf2c4b0264c5",
    "edits": [
      [
        0,
        1093,
        "import React,{useEffect,useRef,useState} from \u0027react\u0027;\nconst KEY=import.meta.env.VITE_GOOGLE_MAPS_API_KEY||\u0027\u0027;\nlet placesPromise=null;\nexport function loadGooglePlaces(){\n if(window.google?.maps?.places)return Promise.resolve(window.google.maps.places);\n if(!KEY)return Promise.reject(Error(\u0027Address search needs the Google Maps key configured.\u0027));\n if(placesPromise)return placesPromise;\n placesPromise=new Promise((resolve,reject)=>{\n  let script=document.querySelector(\u0027script[data-google-places=\"true\"]\u0027),owned=false;\n  const finish=()=>{clearTimeout(timer);script?.removeEventListener(\u0027load\u0027,loaded);script?.removeEventListener(\u0027error\u0027,failed);};\n  const loaded=()=>{finish();if(window.google?.maps?.places)resolve(window.google.maps.places);else reject(Error(\u0027Google address search could not start. Check Maps and Places access.\u0027));};\n  const failed=()=>{finish();script?.remove();reject(Error(\u0027Address search could not connect. Check your connection, then retry.\u0027));};\n  const timer=setTimeout(failed,12000);\n  if(!script){owned=true;script=document.createElement(\u0027script\u0027);script.src=`https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(KEY)}&libraries=places&v=weekly`;script.async=true;script.defer=true;script.dataset.googlePlaces=\u0027true\u0027;}\n  script.addEventListener(\u0027load\u0027,loaded,{once:true});script.addEventListener(\u0027error\u0027,failed,{once:true});if(owned)document.head.appendChild(script);\n }).catch(error=>{placesPromise=null;throw error;});\n return placesPromise;\n"
      ],
      [
        1095,
        1270,
        "function part(components,type){const item=(components||[]).find(row=>row.types?.includes(type));return item?.long_name||item?.longText||\u0027\u0027;}\nexport default function HomePage_HUB_GoogleVenueInput({value=\u0027\u0027,onTextChange,onPlaceSelected}){\n const input=useRef(null),host=useRef(null),callbacks=useRef({value,onTextChange,onPlaceSelected}),[error,setError]=useState(\u0027\u0027),[ready,setReady]=useState(false),[modern,setModern]=useState(false),[retry,setRetry]=useState(0);\n callbacks.current={value,onTextChange,onPlaceSelected};\n useEffect(()=>{let active=true,listener,element,removeModern;setError(\u0027\u0027);setReady(false);\n  const select=place=>{\n   const location=place.geometry?.location||place.location,latitude=location?.lat?.(),longitude=location?.lng?.(),address=place.formatted_address||place.formattedAddress||\u0027\u0027,components=place.address_components||place.addressComponents;\n   if(!Number.isFinite(latitude)||!Number.isFinite(longitude)||!address){setError(\u0027Choose a full address or venue from the suggestions.\u0027);return;}\n   callbacks.current.onPlaceSelected?.({venueName:place.name||place.displayName||address,address,suburb:part(components,\u0027sublocality\u0027)||part(components,\u0027sublocality_level_1\u0027)||part(components,\u0027neighborhood\u0027),city:part(components,\u0027locality\u0027)||part(components,\u0027postal_town\u0027)||part(components,\u0027administrative_area_level_2\u0027),province:part(components,\u0027administrative_area_level_1\u0027),country:part(components,\u0027country\u0027),placeId:place.place_id||place.id||\u0027\u0027,latitude,longitude});setError(\u0027\u0027);\n  };\n  loadGooglePlaces().then(places=>{if(!active)return;\n   // Existing Maps customers keep the established widget; initialise once, never per keystroke.\n   if(places.Autocomplete){try{const widget=new places.Autocomplete(input.current,{fields:[\u0027name\u0027,\u0027formatted_address\u0027,\u0027geometry\u0027,\u0027address_components\u0027,\u0027place_id\u0027]});listener=widget.addListener(\u0027place_changed\u0027,()=>select(widget.getPlace()));setModern(false);setReady(true);return;}catch{/* New customers use the supported widget below. */}}\n   if(!places.PlaceAutocompleteElement)throw Error(\u0027Places autocomplete is unavailable for this Maps configuration.\u0027);\n   element=new places.PlaceAutocompleteElement();element.placeholder=\u0027Search your address or football venue\u0027;\n   const changed=async event=>{try{const place=event.placePrediction.toPlace();await place.fetchFields({fields:[\u0027displayName\u0027,\u0027formattedAddress\u0027,\u0027location\u0027,\u0027addressComponents\u0027]});if(active)select(place);}catch{if(active)setError(\u0027Could not read that address. Please choose it again.\u0027);}};\n   const failed=()=>active&&setError(\u0027Google rejected address search. Check that Places API (New), billing and app restrictions are configured.\u0027);\n   element.addEventListener(\u0027gmp-select\u0027,changed);element.addEventListener(\u0027gmp-error\u0027,failed);removeModern=()=>{element.removeEventListener(\u0027gmp-select\u0027,changed);element.removeEventListener(\u0027gmp-error\u0027,failed);element.remove();};host.current?.appendChild(element);setModern(true);setReady(true);\n  }).catch(problem=>active&&setError(problem.message));\n  return()=>{active=false;listener?.remove?.();removeModern?.();};\n },[retry]);\n return <div className=\"hub-google-address\"><div ref={host}/><input ref={input} hidden={modern} value={value} onChange={event=>callbacks.current.onTextChange?.(event.target.value)} placeholder=\"Search your address or football venue\" autoComplete=\"off\" aria-label=\"Search address with Google\"/>{modern&&value&&<small>Selected: {value}</small>}{error?<><small role=\"alert\">{error}</small><button type=\"button\" onClick={()=>setRetry(value=>value+1)}>Retry address search</button></>:<small className=\"hub-field-hint\">{ready?\u0027Choose a Google suggestion to save the exact location.\u0027:\u0027Connecting address search\u2026\u0027}</small>}</div>;\n"
      ],
      [
        1272,
        3705,
        ""
      ]
    ]
  },
  {
    "file": "src/components/HomePage_HUB/HomePage_HUB_SignupModal.jsx",
    "before": "ea5d95f83f881c52c237a974229fd4818dd43f0e5cd90663299fed61242d22ca",
    "after": "9ce58b809a6f1b303d1484837b6061d40ab994a9aef6b8fc5b03469c4ce7f8d8",
    "edits": [
      [
        61,
        111,
        "import React, { useMemo, useState, useEffect, useRef } from \"react\";\n"
      ],
      [
        2126,
        2126,
        "  const contentRef=useRef(null);\n  useEffect(()=>{contentRef.current?.scrollTo?.({top:0,behavior:\"instant\"});},[step,mode]);\n  useEffect(()=>{if(errorText)contentRef.current?.querySelector(\".hub-error-box\")?.scrollIntoView?.({block:\"nearest\"});},[errorText]);\n"
      ],
      [
        4036,
        4036,
        "      if (!clubDraft.googlePlaceId || clubDraft.latitude==null || clubDraft.longitude==null) return \"Choose your exact address from Google suggestions so we can find nearby Fields.\";\n"
      ],
      [
        5119,
        5281,
        "    if (stepNumber === 2 && !authorityReady) return \"Choose your Field and send the identity-check request in step 2. You can finish setup while it is reviewed.\";\n"
      ],
      [
        6792,
        6837,
        "          ? \"authority_request_sent\"\n"
      ],
      [
        6864,
        6929,
        "        captainVerificationMethod: \"independent_review_requested\",\n"
      ],
      [
        11129,
        11178,
        "            <div className=\"hub-signup-content\" ref={contentRef}>\n"
      ],
      [
        11688,
        11802,
        "                onPhoto={url=>setClubDraft(old=>({...old,captainPhotoUrl:url}))} location={clubDraft.locationDetails||clubDraft} usualSlot={`${clubDraft.playDay||\"\"} ${clubDraft.playTime||\"\"}`.trim()} onSubmitted={()=>setStep(3)} onApproved={setAuthorityReady}/>\n"
      ],
      [
        12127,
        12213,
        "              draft={{representativeName:`${clubDraft.founderFirstName||\"\"} ${clubDraft.founderSurname||\"\"}`.trim(),payfastEmail:clubDraft.captainEmail||\"\",...merchantDraft}} onChange={setMerchantDraft} disabled={submitting}\n"
      ],
      [
        13122,
        13211,
        "                  {step === 2 && !authorityReady ? \"Send request first\" : \"Continue\"}\n"
      ]
    ]
  },
  {
    "file": "src/components/HomePage_HUB/HomePage_HUB_VenueProfileEditorModal.jsx",
    "before": "4ffc83edc415c918bae2d68900e5c379ba7cda53d3cefbd62aaf2d83df3cccf8",
    "after": "22dba9793b2a40d22b9c9a56f0d7134cd58ac80293fe7e26ddca59bdf80eb900",
    "edits": [
      [
        2750,
        2833,
        "    googlePlaceId: source?.locationDetails?.googlePlaceId || source?.locationDetails?.placeId || source.googlePlaceId || \"\",\n"
      ]
    ]
  },
  {
    "file": "src/components/SpectatorScorerCard.css",
    "before": null,
    "after": "5986be37e763a866937125911022d08e0dee951cbf81c01c27b7f65b02827550",
    "edits": [
      [
        0,
        0,
        ".spectator-scorer-card{padding:9px 8px;background:linear-gradient(140deg,#e8f4ff0b,#06132622);border:1px solid #d3eaff22;border-radius:12px;min-width:0;overflow:hidden;}.spectator-scorer-head{display:flex;flex-direction:column;gap:5px;align-items:flex-start;}.spectator-scorer-card.is-right .spectator-scorer-head{align-items:flex-end;}.spectator-scorer-card .venue-player-identity{font-size:12px;font-weight:650;gap:7px;line-height:1.25;min-width:0;}.spectator-scorer-card .venue-player-avatar{width:30px;height:30px;flex:0 0 30px;border:1.5px solid #d1eaff99;box-shadow:0 2px 8px #0004;border-radius:50%;overflow:hidden;}.spectator-scorer-card .venue-player-avatar img{width:100%;height:100%;object-fit:cover;}.spectator-scorer-card.is-right .venue-player-identity{flex-direction:row-reverse;text-align:right;}.spectator-goal-time{font-size:10px;color:#c1d4e4;white-space:nowrap;}.spectator-assist{display:flex;flex-direction:column;gap:4px;margin-top:8px;color:#bfd0df;font-size:10px;}.spectator-scorer-card.is-right .spectator-assist{align-items:flex-end;}.spectator-assist .venue-player-avatar{width:21px;height:21px;flex-basis:21px;}.spectator-assist .venue-player-identity{font-size:10px;font-weight:450;}.spectator-event-clip{margin-top:9px;}.spectator-event-clip small{display:block;font-size:10px;color:#d9eaff;margin-bottom:4px;}.spectator-event-clip video{display:block;width:100%;aspect-ratio:9/12;max-height:210px;border-radius:8px;background:#020914;object-fit:contain;}\n"
      ]
    ]
  },
  {
    "file": "src/components/SpectatorScorerCard.jsx",
    "before": null,
    "after": "d607c42fcdfc7a42db540f2237dc150bff55712b9ec4ed5130f37abb3bf8eef6",
    "edits": [
      [
        0,
        0,
        "import React from \u0027react\u0027;\nimport PlayerTableIdentity from \u0027./PlayerTableIdentity.jsx\u0027;\nimport \u0027./SpectatorScorerCard.css\u0027;\nimport {scorerPhoto} from \u0027../core/spectatorPlayerIdentity.mjs\u0027;\nexport default function SpectatorScorerCard({event,team,photos={},clips=[],right=false,formatTime,name}){\n const assist=event.assist,source=scorerPhoto(event.scorer,event,team,photos);\n return <article className={`spectator-scorer-card${right?\u0027 is-right\u0027:\u0027\u0027}`}>\n  <div className=\"spectator-scorer-head\"><PlayerTableIdentity name={event.scorer} label={name(event.scorer)} image={source}/><span className=\"spectator-goal-time\">\u26bd {formatTime(event.timeSeconds)}</span></div>\n  {assist&&<div className=\"spectator-assist\"><span>Assist</span><PlayerTableIdentity name={assist} label={name(assist)} image={scorerPhoto(assist,{},team,photos)}/></div>}\n  {clips.map((clip,index)=><div className=\"spectator-event-clip\" key={clip.id||clip.clipId||index}><small>Highlight {index+1}</small><video controls playsInline preload=\"none\" poster={clip.thumbnailUrl||clip.posterUrl||undefined} src={clip.playbackUrl||clip.compressedUrl||clip.playableUrl||clip.mediaUrl||clip.videoUrl||clip.downloadUrl}/></div>)}\n </article>;\n}\n"
      ]
    ]
  },
  {
    "file": "src/components/VenueRegistrationModal.jsx",
    "before": "34d21e3ece3ccb565bd9e22ad4cfe31de95bfa5dcec7637fe73630e9ab427b99",
    "after": "f6bbc6f4c87aa6990ad0570865d3b47bdbec6d75d3b00954f9690b3c4b84ea58",
    "edits": [
      [
        2728,
        2728,
        "      googleSearchText:place?.address||place?.venueName||\"\",\n"
      ],
      [
        3403,
        3403,
        "      if(!draft.googlePlaceId||draft.latitude==null||draft.longitude==null||!draft.address.trim())return \"Choose your Field\u2019s exact address from Google suggestions.\";\n"
      ],
      [
        9014,
        9228,
        "                  value={draft.googleSearchText ?? draft.address ?? \"\"}\n                  onTextChange={value=>setDraft(current=>({...current,googleSearchText:value,googlePlaceId:\"\",latitude:null,longitude:null}))}\n"
      ]
    ]
  },
  {
    "file": "src/core/clubBrowseMode.mjs",
    "before": "44ed2830ff9fa1430dfb878afb75983309cb8a25097407c27a37ea36db1316e5",
    "after": "62d4be15138b5bf923c8ee43337799e4beaff2fecab939592c518ba16d9ab8af",
    "edits": [
      [
        191,
        328,
        " if(canManage)return published;\n if(!clubId||!choice||choice.clubId!==clubId||(choice.uid??null)!==(uid??null)||choice.published!==published)return fallback;\n"
      ]
    ]
  },
  {
    "file": "src/core/clubMatchReadiness.mjs",
    "before": "e2bdcf4d4c50fee5c6d6b59d495aa0eb9b1ec509bf988e3542f35f909447157c",
    "after": "48d78ac61014a8a96b0692deb91f29c2cb5ae2303534c92a29ad1b745ba5d1e4",
    "edits": [
      [
        1251,
        1329,
        " if(!week)return {mode:preferred,ready:false,count:0,minimum:preferred===\"LEAGUE\"?15:10,reason:\"no-date\"};\n"
      ],
      [
        1700,
        1983,
        " const mode=preferred===\"LEAGUE\"?\"LEAGUE\":\"FRIENDLY\",minimum=mode===\"LEAGUE\"?15:10;\n return {mode,ready:count>=minimum,count,minimum,reason:count>=minimum?\"selected\":\"short\"};\n"
      ]
    ]
  },
  {
    "file": "src/core/fieldDiscovery.mjs",
    "before": null,
    "after": "ab40fffbcdba199e82078ce77fc351e03c451dedae32d08c56f9a20cb9e5eb6d",
    "edits": [
      [
        0,
        0,
        "export function coordinates(value={}){\n const source=value.location||value.locationDetails||value;\n const rawLat=source.latitude??source.lat??value.geo?.lat,rawLng=source.longitude??source.lng??value.geo?.lng;\n if(rawLat==null||rawLng==null||rawLat===\u0027\u0027||rawLng===\u0027\u0027)return null;\n const lat=Number(rawLat),lng=Number(rawLng);\n return Number.isFinite(lat)&&Math.abs(lat)<=90&&Number.isFinite(lng)&&Math.abs(lng)<=180?{lat,lng}:null;\n}\nexport function nearbyFields(fields=[],location={}){\n const origin=coordinates(location),city=String(location.city||\u0027\u0027).trim().toLowerCase();\n return fields.map(field=>{\n  const point=coordinates(field);let distanceKm=null;\n  if(origin&&point){const rad=value=>value*Math.PI/180,a=Math.sin(rad(point.lat-origin.lat)/2)**2+Math.cos(rad(origin.lat))*Math.cos(rad(point.lat))*Math.sin(rad(point.lng-origin.lng)/2)**2;distanceKm=6371*2*Math.atan2(Math.sqrt(Math.min(1,a)),Math.sqrt(Math.max(0,1-a)));}\n  return {...field,distanceKm};\n }).sort((a,b)=>{if(a.distanceKm!=null&&b.distanceKm!=null)return a.distanceKm-b.distanceKm;if(a.distanceKm!=null)return -1;if(b.distanceKm!=null)return 1;const rank=row=>city&&String(row.city||\u0027\u0027).toLowerCase()===city?0:1;return rank(a)-rank(b)||a.name.localeCompare(b.name);});\n}\n"
      ]
    ]
  },
  {
    "file": "src/core/spectatorPlayerIdentity.mjs",
    "before": null,
    "after": "2980bb897ce0304aaebc2b494c256589e7cc103eb52dec00372e86c039d27756",
    "edits": [
      [
        0,
        0,
        "const norm=value=>String(value||\u0027\u0027).trim().toLowerCase().replace(/\\s+/g,\u0027 \u0027);\nexport function scorerPhoto(name,event={},team={},photos={}){\n const id=event.playerId||event.scorerId||event.sourcePlayerId||event.userId;\n const players=Array.isArray(team.players)?team.players:[];\n const named=players.filter(row=>row&&typeof row===\u0027object\u0027&&[row.name,row.fullName,row.playerName,row.displayName].some(value=>value&&norm(value)===norm(name)));\n const player=(id&&players.find(row=>row&&typeof row===\u0027object\u0027&&[row.id,row.playerId,row.sourcePlayerId,row.userId,row.uid].includes(id)))||(named.length===1?named[0]:null);\n return event.playerPhotoUrl||event.scorerPhotoUrl||event.photoUrl||player?.photoUrl||player?.photoData||player?.photoURL||player?.profilePhotoUrl||photos[id]||photos[norm(id)]||(named.length>1?\u0027\u0027:photos[norm(name)]||photos[name])||\u0027\u0027;\n}\nexport function clipForGoal(clip,event){\n const eventId=event.id||event.eventId;\n if(event.clipId&&[clip.id,clip.clipId].includes(event.clipId))return true;\n if(eventId&&[clip.eventId,clip.goalEventId,clip.matchEventId].includes(eventId))return true;\n const who=clip.goalScorerName||clip.goalScorer||clip.scorer||clip.playerName||clip.player;\n const seconds=clip.timeSeconds??clip.matchTimeSeconds??clip.eventTimeSeconds;\n return seconds!=null&&event.timeSeconds!=null&&Math.abs(Number(seconds)-Number(event.timeSeconds))<=2&&norm(who)===norm(event.scorer);\n}\n"
      ]
    ]
  },
  {
    "file": "src/legal/policies.js",
    "before": "f035f189b55858482d2abf8eb56caf940424916c8774b429413954c48ab9873c",
    "after": "17752a4702b60d0c32690f39f16b4e4113b186397e70a8f90783e4a7b42515b4",
    "edits": [
      [
        2868,
        3508,
        " [\u0027Club authority and verification\u0027,\u0027Club setup can continue while the organiser\u2019s identity check is pending. Pending setup does not mean the Club or organiser has been independently verified. An independently approved Field manager normally receives an in-app request to confirm the playing relationship. FANM may alternatively record a verification call to the Field\u2019s approved management number. Clubs using free community grounds may apply for FANM review through an independently checked league, association or municipal sports contact. Creating an application, sending a message or obtaining teammate votes does not itself verify authority.\u0027],\n"
      ],
      [
        4823,
        4986,
        " club:{version:\u0027club-2026-12-10-1\u0027,title:\u0027Club Terms of Service and Privacy Notice\u0027,sections:[...COMMON_TERMS,...clubSpecific,...BOOKING_TERMS,...PRIVACY_TERMS]},\n"
      ]
    ]
  },
  {
    "file": "src/pages/SpectatorPage.jsx",
    "before": "a60a625c64e4a28e6d74365f861942024cdc2c6fe4032b8647cc62625d9f1f8e",
    "after": "81331b2affbac6536c187de8e4d37c274cac1776c274f12719310508708fed61",
    "edits": [
      [
        0,
        0,
        "import SpectatorScorerCard from \u0027../components/SpectatorScorerCard.jsx\u0027;\nimport {clipForGoal} from \u0027../core/spectatorPlayerIdentity.mjs\u0027;\n"
      ],
      [
        564,
        618,
        "import { doc, onSnapshot, getDocs } from \"firebase/firestore\";\nimport {getPlayerPhotosCollection} from \"../core/clubFirestorePaths.js\";\nimport {indexPlayerPortraits} from \"../core/playerPortrait.mjs\";\n"
      ],
      [
        13590,
        13590,
        "  const [fieldPlayerPhotos,setFieldPlayerPhotos]=useState({});\n  const photoClubIds=external&&!external.practice?[external.match?.teamAId,external.match?.teamBId].filter(id=>/^[A-Za-z0-9_-]{1,150}$/.test(String(id||\"\"))).join(\u0027|\u0027):\u0027\u0027;\n  useEffect(()=>{let active=true;setFieldPlayerPhotos({});if(!photoClubIds)return;\n   Promise.all(photoClubIds.split(\u0027|\u0027).map(async id=>{try{const snapshot=await getDocs(getPlayerPhotosCollection(db,id));return [id,indexPlayerPortraits(snapshot.docs.map(doc=>({id:doc.id,data:doc.data()})))];}catch{return [id,{}];}})).then(rows=>{if(active)setFieldPlayerPhotos(Object.fromEntries(rows));});return()=>{active=false;};\n  },[photoClubIds]);\n"
      ],
      [
        18558,
        18603,
        "  const teamAForDisplay = {...(props.teams||[]).find(team=>String(team.id)===String(teamAId)),...(teamASnapshot || {\n"
      ],
      [
        18665,
        18670,
        "  }),players:(props.teams||[]).find(team=>String(team.id)===String(teamAId))?.players||teamASnapshot?.players||[]};\n"
      ],
      [
        18671,
        18716,
        "  const teamBForDisplay = {...(props.teams||[]).find(team=>String(team.id)===String(teamBId)),...(teamBSnapshot || {\n"
      ],
      [
        18778,
        18783,
        "  }),players:(props.teams||[]).find(team=>String(team.id)===String(teamBId))?.players||teamBSnapshot?.players||[]};\n"
      ],
      [
        26617,
        27724,
        "                  {goalEvents.filter(event=>String(event.teamId)===String(teamAId)).map((event,index)=><SpectatorScorerCard key={event.id||`goal-a-${index}`} event={event} team={teamAForDisplay} photos={{...(fieldPlayerPhotos[teamAId]||{}),...(props.playerPhotosByName||{})}} clips={orderedMatchHighlights.filter(clip=>clipForGoal(clip,event))} name={displaySpectatorName} formatTime={formatSeconds}/>)}\n"
      ],
      [
        27948,
        29055,
        "                  {goalEvents.filter(event=>String(event.teamId)===String(teamBId)).map((event,index)=><SpectatorScorerCard key={event.id||`goal-b-${index}`} event={event} team={teamBForDisplay} photos={{...(fieldPlayerPhotos[teamBId]||{}),...(props.playerPhotosByName||{})}} clips={orderedMatchHighlights.filter(clip=>clipForGoal(clip,event))} name={displaySpectatorName} formatTime={formatSeconds} right/>)}\n"
      ],
      [
        34563,
        34598,
        "                    preload=\"metadata\"\n"
      ],
      [
        37875,
        37912,
        "                      preload=\"metadata\"\n"
      ]
    ]
  },
  {
    "file": "src/pages/VenueLeagueSpectatorPage.jsx",
    "before": "945f78383cd374c13f6d391e516b35ba72c10328155d4a39059f97962be89b6a",
    "after": "f5f82000109343a9de8cb8678a8f6b1fcc8de1ee54f6590e88fe4761b3cea6fa",
    "edits": [
      [
        4982,
        5022,
        "      ...match[`team${side}Snapshot`],players:match.paidSquads?.[id]||listed?.players||match[`team${side}Snapshot`]?.players||[]};\n"
      ],
      [
        5839,
        6016,
        "    return <SpectatorPage key={fixtureId} teams={[team(\"A\",score.a),team(\"B\",score.b)]} onBack={onBack || onBackToLanding} nextMatchDaySchedule={next}\n      externalView={{practice:environment===\"practice\",match:{...match, teamAId:score.a, teamBId:score.b,\n"
      ]
    ]
  },
  {
    "file": "src/pages/VenueLeagueVideoHighlightsPage.jsx",
    "before": "80a7bb45d54611c5bebbe6cd080c65fb4bd7b94acf11158167f48c9416aea308",
    "after": "1fd7e3d6c7bf0d0b46e5d110f5aa4dd0b8e0c070f38e12a58586fb8dc575f6c3",
    "edits": [
      [
        5166,
        5193,
        "    highlight?.playbackUrl || highlight?.compressedUrl || highlight?.transcodedUrl || highlight?.videoUrl ||\n"
      ],
      [
        21193,
        21259,
        ""
      ],
      [
        26048,
        27709,
        "      {<>\n"
      ],
      [
        27755,
        27861,
        "      <HighlightThumbnail highlight={highlight} onWatched={onWatched} onFinish={()=>{}}\n"
      ],
      [
        28893,
        28893,
        "      <span className=\"fanm-clip-number\">Clip {feedPosition||1} / {feedTotal||1}</span>\n      {isWatched&&<span className=\"fanm-clip-viewed\">Viewed \u2713</span>}\n"
      ],
      [
        37316,
        37325,
        "      }\n"
      ],
      [
        150507,
        150971,
        "        {!fixtureFilter&&(mainTab===\u0027currentWeek\u0027||mainTab===\u0027throwback\u0027)&&<HighlightFilters type={selectedFilter} onType={setSelectedFilter} player={selectedPlayerFilter} onPlayer={setSelectedPlayerFilter} viewed={watchedFilter} onViewed={setWatchedFilter} review={selectedTab} onReview={setSelectedTab} moderator={isModerator} players={playerOptions} rejected={(mainTab === \"throwback\" ? throwbackHighlights : currentWeekHighlights).some(clip => clip.status === \"rejected\")}/>}\n"
      ],
      [
        154668,
        155195,
        ""
      ],
      [
        155345,
        155976,
        ""
      ]
    ]
  },
  {
    "file": "src/pages/VideoHighlightsPage.jsx",
    "before": "d9b1f1115c58389042b16ef9743ea3a4d0ab087cc8163f0303de4c3b3ad5b502",
    "after": "5bad5a5fd340012df6997110723301b207065bd192ad6c91a0ed16c5d832cd03",
    "edits": [
      [
        82,
        159,
        ""
      ],
      [
        5063,
        5090,
        "    highlight?.playbackUrl || highlight?.compressedUrl || highlight?.transcodedUrl || highlight?.videoUrl ||\n"
      ],
      [
        21090,
        21156,
        ""
      ],
      [
        25945,
        27606,
        "      {<>\n"
      ],
      [
        27652,
        27758,
        "      <HighlightThumbnail highlight={highlight} onWatched={onWatched} onFinish={()=>{}}\n"
      ],
      [
        28790,
        28790,
        "      <span className=\"fanm-clip-number\">Clip {feedPosition||1} / {feedTotal||1}</span>\n      {isWatched&&<span className=\"fanm-clip-viewed\">Viewed \u2713</span>}\n"
      ],
      [
        37213,
        37222,
        "      }\n"
      ],
      [
        155683,
        156145,
        "        {!fixtureFilter&&(mainTab===\u0027currentWeek\u0027||mainTab===\u0027throwback\u0027)&&<HighlightFilters type={selectedFilter} onType={setSelectedFilter} player={selectedPlayerFilter} onPlayer={setSelectedPlayerFilter} viewed={watchedFilter} onViewed={setWatchedFilter} review={selectedTab} onReview={setSelectedTab} moderator={isModerator} players={playerOptions} rejected={(mainTab === \"throwback\" ? throwbackHighlights : scrollingHighlights).some(clip => clip.status === \"rejected\")}/>}\n"
      ],
      [
        156369,
        156461,
        "              fixtures={fixtureChoices} value={fixtureFilter} onChange={value=>{setFixtureFilter(value);if(value)requestAnimationFrame(()=>document.querySelector(\u0027.highlight-match-open\u0027)?.scrollIntoView({block:\u0027start\u0027,behavior:\u0027smooth\u0027}));}}/>\n"
      ],
      [
        156478,
        156890,
        "}\n"
      ],
      [
        159606,
        160133,
        ""
      ],
      [
        160283,
        160914,
        ""
      ]
    ]
  },
  {
    "file": "src/storage/homePageHubClubRepository.js",
    "before": "deb33ae0e67cf8a7ba6b513139b4fc85c91de00ff9579dce6576436ad3b1f952",
    "after": "d8eea6e0c578c15979a6bfb235190d755169bc709a1d7ca386734829df511f79",
    "edits": [
      [
        5362,
        5472,
        "  if (!authority.setupAllowed && !authority.approved) throw new Error(\u0027Send your identity-check request in step 2 before continuing.\u0027);\n"
      ],
      [
        8777,
        8811,
        "      lat: clubDraft.latitude ?? null,\n      lng: clubDraft.longitude ?? null,\n"
      ],
      [
        9253,
        9253,
        "    authorityStatus:authority.approved?\"approved\":\"pending\",\n"
      ]
    ]
  },
  {
    "file": "src/storage/venueVideoHighlightsRepository.js",
    "before": "34fd09016127abedf301fdced20d9f35d5825538fd71d5ffdf30f36d0913df46",
    "after": "865bebb744ad4357bc14d15184f2c0efc1052dc62f7aab52e24adcbc70837a1f",
    "edits": [
      [
        12157,
        12186,
        "            item.playbackUrl || item.compressedUrl || item.transcodedUrl || item.videoUrl ||\n"
      ]
    ]
  },
  {
    "file": "tests/clubAuthority.emulator.test.cjs",
    "before": "643105e5bb41a5325fbde9fe28756cce6300f15f42ee040816da317626df554e",
    "after": "1f3a6d8b416e64bd6767532e562f88c8d5b4451da4cb16209d26488d9cd2ea89",
    "edits": [
      [
        2073,
        2141,
        "  await db.doc(`leagueVenues/${prefix}-untrusted-field`).set({name:\u0027Unapproved Ground\u0027,ownerUid:\u0027manager\u0027,managementPhone:\u0027+27211234567\u0027});const pending={...application,clubId:prefix+\u0027-untrusted\u0027,venueId:prefix+\u0027-untrusted-field\u0027};await call(applicant,pending);const status=await call(applicant,{action:\u0027status\u0027,clubId:pending.clubId,clubName:pending.clubName});assert.equal(status.approved,false);assert.equal(status.setupAllowed,true);\n"
      ],
      [
        3585,
        3714,
        "  const status=await call(applicant,{action:\u0027status\u0027,clubId,clubName:application.clubName});assert.equal(status.approved,false);assert.equal(status.setupAllowed,true);\n"
      ]
    ]
  },
  {
    "file": "tests/clubAuthorityNotifications.test.cjs",
    "before": "a52a06206250aa7d32c63dab51ad60853fd6aae135a96c852396792694f3c5f5",
    "after": "cd6645a904393661acd3a2265100de1d5dc22270c5e4a6caff24a1e314dc5bb5",
    "edits": [
      [
        999,
        1134,
        " const handler=module.exports.buildHandler({db,testOnly:true,resolveOperatorUid:async()=>\"platform-operator\",sendBatch:async message=>{sent.push(message);return {successCount:1};}});\n"
      ],
      [
        1609,
        1871,
        " assert.deepEqual([...audiences[0]],[\u0027manager\u0027,\u0027second-manager\u0027]);assert.equal(sent[0].data.type,\u0027field_club_verification\u0027);assert.equal(sent[0].data.venueId,\u0027field\u0027);assert.match(sent[0].data.eventId,/:1:pending:/);assert.equal(sent[0].data.approve,undefined);\n"
      ],
      [
        2350,
        2767,
        "test(\u0027Field requests notify management without issuing approval; community review reaches FANM\u0027,async()=>{\n const {sent,handler,event}=setup();await handler(event({status:\u0027pending\u0027,method:\u0027field\u0027,venueId:\u0027field\u0027,ownerUid:\u0027applicant\u0027,revision:1}));assert.equal(sent[0].data.type,\u0027field_club_verification\u0027);\n await handler(event({status:\u0027pending\u0027,method:\u0027community\u0027,ownerUid:\u0027applicant\u0027,revision:1}));assert.equal(sent[1].data.type,\u0027club_authority_review\u0027);assert.equal(sent[1].tokenRecords[0].uid,\u0027platform-operator\u0027);\n"
      ]
    ]
  },
  {
    "file": "tests/clubAuthorityRules.emulator.test.cjs",
    "before": "eeedd252f95f61525904408747ea8b542aa66506e715392fe9c0695301b6d4f7",
    "after": "3b53fea2b5e61b9d8ce7d5ba17694a9d1fcc5c4d9fcef83617bd6544fe7b2728",
    "edits": [
      [
        134,
        258,
        "test(\u0027Setup grants cannot be forged; pending setup never enables merchant payments\u0027,{skip:!enabled},async()=>{\n"
      ],
      [
        2631,
        2631,
        "  await env.withSecurityRulesDisabled(async context=>{await setDoc(doc(context.firestore(),\u0027clubAuthorityGrants\u0027,\u0027applicant__pending-club\u0027),{status:\u0027pending\u0027,setupAllowed:true,ownerUid:\u0027applicant\u0027,clubId:\u0027pending-club\u0027,clubName:\u0027Established FC\u0027,method:\u0027field\u0027,venueId:\u0027unapproved\u0027});});\n  await assertSucceeds(setDoc(doc(client,\u0027clubs\u0027,\u0027pending-club\u0027),club));\n  await assertFails(setDoc(doc(client,\u0027clubMerchantConnections\u0027,\u0027pending-club\u0027),{status:\u0027active\u0027,paymentsEnabled:true}));\n"
      ]
    ]
  },
  {
    "file": "tests/clubMatchReadiness.test.mjs",
    "before": "8c4ec83ec60f837e79c872f3e8c26e1dbf41240c94d5015e52b14e836dcaa02d",
    "after": "18bf3737ec2fca2f16b73767c7697eb6e7c513d87fe931ea6b919ab6bed44f5f",
    "edits": [
      [
        290,
        389,
        "test(\u0027League remains selected from 0 to 14 signups and only becomes ready at 15\u0027,()=>{\n"
      ],
      [
        497,
        616,
        " for(const n of [10,11,12,13,14]){const result=selectClubNextMatch({preferred:\u0027LEAGUE\u0027,week:week(n)});assert.equal(result.mode,\u0027LEAGUE\u0027);assert.equal(result.ready,false);assert.equal(result.minimum,15);}\n"
      ],
      [
        2808,
        2917,
        "test(\u0027Readiness never changes the selected admin mode or ribbon\u0027,()=>{\n"
      ],
      [
        3074,
        3142,
        " assert.equal(clubBrowseMode({...args,canManage:true}),\u0027LEAGUE\u0027);\n"
      ],
      [
        3218,
        3293,
        " assert.equal(clubBrowseMode({...args,choice,canManage:true}),\u0027LEAGUE\u0027);\n"
      ],
      [
        3367,
        3367,
        " assert.equal(clubBrowseMode({...args,fallback:\u0027FRIENDLY\u0027,canManage:true}),\u0027LEAGUE\u0027);\n"
      ],
      [
        3735,
        3848,
        " assert.equal(nextClubSignupWeek([{id:\u0027short\u0027,signupCount:3},{id:\u0027ready\u0027,signupCount:15}],\u0027LEAGUE\u0027).id,\u0027ready\u0027);\n"
      ]
    ]
  },
  {
    "file": "tests/clubMerchants.test.cjs",
    "before": "633040d5cdcf00b35bf37dfa695cfaebec8b4ba34f9dd8fa8b67ff8663cad3d1",
    "after": "229083e6fb125aef9acd799024e2ebce0c1325a9418b24b4ad425b646dfed80c",
    "edits": [
      [
        5367,
        5367,
        "\ntest(\u0027pending identity allows merchant setup but never enables payments\u0027,async()=>{const {call,docs}=setup();docs.set(\u0027clubAuthorityGrants/owner__one\u0027,{status:\u0027pending\u0027,setupAllowed:true,ownerUid:\u0027owner\u0027,clubName:\u0027One FC\u0027,method:\u0027field\u0027,venueId:\u0027own-field\u0027});await call(submit);const row=docs.get(\u0027clubMerchantConnections/one\u0027);assert.equal(row.status,\u0027pending_review\u0027);assert.equal(row.paymentsEnabled,false);assert.equal(row.authorityStatus,\u0027pending\u0027);});\n"
      ]
    ]
  },
  {
    "file": "tests/fieldDiscovery.test.mjs",
    "before": null,
    "after": "f32f466cc1118b5941c39d8839d8c0f86af8eb462729292e3e6887cf8593a146",
    "edits": [
      [
        0,
        0,
        "import test from \u0027node:test\u0027;import assert from \u0027node:assert/strict\u0027;\nimport {coordinates,nearbyFields} from \u0027../src/core/fieldDiscovery.mjs\u0027;\nimport {scorerPhoto,clipForGoal} from \u0027../src/core/spectatorPlayerIdentity.mjs\u0027;\ntest(\u0027Unknown coordinates never become 0,0 and valid equator points remain valid\u0027,()=>{assert.equal(coordinates({latitude:null,longitude:null}),null);assert.equal(coordinates({latitude:\u0027\u0027,longitude:\u0027\u0027}),null);assert.deepEqual(coordinates({latitude:0,longitude:18}),{lat:0,lng:18});assert.equal(coordinates({latitude:100,longitude:18}),null);});\ntest(\u0027Field tiles sort by the Club address, keeping unpinned Fields available\u0027,()=>{\n const result=nearbyFields([{id:\u0027far\u0027,name:\u0027Far\u0027,latitude:-33.2,longitude:18.4},{id:\u0027unknown\u0027,name:\u0027Unpinned\u0027,city:\u0027Cape Town\u0027},{id:\u0027near\u0027,name:\u0027Near\u0027,latitude:-34,longitude:18.4}],{latitude:-34.01,longitude:18.4,city:\u0027Cape Town\u0027});\n assert.deepEqual(result.map(row=>row.id),[\u0027near\u0027,\u0027far\u0027,\u0027unknown\u0027]);assert(result[0].distanceKm<2);assert.equal(result[2].distanceKm,null);\n});\ntest(\u0027Scorer photos use a stable player identity and goal clips match the event\u0027,()=>{\n const team={players:[{id:\u0027one\u0027,name:\u0027Sam\u0027,photoData:\u0027sam.jpg\u0027},{id:\u0027two\u0027,name:\u0027Sam\u0027,photoData:\u0027other.jpg\u0027}]};\n assert.equal(scorerPhoto(\u0027Sam\u0027,{playerId:\u0027two\u0027},team),\u0027other.jpg\u0027);assert.equal(scorerPhoto(\u0027Missing\u0027,{},team),\u0027\u0027);\n const goal={id:\u0027goal-1\u0027,scorer:\u0027Sam\u0027,timeSeconds:25};assert.equal(clipForGoal({eventId:\u0027goal-1\u0027},goal),true);assert.equal(clipForGoal({playerName:\u0027Sam\u0027,timeSeconds:26},goal),true);assert.equal(clipForGoal({playerName:\u0027Other\u0027,timeSeconds:25},goal),false);assert.equal(clipForGoal({playerName:\u0027Sam\u0027,timeSeconds:250},goal),false);\n});\n"
      ]
    ]
  },
  {
    "file": "tests/smoothSignup.emulator.test.cjs",
    "before": null,
    "after": "5ce1c0572ee42f29dbeeede0099f095320b9cbc3ce8bc51325443c63d2c1651d",
    "edits": [
      [
        0,
        0,
        "const test=require(\u0027node:test\u0027),assert=require(\u0027node:assert/strict\u0027);\nconst {operate}=require(\u0027../functions/clubAuthority.cjs\u0027);\nconst enabled=Boolean(process.env.FIRESTORE_EMULATOR_HOST);\ntest(\u0027Provisional signup stays usable while identity and financial approval remain independent\u0027,{skip:!enabled},async()=>{\n const {initializeApp}=require(\u0027firebase-admin/app\u0027),{getFirestore}=require(\u0027firebase-admin/firestore\u0027);\n const app=initializeApp({projectId:\u0027demo-smooth-signup\u0027},\u0027smooth-signup\u0027),db=getFirestore(app);\n const owner={uid:\u0027captain\u0027,email:\u0027captain@example.test\u0027,email_verified:true},reviewer={uid:\u0027platform\u0027,email:\u0027reviewer@example.test\u0027,email_verified:true,fanmPlatformAdmin:true};\n const call=(user,body)=>operate({db,user,body,resolvePhoto:async()=> \u0027https://example.test/photo.jpg\u0027,now:Date.parse(\u00272026-12-10T12:00:00Z\u0027)});\n const clubId=\u0027club\u0027,venueId=\u0027ground\u0027;\n await db.doc(\u0027leagueVenues/\u0027+venueId).set({ownerUid:owner.uid,name:\u0027Our Ground\u0027,managementPhone:\u0027+27211234567\u0027});\n const application={action:\u0027request\u0027,clubId,clubName:\u0027Test FC\u0027,representativeName:\u0027Club Captain\u0027,representativePhotoPath:\u0027clubAuthorityPhotos/captain/photo.jpg\u0027,method:\u0027field\u0027,venueId,declaration:true};\n await call(owner,application);\n let status=await call(owner,{action:\u0027status\u0027,clubId,clubName:\u0027Test FC\u0027});assert.equal(status.approved,false);assert.equal(status.setupAllowed,true);\n const ref=db.doc(\u0027clubAuthorityRequests/captain__club\u0027),row=(await ref.get()).data();assert.equal(row.needsPlatformReview,true);assert.equal(row.firstPlayed,\u0027\u0027);\n const decision={action:\u0027decide\u0027,requestId:ref.id,revision:row.revision,approve:true,note:\u0027We independently checked this captain and established club.\u0027,knowsRepresentative:true,regularClub:true,authorisedContact:true,independentCheck:true};\n await assert.rejects(call(owner,decision),/cannot verify/);\n await db.doc(\u0027clubs/club\u0027).set({name:\u0027Test FC\u0027,ownerUid:owner.uid,clubType:\u0027community\u0027});\n const merchant=require(\u0027../functions/clubMerchants.cjs\u0027);\n await merchant.operate({db,user:owner,body:{action:\u0027submit\u0027,clubId:\u0027club\u0027,expectedRevision:0,draft:{representativeName:\u0027Club Captain\u0027,payfastEmail:\u0027captain@example.test\u0027,merchantId:\u002712345678\u0027,authorityConfirmed:true}}});\n const connection=(await db.doc(\u0027clubMerchantConnections/club\u0027).get()).data();assert.equal(connection.status,\u0027pending_review\u0027);assert.equal(connection.paymentsEnabled,false);\n await call(owner,{action:\u0027alternative\u0027,clubId,evidence:\u0027Please contact the district league secretary at official@example.test to check my role.\u0027});\n const updated=(await ref.get()).data();assert.equal(updated.status,\u0027pending\u0027);assert.equal(updated.revision,2);\n await assert.rejects(call(reviewer,{...decision,revision:2,independentCheck:false}),/independent contact/);\n await call(reviewer,{...decision,revision:2});\n status=await call(owner,{action:\u0027status\u0027,clubId,clubName:\u0027Test FC\u0027});assert.equal(status.approved,true);\n assert.equal((await db.doc(\u0027clubMerchantConnections/club\u0027).get()).data().paymentsEnabled,false);\n const canceled={...application,clubId:\u0027canceled-club\u0027};await call(owner,canceled);await call(owner,{action:\u0027cancel\u0027,clubId:\u0027canceled-club\u0027});assert.equal((await call(owner,{action:\u0027status\u0027,clubId:\u0027canceled-club\u0027,clubName:\u0027Test FC\u0027})).setupAllowed,false);\n await db.terminate();\n});\n"
      ]
    ]
  }
]''')
prepared=[]
sha=lambda text:hashlib.sha256(text.encode()).hexdigest()
for item in CHANGES:
    path=Path(item['file'])
    if path.is_absolute() or '..' in path.parts or path.is_symlink():
        raise SystemExit(f'STOP: Unsafe path: {path}')
    if not (root/path).resolve().is_relative_to(root.resolve()):
        raise SystemExit(f'STOP: Unsafe destination: {path}')
    exists=path.exists()
    original=path.read_text() if exists else ''
    if exists and sha(original)==item['after']:
        print('Already applied:',path)
        continue
    if item['before'] is None:
        if exists:raise SystemExit(f'STOP: New file already exists: {path}. Nothing written.')
    elif not exists or sha(original)!=item['before']:
        raise SystemExit(f'STOP: Source changed: {path}. Nothing written. Share this message.')
    updated=original
    for start,end,text in reversed(item['edits']):
        updated=updated[:start]+text+updated[end:]
    if sha(updated)!=item['after']:
        raise SystemExit(f'STOP: Patch verification failed: {path}. Nothing written.')
    prepared.append((path,exists,original,updated))
print('Verified files:',len(prepared))
if not args.apply:
    print('Check complete. Use --apply to write changes.')
    raise SystemExit(0)
backup=Path.home()/'Downloads'/'fanm-backups'/('smooth-signup-dev-'+datetime.now().strftime('%Y%m%d-%H%M%S-%f'))
for path,exists,original,updated in prepared:
    if exists:
        saved=backup/path
        saved.parent.mkdir(parents=True,exist_ok=True)
        saved.write_text(original)
for path,exists,original,updated in prepared:
    path.parent.mkdir(parents=True,exist_ok=True)
    path.write_text(updated)
    print('Updated:',path)
if prepared:print('Backup:',backup)
print('Patch complete. No Git commits or deployments performed by this patch.')
