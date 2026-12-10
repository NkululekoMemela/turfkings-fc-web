const {createHash}=require("node:crypto");
const ADMIN_EMAIL="nkululekolerato@gmail.com";
const fail=(message,status=400)=>{throw Object.assign(Error(message),{status});};
const id=value=>{if(typeof value!=="string"||! /^[A-Za-z0-9_-]{1,260}$/.test(value))fail("Choose a valid Club or Field.");return value;};
const text=(value,max=200)=>String(value||"").trim().slice(0,max);
const key=(uid,clubId)=>`${uid}__${clubId}`;
const admin=user=>user?.email_verified===true&&(user.fanmPlatformAdmin===true||user.email===ADMIN_EMAIL);
const alive=row=>row&&!row.deleted&&row.status!=="deleted";
const manager=(venue,staff,uid)=>venue.ownerUid===uid||(staff?.status==="active"&&staff.role==="field_manager");
function dates(first,last,now){
 const parse=value=>{const stamp=typeof value==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(value)?Date.parse(value):NaN;return Number.isFinite(stamp)&&new Date(stamp).toISOString().slice(0,10)===value?stamp:NaN;};
 const a=parse(first),b=parse(last),today=Date.parse(new Date(now+7200000).toISOString().slice(0,10));
 if(!Number.isFinite(a)||!Number.isFinite(b)||a>=b||b>today||b-a<7*86400000)fail("Give two actual playing dates at least seven days apart, both in the past or today. Brand-new clubs are not eligible yet.");
}
async function resolveApplicantPhoto(path,uid){
 if(typeof path!=="string"||!path.startsWith(`clubAuthorityPhotos/${uid}/`)||!/^clubAuthorityPhotos\/[A-Za-z0-9_-]+\/[A-Za-z0-9_-]+\.(jpg|png|webp)$/.test(path))fail("Upload a clear profile photo before requesting confirmation.");
 const {getStorage,getDownloadURL}=require("firebase-admin/storage");
 const file=getStorage().bucket().file(path);
 let metadata;try{[metadata]=await file.getMetadata();}catch{fail("Your profile photo could not be found. Please upload it again.");}
 if(!["image/jpeg","image/png","image/webp"].includes(metadata.contentType)||Number(metadata.size)>5*1024*1024||metadata.metadata?.ownerUid!==uid)fail("Upload a valid profile photo of yourself, up to 5 MB.");
 return getDownloadURL(file);
}
async function operate({db,user,body,now=Date.now(),resolvePhoto=resolveApplicantPhoto}){
 if(!user?.uid||user.email_verified!==true||user.cameraSession===true)fail("Sign in with your verified account.",401);
 const action=body.action;
 const canDevTest=db.projectId==="five-asides-near-me-staging"&&admin(user);
 const requestRef=clubId=>db.doc(`clubAuthorityRequests/${key(user.uid,clubId)}`);
 const read=async ref=>(await ref.get()).data();
 if(action==="fields"){
  const [registered,approved]=await Promise.all([db.collection("leagueVenues").limit(100).get(),db.collection("clubAuthorityVerifiers").where("status","==","approved").limit(100).get()]);
  const trusts=new Map(approved.docs.map(item=>[item.id,item.data()])),fields=[];
  for(const item of registered.docs){const venue=item.data(),trust=trusts.get(item.id);if(!alive(venue)||!venue.ownerUid)continue;
   const self=venue.ownerUid===user.uid,available=!self&&trust?.ownerUid===venue.ownerUid&&trust?.managementPhone===venue.managementPhone;
   const location=venue.location||venue.locationDetails||{};
   const latitude=location.latitude??venue.latitude??venue.geo?.lat,longitude=location.longitude??venue.longitude??venue.geo?.lng;
   fields.push({id:item.id,name:venue.name||venue.venueName||item.id,logoUrl:venue.branding?.logoUrl||venue.logoUrl||"",address:location.address||venue.address||"",city:location.city||venue.city||"",suburb:location.suburb||venue.suburb||"",latitude:latitude==null?null:Number(latitude),longitude:longitude==null?null:Number(longitude),managerName:venue.managerContact?.name||"",available,self,reason:self?"You cannot verify your own Club":"Field management awaiting FANM approval"});
  }
  fields.sort((a,b)=>a.name.localeCompare(b.name));
  return {fields};
 }
 if(action==="status"){
  const clubId=id(body.clubId),request=await read(requestRef(clubId));
  const grantRef=db.doc(`clubAuthorityGrants/${key(user.uid,clubId)}`);
  let grant=await read(grantRef);
  if(!grant&&request?.status==="pending"&&request.ownerUid===user.uid&&request.clubName===text(body.clubName,100)&&request.representativePhotoUrl){
   grant=await db.runTransaction(async tx=>{
    const current=(await tx.get(requestRef(clubId))).data(),existing=(await tx.get(grantRef)).data();if(existing)return existing;
    if(current?.status!=="pending"||current.ownerUid!==user.uid||current.clubName!==text(body.clubName,100)||!current.representativePhotoUrl)return null;
    const setup={status:"pending",setupAllowed:true,ownerUid:user.uid,clubId,clubName:current.clubName,method:current.method,venueId:current.venueId||"",requestId:key(user.uid,clubId),revision:current.revision};tx.set(grantRef,setup);return setup;
   });
  }
  let approved=grant?.status==="approved"&&grant.ownerUid===user.uid&&grant.clubName===text(body.clubName,100);
  if(approved&&grant.method==="field"){
   const trust=await read(db.doc(`clubAuthorityVerifiers/${grant.venueId}`)),venue=await read(db.doc(`leagueVenues/${grant.venueId}`));
   approved=trust?.status==="approved"&&alive(venue)&&venue.ownerUid===trust.ownerUid&&venue.managementPhone===trust.managementPhone&&trust.ownerUid!==user.uid;
  }
  return {approved,setupAllowed:approved||Boolean(grant?.setupAllowed&&grant.ownerUid===user.uid&&grant.clubName===text(body.clubName,100)),canDevTest,devTest:grant?.devTest===true,request:request?{representativePhotoUrl:request.representativePhotoUrl||"",representativePhotoPath:request.representativePhotoPath||"",status:request.status,method:request.method,venueName:request.venueName,clubName:request.clubName,decisionNote:request.decisionNote||"",expiresAtMs:request.expiresAtMs,callbackRequestedAtMs:request.callbackRequestedAtMs||null,bookingName:request.bookingName||"",usualSlot:request.usualSlot||"",bookingReference:request.bookingReference||"",contactPhone:request.contactPhone||"",alternativeRequestedAtMs:request.alternativeRequestedAtMs||null,firstPlayed:request.firstPlayed,lastPlayed:request.lastPlayed,notes:request.notes}:null};
 }
 if(action==="devTest"){
  if(!canDevTest)fail("DEV test approval is available only to the verified FANM operator on the staging database.",403);
  const clubId=id(body.clubId),clubName=text(body.clubName,100),representativeName=text(body.representativeName,100);
  if(clubName.length<2||representativeName.length<3)fail("Enter your Club and organiser names first.");
  const representativePhotoUrl=await resolvePhoto(body.representativePhotoPath,user.uid);
  return db.runTransaction(async tx=>{
   const club=(await tx.get(db.doc(`clubs/${clubId}`))).data();
   if(club&&club.ownerUid!==user.uid)fail("You can test only your own Club application.",403);
   const ref=requestRef(clubId),prior=(await tx.get(ref)).data();
   if(prior?.status==="pending")fail("Cancel the pending real verification request before using DEV test mode.");
   const row={clubId,clubName,representativeName,representativePhotoUrl,ownerUid:user.uid,ownerEmail:user.email,status:"approved",method:"community",devTest:true,decisionNote:"DEV operator test. Not a real independent verification.",createdAtMs:now,expiresAtMs:now+14*86400000,revision:(prior?.revision||0)+1};
   tx.set(ref,row);tx.set(db.doc(`clubAuthorityGrants/${key(user.uid,clubId)}`),{status:"approved",ownerUid:user.uid,clubId,clubName,method:"community",devTest:true,approvedAtMs:now,reviewerUid:user.uid,requestId:ref.id,revision:row.revision});
   tx.create(db.collection("clubAuthorityAudit").doc(),{action:"dev_test_approved",actorUid:user.uid,requestId:ref.id,atMs:now});return {approved:true};
  });
 }
 if(action==="request"){
  const clubId=id(body.clubId),clubName=text(body.clubName,100),representativeName=text(body.representativeName,100);
  if(clubName.length<2||representativeName.length<3||body.declaration!==true)fail("Enter the Club and representative names and confirm your authority.");
  const representativePhotoUrl=await resolvePhoto(body.representativePhotoPath,user.uid);
  if(body.firstPlayed||body.lastPlayed)dates(body.firstPlayed,body.lastPlayed,now);
  const method=body.method==="field"?"field":body.method==="community"?"community":fail("Choose a verification route.");
  const venueId=method==="field"?id(body.venueId):"";
  const contact=method==="community"?{name:text(body.contactName,100),organisation:text(body.organisation,150),role:text(body.contactRole,100),contact:text(body.contact,180)}:null;

  const bookingName=text(body.bookingName,100),usualSlot=text(body.usualSlot,120),bookingReference=text(body.bookingReference,80),contactPhone=text(body.contactPhone,30);

  const notes=text(body.notes,600);
  const details={clubId,clubName,representativeName,representativePhotoUrl,representativePhotoPath:body.representativePhotoPath,method,venueId,contact,bookingName,usualSlot,bookingReference,contactPhone,firstPlayed:body.firstPlayed||"",lastPlayed:body.lastPlayed||"",notes};
  const requestHash=createHash("sha256").update(JSON.stringify(details)).digest("hex");
  return db.runTransaction(async tx=>{
   const ref=requestRef(clubId),club=(await tx.get(db.doc(`clubs/${clubId}`))).data(),prior=(await tx.get(ref)).data();
   if(club&&(!alive(club)||club.ownerUid!==user.uid||club.name!==clubName))fail("This Club name or profile belongs to a different application.",403);
   if(prior?.requestHash===requestHash&&prior.expiresAtMs>now&&["pending","approved"].includes(prior.status))return {submitted:true};
   if(prior?.status==="pending"&&prior.expiresAtMs>now)fail("An application is already awaiting a decision. Cancel it before changing the details.",409);
   if(prior?.status==="needs_info"&&prior.requestHash===requestHash)fail("Update the requested booking details before sending again.");
   if(prior&&prior.status!=="needs_info"&&now-prior.createdAtMs<86400000)fail("Wait 24 hours before submitting another application for this Club.",429);
   const limitRef=db.doc(`clubAuthorityLimits/${user.uid}_${new Date(now+7200000).toISOString().slice(0,10)}`),limit=(await tx.get(limitRef)).data();
   if((limit?.count||0)>=3)fail("You have reached today’s verification request limit.",429);
   let venueName="Community ground",needsPlatformReview=method==="community";
   if(method==="field"){
    const venue=(await tx.get(db.doc(`leagueVenues/${venueId}`))).data(),trust=(await tx.get(db.doc(`clubAuthorityVerifiers/${venueId}`))).data();
    if(!alive(venue)||!venue.ownerUid)fail("Choose a registered Field.",403);
    needsPlatformReview=venue.ownerUid===user.uid||trust?.status!=="approved"||trust.ownerUid!==venue.ownerUid||trust.managementPhone!==venue.managementPhone;
    venueName=text(venue.name||venue.venueName||venueId,100);
   }
   const row={...details,ownerUid:user.uid,ownerEmail:user.email,venueName,needsPlatformReview,requestHash,status:"pending",createdAtMs:now,expiresAtMs:now+14*86400000,revision:(prior?.revision||0)+1};
   tx.set(db.doc(`clubAuthorityGrants/${key(user.uid,clubId)}`),{status:"pending",setupAllowed:true,ownerUid:user.uid,clubId,clubName,method,venueId,requestId:ref.id,revision:row.revision});
   tx.set(ref,row);tx.set(limitRef,{count:(limit?.count||0)+1,atMs:now});
   if(prior?.method==="field")tx.delete(db.doc(`clubAuthorityInbox/${prior.venueId}/requests/${ref.id}`));
   tx.delete(db.doc(`clubAuthorityCommunityInbox/${ref.id}`));
   tx.set(method==="field"?db.doc(`clubAuthorityInbox/${venueId}/requests/${ref.id}`):db.doc(`clubAuthorityCommunityInbox/${ref.id}`),row);
   if(needsPlatformReview)tx.set(db.doc(`clubAuthorityCommunityInbox/${ref.id}`),row);
   tx.create(db.collection("clubAuthorityAudit").doc(),{action:"requested",requestId:ref.id,actorUid:user.uid,atMs:now,revision:row.revision});
   return {submitted:true};
  });
 }
 if(action==="alternative"){
  const ref=requestRef(id(body.clubId)),evidence=text(body.evidence,1200);
  if(evidence.length<15)fail("Add a contact, reference or explanation we can independently check.");
  return db.runTransaction(async tx=>{
   const row=(await tx.get(ref)).data();if(!row||row.ownerUid!==user.uid)fail("Send your Club request first.");
   if(row.status==="approved")fail("This identity is already confirmed.");
   const update={status:"pending",revision:row.revision+1,expiresAtMs:now+14*86400000,alternativeEvidence:evidence,alternativeRequestedAtMs:now};
   tx.update(ref,update);tx.set(db.doc(`clubAuthorityCommunityInbox/${ref.id}`),{...row,...update});if(row.method==="field")tx.set(db.doc(`clubAuthorityInbox/${row.venueId}/requests/${ref.id}`),{...row,...update});
   tx.create(db.collection("clubAuthorityAudit").doc(),{action:"alternative_requested",requestId:ref.id,actorUid:user.uid,atMs:now});return {requested:true};
  });
 }
 if(action==="requestCall"){
  const ref=requestRef(id(body.clubId));return db.runTransaction(async tx=>{
   const row=(await tx.get(ref)).data();if(!row||row.method!=="field"||row.status!=="pending"||row.expiresAtMs<=now)fail("There is no current Field request to follow up.");
   if(row.callbackRequestedAtMs)return {requested:true};
   tx.update(ref,{callbackRequestedAtMs:now});tx.set(db.doc(`clubAuthorityCommunityInbox/${ref.id}`),{...row,callbackRequestedAtMs:now});
   tx.create(db.collection("clubAuthorityAudit").doc(),{action:"callback_requested",requestId:ref.id,actorUid:user.uid,atMs:now});return {requested:true};
  });
 }
 if(action==="cancel"){
  const ref=requestRef(id(body.clubId));return db.runTransaction(async tx=>{const row=(await tx.get(ref)).data();if(!row||row.status!=="pending")fail("There is no pending request to cancel.");tx.update(ref,{status:"cancelled",decidedAtMs:now});tx.delete(db.doc(`clubAuthorityGrants/${key(user.uid,row.clubId)}`));tx.delete(row.method==="field"?db.doc(`clubAuthorityInbox/${row.venueId}/requests/${ref.id}`):db.doc(`clubAuthorityCommunityInbox/${ref.id}`));tx.delete(db.doc(`clubAuthorityCommunityInbox/${ref.id}`));tx.create(db.collection("clubAuthorityAudit").doc(),{action:"cancelled",requestId:ref.id,actorUid:user.uid,atMs:now});return {cancelled:true};});
 }
 if(action==="inbox"){
  const venueId=id(body.venueId),venue=await read(db.doc(`leagueVenues/${venueId}`)),staff=await read(db.doc(`leagueVenues/${venueId}/staff/${user.uid}`)),trust=await read(db.doc(`clubAuthorityVerifiers/${venueId}`));
  if(!alive(venue)||!manager(venue,staff,user.uid))fail("Only this Field’s owner or active manager can review requests.",403);
  const trusted=trust?.status==="approved"&&trust.ownerUid===venue.ownerUid&&trust.managementPhone===venue.managementPhone;
  const rows=trusted?await db.collection(`clubAuthorityInbox/${venueId}/requests`).orderBy("createdAtMs").limit(100).get():null;
  return {trusted,requests:rows?rows.docs.map(item=>({id:item.id,...item.data()})).filter(row=>row.expiresAtMs>now):[]};
 }
 if(action==="platform"){
  if(!admin(user))fail("FANM review access is required.",403);
  const [venues,trusts,requests]=await Promise.all([db.collection("leagueVenues").limit(100).get(),db.collection("clubAuthorityVerifiers").get(),db.collection("clubAuthorityCommunityInbox").orderBy("createdAtMs").limit(100).get()]);
  const trusted=new Map(trusts.docs.map(item=>[item.id,item.data()]));
  return {venues:venues.docs.filter(item=>alive(item.data())).map(item=>({id:item.id,name:item.data().name||item.id,managementPhone:item.data().managementPhone||"",trusted:trusted.get(item.id)?.status==="approved"&&trusted.get(item.id)?.ownerUid===item.data().ownerUid&&trusted.get(item.id)?.managementPhone===item.data().managementPhone})),requests:requests.docs.map(item=>({id:item.id,...item.data()})).filter(row=>row.expiresAtMs>now)};
 }
 if(action==="trustField"){
  if(!admin(user))fail("FANM review access is required.",403);
  const venueId=id(body.venueId),note=text(body.note,600);if(note.length<30||body.independentCheck!==true)fail("Record how you independently checked this Field and its manager.");
  return db.runTransaction(async tx=>{const venue=(await tx.get(db.doc(`leagueVenues/${venueId}`))).data();if(!alive(venue)||!venue.ownerUid)fail("The Field has no current owner.");if(!/^\+[1-9]\d{7,14}$/.test(venue.managementPhone||""))fail("Save the Field management phone number in its profile first.");tx.set(db.doc(`clubAuthorityVerifiers/${venueId}`),{status:body.approve===true?"approved":"revoked",ownerUid:venue.ownerUid,managementPhone:venue.managementPhone,reviewerUid:user.uid,note,atMs:now});tx.create(db.collection("clubAuthorityAudit").doc(),{action:body.approve===true?"field_trusted":"field_revoked",venueId,actorUid:user.uid,atMs:now,note});return {saved:true};});
 }
 if(action==="decide"){
  const requestId=id(body.requestId),decision=body.needInfo===true?"needs_info":body.approve===true?"approved":"declined",note=text(body.note,600);
  if(note.length<10)fail("Give a brief factual reason for the decision.");
  return db.runTransaction(async tx=>{
   const ref=db.doc(`clubAuthorityRequests/${requestId}`),row=(await tx.get(ref)).data();
   if(!row)fail("This request no longer exists.",404);
   const club=(await tx.get(db.doc(`clubs/${row.clubId}`))).data();
   if(user.uid===row.ownerUid||(club?.adminUids||[]).includes(user.uid)||[...(club?.adminEmails||[]),...(club?.captainEmails||[]),club?.captain?.email].filter(Boolean).some(email=>String(email).toLowerCase()===String(user.email||"__missing__").toLowerCase()))fail("You cannot verify a Club you represent.",403);
   if(club&&(!alive(club)||club.ownerUid!==row.ownerUid||club.name!==row.clubName))fail("The Club owner or name changed. A new request is required.",409);
   let calledNumber="";
   const alternativeReview=admin(user)&&Boolean(row.alternativeEvidence);
   if(row.method==="field"&&!alternativeReview){
    const venue=(await tx.get(db.doc(`leagueVenues/${row.venueId}`))).data(),staff=(await tx.get(db.doc(`leagueVenues/${row.venueId}/staff/${user.uid}`))).data(),trust=(await tx.get(db.doc(`clubAuthorityVerifiers/${row.venueId}`))).data();
    if(!alive(venue)||trust?.status!=="approved"||(trust.ownerUid!==venue.ownerUid||trust.managementPhone!==venue.managementPhone)||venue.ownerUid===row.ownerUid)fail("This Field is no longer an independent approved verifier.",403);
    calledNumber=venue.managementPhone||"";
    const callback=admin(user)&&row.callbackRequestedAtMs&&body.phoneCheck===true&&body.independentCheck===true&&text(body.contactPerson,100).length>=3&&note.length>=30;
    if(!manager(venue,staff,user.uid)&&!callback)fail("You are not an independent approved manager for this request.",403);
   }else if(!admin(user))fail("Community-ground applications require FANM review.",403);
   if(body.defer===true){
    if(row.method!=="field")fail("Office reminders are for Field verification requests.");
    if(row.status!=="pending"||row.expiresAtMs<=now||body.revision!==row.revision)fail("This request expired or changed. Refresh the inbox.",409);
    const remindAtMs=Date.parse(body.remindAtISO||"");
    if(!Number.isFinite(remindAtMs)||remindAtMs<now+60000||remindAtMs>now+7*86400000||remindAtMs>=row.expiresAtMs)fail("Choose a reminder at least one minute ahead, within seven days and before this application expires.");
    const check={officeCheckRequestedAtMs:now,officeCheckByUid:user.uid,remindAtMs,officeCheckNote:note};
    tx.set(db.doc(`clubAuthorityReminders/${requestId}__${user.uid}`),{requestId,managerUid:user.uid,venueId:row.venueId,revision:row.revision,dueAtMs:remindAtMs,createdAtMs:now});
    tx.update(ref,check);tx.update(row.method==="field"?db.doc(`clubAuthorityInbox/${row.venueId}/requests/${requestId}`):db.doc(`clubAuthorityCommunityInbox/${requestId}`),check);
    tx.create(db.collection("clubAuthorityAudit").doc(),{action:"office_check_pending",requestId,actorUid:user.uid,atMs:now,note,remindAtMs});return {status:"pending"};
   }
   if(row.status===decision&&row.reviewerUid===user.uid)return {status:decision};
   if(row.status!=="pending"||row.expiresAtMs<=now||body.revision!==row.revision)fail("This request expired or changed. Refresh the inbox.",409);
   if(decision==="approved"&&(body.knowsRepresentative!==true||body.regularClub!==true||body.authorisedContact!==true))fail("Confirm all three facts before approving.");
   if(decision==="approved"&&(row.method==="community"||alternativeReview)&&(body.independentCheck!==true||note.length<30))fail("Record an independent contact check for this community club.");
   const decisionMethod=row.method==="community"||alternativeReview?"community_review":admin(user)&&body.phoneCheck===true?"phone_callback":"field_in_app";
   tx.update(ref,{status:decision,reviewerUid:user.uid,decidedAtMs:now,decisionNote:note,decisionMethod,calledNumber:decisionMethod==="phone_callback"?calledNumber:"",contactPerson:decisionMethod==="phone_callback"?text(body.contactPerson,100):""});
   if(decision==="approved")tx.set(db.doc(`clubAuthorityGrants/${key(row.ownerUid,row.clubId)}`),{status:"approved",ownerUid:row.ownerUid,clubId:row.clubId,clubName:row.clubName,method:alternativeReview?"community":row.method,venueId:alternativeReview?"":row.venueId,reviewerUid:user.uid,approvedAtMs:now,requestId,revision:row.revision});
   if(row.method==="field")tx.delete(db.doc(`clubAuthorityInbox/${row.venueId}/requests/${requestId}`));
   tx.delete(db.doc(`clubAuthorityCommunityInbox/${requestId}`));
   tx.create(db.collection("clubAuthorityAudit").doc(),{action:decision,requestId,actorUid:user.uid,atMs:now,note,decisionMethod,calledNumber:decisionMethod==="phone_callback"?calledNumber:"",contactPerson:decisionMethod==="phone_callback"?text(body.contactPerson,100):"",revision:row.revision});
   return {status:decision};
  });
 }
 fail("Choose a valid verification action.");
}
module.exports={operate,key,dates,admin,manager};
