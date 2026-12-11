#!/usr/bin/env python3
"""Guarded FANM development patch: manual playing addresses, working photo comments, inline videos and card downloads."""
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
    "file": "functions/fieldLogoStudio.cjs",
    "before": "6c61fc5fbf235e181ea5375714fc650f97316afee04d3832b5efae840495a297",
    "after": "3332dc2fd433d98081c5e54fde04c7053421286e2aeacccfc2aade235436778b",
    "edits": [
      [
        4702,
        4967,
        "      if(!input(draft.address,300))fail(\"Enter the Field address or playing location.\");\n"
      ]
    ]
  },
  {
    "file": "functions/fieldProfileUpdate.cjs",
    "before": "021839e1f1f596898f9098319992651d95df536ee175e356e1891d1f0e9cee76",
    "after": "3aa48aa552b4023e32503636d2132792f67ef4a761c55aedbe2b28364aeb11d8",
    "edits": [
      [
        1891,
        2202,
        "  const ref=db.doc(`leagueVenues/${id}`),staffRef=ref.collection(\"staff\").doc(user.uid);\n  const [initial,initialStaff]=await Promise.all([ref.get(),staffRef.get()]);\n  const staffCanEdit=staff=>staff?.status===\"active\"&&(staff.isAdministrator===true||[\"field_manager\",\"assistant_manager\"].includes(staff.role));\n  const ownerOrAdmin=venue=>venue && (venue.ownerUid===user.uid || venue.createdByUid===user.uid || (venue.adminUids || []).includes(user.uid) || user.email_verified===true && String(user.email || \"\").toLowerCase()===\"nkululekolerato@gmail.com\");\n  const authorized=(venue,staff=initialStaff.data())=>venue && (staffCanEdit(staff)||ownerOrAdmin(venue));\n"
      ],
      [
        5649,
        5801,
        "      const [snap,currentStaff]=await Promise.all([tx.get(ref),tx.get(staffRef)]),existing=snap.data();\n      if(!snap.exists || !authorized(existing,currentStaff.data())) fail(\"Field editing permission changed.\",403);\n"
      ],
      [
        6415,
        6705,
        "      const changedAddress=clean(draft.address,300)!==clean(existing.location?.address,300);\n      if(!clean(draft.address,300))fail(\"Enter the Field address or playing location.\");\n      const point=hasPoint?{latitude:Number(draft.latitude),longitude:Number(draft.longitude),googlePlaceId:clean(draft.googlePlaceId,200),placeId:clean(draft.googlePlaceId,200),verificationStatus:\"google_selected\"}:changedAddress?{latitude:null,longitude:null,googlePlaceId:\"\",placeId:\"\",verificationStatus:\"self_reported\"}:{};\n"
      ],
      [
        7076,
        7076,
        "      if(changedAddress||hasPoint){patch.latitude=point.latitude;patch.longitude=point.longitude;patch.googlePlaceId=point.googlePlaceId;patch.geo=hasPoint?{lat:point.latitude,lng:point.longitude}:null;}\n"
      ],
      [
        7341,
        7371,
        "      if(body.bankingDraft&&(ownerOrAdmin(existing)||(currentStaff.data()?.status===\"active\"&&currentStaff.data()?.isAdministrator===true))) {\n"
      ]
    ]
  },
  {
    "file": "functions/functionsBootstrap.cjs",
    "before": "3548d5d35c31ab9f4bc538d560767fa6405bc282dca3c42be6d850f0021159b3",
    "after": "ca3b7d5f4d178657e15daf80b9cd1b982e9ad1621225e60d2bd7469f8b48aea9",
    "edits": [
      [
        80,
        351,
        "const targets={highlightDiscussion:\"./highlightDiscussionHttp.cjs\",clubAuthority:\"./clubAuthorityHttp.cjs\",clubMerchants:\"./clubMerchantsHttp.cjs\",facebookReview:\"./facebookReviewHttp.cjs\",kitShop:\"./kitShopHttp.cjs\",companyClubs:\"./companyClubsHttp.cjs\",announceFieldPracticeSeason:\"./fieldPracticeAnnouncementHttp.cjs\"};\n"
      ]
    ]
  },
  {
    "file": "functions/highlightCommentAudience.cjs",
    "before": null,
    "after": "d7c1c1333de4fa38d7127af3b142c7165e0d9a5b9003ca2b69eb02d8c3f1bb1c",
    "edits": [
      [
        0,
        0,
        "const valid=uid=>typeof uid===\u0027string\u0027&&/^[A-Za-z0-9_-]{1,150}$/.test(uid);\nconst canDiscuss=row=>row.status===\u0027active\u0027&&![\u0027spectator\u0027,\u0027viewer\u0027].includes(row.role);\nasync function commentAudience(db,context,auth){\n const ids=new Set();\n async function club(clubId){\n  const ref=db.doc(`clubs/${clubId}`),[snapshot,members]=await Promise.all([ref.get(),ref.collection(\u0027members\u0027).get()]),data=snapshot.data();\n  if(!data||data.deleted||data.status===\u0027deleted\u0027)return;\n  for(const uid of [data.ownerUid,data.createdByUid,...(data.adminUids||[])])if(valid(uid))ids.add(uid);\n  for(const doc of members.docs){const m=doc.data();if(!canDiscuss(m))continue;\n   if(valid(m.uid)){ids.add(m.uid);continue;}\n   if(m.email)try{const user=await auth.getUserByEmail(String(m.email).trim().toLowerCase());if(user.emailVerified&&!user.disabled&&valid(user.uid))ids.add(user.uid);}catch(error){if(![\u0027auth/user-not-found\u0027,\u0027auth/invalid-email\u0027].includes(error.code))throw error;}\n  }\n }\n if(context.kind===\u0027club\u0027)await club(context.ownerId);\n else{\n  const ref=db.doc(`leagueVenues/${context.ownerId}`),[snapshot,staff,links]=await Promise.all([ref.get(),ref.collection(\u0027staff\u0027).get(),db.collection(\u0027clubFieldMemberships\u0027).where(\u0027venueId\u0027,\u0027==\u0027,context.ownerId).get()]),data=snapshot.data();\n  if(!data||data.deleted||data.status===\u0027deleted\u0027)return [];\n  for(const uid of [data.ownerUid,data.createdByUid,...(data.adminUids||[])])if(valid(uid))ids.add(uid);\n  for(const doc of staff.docs){const row=doc.data();if(canDiscuss(row)&&valid(row.uid||doc.id))ids.add(row.uid||doc.id);}\n  const active=links.docs.filter(doc=>doc.data().status===\u0027active\u0027);\n  for(let start=0;start<active.length;start+=4)await Promise.all(active.slice(start,start+4).map(doc=>club(doc.id)));\n }\n return [...ids];\n}\nmodule.exports={commentAudience};\n"
      ]
    ]
  },
  {
    "file": "functions/highlightDiscussion.cjs",
    "before": "0d841d6d0ffe0c40cfb159adc860c72d9846631b69419d6bed545a6831091686",
    "after": "686be507c29db068c0bb5aa25d88704d56eb98d06bcdc6bb8bd462f154a8e632",
    "edits": [
      [
        978,
        1081,
        "  if(staff?.status===\u0027active\u0027)return {moderator:staff.isAdministrator===true||staff.role===\u0027referee\u0027,canComment:![\u0027spectator\u0027,\u0027viewer\u0027].includes(staff.role)};\n"
      ],
      [
        1176,
        1315,
        "  for(const link of links.docs)if(link.data().status===\u0027active\u0027)try{const member=await access(db,user,\u0027club\u0027,link.id);return {...member,moderator:false,clubId:link.id};}catch{}\n"
      ],
      [
        1380,
        1609,
        "  for(const doc of members.docs){const m=doc.data();if(m.status===\u0027active\u0027&&(m.uid===user.uid||(user.email&&String(m.email||\u0027\u0027).toLowerCase()===user.email.toLowerCase())))return {moderator:[\u0027admin\u0027,\u0027captain\u0027].includes(m.role),canComment:![\u0027spectator\u0027,\u0027viewer\u0027].includes(m.role),clubId:ownerId,member:m};}\n"
      ],
      [
        2827,
        2964,
        " if(action===\u0027list\u0027||action===\u0027preview\u0027){\n  const limit=action===\u0027preview\u0027?1:30;let query=thread.collection(\u0027comments\u0027).orderBy(\u0027createdAtMs\u0027,\u0027desc\u0027).orderBy(\u0027__name__\u0027,\u0027desc\u0027);\n"
      ],
      [
        3226,
        3532,
        "  return {canComment:permission.canComment!==false,...((body.includeClip===true||(action===\u0027list\u0027&&body.omitClip!==true))?{clip:{...clip,id:c.clipId,clipId:c.clipId,matchId:c.matchId}}:{}),comments:snap.docs.map(d=>({id:d.id,...d.data(),canDelete:permission.moderator||d.data().uid===user.uid})),muted:pref.data()?.muted===true,next:action!==\u0027preview\u0027&&snap.size===limit?{time:snap.docs.at(-1).data().createdAtMs,id:snap.docs.at(-1).id}:null};\n"
      ],
      [
        3938,
        3938,
        " if(action===\u0027post\u0027&&permission.canComment===false)throw Error(\u0027Spectator accounts cannot post comments.\u0027);\n"
      ],
      [
        4143,
        4143,
        " const photoUrl=await require(\u0027./notificationMedia.cjs\u0027).senderPortrait(db,permission.clubId||(c.kind===\u0027club\u0027?c.ownerId:\u0027\u0027),user.uid)||(String(user.picture||\u0027\u0027).startsWith(\u0027https://\u0027)?user.picture:\u0027\u0027);\n"
      ],
      [
        4956,
        5052,
        "  tx.set(ref,{uid:user.uid,name:String(permission.member?.fullName||permission.member?.name||user.name||\u0027Player\u0027).slice(0,80),photoUrl,text,createdAtMs:now});\n"
      ],
      [
        6034,
        6248,
        " const thread=db.doc(`highlightThreads/${threadId}`),[parent,comment]=await Promise.all([thread.get(),thread.collection(\u0027comments\u0027).doc(commentId).get()]);\n"
      ],
      [
        6759,
        7668,
        " const runtime=require(\u0027./notificationRuntime.cjs\u0027);\n const ids=(await require(\u0027./highlightCommentAudience.cjs\u0027).commentAudience(db,c,auth)).filter(uid=>uid!==message.uid);\n if(!ids.length)return;\n const records=await runtime.registeredTokens(db,ids),devices=new Map();\n for(const record of records){if(!devices.has(record.uid))devices.set(record.uid,[]);devices.get(record.uid).push(record);}\n const wanted=ids.filter(uid=>devices.has(uid));\n for(let start=0;start<wanted.length;start+=6){\n  const outcomes=await Promise.allSettled(wanted.slice(start,start+6).map(async uid=>{\n   if((await thread.collection(\u0027preferences\u0027).doc(uid).get()).data()?.muted)return;\n   let recipient;try{recipient=await auth.getUser(uid);}catch(error){if([\u0027auth/user-not-found\u0027,\u0027auth/invalid-uid\u0027].includes(error.code))return;throw error;}\n   if(!recipient.emailVerified||recipient.disabled)return;\n   const image=clip.thumbnailUrl||clip.posterUrl||clip.previewImageUrl||\u0027\u0027;\n   await send({tokenRecords:devices.get(uid),title:`${message.name} \u00b7 Video comment`,body:runtime.preview(message.text),imageUrl:image,data:{type:\u0027highlight_comment\u0027,eventId:commentId,matchId:c.matchId,clipId:c.clipId,kind:c.kind,ownerId:c.ownerId,[c.kind===\u0027field\u0027?\u0027venueId\u0027:\u0027clubId\u0027]:c.ownerId,groupLogoUrl:image,contentImageUrl:image}});\n  }));\n  const failed=outcomes.find(result=>result.status===\u0027rejected\u0027);if(failed)throw failed.reason;\n"
      ],
      [
        7673,
        7994,
        "exports.onHighlightComment=onDocumentCreated({region:\u0027us-central1\u0027,document:\u0027highlightThreads/{threadId}/comments/{commentId}\u0027,retry:true,timeoutSeconds:180,maxInstances:5},event=>notifyComment({db:getFirestore(),...event.params,send:options=>require(\u0027./notificationRuntime.cjs\u0027).reliableBatch({db:getFirestore(),messaging:getMessaging(),...options})}));\n"
      ]
    ]
  },
  {
    "file": "functions/highlightDiscussionHttp.cjs",
    "before": null,
    "after": "c891383a653c1bed13f893479dc6e31a3a68f6b84adff34d8fac5c6673e3dc40",
    "edits": [
      [
        0,
        0,
        "const {getApps,initializeApp}=require(\u0027firebase-admin/app\u0027);\nif(!getApps().length)initializeApp();\nexports.highlightDiscussion=require(\u0027./highlightDiscussion.cjs\u0027).highlightDiscussion;\n"
      ]
    ]
  },
  {
    "file": "scripts/checkCommentServices.py",
    "before": null,
    "after": "ec94e5ff68858fc1e3a0e21fca00e5e60bde82d93066c72b21e358c0791b457c",
    "edits": [
      [
        0,
        0,
        "#!/usr/bin/env python3\n\"\"\"Read-only checks for native comment access in both Firebase environments.\"\"\"\nimport concurrent.futures,json,urllib.request,urllib.error\nPROJECTS=[\u0027five-asides-near-me-staging\u0027,\u0027five-asides-near-me\u0027]\ndef check(project):\n url=f\u0027https://us-central1-{project}.cloudfunctions.net/highlightDiscussion\u0027\n for origin in [\u0027http://localhost\u0027,\u0027https://localhost\u0027]:\n  request=urllib.request.Request(url,method=\u0027OPTIONS\u0027,headers={\u0027Origin\u0027:origin,\u0027Access-Control-Request-Method\u0027:\u0027POST\u0027,\u0027Access-Control-Request-Headers\u0027:\u0027authorization,content-type\u0027})\n  with urllib.request.urlopen(request,timeout=45) as response:\n   assert response.status==204 and response.headers.get(\u0027Access-Control-Allow-Origin\u0027) in [origin,\u0027*\u0027],f\u0027{project}: native comment access unavailable\u0027\n request=urllib.request.Request(url,data=b\u0027{}\u0027,method=\u0027POST\u0027,headers={\u0027Content-Type\u0027:\u0027application/json\u0027,\u0027Origin\u0027:\u0027http://localhost\u0027})\n try:urllib.request.urlopen(request,timeout=45)\n except urllib.error.HTTPError as error:\n  result=json.load(error);assert error.code==401 and \u0027Sign in\u0027 in result.get(\u0027error\u0027,\u0027\u0027),f\u0027{project}: unexpected sign-in response\u0027\n else:raise AssertionError(f\u0027{project}: unsigned comment request was accepted\u0027)\n return f\u0027{project}: comment endpoint reachable, native access allowed, sign-in required\u0027\nwith concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:\n for line in pool.map(check,PROJECTS):print(line)\n"
      ]
    ]
  },
  {
    "file": "scripts/prepareComfortProduction.py",
    "before": null,
    "after": "65554b6def0d8bf69d441056938effa63f0c00b59855dacd366bf1900e9b9c78",
    "edits": [
      [
        0,
        0,
        "#!/usr/bin/env python3\n\"\"\"Protect private video discussions while preserving the live production rules.\"\"\"\nfrom pathlib import Path\nfrom datetime import datetime\nimport argparse,hashlib,json,re,subprocess,urllib.request\nPROJECT=\u0027five-asides-near-me\u0027\nOUTPUT=Path(\u0027deploy/production-comfort\u0027)\nROOTS=[\u0027highlightThreads\u0027,\u0027highlightDiscussionLimits\u0027,\u0027highlightMediaJobs\u0027,\u0027clubAuthorityRequests\u0027,\u0027clubAuthorityGrants\u0027,\u0027clubAuthorityVerifiers\u0027,\u0027clubAuthorityInbox\u0027,\u0027clubAuthorityCommunityInbox\u0027,\u0027clubAuthorityAudit\u0027,\u0027clubAuthorityLimits\u0027,\u0027clubAuthorityReminders\u0027,\u0027clubMerchantConnections\u0027,\u0027clubMerchantAudit\u0027]\nGRANT_RULES=json.loads(r\u0027\u0027\u0027{\"old\": \"function confirmedClubCreator(clubId) {\\n      let path = /databases/$(database)/documents/clubAuthorityGrants/$(request.auth.uid + \\\"__\\\" + clubId);\\n      let grant = get(path).data;\\n      return request.auth.token.email_verified == true && exists(path) && grant.status == \\\"approved\\\"\\n        && grant.ownerUid == request.auth.uid && grant.clubId == clubId\\n        && grant.clubName == request.resource.data.name\\n        && (grant.method == \\\"community\\\" || (grant.method == \\\"field\\\"\\n          && get(/databases/$(database)/documents/clubAuthorityVerifiers/$(grant.venueId)).data.status == \\\"approved\\\"\\n          && get(/databases/$(database)/documents/clubAuthorityVerifiers/$(grant.venueId)).data.ownerUid\\n            == get(/databases/$(database)/documents/leagueVenues/$(grant.venueId)).data.ownerUid\\n          && get(/databases/$(database)/documents/clubAuthorityVerifiers/$(grant.venueId)).data.managementPhone\\n            == get(/databases/$(database)/documents/leagueVenues/$(grant.venueId)).data.managementPhone\\n          && get(/databases/$(database)/documents/leagueVenues/$(grant.venueId)).data.ownerUid != request.auth.uid\\n          && get(/databases/$(database)/documents/leagueVenues/$(grant.venueId)).data.get(\\\"deleted\\\",false) != true\\n          && get(/databases/$(database)/documents/leagueVenues/$(grant.venueId)).data.get(\\\"status\\\",\\\"\\\") != \\\"deleted\\\"));\\n    }\", \"current\": \"function confirmedClubCreator(clubId) {\\n      let path = /databases/$(database)/documents/clubAuthorityGrants/$(request.auth.uid + \\\"__\\\" + clubId);\\n      let grant = get(path).data;\\n      return request.auth.token.email_verified == true && exists(path) && (grant.status == \\\"approved\\\" || (grant.status == \\\"pending\\\" && grant.get(\\\"setupAllowed\\\",false) == true))\\n        && grant.ownerUid == request.auth.uid && grant.clubId == clubId\\n        && grant.clubName == request.resource.data.name\\n        && (grant.status == \\\"pending\\\" || grant.method == \\\"community\\\" || (grant.method == \\\"field\\\"\\n          && get(/databases/$(database)/documents/clubAuthorityVerifiers/$(grant.venueId)).data.status == \\\"approved\\\"\\n          && get(/databases/$(database)/documents/clubAuthorityVerifiers/$(grant.venueId)).data.ownerUid\\n            == get(/databases/$(database)/documents/leagueVenues/$(grant.venueId)).data.ownerUid\\n          && get(/databases/$(database)/documents/clubAuthorityVerifiers/$(grant.venueId)).data.managementPhone\\n            == get(/databases/$(database)/documents/leagueVenues/$(grant.venueId)).data.managementPhone\\n          && get(/databases/$(database)/documents/leagueVenues/$(grant.venueId)).data.ownerUid != request.auth.uid\\n          && get(/databases/$(database)/documents/leagueVenues/$(grant.venueId)).data.get(\\\"deleted\\\",false) != true\\n          && get(/databases/$(database)/documents/leagueVenues/$(grant.venueId)).data.get(\\\"status\\\",\\\"\\\") != \\\"deleted\\\"));\\n    }\"}\u0027\u0027\u0027)\ndef sha(text):return hashlib.sha256(text.encode()).hexdigest()\ndef protect_comments(source):\n pattern=r\u0027(match /\\{topLevel\\}/\\{document=\\*\\*\\}\\s*\\{\\s*allow read, write:\\s*if\\s+)([^;]+);\u0027\n matches=list(re.finditer(pattern,source));assert len(matches)==1,\u0027STOP: Production fallback differs. Nothing will be deployed. Share this output.\u0027\n match=matches[0];condition=match[2]\n negatives=re.findall(r\u0027!\\s*\\(\\s*topLevel\\s+in\\s+\\[([^]]+)\\]\\s*\\)\u0027,condition)\n if any(all(json.dumps(root) in exclusion for root in ROOTS) for exclusion in negatives):return source\n protection=\u0027!(topLevel in \u0027+json.dumps(ROOTS)+\u0027)\u0027\n replacement=match[1]+protection+\u0027 && (\u0027+condition.strip()+\u0027);\u0027\n return source[:match.start()]+replacement+source[match.end():]\ndef prepare_verification(source):\n match=re.search(r\u0027function confirmedClubCreator\\(clubId\\)\\s*\\{.*?\\n\\s*\\}\u0027,source,re.S)\n assert match,\u0027STOP: Production Club admission rules need review. Nothing will be deployed.\u0027\n normalized=lambda value:re.sub(r\u0027\\s+\u0027,\u0027 \u0027,value).strip()\n if normalized(match[0])==normalized(GRANT_RULES[\u0027current\u0027]):return source\n assert normalized(match[0])==normalized(GRANT_RULES[\u0027old\u0027]),\u0027STOP: Production Club admission rules differ from the reviewed versions. Nothing will be deployed.\u0027\n return source[:match.start()]+GRANT_RULES[\u0027current\u0027]+source[match.end():]\ndef main():\n parser=argparse.ArgumentParser(description=__doc__);parser.add_argument(\u0027--verify\u0027,action=\u0027store_true\u0027);parser.add_argument(\u0027--check-baseline\u0027,action=\u0027store_true\u0027);parser.add_argument(\u0027--self-test\u0027,action=\u0027store_true\u0027);args=parser.parse_args()\n if args.self_test:\n  sample=\u0027match /{topLevel}/{document=**} { allow read, write: if isSignedIn() && topLevel != \"leagueVenues\"; }\u0027\n  updated=protect_comments(sample);assert updated!=sample and \u0027topLevel != \"leagueVenues\"\u0027 in updated;assert protect_comments(updated)==updated\n  try:protect_comments(\u0027unexpected rules\u0027)\n  except AssertionError:pass\n  else:raise AssertionError(\u0027Unknown fallback accepted\u0027)\n  assert prepare_verification(GRANT_RULES[\u0027old\u0027])==GRANT_RULES[\u0027current\u0027];assert prepare_verification(GRANT_RULES[\u0027current\u0027])==GRANT_RULES[\u0027current\u0027]\n  print(\u0027Production rules preservation and provisional setup checks passed.\u0027);return\n assert subprocess.check_output([\u0027git\u0027,\u0027branch\u0027,\u0027--show-current\u0027],text=True).strip()==\u0027fanm-development\u0027,\u0027STOP: Use fanm-development.\u0027\n token=subprocess.check_output([\u0027gcloud\u0027,\u0027auth\u0027,\u0027print-access-token\u0027],text=True).strip()\n def get(resource):\n  request=urllib.request.Request(\u0027https://firebaserules.googleapis.com/v1/\u0027+resource,headers={\u0027Authorization\u0027:\u0027Bearer \u0027+token,\u0027X-Goog-User-Project\u0027:PROJECT})\n  with urllib.request.urlopen(request,timeout=30) as response:return json.load(response)\n release=get(f\u0027projects/{PROJECT}/releases/cloud.firestore\u0027);files=get(release[\u0027rulesetName\u0027]).get(\u0027source\u0027,{}).get(\u0027files\u0027,[])\n assert len(files)==1,\u0027STOP: Unexpected production rules source count.\u0027\n live=files[0][\u0027content\u0027];target=OUTPUT/\u0027firestore.rules\u0027;manifest=OUTPUT/\u0027baseline.json\u0027\n if args.verify or args.check_baseline:\n  assert target.exists() and manifest.exists(),\u0027Prepare the production rules first.\u0027\n  saved=json.loads(manifest.read_text());assert sha(target.read_text())==saved[\u0027afterSha256\u0027],\u0027STOP: Prepared rules were modified.\u0027\n  allowed=[sha(target.read_text())]\n  if args.check_baseline:allowed.append(json.loads(manifest.read_text())[\u0027beforeSha256\u0027])\n  assert sha(live) in allowed,\u0027STOP: Production rules changed since preparation. No deployment should proceed.\u0027\n  print(\u0027Production rules verified.\u0027 if args.verify else \u0027Production rules baseline unchanged.\u0027);return\n updated=protect_comments(prepare_verification(live))\n if target.exists():assert target.read_text()==updated,\u0027STOP: Existing production-comfort rules differ. Nothing overwritten.\u0027\n backup=Path.home()/\u0027Downloads/fanm-backups\u0027/(\u0027comfort-production-\u0027+datetime.now().strftime(\u0027%Y%m%d-%H%M%S-%f\u0027));backup.mkdir(parents=True)\n (backup/\u0027firestore.rules\u0027).write_text(live);(backup/\u0027firestore-release.json\u0027).write_text(json.dumps(release,indent=2));(backup/\u0027firebase.json\u0027).write_text(json.dumps({\u0027firestore\u0027:{\u0027rules\u0027:\u0027firestore.rules\u0027}},indent=2))\n OUTPUT.mkdir(parents=True,exist_ok=True);target.write_text(updated)\n (OUTPUT/\u0027storage.rules\u0027).write_text(Path(\u0027storage.rules\u0027).read_text())\n (OUTPUT/\u0027firebase.json\u0027).write_text(json.dumps({\u0027firestore\u0027:{\u0027rules\u0027:\u0027firestore.rules\u0027},\u0027storage\u0027:{\u0027rules\u0027:\u0027storage.rules\u0027},\u0027emulators\u0027:{\u0027firestore\u0027:{\u0027port\u0027:8188},\u0027storage\u0027:{\u0027port\u0027:9298},\u0027ui\u0027:{\u0027enabled\u0027:False},\u0027singleProjectMode\u0027:True}},indent=2))\n manifest.write_text(json.dumps({\u0027beforeSha256\u0027:sha(live),\u0027afterSha256\u0027:sha(updated),\u0027project\u0027:PROJECT},indent=2))\n print(\u0027Prepared production rules. Existing Field permissions preserved; provisional Club setup remains independently reviewed. No deployment performed.\u0027)\n print(\u0027Rollback configuration:\u0027,backup/\u0027firebase.json\u0027)\nif __name__==\u0027__main__\u0027:main()\n"
      ]
    ]
  },
  {
    "file": "src/App.jsx",
    "before": "913eb93223f220326da903a0e7a564df275c2223ae7dc73b7529b32e9c45fb47",
    "after": "d9222a1a6000cc0ce439ed50372494543a9bec725d25ddce8001a2b12f183c7a",
    "edits": [
      [
        94221,
        94372,
        "          const discussion=await highlightDiscussionRequest({action:\u0027list\u0027,includeClip:true,kind:\u0027club\u0027,ownerId:data.ownerId,matchId:data.matchId,clipId:data.clipId});\n"
      ]
    ]
  },
  {
    "file": "src/components/ClubAuthorityPanel.jsx",
    "before": "72e73f5fb31912acccd7e086394f351615fce7a8e5f483d36bb0befe44b19099",
    "after": "d96c24362f5bb4ce55f1811765586fc16e4f5e732ffca93a61337082a79f8c78",
    "edits": [
      [
        3954,
        4052,
        "   <p>Select a registered Field that knows {clubName||\u0027your Club\u0027}. With your permission, we\u2019ll contact its management to confirm your role.</p>\n"
      ]
    ]
  },
  {
    "file": "src/components/HighlightComments.css",
    "before": "f51742b33a6f5f8b2a80bc6234a955fc8146f69901ad7a229b2559f369d331cd",
    "after": "f065647453080b80359db546f9ad90e4cf47ded017742764f1b8f3e663dc5080",
    "edits": [
      [
        0,
        1552,
        ".fanm-comments{margin:5px 0 0;color:#e6f4f0;font-size:12px}.fanm-comments button{color:#e5fff5;background:#153d3b;border:1px solid #a4d4c530;border-radius:16px;min-height:32px;padding:5px 10px;font:inherit;cursor:pointer}.fanm-comments .fanm-comment-preview{display:flex;align-items:center;gap:8px;width:100%;border:0;background:transparent;padding:5px 2px;text-align:left;border-radius:0}.fanm-comment-preview>span:nth-child(2){flex:1;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;min-width:0}.fanm-comment-preview strong{font-size:11px;color:#c6f4e3;margin-right:5px}.fanm-comment-avatar{display:grid;place-items:center;flex:0 0 28px;width:28px;height:28px;overflow:hidden;border-radius:50%;border:1px solid #b0d4cd88;color:#e0fff0;background:#26454e;font-size:11px}.fanm-comment-avatar img{width:100%;height:100%;object-fit:cover}.fanm-comment-placeholder{color:#a3bdc6;font-size:11px}.fanm-comment-chevron{color:#9bc8bf;font-size:12px}.fanm-comments-panel{background:#07192380;border-radius:12px;padding:7px}.fanm-comments-toolbar{display:flex;align-items:center;justify-content:space-between;color:#b4d1cb}.fanm-comments-toolbar button{font-size:10px;padding:4px 8px;min-height:28px;background:none}.fanm-comments ol{list-style:none;max-height:220px;overflow:auto;overscroll-behavior:contain;padding:0;margin:5px 0}.fanm-comments li{display:flex;gap:8px;padding:7px 0}.fanm-comments li>div{min-width:0;overflow-wrap:anywhere;flex:1}.fanm-comments li strong{display:block;font-size:11px;color:#bfe9d8;margin-bottom:3px}.fanm-comments li span:not(.fanm-comment-avatar){white-space:pre-wrap;font-size:12px;line-height:1.4}.fanm-comments li button{display:block;font-size:10px;min-height:24px;padding:2px 0;background:none;border:0;color:#9fb8c4}.fanm-comments form{display:flex;align-items:center;gap:7px}.fanm-comments-label{min-width:0;flex:1}.fanm-comments textarea{display:block;box-sizing:border-box;width:100%;border:1px solid #94c6bb40;border-radius:20px;background:#102935;color:#fff;resize:vertical;min-height:38px;max-height:120px;padding:10px;font:inherit;font-size:12px}.fanm-comments form button{min-width:36px;min-height:36px;border-radius:50%;font-size:14px}.fanm-comments button:disabled{opacity:.45}.fanm-comments p[role=alert]{color:#ffd2d2;font-size:11px;line-height:1.4}.fanm-comment-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}\n\n.fanm-comment-avatar{position:relative}.fanm-comment-avatar img{position:absolute;inset:0}.fanm-comment-avatar img[hidden]{display:none}\n"
      ]
    ]
  },
  {
    "file": "src/components/HighlightComments.jsx",
    "before": "bd87c9907e195ee94436737971c3900dae3cd91481ff1704a45478c81657e34e",
    "after": "56de7bc5e4cf78ca3274d7e0a4920be6e66fb48cc213d8b382e2bb8f25189a87",
    "edits": [
      [
        55,
        55,
        "import {onAuthStateChanged} from \u0027firebase/auth\u0027;\nimport {auth} from \u0027../firebaseConfig.js\u0027;\n"
      ],
      [
        174,
        174,
        "function Avatar({url,name}){return <span className=\"fanm-comment-avatar\"><span>{String(name||\u0027P\u0027).trim().slice(0,1).toUpperCase()}</span>{url&&<img src={url} alt=\"\" loading=\"lazy\" onError={event=>{event.currentTarget.hidden=true;}}/>}</span>;}\n"
      ],
      [
        254,
        1127,
        " const section=useRef(null),epoch=useRef(0),request=useRef(null),snapshot=useRef({open:false,next:null});\n const [user,setUser]=useState(()=>auth.currentUser),[open,setOpen]=useState(initialOpen),[near,setNear]=useState(false),[items,setItems]=useState([]),[text,setText]=useState(\u0027\u0027),[error,setError]=useState(\u0027\u0027),[busy,setBusy]=useState(false),[muted,setMuted]=useState(false),[next,setNext]=useState(null),[allowed,setAllowed]=useState(true);\n const matchId=String(highlight.matchId||highlight.matchContext?.matchId||\u0027\u0027),clipId=String(highlight.clipId||highlight.id||\u0027\u0027),key=JSON.stringify([scope?.kind,scope?.ownerId,matchId,clipId,user?.uid]);\n const body={kind:scope?.kind,ownerId:scope?.ownerId,matchId,clipId};\n const canPost=Boolean(user?.emailVerified&&scope?.canComment!==false&&allowed);\n snapshot.current={open,next};\n"
      ],
      [
        1162,
        1162,
        "  if(!user?.emailVerified||!scope?.ownerId||!matchId||!clipId)return;\n"
      ],
      [
        1193,
        1558,
        "  try{const result=await highlightDiscussionRequest({...body,omitClip:true,action:open?\u0027list\u0027:\u0027preview\u0027,...(append&&next?{before:next}:{})});if(version!==epoch.current)return;\n   setItems(old=>append?[...old,...result.comments.filter(c=>!old.some(o=>o.id===c.id))]:result.comments);setNext(result.next);setMuted(result.muted);setAllowed(result.canComment!==false);setError(\u0027\u0027);\n  }catch(e){if(version===epoch.current)setError(e.message);}\n"
      ],
      [
        1562,
        2089,
        " useEffect(()=>onAuthStateChanged(auth,setUser),[]);\n useEffect(()=>{epoch.current++;setItems([]);setNext(null);setText(\u0027\u0027);setError(\u0027\u0027);setAllowed(true);request.current=null;\n  try{const focus=JSON.parse(sessionStorage.getItem(\u0027fanm-highlight-comment-focus\u0027)||\u0027null\u0027);if(focus&&focus.kind===scope?.kind&&focus.ownerId===scope?.ownerId&&focus.matchId===matchId&&focus.clipId===clipId){setOpen(true);sessionStorage.removeItem(\u0027fanm-highlight-comment-focus\u0027);requestAnimationFrame(()=>section.current?.scrollIntoView({block:\u0027center\u0027,behavior:\u0027smooth\u0027}));}else setOpen(initialOpen);}catch{}\n  return()=>{epoch.current++;};\n },[key]);\n useEffect(()=>{const node=section.current;if(!node)return;if(typeof IntersectionObserver!==\u0027function\u0027){setNear(true);return;}const observer=new IntersectionObserver(entries=>setNear(entries[0]?.isIntersecting===true),{rootMargin:\u0027100px\u0027});observer.observe(node);return()=>observer.disconnect();},[]);\n useEffect(()=>{if(!near||!user?.emailVerified)return;load();const timer=setInterval(()=>{if(!document.hidden&&!(snapshot.current.open&&snapshot.current.next))load();},20000);return()=>{clearInterval(timer);epoch.current++;};},[near,open,key]);\n"
      ],
      [
        2116,
        2226,
        "  event.preventDefault();if(busy||!canPost||!text.trim())return;const version=epoch.current;setBusy(true);setError(\u0027\u0027);\n"
      ],
      [
        2641,
        3677,
        " const latest=items[0];\n return <section ref={section} id={`comment-${clipId}`} className=\"fanm-comments\" aria-label=\"Comments\">\n <button type=\"button\" className=\"fanm-comment-preview\" aria-expanded={open} aria-label={open?\u0027Close comments\u0027:\u0027Open comments\u0027} onClick={()=>setOpen(v=>!v)}><Avatar url={latest?.photoUrl||(!latest?user?.photoURL:\u0027\u0027)} name={latest?.name||user?.displayName}/><span>{latest?<><strong>{latest.name}</strong> {latest.text}</>:<span className=\"fanm-comment-placeholder\">{user?.emailVerified?\u0027Add a comment\u2026\u0027:\u0027Sign in to comment\u0027}</span>}</span><span className=\"fanm-comment-chevron\" aria-hidden=\"true\">{open?\u0027\u2303\u0027:\u0027\ud83d\udcac\u0027}</span></button>\n {open&&<div className=\"fanm-comments-panel\">\n <div className=\"fanm-comments-toolbar\"><small>Comments</small>{user?.emailVerified&&<button type=\"button\" onClick={async()=>{try{const result=await highlightDiscussionRequest({...body,action:\u0027mute\u0027,muted:!muted});setMuted(result.muted);}catch(e){setError(e.message);}}}>{muted?\u0027Unmute\u0027:\u0027Mute\u0027}</button>}</div>\n <ol>{[...items].reverse().map(comment=><li key={comment.id}><Avatar url={comment.photoUrl} name={comment.name}/><div><strong>{comment.name}</strong><span>{comment.text}</span>{comment.canDelete&&<button type=\"button\" aria-label={`Delete comment by ${comment.name}`} onClick={async()=>{try{await highlightDiscussionRequest({...body,action:\u0027delete\u0027,commentId:comment.id});await load();}catch(e){setError(e.message);}}}>Remove</button>}</div></li>)}</ol>\n"
      ],
      [
        3759,
        4144,
        " {canPost?<form onSubmit={post}><Avatar url={user?.photoURL} name={user?.displayName}/><label className=\"fanm-comments-label\"><span className=\"fanm-comment-sr\">Your comment</span><textarea value={text} maxLength={400} rows={1} placeholder=\"Add a comment\u2026\" onChange={event=>setText(event.target.value)}/></label><button disabled={busy||!text.trim()} aria-label=\"Send comment\">{busy?\u0027\u2026\u0027:\u0027\u27a4\u0027}</button></form>:<p className=\"fanm-comment-placeholder\">{user?.emailVerified?\u0027Only Club members and Field staff can comment.\u0027:\u0027Sign in with your player account to comment.\u0027}</p>}\n {error&&<p role=\"alert\">{error}<button type=\"button\" onClick={()=>load()}>Retry</button></p>}\n </div>}\n"
      ]
    ]
  },
  {
    "file": "src/components/HighlightPlayback.css",
    "before": "4671032e7f40b77d93f08830d0610cb8389894d07dcb6883e1672d330a90c647",
    "after": "1c797b5f18fc43f684b2b3be5d6b9a5e55d2080c2e36f414f2f49d55e750f67a",
    "edits": [
      [
        15325,
        15325,
        "/* Playback stays in the feed and never opens a second viewer. */\n.fanm-inline-clip{position:relative;width:100%;aspect-ratio:16/9;overflow:hidden;border-radius:12px;background:linear-gradient(145deg,#1c474d,#071a28)}.fanm-inline-clip .fanm-clip-preview{position:relative;display:block;width:100%;height:100%;max-height:none!important;aspect-ratio:auto;object-fit:contain;background:transparent;opacity:0;z-index:1}.fanm-inline-clip.has-frame .fanm-clip-preview,.fanm-inline-clip.is-playing .fanm-clip-preview{opacity:1}.fanm-inline-poster{position:absolute;inset:0;display:block;width:100%;height:100%;object-fit:contain;background:#081620}.fanm-inline-placeholder{position:absolute;inset:0;display:grid;align-content:center;justify-items:center;gap:8px;color:#b7d8da;background:radial-gradient(ellipse at 70% 0,#35626c66,transparent),repeating-linear-gradient(0deg,transparent 0 25px,#b7d8da0a 26px 27px)}.fanm-inline-placeholder>span{font-size:24px;opacity:.4}.fanm-inline-placeholder small{font-size:11px;opacity:.6}.fanm-inline-play{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);z-index:3;width:46px;height:46px;border-radius:50%;border:1px solid #e6fff59c;background:#0b2529bd;color:white;display:grid;place-items:center;font-size:19px;cursor:pointer;box-shadow:0 2px 18px #0005}.fanm-inline-caption{position:absolute;inset:auto 0 0;z-index:2;pointer-events:none;padding:22px 10px 9px;background:linear-gradient(transparent,#05131de0);font-size:11px;color:white;display:grid;gap:4px}.fanm-inline-caption span{font-size:10px}.fanm-inline-clip.has-frame .fanm-inline-caption{bottom:36px;background:none;padding-top:5px;text-shadow:0 1px 4px #000}.fanm-inline-clip.is-playing .fanm-inline-caption{display:none}.video-highlights-page .tkh-card .fanm-clip-social{position:static!important;max-width:none;justify-content:flex-end;padding:5px 0 0!important;min-height:30px}.video-highlights-page .tkh-card .fanm-clip-social .tkh-btn{background:transparent!important;border-color:#c0e1cf35!important}.video-highlights-page .fanm-clip-number{font-size:10px;padding:4px 6px}.fanm-inline-clip .fanm-inline-play:focus-visible{outline:2px solid #9cf5cd;outline-offset:3px}\n\n.fanm-inline-buffering{width:18px;height:18px;border:2px solid #ffffff44;border-top-color:#fff;border-radius:50%;animation:fanm-inline-spin .8s linear infinite}@keyframes fanm-inline-spin{to{transform:rotate(360deg)}}@media(prefers-reduced-motion:reduce){.fanm-inline-buffering{animation:none}}\n.fanm-inline-clip .fanm-clip-preview{pointer-events:auto}\n"
      ]
    ]
  },
  {
    "file": "src/components/HighlightPlayback.jsx",
    "before": "3881327d02bd9b7c6940d8124d4a4688d36d94a65168f7d92de02ed60f035296",
    "after": "5712eb04b927ff66e8f079ca446297f82c9ccd32e131f4e0359f947f9970f014",
    "edits": [
      [
        0,
        329,
        "import React,{createContext,useCallback,useContext,useEffect,useLayoutEffect,useRef,useState} from \u0027react\u0027;\nimport {flushSync} from \u0027react-dom\u0027;\nimport HighlightComments from \u0027./HighlightComments.jsx\u0027;\nimport {allowsVideoWarmup} from \u0027../core/highlightFeedPolicy.mjs\u0027;\nimport \u0027./HighlightPlayback.css\u0027;\n"
      ],
      [
        426,
        1727,
        " const videos=useRef(new Map()),active=useRef(null);\n const play=useCallback((node,manual=false)=>{\n  if(!node)return Promise.resolve();\n  for(const other of videos.current.keys())if(other!==node)other.pause();\n  active.current=node;node.muted=!manual;\n  const promise=node.play();return promise?.catch(()=>{if(active.current===node)active.current=null;})||Promise.resolve();\n"
      ],
      [
        1735,
        2170,
        " const visibility=useCallback((node,ratio)=>{\n  const entry=videos.current.get(node);if(!entry)return;entry.ratio=ratio;\n  if(ratio<.35&&active.current===node){node.pause();active.current=null;}\n  if(document.hidden||!allowsVideoWarmup(navigator.connection)||active.current)return;\n  const best=[...videos.current].filter(([,value])=>value.ratio>=.66).sort((a,b)=>b[1].ratio-a[1].ratio)[0];\n  if(best)play(best[0]);\n },[play]);\n const register=useCallback(node=>{if(!node)return()=>{};videos.current.set(node,{ratio:0});return()=>{node.pause();videos.current.delete(node);if(active.current===node)active.current=null;};},[]);\n useEffect(()=>{const hide=()=>{if(document.hidden){for(const node of videos.current.keys())node.pause();active.current=null;}};document.addEventListener(\u0027visibilitychange\u0027,hide);return()=>{document.removeEventListener(\u0027visibilitychange\u0027,hide);for(const node of videos.current.keys())node.pause();videos.current.clear();};},[]);\n const ready=useCallback(node=>visibility(node,videos.current.get(node)?.ratio||0),[visibility]);\n return <Playback.Provider value={{scope,register,visibility,play,ready}}>{children}</Playback.Provider>;\n}\nexport function usableHighlightPoster(highlight){\n return [highlight.thumbnailUrl,highlight.posterUrl,highlight.previewImageUrl].find(url=>typeof url===\u0027string\u0027&&url&&!/placeholder|play[-_]?button|video[-_]?(icon|placeholder)|default[-_]?(video|thumbnail)|\\/play\\.(png|svg|jpe?g)/i.test(url))||\u0027\u0027;\n}\nexport function HighlightThumbnail({highlight,onWatched}){\n const playback=useContext(Playback),video=useRef(null),container=useRef(null),marked=useRef(false);\n const [prepared,setPrepared]=useState(false),[near,setNear]=useState(false),[frame,setFrame]=useState(false),[playing,setPlaying]=useState(false),[loading,setLoading]=useState(false),[error,setError]=useState(\u0027\u0027);\n const poster=usableHighlightPoster(highlight),media=highlight.mediaUrl;\n useLayoutEffect(()=>playback?.register(video.current),[playback?.register,media]);\n useEffect(()=>{setPrepared(false);setNear(false);setFrame(false);setPlaying(false);setLoading(false);setError(\u0027\u0027);marked.current=false;},[media]);\n useEffect(()=>{\n  const node=container.current;if(!node)return;\n  if(typeof IntersectionObserver!==\u0027function\u0027){setPrepared(true);setNear(true);return;}\n  const warm=new IntersectionObserver(entries=>{const visible=entries[0]?.isIntersecting===true;setNear(visible);if(visible)setPrepared(true);},{rootMargin:\u0027180px\u0027});\n  const visible=new IntersectionObserver(entries=>{const entry=entries[0];if(entry)playback?.visibility(video.current,entry.intersectionRatio);},{threshold:[0,.35,.66,1]});\n  warm.observe(node);visible.observe(node);return()=>{warm.disconnect();visible.disconnect();video.current?.pause();};\n },[media,playback?.visibility]);\n const start=()=>{\n  flushSync(()=>{setPrepared(true);setLoading(true);setError(\u0027\u0027);});const node=video.current;if(!node)return;\n  if(error)node.load();playback?.play(node,true)?.then(()=>{if(node.paused)setLoading(false);});\n"
      ],
      [
        2174,
        9708,
        " return <div ref={container} className={`fanm-inline-clip${playing?\u0027 is-playing\u0027:\u0027\u0027}${frame?\u0027 has-frame\u0027:\u0027\u0027}`}>\n  {poster&&<img className=\"fanm-inline-poster\" src={poster} alt=\"\" loading=\"lazy\" onError={event=>{event.currentTarget.hidden=true;}}/>}\n  <video ref={video} className=\"fanm-clip-preview\" src={prepared?media:undefined} poster={poster||undefined} muted playsInline controls={frame||playing} preload={near&&allowsVideoWarmup(navigator.connection)?\u0027auto\u0027:prepared?\u0027metadata\u0027:\u0027none\u0027}\n   onLoadedMetadata={event=>{const node=event.currentTarget;if(node.paused&&node.duration>.15)try{node.currentTime=.1;}catch{}}}\n   onLoadedData={()=>{setFrame(true);playback?.ready(video.current);}} onPlaying={()=>{setPlaying(true);setFrame(true);setLoading(false);setError(\u0027\u0027);}} onWaiting={()=>setLoading(true)}\n   onPause={()=>{setPlaying(false);setLoading(false);}} onEnded={()=>{setPlaying(false);setLoading(false);}} onError={()=>{setLoading(false);if(prepared)setError(\u0027Video unavailable. Tap to retry.\u0027);}}\n   onPlay={event=>{for(const other of document.querySelectorAll(\u0027.fanm-inline-clip video\u0027))if(other!==event.currentTarget)other.pause();}}\n   onTimeUpdate={event=>{const node=event.currentTarget;if(!node.paused&&!marked.current&&node.currentTime>=Math.min(3,(Number.isFinite(node.duration)&&node.duration>0?node.duration:6)*.5)){marked.current=true;onWatched?.(highlight);}}}/>\n  {!frame&&!poster&&<div className=\"fanm-inline-placeholder\" aria-hidden=\"true\"><span>\u26bd</span><small>Match highlight</small></div>}\n  {!playing&&<button type=\"button\" className=\"fanm-inline-play\" onClick={start} aria-label={`Play ${highlight.playerName||\u0027match\u0027} highlight`}>{loading?<span className=\"fanm-inline-buffering\" role=\"status\" aria-label=\"Loading video\"/>:error?\u0027\u21bb\u0027:\u0027\u25b6\u0027}</button>}\n  <div className=\"fanm-inline-caption\"><strong>{highlight.playerName&&highlight.playerName!==\u0027Player pending\u0027?highlight.playerName:\u0027Match highlight\u0027}</strong>{error&&<span role=\"status\">{error}</span>}</div>\n </div>;\n"
      ],
      [
        9710,
        13432,
        ""
      ]
    ]
  },
  {
    "file": "src/components/HomePage_HUB/HomePage_HUB_ClubRegisterForm.jsx",
    "before": "86268d8de9cb969a401c396ddca73506decfb6963602861247d52bb0ba575f75",
    "after": "582caab492dfcb686ec36d03b2e0a02ec1acf8d4847ac5638e8461ca846b726a",
    "edits": [
      [
        170,
        210,
        "import React, { useMemo, useState } from \"react\";\n"
      ],
      [
        682,
        682,
        "  const [locationDetailsOpen,setLocationDetailsOpen]=useState(!clubDraft?.city);\n"
      ],
      [
        4826,
        4902,
        "          <span>{isField?\"Field address\":\"Where your Club plays\"}</span>\n"
      ],
      [
        4944,
        5061,
        "            value={clubDraft?.address || clubDraft?.venueName || \"\"}\n            onTextChange={(value) => onChange?.({...clubDraft,address:value,venueName:value,googlePlaceId:\"\",latitude:null,longitude:null,venueVerificationStatus:\"self_reported\",locationDetails:{...(clubDraft.locationDetails||{}),address:value,fullAddress:value,latitude:null,longitude:null,placeId:\"\"}})}\n"
      ],
      [
        5343,
        5485,
        "<details className=\"hub-field hub-field--wide\" open={locationDetailsOpen} onToggle={event=>setLocationDetailsOpen(event.currentTarget.open)}><summary>Area and city</summary><div className=\"hub-form-grid\"><label className=\"hub-field\">\n"
      ]
    ]
  },
  {
    "file": "src/components/HomePage_HUB/HomePage_HUB_GoogleVenueInput.jsx",
    "before": "5997626d68c313f8f86683092fd7fb1e9fad806b6a120676c1731036680e13a5",
    "after": "18fac62699b649fc31d41a1bdbc30723c70c1d8453b5434ca114423f811d14b2",
    "edits": [
      [
        0,
        55,
        "import React,{useEffect,useId,useRef,useState} from \u0027react\u0027;\n"
      ],
      [
        1728,
        5633,
        " const input=useRef(null),callbacks=useRef({onTextChange,onPlaceSelected}),generation=useRef(0),library=useRef(null),token=useRef(null);\n const [suggestions,setSuggestions]=useState([]),[query,setQuery]=useState(\u0027\u0027),[ready,setReady]=useState(false),[hint,setHint]=useState(\u0027\u0027),[focused,setFocused]=useState(false),[retry,setRetry]=useState(0);\n const listId=useId();callbacks.current={onTextChange,onPlaceSelected};\n const choose=async prediction=>{\n  const request=++generation.current;setSuggestions([]);setHint(\u0027\u0027);\n  try{\n   let place;\n   if(prediction.toPlace){place=prediction.toPlace();await place.fetchFields({fields:[\u0027id\u0027,\u0027displayName\u0027,\u0027formattedAddress\u0027,\u0027location\u0027,\u0027addressComponents\u0027]});}\n   else place=await new Promise((resolve,reject)=>new library.current.PlacesService(document.createElement(\u0027div\u0027)).getDetails({placeId:prediction.place_id,fields:[\u0027name\u0027,\u0027place_id\u0027,\u0027formatted_address\u0027,\u0027geometry\u0027,\u0027address_components\u0027],sessionToken:token.current},(result,status)=>status===\u0027OK\u0027?resolve(result):reject(Error(\u0027No details\u0027))));\n   if(request!==generation.current)return;\n   const location=place.geometry?.location||place.location,latitude=location?.lat?.(),longitude=location?.lng?.(),address=place.formatted_address||place.formattedAddress;\n   if(!address||!Number.isFinite(latitude)||!Number.isFinite(longitude))throw Error(\u0027Incomplete location\u0027);\n   const components=place.address_components||place.addressComponents;\n   callbacks.current.onPlaceSelected?.({venueName:place.displayName||place.name||address,address,placeId:place.id||place.place_id||\u0027\u0027,latitude,longitude,suburb:part(components,\u0027sublocality_level_1\u0027)||part(components,\u0027neighborhood\u0027),city:part(components,\u0027locality\u0027)||part(components,\u0027postal_town\u0027),province:part(components,\u0027administrative_area_level_1\u0027),country:part(components,\u0027country\u0027)});\n   token.current=null;setQuery(\u0027\u0027);setFocused(false);\n  }catch{if(request===generation.current)setHint(\u0027You can keep your typed address and continue.\u0027);}\n };\n useEffect(()=>{let active=true;\n  loadGooglePlaces().then(places=>{if(!active)return;library.current=places;setReady(true);setHint(\u0027\u0027);}).catch(()=>{if(active){setReady(false);setHint(\u0027Suggestions are unavailable. Your typed address can still be saved.\u0027);}});\n  return()=>{active=false;generation.current++;};\n },[retry]);\n useEffect(()=>{\n  const request=++generation.current;\n  if(!ready||!focused||query.trim().length<3){setSuggestions([]);return;}\n  const timer=setTimeout(async()=>{\n   try{\n    const places=library.current;if(!token.current&&places.AutocompleteSessionToken)token.current=new places.AutocompleteSessionToken();\n    let predictions;\n    if(places.AutocompleteSuggestion?.fetchAutocompleteSuggestions){const result=await places.AutocompleteSuggestion.fetchAutocompleteSuggestions({input:query,sessionToken:token.current});predictions=result.suggestions.map(s=>s.placePrediction).filter(Boolean);}\n    else if(places.AutocompleteService){predictions=await new Promise((resolve,reject)=>new places.AutocompleteService().getPlacePredictions({input:query,sessionToken:token.current},(rows,status)=>status===\u0027OK\u0027||status===\u0027ZERO_RESULTS\u0027?resolve(rows||[]):reject(Error(\u0027Unavailable\u0027))));}\n    else throw Error(\u0027Unavailable\u0027);\n    if(request===generation.current){setSuggestions(predictions.slice(0,5));setHint(\u0027\u0027);}\n   }catch{if(request===generation.current){setSuggestions([]);setHint(\u0027Keep your typed address, or try suggestions again.\u0027);}}\n  },350);return()=>clearTimeout(timer);\n },[query,ready,focused,retry]);\n return <div className=\"hub-google-address\"><input ref={input} value={value} onChange={event=>{generation.current++;callbacks.current.onTextChange?.(event.target.value);setQuery(event.target.value);setFocused(true);setSuggestions([]);}} onFocus={()=>{setFocused(true);if(value)setQuery(value);}} onBlur={event=>{if(!event.currentTarget.parentElement?.contains(event.relatedTarget)){generation.current++;setFocused(false);setSuggestions([]);}}} onKeyDown={event=>{if(event.key===\u0027Escape\u0027){generation.current++;setSuggestions([]);setFocused(false);}}} placeholder=\"Street, ground or landmark where you play\" autoComplete=\"off\" aria-label=\"Playing address\" role=\"combobox\" aria-expanded={suggestions.length>0} aria-controls={listId} aria-autocomplete=\"list\"/>\n {suggestions.length>0&&<div className=\"hub-address-suggestions\" id={listId} role=\"listbox\" aria-label=\"Address suggestions\">{suggestions.map((prediction,index)=><button type=\"button\" role=\"option\" aria-selected={false} key={prediction.placeId||prediction.place_id||index} onMouseDown={event=>event.preventDefault()} onClick={()=>choose(prediction)}>{prediction.text?.toString()||prediction.description}</button>)}<small>Powered by Google</small></div>}\n <small className=\"hub-field-hint\">{hint||\u0027Type your playing address. Google suggestions are optional.\u0027}</small>{hint&&<button type=\"button\" className=\"hub-address-retry\" onClick={()=>setRetry(v=>v+1)}>Retry suggestions</button>}\n </div>;\n"
      ]
    ]
  },
  {
    "file": "src/components/HomePage_HUB/HomePage_HUB_SignupModal.jsx",
    "before": "9ce58b809a6f1b303d1484837b6061d40ab994a9aef6b8fc5b03469c4ce7f8d8",
    "after": "1e224f26ad2e7c1d06ad1a11fdfd2e4aadd02ff9f5ec838013e24c2a2478a6be",
    "edits": [
      [
        4315,
        4572,
        "      if (!(clubDraft.address || clubDraft.venueName || \"\").trim()) return \"Enter the address or location where your Club plays.\";\n"
      ]
    ]
  },
  {
    "file": "src/components/HomePage_HUB/HomePage_HUB_VenueProfileEditorModal.jsx",
    "before": "22dba9793b2a40d22b9c9a56f0d7134cd58ac80293fe7e26ddca59bdf80eb900",
    "after": "c1696a98b5ad958ea7b924e8f561a7bc4738159bac2d2c0e576cd6c8b30cd3cb",
    "edits": [
      [
        1313,
        1394,
        "  const source = {...raw, locationDetails: raw.location && typeof raw.location === \"object\" ? raw.location : raw.locationDetails || {}};\n"
      ],
      [
        1841,
        1908,
        "  const city = source?.location?.city || source?.locationDetails?.city || source.city || \"\";\n"
      ],
      [
        1927,
        1968,
        "    source?.location?.province || source?.locationDetails?.province ||\n"
      ],
      [
        2204,
        2448,
        "    venueName: source?.location?.venueName || source?.locationDetails?.venueName || source.venueName || \"\",\n    address: source?.location?.address || source?.locationDetails?.address || source.address || \"\",\n    suburb: source?.location?.suburb || source?.locationDetails?.suburb || source.area || source.suburb || club.area || \"\",\n"
      ],
      [
        2472,
        2875,
        "    country: source?.location?.country || source?.locationDetails?.country || source.country || \"South Africa\",\n    latitude: source?.location?.latitude ?? source?.locationDetails?.latitude ?? source.latitude ?? source?.geo?.lat ?? null,\n    longitude: source?.location?.longitude ?? source?.locationDetails?.longitude ?? source.longitude ?? source?.geo?.lng ?? null,\n    googlePlaceId: source?.location?.googlePlaceId || source?.locationDetails?.googlePlaceId || source?.locationDetails?.placeId || source.googlePlaceId || \"\",\n"
      ]
    ]
  },
  {
    "file": "src/pages/PlayerCardDownload.css",
    "before": null,
    "after": "bcf428ae95766e2340d6a02b218b5fbc29d65598ca4d08557a5b41a6825ce25c",
    "edits": [
      [
        0,
        0,
        ".player-card-download-badge{position:absolute;right:.8rem;bottom:1rem;width:110px;height:110px;z-index:3;display:block;padding:0!important;margin:0!important;background:transparent!important;border:0!important;border-radius:50%;box-shadow:none;cursor:pointer;animation:fanm-card-badge-glow 8s infinite;opacity:.85}.player-card-download-badge .player-card-watermark-logo{position:static!important;width:100%!important;height:100%!important;display:block;object-fit:contain;pointer-events:none;filter:grayscale(.1) brightness(1.1)}.player-card-download-badge:focus-visible{outline:2px solid #e2d481;outline-offset:4px}.player-card-download-badge:disabled{cursor:progress;opacity:.85}.fifa-card[data-exporting=true] .player-card-download-badge{animation:none!important;filter:none!important}.fifa-card[data-exporting=true] .player-card-download-badge .player-card-watermark-logo{filter:none!important}@keyframes fanm-card-badge-glow{0%,89%,100%{filter:none;opacity:.85}94%{filter:brightness(1.45) drop-shadow(0 0 7px #e0c76b);opacity:1}}@media(prefers-reduced-motion:reduce){.player-card-download-badge{animation:none}}\n.fifa-card[data-exporting=true]{opacity:1!important}.fifa-card[data-exporting=true] .player-card-download-badge{outline:none!important;box-shadow:none!important}\n"
      ]
    ]
  },
  {
    "file": "src/pages/PlayerCardPage.jsx",
    "before": "198d06ec206d0726a9c6d904480c6f55d59f57a6bdf7f231dede2e450ac8b6b5",
    "after": "e67e31f19e9674372230ce8a949e9dc329b350f3cb7a4fdc892d1b3a2513ce77",
    "edits": [
      [
        0,
        0,
        "import \"./PlayerCardDownload.css\";\n"
      ],
      [
        48937,
        49067,
        "  const activeClubWatermarkLogo = (fieldCards !== null ? activeClub?.branding?.logoUrl || activeClub?.logoUrl || activeClub?.logo : \"\") || activeClubIdentity.transparentLogoUrl || activeClubIdentity.logoUrl || activeClubIdentity.logo;\n"
      ],
      [
        83752,
        83752,
        "      node.dataset.exporting=\"true\";\n"
      ],
      [
        84182,
        84182,
        "      const node=cardRefs.current[player.id];if(node)delete node.dataset.exporting;\n"
      ],
      [
        92518,
        93289,
        "                    <button type=\"button\" className=\"player-card-download-badge\"\n                      aria-label={`Download ${displayName} player card`} title=\"Download player card\"\n                      disabled={Boolean(savingCardId)}\n                      onDoubleClick={event=>event.stopPropagation()}\n                      onClick={event=>{event.stopPropagation();clearLongPress(p.id);saveCardImage(p);}}>\n                      <img src={activeClubWatermarkLogo} alt=\"\" className=\"player-card-watermark-logo\"/>\n                    </button>\n"
      ]
    ]
  },
  {
    "file": "src/pages/VenueLeagueVideoHighlightsPage.jsx",
    "before": "574775047d0a68c85f786ba30a6e708cf7729aac5b5c11109c4a6d5732d4fce3",
    "after": "e32d06009253a6c91e03c7558c065ec1132e1bf3c1f66d53cb605c544b5936e6",
    "edits": [
      [
        56601,
        56673,
        "    highlightDiscussionRequest({...focus,action:\u0027list\u0027,includeClip:true}).then(result=>{\n"
      ],
      [
        108195,
        108315,
        "    <HighlightPlaybackProvider scope={{kind:\"field\",ownerId:activeClubId,canComment:canComment}}><div className=\"page video-highlights-page\">\n"
      ]
    ]
  },
  {
    "file": "src/pages/VideoHighlightsPage.jsx",
    "before": "5e6be1a740b1e9ed28bd2603ea94ecc2513b87b2245f544a1e4fc0cdfb39f20e",
    "after": "23a93296c816c562b1b8945d15da50a19cd5a9eaaf2fec40353f2cb41a44a61e",
    "edits": [
      [
        57074,
        57146,
        "    highlightDiscussionRequest({...focus,action:\u0027list\u0027,includeClip:true}).then(result=>{\n"
      ],
      [
        113220,
        113339,
        "    <HighlightPlaybackProvider scope={{kind:\"club\",ownerId:activeClubId,canComment:[\"player\",\"captain\",\"admin\"].includes(role)}}><div className=\"page video-highlights-page\">\n"
      ]
    ]
  },
  {
    "file": "src/storage/highlightDiscussionGateway.js",
    "before": "a4216ee58256bde649a33b900aedd94ab23338e3fc9318da67d442a7e492397a",
    "after": "a3a5df63d0b22ca30968b961b102c9ec875527afc473fa35ddbd66ec35c0106a",
    "edits": [
      [
        0,
        77,
        "import {auth,activeFirebaseProjectId,getActiveFirebaseFunctionsBaseUrl} from \u0027../firebaseConfig.js\u0027;\n"
      ],
      [
        133,
        851,
        " const user=auth.currentUser;if(!user?.uid||!user.emailVerified)throw Error(\u0027Sign in to comment.\u0027);\n let response;\n try{response=await fetch(`${getActiveFirebaseFunctionsBaseUrl({allowExplicit:false}).replace(/\\/$/,\u0027\u0027)}/highlightDiscussion`,{method:\u0027POST\u0027,headers:{\u0027Content-Type\u0027:\u0027application/json\u0027,Authorization:`Bearer ${await user.getIdToken()}`},body:JSON.stringify(body),signal:AbortSignal.timeout(20000)});}\n catch(error){console.warn(\"[Video comments] Connection failed\",{project:activeFirebaseProjectId,code:error.name});throw Error(\"Comments could not connect. Check your connection and try again.\");}\n let result;try{result=await response.json();}catch{throw Error(`Comments are unavailable (${response.status}). Please try again shortly.`);}\n if(auth.currentUser?.uid!==user.uid)throw Error(\u0027Your account changed. Reopen these comments.\u0027);\n if(!response.ok)throw Error(result.error||\u0027Could not open comments.\u0027);return result;\n"
      ]
    ]
  },
  {
    "file": "src/storage/homePageHubClubRepository.js",
    "before": "d8eea6e0c578c15979a6bfb235190d755169bc709a1d7ca386734829df511f79",
    "after": "3c684458b95a6fb9cc6c7af399eff2d899079b1febb88fdd1a126d5fc3261267",
    "edits": [
      [
        7275,
        7472,
        "      latitude: clubDraft.latitude != null && clubDraft.latitude !== \"\" && Number.isFinite(Number(clubDraft.latitude)) ? Number(clubDraft.latitude) : null,\n      longitude: clubDraft.longitude != null && clubDraft.longitude !== \"\" && Number.isFinite(Number(clubDraft.longitude)) ? Number(clubDraft.longitude) : null,\n"
      ],
      [
        15560,
        15757,
        "      latitude: clubDraft.latitude != null && clubDraft.latitude !== \"\" && Number.isFinite(Number(clubDraft.latitude)) ? Number(clubDraft.latitude) : null,\n      longitude: clubDraft.longitude != null && clubDraft.longitude !== \"\" && Number.isFinite(Number(clubDraft.longitude)) ? Number(clubDraft.longitude) : null,\n"
      ],
      [
        16643,
        16643,
        "\n  payload.geo={lat:payload.locationDetails.latitude,lng:payload.locationDetails.longitude,searchableLocation:fullAddress||locationDisplay,source:payload.locationDetails.placeId?\"google_selected\":\"manual_text_pending_geocode\",geocodeStatus:payload.locationDetails.placeId?\"selected\":\"pending\"};\n  payload.address=payload.locationDetails.address;\n"
      ]
    ]
  },
  {
    "file": "src/styles/HomePage_HUB.css",
    "before": "b6f236bfc1e3602ffcd492b0ff0f42e5ea79af862664962fc70bfebf3c155030",
    "after": "7dd404917475dd86269466b686cefd47a4eef6a4130baf2fce101da5f3bae8ad",
    "edits": [
      [
        188349,
        188349,
        "\n.hub-form-panel button.fanm-premium-select__trigger{color:#142e40!important;background:#f5f9fc!important;border:1px solid #c5d8e1!important}.hub-form-panel button.fanm-premium-select__trigger span{color:inherit!important}.hub-google-address{position:relative}.hub-address-suggestions{padding:5px;background:#fff;border:1px solid #c7dce4;border-radius:12px;box-shadow:0 8px 20px #10233322;margin-top:5px}.hub-address-suggestions button{display:block;width:100%;text-align:left;padding:10px;border:0;background:#fff!important;color:#122f43!important;font:inherit;font-size:12px;cursor:pointer}.hub-address-suggestions button:focus,.hub-address-suggestions button:hover{background:#e8f6f1!important}.hub-address-suggestions small{display:block;text-align:right;color:#667b89;padding:5px}.hub-google-address .hub-field-hint{font-size:11px;color:#557080}\n"
      ]
    ]
  },
  {
    "file": "tests/comfortWorkflows.emulator.test.cjs",
    "before": null,
    "after": "f7bfb1513997415457c3e4fabb997bc47f39f984234206ad463aebef72b0c3d9",
    "edits": [
      [
        0,
        0,
        "const test=require(\u0027node:test\u0027),assert=require(\u0027node:assert/strict\u0027);\nconst functionsRequire=require(\u0027node:module\u0027).createRequire(require(\u0027node:path\u0027).resolve(__dirname,\u0027../functions/package.json\u0027));\nconst {initializeApp}=functionsRequire(\u0027firebase-admin/app\u0027),{getFirestore,FieldValue}=functionsRequire(\u0027firebase-admin/firestore\u0027);\nif(!process.env.FIRESTORE_EMULATOR_HOST)throw Error(\u0027Run these checks with Firebase emulators.\u0027);\ninitializeApp({projectId:\u0027demo-fanm-social\u0027,storageBucket:\u0027demo-fanm-social.appspot.com\u0027});const db=getFirestore();\nconst {discussionAction,threadKey,notifyComment}=require(\u0027../functions/highlightDiscussion.cjs\u0027);\nconst {updateFieldProfile}=require(\u0027../functions/fieldProfileUpdate.cjs\u0027);\nconst fail=message=>{throw Error(message);};\ntest(\u0027An active Field manager can save a typed address and clear a stale map pin; a referee cannot edit the Field profile\u0027,async()=>{\n await db.doc(\u0027leagueVenues/location-edit\u0027).set({name:\u0027Ground\u0027,ownerUid:\u0027owner\u0027,banking:{accountHolder:\u0027Existing owner\u0027},location:{address:\u0027Old address\u0027,city:\u0027Cape Town\u0027,latitude:-34,longitude:18,googlePlaceId:\u0027old-pin\u0027}});\n await db.doc(\u0027leagueVenues/location-edit/staff/manager\u0027).set({status:\u0027active\u0027,role:\u0027field_manager\u0027});\n const body={venueId:\u0027location-edit\u0027,draft:{clubName:\u0027Ground\u0027,city:\u0027Cape Town\u0027,address:\u0027Community ground, New Street\u0027,country:\u0027South Africa\u0027},logo:{unchanged:true},bankingDraft:{accountHolder:\u0027Changed holder\u0027}};\n const result=await updateFieldProfile({body,user:{uid:\u0027manager\u0027},db,admin:{firestore:{FieldValue}},fail});\n assert.equal(result.location.address,body.draft.address);assert.equal(result.location.latitude,null);assert.equal(result.location.googlePlaceId,\u0027\u0027);assert.equal(result.location.verificationStatus,\u0027self_reported\u0027);assert.equal(result.geo,null);assert.equal(result.banking.accountHolder,\u0027Existing owner\u0027);\n await db.doc(\u0027leagueVenues/location-edit/staff/ref\u0027).set({status:\u0027active\u0027,role:\u0027referee\u0027});\n await assert.rejects(updateFieldProfile({body,user:{uid:\u0027ref\u0027},db,admin:{firestore:{FieldValue}},fail}),/authorized/);\n});\ntest(\u0027Member photos are kept with comments; spectators cannot post; collapsed previews return only the latest comment\u0027,async()=>{\n await db.doc(\u0027clubs/comments\u0027).set({ownerUid:\u0027owner\u0027});\n await db.doc(\u0027clubs/comments/members/member\u0027).set({uid:\u0027member\u0027,status:\u0027active\u0027,role:\u0027player\u0027,playerId:\u0027player-one\u0027,fullName:\u0027Player One\u0027});\n await db.doc(\u0027clubs/comments/publicPlayerPhotos/player-one\u0027).set({photoUrl:\u0027https://example.test/player.jpg\u0027});\n await db.doc(\u0027clubs/comments/members/spectator\u0027).set({uid:\u0027spectator\u0027,status:\u0027active\u0027,role:\u0027spectator\u0027});\n await db.doc(\u0027clubs/comments/video_highlights/game/raw/clip\u0027).set({status:\u0027approved\u0027});\n const context={kind:\u0027club\u0027,ownerId:\u0027comments\u0027,matchId:\u0027game\u0027,clipId:\u0027clip\u0027},user={uid:\u0027member\u0027,name:\u0027Member\u0027};\n await discussionAction({db,user,body:{...context,action:\u0027post\u0027,requestId:\u0027one\u0027,text:\u0027What a goal!\u0027},now:10000});\n await discussionAction({db,user,body:{...context,action:\u0027post\u0027,requestId:\u0027two\u0027,text:\u0027Another great finish\u0027},now:15000});\n const preview=await discussionAction({db,user,body:{...context,action:\u0027preview\u0027}});assert.equal(preview.clip,undefined);assert.equal(preview.comments.length,1);assert.equal(preview.comments[0].text,\u0027Another great finish\u0027);assert.equal(preview.comments[0].photoUrl,\u0027https://example.test/player.jpg\u0027);assert.equal(preview.next,null);\n await assert.rejects(discussionAction({db,user:{uid:\u0027spectator\u0027},body:{...context,action:\u0027post\u0027,requestId:\u0027forged\u0027,text:\u0027No\u0027},now:20000}),/Spectator/);\n});\ntest(\u0027New comments notify eligible group members who have not joined the thread, using the video still and respecting mute\u0027,async()=>{\n const context={kind:\u0027club\u0027,ownerId:\u0027notify\u0027,matchId:\u0027game\u0027,clipId:\u0027clip\u0027},key=threadKey(context);\n await db.doc(\u0027clubs/notify\u0027).set({ownerUid:\u0027owner\u0027});\n for(const [uid,role]of [[\u0027writer\u0027,\u0027player\u0027],[\u0027other\u0027,\u0027player\u0027],[\u0027spectator\u0027,\u0027spectator\u0027]]){\n  await db.doc(`clubs/notify/members/${uid}`).set({uid,status:\u0027active\u0027,role});\n  await db.doc(`notificationRegistrations/${uid}`).set({firebaseUid:uid,enabled:true,token:uid+\u0027-token\u0027});\n }\n await db.doc(\u0027clubs/notify/video_highlights/game/raw/clip\u0027).set({status:\u0027approved\u0027,thumbnailUrl:\u0027https://example.test/frame.jpg\u0027});\n await db.doc(`highlightThreads/${key}`).set(context);await db.doc(`highlightThreads/${key}/comments/one`).set({uid:\u0027writer\u0027,name:\u0027Writer\u0027,text:\u0027Great game\u0027});\n const calls=[],options={db,threadId:key,commentId:\u0027one\u0027,auth:{getUser:async uid=>({uid,emailVerified:true})},send:async body=>calls.push(body)};\n await notifyComment(options);assert.equal(calls.length,1);assert.equal(calls[0].tokenRecords[0].uid,\u0027other\u0027);assert.equal(calls[0].imageUrl,\u0027https://example.test/frame.jpg\u0027);\n await db.doc(`highlightThreads/${key}/preferences/other`).set({muted:true});await notifyComment(options);assert.equal(calls.length,1);\n});\ntest(\u0027Field comment audiences include active linked Clubs and staff, and exclude spectators and inactive links\u0027,async()=>{\n const {commentAudience}=require(\u0027../functions/highlightCommentAudience.cjs\u0027);\n await db.doc(\u0027leagueVenues/audience\u0027).set({ownerUid:\u0027field-owner\u0027});\n await db.doc(\u0027leagueVenues/audience/staff/referee\u0027).set({status:\u0027active\u0027,role:\u0027referee\u0027});\n await db.doc(\u0027leagueVenues/audience/staff/viewer\u0027).set({status:\u0027active\u0027,role:\u0027spectator\u0027});\n await db.doc(\u0027clubs/linked\u0027).set({ownerUid:\u0027club-owner\u0027});\n await db.doc(\u0027clubs/linked/members/player\u0027).set({uid:\u0027player\u0027,status:\u0027active\u0027,role:\u0027player\u0027});\n await db.doc(\u0027clubs/linked/members/spectator\u0027).set({uid:\u0027spectator\u0027,status:\u0027active\u0027,role:\u0027spectator\u0027});\n await db.doc(\u0027clubFieldMemberships/linked\u0027).set({venueId:\u0027audience\u0027,status:\u0027active\u0027});\n await db.doc(\u0027clubs/not-linked\u0027).set({ownerUid:\u0027outsider\u0027});await db.doc(\u0027clubFieldMemberships/not-linked\u0027).set({venueId:\u0027audience\u0027,status:\u0027inactive\u0027});\n assert.deepEqual((await commentAudience(db,{kind:\u0027field\u0027,ownerId:\u0027audience\u0027},{})).sort(),[\u0027field-owner\u0027,\u0027referee\u0027,\u0027club-owner\u0027,\u0027player\u0027].sort());\n});\ntest(\u0027Club setup can finish pending independent Field confirmation without self-approval or payment activation\u0027,async()=>{\n const {operate}=require(\u0027../functions/clubAuthority.cjs\u0027),captain={uid:\u0027setup-captain\u0027,email:\u0027captain@example.test\u0027,email_verified:true};\n await db.doc(\u0027leagueVenues/setup-ground\u0027).set({ownerUid:captain.uid,name:\u0027Existing Field\u0027,managementPhone:\u0027+27211234567\u0027});\n const call=body=>operate({db,user:captain,body,resolvePhoto:async()=> \u0027https://example.test/captain.jpg\u0027,now:Date.now()});\n await call({action:\u0027request\u0027,clubId:\u0027setup-club\u0027,clubName:\u0027Established FC\u0027,representativeName:\u0027Captain\u0027,representativePhotoPath:\u0027clubAuthorityPhotos/setup-captain/photo.jpg\u0027,method:\u0027field\u0027,venueId:\u0027setup-ground\u0027,declaration:true});\n const status=await call({action:\u0027status\u0027,clubId:\u0027setup-club\u0027,clubName:\u0027Established FC\u0027});assert.equal(status.setupAllowed,true);assert.equal(status.approved,false);\n const {initializeTestEnvironment,assertFails,assertSucceeds}=require(\u0027@firebase/rules-unit-testing\u0027),{doc,setDoc}=require(\u0027firebase/firestore\u0027),fs=require(\u0027node:fs\u0027),path=require(\u0027node:path\u0027);\n const rules=fs.readFileSync(process.env.FANM_SOCIAL_RULES||path.join(__dirname,\u0027../firestore.rules\u0027),\u0027utf8\u0027);\n const environment=await initializeTestEnvironment({projectId:\u0027demo-fanm-social\u0027,firestore:{host:process.env.FIRESTORE_EMULATOR_HOST.split(\u0027:\u0027)[0],port:Number(process.env.FIRESTORE_EMULATOR_HOST.split(\u0027:\u0027)[1]),rules}});\n try{\n  const client=environment.authenticatedContext(captain.uid,{email:captain.email,email_verified:true}).firestore();\n  await assertSucceeds(setDoc(doc(client,\u0027clubs\u0027,\u0027setup-club\u0027),{name:\u0027Established FC\u0027,ownerUid:captain.uid,createdByUid:captain.uid,adminUids:[captain.uid],clubType:\u0027community\u0027}));\n  await assertFails(setDoc(doc(client,\u0027clubMerchantConnections\u0027,\u0027setup-club\u0027),{status:\u0027active\u0027,paymentsEnabled:true}));\n  const request=(await db.doc(\u0027clubAuthorityRequests/setup-captain__setup-club\u0027).get()).data();\n  await assert.rejects(call({action:\u0027decide\u0027,requestId:\u0027setup-captain__setup-club\u0027,revision:request.revision,approve:true,note:\u0027I know this captain and Club\u0027,knowsRepresentative:true,regularClub:true,authorisedContact:true}),/cannot verify/);\n }finally{await environment.cleanup();}\n});\n"
      ]
    ]
  },
  {
    "file": "tests/fieldProfileLabels.test.cjs",
    "before": "73fe241bfa700fe878fb2a9d5b11bf3013fbdb46f81db2266cef34e9b5343222",
    "after": "6bba1e02acf20575c4a83e40136210e2ee4149cc2713896c53ec9335bea08216",
    "edits": [
      [
        234,
        943,
        "async function component(entry){const r=await build({entryPoints:[path.resolve(__dirname,\u0027../src/components\u0027,entry)],bundle:true,write:false,loader:{\u0027.css\u0027:\u0027empty\u0027},format:\u0027cjs\u0027,platform:\u0027node\u0027,packages:\u0027external\u0027,plugins:[{name:\u0027offline-map\u0027,setup(b){b.onResolve({filter:/HomePage_HUB_GoogleVenueInput|ClubKitColours/},a=>({path:a.path,namespace:\u0027offline\u0027}));b.onLoad({filter:/.*/,namespace:\u0027offline\u0027},()=>({contents:\u0027export default function Map(){return null};export function ClubKitColours(){return \"Club kit colours\"}\u0027}));}}]});const filename=path.join(__dirname,\u0027generated-profile.cjs\u0027),m=new Module(filename,module);m.filename=filename;m.paths=module.paths;m._compile(r.outputFiles[0].text,filename);return m.exports.default;}\n"
      ]
    ]
  },
  {
    "file": "tests/playingLocation.test.cjs",
    "before": null,
    "after": "0b05c5400feb36d7a8d8ed5bccaed66e68f78385efccb0428dd3f743065df1c9",
    "edits": [
      [
        0,
        0,
        "const test=require(\u0027node:test\u0027),assert=require(\u0027node:assert/strict\u0027),fs=require(\u0027node:fs\u0027),path=require(\u0027node:path\u0027);\nconst draft={clubName:\u0027Town FC\u0027,venueName:\u0027Open community ground\u0027,address:\u0027Open ground, Main Road\u0027,suburb:\u0027Wynberg\u0027,city:\u0027Cape Town\u0027,country:\u0027South Africa\u0027,playDay:\u0027Wednesday\u0027,playTime:\u002717:30\u0027,playEndTime:\u002719:00\u0027,timezone:\u0027Africa/Johannesburg\u0027,founderFirstName:\u0027Sam\u0027,founderSurname:\u0027Captain\u0027,captainEmail:\u0027captain@example.test\u0027,captainWhatsApp:\u0027+27760000000\u0027};\ntest(\u0027A typed Club playing address advances signup without a registered Field or Google pin\u0027,()=>{\n const source=fs.readFileSync(path.join(__dirname,\u0027../src/components/HomePage_HUB/HomePage_HUB_SignupModal.jsx\u0027),\u0027utf8\u0027);\n const code=source.slice(source.indexOf(\u0027  function validateStep(stepNumber) {\u0027),source.indexOf(\u0027  function validateBeforeSubmit()\u0027));\n const validate=new Function(\u0027clubDraft\u0027,\u0027clubId\u0027,\u0027isValidEmail\u0027,code+\u0027;return validateStep(1)\u0027);\n assert.equal(validate({...draft,venueName:\u0027\u0027},\u0027town-fc\u0027,()=>true),\u0027\u0027);assert.match(validate({...draft,venueName:\u0027\u0027,address:\u0027\u0027},\u0027town-fc\u0027,()=>true),/address/);\n});\n"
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
backup=Path.home()/'Downloads'/'fanm-backups'/('playing-address-comments-dev-'+datetime.now().strftime('%Y%m%d-%H%M%S-%f'))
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
