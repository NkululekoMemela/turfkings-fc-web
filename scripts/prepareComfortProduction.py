#!/usr/bin/env python3
"""Protect private video discussions while preserving the live production rules."""
from pathlib import Path
from datetime import datetime
import argparse,hashlib,json,re,subprocess,urllib.request
PROJECT='five-asides-near-me'
OUTPUT=Path('deploy/production-comfort')
ROOTS=['highlightThreads','highlightDiscussionLimits','highlightMediaJobs','clubAuthorityRequests','clubAuthorityGrants','clubAuthorityVerifiers','clubAuthorityInbox','clubAuthorityCommunityInbox','clubAuthorityAudit','clubAuthorityLimits','clubAuthorityReminders','clubMerchantConnections','clubMerchantAudit']
GRANT_RULES=json.loads(r'''{"old": "function confirmedClubCreator(clubId) {\n      let path = /databases/$(database)/documents/clubAuthorityGrants/$(request.auth.uid + \"__\" + clubId);\n      let grant = get(path).data;\n      return request.auth.token.email_verified == true && exists(path) && grant.status == \"approved\"\n        && grant.ownerUid == request.auth.uid && grant.clubId == clubId\n        && grant.clubName == request.resource.data.name\n        && (grant.method == \"community\" || (grant.method == \"field\"\n          && get(/databases/$(database)/documents/clubAuthorityVerifiers/$(grant.venueId)).data.status == \"approved\"\n          && get(/databases/$(database)/documents/clubAuthorityVerifiers/$(grant.venueId)).data.ownerUid\n            == get(/databases/$(database)/documents/leagueVenues/$(grant.venueId)).data.ownerUid\n          && get(/databases/$(database)/documents/clubAuthorityVerifiers/$(grant.venueId)).data.managementPhone\n            == get(/databases/$(database)/documents/leagueVenues/$(grant.venueId)).data.managementPhone\n          && get(/databases/$(database)/documents/leagueVenues/$(grant.venueId)).data.ownerUid != request.auth.uid\n          && get(/databases/$(database)/documents/leagueVenues/$(grant.venueId)).data.get(\"deleted\",false) != true\n          && get(/databases/$(database)/documents/leagueVenues/$(grant.venueId)).data.get(\"status\",\"\") != \"deleted\"));\n    }", "current": "function confirmedClubCreator(clubId) {\n      let path = /databases/$(database)/documents/clubAuthorityGrants/$(request.auth.uid + \"__\" + clubId);\n      let grant = get(path).data;\n      return request.auth.token.email_verified == true && exists(path) && (grant.status == \"approved\" || (grant.status == \"pending\" && grant.get(\"setupAllowed\",false) == true))\n        && grant.ownerUid == request.auth.uid && grant.clubId == clubId\n        && grant.clubName == request.resource.data.name\n        && (grant.status == \"pending\" || grant.method == \"community\" || (grant.method == \"field\"\n          && get(/databases/$(database)/documents/clubAuthorityVerifiers/$(grant.venueId)).data.status == \"approved\"\n          && get(/databases/$(database)/documents/clubAuthorityVerifiers/$(grant.venueId)).data.ownerUid\n            == get(/databases/$(database)/documents/leagueVenues/$(grant.venueId)).data.ownerUid\n          && get(/databases/$(database)/documents/clubAuthorityVerifiers/$(grant.venueId)).data.managementPhone\n            == get(/databases/$(database)/documents/leagueVenues/$(grant.venueId)).data.managementPhone\n          && get(/databases/$(database)/documents/leagueVenues/$(grant.venueId)).data.ownerUid != request.auth.uid\n          && get(/databases/$(database)/documents/leagueVenues/$(grant.venueId)).data.get(\"deleted\",false) != true\n          && get(/databases/$(database)/documents/leagueVenues/$(grant.venueId)).data.get(\"status\",\"\") != \"deleted\"));\n    }"}''')
def sha(text):return hashlib.sha256(text.encode()).hexdigest()
def protect_comments(source):
 pattern=r'(match /\{topLevel\}/\{document=\*\*\}\s*\{\s*allow read, write:\s*if\s+)([^;]+);'
 matches=list(re.finditer(pattern,source));assert len(matches)==1,'STOP: Production fallback differs. Nothing will be deployed. Share this output.'
 match=matches[0];condition=match[2]
 negatives=re.findall(r'!\s*\(\s*topLevel\s+in\s+\[([^]]+)\]\s*\)',condition)
 if any(all(json.dumps(root) in exclusion for root in ROOTS) for exclusion in negatives):return source
 protection='!(topLevel in '+json.dumps(ROOTS)+')'
 replacement=match[1]+protection+' && ('+condition.strip()+');'
 return source[:match.start()]+replacement+source[match.end():]
