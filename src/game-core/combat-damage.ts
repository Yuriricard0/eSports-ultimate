import type {MatchStat} from './matches.ts';

// Indices in MatchResult.stats keep the timeline compact in season saves.
export type Hit=[progress:number,source:number,target:number,damage:number];
export type Takedown={killer:number;victim:number;helpers:number[]};

export function resolveDamage(stats:MatchStat[],kills:Takedown[],seed:number,moba:boolean){
 const hits:Hit[]=[],health=stats.map(()=>100);
 // Independent of the match RNG so playback detail cannot change subsequent results.
 let state=seed>>>0;
 const roll=(range:number)=>{
   state=(Math.imul(state,1664525)+1013904223)>>>0;
   return Math.floor(state/4294967296*range);
 };
 const strike=(time:number,source:number,target:number,power:number)=>{
   const damage=Math.min(health[target]-1,power);
   if(damage<=0)return;
   health[target]-=damage;
   hits.push([time,source,target,damage]);
 };
 const participants=new Set(kills.flatMap(k=>[k.victim,k.killer,...k.helpers]));
 for(const i of participants){
   const enemies=[...participants].filter(j=>stats[j].team!==stats[i].team);
   const front=['entry','top','jungle'].includes(stats[i].role);
   const exchanges=1+roll(2)+Number(front);
   for(let n=0;n<exchanges;n++){
     const source=enemies[roll(enemies.length)];
     strike(6+n*14+roll(12),source,i,(moba?7:10)+roll(moba?13:18));
   }
 }
 const order=[...kills];
 for(let i=order.length-1;i>0;i--){
   const j=roll(i+1);
   [order[i],order[j]]=[order[j],order[i]];
 }
 // Schedule the last hit after its credited player's own eliminations.
 // Reciprocal trades can resolve on the same tick.
 const times=new Map(order.map((k,i)=>[k.victim,60+Math.floor((i+1)*40/order.length)]));
 for(let pass=0;pass<order.length;pass++){
   for(const {victim,killer} of order){
     if(times.has(killer))times.set(killer,Math.max(times.get(killer)!,times.get(victim)!));
   }
 }
 for(const {killer,victim,helpers} of order){
   for(const helper of helpers)strike(40+roll(14),helper,victim,5+roll(8));
   strike(50+roll(10),killer,victim,10+roll(17));
   hits.push([times.get(victim)!,killer,victim,health[victim]]);
   health[victim]=0;
 }
 hits.sort((a,b)=>a[0]-b[0]);
 return {hits,health};
}
