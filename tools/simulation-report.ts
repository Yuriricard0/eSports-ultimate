import type {DatabaseSync} from 'node:sqlite';
import {athleteAge} from '../src/game-core/development.ts';
import type {Career} from '../src/game-core/career.ts';
import type {Season} from '../src/game-core/competitions.ts';
import type {CompetitionRankings} from '../src/game-core/competition-rankings.ts';
import type {Player} from '../src/game-core/recruitment.ts';
import type {WorldCatalog} from '../src/game-core/world.ts';
import type {Approach} from '../src/game-core/market-interest.ts';
import {roles} from '../src/game-core/attributes.ts';
import type {DynamicWorld} from '../src/game-core/dynamic-world.ts';
import {countryRegions} from '../src/game-core/countries.ts';

export type LabAlert={severity:'alerta'|'erro';code:string;detail:string};
export const thresholds={inflationRatio:1.5,storageGrowthRatio:2,minimumStorageGrowthBytes:8*1024*1024,retirementAge:40};
const distribution=(values:number[])=>{
 const sorted=values.slice().sort((a,b)=>a-b);
 return {count:sorted.length,min:sorted[0]??null,p10:sorted[Math.floor(sorted.length*.10)]??null,
   median:sorted[Math.floor(sorted.length/2)]??null,p90:sorted[Math.floor(sorted.length*.90)]??null,max:sorted.at(-1)??null};
};
const histogram=(values:number[],width:number)=>{
 const counts:Record<number,number>={};
 for(const value of values){const bin=Math.floor(value/width)*width;counts[bin]=(counts[bin]??0)+1;}
 return counts;
};

export function measureAiEconomy(db:DatabaseSync,careerId:string,from:number,previousDebt=new Set<string>()){
 const balances=db.prepare('SELECT organization,balance,arrears,payroll FROM web_ai_finances WHERE career_id=?').all(careerId);
 const cash=db.prepare(`SELECT substr(event_key,1,instr(event_key,':')-1) category,COUNT(*) count,
   SUM(MAX(amount,0)) income,SUM(MAX(-amount,0)) expense FROM web_ai_cash_events
   WHERE career_id=? AND day>? GROUP BY category ORDER BY category`).all(careerId,from);
 const debt=new Set(balances.filter(row=>Number(row.arrears)>0).map(row=>String(row.organization)));
 return {clubs:balances.length,balance:distribution(balances.map(row=>Number(row.balance))),
   balancesByRange:histogram(balances.map(row=>Number(row.balance)),10_000_000),
   arrears:debt.size,arrearsPercent:balances.length?100*debt.size/balances.length:0,
   recovered:[...previousDebt].filter(id=>!debt.has(id)).length,
   excessiveReserves:balances.filter(row=>Number(row.payroll)>0&&Number(row.balance)>24*Number(row.payroll)).length,
   hires:cash.filter(row=>row.category==='hire'||row.category==='purchase').reduce((sum,row)=>sum+Number(row.count),0),cash};
}

