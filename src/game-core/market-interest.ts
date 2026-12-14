import {athleteAge} from './development.ts';
import {hashSeed,type Season} from './competitions.ts';
import {roles,type Mode} from './attributes.ts';
import {transferValue,type SaleOption} from './market.ts';
import {terms,type Player} from './recruitment.ts';
import type {WorldCatalog} from './world.ts';
import {managementBase,managementObjective,type ManagementPlan} from './ai-management.ts';

type MarketLimits={
 interval:number; // Dias entre rodadas do mercado. Inteiro positivo.
 club:number; // Limite de propostas por clube na janela.
 athlete:number; // Limite de propostas por atleta na janela.
 window:number; // Dias de histórico para contar propostas recentes.
 repeat:number; // Dias até repetir uma abordagem para o mesmo atleta.
 refused:number; // Dias até repetir uma abordagem recusada.
 expires:number; // Dias para expirar uma proposta.
};
export const marketLimits:Readonly<MarketLimits>={interval:7,club:2,athlete:2,window:30,repeat:35,refused:60,expires:14};
// Dias de contrato, idade em anos e multiplicadores sobre interesse ou valor de transferência.
export const marketTuning={
 shortContractDays:90,developmentAge:23,academyInterest:1.25,shortContractInterest:1.25,
 shortContractPrice:.82,pressurePrice:.88,careerOffer:.8,rivalOfferCeiling:1.15,
} as const;
export type Evidence={games:number;impact:number;priorGames?:number};
type ObservedPlayer=Pick<Player,'id'|'mode'|'role'|'overall'|'birthDay'|'estimateLow'|'organization'> & Pick<Partial<Player>,'rankedPerformance'>;
export function marketInterest(player:ObservedPlayer,buyer:{reputation:number;academy:boolean},incumbent:number|undefined,day:number,evidence:Evidence={games:0,impact:0},listed=false,remaining?:number){
 const rankedExposure=(player.rankedPerformance?.points??0)>=1900;
 const recognized=(evidence.priorGames??0)>0||rankedExposure;
 const observed=evidence.games>0||recognized?player.overall:player.estimateLow??Math.min(player.overall,45);
 if(incumbent!==undefined&&observed<incumbent+3)return 0;
 if(observed>buyer.reputation+25||observed<buyer.reputation-32)return 0;
 const age=athleteAge(player.birthDay,day);
 const known=evidence.games>0?Math.min(0.48,0.14+evidence.games*0.035+Math.max(-2,Math.min(2,evidence.impact))*0.035):recognized?0.15:player.estimateLow!==null?0.10:0.015;
 const fit=incumbent===undefined?1:0.65;
 const development=buyer.academy&&age<=marketTuning.developmentAge?marketTuning.academyInterest:1;
 const contract=remaining!==undefined&&remaining<=marketTuning.shortContractDays?marketTuning.shortContractInterest:1;
 return Math.min(.85,(known+(listed?.24:0))*fit*development*contract);
}

export function competitiveEvidence(season:Season|undefined,day:number){
 const records=new Map<number,Evidence>();
 for(const edition of season?.editions??[])for(const fixture of edition.fixtures){
   const result=fixture.result;
   if(!result||result.completedDay>day)continue;
   const appearances=new Map<number,number>();
   for(const map of result.maps)for(const stat of map.stats){
     const impact=stat.kills+stat.assists*.35-stat.deaths;
     appearances.set(stat.playerId,Math.max(appearances.get(stat.playerId)??-Infinity,impact));
   }
   for(const [id,impact] of appearances){
     const row=records.get(id)??{games:0,impact:0};
     if(result.completedDay<day-120)records.set(id,{...row,priorGames:(row.priorGames??0)+1});
     else records.set(id,{...row,games:row.games+1,impact:(row.impact*row.games+impact)/(row.games+1)});
   }
 }
 return records;
}

