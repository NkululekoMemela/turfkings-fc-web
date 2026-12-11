#!/usr/bin/env python3
"""Read-only checks for native comment access in both Firebase environments."""
import concurrent.futures,json,urllib.request,urllib.error
PROJECTS=['five-asides-near-me-staging','five-asides-near-me']
def check(project):
 url=f'https://us-central1-{project}.cloudfunctions.net/highlightDiscussion'
 for origin in ['http://localhost','https://localhost']:
  request=urllib.request.Request(url,method='OPTIONS',headers={'Origin':origin,'Access-Control-Request-Method':'POST','Access-Control-Request-Headers':'authorization,content-type'})
  with urllib.request.urlopen(request,timeout=45) as response:
   assert response.status==204 and response.headers.get('Access-Control-Allow-Origin') in [origin,'*'],f'{project}: native comment access unavailable'
 request=urllib.request.Request(url,data=b'{}',method='POST',headers={'Content-Type':'application/json','Origin':'http://localhost'})
 try:urllib.request.urlopen(request,timeout=45)
 except urllib.error.HTTPError as error:
  result=json.load(error);assert error.code==401 and 'Sign in' in result.get('error',''),f'{project}: unexpected sign-in response'
 else:raise AssertionError(f'{project}: unsigned comment request was accepted')
 return f'{project}: comment endpoint reachable, native access allowed, sign-in required'
with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:
 for line in pool.map(check,PROJECTS):print(line)
