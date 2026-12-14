import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {workerHarness} from './helpers/worker-harness.ts';
import {roles} from '../src/game-core/attributes.ts';
import {restoreWebBackup} from '../src/game-core/backup.ts';
import {isMobaImport} from '../src/game-core/moba-eligibility.ts';
import {planWorldClub,updatePopularity,popularityAdjustment,popularitySummary,type DynamicWorld} from '../src/game-core/dynamic-world.ts';
import {validateIdentity} from '../src/game-core/identity.ts';
import {terms} from '../src/game-core/recruitment.ts';
import type {Season} from '../src/game-core/competitions.ts';
import type {Player} from '../src/game-core/recruitment.ts';
import type {WorldCatalog} from '../src/game-core/world.ts';

const catalog:WorldCatalog=JSON.parse(readFileSync('public/data/real_teams_2026.json','utf8'));
const base:Player[]=JSON.parse(readFileSync('public/data/players-v1.json','utf8'));

for(const mode of ['MOBA','FPS'] as const)test('mundo dinâmico '+mode+': estreia regional, orçamento, recarga e backup',async()=>{
 const db=new DatabaseSync(':memory:');
 try{
   let request=workerHarness(db,catalog,{players:base,seed:20261119});
   const career=await request('create',{name:'Aurora',code:'AUR',country:'BR',mode,difficulty:'Normal',color:'#ef123b',symbol:'animals_wolf'});
   const id=career.id;
   const world=await request('world-players',id) as Player[];
   for(const role of roles[mode]){
     const player=world.find(player=>player.mode===mode&&player.role===role&&!player.organization&&!player.team&&!player.status&&player.country==='BR');
     assert.ok(player);
     db.prepare('INSERT INTO web_contracts VALUES(?,?,?,?,?,?,?,?)').run(id,player.id,role,1,100,100,1,1000);
   }
   const initial=await request('start-season',id) as Season;
   const finished:Season={...initial,number:2,year:initial.year+1,editions:initial.editions.map(event=>({
     ...event,champion:event.participants[0]?.id??'closed',finalOrder:event.participants.map(team=>team.id),
   }))};
   db.prepare('UPDATE web_competition_seasons SET number=2,data=? WHERE career_id=? AND number=1').run(JSON.stringify(finished),id);
   if(mode==='MOBA'){
     db.exec(`CREATE TEMP TRIGGER prevent_season BEFORE INSERT ON web_competition_seasons
       WHEN NEW.number=3 BEGIN SELECT RAISE(ABORT,'Falha simulada'); END;`);
     await assert.rejects(()=>request('start-season',id),/Falha simulada/);
     db.exec('DROP TRIGGER prevent_season');
     assert.equal(db.prepare("SELECT 1 FROM web_news WHERE news_key LIKE 'foundation:%'").get(),undefined);
     assert.equal(db.prepare("SELECT 1 FROM web_ai_finances WHERE organization LIKE 'uem-fiction-%'").get(),undefined);
     assert.equal(db.prepare("SELECT 1 FROM web_ai_cash_events WHERE organization LIKE 'uem-fiction-%'").get(),undefined);
     assert.equal(db.prepare('SELECT 1 FROM web_dynamic_world').get(),undefined);
     assert.ok(!(await request('world-players',id) as Player[]).some(player=>player.organization?.startsWith('uem-fiction-')));
   }
   const third=await request('start-season',id) as Season;
   assert.equal(third.number,3);
   const dynamic=await request('dynamic-world',id) as DynamicWorld;
   assert.equal(dynamic.clubs.length,1);
   assert.ok(dynamic.popularity.some(row=>row.mode===mode&&row.region==='Mundo'));
   const {organization,team,budget}=dynamic.clubs[0];
   assert.ok(organization.identity);
   assert.ok(!catalog.organizations.some(org=>org.id===organization.id||org.name===organization.name));
   assert.ok(third.editions.some(event=>event.key===(mode==='MOBA'?third.pyramid?.access:'cs_regional')&&event.participants.some(team=>team.organization===organization.id)));
   assert.ok(third.editions.filter(event=>event.prestige!=='Regional').every(event=>event.participants.every(team=>team.organization!==organization.id)));
   const account=db.prepare('SELECT balance,payroll FROM web_ai_finances WHERE career_id=? AND organization=?').get(id,organization.id)!;
   const hires=db.prepare('SELECT COUNT(*) total,SUM(amount) cost FROM web_ai_cash_events WHERE career_id=? AND organization=? AND event_key LIKE ?').get(id,organization.id,'hire:%')!;
   assert.equal(hires.total,5);assert.equal(account.balance,budget+Number(hires.cost));assert.ok(Number(account.payroll)>0);
   const roster=(await request('world-players',id) as Player[]).filter(player=>player.team===team.id);
   assert.equal(new Set(roster.map(player=>player.id)).size,5);
   assert.equal(account.payroll,roster.reduce((sum,player)=>sum+terms(player.overall).salary,0));
   assert.equal(account.balance,Number(account.payroll)*12);
   for(const player of roster){
     const before=world.find(row=>row.id===player.id)!;
     assert.ok(!before.organization&&!before.team&&!before.status);
     assert.equal(player.organization,organization.id);
     assert.equal(db.prepare('SELECT 1 FROM web_current_contracts WHERE career_id=? AND player_id=?').get(id,player.id),undefined);
   }
   assert.deepEqual(Array.from(roster,player=>player.role).sort(),[...roles[mode]].sort());
   if(mode==='MOBA')assert.ok(roster.every(player=>!isMobaImport(player,'cblol')));
   await assert.rejects(()=>request('start-season',id),/Conclua/);
   request=workerHarness(db,catalog,{players:base});
   assert.deepEqual(JSON.stringify(await request('dynamic-world',id)),JSON.stringify(dynamic));
   const news=await request('news',{careerId:id,filter:{channel:'public',organizationId:organization.id}});
   const articles=news.items.filter((item:any)=>item.id==='foundation:'+organization.id);
   assert.equal(articles.length,1);
   const article=articles[0],debut=third.editions.find(event=>event.id===article.competitionId)!;
   assert.ok(debut.participants.some(team=>team.organization===organization.id));
   assert.equal(article.day,dynamic.clubs[0].day);
   assert.equal(article.season,third.number);
   assert.ok(article.title.includes(organization.name)&&article.title.includes(debut.name));
   assert.ok(roster.every(player=>article.content.includes(player.nickname)));
   restoreWebBackup((sql,bind=[])=>db.prepare(sql).all(...bind),(sql,bind=[])=>{db.prepare(sql).run(...bind);},()=>'copy');
   assert.deepEqual(JSON.stringify(await request('dynamic-world','copy')),JSON.stringify(dynamic));
   assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(),[]);
 }finally{db.close();}
});

