import {aiFinanceProfile} from './ai-finance.ts';
import {athleteAge} from './development.ts';
import {terms,type Player} from './recruitment.ts';
import {roles} from './attributes.ts';
import type {Season} from './competitions.ts';
import type {WorldCatalog} from './world.ts';

type Bind=(string|number)[];
type All=(sql:string,bind:Bind)=>Record<string,unknown>[];
type Run=(sql:string,bind:Bind)=>void;
type Profile='formadora'|'competitiva'|'equilibrada'|'investidora'|'reconstrucao';
type Objective='estabilizar'|'permanecer'|'crescer'|'titulo';
type Review={season:number;achieved:boolean|null;titles:number;wins:number;played:number;placement:number|null;
 balance:number;arrears:number;overallChange:number|null;weakRoles:string[]};
export type ManagementPlan={season:number;base:Exclude<Profile,'reconstrucao'>;profile:Profile;objective:Objective;
 tier:number;openingOverall:number|null;misses:number;review?:Review};
export type CandidateScore=(organization:string,player:Player,day:number)=>number;
export function managementBase(org:string,tier:number,reputation:number,academy:boolean):ManagementPlan['base']{
 return academy?'formadora':tier===1&&reputation>=70?'competitiva':
   aiFinanceProfile(org,0,0)==='Investidora'?'investidora':'equilibrada';
}
export function managementObjective(profile:Profile,strained:boolean,tier:number,reputation:number,overall:number|null,previousTitle=false):Objective{
 return strained?'estabilizar':profile==='reconstrucao'?'permanecer':
   tier===1&&(overall??0)>=65&&(reputation>=75||previousTitle)?'titulo':
   tier===1||reputation>=45&&(overall??0)>=55?'crescer':'permanecer';
}

export const managementSchema=`CREATE TABLE IF NOT EXISTS web_ai_management (
 career_id TEXT NOT NULL REFERENCES careers(id) ON DELETE CASCADE,
 organization TEXT NOT NULL,data TEXT NOT NULL CHECK(json_valid(data)),PRIMARY KEY(career_id,organization)
);`;

export function managementPlans(all:All,careerId:string){
 return new Map(all('SELECT organization,data FROM web_ai_management WHERE career_id=?',[careerId])
   .map(row=>[String(row.organization),JSON.parse(String(row.data)) as ManagementPlan]));
}

function rosters(players:Player[]){
 const index=new Map<string,Player[]>();
 for(const player of players){
   if(!player.organization||!player.team||player.status)continue;
   const roster=index.get(player.team)??[];
   roster.push(player);index.set(player.team,roster);
 }
 return index;
}

function average(players:Player[]){
 return players.length?Math.round(players.reduce((sum,player)=>sum+player.overall,0)/players.length):null;
}

function participants(season:Season,catalog:WorldCatalog){
 const tiers=new Map(catalog.teams.map(team=>[team.id,team.tier]));
 const index=new Map<string,{team:string;edition:string;tier:number;reputation:number;international:boolean}>();
 for(const edition of season.editions){
   if(edition.key===season.pyramid?.playIn)continue;
   for(const team of edition.participants){
     if(team.organization==='career')continue;
     const tier=edition.key===season.pyramid?.elite?1:edition.key===season.pyramid?.access?2:tiers.get(team.id)??3;
     const international=edition.prestige==='Major'||edition.prestige==='Internacional';
     const prior=index.get(team.organization);
     if(!prior||Number(international)<Number(prior.international)||international===prior.international&&tier<prior.tier)
       index.set(team.organization,{team:team.id,edition:edition.id,tier,reputation:team.reputation,international});
   }
 }
 return index;
}

function finance(all:All,id:string){
 return new Map(all('SELECT organization,balance,payroll,arrears FROM web_ai_finances WHERE career_id=?',[id])
   .map(row=>[String(row.organization),{balance:Number(row.balance),payroll:Number(row.payroll),arrears:Number(row.arrears)}]));
}

function save(run:Run,id:string,organization:string,plan:ManagementPlan){
 run('INSERT INTO web_ai_management VALUES(?,?,?) ON CONFLICT(career_id,organization) DO UPDATE SET data=excluded.data',
   [id,organization,JSON.stringify(plan)]);
}

