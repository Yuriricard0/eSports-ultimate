import type {Player} from './recruitment.ts';
import type {MatchResult} from './matches.ts';

// Stored once, on the smaller player ID. Only today's references are needed:
// results are immutable and committed in calendar order, in the same transaction.
export type Partnership=[series:number,lastDay:number,experience:number,references:string[]];
export type Partnerships=Record<string,Partnership>;
export function experience(row:Partnership|undefined,day:number){
 if(!row||row[1]>day)return 0;
 const idle=Math.max(0,day-row[1]-180);
 return row[2]*(.5+.5*Math.exp(-idle/730));
}
export function sharedRecord(a:Player,b:Player,day:number){
 if(a.mode!==b.mode||a.id===b.id)return;
 const [owner,peer]=a.id<b.id?[a,b]:[b,a];
 const row=owner.partnerships?.[owner.mode+':'+peer.id];
 return row&&row[1]<=day?row:undefined;
}
export function familiarityLevel(n:number){
 return n>=60?'Elevada':n>=30?'Consolidada':n>=10?'Desenvolvida':n>0?'Inicial':'Sem atuação conjunta';
}

export function recordPartnerships(players:Player[],maps:MatchResult[],ref:string,day:number){
 if(!maps.length)return players;
 const sides=maps.flatMap(map=>map.day===day?[0,1].map(team=>({mode:map.mode,
   ids:[...new Set(map.stats.filter(s=>s.team===team).map(s=>s.playerId))]})):[]);
 const needed=new Set(sides.flatMap(s=>s.ids));
 const available=new Map<number,Player>();
 for(const p of players)if(needed.has(p.id)&&p.status!=='retired')available.set(p.id,p);
 const updates=new Map<number,Partnerships>();
 for(const {mode,ids} of sides){
   const lineup=ids.filter(id=>available.get(id)?.mode===mode).sort((a,b)=>a-b);
   for(let i=0;i<lineup.length;i++)for(let j=i+1;j<lineup.length;j++){
     const id=lineup[i],key=mode+':'+lineup[j];
     const rows=updates.get(id)??available.get(id)!.partnerships;
     const old=rows?.[key];
     if(old&&(old[1]>day||old[1]===day&&old[3].includes(ref)))continue;
     const next=updates.get(id)??{...rows};
     const weight=Math.min(120,experience(old,day)+1);
     next[key]=[(old?.[0]??0)+1,day,Math.round(weight*10000)/10000,old?.[1]===day?[...old[3],ref]:[ref]];
     updates.set(id,next);
   }
 }
 return updates.size?players.map(p=>updates.has(p.id)?{...p,partnerships:updates.get(p.id)}:p):players;
}

// The market needs links to the user's roster for reinforcement previews.
export function rosterLinks(player:Player,owned:Set<number>){
 if(!player.partnerships||owned.has(player.id))return player.partnerships;
 const links=Object.entries(player.partnerships).filter(([key])=>owned.has(Number(key.split(':')[1])));
 return links.length?Object.fromEntries(links):undefined;
}
export function closestPartners(players:Player[],id:number,day:number){
 const player=players.find(p=>p.id===id);
 if(!player)return [];
 return players.flatMap(peer=>{
   const link=sharedRecord(player,peer,day);
   return link?[{id:peer.id,nickname:peer.nickname,role:peer.role,series:link[0],last:link[1],weight:experience(link,day)}]:[];
 }).sort((a,b)=>b.weight-a.weight||b.last-a.last||a.id-b.id).slice(0,5);
}
