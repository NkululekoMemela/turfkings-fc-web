const test=require("node:test"),assert=require("node:assert/strict");
const {notificationEventKey:key}=require("../functions/notificationEventKey.cjs");
test("a retry has the same identity regardless of presentation changes",()=>{
 const data={type:"field_match_day_squads",venueId:"field",seasonId:"season",matchDayId:"day"};
 assert.equal(key(data),key({...data,title:"New title",body:"New body"}));
});
test("different match days, fixtures and payments never share a delivery receipt",()=>{
 const base={type:"update",clubId:"club",seasonId:"season"};
 for(const field of ["matchDayId","fixtureId","paymentId","actionId","eventId"])
  assert.notEqual(key({...base,[field]:"one"}),key({...base,[field]:"two"}));
});
test("Club, Field and team scopes stay separate",()=>{
 for(const field of ["clubId","venueId","teamId","memberId"])
  assert.notEqual(key({type:"chat",[field]:"one"}),key({type:"chat",[field]:"two"}));
});
