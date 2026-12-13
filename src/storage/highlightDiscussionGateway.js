import {auth,activeFirebaseProjectId,getActiveFirebaseFunctionsBaseUrl} from '../firebaseConfig.js';
export async function highlightDiscussionRequest(body,{timeoutMs=20000}={}){
 const user=auth.currentUser;if(!user?.uid||!user.emailVerified)throw Error('Sign in to comment.');
 let response;
 try{response=await fetch(`${getActiveFirebaseFunctionsBaseUrl({allowExplicit:false}).replace(/\/$/,'')}/highlightDiscussion`,{method:'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${await user.getIdToken()}`},body:JSON.stringify(body),signal:AbortSignal.timeout(timeoutMs)});}
 catch(error){console.warn("[Video comments] Connection failed",{project:activeFirebaseProjectId,code:error.name});throw Error("Comments could not connect. Check your connection and try again.");}
 let result;try{result=await response.json();}catch{throw Error(`Comments are unavailable (${response.status}). Please try again shortly.`);}
 if(auth.currentUser?.uid!==user.uid)throw Error('Your account changed. Reopen these comments.');
 if(!response.ok)throw Error(result.error||'Could not open comments.');return result;
}
