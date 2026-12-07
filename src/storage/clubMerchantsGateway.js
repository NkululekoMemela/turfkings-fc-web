import {auth,getActiveFirebaseFunctionsBaseUrl} from '../firebaseConfig.js';
async function merchantRequest(body){
 const user=auth.currentUser;if(!user?.uid||!user.emailVerified)throw Error('Sign in with your verified account to connect Payfast.');
 const response=await fetch(`${getActiveFirebaseFunctionsBaseUrl().replace(/\/$/,'')}/clubMerchants`,{method:'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${await user.getIdToken()}`},body:JSON.stringify(body),signal:AbortSignal.timeout(25000)});
 const result=await response.json();if(auth.currentUser?.uid!==user.uid)throw Error('Your signed-in account changed. Reopen Club setup.');
 if(!response.ok)throw Error(result.error||'Payment setup could not be saved. Please try again.');return result.connection;
}

export const getClubMerchant=clubId=>merchantRequest({action:'view',clubId});
export const submitClubMerchant=(clubId,draft,expectedRevision=0)=>merchantRequest({action:'submit',clubId,draft,expectedRevision});
