export function merchantDraftError(draft={}){
 if(draft.mode!=='connect')return '';
 if(!String(draft.representativeName||'').trim()||String(draft.representativeName).trim().length>120)return 'Enter the Payfast account holder’s full name.';
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(draft.payfastEmail||'').trim()))return 'Enter the email address used for Payfast.';
 if(!/^\d{8}$/.test(String(draft.merchantId||'').trim())||['00000000','10000100'].includes(String(draft.merchantId).trim()))return 'Enter your eight-digit live Payfast Merchant ID.';
 if(draft.authorityConfirmed!==true)return 'Confirm your authority to receive payments for this Club.';
 return '';
}
export function merchantSubmission(draft){return {representativeName:String(draft.representativeName||'').trim(),payfastEmail:String(draft.payfastEmail||'').trim(),merchantId:String(draft.merchantId||'').trim(),authorityConfirmed:draft.authorityConfirmed===true};}
