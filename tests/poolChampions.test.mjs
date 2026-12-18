import test from "node:test";
import assert from "node:assert/strict";
import {championCounts,tournamentTitle} from "../functions/poolChampions.mjs";
import {streakBadges} from "../src/core/poolTable.mjs";
test("streak badges keep three icons",()=>{
 for(const [n,badge] of [[3,"🔥🔥🔥"],[4,"🔥🔥🔥"],[5,"👹🔥🔥"],[6,"👹👹🔥"],[7,"👹👹👹"]]){
  assert.equal(streakBadges(n),badge);
 }
 assert.equal(streakBadges(2),"");
});
test("verified past tournaments qualify by game count or roster; current and pending results cannot count",()=>{
 const players=["a","b","c","d","e"].map(id=>({id,name:id}));
 const game=(a,b)=>({a,b,winner:a,scoreA:7,scoreB:2,verification:"verified",finishedAt:50});
 const night=matches=>({createdAt:10,lifecycle:"ended",pool:{players,matches}});
 const many=Array.from({length:16},()=>game("a","b"));
 assert.equal(tournamentTitle("old",{...night(many),lifecycle:"active"},100),null);
 assert.equal(tournamentTitle("old",night(many),100).winnerUid,"a");
 assert.equal(tournamentTitle("old",night(many.slice(1)),100),null);
 assert.equal(tournamentTitle("old",night(many),50),null);
 assert.equal(tournamentTitle("old",night([...many.slice(1),{...many[0],verification:"pending"}]),100),null);
 const roster=[game("a","b"),game("a","c"),game("a","d"),game("a","e"),game("b","c"),game("d","e")];
 const title=tournamentTitle("old",night(roster),100);
 assert.equal(title.winnerUid,"a");
 assert.equal(championCounts([title,title,{...title,code:"current"},{...title,code:"later",last:150}],players,"current",100).a,1);
});

test("manually confirmed titles have a separate key and count once from the confirmed historical boundary",()=>{
 const player={id:"a",name:"A"};
 const credit={code:"manual:prior-title:a",source:"manual",winnerUid:"a",historicalBefore:100};
 const recorded={code:"old",winnerUid:"a",last:80};
 assert.equal(championCounts([credit,credit,recorded],[player],"current",100).a,2);
 assert.equal(championCounts([credit,recorded],[player],"earlier",90).a,1);
});
