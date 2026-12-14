import {auth,getActiveFirebaseFunctionsBaseUrl} from '../firebaseConfig.js';
export async function loadClubEntry(clubId){
 const user=auth.currentUser;if(!user?.emailVerified)throw Error('Sign in again to open this Club.');
 if(!/^[A-Za-z0-9_-]{1,150}$/.test(clubId||''))throw Error('Invalid Club destination.');
 const response=await fetch(`${getActiveFirebaseFunctionsBaseUrl({allowExplicit:false})}/notificationDevice`,{method:'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${await user.getIdToken()}`},body:JSON.stringify({action:'clubEntry',clubId}),signal:AbortSignal.timeout(15000)});
 const result=await response.json();
 if(auth.currentUser?.uid!==user.uid)throw Error('Your account changed. Reopen the invitation.');
 if(!response.ok||result.error)throw Error(result.error||'Could not open this Club.');
 if(result.club?.id!==clubId||result.identity?.clubId!==clubId||result.identity?.uid!==user.uid)throw Error('The Club destination could not be verified.');
 return result;
}
