export function fieldHighlightVenue(matchId, suppliedVenueId = "", defaultClubId = "turf-kings") {
 const id=String(matchId||"").trim(), supplied=String(suppliedVenueId||"").trim();
 if(!/^[A-Za-z0-9_-]{1,240}$/.test(id))throw Error("This clip needs a valid Field fixture.");
 if(supplied && supplied!==defaultClubId){
  if(!/^[A-Za-z0-9_-]{1,150}$/.test(supplied) || (id.startsWith("venue__")&&!id.startsWith(`venue__${supplied}__`)))throw Error("This clip belongs to another Field.");
  return supplied;
 }
 const venue=id.match(/^venue__(.+?)__/)?.[1];
 if(!venue)throw Error("Open this clip through its Field to vote.");
 return venue;
}
