import type {Career} from './career.ts';
import type {Competition,Season} from './competitions.ts';
import {countryRegions} from './countries.ts';
import {leagueMobaRegion,mobaRegion} from './moba-eligibility.ts';
import type {WorldCatalog} from './world.ts';

export const rankingRules={regional:100,development:55,international:200,major:300,halfLife:180,expiry:730};
const prestigeDivisor=6;
const regionNames:Record<string,string>={cblol:'Brasil',lcs:'América do Norte',lec:'Europa',lck:'Coreia do Sul',lpl:'China',lcp:'Ásia-Pacífico',vrs_americas:'Américas',vrs_europa:'Europa',vrs_asia:'Ásia-Pacífico'};
type RankingCareer=Pick<Career,'mode'|'country'|'day'|'entry'>;
type Standing={organization:string;points:number};
export type OpeningRankings={
 mode:'MOBA'|'FPS';region:string;day:number;regional:Standing[];world:Standing[];prestige:{id:string;value:number}[];
};
type RankedResult={id:string;name:string;day:number;organization:string;team:string;region?:string;place:number;international:boolean;weighted:number;points:number};

export function careerRankingRegion(career:RankingCareer){
 if(career.mode!=='FPS')return mobaRegion(career.country);
 if(career.entry)return career.entry.leagueId;
 const region=countryRegions[career.country];
 return region==='Europa'?'vrs_europa':region==='Ásia'||region==='Oceania'?'vrs_asia':'vrs_americas';
}

export function editionRankingWeight(edition:Pick<Competition,'key'|'prestige'>,leagueTier:number,rules=rankingRules){
 if(edition.prestige==='Major'||edition.key==='moba_world')return rules.major;
 if(edition.prestige==='Internacional')return rules.international;
 return leagueTier>1?rules.development:rules.regional;
}

function standings(results:RankedResult[]){
 const rows=new Map<string,{organization:string;team:string;points:number;results:RankedResult[]}>();
 for(const result of results){
   if(!result.points)continue;
   const row=rows.get(result.organization)??{organization:result.organization,team:result.team,points:0,results:[]};
   row.points+=result.points;
   row.results.push(result);
   rows.set(result.organization,row);
 }
 return [...rows.values()].sort((a,b)=>b.points-a.points||a.organization.localeCompare(b.organization))
   .map((row,index)=>({...row,position:index+1,results:row.results.sort((a,b)=>b.points-a.points||b.day-a.day||a.id.localeCompare(b.id)).slice(0,3)}));
}

function currentRankings(seasons:Season[],career:RankingCareer,catalog:WorldCatalog,rules=rankingRules){
 const mode=career.mode==='FPS'?'FPS':'MOBA';
 const home=careerRankingRegion(career);
 const leagues=new Map(catalog.leagues.map(league=>[league.id,league]));
 const teams=new Map(catalog.teams.map(team=>[team.id,team.league]));
 const results:RankedResult[]=[];
 for(const season of seasons){
   for(const edition of season.editions){
     if(edition.mode!==mode||!edition.champion||edition.key===season.pyramid?.playIn)continue;
     const day=edition.fixtures.reduce((last,game)=>Math.max(last,game.result?.completedDay??0),0);
     const age=career.day-day;
     if(!day||age<0||age>rules.expiry)continue;
     const tier=edition.rankingWeight??editionRankingWeight(edition,leagues.get(edition.key)?.tier??1,rules);
     const size=edition.participants.length,field=Math.min(1.25,0.75+size/24);
     edition.finalOrder.forEach((id,index)=>{
       const team=edition.participants.find(participant=>participant.id===id);
       if(!team)return;
       const league=teams.get(id);
       const region=team.rankingRegion??(team.organization==='career'?home:league?(mode==='MOBA'?leagueMobaRegion(league):league):undefined);
       const weighted=tier*field*((size-index)/size)**2*0.5**(age/rules.halfLife);
       results.push({id:edition.id,name:edition.name,organization:team.organization,team:team.name,region,day,
         place:index+1,international:edition.prestige!=='Regional',weighted,points:Math.round(weighted)});
     });
   }
 }
 const prestige=Object.entries(regionNames).filter(([id])=>mode==='FPS'?id.startsWith('vrs_'):!id.startsWith('vrs_')).map(([id,name])=>{
   const events=new Map<string,RankedResult>();
   for(const result of results){
     if(result.region!==id||!result.international)continue;
     const best=events.get(result.id);
     if(!best||result.weighted>best.weighted)events.set(result.id,result);
   }
   const contributions=[...events.values()].sort((a,b)=>b.day-a.day||a.id.localeCompare(b.id));
   const value=Math.round(Math.min(100,contributions.reduce((sum,result)=>sum+result.weighted,0)/prestigeDivisor));
   return {id,name,value,results:contributions};
 }).sort((a,b)=>b.value-a.value||a.name.localeCompare(b.name,'pt-BR'));
 return {home,regional:standings(results.filter(result=>result.region===home)),world:standings(results),prestige};
}

