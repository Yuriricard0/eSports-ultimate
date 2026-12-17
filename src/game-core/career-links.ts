import type {Contract,Player} from './recruitment.ts';
import type {Season} from './competitions.ts';
import type {WorldCatalog} from './world.ts';
import {activeLoans,type Loan} from './loans.ts';
import {hasRivalContract} from './competition-registration.ts';

type Affiliation={organization?:string;team?:string;end?:number;salary?:number;manageable:boolean;loan?:boolean;academy?:boolean};

// Resolve the current sporting assignment, never the author's club in an old news item.
export function affiliation(player:Player,contracts:Contract[],day:number,catalog?:WorldCatalog,loans:Loan[]=[]):Affiliation{
 const none={manageable:false};
 if(player.status)return none;
 const owned=contracts.find(c=>c.player_id===player.id&&c.start_day<=day&&(!c.end_day||c.end_day>=day));
 if(owned)return {organization:'career',team:owned.academy?undefined:'career',academy:!!owned.academy,loan:!!owned.loan,
   end:owned.end_day||undefined,salary:owned.salary||undefined,manageable:!owned.loan&&!player.onLoan&&owned.salary>0&&owned.end_day>=day};
 if(!catalog)return none;
 if(player.onLoan){
   const loan=activeLoans(loans,day).find(l=>l.player_id===player.id);
   const team=loan&&catalog.teams.find(t=>t.id===loan.destination);
   if(!team||!catalog.organizations.some(o=>o.id===team.organization))return none;
   return {organization:team.organization,team:team.id,loan:true,end:loan!.end_day,manageable:false};
 }
 if(!hasRivalContract(player,day)||!player.organization||!catalog.organizations.some(o=>o.id===player.organization))return none;
 const team=catalog.teams.find(t=>t.id===player.team&&t.organization===player.organization);
 return {organization:player.organization,team:team?.id,academy:team?.academy,end:player.aiContractEnd,salary:player.aiContractSalary,manageable:false};
}

export function teamEditions(seasons:Season[],organization:string,team:string,mode:string){
 return seasons.flatMap(s=>s.editions.filter(e=>e.mode===mode&&e.participants.some(p=>p.id===team&&p.organization===organization))
   .map(e=>({id:e.id,season:s.number,year:s.year,name:e.name,finished:!!e.champion})));
}
