#!/usr/bin/env python3
"""Add public publication reads to the live rules, preserving every write rule."""
from pathlib import Path
from datetime import datetime
import argparse,hashlib,json,subprocess,urllib.request
MARKER='// FANM public Club publications, read-only access.'
def public_news(source):
 if MARKER in source:return source
 end=source.rfind('}')
 inner=source.rfind('}',0,end)
 assert inner>=0 and source.count('service cloud.firestore')==1,'Unexpected Firestore rules.'
 block='''
    // FANM public Club publications, read-only access.
    match /newsStories/{storyId} { allow read: if true; }
    match /newsPolls/{pollId} { allow read: if true; }
'''
 return source[:inner]+block+source[inner:]
def digest(value):return hashlib.sha256(value.encode()).hexdigest()
def main():
 parser=argparse.ArgumentParser();parser.add_argument('--project',required=True);parser.add_argument('--check',action='store_true');parser.add_argument('--verify',action='store_true');args=parser.parse_args()
 assert args.project in ['five-asides-near-me','five-asides-near-me-staging']
 token=subprocess.check_output(['gcloud','auth','print-access-token'],text=True).strip()
 def get(resource):
  request=urllib.request.Request('https://firebaserules.googleapis.com/v1/'+resource,headers={'Authorization':'Bearer '+token,'X-Goog-User-Project':args.project})
  with urllib.request.urlopen(request,timeout=30) as response:return json.load(response)
 release=get('projects/'+args.project+'/releases/cloud.firestore');files=get(release['rulesetName'])['source']['files'];assert len(files)==1
 live=files[0]['content'];folder=Path('deploy/public-news')/args.project
 if args.check or args.verify:
  manifest=json.loads((folder/'baseline.json').read_text());target=(folder/'firestore.rules').read_text();assert digest(target)==manifest['after']
  assert digest(live) in ([manifest['after']] if args.verify else [manifest['before'],manifest['after']]),'Live rules changed. Prepare again before deploying.'
  print('Public news rules verified:',args.project);return
 updated=public_news(live)
 backup=Path.home()/'Downloads/fanm-backups'/('public-news-'+args.project+'-'+datetime.now().strftime('%Y%m%d-%H%M%S-%f'));backup.mkdir(parents=True)
 (backup/'firestore.rules').write_text(live);(backup/'firebase.json').write_text(json.dumps({'firestore':{'rules':'firestore.rules'}}))
 folder.mkdir(parents=True,exist_ok=True);(folder/'firestore.rules').write_text(updated);(folder/'firebase.json').write_text(json.dumps({'firestore':{'rules':'firestore.rules'}}));(folder/'baseline.json').write_text(json.dumps({'before':digest(live),'after':digest(updated)}))
 print('Prepared public news reads; all existing writes and Field rules preserved. Backup:',backup)
if __name__=='__main__':main()
