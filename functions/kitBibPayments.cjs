const {createHash}=require("node:crypto");
const bulk=require("./kitBulk.cjs");
const hash=v=>createHash("sha256").update(v).digest("hex");
async function checkout(){throw Error("Individual bib payments are closed. Your captain pays for the Club bulk order.");}
async function settle(db,event){
 const data=event.payload||{},meta=data.metadata||{};
 if(!["payment.succeeded","payment.failed"].includes(event.type)||meta.purpose!=="club_bib")return;
 if(meta.clubId!=="turf-kings"||!/^[a-f0-9]{64}$/.test(meta.bibPaymentId||""))throw Error("Invalid bib payment reference.");
 await db.runTransaction(async tx=>{
  const payRef=db.doc(`${bulk.root(meta.clubId)}/payments/${meta.bibPaymentId}`),payment=(await tx.get(payRef)).data();
  if(!payment||payment.status==="paid")return;
  const checkoutId=meta.checkoutId||data.checkoutId;
  if(data.amount!==payment.amount||data.currency!=="ZAR"||data.mode!==payment.mode||!checkoutId||payment.checkoutId&&checkoutId!==payment.checkoutId)throw Error("Bib payment amount or checkout does not match.");
  const reqRef=db.doc(`${bulk.root(meta.clubId)}/requests/${payment.requestId}`),row=(await tx.get(reqRef)).data();
  if(!row||row.paymentId!==meta.bibPaymentId)throw Error("Bib request changed.");
  const paid=event.type==="payment.succeeded";
  tx.set(payRef,{...payment,checkoutId,status:paid?"paid":"failed",settledAtMs:Date.now()});tx.set(reqRef,{...row,paymentId:paid?row.paymentId:"",paymentStatus:paid?"paid":"unpaid",revision:row.revision+1,updatedAtMs:Date.now()});
 });
}
module.exports={checkout,settle};
