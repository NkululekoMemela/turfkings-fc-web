import {auth,activeFirebaseProjectId,getActiveFirebaseFunctionsBaseUrl} from '../firebaseConfig.js';
export async function deleteHighlightRequest(body){
 const user=auth.currentUser;
 if(!user?.uid||!user.emailVerified)throw Error('Sign in with your verified administrator account.');
 const base=getActiveFirebaseFunctionsBaseUrl({allowExplicit:false}).replace(/\/$/,'');
 for(let attempt=0;attempt<2;attempt++){
  let response;
  try{response=await fetch(`${base}/permanentlyDeleteHighlight`,{method:'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${await user.getIdToken(attempt>0)}`},body:JSON.stringify(body),signal:AbortSignal.timeout(150000)});}
  catch{throw Error(`The video deletion service could not be reached (${activeFirebaseProjectId}). Check the connection and service deployment. Deletion was not confirmed; retry to check what remains.`);}
  if(response.status===401&&attempt===0)continue;
  let result;try{result=await response.json();}catch{throw Error(`The video deletion service returned an unreadable response (HTTP ${response.status}). Check its deployment in ${activeFirebaseProjectId}.`);}
  if(!response.ok||result.error){const error=Error(result.error||`Video deletion failed (HTTP ${response.status}).`);error.deleted=Number(result.deleted||0);throw error;}
  return result;
 }
 throw Error('Your sign-in session expired. Sign in again before deleting videos.');
}