export function reviewManagement(run:Run,all:All,id:string,season:Season,catalog:WorldCatalog,players:Player[]){
 if(!season.editions.length||season.editions.some(edition=>!edition.champion))return;
 const plans=[...managementPlans(all,id)].filter(([,plan])=>plan.season===season.number&&plan.review?.season!==season.number);
 if(!plans.length)return;
 const accounts=finance(all,id),teams=participants(season,catalog),squads=rosters(players);
 for(const [org,plan] of plans){
   const primary=teams.get(org);
   if(!primary)continue;
   const squad=squads.get(primary.team)??[];
   const account=accounts.get(org)??{balance:0,payroll:0,arrears:0};
   const closingOverall=average(squad);
   const mainEvent=season.editions.find(event=>event.id===primary.edition)!;
   const weakRoles=roles[mainEvent.mode].filter(role=>!squad.some(athlete=>athlete.role===role&&athlete.overall>=(closingOverall??0)-7));
   let titles=0,wins=0,played=0,placement:number|null=null,eventSize=0;
   for(const event of season.editions){
     if(event.key===season.pyramid?.playIn)continue;
     const ids=new Set(event.participants.filter(team=>team.organization===org).map(team=>team.id));
     if(event.champion&&ids.has(event.champion))titles++;
     for(const fixture of event.fixtures){
       if(!fixture.result||!ids.has(fixture.home)&&!ids.has(fixture.away))continue;
       played++;if(ids.has(fixture.result.winner))wins++;
     }
     const finish=event.finalOrder.indexOf(primary.team)+1;
     if(finish&&event.id===primary.edition){
       placement=finish;eventSize=event.participants.length;
     }
   }
   const playIn=season.editions.find(event=>event.key===season.pyramid?.playIn&&event.participants.some(team=>team.id===primary.team));
   const remained=mainEvent.key===season.pyramid?.elite
     ?placement!==eventSize&&(!playIn||playIn.champion===primary.team)
     :placement!==eventSize||eventSize<3;
   const achieved=plan.objective==='estabilizar'?account.arrears===0:
     plan.objective==='titulo'?titles>0:placement===null?null:
     plan.objective==='crescer'?placement<=Math.ceil(eventSize/2):remained;
   const review={season:season.number,achieved,titles,wins,played,placement,balance:account.balance,arrears:account.arrears,
     overallChange:closingOverall===null||plan.openingOverall===null?null:closingOverall-plan.openingOverall,weakRoles};
   const next={...plan,review,misses:achieved===false?plan.misses+1:achieved===true?0:plan.misses};
   save(run,id,org,next);
 }
}

export function planManagement(run:Run,all:All,id:string,season:Season,catalog:WorldCatalog,players:Player[],prior?:Season){
 const plans=managementPlans(all,id),accounts=finance(all,id),squads=rosters(players);
 const academy=new Set(catalog.teams.filter(team=>team.academy).map(team=>team.organization));
 const recentChampions=new Set(prior?.editions.filter(event=>event.key!==prior.pyramid?.playIn)
   .flatMap(event=>event.participants.filter(team=>team.id===event.champion).map(team=>team.organization)));
 for(const [org,team] of participants(season,catalog)){
   const previous=plans.get(org),recent=previous?.review?.season===season.number-1?previous.review:undefined;
   const account=accounts.get(org)??{balance:0,payroll:0,arrears:0};
   const openingOverall=average(squads.get(team.team)??[]);
   const financiallyStrained=account.arrears>0||account.payroll>0&&account.balance<account.payroll;
   const base=previous?.base??managementBase(org,team.tier,team.reputation,academy.has(org));
   const misses=recent?previous!.misses:0;
   const profile=financiallyStrained||misses>=2?'reconstrucao':base;
   const objective=managementObjective(profile,financiallyStrained,team.tier,team.reputation,openingOverall,recentChampions.has(org)||!!recent?.titles);
   save(run,id,org,{season:season.number,base,profile,objective,tier:team.tier,openingOverall,misses,...(recent?{review:recent}:{})});
 }
}

export function managementCandidateScore(plans:ReadonlyMap<string,ManagementPlan>):CandidateScore{
 const candidates=new WeakMap<Player,{day:number;age:number;cost:number}>();
 return (org,player,day)=>{
   const plan=plans.get(org);
   if(!plan)return 0;
   let candidate=candidates.get(player);
   if(candidate?.day!==day){
     candidate={day,age:athleteAge(player.birthDay,day),cost:terms(player.overall).salary/500_000};
     candidates.set(player,candidate);
   }
   const {age,cost}=candidate;
   const priority=plan.review?.weakRoles?.includes(player.role)?Math.max(0,player.overall-45)*.10:0;
   const preference=plan.profile==='formadora'?Math.max(0,25-age)*1.8:
     plan.profile==='competitiva'?Math.min(9,Math.max(0,age-20))*1.3+player.overall*.08:
     plan.profile==='reconstrucao'?Math.max(0,26-age)*.7-cost*1.4:
     plan.profile==='investidora'?player.overall*.22-cost*.2:0;
   return priority+preference+(plan.objective==='estabilizar'?-cost:0);
 };
}
