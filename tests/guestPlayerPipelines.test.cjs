const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const app=fs.readFileSync(path.join(__dirname,'../src/App.jsx'),'utf8'),friendly=fs.readFileSync(path.join(__dirname,'../src/pages/Friendly_LiveMatchPage.jsx'),'utf8');
function extract(source,name){const start=source.indexOf('function '+name+'(');assert.ok(start>=0,name);const end=source.indexOf('\nfunction ',start+10);assert.ok(end>start,name);return source.slice(start,end);}
const guest={id:'guest_0123456789abcdef',playerId:'guest_0123456789abcdef',memberId:'guest_0123456789abcdef',fullName:'Zizou Test (Guest · Visiting Club)',shortName:'Zizou (Guest)',isGuest:true,photoUrl:'https://example.test/guest.jpg'};
const normal={id:'zizou',fullName:'Zizou Test',shortName:'Zizou'};
test('The real match participation pipeline resolves guest squad IDs into distinct attendance IDs and names',()=>{
 const context={};vm.createContext(context);
 for(const name of ['safeLower','toTitleCaseLoose','slugFromLooseName','getPlayerDisplayNameFromTeamEntry','getPlayerShortNameFromTeamEntry','getPlayerIdFromTeamEntry','buildMemberLookup','resolveMemberFromEntry','normalizeTeamPlayersForParticipation'])vm.runInContext(extract(app,name),context);
 const lookup=context.buildMemberLookup([normal,guest]);const result=context.normalizeTeamPlayersForParticipation({players:[normal.id,guest.id]},lookup);
 assert.equal(result.length,2);assert.equal(result[1].playerId,guest.id);assert.equal(result[1].playerName,'Zizou Test (guest · Visiting Club)');assert.notEqual(result[0].playerName,result[1].playerName);
});
test('The real live scorer/assister resolver recognises a registered guest separately from a same-name local player',()=>{
 const context={};vm.createContext(context);vm.runInContext(extract(app,'toTitleCaseLoose'),context);
 for(const name of ['normKey','slugFromLooseName','firstNameOf','buildPlayerResolver'])vm.runInContext(extract(friendly,name),context);
 const resolver=context.buildPlayerResolver([normal,guest]);assert.equal(resolver.resolve(guest.id).player.id,guest.id);assert.equal(resolver.resolve(guest.fullName).player.id,guest.id);assert.equal(resolver.resolve(normal.id).player.id,normal.id);
 assert.notEqual(resolver.playerKey(guest.id),resolver.playerKey(normal.id));assert.equal(resolver.compactName(guest.id),guest.shortName);
});
