import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {workerHarness} from './helpers/worker-harness.ts';
import {defaultUniform} from '../src/game-core/uniform.ts';

test('gestão reconcilia mais de 200 pagamentos, Academy e empréstimos sem alterar contratos ou estoque',async()=>{
 const db=new DatabaseSync(':memory:');
 try{
   const catalog=JSON.parse(readFileSync('public/data/real_teams_2026.json','utf8'));
   const req=workerHarness(db,catalog,{players:[{id:7,mode:'FPS'},{id:8,mode:'FPS'}]});
   await req('list');
   db.exec("INSERT INTO careers VALUES('a','Aurora','AUR','BR','FPS','Normal',10000000,'#aabbcc','animals_wolf','2026',1)");
   await req('finance-state',{careerId:'a'});
   db.exec("INSERT INTO web_contracts VALUES('a',7,'entry',0,3000,0,1,30); INSERT INTO web_player_training VALUES('a',7,1,'balanced',1); INSERT INTO web_loans VALUES('a',7,'career','rival','Rival',1,15,0),('a',8,'rival','career','Rival',1,15,0); INSERT INTO web_equipment_stock VALUES('a','fps-5',1)");
   for(let i=0;i<204;i++)db.prepare("INSERT INTO web_cash_events VALUES('a',?,1,'sale',100,'Venda de teste')").run('sale:'+i+':1');
   db.exec("UPDATE careers SET balance=balance+20400 WHERE id='a'");
   const state=()=>req('finance-state',{careerId:'a'});
   db.exec("INSERT INTO web_sponsors VALUES('a','s0:lumera-hybrid','Lumera Monitores',1100000,180,30,1,30,'pending',0)");
   const first=await state();
   assert.equal(first.balance,first.openingBalance+first.ledgerTotal);
   assert.equal(first.transactions.length,204);
   assert.equal(first.income,first.transactions.reduce((sum:number,row:{amount:number})=>sum+row.amount,0));
   assert.equal(first.payroll,3000);
   assert.equal(first.projection.months[11].expenses,3000);
   assert.deepEqual(Array.from(first.equipmentPlayers),[7]);
   await req('equipment-assign',{careerId:'a',playerId:7,category:'mouse',sku:'fps-5'});
   await assert.rejects(req('equipment-assign',{careerId:'a',playerId:8,category:'mouse',sku:'fps-5'}),/indisponível/);
   const offer=first.sponsors.find((s:{id:string})=>s.id.endsWith(':lumera-hybrid'));
   await req('sponsor-accept',{careerId:'a',id:offer.id});
   const uniform={...defaultUniform('#aabbcc','#ddeeff','home'),sponsor:offer.company};
   await req('uniform',{careerId:'a',variant:'home',config:uniform});
   db.exec("UPDATE careers SET day=181 WHERE id='a'");
   const restored=workerHarness(db,catalog);
   assert.equal((await restored('list'))[0].uniforms.home.sponsor,'');
   assert.equal(JSON.parse(String(db.prepare("SELECT config FROM web_uniforms").get()!.config)).sponsor,offer.company);
   assert.equal((await state()).balance,first.balance);
   assert.equal((await state()).equipment[0].quantity,3);
 }finally{db.close();}
});
