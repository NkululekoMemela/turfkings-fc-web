#!/usr/bin/env python3
"""Read-only CORS readiness check for the Field's authenticated HTTP services."""
import argparse,concurrent.futures,sys,urllib.request,urllib.error
parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('--project',choices=['five-asides-near-me','five-asides-near-me-staging'],default='five-asides-near-me')
args=parser.parse_args()
SERVICES=['fieldTeamPayments','fieldLostFound','fieldRefereeBooth','getFieldSeasonSquad','createFieldSeasonSquad','respondFieldSeasonSquad','confirmFieldSeasonSquadPayment','setFieldSeasonMatchDayAvailability','getClubFieldMatchDaySquad','submitClubFieldMatchDaySquad','getFieldMatchDaySquads','inviteFieldMatchDayReplacement','respondFieldMatchDayReplacement','cancelFieldMatchDayReplacement','saveFieldMatchDayFormation','getFieldFixtureRoster','submitFieldDecision','reviewFieldDecision','startFieldPracticeSession']
def check(name):
 request=urllib.request.Request(f'https://us-central1-{args.project}.cloudfunctions.net/{name}',method='OPTIONS',headers={'Origin':'http://localhost','Access-Control-Request-Method':'POST','Access-Control-Request-Headers':'authorization,content-type'})
 try:
  with urllib.request.urlopen(request,timeout=20) as response:
   ready=response.status in [200,204] and response.headers.get('Access-Control-Allow-Origin') in ['*','http://localhost']
   return name,ready,f'HTTP {response.status}'
 except urllib.error.HTTPError as error:return name,False,f'HTTP {error.code}'
 except Exception as error:return name,False,type(error).__name__
with concurrent.futures.ThreadPoolExecutor(max_workers=6) as pool:rows=list(pool.map(check,SERVICES))
for name,ready,detail in rows:print(f'{name}: {"READY" if ready else "NOT READY"} ({detail})')
if not all(ready for _,ready,_ in rows):sys.exit('Some Field services are missing or unreachable. No database records were changed.')
print('All Field HTTP endpoints respond with CORS. Signed-in page checks are still required.')
