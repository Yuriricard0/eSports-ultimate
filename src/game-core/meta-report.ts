import type {Rulebook,Release} from './patches.ts';
import type {Strategy} from './match-tactics.ts';
import type {TeamMeta} from './competitive-meta.ts';

export type Sample={day:number;edition:string;international:boolean;version:string;map?:string;teams:TeamMeta[];winner:number;
 strategies:Strategy[];picks:{id:string;name:string;side:number}[];bans:string[];firstVeto?:number;vetoes:string[]};
export type MetaState={rules:Rulebook;seasons:number[];number:number;releases:Release[];samples:Sample[]};
export type Count={uses:number;wins:number;bans:number;contested?:number};
export function report(samples:Sample[],region:string,version:string){
 const heroes=new Map<string,Count>(),plans=new Map<string,Count>(),maps=new Map<string,Count>(),compositions=new Map<string,Count>();
 const count=(table:Map<string,Count>,key:string,won:boolean,ban=false)=>{
   if(!key)return;
   const row=table.get(key)??{uses:0,wins:0,bans:0};
   if(ban)row.bans++;
   else{row.uses++;row.wins+=Number(won);}
   table.set(key,row);
 };
 let games=0,international=0;
 for(const m of samples){
   if(version&&m.version!==version)continue;
   const includes=(i:number)=>!region||m.teams[i].region===region;
   if(!includes(0)&&!includes(1))continue;
   games++;
   if(m.international)international++;
   if(m.map){
     const contested=includes(0)!==includes(1);
     count(maps,m.map,contested&&includes(m.winner));
     const row=maps.get(m.map)!;
     row.contested=(row.contested??0)+Number(contested);
     for(const [i,id] of m.vetoes.entries()){
       if(!region||(m.firstVeto!==undefined&&includes((m.firstVeto+i)%2)))count(maps,id,false,true);
     }
   }
   for(const [i,team] of m.teams.entries())if(includes(i)){
     const win=m.winner===i;
     count(plans,m.strategies[i],win);
     count(compositions,team.composition,win);
     if(m.bans[i])count(heroes,m.bans[i],false,true);
     for(const p of m.picks)if(p.side===i)count(heroes,p.id,win);
   }
 }
 return {games,international,heroes,plans,maps,compositions};
}
