import {terms,type Player} from './recruitment.ts';
import type {WorldCatalog} from './world.ts';
type Bind=(string|number)[];
type Row=Record<string,unknown>;
type Run=(sql:string,bind:Bind)=>void;
type Read=(sql:string,bind:Bind)=>Row|undefined;
type All=(sql:string,bind:Bind)=>Row[];
type Wage=Pick<Player,'overall'|'aiContractSalary'>;
const salaryFor=(player:Wage)=>player.aiContractSalary??terms(player.overall).salary;

type CommercialProfile={reputation:number;payrollReference:number};
const reserveMonths={Conservadora:9,Equilibrada:7,Investidora:5,Reconstrução:7};
const purchaseReserves={Conservadora:1.8,Equilibrada:1.35,Investidora:1.05,Reconstrução:2};

export function aiCommercialProfiles(catalog:WorldCatalog){
 const profiles=new Map<string,CommercialProfile>(catalog.organizations.map(org=>[org.id,{reputation:org.reputation,payrollReference:0}]));
 for(const team of catalog.teams){
   const profile=profiles.get(team.organization);
   if(!profile)continue;
   const referenceRating=48+profile.reputation*.25+Math.max(0,4-team.tier)*2-(team.academy?6:0);
   profile.payrollReference+=5*terms(referenceRating).salary;
 }
 return profiles;
}

