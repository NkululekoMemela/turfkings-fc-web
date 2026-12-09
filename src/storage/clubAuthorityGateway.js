import {auth,getActiveFirebaseFunctionsBaseUrl} from '../firebaseConfig.js';
export async function clubAuthorityRequest(body){
 const user=auth.currentUser;if(!user?.uid||!user.emailVerified)throw Error('Sign in with your verified account.');
 const response=await fetch(`${getActiveFirebaseFunctionsBaseUrl().replace(/\/$/,'')}/clubAuthority`,{method:'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${await user.getIdToken()}`},body:JSON.stringify(body),signal:AbortSignal.timeout(25000)});
 const result=await response.json();if(auth.currentUser?.uid!==user.uid)throw Error('Your signed-in account changed. Reopen verification.');
 if(!response.ok)throw Error(result.error||'Verification could not be completed.');return result;
}
