// Retries share a receipt; separate match days and events do not.
function notificationEventKey(data={}){
 return JSON.stringify([data.type,data.venueId,data.clubId,data.seasonId,data.matchDayId,
  data.fixtureId,data.messageId,data.storyId,data.pollId,data.paymentId,data.creditId,
  data.actionId,data.eventId,data.memberId,data.teamId].map(value=>String(value||"")));
}
module.exports={notificationEventKey};
