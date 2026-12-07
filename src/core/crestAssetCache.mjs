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
 if(!/^image\/(png|jpeg|webp)$/.test(blob.type)||typeof document==='undefined')return blob;
 let preview='';
 const image=typeof createImageBitmap==='function'?await createImageBitmap(blob):await (async()=>{
  preview=URL.createObjectURL(blob);const value=new Image();value.src=preview;
  try{await value.decode();return value;}catch(error){URL.revokeObjectURL(preview);throw error;}
 })();
 try{
  const scale=Math.min(1,384/Math.max(image.width,image.height));
  const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(image.width*scale));canvas.height=Math.max(1,Math.round(image.height*scale));
  const context=canvas.getContext('2d');if(!context)return blob;
  context.drawImage(image,0,0,canvas.width,canvas.height);
  const prepared=await new Promise(resolve=>canvas.toBlob(resolve,'image/webp',.92));
  return prepared&&prepared.size<blob.size?prepared:blob;
 }finally{image.close?.();if(preview)URL.revokeObjectURL(preview);}
}
export function createCrestResolver({disk=crestDisk,request=(url,options)=>fetch(url,options),compact=compactCrest,objectURL=blob=>URL.createObjectURL(blob)}={}){
 const records=new Map(),saving=new Map(),cached=new Set();
 const remote=url=>/^https?:\/\//i.test(url||'');
 const remember=async url=>{
  if(!remote(url)||cached.has(url))return false;
  if(saving.has(url))return saving.get(url);
  const pending=(async()=>{
   const controller=new AbortController();const timeout=setTimeout(()=>controller.abort(),8000);
   try{
    const response=await request(url,{credentials:'omit',signal:controller.signal});
    if(!response.ok)return false;
    const blob=await response.blob();if(!blob.type.startsWith('image/'))return false;
    let prepared=blob;try{prepared=await compact(blob);}catch{}
    if(prepared.size>256*1024)return false;
    await disk.put(url,prepared);cached.add(url);return true;
   }catch{return false;}finally{clearTimeout(timeout);saving.delete(url);}
  })();
  saving.set(url,pending);return pending;
 };
 const resolve=url=>{
  if(!remote(url))return Promise.resolve(url||'');
  if(records.has(url))return records.get(url);
  const pending=(async()=>{
   let timer;
   try{
    // Cache access must never leave a real logo waiting on a blocked database.
    const blob=await Promise.race([
     Promise.resolve().then(()=>disk.get(url)),
     new Promise(resolve=>{timer=setTimeout(()=>resolve(null),80);}),
    ]);
    if(blob){cached.add(url);return objectURL(blob);}
   }catch{}finally{clearTimeout(timer);}
   // Let the browser display/download now. Optimisation follows a successful load.
   return url;
  })();
  records.set(url,pending);if(records.size>160)records.delete(records.keys().next().value);
  return pending;
 };
 resolve.remember=remember;
 return resolve;
}
export const resolveCrestSource=createCrestResolver();
export const rememberCrestSource=url=>resolveCrestSource.remember(url);
