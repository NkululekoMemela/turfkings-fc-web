#!/usr/bin/env python3
"""Guarded FANM development patch: fix Club verification usability, safe DEV testing, Field service errors and star football loading."""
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
    "file": "functions/clubAuthority.cjs",
    "before": "03e8af4ff172344ba4ccac04954cea624cb80b56ecbe206999b56e0ebb8d3876",
    "after": "7a51d9187f18d81afaf281d2ed9478e23660539307b5f52bdcd8347c665855d1",
    "edits": [
      [
        2259,
        2259,
        " const canDevTest=db.projectId===\"five-asides-near-me-staging\"&&admin(user);\n"
      ],
      [
        2415,
        2842,
        "  const [registered,approved]=await Promise.all([db.collection(\"leagueVenues\").limit(100).get(),db.collection(\"clubAuthorityVerifiers\").where(\"status\",\"==\",\"approved\").limit(100).get()]);\n  const trusts=new Map(approved.docs.map(item=>[item.id,item.data()])),fields=[];\n  for(const item of registered.docs){const venue=item.data(),trust=trusts.get(item.id);if(!alive(venue)||!venue.ownerUid)continue;\n   const self=venue.ownerUid===user.uid,available=!self&&trust?.ownerUid===venue.ownerUid&&trust?.managementPhone===venue.managementPhone;\n   fields.push({id:item.id,name:venue.name||venue.venueName||item.id,available,reason:self?\"You cannot verify your own Club\":\"Field management awaiting FANM approval\"});\n  }\n  fields.sort((a,b)=>a.name.localeCompare(b.name));\n"
      ],
      [
        3493,
        3997,
        "  return {approved,canDevTest,devTest:grant?.devTest===true,request:request?{status:request.status,method:request.method,venueName:request.venueName,clubName:request.clubName,decisionNote:request.decisionNote||\"\",expiresAtMs:request.expiresAtMs,callbackRequestedAtMs:request.callbackRequestedAtMs||null,bookingName:request.bookingName||\"\",usualSlot:request.usualSlot||\"\",bookingReference:request.bookingReference||\"\",contactPhone:request.contactPhone||\"\",firstPlayed:request.firstPlayed,lastPlayed:request.lastPlayed,notes:request.notes}:null};\n }\n if(action===\"devTest\"){\n  if(!canDevTest)fail(\"DEV test approval is available only to the verified FANM operator on the staging database.\",403);\n  const clubId=id(body.clubId),clubName=text(body.clubName,100),representativeName=text(body.representativeName,100);\n  if(clubName.length<2||representativeName.length<3)fail(\"Enter your Club and organiser names first.\");\n  const representativePhotoUrl=await resolvePhoto(body.representativePhotoPath,user.uid);\n  return db.runTransaction(async tx=>{\n   const club=(await tx.get(db.doc(`clubs/${clubId}`))).data();\n   if(club&&club.ownerUid!==user.uid)fail(\"You can test only your own Club application.\",403);\n   const ref=requestRef(clubId),prior=(await tx.get(ref)).data();\n   if(prior?.status===\"pending\")fail(\"Cancel the pending real verification request before using DEV test mode.\");\n   const row={clubId,clubName,representativeName,representativePhotoUrl,ownerUid:user.uid,ownerEmail:user.email,status:\"approved\",method:\"community\",devTest:true,decisionNote:\"DEV operator test. Not a real independent verification.\",createdAtMs:now,expiresAtMs:now+14*86400000,revision:(prior?.revision||0)+1};\n   tx.set(ref,row);tx.set(db.doc(`clubAuthorityGrants/${key(user.uid,clubId)}`),{status:\"approved\",ownerUid:user.uid,clubId,clubName,method:\"community\",devTest:true,approvedAtMs:now,reviewerUid:user.uid,requestId:ref.id,revision:row.revision});\n   tx.create(db.collection(\"clubAuthorityAudit\").doc(),{action:\"dev_test_approved\",actorUid:user.uid,requestId:ref.id,atMs:now});return {approved:true};\n  });\n"
      ]
    ]
  },
  {
    "file": "scripts/checkFieldServiceEndpoints.py",
    "before": null,
    "after": "21540cafc8daa1f7f5532f4dcb603eee49ed20a685c5b18998b9b67918f4cca0",
    "edits": [
      [
        0,
        0,
        "#!/usr/bin/env python3\n\"\"\"Read-only CORS readiness check for the Field's authenticated HTTP services.\"\"\"\nimport argparse,concurrent.futures,sys,urllib.request,urllib.error\nparser=argparse.ArgumentParser(description=__doc__)\nparser.add_argument('--project',choices=['five-asides-near-me','five-asides-near-me-staging'],default='five-asides-near-me')\nargs=parser.parse_args()\nSERVICES=['fieldTeamPayments','fieldLostFound','fieldRefereeBooth','getFieldSeasonSquad','createFieldSeasonSquad','respondFieldSeasonSquad','confirmFieldSeasonSquadPayment','setFieldSeasonMatchDayAvailability','getClubFieldMatchDaySquad','submitClubFieldMatchDaySquad','getFieldMatchDaySquads','inviteFieldMatchDayReplacement','respondFieldMatchDayReplacement','cancelFieldMatchDayReplacement','saveFieldMatchDayFormation','getFieldFixtureRoster','submitFieldDecision','reviewFieldDecision','startFieldPracticeSession']\ndef check(name):\n request=urllib.request.Request(f'https://us-central1-{args.project}.cloudfunctions.net/{name}',method='OPTIONS',headers={'Origin':'http://localhost','Access-Control-Request-Method':'POST','Access-Control-Request-Headers':'authorization,content-type'})\n try:\n  with urllib.request.urlopen(request,timeout=20) as response:\n   ready=response.status in [200,204] and response.headers.get('Access-Control-Allow-Origin') in ['*','http://localhost']\n   return name,ready,f'HTTP {response.status}'\n except urllib.error.HTTPError as error:return name,False,f'HTTP {error.code}'\n except Exception as error:return name,False,type(error).__name__\nwith concurrent.futures.ThreadPoolExecutor(max_workers=6) as pool:rows=list(pool.map(check,SERVICES))\nfor name,ready,detail in rows:print(f'{name}: {\"READY\" if ready else \"NOT READY\"} ({detail})')\nif not all(ready for _,ready,_ in rows):sys.exit('Some Field services are missing or unreachable. No database records were changed.')\nprint('All Field HTTP endpoints respond with CORS. Signed-in page checks are still required.')\n"
      ]
    ]
  },
  {
    "file": "src/components/ClubAuthorityPanel.css",
    "before": "78c3f45e2ff5de4d2dfcd531ecc94624c508efb650d37bf660077ceb4569d155",
    "after": "ce1cebe1fd62841ad8872db59eca85550eec37d72c86c2feac9be17db80bfe91",
    "edits": [
      [
        2586,
        2586,
        "\n/* Keep the signup header and footer outside the scrolling form. */\n.hub-modal.hub-modal--club-signup{display:flex!important;flex-direction:column!important;overflow:hidden!important;max-height:calc(100dvh - 20px)!important;}\n.hub-modal--club-signup>.hub-modal__header,.hub-modal--club-signup>.hub-stepper,.hub-modal--club-signup>.hub-modal__footer{flex:none!important;position:static!important;}\n.hub-modal--club-signup .hub-signup-content{flex:1 1 auto;min-height:0;overflow-y:auto;overflow-x:hidden;padding:12px 16px 24px;scroll-padding:16px;overscroll-behavior:contain;}\n.hub-modal--club-signup .hub-signup-content>.club-authority-panel{margin:0;background:#eef7fa!important;border-color:#b3cbd6;}\n.hub-modal .club-authority-panel :is(h3,h4,p,label,small,dt,dd,strong,summary){color:#132c40!important;opacity:1!important;}\n.hub-modal .club-authority-panel :is(input:not([type=checkbox]),select,textarea){background:#fff!important;color:#10283b!important;border:1px solid #7898aa!important;color-scheme:light;opacity:1!important;min-height:44px;}\n.hub-modal .club-authority-panel select option{background:#fff;color:#10283b;}.hub-modal .club-authority-panel select option:disabled{color:#677d89;}\n.hub-modal .club-authority-panel button{background:#135568!important;color:#fff!important;border-color:#135568!important;min-height:44px;}\n.hub-modal .club-authority-panel [role=alert]{color:#9e202b!important;font-weight:650;}\n.hub-modal .club-authority-panel .authority-good{color:#075c40!important;font-weight:650;}\n.authority-dev-test{padding:12px;border:1px dashed #6398ab;border-radius:12px;background:#dff0f6;margin-top:16px;}.authority-dev-test p{font-size:13px;}\n.hub-modal--club-signup .hub-choice-grid{overflow-y:auto;min-height:0;}.hub-modal--club-signup button:disabled{cursor:not-allowed;opacity:.55!important;}\n"
      ]
    ]
  },
  {
    "file": "src/components/ClubAuthorityPanel.jsx",
    "before": "309929729a5da90bc4761418587cc2dc2a1d5ff3bddc81eea41c0a81f6642079",
    "after": "5efeee1b79557e570e1d7b5e3d636de0b54c9bd6f55226bbb5a06302711d46b3",
    "edits": [
      [
        1399,
        1399,
        " const today=new Date(Date.now()+7200000).toISOString().slice(0,10);\n"
      ],
      [
        2183,
        2481,
        " async function submit(action){if(action==='request'){const a=Date.parse(draft.firstPlayed),b=Date.parse(draft.lastPlayed);if(!Number.isFinite(a)||!Number.isFinite(b)||b-a<7*86400000||b>Date.parse(today)){setError('Choose two actual playing dates at least a week apart, both today or earlier.'+(status?.canDevTest?' For testing, use the DEV test option below.':''));return;}const field=fields.find(row=>row.id===draft.venueId);if(draft.method==='field'&&!field?.available){setError('Choose an approved Field. Fields awaiting approval are labelled in the list.');return;}}setBusy(true);setError('');try{await request(!['request','devTest'].includes(action)?{action,clubId}:{...draft,action,clubId,clubName,representativeName,contactPhone,representativePhotoPath:photo?.path});setRetry(v=>v+1);}catch(e){setError(e.message);}finally{setBusy(false);}}\n"
      ],
      [
        2558,
        2927,
        "  <p>Send your request, then continue once the Field confirms it. For established clubs that already play regularly. Confirmation checks your Club relationship and authority to represent it. Payfast verification is separate.</p>\n  {status?.approved?<p role=\"status\" className=\"authority-good\">{status.devTest?'DEV test approval recorded. You can finish this test registration.':'Club authority confirmed. You can finish registration.'}</p>:status?.request?.status==='pending'&&status.request.expiresAtMs>Date.now()?<>\n"
      ],
      [
        4487,
        4897,
        "   {draft.method==='field'?<label>Recognised Field<select value={draft.venueId} onChange={e=>update('venueId',e.target.value)}><option value=\"\">Choose a Field</option>{fields.map(field=><option key={field.id} value={field.id} disabled={!field.available}>{field.name}{!field.available?` \u00b7 ${field.reason}`:''}</option>)}</select><small>Registered Fields are listed below. Only independently approved management can confirm clubs. A disabled Field needs FANM approval first; your own Field cannot verify your Club.</small></label>:<>\n"
      ],
      [
        6086,
        6349,
        "   {!fields.length&&draft.method==='field'&&<p role=\"status\">No registered Fields were found. Refresh the list, or choose the community-ground route.</p>}\n   <button type=\"button\" disabled={busy} onClick={()=>setRetry(value=>value+1)}>Refresh Field list</button>\n   <div className=\"authority-dates\">{[['firstPlayed','Earlier playing date'],['lastPlayed','Recent playing date']].map(([field,label])=><label key={field}>{label}<input type=\"date\" max={today} value={draft[field]} onChange={e=>update(field,e.target.value)}/></label>)}</div>\n"
      ],
      [
        7072,
        7203,
        "  {status?.canDevTest&&!status.approved&&status.request?.status!=='pending'&&<aside className=\"authority-dev-test\"><strong>DEV testing only</strong><p>Test registration without waiting for a Field. This creates a marked test approval on the DEV database only. Upload your photo first.</p><button type=\"button\" disabled={busy||!photo} onClick={()=>submit('devTest')}>Approve my DEV test application</button></aside>}\n  {error&&<p role=\"alert\">{error}</p>}{error&&<button type=\"button\" disabled={busy} onClick={()=>setRetry(v=>v+1)}>Refresh Fields and status</button>}\n"
      ]
    ]
  },
  {
    "file": "src/components/FieldResumeStatus.css",
    "before": null,
    "after": "07d203b801d59902467cc1b8eb8ae459e42c5eafd901c6c64e79c857eb631cf7",
    "edits": [
      [
        0,
        0,
        ".field-resume-status{position:relative;isolation:isolate;overflow:hidden;min-height:min(76dvh,680px);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;text-align:center;padding:30px 20px;color:#eef5ff;background:radial-gradient(ellipse at 50% 35%,#7393ff20,transparent 55%),radial-gradient(ellipse at 80% 70%,#e0ae5b0c,transparent 50%);box-sizing:border-box;}\n.field-resume-status h2{font-size:clamp(21px,5vw,30px);font-weight:650;margin:0;color:#f4f7ff!important;letter-spacing:-.02em;}.field-resume-status p{max-width:340px;font-size:14px;line-height:1.55;color:#cbd5e8!important;margin:0;}\n.field-resume-orbit{position:relative;width:190px;height:190px;display:grid;place-items:center;}.field-resume-orbit:before{content:'';position:absolute;inset:0;border:1px solid #cbdfff22;border-top-color:#e5f1ffad;border-radius:50%;animation:field-orbit 5s linear infinite;}.field-resume-orbit:after{content:'';position:absolute;inset:14px;border-radius:50%;box-shadow:0 0 60px #a4baff25;animation:field-breathe 2.8s ease-in-out infinite;}.field-resume-ball{width:160px;height:160px;color:#dfedff;filter:drop-shadow(0 0 10px #b3ceff66);animation:field-breathe 2.8s ease-in-out infinite;}\n.field-resume-light{width:130px;height:3px;border-radius:3px;background:#d6e5ff1c;overflow:hidden;}.field-resume-light span{display:block;width:42%;height:100%;background:linear-gradient(90deg,transparent,#d8ebff,transparent);animation:field-sweep 1.8s ease-in-out infinite;}\n.field-resume-starfield{position:absolute;inset:0;z-index:-1;pointer-events:none;}.field-resume-starfield i{position:absolute;width:4px;height:4px;background:#e2edff;clip-path:polygon(50% 0,62% 38%,100% 50%,62% 62%,50% 100%,38% 62%,0 50%,38% 38%);animation:field-twinkle 3s ease-in-out infinite;}.field-resume-starfield i:nth-child(1){top:15%;left:18%;}.field-resume-starfield i:nth-child(2){top:29%;left:83%;animation-delay:.7s;width:7px;height:7px;}.field-resume-starfield i:nth-child(3){top:72%;left:20%;animation-delay:1.5s;}.field-resume-starfield i:nth-child(4){top:84%;left:70%;animation-delay:2s;}.field-resume-starfield i:nth-child(5){top:12%;left:64%;animation-delay:1s;}\n.field-resume-actions{display:flex;gap:12px;margin-top:8px;}.field-resume-status--error .field-resume-orbit:before{animation:none;}.field-resume-status--error .field-resume-ball{animation:none;opacity:.65;}\n@keyframes field-orbit{to{transform:rotate(360deg);}}@keyframes field-breathe{50%{transform:scale(1.035);opacity:.75;}}@keyframes field-sweep{from{transform:translateX(-110%);}to{transform:translateX(350%);}}@keyframes field-twinkle{0%,100%{opacity:.15;transform:scale(.7);}50%{opacity:.8;transform:scale(1.4);}}\n@media(prefers-reduced-motion:reduce){.field-resume-status *,.field-resume-status :before,.field-resume-status :after{animation:none!important;}}\n"
      ]
    ]
  },
  {
    "file": "src/components/FieldResumeStatus.jsx",
    "before": "fac8fbafaf608f2e13e7ff53b7101755c25c7c9cf1cfa20e24e4a7bae4277877",
    "after": "37e2ee959b0abe6f32c9e0901aa1b3f51453edc1e1119f6e1005fb16c589cc94",
    "edits": [
      [
        0,
        698,
        "import React,{useEffect,useState} from 'react';\nimport './FieldResumeStatus.css';\nconst star='0,-13 3.8,-4.6 12.4,-4 6,2.8 7.6,11 -0,6.5 -7.6,11 -6,2.8 -12.4,-4 -3.8,-4.6';\nexport default function FieldResumeStatus({error='',onRetry,onReturn}){\n const [visible,setVisible]=useState(false),[slow,setSlow]=useState(false);\n useEffect(()=>{const reveal=setTimeout(()=>setVisible(true),180),wait=setTimeout(()=>setSlow(true),8000);return()=>{clearTimeout(reveal);clearTimeout(wait);};},[]);\n if(!visible&&!error)return null;\n return <section className={`field-resume-status${error?' field-resume-status--error':''}`} role={error?'alert':'status'} aria-live=\"polite\">\n  <div className=\"field-resume-starfield\" aria-hidden=\"true\"><i/><i/><i/><i/><i/></div>\n  <div className=\"field-resume-orbit\" aria-hidden=\"true\">\n   <svg className=\"field-resume-ball\" viewBox=\"0 0 160 160\"><defs><radialGradient id=\"field-resume-glow\"><stop stopColor=\"#f1f9ff\" stopOpacity=\".18\"/><stop offset=\"1\" stopColor=\"#d8edff\" stopOpacity=\".02\"/></radialGradient></defs>\n    <circle cx=\"80\" cy=\"80\" r=\"66\" fill=\"url(#field-resume-glow)\" stroke=\"currentColor\" strokeOpacity=\".35\"/>\n    <ellipse cx=\"80\" cy=\"80\" rx=\"32\" ry=\"66\" fill=\"none\" stroke=\"currentColor\" strokeOpacity=\".18\"/><ellipse cx=\"80\" cy=\"80\" rx=\"66\" ry=\"28\" fill=\"none\" stroke=\"currentColor\" strokeOpacity=\".18\"/>\n    {[[80,32,0],[40,58,-25],[120,58,25],[80,87,0],[49,119,-20],[111,119,20]].map(([x,y,turn])=><polygon key={`${x}-${y}`} points={star} transform={`translate(${x} ${y}) rotate(${turn})`} fill=\"currentColor\"/>)}</svg>\n  </div>\n  <h2>{error?'Could not open this Field':'Opening your Field'}</h2>\n  <p>{error||(slow?'Still connecting. We will open your Field as soon as it is ready.':'Getting your football ready\u2026')}</p>\n  {!error&&<div className=\"field-resume-light\" aria-hidden=\"true\"><span/></div>}\n  {error&&<div className=\"field-resume-actions\"><button type=\"button\" className=\"secondary-btn\" onClick={onRetry}>Retry</button><button type=\"button\" className=\"secondary-btn\" onClick={onReturn}>Back</button></div>}\n </section>;\n"
      ]
    ]
  },
  {
    "file": "src/components/HomePage_HUB/HomePage_HUB_SignupModal.jsx",
    "before": "f19181b7a2788b2c7ebd098a1fa759a16ca1239dc327d11df6dd1a65e26209a2",
    "after": "ea5d95f83f881c52c237a974229fd4818dd43f0e5cd90663299fed61242d22ca",
    "edits": [
      [
        9219,
        9249,
        "        className=\"hub-modal hub-modal--club-signup\"\n"
      ],
      [
        11106,
        11106,
        "            <div className=\"hub-signup-content\">\n"
      ],
      [
        12248,
        12248,
        "            </div>\n"
      ],
      [
        12872,
        12912,
        "                  disabled={submitting || (step === 2 && !authorityReady)}\n"
      ],
      [
        12996,
        13023,
        "                  {step === 2 && !authorityReady ? \"Awaiting verification\" : \"Continue\"}\n"
      ]
    ]
  },
  {
    "file": "src/pages/VenueLostFoundPage.jsx",
    "before": "3b2f52691686116164a5f3593340b8dda4c63c66e77b2850ae01b667b7157d9b",
    "after": "e55326c245b4ffb0f39d73e85fcf1cc25d249965d92cfbac6a8adc633ff800db",
    "edits": [
      [
        7144,
        7186,
        "          {error ? \"Tickets could not be loaded. Please retry.\" : \"Opening your tickets\u2026\"}</p></div>\n"
      ]
    ]
  },
  {
    "file": "src/storage/fieldLostFoundRepository.js",
    "before": "762e309f7def1cec9e6aa3197a7ebd156b3996bee5910819daaac6ead649335e",
    "after": "0a275ee7cecf4d9768ce4b52e1cd868df6aaf12bfa08ba7db436f855ba033134",
    "edits": [
      [
        1543,
        1543,
        "    if(error instanceof TypeError && /fetch|network|load/i.test(error.message||\"\"))throw new Error(\"Lost & Found could not reach the server. Check your connection and retry. If other pages work, this service may need deployment.\");\n"
      ]
    ]
  },
  {
    "file": "src/storage/fieldTeamPaymentRepository.js",
    "before": "00f37eb3cde28577dc3a9cd79406008203d0a036c71c7b757d6027237ebc621f",
    "after": "88690ca58cea643e95a1df5d60549f12fa157002e9d0e994fbd347e8f3d97de6",
    "edits": [
      [
        2082,
        2082,
        "    if(error instanceof TypeError && /fetch|network|load/i.test(error.message||\"\"))throw new Error(\"Field payments could not reach the server. Check your connection and retry. If other pages work, this service may need deployment.\");\n"
      ]
    ]
  },
  {
    "file": "tests/clubAuthorityUsability.test.cjs",
    "before": null,
    "after": "3d1ae3721b12e8a66e31cfa33af4f269a4e787c2f073ac682df3c955c05d3aea",
    "edits": [
      [
        0,
        0,
        "const test=require('node:test'),assert=require('node:assert/strict');\nconst {operate}=require('../functions/clubAuthority.cjs');\nconst operator={uid:'operator',email:'nkululekolerato@gmail.com',email_verified:true};\nfunction database(projectId){\n const rows=new Map([['leagueVenues/ready',{name:'Approved Ground',ownerUid:'manager',managementPhone:'+27211234567'}],['leagueVenues/waiting',{name:'Community Ground',ownerUid:'other',managementPhone:'+27217654321'}],['leagueVenues/mine',{name:'My Field',ownerUid:'operator',managementPhone:'+27210000000'}],['clubAuthorityVerifiers/ready',{status:'approved',ownerUid:'manager',managementPhone:'+27211234567'}]]);\n const snapshot=path=>({id:path.split('/').at(-1),data:()=>rows.get(path)});\n const db={projectId,rows,doc:path=>({path,get:async()=>snapshot(path)}),collection:name=>{const query={where:()=>query,limit:()=>query,get:async()=>({docs:[...rows.keys()].filter(key=>key.startsWith(name+'/')).map(snapshot)}),doc:()=>({path:name+'/event'})};return query;},runTransaction:async callback=>callback({get:async ref=>snapshot(ref.path),set:(ref,row)=>rows.set(ref.path,row),create:(ref,row)=>rows.set(ref.path,row)})};return db;\n}\nconst body={action:'devTest',clubId:'test-club',clubName:'DEV Test FC',representativeName:'Test Organiser',representativePhotoPath:'clubAuthorityPhotos/operator/picture.jpg'};\nconst resolvePhoto=async path=>{if(!path)throw Error('Photo required');return 'https://example.test/photo.jpg';};\ntest('Registered Fields are visible with honest approval status and self-verification is unavailable',async()=>{\n const result=await operate({db:database('five-asides-near-me-staging'),user:operator,body:{action:'fields'}});\n assert.equal(result.fields.length,3);assert.equal(result.fields.find(row=>row.id==='ready').available,true);assert.equal(result.fields.find(row=>row.id==='waiting').available,false);assert.equal(result.fields.find(row=>row.id==='mine').available,false);\n});\ntest('Production and ordinary DEV accounts cannot use operator test approval',async()=>{\n await assert.rejects(operate({db:database('five-asides-near-me'),user:operator,body,resolvePhoto}),/DEV test approval/);\n await assert.rejects(operate({db:database('five-asides-near-me-staging'),user:{...operator,email:'player@example.test'},body,resolvePhoto}),/DEV test approval/);\n});\ntest('DEV operator can complete a marked test registration, with a photo and audit record',async()=>{\n const db=database('five-asides-near-me-staging');await operate({db,user:operator,body,resolvePhoto});\n const result=await operate({db,user:operator,body:{action:'status',clubId:body.clubId,clubName:body.clubName}});\n assert.equal(result.approved,true);assert.equal(result.devTest,true);assert.equal(result.canDevTest,true);assert.equal(db.rows.get('clubAuthorityAudit/event').action,'dev_test_approved');\n assert.equal(db.rows.has('clubMerchantConnections/test-club'),false);\n});\ntest('DEV test still requires a photo and cannot replace a pending real request',async()=>{\n const db=database('five-asides-near-me-staging');await assert.rejects(operate({db,user:operator,body:{...body,representativePhotoPath:null},resolvePhoto}),/Photo required/);\n db.rows.set('clubAuthorityRequests/operator__test-club',{status:'pending'});await assert.rejects(operate({db,user:operator,body,resolvePhoto}),/Cancel the pending/);\n});\n"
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
backup=Path.home()/'Downloads'/'fanm-backups'/('field-readiness-dev-'+datetime.now().strftime('%Y%m%d-%H%M%S-%f'))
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
