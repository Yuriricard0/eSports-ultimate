import {equipmentCatalog} from './equipment.ts';
import {isMode} from './modalities.ts';
import type {Career} from './career.ts';
import {isScheduledFixture,type Season} from './competitions.ts';
import type {Player} from './recruitment.ts';
import type {WorldCatalog} from './world.ts';

type Row=Record<string,unknown>;
type Query=(sql:string,bind:(string|number)[])=>Row[];
type System='Inventário'|'Save'|'Elenco'|'Contratos'|'Mercado'|'Calendário'|'Competições'|'Finanças'|'Histórico';
type Issue={code:string;severity:'Erro'|'Atenção';system:System;detail:string;references:string[]};
export type CareerDiagnostic={format:1;gameVersion:string;schemaVersion:number;careerCreationVersion:string|null;careerId:string;
 day:number|null;mode:string|null;checked:string[];totals:{errors:number;warnings:number};issues:Issue[];omitted:number};
const maxIssues=80;
const safeId=(value:unknown)=>typeof value==='number'&&Number.isSafeInteger(value)?String(value):
 typeof value==='string'&&(/^[a-z0-9_-]{1,24}$/i.test(value)||/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(value)||
   /^(?:s\d+:|mood:|growth:|prospect:|salary:|award:|sign:|sale:|transfer:)[a-z0-9:_-]{1,132}$/i.test(value))?value:'[referência protegida]';
const isInteger=(value:unknown,min:number)=>Number.isSafeInteger(value)&&Number(value)>=min;

