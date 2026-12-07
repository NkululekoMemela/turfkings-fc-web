import test from 'node:test';import assert from 'node:assert/strict';
import {prepareCarouselLogo} from '../src/core/prepareLogoImage.js';
test('detailed artwork gets a smaller real thumbnail instead of an empty oversized fallback',async()=>{
 const original={Image:globalThis.Image,document:globalThis.document};const sizes=[];
 globalThis.Image=class{width=2048;height=1024;async decode(){}};
 globalThis.document={createElement:()=>{const canvas={getContext:()=>({drawImage:()=>sizes.push(canvas.width)}),toDataURL:()=> 'data:image/webp;base64,'+'A'.repeat(canvas.width>216?25000:10000)};return canvas;}};
 try{const result=await prepareCarouselLogo('data:image/png;base64,AAAA');assert.match(result,/^data:image\/webp/);assert.ok(result.length<=24000);assert.deepEqual(sizes,[324,270,216]);}finally{Object.assign(globalThis,original);}
});
