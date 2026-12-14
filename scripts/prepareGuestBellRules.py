#!/usr/bin/env python3
"""Fix Field chat identity names and own-vote access, preserving unrelated live rules."""
from pathlib import Path
from datetime import datetime
import argparse,hashlib,json,subprocess,urllib.request,urllib.error,time
# Apply only the Guest live capacity fixes to the LIVE DEV rules.
EDITS=[['    match /{topLevel}/{document=**} {\n', '    match /guestScoutAvailability/{campaignId} {\n      allow read: if isSignedIn() && !isCameraSession()\n        && request.auth.token.get("email_verified", false) == true;\n      allow write: if false;\n    }\n\n    match /{topLevel}/{document=**} {\n'], ['if !(topLevel in ["payments"', 'if !(topLevel in ["guestScoutAvailability","payments"']]
def guest_bell_rules(source):
 for before,after in EDITS:
  if after in source:continue
  assert source.count(before)==1,'STOP: Live rules differ at a guest capacity boundary. No deployment performed.'
  source=source.replace(before,after,1)
 return source
def digest(value):return hashlib.sha256(value.encode()).hexdigest()
def main():
 parser=argparse.ArgumentParser();parser.add_argument('--project',required=True);parser.add_argument('--check',action='store_true');parser.add_argument('--verify',action='store_true');args=parser.parse_args()
 assert args.project == 'five-asides-near-me-staging', 'This release is DEV only.'
 token=subprocess.check_output(['gcloud','auth','print-access-token'],text=True).strip()
 def get(resource):
  request=urllib.request.Request('https://firebaserules.googleapis.com/v1/'+resource,headers={'Authorization':'Bearer '+token,'X-Goog-User-Project':args.project})
  for attempt in range(3):
   try:
    with urllib.request.urlopen(request,timeout=30) as response:return json.load(response)
   except urllib.error.HTTPError as error:
    if error.code not in [429,500,502,503,504] or attempt==2:raise
   except (TimeoutError,urllib.error.URLError):
    if attempt==2:raise
   print('Rules API connection delayed; retrying...');time.sleep(2*(attempt+1))
 release=get('projects/'+args.project+'/releases/cloud.firestore');files=get(release['rulesetName'])['source']['files'];assert len(files)==1
 live=files[0]['content'];folder=Path('deploy/guest-bell')/args.project
 if args.check or args.verify:
  manifest=json.loads((folder/'baseline.json').read_text());target=(folder/'firestore.rules').read_text();assert digest(target)==manifest['after']
  assert digest(live) in ([manifest['after']] if args.verify else [manifest['before'],manifest['after']]),'Live rules changed. Prepare again before deploying.'
  print('Guest live capacity rules verified:',args.project);return
 updated=guest_bell_rules(live)
 backup=Path.home()/'Downloads/fanm-backups'/('guest-bell-'+args.project+'-'+datetime.now().strftime('%Y%m%d-%H%M%S-%f'));backup.mkdir(parents=True)
 (backup/'firestore.rules').write_text(live);(backup/'firebase.json').write_text(json.dumps({'firestore':{'rules':'firestore.rules'}}))
 folder.mkdir(parents=True,exist_ok=True);(folder/'firestore.rules').write_text(updated);(folder/'firebase.json').write_text(json.dumps({'firestore':{'rules':'firestore.rules'}}));(folder/'baseline.json').write_text(json.dumps({'before':digest(live),'after':digest(updated)}))
 print('Prepared guest access restrictions; unrelated live rules preserved. Backup:',backup)
if __name__=='__main__':main()