test('a fundação respeita circuito, janela, identidade reservada e disponibilidade individual',()=>{
 const previous={number:2,editions:[{champion:'champion'}]} as Season;
 const plan=(players:Player[],league='vrs_americas')=>planWorldClub(catalog,[],previous,'BR',league,players,new Set(),400);
 assert.equal(plan(base,'vrs_europa'),undefined);
 const first=plan(base)!;
 validateIdentity(first.club.organization.identity);
 assert.equal(planWorldClub(catalog,[first.club],previous,'BR','vrs_americas',base,new Set(),400),undefined);
 const reserved={name:'Outra',code:first.club.organization.code.toLowerCase(),identity:first.club.organization.identity};
 const alternative=planWorldClub(catalog,[],previous,'BR','vrs_americas',base,new Set(),400,reserved)!;
 assert.notEqual(first.club.organization.id,alternative.club.organization.id);
 assert.notDeepEqual(first.club.organization.identity,alternative.club.organization.identity);
 const limited=first.recruits.flatMap((player,index)=>[player,{...player,id:-index-1},{...player,id:-index-11}]);
 assert.ok(plan(limited));
 assert.equal(plan(limited.map((player,index)=>index===0?{...player,onLoan:true}:player)),undefined);
 assert.equal(plan([...limited,limited[0]]),undefined);
 assert.equal(planWorldClub(catalog,[],previous,'BR','vrs_americas',limited,new Set([limited[0].id]),400),undefined);
});

test('popularidade separa regiões, séries disputadas e títulos, preservando o último índice legado',()=>{
 const rival=catalog.organizations.find(org=>org.country==='KR')!;
 const season={number:3,editions:[{mode:'MOBA',champion:'other',prestige:'Major',
   participants:[{id:'career',organization:'career'},{id:'other',organization:rival.id}],
   fixtures:[{home:'career',away:'other',result:{maps:[{},{}]}},{home:'career',away:'other',result:{maps:[]}}],
 }]} as Season;
 const legacy=[{season:2,index:53,mode:'MOBA' as const,region:'Mundo'}];
 assert.match(popularitySummary(legacy[0]),/sem detalhamento/);
 const rows=updatePopularity(legacy,season,catalog,'BR',6);
 assert.equal(rows.length,3);
 assert.deepEqual(rows.find(row=>row.region==='Mundo')?.factors,{baseline:53,organizations:2,matches:1,international:1,commercial:0.5});
 assert.deepEqual(rows.find(row=>row.region==='Ásia')?.factors,{baseline:50,organizations:1,matches:1,international:1,commercial:0});
 assert.deepEqual(rows.find(row=>row.region==='América do Sul')?.factors,{baseline:50,organizations:1,matches:1,international:0,commercial:0.5});
 assert.match(popularitySummary(rows[0]),/Temporada 3 · -2/);
 assert.deepEqual(updatePopularity(JSON.parse(JSON.stringify(rows)),season,catalog,'BR',999),rows);
 season.editions[0].champion=null;
 assert.deepEqual(updatePopularity(legacy,season,catalog,'BR',6),legacy);
});

test('popularidade não oscila abruptamente e fundações param quando o mercado está curto',()=>{
 const season={number:2,pyramid:{access:'circuito_desafiante'},editions:[{
   mode:'MOBA',champion:'career',prestige:'Regional',participants:[{id:'career',organization:'career'}],fixtures:[],
 }]} as Season;
 assert.equal(planWorldClub(catalog,[],season,'BR','circuito_desafiante',[],new Set(),400),undefined);
 const first=planWorldClub(catalog,[],season,'BR','circuito_desafiante',base,new Set(),400);
 assert.ok(first);
 assert.equal(planWorldClub(catalog,[first.club,first.club],{...season,number:5},'BR','circuito_desafiante',base,new Set(),800),undefined);
 let rows=updatePopularity([],season,catalog,'BR',0);
 assert.deepEqual(updatePopularity(rows,season,catalog,'BR',100),rows);
 for(let number=3;number<100;number++){
   const prior=rows.find(row=>row.region==='Mundo')!.index;
   rows=updatePopularity(rows,{...season,number},catalog,'BR',1000);
   const next=rows.find(row=>row.region==='Mundo')!.index;
   assert.ok(next>=25&&next<=85&&Math.abs(next-prior)<=3);
   assert.ok(Math.abs(popularityAdjustment(rows,'MOBA','América do Sul'))<=4);
 }
});
