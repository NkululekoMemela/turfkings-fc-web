#!/usr/bin/env python3
"""Add only the production membership lookup indexes, retaining existing settings."""
from pathlib import Path
from datetime import datetime
import argparse,copy,json,subprocess,urllib.request,urllib.error
parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('--apply',action='store_true')
parser.add_argument('--verify',action='store_true')
args=parser.parse_args()
project='five-asides-near-me'
token=subprocess.check_output(['gcloud','auth','print-access-token'],text=True).strip()
base=f'https://firestore.googleapis.com/v1/projects/{project}/databases/(default)/collectionGroups/members/fields/'
def request(url,body=None):
    headers={'Authorization':'Bearer '+token,'X-Goog-User-Project':project}
    if body is not None:headers['Content-Type']='application/json'
    req=urllib.request.Request(url,headers=headers,data=json.dumps(body).encode() if body is not None else None,method='PATCH' if body is not None else 'GET')
    try:
        with urllib.request.urlopen(req,timeout=45) as response:return json.load(response)
    except urllib.error.HTTPError as error:
        raise SystemExit(f'STOP: Firestore Admin API returned HTTP {error.code}. No rules or documents were changed.')
plans=[];ready=True
for field in ('uid','email'):
    current=request(base+field);indexes=current.get('indexConfig',{}).get('indexes',[])
    if current.get('indexConfig',{}).get('usesAncestorConfig') and not indexes:
        ancestor=current['indexConfig'].get('ancestorField')
        if not ancestor:raise SystemExit('STOP: Cannot determine inherited indexes.')
        indexes=request('https://firestore.googleapis.com/v1/'+ancestor).get('indexConfig',{}).get('indexes',[])
    group=[i for i in indexes if i.get('queryScope')=='COLLECTION_GROUP' and any(f.get('fieldPath')==field and f.get('order')=='ASCENDING' for f in i.get('fields',[]))]
    if group:
        states=[i.get('state','UNKNOWN') for i in group];print(f'members.{field}: '+', '.join(states))
        ready=ready and 'READY' in states
        continue
    ready=False;print(f'members.{field}: collection-group index missing')
    desired=[]
    for old in indexes:
        item={k:copy.deepcopy(v) for k,v in old.items() if k not in ('name','state')}
        for part in item.get('fields',[]):
            if part.get('fieldPath')=='*':part['fieldPath']=field
        desired.append(item)
    desired.append({'queryScope':'COLLECTION_GROUP','fields':[{'fieldPath':field,'order':'ASCENDING'}]})
    plans.append((field,current,{'name':current['name'],'indexConfig':{'indexes':desired}}))
if args.verify:
    if not ready:raise SystemExit('Indexes are not both READY yet. Allow the build to finish, then run --verify again.')
    print('Both production membership lookup indexes are READY.');raise SystemExit
if not args.apply:
    print('Read-only check. Run with --apply to add missing indexes.');raise SystemExit
if not plans:
    print('No missing indexes to add. Existing builds may still be running.');raise SystemExit
backup=Path.home()/'Downloads/fanm-backups'/('production-membership-indexes-'+datetime.now().strftime('%Y%m%d-%H%M%S-%f'))
backup.mkdir(parents=True)
for field,current,body in plans:
    (backup/(field+'-before.json')).write_text(json.dumps(current,indent=2))
    (backup/(field+'-requested.json')).write_text(json.dumps(body,indent=2))
    operation=request(base+field+'?updateMask=indexConfig',body)
    if operation.get('error'):raise SystemExit(json.dumps(operation['error']))
    print(field+': build requested. Operation: '+operation.get('name','complete'))
print('Backup:',backup)
print('Only members.uid/email index configuration was updated. Retry Field entry when both indexes report READY.')
