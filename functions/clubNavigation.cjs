const privacy=require("./playerPrivacy.cjs");
const fields=["name","clubName","shortName","clubType","status","logoUrl","logo","logoPath","badgeUrl","image","branding","media","heroImage","heroImageUrl","location","locationName","locationDetails","playingAddress","address","area","city","venue","weeklyPlayTime","playTime","playEndTime","schedule","bookingSettings","paymentSettings","ownerUid","createdByUid","primaryColor","secondaryColor","backgroundColor","accent","accentColor"];
function clubLogo(club){return [club.logoUrl,club.branding?.logoUrl,club.branding?.uploadedLogoUrl,club.media?.logoTransparentUrl,club.media?.logoOriginalUrl,club.logo,club.logoPath,club.badgeUrl,club.badge,club.image].find(value=>typeof value==="string"&&value.trim())||"";}
function publicClub(club,id){return {id,...Object.fromEntries(fields.filter(key=>club[key]!==undefined).map(key=>[key,club[key]]))};}
async function clubEntry(db,user,clubId){
 if(!user?.uid||!user.email_verified||user.cameraSession)throw Error("Sign in with your verified player account.");
 if(!/^[A-Za-z0-9_-]{1,150}$/.test(clubId||""))throw Error("Invalid Club destination.");
 const snapshot=await db.doc(`clubs/${clubId}`).get(),club=snapshot.data();
 if(!snapshot.exists||club.deleted||["deleted","suspended","archived"].includes(club.status))throw Error("This Club is unavailable.");
 const known={"turf-kings":"Turf Kings FC","turf-dribblers":"Turf Legends"};
 const clubName=String(club.name||club.clubName||known[clubId]||"").trim();
 if(!clubName)throw Error("This Club profile is incomplete. Reopen it from the Club list.");
 const resolvedClub={...club,name:clubName};
 const owned=await privacy.ownMemberships(db,user,clubId),member=owned.find(item=>item.data().status==="active"),m=member?.data()||{};
 const administrator=privacy.adminOf(club,user),role=administrator?"admin":member&&["admin","captain","player","spectator"].includes(m.role)?m.role:member&&m.playerId?"player":"spectator";
 const name=String(m.fullName||m.displayName||m.name||user.name||"");
 return {club:publicClub(resolvedClub,snapshot.id),identity:{uid:user.uid,_sessionUid:user.uid,clubId:snapshot.id,clubName,clubShortName:club.shortName||clubName,clubLogoUrl:clubLogo(club),memberId:member?.id||null,playerId:m.playerId||null,role,actingRole:role,fullName:name,shortName:m.shortName||name,displayName:name,email:user.email||"",whatsappNumber:m.whatsappNumber||"",status:member?"active":"spectator"}};
}
module.exports={clubEntry,publicClub,clubLogo};
