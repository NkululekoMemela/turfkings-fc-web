const mediaFields=new Set(['photoData','photoUrl','photoURL','profilePhotoUrl','photo','image','imageUrl','thumbnail','thumbnailUrl','posterUrl','previewImageUrl','logo','logoUrl','transparentLogoUrl']);
function withoutInlineMedia(value,field=''){
 if(value instanceof Date)return value;
 if(typeof value==='string' && mediaFields.has(field) && /^data:(image|video)\//i.test(value))return '';
 if(Array.isArray(value))return value.map(item=>withoutInlineMedia(item));
 if(value && typeof value==='object')return Object.fromEntries(Object.entries(value).map(([key,item])=>[key,withoutInlineMedia(item,key)]));
 return value;
}
const pick=(object,keys)=>Object.fromEntries(keys.filter(key=>object?.[key]!==undefined).map(key=>[key,object[key]]));
export function compactBoothJournal(record){
 if(!record || typeof record!=='object')return record;
 const context=record.context;
 return {...record,
  ...(context?{context:{...pick(context,['guest']),
   venue:withoutInlineMedia(pick(context.venue,['id','name','logoUrl','timezone'])),
   season:withoutInlineMedia({...pick(context.season,['id','status','gameFormat','matchSeconds','currentMatchNo','scheduleSettings','clubIds']),recoverySummaryOnly:true}),
   teams:withoutInlineMedia(context.teams||[])
  }}:{}),
  state:withoutInlineMedia(record.state),
  // Never alter an upload's sequence or payload, a pending finish, or audit evidence.
  pending:record.pending,
  finishSummary:record.finishSummary
 };
}
export function boothStorageQuota(error){
 return error?.name==='QuotaExceededError'||error?.code===22||error?.code===1014||/quota/i.test(error?.message||'');
}
export function reclaimBoothStorage(storage,prefix,protectedKey){
 const keys=[];
 for(let i=0;i<storage.length;i++){const key=storage.key(i);if(key?.startsWith(prefix)&&key!==protectedKey)keys.push(key);}
 for(const key of keys){
  try{
   const raw=storage.getItem(key),record=JSON.parse(raw);
   if(!record?.state)continue;
   const compact=JSON.stringify(compactBoothJournal(record));
   if(compact.length<raw.length)storage.setItem(key,compact);
   // Only server-acknowledged, retired journals can be removed. Review copies stay.
   if(!key.includes(':review:') && !record.conflict && !record.finishSummary &&
    Array.isArray(record.pending)&&record.pending.length===0 &&
    ['completed','cancelled','handed_over'].includes(record.state.status))storage.removeItem(key);
  }catch{ /* Leave unreadable records and failed writes untouched. */ }
 }
}
