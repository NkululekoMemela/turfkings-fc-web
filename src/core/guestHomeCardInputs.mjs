import {normalizeMatchMode} from './matchConfig.js';
// Guest cards feed the existing Club card renderer with the HOME Club's inputs.
// No host events, baselines or peer ratings enter this calculation.
export function guestHomeCardInputs(main={}){
 const state=main.state||main;
 const seasons=Array.isArray(state.seasons)?state.seasons:[];
 const index=seasons.findIndex(s=>String(s.seasonId)===String(state.activeSeasonId));
 const season=seasons[index>=0?index:0]||state;
 const mode=normalizeMatchMode(season.matchType||season.cameraGameFormat||'FRIENDLY');
 const friendly=mode==='FRIENDLY';
 const history=(friendly?season.friendlyMatchDayHistory:season.matchDayHistory)||[];
 return {activeSeasonId:state.activeSeasonId||season.seasonId||null,activeSeasonNo:Number(season.seasonNo||1),activeMatchType:mode,matchType:mode,
  teams:(friendly?season.fiveVFiveTeams:season.teams)||[],matchHistory:history,
  allEvents:[...history.flatMap(day=>day.allEvents||[]),...(friendly?[]:season.allEvents||[])],
  archivedEvents:friendly?(season.currentEvents||[]):[],
  playerPhotosByName:state.playerPhotosByName||{},finalPlayerCardSnapshot:index>0?seasons[index-1].finalPlayerCardSnapshot||null:null};
}