export const resaleCooldown=120;
export type Approach=SaleOption&{playerId:number;seller:string;role:string;day:number;expires:number;state:'open'|'declined'|'signed'|'expired';
 profile?:ManagementPlan['profile'];decision?:'preco'|'elenco'|'orcamento'|'vinculo';contractEnd?:number;salary?:number};
export type RivalMarket={plans:ReadonlyMap<string,ManagementPlan>;accounts:ReadonlyMap<string,{balance:number;arrears:number;payroll:number}>};
export function marketManagement(rivals:RivalMarket,catalog:WorldCatalog,players:Player[]){
 const plans=new Map(rivals.plans),teams=new Map<string,{tier:number;academy:boolean}>();
 const roster=new Map<string,{total:number;size:number}>();
 for(const team of catalog.teams){
   const existing=teams.get(team.organization);
   teams.set(team.organization,{tier:Math.min(existing?.tier??Infinity,team.tier),academy:team.academy||!!existing?.academy});
 }
 for(const player of players){
   if(!player.organization||!player.team||player.status||plans.has(player.organization))continue;
   const group=roster.get(player.organization)??{total:0,size:0};
   group.total+=player.overall;group.size++;roster.set(player.organization,group);
 }
 for(const {id,reputation} of catalog.organizations){
   const team=teams.get(id),account=rivals.accounts.get(id);
   if(plans.has(id)||!team||!account)continue;
   const group=roster.get(id),openingOverall=group?Math.round(group.total/group.size):null;
   const base=managementBase(id,team.tier,reputation,team.academy);
   const strained=account.arrears>0||account.payroll>0&&account.balance<account.payroll;
   const profile=strained?'reconstrucao':base;
   const objective=managementObjective(profile,strained,team.tier,reputation,openingOverall);
   plans.set(id,{season:0,base,profile,objective,tier:team.tier,openingOverall,misses:0});
 }
 return plans;
}

export function rivalAskingPrice(player:Player,cover:Player[],day:number,plan?:ManagementPlan,seller?:{balance:number;arrears:number;payroll:number}){
 const replacement=cover.filter(other=>other.role===player.role).reduce((best,other)=>Math.max(best,other.overall),0);
 if(!replacement||plan?.objective==='titulo'&&player.overall>replacement+2)return undefined;
 const remaining=player.aiContractEnd===undefined?undefined:player.aiContractEnd-day;
 if(remaining!==undefined&&remaining<0)return undefined;
 const surplus=replacement>=player.overall;
 const pressure=plan?.profile==='reconstrucao'||(seller?.arrears??0)>0;
 const scarcity=surplus?.56:player.overall-replacement<=4?.79:1.10;
 const term=remaining!==undefined&&remaining<=marketTuning.shortContractDays?marketTuning.shortContractPrice:1;
 return Math.max(100,Math.round(transferValue(player)*scarcity*term*(pressure?marketTuning.pressurePrice:1)/100)*100);
}
export const approachSchema=`
CREATE TABLE IF NOT EXISTS web_ai_market_days(career_id TEXT NOT NULL REFERENCES careers(id) ON DELETE CASCADE,day INTEGER NOT NULL,PRIMARY KEY(career_id,day));
CREATE TABLE IF NOT EXISTS web_ai_approaches(career_id TEXT NOT NULL REFERENCES careers(id) ON DELETE CASCADE,day INTEGER NOT NULL,buyer TEXT NOT NULL,player_id INTEGER NOT NULL,data TEXT NOT NULL,PRIMARY KEY(career_id,day,buyer,player_id));
CREATE INDEX IF NOT EXISTS web_ai_approach_recent ON web_ai_approaches(career_id,day);
`;

