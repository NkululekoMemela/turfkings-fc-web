#!/usr/bin/env python3
"""Restrict guest identities and bookings to server operations, preserving unrelated live rules."""
from pathlib import Path
from datetime import datetime
import argparse,hashlib,json,subprocess,urllib.request
# Apply only the guest-specific restrictions to the LIVE DEV rules.
EDITS=[['          && request.resource.data.get("profileOwnerUid", "") == request.auth.uid));\n', '          && request.resource.data.get("profileOwnerUid", "") == request.auth.uid\n          && request.resource.data.get("guestGrantId", "") == ""\n          && request.resource.data.get("isGuest", false) == false\n          && !signupId.matches(\'guest_.*\')));\n'], ['          && request.resource.data.get("payerUserId", "") == resource.data.get("payerUserId", "")\n', '          && resource.data.get("guestGrantId", "") == ""\n          && request.resource.data.get("guestGrantId", "") == ""\n          && !signupId.matches(\'guest_.*\')\n          && request.resource.data.get("payerUserId", "") == resource.data.get("payerUserId", "")\n'], ['      allow read: if !(collectionName in ["members", "players", "playerPhotos", "humanMembers", "pendingSignups", "matchSignups", "numberReservations", "numberOffers", "numberQuotes", "playerDebuts", "exhibitionTickets", "exhibitionWithdrawals"]);\n', '      allow read: if !(collectionName in ["members", "players", "playerPhotos", "humanMembers", "pendingSignups", "matchSignups", "numberReservations", "numberOffers", "numberQuotes", "playerDebuts", "exhibitionTickets", "exhibitionWithdrawals", "guestRefundRequests"]);\n'], ['          "publicMembers", "publicPlayers", "publicPlayerPhotos", "publicPendingSignups", "publicMatchSignups", "numberReservations", "numberOffers", "numberQuotes", "playerDebuts", "exhibitionTickets", "exhibitionWithdrawals"]);\n', '          "publicMembers", "publicPlayers", "publicPlayerPhotos", "publicPendingSignups", "publicMatchSignups", "numberReservations", "numberOffers", "numberQuotes", "playerDebuts", "exhibitionTickets", "exhibitionWithdrawals", "guestRefundRequests"]);\n'], ['    match /{topLevel}/{document=**} {\n', '    // Guest checkout records are server-owned; preserve legacy non-guest payment access.\n    function guestPayment(data) {\n      return data.get("guestGrantId", "") != ""\n        || data.get("signupDocId", "").matches(\'guest_.*\');\n    }\n    match /payments/{paymentId} {\n      allow read: if isSignedIn() && !isCameraSession()\n        && (!guestPayment(resource.data) || resource.data.get("userId", "") == request.auth.uid\n          || clubAdministrator(resource.data.get("activeClubId", resource.data.get("clubId", "!"))));\n      allow create: if isSignedIn() && !isCameraSession() && !guestPayment(request.resource.data);\n      allow update: if isSignedIn() && !isCameraSession()\n        && !guestPayment(resource.data) && !guestPayment(request.resource.data);\n      allow delete: if isSignedIn() && !isCameraSession() && !guestPayment(resource.data);\n    }\n\n    match /{topLevel}/{document=**} {\n'], ['      allow read, write: if !(topLevel in ["highlightThreads","highlightDiscussionLimits","highlightMediaJobs","clubAuthorityReminders", "clubAuthorityRequests", "clubAuthorityGrants", "clubAuthorityVerifiers", "clubAuthorityInbox", "clubAuthorityCommunityInbox", "clubAuthorityAudit", "clubAuthorityLimits"])\n', '      allow read, write: if !(topLevel in ["payments","guest-players","guestScoutCampaigns","guestScoutInboxes","guestScoutPreferences","highlightThreads","highlightDiscussionLimits","highlightMediaJobs","clubAuthorityReminders", "clubAuthorityRequests", "clubAuthorityGrants", "clubAuthorityVerifiers", "clubAuthorityInbox", "clubAuthorityCommunityInbox", "clubAuthorityAudit", "clubAuthorityLimits"])\n']]
def guest_rules(source):
 for before,after in EDITS:
  if after in source:continue
  assert source.count(before)==1,'STOP: Live rules differ at a guest access boundary. No deployment performed.'
  source=source.replace(before,after,1)
 return source
def digest(value):return hashlib.sha256(value.encode()).hexdigest()
def main():
 parser=argparse.ArgumentParser();parser.add_argument('--project',required=True);parser.add_argument('--check',action='store_true');parser.add_argument('--verify',action='store_true');args=parser.parse_args()
 assert args.project == 'five-asides-near-me-staging', 'This release is DEV only.'
 token=subprocess.check_output(['gcloud','auth','print-access-token'],text=True).strip()
 def get(resource):
  request=urllib.request.Request('https://firebaserules.googleapis.com/v1/'+resource,headers={'Authorization':'Bearer '+token,'X-Goog-User-Project':args.project})
  with urllib.request.urlopen(request,timeout=30) as response:return json.load(response)
 release=get('projects/'+args.project+'/releases/cloud.firestore');files=get(release['rulesetName'])['source']['files'];assert len(files)==1
 live=files[0]['content'];folder=Path('deploy/guest-scout')/args.project
 if args.check or args.verify:
  manifest=json.loads((folder/'baseline.json').read_text());target=(folder/'firestore.rules').read_text();assert digest(target)==manifest['after']
  assert digest(live) in ([manifest['after']] if args.verify else [manifest['before'],manifest['after']]),'Live rules changed. Prepare again before deploying.'
  print('Guest access rules verified:',args.project);return
 updated=guest_rules(live)
 backup=Path.home()/'Downloads/fanm-backups'/('guest-scout-'+args.project+'-'+datetime.now().strftime('%Y%m%d-%H%M%S-%f'));backup.mkdir(parents=True)
 (backup/'firestore.rules').write_text(live);(backup/'firebase.json').write_text(json.dumps({'firestore':{'rules':'firestore.rules'}}))
 folder.mkdir(parents=True,exist_ok=True);(folder/'firestore.rules').write_text(updated);(folder/'firebase.json').write_text(json.dumps({'firestore':{'rules':'firestore.rules'}}));(folder/'baseline.json').write_text(json.dumps({'before':digest(live),'after':digest(updated)}))
 print('Prepared guest access restrictions; unrelated live rules preserved. Backup:',backup)
if __name__=='__main__':main()