export function inspectCareer({career,schemaVersion,gameVersion,all,catalog,basePlayers}:{career:Career;schemaVersion:number;gameVersion:string;
 all:Query;catalog:WorldCatalog;basePlayers:Pick<Player,'id'|'organization'|'team'|'mode'>[]}):CareerDiagnostic{
 const errors:Issue[]=[],warnings:Issue[]=[],totals={errors:0,warnings:0};
 const checked=new Set<System>();
 const scope=(sql:string)=>all(sql,[career.id]);
 const flag=(system:System,severity:Issue['severity'],code:string,detail:string,...refs:unknown[])=>{
   totals[severity==='Erro'?'errors':'warnings']++;
   const bucket=severity==='Erro'?errors:warnings;
   if(bucket.length<maxIssues)bucket.push({system,severity,code,detail,references:refs.map(safeId)});
 };
 const day=isInteger(career.day,1)?career.day:null;
 checked.add('Save');
 const required=[career.name,career.code,career.country,career.difficulty,career.color,career.symbol,career.created];
 if(!day||required.some(value=>typeof value!=='string'||!value.trim())||!isMode(career.mode))
   flag('Save','Erro','career-fields','Campos obrigatórios da carreira são inválidos.');
 if(all('PRAGMA quick_check(1)',[])[0]?.quick_check!=='ok')flag('Save','Erro','sqlite-integrity','O SQLite encontrou uma falha na estrutura do banco local.');
 const document=(value:unknown,system:System,code:string,reference:unknown)=>{
   try{return JSON.parse(String(value)) as unknown;}
   catch{flag(system,'Erro',code,'Registro persistido não pôde ser lido como JSON.',reference);}
 };

 checked.add('Elenco');
 const world=scope('SELECT players FROM web_career_world WHERE career_id=?')[0];
 const stored=world?document(world.players,'Elenco','world-json','web_career_world'):basePlayers;
 if(world&&stored!==undefined&&!Array.isArray(stored))flag('Elenco','Erro','world-shape','O mundo salvo contém uma lista de atletas inválida.');
 const imported=scope('SELECT player_id,data FROM web_imported_players WHERE career_id=?');
 const players=[...(Array.isArray(stored)?stored:[]),...imported.map(row=>document(row.data,'Elenco','imported-player-json',row.player_id))];
 const organizations=new Set(['career',...catalog.organizations.map(org=>org.id)]);
 const teams=new Set(['career',...catalog.teams.map(team=>team.id)]);
 const dynamic=scope('SELECT data FROM web_dynamic_world WHERE career_id=?')[0];
 if(dynamic){
   const world=document(dynamic.data,'Elenco','dynamic-world-json','web_dynamic_world') as {clubs?:{organization?:{id:string};team?:{id:string}}[]}|undefined;
   if(world&&!Array.isArray(world.clubs))flag('Elenco','Erro','dynamic-world-shape','O mundo dinâmico não tem uma lista de organizações válida.');
   for(const club of Array.isArray(world?.clubs)?world.clubs:[]){
     if(club?.organization?.id)organizations.add(club.organization.id);
     if(club?.team?.id)teams.add(club.team.id);
   }
 }
 const athleteIds=new Map<number,string>();
 for(const player of players){
   if(!player||!Number.isSafeInteger(player.id)||player.id===0){if(player!==undefined)flag('Elenco','Erro','athlete-id','Atleta sem identificador válido.');continue;}
   if(athleteIds.has(player.id))flag('Elenco','Erro','duplicate-athlete','Identificador repetido no universo da carreira.',player.id);
   athleteIds.set(player.id,player.mode);
   if((player.organization&&!organizations.has(player.organization))||(player.team&&!teams.has(player.team)))
     flag('Elenco','Atenção','athlete-club','Vínculo de atleta fora do catálogo atual. Verifique importações ou alterações no catálogo.',player.id,player.organization??player.team);
 }

 checked.add('Inventário');
 const products=new Map(equipmentCatalog.map(product=>[product.id,product]));
 const stock=new Map<string,number>();
 for(const row of scope('SELECT sku,quantity FROM web_equipment_stock WHERE career_id=?')){
   const sku=String(row.sku);
   stock.set(sku,Number(row.quantity));
   if(!isInteger(row.quantity,1))flag('Inventário','Erro','equipment-quantity','Quantidade em estoque inválida.',sku);
   if(!products.has(sku))flag('Inventário','Atenção','equipment-legacy','Produto fora do catálogo atual. Confira a origem do save.',sku);
 }
 for(const row of scope('SELECT player_id,category,sku,unit FROM web_equipment_setup WHERE career_id=?')){
   const sku=String(row.sku),product=products.get(sku),mode=athleteIds.get(Number(row.player_id));
   if(!isInteger(row.unit,1)||Number(row.unit)>(stock.get(sku)??0))
     flag('Inventário','Erro','equipment-unit','Unidade equipada indisponível no estoque.',row.player_id,sku,row.unit);
   if(product&&!product.slots.some(slot=>slot===row.category))
     flag('Inventário','Erro','equipment-slot','Produto incompatível com a categoria equipada.',row.player_id,sku);
   if(!mode)flag('Inventário','Atenção','equipment-player','Equipamento vinculado a atleta ausente do universo.',row.player_id);
   else if(product&&mode!==product.mode)flag('Inventário','Erro','equipment-mode','Produto de outra modalidade equipado no atleta.',row.player_id,sku);
 }

 checked.add('Contratos');
 const contracts=scope(`SELECT c.*,x.day closed FROM web_contracts c LEFT JOIN web_contract_closures x
   USING(career_id,player_id,start_day) WHERE c.career_id=? ORDER BY c.player_id,c.start_day`);
 const contractEnd=new Map<number,number>();
 for(const contract of contracts){
   const id=Number(contract.player_id),start=Number(contract.start_day),end=Number(contract.end_day);
   if(!isInteger(contract.salary,1)||!isInteger(contract.bonus,0)||!isInteger(contract.start_day,1)||!isInteger(contract.end_day,start)||
     (contract.closed!==null&&!isInteger(contract.closed,start)))flag('Contratos','Erro','contract-range','Datas ou valores incompatíveis com o contrato.',id,start);
   if(day!==null&&start<=day&&day<=end&&(contract.closed===null||Number(contract.closed)>day)&&!athleteIds.has(id))
     flag('Contratos','Atenção','missing-contract-athlete','Contrato ativo sem atleta no universo. Confira o elenco importado e o catálogo.',id,start);
   const effectiveEnd=contract.closed===null?end:Math.min(end,Number(contract.closed)-1);
   if((contractEnd.get(id)??-1)>=start)flag('Contratos','Erro','overlapping-contracts','O atleta tem períodos contratuais sobrepostos.',id,start);
   contractEnd.set(id,Math.max(effectiveEnd,contractEnd.get(id)??-1));
 }

 checked.add('Mercado');
 for(const row of scope(`SELECT q.negotiation_id id FROM web_transfer_quotes q LEFT JOIN web_negotiations n
   ON n.id=q.negotiation_id AND n.career_id=q.career_id WHERE q.career_id=? AND (n.id IS NULL OR typeof(q.fee)<>'integer' OR q.fee<0)`))
   flag('Mercado','Erro','transfer-quote','Cotação sem negociação correspondente ou com valor inválido.',row.id);
 for(const row of scope(`SELECT player_id,day FROM web_market_moves WHERE career_id=? AND
   (typeof(day)<>'integer' OR day<1 OR typeof(amount)<>'integer' OR (kind='bought' AND amount>=0) OR (kind='sold' AND amount<=0))`))
   flag('Mercado','Erro','transfer-move','Movimentação de mercado com data ou valor incompatível.',row.player_id,row.day);

 checked.add('Finanças');
 if(!isInteger(career.balance,0))flag('Finanças','Erro','invalid-balance','Saldo da carreira não é um valor inteiro válido.');
 const ledger=scope(`SELECT f.opening_balance opening,COALESCE(SUM(e.amount),0) total FROM web_finance_state f
   LEFT JOIN web_cash_events e ON e.career_id=f.career_id WHERE f.career_id=? GROUP BY f.career_id`)[0];
 if(ledger&&Number(ledger.opening)+Number(ledger.total)!==career.balance)
   flag('Finanças','Erro','ledger-balance','Saldo atual não coincide com a abertura mais os lançamentos registrados.');
 for(const row of scope('SELECT event_key FROM web_cash_events WHERE career_id=? GROUP BY event_key HAVING COUNT(*)>1'))
   flag('Finanças','Erro','duplicate-cash-event','Chave de movimentação financeira repetida.',row.event_key);
 for(const row of scope("SELECT event_key FROM web_cash_events WHERE career_id=? AND (typeof(amount)<>'integer' OR typeof(day)<>'integer' OR day<1)"))
   flag('Finanças','Erro','invalid-cash-event','Lançamento com valor ou data inválidos.',row.event_key);
 for(const row of scope('SELECT player_id,due_day FROM web_payroll WHERE career_id=? AND (paid<0 OR paid>amount OR due_day<start_day)'))
   flag('Finanças','Erro','payroll-range','Folha registra pagamento ou vencimento incompatível.',row.player_id,row.due_day);

 checked.add('Calendário');checked.add('Competições');checked.add('Histórico');
 const rows=scope('SELECT number,data FROM web_competition_seasons WHERE career_id=? ORDER BY number DESC');
 const historical=new Map<string,{season:number;champion:string|null}>();
 for(const row of rows){
   const saved=document(row.data,'Histórico','season-json',row.number) as Season|undefined;
   if(saved===undefined)continue;
   if(!saved||saved.number!==row.number||!Array.isArray(saved.editions)||!isInteger(saved.startDay,1)||!isInteger(saved.endDay,saved.startDay)){
     flag('Calendário','Erro','season-range','Temporada com estrutura ou intervalo inválido.',row.number);continue;
   }
   for(const edition of saved.editions){
     if(!edition||typeof edition.id!=='string'||!Array.isArray(edition.participants)||!Array.isArray(edition.fixtures)||!Array.isArray(edition.finalOrder)){
       flag('Competições','Erro','edition-structure','Edição sem participantes, confrontos ou classificação válidos.',saved.number);continue;
     }
     historical.set(edition.id,{season:saved.number,champion:edition.champion});
     const participants=new Set(edition.participants.map(team=>team?.id));
     if(participants.size!==edition.participants.length||edition.participants.some(team=>!team||typeof team.id!=='string')||edition.champion&&!participants.has(edition.champion))
       flag('Competições','Erro','edition-teams','Edição tem equipes duplicadas, ausentes ou campeão fora da lista.',edition.id);
     if(edition.participants.some(team=>team?.organization&&!organizations.has(team.organization)))
       flag('Competições','Atenção','edition-organization','Uma organização da edição está fora do catálogo atual. Confira o histórico e eventuais importações.',edition.id);
     const fixtureIds=new Set<string>();
     for(const fixture of edition.fixtures){
       if(!fixture||typeof fixture.id!=='string'){flag('Calendário','Erro','fixture-identity','Confronto sem identificação válida.',edition.id);continue;}
       if(fixtureIds.has(fixture.id)||!isInteger(fixture.day,1)||fixture.home===fixture.away||!participants.has(fixture.home)||!participants.has(fixture.away))
         flag('Calendário','Erro','fixture-data','Confronto repetido ou com data e participantes incompatíveis.',edition.id,fixture.id);
       fixtureIds.add(fixture.id);
       if((fixture.status==='completed'&&!fixture.result)||(fixture.result&&![fixture.home,fixture.away].includes(fixture.result.winner)))
         flag('Histórico','Erro','fixture-result','Confronto concluído sem resultado ou com vencedor fora da série.',fixture.id);
       if(isScheduledFixture(fixture)){
         if(edition.champion||row.number!==rows[0].number)flag('Calendário','Atenção','archived-pending-fixture','Confronto pendente numa edição encerrada ou temporada anterior.',fixture.id);
         else if(day!==null&&fixture.day<day){
           const own=fixture.home==='career'||fixture.away==='career';
           flag('Calendário','Atenção',own?'overdue-fixture':'overdue-ai-fixture',own?
             'Confronto oficial pendente de uma data anterior. Confira a Central da Carreira.':
             'Confronto automático pendente de uma data anterior. Confira a edição e o processamento do calendário.',fixture.id);
         }
       }
     }
     if(!edition.champion&&day!==null&&day>edition.endDay&&!edition.fixtures.some(fixture=>fixture&&isScheduledFixture(fixture)))
       flag('Competições','Atenção','possible-competition-block','Edição passou da data prevista sem campeão nem série pronta. Confira a fase e as classificatórias.',edition.id);
     const registered=edition.registration?.players;
     if(registered&&(!Array.isArray(registered)||new Set(registered).size!==registered.length||registered.some(id=>athleteIds.has(id)&&athleteIds.get(id)!==edition.mode)))
       flag('Competições','Erro','invalid-registration','Lista de inscritos tem duplicação ou atleta de outra modalidade.',edition.id);
     if(Array.isArray(registered)&&row.number===rows[0].number&&registered.some(id=>!athleteIds.has(id)))
       flag('Competições','Atenção','unknown-registered-athlete','Inscrição da temporada atual inclui atleta ausente do universo.',edition.id);
   }
 }
 for(const award of scope('SELECT season,competition_id,team_id FROM web_competition_awards WHERE career_id=?')){
   const edition=historical.get(String(award.competition_id));
   if(!edition||edition.season!==award.season||edition.champion!==award.team_id)
     flag('Histórico','Erro','orphan-award','Prêmio não corresponde ao campeão da edição registrada.',award.competition_id,award.season);
 }
 for(const row of scope('SELECT news_key FROM web_news WHERE career_id=? AND NOT json_valid(data)'))
   flag('Histórico','Erro','news-json','Notícia persistida com estrutura JSON corrompida.',row.news_key);
 for(const row of scope("SELECT id FROM web_matches WHERE career_id=? AND result<>'' AND NOT json_valid(result)"))
   flag('Histórico','Erro','friendly-result-json','Resultado de amistoso salvo com estrutura JSON corrompida.',row.id);
 const creationVersion=career.createdVersion&&/^v?\d+\.\d+\.\d+(?:-alpha\.\d+)?$/.test(career.createdVersion)?career.createdVersion:null;
 const issues=[...errors,...warnings].slice(0,maxIssues);
 return {format:1,gameVersion,schemaVersion,careerCreationVersion:creationVersion,careerId:safeId(career.id),day,
   mode:isMode(career.mode)?career.mode:null,checked:[...checked],totals,issues,omitted:totals.errors+totals.warnings-issues.length};
}
