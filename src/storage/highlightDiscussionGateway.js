import {auth,getActiveFirebaseFunctionsBaseUrl} from '../firebaseConfig.js';
export async function highlightDiscussionRequest(body){
 const user=auth.currentUser;if(!user?.uid||!user.emailVerified)throw Error('Sign in to join the banter.');
 const response=await fetch(`${getActiveFirebaseFunctionsBaseUrl({allowExplicit:false}).replace(/\/$/,'')}/highlightDiscussion`,{method:'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${await user.getIdToken()}`},body:JSON.stringify(body),signal:AbortSignal.timeout(20000)});
 let result;try{result=await response.json();}catch{throw Error('Video comments are unavailable. Please try again.');}
 if(auth.currentUser?.uid!==user.uid)throw Error('Your account changed. Reopen this discussion.');
 if(!response.ok)throw Error(result.error||'Could not open video comments.');return result;
}
