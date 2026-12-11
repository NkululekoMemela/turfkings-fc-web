import {highlightDiscussionRequest} from './highlightDiscussionGateway.js';
// A slow or unavailable service must never hold up normal entry or redirect later.
export async function recentHighlightNight(kind,ownerId){
 try{return await Promise.race([highlightDiscussionRequest({action:'recent',kind,ownerId}).then(r=>r.night),new Promise(resolve=>setTimeout(()=>resolve(null),1200))]);}catch{return null;}
}
