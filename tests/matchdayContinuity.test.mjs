import test from 'node:test';
import assert from 'node:assert/strict';
import {hasOpenMiniLeagueDay,clubStartAvailability,closeClubDaySeason} from '../functions/clubMatchDayPolicy.mjs';
test('A mini-league keeps the same admission until End Match Day closes it',()=>{
 let season={seasonId:'s',matchType:'LEAGUE',teams:[],results:[],allEvents:[]};
 assert.equal(hasOpenMiniLeagueDay(season),false);
 assert.equal(clubStartAvailability({mode:'LEAGUE',count:14}).allowed,false);
 for(let matchNo=1;matchNo<=12;matchNo++){
  season.results.push({matchNo,matchType:'LEAGUE',goalsA:1,goalsB:0,kickoffAt:'2026-12-13T17:30:00+02:00'});
  assert.equal(clubStartAvailability({mode:'LEAGUE',count:0,live:hasOpenMiniLeagueDay(season)}).allowed,true);
 }
 const closed=closeClubDaySeason(season,'2026-12-13').season;
 assert.equal(hasOpenMiniLeagueDay(closed),false);
 assert.equal(clubStartAvailability({mode:'LEAGUE',count:0,live:hasOpenMiniLeagueDay(closed)}).allowed,false);
 assert.equal(closed.matchDayHistory[0].results.length,12);
});
test('Friendly history and cancelled games cannot grant mini-league continuity',()=>{
 assert.equal(hasOpenMiniLeagueDay({results:[{matchType:'FRIENDLY',goalsA:0,goalsB:0}]}),false);
 assert.equal(hasOpenMiniLeagueDay({results:[{matchType:'LEAGUE',cancelled:true,goalsA:0,goalsB:0}]}),false);
 assert.equal(hasOpenMiniLeagueDay({results:[],matchDayHistory:[{results:[{matchType:'LEAGUE',goalsA:1,goalsB:0}]}]}),false);
});