export function marketApproaches(players:Player[],catalog:WorldCatalog,owners:ReadonlyMap<number,number>,evidence:ReadonlyMap<number,Evidence>,history:Approach[],seed:number,day:number,affordable:(org:string,player:Player,fee:number)=>boolean,limits=marketLimits,blocked:ReadonlySet<number>=new Set(),rivals?:RivalMarket):Approach[]{
 const roleKey=(mode:string,role:string)=>mode+':'+role;
 const slots=new Map<string,number>();
 const depth=new Map<string,number>();
 const pool=new Map<string,Player[]>();
 const teamPlayers=new Map<string,Player[]>();
 for(const player of players){
   if(player.status)continue;
   if(player.team&&!owners.has(player.id)){
     const roster=teamPlayers.get(player.team)??[];roster.push(player);teamPlayers.set(player.team,roster);
     const key=player.team+':'+player.role;
     depth.set(key,(depth.get(key)??0)+1);
     slots.set(key,Math.max(slots.get(key)??0,player.overall));
   }
   if(blocked.has(player.id)||(!player.organization&&!owners.has(player.id)))continue;
   const key=roleKey(player.mode,player.role);
   const list=pool.get(key)??[];
   list.push(player);pool.set(key,list);
 }
 for(const list of pool.values())list.sort((a,b)=>a.id-b.id);
 const organizations=new Map(catalog.organizations.map(org=>[org.id,org]));
 const leagues=new Map(catalog.leagues.map(league=>[league.id,league.discipline]));
 const result:Approach[]=[];
 const historyByClub=new Map<string,Approach[]>();
 const historyByPlayer=new Map<number,Approach[]>();
 for(const previous of history){
   const club=historyByClub.get(previous.organization)??[];club.push(previous);historyByClub.set(previous.organization,club);
   const athlete=historyByPlayer.get(previous.playerId)??[];athlete.push(previous);historyByPlayer.set(previous.playerId,athlete);
 }
 const count=(list:Approach[])=>list.filter(row=>row.day>day-limits.window).length;
 // Todas as propostas deste ciclo usam o mesmo elenco. A efetivação revalida o vendedor após cada venda.
 const valuations=new Map<number,{asking:number|undefined;surplus:boolean}>();
 const clubs=new Set<string>();
 const athletes=new Set<number>();
 for(const team of catalog.teams){
   const buyer=organizations.get(team.organization);
   const mode=leagues.get(team.league) as Mode|undefined;
   const recent=historyByClub.get(team.organization)??[];
   if(!buyer||!mode||clubs.has(buyer.id)||count(recent)>=limits.club||rivals?.accounts.get(buyer.id)?.arrears)continue;
   const plan=rivals?.plans.get(buyer.id);
   if(hashSeed(seed+':market:'+day+':'+team.id)%100>=6)continue;
   const squad=teamPlayers.get(team.id)??[];
   const position=(role:string)=>slots.get(team.id+':'+role);
   const bestSlot=Math.max(0,...roles[mode].map(role=>position(role)??0));
   const needsByRole=new Map(roles[mode].map(role=>{
     const starter=squad.filter(p=>p.role===role).sort((a,b)=>b.overall-a.overall)[0];
     if(!starter)return [role,100];
     const observed=evidence.get(starter.id);
     return [role,Math.max(0,bestSlot-starter.overall-4)+(plan?.review?.weakRoles?.includes(role)?6:0)+
       (starter.aiContractEnd!==undefined&&starter.aiContractEnd-day<=90?5:0)+
       (athleteAge(starter.birthDay,day)>=30?3:0)+(observed&&observed.games>=3&&observed.impact< -2?3:0)+
       ((depth.get(team.id+':'+role)??0)<2?3:0)];
   }));
   const need=(role:string)=>needsByRole.get(role)??0;
   const needs=roles[mode].filter(role=>(rivals?need(role)>0&&(depth.get(team.id+':'+role)??0)<3:(depth.get(team.id+':'+role)??0)<2)&&
     !recent.some(row=>row.team===team.id&&row.role===role&&row.state==='open'&&row.expires>=day))
     .sort((a,b)=>rivals?need(b)-need(a):(depth.get(team.id+':'+a)??0)-(depth.get(team.id+':'+b)??0));
   for(const role of needs){
     const incumbent=slots.get(team.id+':'+role);
     const candidates=pool.get(roleKey(mode,role))??[];
     const start=hashSeed(seed+':'+day+':'+team.id+':'+role)%candidates.length;
     let best:{player:Player;interest:number;seller:string;fee:number;value:number}|undefined;
     for(let offset=0;offset<Math.min(rivals?96:24,candidates.length);offset++){
       const player=candidates[(start+offset)%candidates.length];
       const seller=owners.has(player.id)?'career':player.organization!;
       if(seller===buyer.id||athletes.has(player.id))continue;
       const prior=historyByPlayer.get(player.id)??[];
       if(rivals&&(day-(player.aiTransferredOn??-Infinity)<resaleCooldown||
         player.aiTransferFrom===buyer.id&&day-(player.aiTransferredOn??-Infinity)<terms(player.overall).days||
         prior.some(row=>row.state==='signed'&&day-row.day<resaleCooldown)))continue;
       if(count(prior)>=limits.athlete||prior.some(row=>row.state==='open'&&row.expires>=day))continue;
       if(prior.some(row=>row.organization===buyer.id&&day-row.day<(row.state==='declined'?limits.refused:limits.repeat)))continue;
       const rival=rivals&&seller!=='career';
       let valuation=valuations.get(player.id);
       if(rival&&!valuation){
         const cover=(teamPlayers.get(player.team??'')??[]).filter(other=>other.id!==player.id&&!blocked.has(other.id));
         valuation={asking:rivalAskingPrice(player,cover,day,rivals.plans.get(seller),rivals.accounts.get(seller)),
           surplus:cover.some(other=>other.role===player.role&&other.overall>=player.overall)};
         valuations.set(player.id,valuation);
       }
       const asking=valuation?.asking;
       if(rival&&(!rivals.accounts.has(seller)||asking===undefined))continue;
       const age=athleteAge(player.birthDay,day),observed=evidence.get(player.id);
       const succession=rival&&incumbent!==undefined&&need(role)>=5&&age<=marketTuning.developmentAge&&
         (plan?.profile==='formadora'||plan?.profile==='reconstrucao');
       const thin=(depth.get(team.id+':'+role)??0)===1;
       const floor=rival&&incumbent!==undefined&&(succession||thin)?incumbent-6:incumbent;
       const interest=marketInterest(player,{reputation:buyer.reputation,academy:team.academy||plan?.profile==='formadora'},floor,day,observed,
         valuation?.surplus??false,owners.get(player.id)??(player.aiContractEnd===undefined?undefined:player.aiContractEnd-day));
       if(!interest)continue;
       const fee=rival?Math.min(Math.round(transferValue(player)*marketTuning.rivalOfferCeiling/100)*100,asking!):Math.round(transferValue(player)*marketTuning.careerOffer/100)*100;
       const fit=!rival?0:plan?.profile==='formadora'?Math.max(0,marketTuning.developmentAge+1-age)*.035:
         plan?.profile==='competitiva'?Math.max(0,(observed?.games??0))*.007:
         plan?.profile==='investidora'?Math.max(0,player.overall-(incumbent??buyer.reputation))*.012:
         plan?.profile==='reconstrucao'?Math.max(0,marketTuning.developmentAge+1-age)*.02-terms(player.overall).salary/100_000_000:0;
       const value=interest+fit-(rival?fee/Math.max(rivals.accounts.get(buyer.id)?.balance??1,1)*.15:0);
       if(value>(best?.value??0)&&affordable(buyer.id,player,fee))best={player,interest,seller,fee,value};
     }
     if(!best||hashSeed(seed+':bid:'+day+':'+team.id+':'+role)%10000>=best.interest*10000)continue;
     result.push({organization:buyer.id,team:team.id,playerId:best.player.id,seller:best.seller,role,
       name:team.name,fee:best.fee,day,expires:day+(incumbent===undefined?Math.min(7,limits.expires):limits.expires),state:'open',...(plan?{profile:plan.profile}:{})});
     clubs.add(buyer.id);athletes.add(best.player.id);break;
   }
 }
 return result;
}
