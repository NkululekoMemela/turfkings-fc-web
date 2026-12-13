import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {guestHomeCardInputs} from '../src/core/guestHomeCardInputs.mjs';
const source=file=>readFileSync(new URL('../'+file,import.meta.url),'utf8');
test('Guest card inputs come from the current home Club season, including previous exact carry-over',()=>{
 const carry={players:{Zizou:{overall:8.9,attackAvg:4.7}}};
 const main={state:{activeSeasonId:'home-2',playerPhotosByName:{Zizou:'home-photo'},seasons:[{seasonId:'home-1',finalPlayerCardSnapshot:carry},{seasonId:'home-2',seasonNo:2,matchType:'LEAGUE',teams:[{id:'home-team'}],allEvents:[{id:'current'}],matchDayHistory:[{allEvents:[{id:'past'}]}]}]}};
 const input=guestHomeCardInputs(main);assert.equal(input.activeSeasonId,'home-2');assert.equal(input.activeSeasonNo,2);assert.equal(input.finalPlayerCardSnapshot,carry);assert.deepEqual(input.allEvents.map(e=>e.id),['past','current']);assert.equal(input.playerPhotosByName.Zizou,'home-photo');assert.deepEqual(input.teams,[{id:'home-team'}]);
 const gallery=source('src/components/GuestPlayerCards.jsx');assert.match(gallery,/getClubStateDoc\(db,guest.homeClubId\)/);assert.match(gallery,/<PlayerCardPage/);assert.match(gallery,/activeClubId=\{guest.homeClubId\}/);assert.match(gallery,/peerRatingsByPlayer=\{ratings\}/);assert.ok(!gallery.includes('setDoc('));
});
test('Friendly home cards reuse Friendly history and current events without borrowing host stats',()=>{
 const home={state:{activeSeasonId:'friendly',seasons:[{seasonId:'friendly',matchType:'FRIENDLY',fiveVFiveTeams:[{id:'dark'},{id:'light'}],friendlyMatchDayHistory:[{allEvents:[{id:'friendly-goal'}]}],allEvents:[{id:'other-league'}],currentEvents:[{id:'playing'}]}]}};
 const input=guestHomeCardInputs(home);assert.equal(input.activeMatchType,'FRIENDLY');assert.deepEqual(input.allEvents.map(e=>e.id),['friendly-goal']);assert.deepEqual(input.archivedEvents.map(e=>e.id),['playing']);
});
test('Walk-in labels remain separate from registered guest bookings and permanent sign-in identity',()=>{
 for(const page of ['Friendly_LiveMatchPage','ThreeTeamLeague_LiveMatchPage','VenueLeagueLiveMatchPage']){const text=source('src/pages/'+page+'.jsx');assert.ok(text.includes('Add walk-in player'));assert.ok(text.includes('+ Walk-in'));assert.ok(!text.includes('Add guest player'));}
 const hub=source('src/components/GuestScoutHub.jsx');assert.ok(hub.includes('Guest booking'));assert.ok(!hub.includes('setIdentity('));assert.ok(!hub.includes('setSelectedHomeClub('));
 const cards=source('src/pages/PlayerCardPage.jsx');assert.ok(cards.includes('Guest players'));assert.ok(cards.includes('if (fieldCards !== null || guestPreview) return;'));
});
