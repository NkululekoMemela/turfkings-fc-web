export async function mapConcurrent(items,limit,work){
 const output=new Array(items.length);let cursor=0;
 async function worker(){while(cursor<items.length){const index=cursor++;output[index]=await work(items[index],index);}}
 await Promise.all(Array.from({length:Math.min(Math.max(1,limit),items.length)},worker));return output;
}
export function adjacentClip(entries,anchor,direction){
 const index=entries.findIndex(entry=>entry.anchor===anchor);
 return index<0?null:entries[index+direction]||null;
}
export function allowsVideoWarmup(connection){
 return !connection?.saveData&&!['slow-2g','2g'].includes(connection?.effectiveType);
}
