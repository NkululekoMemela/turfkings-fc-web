const valid=value=>typeof value==='string'&&/^[A-Za-z0-9_-]{1,150}$/.test(value);
export function notificationDestination(data={}){
 const clubPages={
  match_day_squads_required:'squads',match_day_squads_urgent:'squads',
  match_day_player_reminder:'squads',match_day_reminder:'squads',
  squads_announced:'squads',squad_announcement:'squads',
  payment_confirmation:'signup',payment_received_admin:'payments',
  field_season_payment_deadline:'league',bib_pack_ready:'shop',
 };
 const page=clubPages[data.type] || ({squads:'squads',formations:'formations',payments:'payments',signup:'signup',highlights:'highlights'})[data.route];
 if(page && valid(data.clubId))return {kind:'club-page',clubId:data.clubId,page,matchDayId:valid(data.matchDayId)?data.matchDayId:''};
 if(['club_story' ,'club_poll'].includes(data.type)||['club-story','club-poll'].includes(data.route)){
  const id=data.storyId||data.pollId;
  return valid(data.clubId)&&valid(id)?{kind:'news',clubId:data.clubId,storyId:data.storyId||'',pollId:data.pollId||''}:null;
 }
 if(data.type==='club_exhibition_invitation'){
  return valid(data.clubId)&&/^[a-f0-9]{64}$/.test(data.fixtureId||'')?{kind:'challenge-invitation',clubId:data.clubId,fixtureId:data.fixtureId}:null;
 }
 if(['club_exhibition_accepted','club_exhibition_cancelled','club_exhibition_restored','club_exhibition_postponed'].includes(data.type)){
  return valid(data.clubId)&&/^[a-f0-9]{64}$/.test(data.fixtureId||'')?{kind:'exhibition',clubId:data.clubId,fixtureId:data.fixtureId}:null;
 }
 if(['match_day_cancelled','match_ticket_available'].includes(data.type))return valid(data.clubId)?{kind:'ticket',clubId:data.clubId,creditId:valid(data.creditId)?data.creditId:'',matchDayId:valid(data.matchDayId)?data.matchDayId:''}:null;
 return null;
}
export function selectNotificationCredit(credits,request){
 if(!request)return null;
 if(request.creditId)return credits.find(c=>c.id===request.creditId)||null;
 if(request.matchDayId)return credits.find(c=>c.sourceWeekId===request.matchDayId&&c.sourceType==='match_cancelled')||null;
 return null;
}
