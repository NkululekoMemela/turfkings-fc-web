// Guest visits are not Club memberships. Only this service writes guest identity/access.
const {createHash}=require("node:crypto");
const {FieldValue}=require("firebase-admin/firestore");
const privacy=require("./playerPrivacy.cjs");
const DAY=86400000,TARGET=10;
const hash=value=>createHash("sha256").update(value).digest("hex");
const valid=value=>typeof value==="string"&&/^[A-Za-z0-9_-]{1,150}$/.test(value);
function key(value){if(!valid(value))throw Error("Invalid guest invitation reference.");return value;}
function verified(user){if(!user?.uid||!user.email_verified||user.cameraSession)throw Error("Sign in with your verified player account.");}
const active=club=>club&&!club.deleted&&!["deleted","archived","suspended"].includes(club.status);
const visitId=(campaign,uid)=>hash(campaign+":"+uid);
const playerId=(clubId,uid)=>"guest_"+hash(clubId+":"+uid).slice(0,32);
const list=value=>Array.isArray(value)?value:[];
const paid=(data,week)=>list(data.paidWeeks).includes(week)||list(data.primaryPaidWeeks).includes(week);
function publicVisit(data){return Object.fromEntries(["id","hostClubId","homeClubId","homePlayerId","homeClubName","homePlayerNames","playerId","fullName","shortName","photoUrl","jerseyNumber","matchDayId","campaignId","kickoffMs","expiresAtMs","signupDocId","price","hostDisplayName","activeSeasonId"].map(k=>[k,data[k]??null]));}
async function canManage(db,clubId,user,tx){
 const read=ref=>tx?tx.get(ref):ref.get();const club=(await read(db.doc(`clubs/${key(clubId)}`))).data();
 if(!active(club))throw Error("This Club is unavailable.");
 if(privacy.adminOf(club,user))return club;
 const email=String(user.email||"").toLowerCase();
 if(user.email_verified&&email&&[...list(club.captainEmails),club.captainEmail,club.captain?.email].some(value=>String(value||"").toLowerCase()===email))return club;
 const members=await read(db.collection(`clubs/${clubId}/members`));
 if(members.docs.some(d=>d.data().status==="active"&&["captain","admin"].includes(d.data().role)&&privacy.owns(d.data(),user)))return club;
 throw Error("Only the Club captain or administrator can scout guest players.");
}
async function schedule(db,clubId,now,tx){
 const read=ref=>tx?tx.get(ref):ref.get();
 const [clubDoc,settingsDoc,fixtureDocs]=await Promise.all([read(db.doc(`clubs/${key(clubId)}`)),read(db.doc(`clubs/${clubId}/state/matchSignupSettings`)),read(db.collection(`clubs/${clubId}/fixtures`))]);
 const club=clubDoc.data();if(!active(club)||club.clubType==="company")throw Error("Guest scouting is available to active Community Clubs.");
 const cal=await import("./clubSignupCalendar.mjs");
 const settings=cal.effectiveSignupSettings({settings:settingsDoc.data()||{},booking:club.bookingSettings||{},weeklyText:club.weeklyPlayTime||club.schedule?.weeklyPlayTime||club.schedule?.playTime||club.playTime||""});
 const localToday=new Date(new Date(now+7200000).toISOString().slice(0,10)+"T12:00:00");
 const weeks=cal.signupMatrixWeeks({settings,fixtures:fixtureDocs.docs.map(d=>({...d.data(),fixtureId:d.id})),blockedDates:club.bookingSettings?.blockedSignupDates||[],now:localToday});
 return {club,settings,weeks:weeks.map(week=>({...week,kickoffMs:cal.signupWeekKickoff(week,settings)}))};
}
async function bookings(db,clubId,tx){
 const read=ref=>tx?tx.get(ref):ref.get();
 const [pending,confirmed]=await Promise.all(["pendingSignups","matchSignups"].map(kind=>read(db.collection(`clubs/${clubId}/${kind}`))));
 return {pending:pending.docs.map(d=>({...d.data(),docId:d.id})),confirmed:confirmed.docs.map(d=>({...d.data(),docId:d.id}))};
}
async function count(records,week){return (await import("./clubMatchReadiness.mjs")).countClubSignups({weekId:week,...records});}
async function inspect(db,clubId,user,now){
 await canManage(db,clubId,user);const {club,weeks}=await schedule(db,clubId,now);const records=await bookings(db,clubId);
 const upcoming=weeks.filter(w=>w.kickoffMs>now&&w.kickoffMs-now<=2*DAY&&!w.isChallenge);
 for(const week of upcoming){const n=await count(records,week.id);if(n<TARGET){const id=hash(clubId+":"+week.id);const campaign=(await db.doc(`guestScoutCampaigns/${id}`).get()).data();return {id,clubName:club.name||clubId,logoUrl:club.branding?.logoUrl||club.logoUrl||"",matchDayId:week.id,kickoffMs:week.kickoffMs,signupCount:n,spots:TARGET-n,launched:Boolean(campaign&&campaign.status==="open"),closed:Boolean(campaign&&campaign.status!=="open")};}}
 return null;
}
async function launch(db,clubId,weekId,user,now){
 key(weekId);const id=hash(clubId+":"+weekId),ref=db.doc(`guestScoutCampaigns/${id}`);
 return db.runTransaction(async tx=>{
  await canManage(db,clubId,user,tx);const {club,weeks}=await schedule(db,clubId,now,tx);const week=weeks.find(w=>w.id===weekId&&!w.isChallenge);
  const records=await bookings(db,clubId,tx);const old=(await tx.get(ref)).data();
  if(!week||week.kickoffMs<=now||week.kickoffMs-now>2*DAY)throw Error("Scout during the final 48 hours before a regular Club match.");
  if(Number(club.bookingSettings?.maxPlayers||25)<TARGET)throw Error("The Club booking limit is below 10. Ask the administrator to update it before scouting.");
  const n=await count(records,weekId);if(n>=TARGET)throw Error("This match already has 10 players.");
  if(old?.status==="open")return {id,...old};
  const fee=Number(week.costPerGame||65);if(!Number.isFinite(fee)||fee<=0)throw Error("Set the match contribution before inviting guests.");
  const data={id,clubId,clubName:String(club.name||club.clubName||clubId),matchDayId:week.id,kickoffMs:week.kickoffMs,
   // Seven full days after the match date, interpreted in South Africa.
   expiresAtMs:Date.parse(week.id+"T00:00:00+02:00")+8*DAY,
   logoUrl:String(club.branding?.logoUrl||club.logoUrl||""),price:fee,target:TARGET,status:"open",revision:Number(old?.revision||0)+1,createdByUid:user.uid,createdAtMs:now,memberCursor:"",audienceComplete:false,
   location:String(club.playingAddress||club.locationDetails?.fullAddress||club.locationDetails?.address||club.location?.address||club.address?.formattedAddress||club.address?.formatted|| (typeof club.address==="string"?club.address:"") ||club.locationName||"Confirm the playing address with the captain").slice(0,250)};
  if(old)tx.set(ref,data);else tx.create(ref,data);
  tx.set(db.doc(`guestScoutAvailability/${id}`),{clubId,spots:TARGET-n,open:true,kickoffMs:week.kickoffMs,version:data.revision,updatedAtMs:now});
  return data;
 });
}
async function respond(db,campaignId,user,response,version,now){
 if(!["reject","later"].includes(response))throw Error("Choose Reject or Later.");
 const ref=db.doc(`guestScoutInboxes/${user.uid}/invitations/${key(campaignId)}`);
 return db.runTransaction(async tx=>{
  const [invitation,campaign]=await tx.getAll(ref,db.doc(`guestScoutCampaigns/${campaignId}`));
  const c=campaign.data();if(!invitation.exists||!c)throw Error("This invitation is unavailable.");
  const current=Number(c.revision||1);if(Number(version)!==current)throw Error("This invitation changed. Reopen it first.");
  tx.set(ref,{...(response==="reject"?{rejectedVersion:current}:{laterVersion:current}),respondedAtMs:now},{merge:true});
  return {ok:true};
 });
}
async function membership(db,user,host,preferredHomeClubId=""){
 const owned=await privacy.ownMemberships(db,user);
 owned.sort((a,b)=>Number(b.ref.parent.parent.id===preferredHomeClubId)-Number(a.ref.parent.parent.id===preferredHomeClubId));
 if(owned.some(d=>d.ref.parent.parent.id===host&&d.data().status==="active"))throw Error("You are already a player in this Club. Use its normal signup page.");
 for(const member of owned){const m=member.data(),clubId=member.ref.parent.parent.id;if(clubId===host||m.status!=="active"||m.role==="spectator")continue;
  const home=(await db.doc(`clubs/${clubId}`).get()).data();if(!active(home)||!valid(m.playerId))continue;
  const p=(await db.doc(`clubs/${clubId}/players/${m.playerId}`).get()).data();
  if(!p||p.status==="inactive"||(p.platformIdentityUid&&p.platformIdentityUid!==user.uid))continue;
  return {member,home,homeClubId:clubId,profile:p};
 }
 throw Error("An active player profile in another Club is required. Ask your home captain to link your profile.");
}
async function accept(db,campaignId,user,now,preferredHomeClubId=""){
 const ref=db.doc(`guestScoutCampaigns/${key(campaignId)}`);const preliminary=(await ref.get()).data();if(!preliminary)throw Error("This invitation is unavailable.");
 const home=await membership(db,user,preliminary.clubId,preferredHomeClubId),id=visitId(campaignId,user.uid),grantRef=db.doc(`guest-players/${id}`);
 return db.runTransaction(async tx=>{
  const [campaignDoc,existingDoc,memberDoc,homeDoc]=await tx.getAll(ref,grantRef,home.member.ref,db.doc(`clubs/${home.homeClubId}`));
  const campaign=campaignDoc.data(),existing=existingDoc.data();
  if(existing&&existing.uid===user.uid&&existing.expiresAtMs>now)return publicVisit(existing);
  if(!campaign||campaign.status!=="open"||campaign.kickoffMs<=now)throw Error("This invitation has closed.");
  if(!active(homeDoc.data())||memberDoc.data()?.status!=="active"||!privacy.owns(memberDoc.data(),user))throw Error("Your home membership changed. Sign in again.");
  const {club:hostClub,weeks}=await schedule(db,campaign.clubId,now,tx);if(!weeks.some(w=>w.id===campaign.matchDayId&&w.kickoffMs===campaign.kickoffMs))throw Error("This match changed. Ask the captain for an updated invitation.");
  const records=await bookings(db,campaign.clubId,tx);if(await count(records,campaign.matchDayId)>=Math.min(TARGET,Number(hostClub.bookingSettings?.maxPlayers||25)))throw Error("Those places have been taken. This match now has 10 players.");
  const mainDoc=await tx.get(db.doc(`clubs/${campaign.clubId}/state/main`));
  const main=mainDoc.data()||{};
  const hostMembers=await tx.get(db.collection(`clubs/${campaign.clubId}/members`));
  if(hostMembers.docs.some(d=>d.data().status==="active"&&privacy.owns(d.data(),user)))throw Error("You are already a player in this Club. Use normal signup.");
  const m=memberDoc.data(),p=home.profile,fullName=String(m.fullName||p.fullName||m.displayName||p.name||"Player").slice(0,120);
  const data={id,uid:user.uid,hostClubId:campaign.clubId,homeClubId:home.homeClubId,homePlayerId:m.playerId,
   homeClubName:String(home.home.name||home.home.clubName||home.homeClubId),homePlayerNames:[m.fullName,m.shortName,p.fullName,p.name,p.shortName].filter(Boolean),
   playerId:playerId(campaign.clubId,user.uid),fullName,shortName:String(m.shortName||fullName.split(" ")[0]).slice(0,50),photoUrl:String(m.photoUrl||p.photoUrl||m.photoData||p.photoData||""),jerseyNumber:m.jerseyNumber??p.jerseyNumber??null,
   whatsappNumber:String(m.whatsappNumber||p.whatsappNumber||""),matchDayId:campaign.matchDayId,campaignId,kickoffMs:campaign.kickoffMs,expiresAtMs:campaign.expiresAtMs,signupDocId:"guest_"+id,price:campaign.price,createdAtMs:now};
  const previous=[...records.pending,...records.confirmed].find(row=>row.playerId===data.playerId);
  const baseName=fullName+" (Guest · "+data.homeClubName+")";
  const usedNames=new Set([...records.pending,...records.confirmed].filter(row=>row.playerId!==data.playerId).map(row=>String(row.playerName||row.beneficiaryName||"").toLowerCase()));
  let hostName=previous?.playerName||baseName,number=2;
  while(usedNames.has(hostName.toLowerCase()))hostName=baseName+" "+number++;
  data.hostDisplayName=hostName;
  data.activeSeasonId=main.state?.activeSeasonId||main.activeSeasonId||"local_manual_season";
  const signup={activeSeasonId:data.activeSeasonId,seasonAtSignupTime:data.activeSeasonId,signupType:"general",signupScopeId:data.matchDayId.slice(0,7),monthKey:data.matchDayId.slice(0,7),guestGrantId:id,isGuest:true,homeClubId:data.homeClubId,homePlayerId:data.homePlayerId,homeClubName:data.homeClubName,
   profileOwnerUid:user.uid,payerUserId:data.playerId,userId:data.playerId,playerId:data.playerId,beneficiaryPlayerId:data.playerId,
   beneficiaryStableKey:"uid:"+data.playerId,beneficiaryType:"self",beneficiaryName:data.hostDisplayName,playerName:data.hostDisplayName,fullName:data.hostDisplayName,displayName:data.hostDisplayName,shortName:data.hostDisplayName,
   selectedWeeks:[data.matchDayId],primaryPaidWeeks:[],paidWeeks:[],secondSelectedWeeks:[],secondPaidWeeks:[],moneyBackedWeeks:[],
   paymentStatus:"unpaid",costPerGame:campaign.price,eventPrices:{[data.matchDayId]:campaign.price},whatsappNumber:data.whatsappNumber,
   paymentForMode:"self",createdAt:FieldValue.serverTimestamp(),updatedAt:FieldValue.serverTimestamp()};
  tx.create(grantRef,data);
  for(const kind of ["pendingSignups","matchSignups"]){tx.create(db.doc(`clubs/${campaign.clubId}/${kind}/${data.signupDocId}`),signup);tx.set(db.doc(`clubs/${campaign.clubId}/${privacy.publicCollection[kind]}/${data.signupDocId}`),privacy.projection(kind,signup));}
  // Every acceptance contends on this document as well as the signup collections.
  const placesLeft=Math.max(0,TARGET-await count(records,campaign.matchDayId)-1);
  tx.update(ref,{lastAcceptanceAtMs:now,acceptanceCount:FieldValue.increment(1),...(placesLeft===0?{status:"filled"}:{})});
  tx.set(db.doc(`guestScoutAvailability/${campaignId}`),{clubId:campaign.clubId,spots:placesLeft,open:placesLeft>0,kickoffMs:campaign.kickoffMs,version:Number(campaign.revision||1),updatedAtMs:now});
  return publicVisit(data);
 });
}
async function ownVisit(db,id,user,now){
 const visit=(await db.doc(`guest-players/${key(id)}`).get()).data();
 if(!visit||visit.uid!==user.uid||visit.expiresAtMs<=now)throw Error("This guest visit has expired or belongs to another player.");
 if(!active((await db.doc(`clubs/${visit.hostClubId}`).get()).data()))throw Error("The hosting Club is unavailable.");
 return visit;
}
async function updateSignup({db,user,body,now=Date.now()}){
 verified(user);const preliminary=await ownVisit(db,body.guestGrantId,user,now);
 if(body.clubId!==preliminary.hostClubId||body.docId!==preliminary.signupDocId)throw Error("This booking is not part of your guest visit.");
 return db.runTransaction(async tx=>{
  const grantRef=db.doc(`guest-players/${preliminary.id}`),signupRef=db.doc(`clubs/${preliminary.hostClubId}/matchSignups/${preliminary.signupDocId}`);
  const [grantDoc,signupDoc]=await tx.getAll(grantRef,signupRef);const grant=grantDoc.data(),current=signupDoc.data();
  if(!grant||grant.uid!==user.uid||grant.expiresAtMs<=now||!current)throw Error("Your guest visit is no longer active.");
  const requested=body.data?.selectedWeeks;
  if(requested&&(!Array.isArray(requested)||requested.some(w=>w!==grant.matchDayId)))throw Error("Guests can only book their invited match day.");
  if(requested&&JSON.stringify(requested)!==JSON.stringify(current.selectedWeeks))throw Error("Your invited date is already booked. Ask the captain to withdraw or change it.");
  const phone=String(body.data?.whatsappNumber||current.whatsappNumber||"").trim().slice(0,40);
  const next={...current,whatsappNumber:phone,effectiveWhatsappNumber:phone,updatedAt:FieldValue.serverTimestamp()};
  // Client-provided paid weeks, amounts, identity, role and prices are never accepted.
  for(const kind of ["pendingSignups","matchSignups"]){tx.set(db.doc(`clubs/${grant.hostClubId}/${kind}/${grant.signupDocId}`),next);tx.set(db.doc(`clubs/${grant.hostClubId}/${privacy.publicCollection[kind]}/${grant.signupDocId}`),privacy.projection(kind,next));}
  tx.update(grantRef,{whatsappNumber:phone});return {ok:true};
 });
}
async function checkoutGuard(db,signup,req,now=Date.now(),provider=""){
 if(!signup.guestGrantId)return;
 const token=String(req.headers.authorization||"").match(/^Bearer (.+)$/)?.[1];if(!token)throw Error("Sign in to pay for your guest booking.");
 const user=await require("firebase-admin/auth").getAuth().verifyIdToken(token,true);verified(user);
 const visit=await ownVisit(db,signup.guestGrantId,user,now);
 if(String(req.body.activeClubId||req.body.clubId)!==visit.hostClubId||req.body.signupDocId!==visit.signupDocId)throw Error("The payment is not for your hosting Club booking.");
 req.body.userId=user.uid;req.body.playerId=visit.playerId;
 const host=(await db.doc(`clubs/${visit.hostClubId}`).get()).data()||{},settings=host.paymentSettings||{};
 if(settings.collectionMethod!=="platform"||settings.onboardingStatus!=="active"||settings.allowedActions?.canCollectOnline!==true)throw Error("Online payments are not active for the hosting Club. Contact the captain.");
 if(provider&&settings.provider!==provider)throw Error("Use the hosting Club's enabled payment provider.");
 const fee=Number(settings.pricingModel?.serviceFeePerPlayer??settings.commissionModel?.serviceFeePerPlayer??7.5);
 if(Number(req.body.serviceFeePerGame??7.5)!==fee)throw Error("Payment fees changed. Refresh the payment page.");
 if(visit.kickoffMs<=now||signup.profileOwnerUid!==user.uid||signup.beneficiaryPlayerId!==visit.playerId||JSON.stringify(signup.selectedWeeks)!==JSON.stringify([visit.matchDayId]))throw Error("Guest booking is closed or has changed.");
 const campaign=(await db.doc(`guestScoutCampaigns/${visit.campaignId}`).get()).data();
 if(!campaign||Number(signup.costPerGame)!==Number(campaign.price))throw Error("The guest contribution changed. Contact the captain.");
}
// Called only after the existing provider webhook signature check succeeds.
async function settleGuestPayment({db,paymentRef,paymentData,signupData,payload}){
 const queue=[payload];let minor=0;
 while(queue.length&&!minor){const item=queue.shift();if(!item||typeof item!=="object")continue;
  for(const [name,value] of Object.entries(item)){if(["amount","totalAmount","amountPaid"].includes(name)&&Number(value)>0){minor=Number(value);break;}if(value&&typeof value==="object")queue.push(value);}
 }
 if(!minor)throw Error("Guest payment needs a provider-confirmed amount.");
 const received=minor/100,clubId=key(paymentData.activeClubId||paymentData.clubId),signupId=key(paymentData.signupDocId);
 return db.runTransaction(async tx=>{
  const signupRef=db.doc(`clubs/${clubId}/matchSignups/${signupId}`);
  const [paymentDoc,signupDoc]=await tx.getAll(paymentRef,signupRef);const record=paymentDoc.data(),current=signupDoc.data();
  if(!record||!current?.guestGrantId||current.guestGrantId!==signupData.guestGrantId||record.signupDocId!==signupId||String(record.activeClubId||record.clubId)!==clubId||record.playerId!==current.beneficiaryPlayerId)throw Error("Guest payment does not match its booking.");
  if(record.status==="paid")return {ok:true,alreadyPaid:true};
  const expected=Number(record.amountRequested);if(!Number.isFinite(expected)||expected<=0||received+0.001<expected)throw Error("Guest payment amount does not cover the booking.");
  if(record.currency&&record.currency!=="ZAR")throw Error("Guest payment currency does not match.");
  const weeks=list(record.unpaidPrimaryWeeks);if(weeks.length!==1||list(record.secondSelectedWeeks).length)throw Error("Guest payment is limited to one invited match day.");
  const next={...current,paidWeeks:weeks,primaryPaidWeeks:weeks,moneyBackedWeeks:weeks,unpaidWeeks:[],unpaidPrimaryWeeks:[],weeksToPayNow:[],paymentStatus:"paid",isUnpaid:false,amountPaid:received,amountPaidTotal:received,paymentActuallyReceived:true,paymentSimulation:false,paymentProviderContacted:true,paymentMethod:record.provider||"yoco",paymentVerifiedAt:FieldValue.serverTimestamp(),verifiedBy:"provider_webhook",updatedAt:FieldValue.serverTimestamp()};
  for(const kind of ["pendingSignups","matchSignups"]){tx.set(db.doc(`clubs/${clubId}/${kind}/${signupId}`),next);tx.set(db.doc(`clubs/${clubId}/${privacy.publicCollection[kind]}/${signupId}`),privacy.projection(kind,next));}
  tx.set(paymentRef,{status:"paid",amountReceived:received,verifiedAt:FieldValue.serverTimestamp(),updatedAt:FieldValue.serverTimestamp()},{merge:true});
  return {ok:true};
 });
}
async function roster(db,clubId,now){
 const docs=await db.collection("guest-players").where("hostClubId","==",key(clubId)).get(),result=[];
 for(const doc of docs.docs){const v=doc.data();if(v.expiresAtMs<=now)continue;
  const signup=(await db.doc(`clubs/${clubId}/matchSignups/${v.signupDocId}`).get()).data();
  if(!signup||!list(signup.selectedWeeks).includes(v.matchDayId)||["withdrawn","cancelled"].includes(signup.status))continue;
  result.push({...publicVisit(v),fullName:v.hostDisplayName||v.fullName,shortName:v.shortName+" (Guest)",homeFullName:v.fullName,paid:paid(signup,v.matchDayId),isGuest:true,status:"active",name:v.shortName});
 }
 return result;
}
async function refund(db,id,user,reason,now){
 const visit=await ownVisit(db,id,user,now);const text=String(reason||"").trim();if(text.length<10||text.length>1000)throw Error("Briefly explain your refund request (10–1000 characters).");
 const ref=db.doc(`clubs/${visit.hostClubId}/guestRefundRequests/${id}`);
 return db.runTransaction(async tx=>{
  const [existing,grantDoc,signupDoc]=await tx.getAll(ref,db.doc(`guest-players/${id}`),db.doc(`clubs/${visit.hostClubId}/matchSignups/${visit.signupDocId}`));
  if(!grantDoc.exists||grantDoc.data().uid!==user.uid||grantDoc.data().expiresAtMs<=now)throw Error("This guest visit has expired.");
  if(!paid(signupDoc.data()||{},visit.matchDayId))throw Error("A confirmed payment is required for a refund request.");
  if(existing.exists)return {ok:true,status:existing.data().status};
  tx.create(ref,{guestUid:user.uid,guestGrantId:id,playerId:visit.playerId,playerName:visit.fullName,matchDayId:visit.matchDayId,signupDocId:visit.signupDocId,reason:text,status:"pending",createdAtMs:now});
  return {ok:true,status:"pending"};
 });
}
async function handle({db,user,body,now=Date.now()}){
 verified(user);if(JSON.stringify(body).length>50000)throw Error("Guest request is too large.");
 switch(body.action){
 case "inspect":return {prompt:await inspect(db,key(body.clubId),user,now)};
 case "launch":return {campaign:await launch(db,key(body.clubId),body.matchDayId,user,now)};
 case "respond":return respond(db,body.campaignId,user,body.response,body.version,now);
 case "accept":{
  const campaign=(await db.doc(`guestScoutCampaigns/${key(body.campaignId)}`).get()).data();
  if(campaign){const owned=await privacy.ownMemberships(db,user,campaign.clubId);
   for(const member of owned){const m=member.data();if(m.status!=="active"||m.role==="spectator"||!valid(m.playerId))continue;
    const player=(await db.doc(`clubs/${campaign.clubId}/players/${m.playerId}`).get()).data();
    if(player&&player.status!=="inactive")return {existingMember:true,clubId:campaign.clubId,matchDayId:campaign.matchDayId};
   }
  }
  return {visit:await accept(db,body.campaignId,user,now,body.homeClubId||"")};
 }
 case "updateSignup":return updateSignup({db,user,body,now});
 case "refund":return refund(db,key(body.guestGrantId),user,body.reason,now);
 case "visit":{const visit=await ownVisit(db,body.guestGrantId,user,now);const club=(await db.doc(`clubs/${visit.hostClubId}`).get()).data();return {visit:{...publicVisit(visit),whatsappNumber:visit.whatsappNumber},club:require("./clubNavigation.cjs").publicClub(club,visit.hostClubId)};}
 case "roster":return {players:await roster(db,body.clubId,now)};
 case "preferences":await db.doc(`guestScoutPreferences/${user.uid}`).set({enabled:body.enabled!==false});return {ok:true};
 case "inbox":{
  const [invites,visits,prefs]=await Promise.all([db.collection(`guestScoutInboxes/${user.uid}/invitations`).where("expiresAtMs",">",now).get(),db.collection("guest-players").where("uid","==",user.uid).get(),db.doc(`guestScoutPreferences/${user.uid}`).get()]);
  const invitations=[];for(const entry of invites.docs){const c=(await db.doc(`guestScoutCampaigns/${entry.id}`).get()).data();if(c?.status==="open"&&c.kickoffMs>now&&entry.data().rejectedVersion!==Number(c.revision||1)){const host=(await db.doc(`clubs/${c.clubId}`).get()).data();if(!active(host))continue;const spots=Math.max(0,TARGET-await count(await bookings(db,c.clubId),c.matchDayId));if(spots)invitations.push({version:Number(c.revision||1),homeClubIds:entry.data().homeClubIds||[],id:c.id,logoUrl:require("./clubNavigation.cjs").clubLogo(host)||c.logoUrl||"",clubName:host.name||host.clubName||c.clubName,clubId:c.clubId,matchDayId:c.matchDayId,kickoffMs:c.kickoffMs,price:c.price,location:c.location,spots});}}
  return {invitations,visits:visits.docs.map(d=>publicVisit(d.data())).filter(v=>v.expiresAtMs>now),enabled:prefs.data()?.enabled!==false};
 }
 case "refunds":await canManage(db,key(body.clubId),user);return {requests:(await db.collection(`clubs/${body.clubId}/guestRefundRequests`).get()).docs.map(d=>({id:d.id,...d.data()}))};
 case "reviewRefund":{await canManage(db,key(body.clubId),user);if(!["approved","declined","refunded"].includes(body.status))throw Error("Choose a refund decision.");const note=String(body.note||"").trim();if(note.length<5||note.length>500)throw Error("Record the reason or payment reference.");await db.doc(`clubs/${body.clubId}/guestRefundRequests/${key(body.requestId)}`).update({status:body.status,reviewNote:note,reviewedByUid:user.uid,reviewedAtMs:now});return {ok:true};}
 case "close":await canManage(db,key(body.clubId),user);{const ref=db.doc(`guestScoutCampaigns/${key(body.campaignId)}`),c=(await ref.get()).data();if(c?.clubId!==body.clubId)throw Error("This is another Club’s invitation.");await ref.update({status:"closed"});await db.doc(`guestScoutAvailability/${body.campaignId}`).set({open:false,spots:0},{merge:true});return {ok:true};}
 default:throw Error("Unknown guest scouting action.");
 }
}
module.exports={settleGuestPayment,handle,inspect,launch,accept,ownVisit,updateSignup,checkoutGuard,roster,refund,publicVisit,canManage,hash,visitId,playerId,TARGET,DAY};
