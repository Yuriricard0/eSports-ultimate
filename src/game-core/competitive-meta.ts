import type {MatchResult,MatchSide} from './matches.ts';
import type {Player} from './recruitment.ts';
import {countryRegions} from './countries.ts';
import {mapAffinity,type Strategy,type TacticalMap} from './match-tactics.ts';
import {bounds,champions,mix,type Release,type Champion,type Rulebook} from './patches.ts';

export type Experience={xp:number;games:number;wins:number;official?:number};
export type Proficiency={focus?:string;pool?:Record<string,Experience>;quarter?:number;practice?:number};
export type RegionForm=Record<string,Record<string,number>>;
export type Pick={playerId:number;champion:Champion;mastery:number;side:number;bonus:number};
export type TeamMeta={region:string;adaptation:number;composition:string;edge:number};
export type CompetitiveRecord={official?:boolean;patch:Release;teams:TeamMeta[];picks:Pick[];bans:string[];vetoes:string[];firstVeto?:number;familiarity:number[]};
export type MetaOptions={rules?:Rulebook;trends?:RegionForm;ban?:string;veto?:string;vetoes?:string[];firstVeto?:number};
export const regionOf=(team:MatchSide)=>team.region??countryRegions[team.lineup[0]?.player.country]??'Global';
export function mastery(p:{id:number;proficiency?:Proficiency},key:string){
 const base=32+mix(p.id+'/'+key)%53;
 return bounds(base+(p.proficiency?.pool?.[key]?.xp??0));
}
export function individualPool(player:Player,rules:Rulebook){
 return (player.mode==='MOBA'?rules.catalog.filter(c=>c.role===player.role):rules.maps).map(c=>{
   const xp=player.proficiency?.pool?.[c.id];
   return {id:c.id,name:c.name,skill:mastery(player,c.id),official:xp?.official??0,games:xp?.games??0,wins:xp?.wins??0};
 }).sort((a,b)=>b.skill-a.skill||b.games-a.games);
}
const styleSkills:Record<string,string>={early:'laning',teamfight:'teamfights',side:'map',objectives:'objectives',scaling:'consistency',
 rush:'movement',picks:'angles',execution:'execution',control:'utility',reactive:'reading'};
