import {resolveCrestSource,rememberCrestSource} from './crestAssetCache.mjs';
const images=new Map();
export function crestReady(src){return images.get(src)?.ready===true;}
export function crestSource(src){return images.get(src)?.source||'';}
export function warmCrest(src){
 if(!src||typeof Image==='undefined')return Promise.resolve(false);
 if(images.has(src))return images.get(src).promise;
 const record={ready:false,source:''};
 record.promise=resolveCrestSource(src).then(source=>new Promise(resolve=>{
  const image=new Image();image.decoding='async';
  image.onload=async()=>{try{await image.decode?.();}catch{}record.ready=image.naturalWidth>0;record.source=source;resolve(record.ready);if(record.ready && source===src)void rememberCrestSource(src);};
  image.onerror=()=>{images.delete(src);resolve(false);};image.src=source;
 }));
 images.set(src,record);if(images.size>160)images.delete(images.keys().next().value);
 return record.promise;
}
