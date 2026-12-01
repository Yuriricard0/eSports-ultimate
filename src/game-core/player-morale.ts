import type {Season} from './competitions.ts';
import type {MatchResult} from './matches.ts';

export const moraleEvidenceDays=60;
export type MoralEvidence={wins:number;losses:number;events:{day:number;delta:number}[]};

export function recentMoraleEvidence(playerId:number,day:number,seasons:Season[],friendlies:MatchResult[],events:MoralEvidence['events']):MoralEvidence{
 const from=Math.max(1,day-moraleEvidenceDays+1);
 let wins=0,losses=0;
 const count=(match:MatchResult)=>{
   if(match.day<from||match.day>day)return;
   const athlete=match.stats.find(stat=>stat.playerId===playerId);
   if(!athlete)return;
   if(athlete.team===match.winner)wins++;
   else losses++;
 };
 for(const match of friendlies)count(match);
 for(const season of seasons)for(const edition of season.editions)for(const fixture of edition.fixtures){
   const series=fixture.result;
   if(!series||series.administrative||series.completedDay<from||series.completedDay>day)continue;
   for(const match of series.maps)count(match);
 }
 return {wins,losses,events:events.filter(event=>event.day>=from&&event.day<=day&&Number.isFinite(event.delta)&&event.delta!==0).slice(0,6)};
}
