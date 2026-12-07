// Only public organisation artwork belongs here. Never cache member photos or documents.
const DB='fanm-public-crests-v1', STORE='images', MAX=96;
let opening;
function database(){
 if(typeof indexedDB==='undefined')return Promise.resolve(null);
 if(!opening)opening=new Promise(resolve=>{
  const request=indexedDB.open(DB,1);
  request.onupgradeneeded=()=>request.result.createObjectStore(STORE,{keyPath:'url'});
  request.onsuccess=()=>{const db=request.result;db.onversionchange=()=>{db.close();opening=null;};resolve(db);};
  request.onerror=()=>{opening=null;resolve(null);};
  request.onblocked=()=>{opening=null;resolve(null);};
 });
 return opening;
}
export const crestDisk={
 async get(url){try{const db=await database();if(!db)return null;return await new Promise(resolve=>{const request=db.transaction(STORE).objectStore(STORE).get(url);request.onsuccess=()=>resolve(request.result&&Date.now()-request.result.at<30*86400000?request.result.blob:null);request.onerror=()=>resolve(null);});}catch{return null;}},
 async put(url,blob){try{const db=await database();if(!db)return;await new Promise(resolve=>{
  const tx=db.transaction(STORE,'readwrite'),store=tx.objectStore(STORE);
  store.put({url,blob,at:Date.now()});
  const request=store.getAll();request.onsuccess=()=>{const rows=request.result.sort((a,b)=>a.at-b.at);for(const row of rows.slice(0,Math.max(0,rows.length-MAX)))store.delete(row.url);};
  tx.oncomplete=resolve;tx.onerror=resolve;tx.onabort=resolve;
 });}catch{}}
};
export async function compactCrest(blob){
 // SVG is already scalable artwork. Keep its lettering and sharp edges intact.
 if(blob.type==='image/svg+xml')return blob;
 if(!/^image\/(png|jpeg|webp)$/.test(blob.type)||typeof createImageBitmap==='undefined')return blob;
 const image=await createImageBitmap(blob);
 try{
  const scale=Math.min(1,384/Math.max(image.width,image.height));
  const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(image.width*scale));canvas.height=Math.max(1,Math.round(image.height*scale));
  const context=canvas.getContext('2d');if(!context)return blob;
  context.drawImage(image,0,0,canvas.width,canvas.height);
  const prepared=await new Promise(resolve=>canvas.toBlob(resolve,'image/webp',.92));
  return prepared&&prepared.size<blob.size?prepared:blob;
 }finally{image.close?.();}
}
export function createCrestResolver({disk=crestDisk,request=(url,options)=>fetch(url,options),compact=compactCrest,objectURL=blob=>URL.createObjectURL(blob)}={}){
 const records=new Map();
 return function resolveCrestSource(url){
  if(!/^https?:\/\//i.test(url||''))return Promise.resolve(url||'');
  if(records.has(url))return records.get(url);
  const pending=(async()=>{
   try{
    const cached=await disk.get(url);
    if(cached)return objectURL(cached);
    const controller=new AbortController();const timeout=setTimeout(()=>controller.abort(),8000);
    let response,blob;
    try{response=await request(url,{credentials:'omit',signal:controller.signal});if(!response.ok)throw Error('Image unavailable');blob=await response.blob();}finally{clearTimeout(timeout);}
    if(!blob.type.startsWith('image/'))throw Error('Invalid image');
    let prepared=blob;
    try{prepared=await compact(blob);}catch{}
    if(prepared.size<=256*1024)await disk.put(url,prepared);
    return objectURL(prepared);
   }catch{records.delete(url);return url;}
  })();
  records.set(url,pending);
  // Bound retained promises. Object URLs remain valid until this app session ends.
  if(records.size>160)records.delete(records.keys().next().value);
  return pending;
 };
}
export const resolveCrestSource=createCrestResolver();
