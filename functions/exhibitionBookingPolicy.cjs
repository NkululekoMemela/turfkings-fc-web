const CAPACITY=Object.freeze({'5v5':6,'6v6':7,'7v7':8,'11v11':15});
const PLATFORM_FEE_CENTS=990;
function capacity(format){if(!CAPACITY[format])throw Error('Choose a supported exhibition format.');return CAPACITY[format];}
function share(total,seat,format){const n=capacity(format);if(!Number.isSafeInteger(total)||total<0||!Number.isInteger(seat)||seat<0)throw Error('Invalid exhibition price.');return Math.floor(total/n)+(seat%n<total%n?1:0);}
function quote(match,seat,saved){
 if(saved?.cashPaidAtMs)return {priceCents:saved.priceCents,clubShareCents:saved.clubShareCents??saved.priceCents,platformFeeCents:saved.platformFeeCents??0};
 const clubShareCents=share(match.clubTotalCents,seat,match.format);
 return {clubShareCents,platformFeeCents:PLATFORM_FEE_CENTS,priceCents:clubShareCents+PLATFORM_FEE_CENTS};
}
function nextSeat(bookings,format){const n=capacity(format),used=new Set(Object.values(bookings).map((entry,index)=>entry.seat??index));for(let seat=0;seat<n;seat++)if(!used.has(seat))return seat;return 0;}
module.exports={capacity,share,quote,nextSeat,PLATFORM_FEE_CENTS};