export function captureOpeningRankings(seasons:Season[],career:RankingCareer,catalog:WorldCatalog):OpeningRankings{
 const current=currentRankings(seasons,career,catalog);
 const compact=(rows:Standing[])=>rows.map(({organization,points})=>({organization,points}));
 return {mode:career.mode==='FPS'?'FPS':'MOBA',region:current.home,day:career.day,regional:compact(current.regional),
   world:compact(current.world),prestige:current.prestige.map(({id,value})=>({id,value}))};
}

export function buildCompetitionRankings(seasons:Season[],career:RankingCareer,catalog:WorldCatalog,rules=rankingRules){
 const current=currentRankings(seasons,career,catalog,rules);
 const checkpoints=seasons.flatMap(season=>{
   const snapshot=season.openingRankings;
   if(!snapshot||snapshot.mode!==career.mode||snapshot.day>career.day)return [];
   return [{season:season.number,year:season.year,day:snapshot.day,snapshot}];
 }).sort((a,b)=>a.day-b.day||a.season-b.season);
 const board=(scope:'world'|'regional')=>{
   const history=checkpoints.filter(row=>scope==='world'||row.snapshot.region===current.home).map(({snapshot,day,year,season})=>{
     const index=snapshot[scope].findIndex(row=>row.organization==='career');
     return {season,year,day,position:index<0?null:index+1,points:snapshot[scope][index]?.points??0};
   });
   const reference=history.at(-1)??null;
   const previousRows=checkpoints.find(row=>row.season===reference?.season)?.snapshot[scope]??[];
   const previous=new Map(previousRows.map((row,index)=>[row.organization,index+1]));
   return {reference,history,rows:current[scope].map(row=>({...row,previous:previous.get(row.organization)??null}))};
 };
 const prestige=current.prestige.map(region=>({...region,history:checkpoints.flatMap(({year,season,snapshot})=>{
   const entry=snapshot.prestige.find(row=>row.id===region.id);
   return entry?[{year,season,value:entry.value}]:[];
 })}));
 return {region:regionNames[current.home]??current.home,regional:board('regional'),world:board('world'),prestige,
   period:{from:Math.max(1,career.day-rules.expiry),to:career.day,halfLife:rules.halfLife,prestigeDivisor}};
}

export type CompetitionRankings=ReturnType<typeof buildCompetitionRankings>;

export function worldRegionalSlots(regions:string[],prestige:Pick<CompetitionRankings['prestige'][number],'id'|'value'>[]){
 const points=new Map(prestige.map(row=>[row.id,row.value]));
 const ordered=[...regions].sort((a,b)=>(points.get(b)??0)-(points.get(a)??0)||a.localeCompare(b));
 const best=ordered[0],last=ordered.at(-1);
 const transfer=!!best&&!!last&&(points.get(best)??0)>(points.get(last)??0);
 return Object.fromEntries(regions.map(region=>[region,transfer?(region===best?3:region===last?1:2):2]));
}
