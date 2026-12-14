import {embedTeamsheetLogo} from './fieldTeamsheetExport.mjs';

// A direct canvas renderer avoids blank SVG foreignObject exports on Android WebViews.
export async function capturePlayerCard(node,{render,embed=embedTeamsheetLogo}={}){
 if(!node)throw Error('Player card is not ready yet.');
 const rect=node.getBoundingClientRect(),width=Math.ceil(rect.width),height=Math.ceil(rect.height);
 if(width<180||height<200||height/width>5||height>2400)throw Error('Open the full player card, then try saving again.');
 const clone=node.cloneNode(true);clone.dataset.exporting='true';
 Object.assign(clone.style,{position:'fixed',left:'0',top:'0',width:width+'px',height:height+'px',minHeight:'0',maxWidth:'none',maxHeight:'none',margin:'0',opacity:'1',transform:'none',pointerEvents:'none',zIndex:'-2147483647'});
 node.parentElement.appendChild(clone);
 try{
  await Promise.all([...clone.querySelectorAll('img')].map(async image=>{
   const source=image.currentSrc||image.src;if(!source)return;
   try{image.src=await embed(source);}catch{image.src=source;}
   image.removeAttribute('srcset');image.removeAttribute('sizes');
   if(!image.complete)await new Promise(resolve=>{image.onload=resolve;image.onerror=resolve;setTimeout(resolve,1800);});
  }));
  const scale=Math.min(2,Math.sqrt(4000000/(width*height)));
  const renderer=render||(await import('html2canvas')).default;
  const canvas=await renderer(clone,{width,height,scale,backgroundColor:'#0b1220',useCORS:true,allowTaint:false,logging:false,imageTimeout:4000,scrollX:0,scrollY:0});
  if(canvas.width<180||canvas.height<200||canvas.height/canvas.width>5)throw Error('The card image could not be rendered. Please retry.');
  const context=canvas.getContext('2d'),colours=new Set();
  for(let y=1;y<16;y++)for(let x=1;x<12;x++){
   const pixel=context.getImageData(Math.floor(canvas.width*x/12),Math.floor(canvas.height*y/16),1,1).data;
   if(pixel[3]>0)colours.add([pixel[0]>>3,pixel[1]>>3,pixel[2]>>3].join(','));
  }
  if(colours.size<4)throw Error('The card image was blank. Please reopen the card and retry.');
  const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
  if(!blob?.size)throw Error('Could not prepare the card image.');
  return blob;
 }finally{clone.remove();}
}
