import {roles,type Mode} from './attributes.ts';
import {academyEligible} from './academy.ts';
import {rivalLineup,simulateMatch,type MatchResult,type MatchSide} from './matches.ts';
import type {Career} from './career.ts';
import type {Player,Contract} from './recruitment.ts';
import type {WorldCatalog} from './world.ts';

export const academyCupSchema=`CREATE TABLE IF NOT EXISTS web_academy_cups(
 career_id TEXT NOT NULL REFERENCES careers(id) ON DELETE CASCADE,
 season INTEGER NOT NULL, data TEXT NOT NULL,PRIMARY KEY(career_id,season)
);`;
export type AcademyCup={season:number;day:number;missing:string[];teams:string[];matches:MatchResult[]};

export function academyCup(career:Career,season:number,players:Player[],contracts:Contract[],catalog:WorldCatalog,seed:number,play:boolean,rules?:import('./patches.ts').Rulebook):AcademyCup{
 const mode=career.mode as Mode,{day}=career;
 const owned=new Map(contracts.map(c=>[c.player_id,c]));
 const academy=players.filter(p=>p.mode===mode&&owned.get(p.id)?.academy&&academyEligible(p,day))
   .sort((a,b)=>b.overall-a.overall||a.id-b.id);
 const lineup=roles[mode].flatMap(role=>{
   const player=academy.find(p=>p.role===role);
   return player?[{role,player,startDay:owned.get(player.id)!.start_day}]:[];
 });
 const home:MatchSide={id:'career-academy',name:career.name+' Academy',code:career.code,logo:'',identity:career.identity,lineup};
 const opponents=players.filter(p=>!owned.has(p.id));
 const orgs=new Map(catalog.organizations.map(org=>[org.id,org]));
 const candidates=catalog.teams.filter(t=>t.academy&&t.id!==career.entry?.displacedTeamId&&orgs.has(t.organization));
 const sides:MatchSide[]=[home];
 for(let i=0;i<candidates.length&&sides.length<4;i++){
   const team=candidates[(seed+i)%candidates.length],org=orgs.get(team.organization)!;
   const rival=rivalLineup(opponents,team.id,mode,day);
   if(rival.length===5)sides.push({id:team.id,name:team.name,code:org.code,logo:org.logo,lineup:rival});
 }
 const missing=roles[mode].filter(role=>!lineup.some(slot=>slot.role===role));
 const matches:MatchResult[]=[];
 if(play){
   if(missing.length)throw Error('Complete as funções da Academy antes de jogar.');
   if(sides.length<4)throw Error('Faltam academias adversárias com elenco completo.');
   const playGame=(a:MatchSide,b:MatchSide)=>{
     const result=simulateMatch(mode,day,[a,b],seed+matches.length,{rules});
     matches.push(result);
     return result.winner===0?a:b;
   };
   const first=playGame(home,sides[1]),second=playGame(sides[2],sides[3]);
   playGame(first,second);
 }
 return {season,day,missing,teams:sides.map(s=>s.name),matches};
}
