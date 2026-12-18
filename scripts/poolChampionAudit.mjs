import {execFileSync} from 'node:child_process';
import {tournamentTitle} from '../functions/poolChampions.mjs';
const [code, mode]=process.argv.slice(2);
if(!/^[A-F0-9]{10}$/.test(code||'')||(mode&&!['--save','--credit-legacy','--save-with-legacy','--show-titles'].includes(mode)))throw Error('Usage: node scripts/poolChampionAudit.mjs ACTIVE_NIGHT_CODE [--credit-legacy|--save|--save-with-legacy|--show-titles]');
const token=execFileSync('gcloud',['auth','print-access-token'],{encoding:'utf8'}).trim();
const root='https://firestore.googleapis.com/v1/projects/five-asides-near-me-staging/databases/(default)/documents';
async function request(path,options={}){
 const r=await fetch(root+path,{...options,headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},signal:AbortSignal.timeout(60000)});
 if(r.status===404&&!options.method)return null;
 if(!r.ok)throw Error(`Firestore request failed (HTTP ${r.status}): ${(await r.json()).error?.message||r.statusText}`);
 return r.json();
}
function decode(v){
 if('mapValue'in v)return fields(v.mapValue.fields);
 if('arrayValue'in v)return (v.arrayValue.values||[]).map(decode);
 if('integerValue'in v)return Number(v.integerValue);
 if('nullValue'in v)return null;
 return Object.values(v)[0];
}
const fields=(f={})=>Object.fromEntries(Object.entries(f).map(([key,v])=>[key,decode(v)]));
function encode(v){
 if(typeof v==='string')return {stringValue:v};
 if(Number.isSafeInteger(v))return {integerValue:String(v)};
 if(Array.isArray(v))return {arrayValue:{values:v.map(encode)}};
 return {mapValue:{fields:Object.fromEntries(Object.entries(v).map(([k,x])=>[k,encode(x)]))}};
}
const current=await request('/poolNights/'+code);
const cutoff=fields(current?.fields).createdAt;
if(!Number.isSafeInteger(cutoff)||cutoff<=0)throw Error('Night code not found in the staging database or missing creation time.');
const stored=await request('/poolNights/_champions');
const ledger=new Map((fields(stored?.fields).titles||[]).map(x=>[x.code,x]));
const unresolved=[];
let pageToken='',scanned=0;
do {
 const q=new URLSearchParams({pageSize:'50'});
 if(pageToken)q.set('pageToken',pageToken);
 for(const key of ['createdAt','lastActivityAt','lifecycle','deleteReason','pool.players','pool.matches'])q.append('mask.fieldPaths',key);
 const page=await request('/poolNights?'+q);
 for(const doc of page?.documents||[]){
  const id=doc.name.split('/').at(-1);
  if(!/^[A-F0-9]{10}$/.test(id)||id===code)continue;
  scanned++;
  const night=fields(doc.fields);
  if(!night.createdAt||night.createdAt>=cutoff)continue;
  if(Math.max(night.lastActivityAt||0,...(night.pool?.matches||[]).map(m=>m.finishedAt||m.submittedAt||0))>=cutoff)continue;
  const title=tournamentTitle(id,night,cutoff);
  if(title?.unresolved){unresolved.push(id);ledger.delete(id);}
  else if(title)ledger.set(id,title);
  else ledger.delete(id);
 }
 pageToken=page?.nextPageToken||'';
}while(pageToken);
if(mode==='--credit-legacy'||mode==='--save-with-legacy'){
 for(const [key,name] of [['nkululeko','Nkululeko'],['skhumbuzo','Skhumbuzo Mkhungo']]){
  const matched=[...new Set([...ledger.values()].filter(t=>t.source!=='manual'&&t.name===name).map(t=>t.winnerUid))];
  if(matched.length!==1)throw Error('Cannot uniquely match the audited champion '+name+'. Nothing saved.');
  const id='manual:prior-title:'+key;
  const old=ledger.get(id);
  if(old&&old.winnerUid!==matched[0])throw Error('Existing credit belongs to a different player. Nothing saved.');
  if(!old)ledger.set(id,{code:id,winnerUid:matched[0],name,source:'manual',historicalBefore:cutoff,reason:'One earlier title confirmed by organiser; original match record unavailable'});
  console.log('Manual credit:',name,'+1 historical title');
 }
}
const titles=[...ledger.values()].sort((a,b)=>(a.last??a.historicalBefore)-(b.last??b.historicalBefore));
const counts=new Map();
for(const t of titles.filter(t=>t.code!==code&&(t.source==="manual"?t.historicalBefore<=cutoff:t.last<cutoff))){
 const old=counts.get(t.winnerUid);
 counts.set(t.winnerUid,{player:t.name,titles:(old?.titles||0)+1});
}
console.log(`Staging: inspected ${scanned} other nights; excluded ${code} and any night still logging results at its start.`);
console.table([...counts.values()].sort((a,b)=>b.titles-a.titles||a.player.localeCompare(b.player)));
if(mode==='--show-titles'){
 const date=new Intl.DateTimeFormat('en-ZA',{dateStyle:'long',timeZone:'Africa/Johannesburg'});
 const rows=[];
 for(const t of titles.filter(t=>t.code!==code&&(t.source==="manual"?t.historicalBefore<=cutoff:t.last<cutoff))){
  const info=t.source==="manual"?{}:fields((await request('/poolNights/'+t.code+'?mask.fieldPaths=title&mask.fieldPaths=createdAt'))?.fields);
  rows.push({player:t.name,night:t.source==="manual"?"Organiser confirmed":t.code,
   tournament:info.title||"Unknown",nightDate:info.createdAt?date.format(info.createdAt):"Unknown",
   lastRecordedActivity:t.source==="manual"?"Unknown":date.format(t.last),verifiedGames:t.games??"Unknown"});
 }
 console.table(rows);
}
if(unresolved.length)console.log('Tied qualifying nights without a sole winner:',unresolved.join(', '));
if(mode==='--save'||mode==='--save-with-legacy'){
 const q=new URLSearchParams({'updateMask.fieldPaths':'titles',...(stored?{'currentDocument.updateTime':stored.updateTime}:{'currentDocument.exists':'false'})});
 const body=JSON.stringify({fields:{titles:encode(titles)}});
 if(Buffer.byteLength(body)>800000)throw Error('Registry is too large for a single safe update.');
 await request('/poolNights/_champions?'+q,{method:'PATCH',body});
 console.log('Saved previous champions in the staging registry. No tournament documents edited.');
}else console.log('Read-only preview. No data saved.');