export function syncAiAccounts(run:Run,read:Read,all:All,careerId:string,players:Player[],organizations:string[],day:number){
 const payroll=new Map<string,number>();
 for(const player of players)if(player.organization&&!player.status)payroll.set(player.organization,(payroll.get(player.organization)??0)+salaryFor(player));
 for(const organization of new Set([...organizations,...payroll.keys()])){
   const monthly=payroll.get(organization)??0;
   run('INSERT OR IGNORE INTO web_ai_finances(career_id,organization,balance,last_day,payroll) VALUES(?,?,?,?,?)',[careerId,organization,Math.max(10000000,monthly*6),day,monthly]);
   run('UPDATE web_ai_finances SET payroll=? WHERE career_id=? AND organization=?',[monthly,careerId,organization]);
 }
 for(const award of all("SELECT * FROM web_competition_awards WHERE career_id=? AND organization<>'career'",[careerId])){
   creditAiPrize(run,read,careerId,String(award.organization),'award:'+award.season+':'+award.competition_id,Number(award.day),Number(award.prize));
 }
}
export function creditAiPrize(run:Run,read:Read,careerId:string,organization:string,key:string,day:number,amount:number){
 if(!read('SELECT 1 FROM web_ai_finances WHERE career_id=? AND organization=?',[careerId,organization])||read('SELECT 1 FROM web_ai_cash_events WHERE career_id=? AND event_key=?',[careerId,key]))return;
 run('INSERT INTO web_ai_cash_events VALUES(?,?,?,?,?,?)',[careerId,key,organization,day,amount,'Premiação de campeonato.']);
 run('UPDATE web_ai_finances SET balance=balance+? WHERE career_id=? AND organization=?',[amount,careerId,organization]);
}
export function payAiSalaries(run:Run,all:All,careerId:string,to:number,profiles?:ReturnType<typeof aiCommercialProfiles>){
 const awards=new Map(profiles?all(`SELECT organization,COUNT(*) titles FROM web_competition_awards
   WHERE career_id=? AND day>? AND day<? AND organization<>'career' GROUP BY organization`,[careerId,to-365,to])
   .map(row=>[String(row.organization),Number(row.titles)]):[]);
 for(const account of all('SELECT * FROM web_ai_finances WHERE career_id=? AND last_day<?',[careerId,to])){
   const organization=String(account.organization),payroll=Number(account.payroll),profile=profiles?.get(organization);
   let balance=Number(account.balance),arrears=Number(account.arrears);
   const record=(category:string,due:number,amount:number,description:string)=>{
     if(amount)run('INSERT INTO web_ai_cash_events VALUES(?,?,?,?,?,?)',[careerId,category+':'+organization+':'+due,organization,due,amount,description]);
   };
   for(let due=(Math.floor(Number(account.last_day)/30)+1)*30;due<=to;due+=30){
     let income=0;
     const reference=profile?.payrollReference??0;
     const policy=aiFinanceProfile(organization,balance,payroll);
     if(profile&&reference>0&&due===to){
       const eligible=Math.min(reference*1.45,Math.max(reference*.55,payroll));
       const sponsorship=Math.round(eligible*(.76+profile.reputation*.002+(arrears>0?.10:0)));
       const operations=Math.round(eligible*(.29+Math.min(.09,(awards.get(organization)??0)*.03)));
       record('sponsor',due,sponsorship,'Receita mensal de patrocínio do clube.');
       record('operations',due,operations,'Receita mensal de operação do clube.');
       income=sponsorship+operations;
       balance+=income;
     }
     const owed=payroll+arrears,payment=Math.min(balance,owed);balance-=payment;arrears=owed-payment;
     record('salary',due,-payment,'Pagamento de folha agregada.');
     if(income&&arrears===0){
       const surplus=Math.max(0,balance-reference*reserveMonths[policy]);
       const overhead=Math.min(balance,income,Math.round(income*.05+surplus*.10));
       balance-=overhead;
       record('overhead',due,-overhead,'Custos operacionais e reinvestimento do clube.');
     }
   }
   run('UPDATE web_ai_finances SET balance=?,arrears=?,last_day=? WHERE career_id=? AND organization=?',[balance,arrears,to,careerId,organization]);
 }
}
export function aiCanBuy(read:Read,careerId:string,organization:string,player:Pick<Player,'overall'>,fee:number,outgoing?:Wage){
 const account=read('SELECT balance,arrears,payroll,last_day FROM web_ai_finances WHERE career_id=? AND organization=?',[careerId,organization]);
 if(!account||Number(account.arrears)>0)return false;
 const payroll=Number(account.payroll),balance=Number(account.balance);
 const profile=aiFinanceProfile(organization,balance,payroll);
 const nextPayroll=Math.max(0,payroll-(outgoing?salaryFor(outgoing):0))+terms(player.overall).salary;
 if(balance<fee+Math.ceil(nextPayroll*purchaseReserves[profile]))return false;
 const due=Math.floor(Number(account.last_day)/30)*30;
 const income=Number(read('SELECT SUM(amount) income FROM web_ai_cash_events WHERE career_id=? AND event_key IN (?,?)',
   [careerId,'sponsor:'+organization+':'+due,'operations:'+organization+':'+due])?.income??0);
 return !income||nextPayroll<=payroll||nextPayroll<=income*.97;
}
export function aiFinanceProfile(organization:string,balance:number,payroll:number){
 if(payroll>0&&balance<payroll*2)return 'Reconstrução';
 const profiles=['Conservadora','Equilibrada','Investidora'] as const;
 const seed=[...organization].reduce((hash,char)=>(Math.imul(hash,31)+char.charCodeAt(0))>>>0,0);
 return profiles[seed%profiles.length];
}
export function aiPurchase(run:Run,read:Read,careerId:string,organization:string,player:Pick<Player,'id'|'overall'>,fee:number,day:number){
 if(!aiCanBuy(read,careerId,organization,player,fee))throw Error('O clube comprador não possui orçamento disponível.');
 run('UPDATE web_ai_finances SET balance=balance-?,payroll=payroll+? WHERE career_id=? AND organization=?',[fee,terms(player.overall).salary,careerId,organization]);
 const tenure=Number(read('SELECT start_day FROM web_contracts WHERE career_id=? AND player_id=? ORDER BY start_day DESC LIMIT 1',[careerId,player.id])?.start_day??0);
 run('INSERT INTO web_ai_cash_events VALUES(?,?,?,?,?,?)',[careerId,'purchase:'+organization+':'+player.id+':'+day+':'+tenure,organization,day,-fee,'Compra do atleta '+player.id+'.']);
}
export function aiHire(run:Run,read:Read,careerId:string,organization:string,player:Pick<Player,'id'|'overall'>,day:number,outgoing?:Wage){
 const cost=terms(player.overall);
 if(!aiCanBuy(read,careerId,organization,player,cost.bonus,outgoing))return false;
 run('UPDATE web_ai_finances SET balance=balance-?,payroll=MAX(0,payroll-?)+? WHERE career_id=? AND organization=?',
   [cost.bonus,outgoing?salaryFor(outgoing):0,cost.salary,careerId,organization]);
 run('INSERT INTO web_ai_cash_events VALUES(?,?,?,?,?,?)',[careerId,'hire:'+organization+':'+player.id+':'+day,organization,day,-cost.bonus,'Contratação livre do atleta '+player.id+'.']);return true;
}
export function aiReceiveTransfer(run:Run,careerId:string,organization:string,player:Wage&Pick<Player,'id'>,fee:number,key:string,day:number){
 run('UPDATE web_ai_finances SET balance=balance+?,payroll=MAX(0,payroll-?) WHERE career_id=? AND organization=?',[fee,salaryFor(player),careerId,organization]);
 run('INSERT INTO web_ai_cash_events VALUES(?,?,?,?,?,?)',[careerId,'transfer:'+key,organization,day,fee,'Venda do atleta '+player.id+'.']);
}
export function aiReleasePayroll(run:Run,careerId:string,organization:string,player:Wage){
 run('UPDATE web_ai_finances SET payroll=MAX(0,payroll-?) WHERE career_id=? AND organization=?',
   [salaryFor(player),careerId,organization]);
}