export function measureSeason(db:DatabaseSync,career:Career,season:Season,catalog:WorldCatalog,before:Player[],players:Player[],from:number,
 management:{blockedSignings:number;blockedRenewals:number;forfeits:number},rankings?:CompetitionRankings,previousDebt?:Set<string>){
 const prior=new Map(before.map(player=>[player.id,player]));
 const active=players.filter(player=>player.status!=='retired'&&player.mode===career.mode);
 const existing=active.filter(player=>prior.has(player.id));
 const age=(player:Player)=>athleteAge(player.birthDay,career.day);
 const values=(sql:string)=>db.prepare(sql).all(career.id);
 const balances=values('SELECT organization,balance,arrears,payroll FROM web_ai_finances WHERE career_id=?');
 const cash=db.prepare(`SELECT SUM(CASE WHEN amount>0 THEN amount ELSE 0 END) income,
   SUM(CASE WHEN amount<0 THEN -amount ELSE 0 END) expense FROM (
   SELECT amount FROM web_cash_events WHERE career_id=? AND day>? UNION ALL
   SELECT amount FROM web_ai_cash_events WHERE career_id=? AND day>?)`).get(career.id,from,career.id,from);
 const negotiations=db.prepare("SELECT data FROM web_ai_approaches WHERE career_id=? AND day>? AND json_extract(data,'$.seller')<>'career'").all(career.id,from)
   .map(row=>JSON.parse(String(row.data)) as Approach);
 const trades=negotiations.filter(row=>row.state==='signed');
 const userMoves=db.prepare('SELECT kind,COUNT(*) count,SUM(amount) amount FROM web_market_moves WHERE career_id=? AND day>? GROUP BY kind ORDER BY kind').all(career.id,from);
 const dynamic=(db.prepare('SELECT data FROM web_dynamic_world WHERE career_id=?').get(career.id)?.data);
 const clubs=dynamic?(JSON.parse(String(dynamic)) as DynamicWorld).clubs:[];
 const organizations=[...catalog.organizations,...clubs.map(club=>club.organization)];
 const organizationIds=new Set(organizations.map(org=>org.id));
 const teamIds=new Set([...catalog.teams.map(team=>team.id),...clubs.map(club=>club.team.id)]);
 const leagues=new Map(catalog.leagues.map(row=>[row.id,row.discipline]));
 const slotKeys=new Set(players.filter(p=>p.team&&!p.status).map(p=>p.team+':'+p.role));
 const incompleteClubs=new Set([...catalog.teams,...clubs.map(club=>club.team)].filter(team=>{
   const mode=leagues.get(team.league);
   return mode&&roles[mode].some(role=>!slotKeys.has(team.id+':'+role));
 }).map(team=>team.organization)).size;
 const profiles:Record<string,{approaches:number;signed:number;declined:number}>={};
 for(const row of negotiations){
   const key=row.profile??'sem-plano',group=profiles[key]??={approaches:0,signed:0,declined:0};
   group.approaches++;if(row.state==='signed')group.signed++;if(row.state==='declined')group.declined++;
 }
 const countries=new Map(organizations.map(org=>[org.id,org.country]));
 const region=(id:string)=>{const country=countries.get(id);return country&&(countryRegions[country]??country);};
 const occupied=new Set(players.filter(player=>player.status!=='retired'&&player.organization).map(player=>player.organization));
 const dataBytes=Number(db.prepare('PRAGMA page_count').get()?.page_count)*Number(db.prepare('PRAGMA page_size').get()?.page_size);
 const invalidContracts=Number(db.prepare(`SELECT COUNT(*) count FROM web_contracts WHERE career_id=? AND
   (end_day<start_day OR salary<=0 OR bonus<0)`).get(career.id)?.count);
 const badAttributes=active.filter(player=>!Number.isFinite(player.overall)||player.overall<1||player.overall>100||
   Object.values(player.attributes).some(value=>!Number.isFinite(value)||value<1||value>100)).length;
 const invalidReferences=players.filter(player=>(player.organization&&!organizationIds.has(player.organization))||(player.team&&!teamIds.has(player.team))).length;
 const dbIntegrity=db.prepare('PRAGMA quick_check(1)').get()?.quick_check==='ok';
 const foreignKeyErrors=db.prepare('PRAGMA foreign_key_check').all().length;
 const pending=season.editions.filter(event=>!event.champion);
 const rankingSummary=(board:CompetitionRankings['world'])=>({participants:board.rows.length,
   leaders:board.rows.slice(0,3).map(row=>({organization:row.organization,points:row.points})),careerPosition:board.rows.findIndex(row=>row.organization==='career')+1||null});
 const alerts:LabAlert[]=[];
 const flag=(when:boolean,severity:LabAlert['severity'],code:string,detail:string)=>{if(when)alerts.push({severity,code,detail});};
 const newTalent=active.filter(player=>!prior.has(player.id)).length;
 const retirements=players.filter(player=>player.mode===career.mode&&player.status==='retired'&&prior.get(player.id)?.status!=='retired').length;
 flag(badAttributes>0,'erro','attribute-range',`${badAttributes} atletas com atributos fora de 1–100.`);
 flag(organizationIds.size!==organizations.length,'erro','duplicate-organizations','Existem identificadores de organização repetidos.');
 flag(invalidContracts>0,'erro','invalid-contracts',`${invalidContracts} contratos inconsistentes.`);
 flag(!dbIntegrity||foreignKeyErrors>0,'erro','sqlite-integrity',`${foreignKeyErrors} referências inválidas no SQLite.`);
 flag(invalidReferences>0,'erro','athlete-references',`${invalidReferences} atletas têm referências de clube ou equipe desconhecidas.`);
 flag(pending.length>0,'erro','unfinished-competitions',`${pending.length} competições abertas ao interromper o cenário.`);
 flag(!newTalent&&career.day-from>=365,'alerta','no-new-talent','Um ano de jogo sem novos atletas ativos na modalidade.');
 flag(management.blockedSignings+management.blockedRenewals>0,'alerta','career-financial-pressure','O orçamento impediu contratações ou renovações do clube simulado.');
 flag(active.some(player=>age(player)>=thresholds.retirementAge),'alerta','late-retirement','Existe atleta ativo com 40 anos ou mais.');
 const upsets=season.editions.flatMap(event=>{
   const strengths=new Map(event.participants.map(team=>[team.id,team.strength]));
   const hasUpset=(winner:string,loser:string)=>{const won=strengths.get(winner),lost=strengths.get(loser);return won!==undefined&&lost!==undefined&&lost-won>=10;};
   return event.fixtures.filter(game=>game.result&&!game.result.administrative&&hasUpset(game.result.winner,game.result.winner===game.home?game.away:game.home));
 }).length;
 return {season:season.number,day:career.day,alerts,management:{...management},
   economy:{balance:career.balance,balances:distribution(balances.map(row=>Number(row.balance))),payroll:distribution(balances.map(row=>Number(row.payroll))),
     income:Number(cash?.income??0),expense:Number(cash?.expense??0),clubsInArrears:balances.filter(row=>Number(row.arrears)>0).length,
     ai:measureAiEconomy(db,career.id,from,previousDebt)},
   players:{active:active.length,ages:histogram(active.map(age),5),overall:histogram(active.map(player=>player.overall),10),newTalent,retirements,
     improved:existing.filter(player=>player.overall>prior.get(player.id)!.overall).length,regressed:existing.filter(player=>player.overall<prior.get(player.id)!.overall).length},
   market:{trades:trades.length,fees:distribution(trades.map(trade=>trade.fee)),userMoves,
     turnover:trades.reduce((sum,trade)=>sum+trade.fee,0),buyers:new Set(trades.map(row=>row.organization)).size,
     sellers:new Set(trades.map(row=>row.seller)).size,profiles,incompleteClubs,
     freeHires:Number(db.prepare("SELECT COUNT(*) n FROM web_ai_cash_events WHERE career_id=? AND day>? AND event_key LIKE 'hire:%'").get(career.id,from)?.n),
     crossRegion:trades.filter(trade=>region(trade.seller)&&region(trade.organization)&&region(trade.seller)!==region(trade.organization)).length,
     contracts:Number(values('SELECT COUNT(*) count FROM web_contracts WHERE career_id=?')[0]?.count)},
   competitions:{completed:season.editions.length-pending.length,blocked:pending.map(event=>event.id),upsets,
     rankings:rankings?{regional:rankingSummary(rankings.regional),world:rankingSummary(rankings.world)}:null,
     editions:season.editions.map(event=>({id:event.id,slots:event.participants.length,champion:event.champion,order:event.finalOrder}))},
   organizations:{total:organizations.length,founded:clubs.filter(club=>club.season===season.number).length,
     inactive:organizations.filter(org=>!occupied.has(org.id)).length},
   storage:{bytes:dataBytes,dbIntegrity,foreignKeyErrors,news:Number(values('SELECT COUNT(*) count FROM web_news WHERE career_id=?')[0]?.count)},
 };
}

export type SeasonMetrics=ReturnType<typeof measureSeason>;
export function compareSeasons(current:SeasonMetrics,previous:SeasonMetrics){
 const fee=current.market.fees.median,oldFee=previous.market.fees.median;
 if(current.market.fees.count>=5&&previous.market.fees.count>=5&&fee!==null&&oldFee!==null&&oldFee>0&&fee/oldFee>=thresholds.inflationRatio)
   current.alerts.push({severity:'alerta',code:'transfer-inflation',detail:'A mediana das transferências da IA subiu pelo menos 50% em relação à temporada anterior.'});
 if(current.storage.bytes>=previous.storage.bytes*thresholds.storageGrowthRatio&&current.storage.bytes-previous.storage.bytes>=thresholds.minimumStorageGrowthBytes)
   current.alerts.push({severity:'alerta',code:'storage-growth',detail:'O banco dobrou de tamanho e ganhou pelo menos 8 MiB desde a temporada anterior.'});
 return {storageGrowthBytes:current.storage.bytes-previous.storage.bytes,organizationsGrowth:current.organizations.total-previous.organizations.total};
}