export function adaptation(p:Player,patch:Release,day:number){
 const trained=p.proficiency?.quarter===patch.quarter?p.proficiency.practice??0:0;
 const ease=p.attributes[patch.mode.toLowerCase()+'_adaptation']??p.attributes[patch.mode.toLowerCase()+'_reading']??50;
 const style=p.attributes[patch.mode.toLowerCase()+'_'+styleSkills[patch.favored]]??50;
 const changes=patch.mode==='MOBA'?champions.filter(c=>c.role===p.role&&patch.boost[c.id]).map(c=>c.id):patch.rotation;
 const exposure=changes.reduce((n,key)=>n+Number(mastery(p,key)>=70),0);
 const shock=patch.day===patch.start?0:Math.max(0,8-(day-patch.day));
 return bounds(Math.round(31+ease*.16+style*.06+Math.min(10,exposure*2)+Math.min(36,Math.max(0,day-patch.start)*.52)+trained-shock));
}
function develop(p:Player,patch:Release,key:string|undefined,win?:boolean,official=false):Player{
 const old=p.proficiency??{},match=win!==undefined;
 const quarter=Math.max(patch.quarter,old.quarter??0);
 const practice=quarter!==patch.quarter?old.practice??0:Math.min(40,(old.quarter===quarter?old.practice??0:0)+(match?3:2));
 if(!key)return {...p,proficiency:{...old,quarter,practice}};
 const prev=old.pool?.[key]??{xp:0,games:0,wins:0};
 const progress={xp:Math.min(68,prev.xp+(match?2:1)),games:prev.games+Number(match),wins:prev.wins+Number(!!win),official:(prev.official??0)+Number(official)};
 return {...p,proficiency:{...old,quarter,practice,pool:{...old.pool,[key]:progress}}};
}
export function practiceMeta(p:Player,rules:Rulebook){
 const items=individualPool(p,rules);
 const target=items.find(c=>c.id===p.proficiency?.focus)??items.find(c=>c.skill<100);
 return develop(p,rules.patch,target?.id);
}
export function learnMatch(p:Player,result:MatchResult){
 if(!result.meta)return p;
 const stat=result.stats.find(s=>s.playerId===p.id);
 if(!stat)return p;
 const pick=result.meta.picks.find(c=>c.playerId===p.id);
 return develop(p,result.meta.patch,pick?.champion.id??result.mapId,stat.team===result.winner,result.meta.official);
}
function preference(form:RegionForm,region:string,key:string){
 return bounds((form[region]?.[key]??0)*.55+(form.global?.[key]??0)*.22,-3,4);
}
export function observeRegion(form:RegionForm,result:MatchResult,international:boolean){
 const meta=result.meta;
 if(!meta)return;
 for(const [i,team] of meta.teams.entries()){
   const keys=[result.strategies?.[i],result.mapId,team.composition,...meta.picks.filter(p=>p.side===i).map(p=>p.champion.id)];
   for(const group of international?[team.region,'global']:[team.region]){
     const row=form[group]??={};
     for(const key of keys)if(key)row[key]=bounds((row[key]??0)*.9+(result.winner===i?2:-1),-9,10);
   }
 }
}
export function regionalStrategy(team:MatchSide,base:Strategy,options:MetaOptions,seed:number){
 const patch=options.rules!.patch,region=regionOf(team);
 const strategies=patch.mode==='MOBA'?['early','teamfight','side','objectives','scaling']:['rush','picks','execution','control','reactive'];
 const weight=(s:string)=>preference(options.trends??{},region,s)+(s===patch.favored?1:0)+(mix(region+s)%6)*.45;
 const favorite=strategies.sort((a,b)=>weight(b)-weight(a))[0] as Strategy;
 return mix(team.id+seed)%100<32+weight(favorite)*4?favorite:base;
}
export function mapOrder(teams:MatchSide[],rules:Rulebook,bestOf:number,seed:number,options:MetaOptions){
 const pool=rules.maps.slice(),vetoes:string[]=[];
 const rank=(m:TacticalMap,t:MatchSide)=>mapAffinity(t,m)+preference(options.trends??{},regionOf(t),m.id)
   +t.lineup.reduce((sum,s)=>sum+mastery(s.player,m.id),0)/50+mix(seed+m.id+t.id)%31/10;
 const first=teams.findIndex(t=>t.id.startsWith('career'));
 while(pool.length>bestOf){
   const side=teams[(Math.max(0,first)+vetoes.length)%2];
   const choice=side.id.startsWith('career')&&pool.find(m=>m.id===options.veto);
   const removed=choice||pool.slice().sort((a,b)=>rank(a,side)-rank(b,side))[0];
   vetoes.push(removed.id);pool.splice(pool.indexOf(removed),1);
 }
 const maps:TacticalMap[]=[];
 while(pool.length){
   const t=teams[maps.length%2];
   maps.push(pool.sort((a,b)=>rank(b,t)-rank(a,t)).shift()!);
 }
 return {maps,vetoes,firstVeto:Math.max(0,first)};
}
const stylePlan:Record<string,string>={early:'Incursão',teamfight:'Vanguarda',side:'Cerco',objectives:'Controle',scaling:'Precisão',balanced:'Proteção'};
export function planMatch(teams:MatchSide[],strategies:Strategy[],day:number,seed:number,options:MetaOptions,map?:TacticalMap):CompetitiveRecord{
 const {patch,catalog}=options.rules!,form=options.trends??{};
 const picks:Pick[]=[],bans:string[]=[],used=new Set<string>();
 const familiarity=teams.flatMap(t=>t.lineup.map(s=>adaptation(s.player,patch,day)));
 const summaries=teams.map((team,i)=>{
   const region=regionOf(team);
   const adaptation=Math.round(familiarity.slice(i*5,i*5+5).reduce((a,b)=>a+b,0)/5);
   const edge=(adaptation-60)/23+(strategies[i]===patch.favored?.7:0)+preference(form,region,strategies[i])*.18;
   return {region,adaptation,composition:'',edge};
 });
 if(map){
   teams.forEach((team,i)=>{
     const skill=team.lineup.reduce((sum,s)=>sum+mastery(s.player,map.id),0)/5;
     summaries[i].edge+=(skill-60)*.05+preference(form,summaries[i].region,map.id)*.25;
   });
 }else{
   const first=options.ban&&teams[1].id.startsWith('career')?1:0;
   for(const i of [first,1-first]){
     const t=teams[i];
     const rival=teams[1-i];
     const danger=(c:Champion)=>{
       const athlete=rival.lineup.find(s=>s.role===c.role)!.player;
       const record=athlete.proficiency?.pool?.[c.id];
       return mastery(athlete,c.id)+Math.min(15,(record?.wins??0)*2)+(patch.boost[c.id]??0)*2+mix(seed+c.id+t.id)%7;
     };
     const choices=catalog.filter(c=>!used.has(c.id));
     const ban=(t.id.startsWith('career')&&choices.find(c=>c.id===options.ban))||choices.sort((a,b)=>danger(b)-danger(a))[0];
     bans[i]=ban.id;used.add(ban.id);
   }
   for(let turn=0;turn<10;turn++){
     const side=(turn+Math.floor(turn/2)+(seed>>>0)%2)%2;
     const team=teams[side],slot=team.lineup[Math.floor(turn/2)],p=slot.player;
     const friends=picks.filter(s=>s.side===side),region=summaries[side].region;
     const rival=picks.find(s=>s.side!==side&&s.champion.role===slot.role);
     const value=(c:Champion)=>{
       const missing=!friends.some(f=>f.champion.style===c.style);
       const counter=rival&&rival.champion.tempo>75&&c.control>80?4:0;
       const style=stylePlan[strategies[side]]===c.style?7:0;
       const affinity=(c.tempo*(p.attributes.moba_mechanics??50)+c.control*(p.attributes.moba_vision??50))/2200;
       return mastery(p,c.id)*.48+(patch.boost[c.id]??0)*1.6+preference(form,region,c.id)
         +(missing?5:0)+style+counter+affinity+(p.proficiency?.focus===c.id?12:0)+mix(seed+c.id+p.id)%7;
     };
     const champion=catalog.filter(c=>c.role===slot.role&&!used.has(c.id)).sort((a,b)=>value(b)-value(a))[0];
     used.add(champion.id);
     picks.push({champion,side,playerId:p.id,mastery:mastery(p,champion.id),bonus:patch.boost[champion.id]??0});
   }
   summaries.forEach((team,i)=>{
     const own=picks.filter(p=>p.side===i);
     const average=(metric:(c:Champion)=>number)=>own.reduce((sum,p)=>sum+metric(p.champion),0)/5;
     const comp=average(c=>c.tempo)>71?'Aceleração':average(c=>c.guard)>65?'Resistência':average(c=>c.control)>72?'Controle':'Combate aberto';
     const coverage=new Set(own.map(p=>p.champion.style)).size;
     team.composition=comp;
     team.edge+=own.reduce((sum,p)=>sum+(p.mastery-60)*.045+p.bonus*.43+Number(stylePlan[strategies[i]]===p.champion.style)*.8,0)/5
       +(coverage-3)*.45+preference(form,team.region,comp)*.14+(average(c=>c.power)-70)*.025;
   });
 }
 return structuredClone({patch,teams:summaries,picks,bans,vetoes:options.vetoes??[],firstVeto:options.firstVeto,familiarity});
}
export type RoundPurchase={start:number;cost:number;reward:number;end:number;kit:'Completo'|'Leve'|'Economia'};
export function buyRound(credits:number,strategy:Strategy,patch:Release){
 const {full,light}=patch.economy;
 const aggressive=strategy==='rush'||strategy==='picks';
 const cost=credits>=full?full:credits>=light&&(aggressive||credits>=light+600)?light:0;
 const kit:RoundPurchase['kit']=cost===full?'Completo':cost?'Leve':'Economia';
 return {start:credits,cost,reward:0,end:credits-cost,kit};
}