def prepare_verification(source):
 match=re.search(r'function confirmedClubCreator\(clubId\)\s*\{.*?\n\s*\}',source,re.S)
 assert match,'STOP: Production Club admission rules need review. Nothing will be deployed.'
 normalized=lambda value:re.sub(r'\s+',' ',value).strip()
 if normalized(match[0])==normalized(GRANT_RULES['current']):return source
 assert normalized(match[0])==normalized(GRANT_RULES['old']),'STOP: Production Club admission rules differ from the reviewed versions. Nothing will be deployed.'
 return source[:match.start()]+GRANT_RULES['current']+source[match.end():]
def main():
 parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--verify',action='store_true');parser.add_argument('--check-baseline',action='store_true');parser.add_argument('--self-test',action='store_true');args=parser.parse_args()
 if args.self_test:
  sample='match /{topLevel}/{document=**} { allow read, write: if isSignedIn() && topLevel != "leagueVenues"; }'
  updated=protect_comments(sample);assert updated!=sample and 'topLevel != "leagueVenues"' in updated;assert protect_comments(updated)==updated
  try:protect_comments('unexpected rules')
  except AssertionError:pass
  else:raise AssertionError('Unknown fallback accepted')
  assert prepare_verification(GRANT_RULES['old'])==GRANT_RULES['current'];assert prepare_verification(GRANT_RULES['current'])==GRANT_RULES['current']
  print('Production rules preservation and provisional setup checks passed.');return
 assert subprocess.check_output(['git','branch','--show-current'],text=True).strip()=='fanm-development','STOP: Use fanm-development.'
 token=subprocess.check_output(['gcloud','auth','print-access-token'],text=True).strip()
 def get(resource):
  request=urllib.request.Request('https://firebaserules.googleapis.com/v1/'+resource,headers={'Authorization':'Bearer '+token,'X-Goog-User-Project':PROJECT})
  with urllib.request.urlopen(request,timeout=30) as response:return json.load(response)
 release=get(f'projects/{PROJECT}/releases/cloud.firestore');files=get(release['rulesetName']).get('source',{}).get('files',[])
 assert len(files)==1,'STOP: Unexpected production rules source count.'
 live=files[0]['content'];target=OUTPUT/'firestore.rules';manifest=OUTPUT/'baseline.json'
 if args.verify or args.check_baseline:
  assert target.exists() and manifest.exists(),'Prepare the production rules first.'
  saved=json.loads(manifest.read_text());assert sha(target.read_text())==saved['afterSha256'],'STOP: Prepared rules were modified.'
  allowed=[sha(target.read_text())]
  if args.check_baseline:allowed.append(json.loads(manifest.read_text())['beforeSha256'])
  assert sha(live) in allowed,'STOP: Production rules changed since preparation. No deployment should proceed.'
  print('Production rules verified.' if args.verify else 'Production rules baseline unchanged.');return
 updated=protect_comments(prepare_verification(live))
 if target.exists():assert target.read_text()==updated,'STOP: Existing production-comfort rules differ. Nothing overwritten.'
 backup=Path.home()/'Downloads/fanm-backups'/('comfort-production-'+datetime.now().strftime('%Y%m%d-%H%M%S-%f'));backup.mkdir(parents=True)
 (backup/'firestore.rules').write_text(live);(backup/'firestore-release.json').write_text(json.dumps(release,indent=2));(backup/'firebase.json').write_text(json.dumps({'firestore':{'rules':'firestore.rules'}},indent=2))
 OUTPUT.mkdir(parents=True,exist_ok=True);target.write_text(updated)
 (OUTPUT/'storage.rules').write_text(Path('storage.rules').read_text())
 (OUTPUT/'firebase.json').write_text(json.dumps({'firestore':{'rules':'firestore.rules'},'storage':{'rules':'storage.rules'},'emulators':{'firestore':{'port':8188},'storage':{'port':9298},'ui':{'enabled':False},'singleProjectMode':True}},indent=2))
 manifest.write_text(json.dumps({'beforeSha256':sha(live),'afterSha256':sha(updated),'project':PROJECT},indent=2))
 print('Prepared production rules. Existing Field permissions preserved; provisional Club setup remains independently reviewed. No deployment performed.')
 print('Rollback configuration:',backup/'firebase.json')
if __name__=='__main__':main()
