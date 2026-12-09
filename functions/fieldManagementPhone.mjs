export function normaliseManagementPhone(value){
 let phone=String(value||"").trim().replace(/[\s().-]/g,"");
 if(/^0\d{9}$/.test(phone))phone="+27"+phone.slice(1);
 if(/^27\d{9}$/.test(phone))phone="+"+phone;
 return /^\+[1-9]\d{7,14}$/.test(phone)?phone:"";
}
