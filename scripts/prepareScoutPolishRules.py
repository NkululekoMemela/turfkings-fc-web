#!/usr/bin/env python3
"""Fix Field chat identity names and own-vote access, preserving unrelated live rules."""
from pathlib import Path
from datetime import datetime
import argparse,hashlib,json,subprocess,urllib.request
# Apply only the Field legacy vote fixes to the LIVE DEV rules.
EDITS=[['          function ownVote(data) {\n            return isSignedIn() && !isCameraSession()\n              && request.auth.token.get("email_verified", false) == true\n              && data.userId == request.auth.uid.lower()\n              && data.matchId == matchId\n              && data.clipId is string && data.clipId.size() > 0\n              && likeId == data.clipId.replace(\'[^a-zA-Z0-9_-]\', \'_\') + "__" + request.auth.uid.lower()\n              && matchId.matches(\'^venue__\' + venueId + \'__.*\');\n          }\n', '          function ownVote(data) {\n            return isSignedIn() && !isCameraSession()\n              && request.auth.token.get("email_verified", false) == true\n              && data.userId == request.auth.uid.lower()\n              && data.matchId == matchId\n              && data.clipId is string && data.clipId.size() > 0\n              && likeId == data.clipId.replace(\'[^a-zA-Z0-9_-]\', \'_\') + "__" + request.auth.uid.lower()\n              && (exists(/databases/$(database)/documents/leagueVenues/$(venueId)/video_highlights/$(matchId)/raw/$(data.clipId))\n                || exists(/databases/$(database)/documents/leagueVenues/$(venueId)/video_highlights/$(matchId)/archived/$(data.clipId)));\n          }\n']]
def scout_polish_rules(source):
 for before,after in EDITS:
  if after in source:continue
  assert source.count(before)==1,'STOP: Live rules differ at a Field vote boundary. No deployment performed.'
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
 live=files[0]['content'];folder=Path('deploy/scout-polish')/args.project
 if args.check or args.verify:
  manifest=json.loads((folder/'baseline.json').read_text());target=(folder/'firestore.rules').read_text();assert digest(target)==manifest['after']
  assert digest(live) in ([manifest['after']] if args.verify else [manifest['before'],manifest['after']]),'Live rules changed. Prepare again before deploying.'
  print('Field legacy vote rules verified:',args.project);return
 updated=scout_polish_rules(live)
 backup=Path.home()/'Downloads/fanm-backups'/('scout-polish-'+args.project+'-'+datetime.now().strftime('%Y%m%d-%H%M%S-%f'));backup.mkdir(parents=True)
 (backup/'firestore.rules').write_text(live);(backup/'firebase.json').write_text(json.dumps({'firestore':{'rules':'firestore.rules'}}))
 folder.mkdir(parents=True,exist_ok=True);(folder/'firestore.rules').write_text(updated);(folder/'firebase.json').write_text(json.dumps({'firestore':{'rules':'firestore.rules'}}));(folder/'baseline.json').write_text(json.dumps({'before':digest(live),'after':digest(updated)}))
 print('Prepared guest access restrictions; unrelated live rules preserved. Backup:',backup)
if __name__=='__main__':main()
