import {embedTeamsheetLogo} from './fieldTeamsheetExport.mjs';

// Export a separate, bounded snapshot. Keep the visible card and its animation untouched.
export async function capturePlayerCard(node, {render, embed=embedTeamsheetLogo}={}) {
 if(!node)throw Error('Player card is not ready yet.');
 const width=Math.ceil(node.getBoundingClientRect().width);
 if(!width)throw Error('Open the player card before saving it.');
 const clone=node.cloneNode(true);
 clone.dataset.exporting='true';
 Object.assign(clone.style,{position:'fixed',left:'-100000px',top:'0',width:width+'px',maxWidth:'none',margin:'0',opacity:'1',pointerEvents:'none'});
 node.parentElement.appendChild(clone);
 try {
  await Promise.all([...clone.querySelectorAll('img')].map(async image=>{
   const source=image.currentSrc||image.src;
   if(!source)return;
   // Native HTTP can read public artwork that a WebView displays but cannot fetch via CORS.
   try{image.src=await embed(source);}catch{image.src=source;}
   image.removeAttribute('srcset');image.removeAttribute('sizes');
  }));
  const height=Math.max(1,node.getBoundingClientRect().height,clone.scrollHeight);
  await Promise.all([...clone.querySelectorAll('img')].map(img=>img.complete?Promise.resolve():new Promise(resolve=>{img.onload=resolve;img.onerror=resolve;setTimeout(resolve,1800);})));
  // html-to-image clones inline styles. Reset offscreen placement on its rendered copy.

  const pixelRatio=Math.min(2,Math.sqrt(4000000/(width*height)));
  const toBlob=render||(await import('html-to-image')).toBlob;
  const blob=await toBlob(clone,{width,height,style:{position:'relative',left:'0',top:'0',transform:'none',margin:'0',opacity:'1',visibility:'visible',width:width+'px',height:height+'px'},pixelRatio,backgroundColor:'#0b1220',skipFonts:true,cacheBust:false,
   imagePlaceholder:'data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80"><rect width="80" height="80" fill="#183643"/><circle cx="40" cy="28" r="14" fill="#abc2c9"/><path d="M12 78a28 28 0 0 1 56 0" fill="#abc2c9"/></svg>')});
  if(!blob?.size)throw Error('Could not prepare the card image.');
  return blob;
 }finally{clone.remove();}
}
