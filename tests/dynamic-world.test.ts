import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {workerHarness} from './helpers/worker-harness.ts';
import {roles} from '../src/game-core/attributes.ts';
import {restoreWebBackup} from '../src/game-core/backup.ts';
import {isMobaImport} from '../src/game-core/moba-eligibility.ts';
import {planWorldClub,updatePopularity,popularityAdjustment,type DynamicWorld} from '../src/game-core/dynamic-world.ts';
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
   assert.deepEqual(Array.from(roster,player=>player.role).sort(),[...roles[mode]].sort());
   if(mode==='MOBA')assert.ok(roster.every(player=>!isMobaImport(player,'cblol')));
   await assert.rejects(()=>request('start-season',id),/Conclua/);
   request=workerHarness(db,catalog,{players:base});
   assert.deepEqual(JSON.stringify(await request('dynamic-world',id)),JSON.stringify(dynamic));
   const news=await request('news',{careerId:id,filter:{channel:'public',organizationId:organization.id}});
   assert.equal(news.items.filter((item:any)=>item.id==='foundation:'+organization.id).length,1);
   restoreWebBackup((sql,bind=[])=>db.prepare(sql).all(...bind),(sql,bind=[])=>{db.prepare(sql).run(...bind);},()=>'copy');
   assert.deepEqual(JSON.stringify(await request('dynamic-world','copy')),JSON.stringify(dynamic));
   assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(),[]);
 }finally{db.close();}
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
